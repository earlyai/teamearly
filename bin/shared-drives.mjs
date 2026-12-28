// The drives that a sync app keeps on this computer, and the team's shared folder inside one. Where each app puts its
// folder is known from the products themselves; a drive that is not found here only means that the user is asked.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { below, joinShared } from './shared-path.mjs';

/** What people call each drive, by the name Early keeps. */
export const DRIVE_NAMES = { 'google-drive': 'Google Drive', onedrive: 'OneDrive', dropbox: 'Dropbox', icloud: 'iCloud Drive', other: 'the shared drive' };
/** A drive that this version doesn't know is still one to ask about. */
export const driveName = drive => Object.hasOwn(DRIVE_NAMES, drive) ? DRIVE_NAMES[drive] : DRIVE_NAMES.other;
const MOST_FOLDERS = 50;

const isFolder = folder => { try { return fs.statSync(folder).isDirectory(); } catch { return false; } };
/** The names of the folders in one, also of links to folders, in order; none when it can't be listed. */
const folders = folder => {
  try { return fs.readdirSync(folder).filter(name => !name.startsWith('.') && isFolder(path.join(folder, name))).sort(); }
  catch { return []; }
};
const DISK = { isFolder, folders, read: file => fs.readFileSync(file, 'utf8') };

/**
 * The drives found on this computer: [{drive, root, personal}]. In a `personal` one teammates may see a shared folder
 * under another path. Google translates "My Drive" and "Shared drives", so its other folders count as personal too.
 */
export function findDrives({ platform = process.platform, home = os.homedir(), env = process.env, disk = DISK } = {}) {
  const found = platform === 'win32' ? onWindows(home, env, disk) : onMac(home, disk), seen = new Set();
  return found.filter(({ root }) => root && !seen.has(root) && seen.add(root) && disk.isFolder(root));
}

const google = root => ({ drive: 'google-drive', root, personal: path.win32.basename(root) !== 'Shared drives' });

function onMac(home, disk) {
  const cloud = path.join(home, 'Library', 'CloudStorage'), apps = disk.folders(cloud), starting = name => apps.filter(app => app.startsWith(name)).map(app => path.join(cloud, app));
  return [
    ...starting('GoogleDrive-').flatMap(account => disk.folders(account).map(name => google(path.join(account, name)))),
    ...starting('OneDrive-').map(root => ({ drive: 'onedrive', root, personal: !path.basename(root).includes('SharedLibraries') })),
    ...[...starting('Dropbox'), ...disk.folders(home).filter(name => name.startsWith('Dropbox')).map(name => path.join(home, name))].map(root => ({ drive: 'dropbox', root, personal: false })),
    { drive: 'icloud', root: path.join(home, 'Library', 'Mobile Documents', 'com~apple~CloudDocs'), personal: true }
  ];
}

function onWindows(home, env, disk) {
  const { join, basename } = path.win32, letters = Array.from({ length: 24 }, (_, index) => String.fromCharCode(67 + index) + ':\\');
  const own = [env.OneDrive, env.OneDriveCommercial, env.OneDriveConsumer].filter(Boolean);
  return [
    ...letters.flatMap(letter => ['My Drive', 'Shared drives'].map(name => google(join(letter, name)))),
    // The libraries of an organization are in a folder with its name, beside the user's own OneDrive.
    ...own.flatMap(root => [{ drive: 'onedrive', root, personal: true },
      ...(basename(root).startsWith('OneDrive - ') ? [{ drive: 'onedrive', root: join(home, basename(root).slice('OneDrive - '.length)), personal: false }] : [])]),
    ...[env.LOCALAPPDATA, env.APPDATA].filter(Boolean).flatMap(data => dropboxFolders(join(data, 'Dropbox', 'info.json'), disk)).map(root => ({ drive: 'dropbox', root, personal: false })),
    { drive: 'icloud', root: join(home, 'iCloudDrive'), personal: true }
  ];
}

function dropboxFolders(file, disk) {
  try { return Object.values(JSON.parse(disk.read(file))).map(account => account?.path).filter(root => typeof root === 'string'); }
  catch { return []; }
}

/** The innermost of these drives that contains this folder, or undefined. */
export const driveOf = (folder, drives, flavor = path) => drives.filter(({ root }) => below(folder, root, flavor) !== undefined).sort((a, b) => b.root.length - a.root.length)[0];

/** The folder that `names` lead to from here, whichever Unicode form the disk has them in, or undefined. */
function follow(folder, names) {
  return names.reduce((at, name) => {
    if (!at || isFolder(path.join(at, name))) return at && path.join(at, name);
    const stored = folders(at).find(item => item.normalize('NFC') === name);
    return stored && path.join(at, stored);
  }, folder);
}

/** The folder exactly at a shared path in this drive, or undefined. */
export function sharedAt(root, shared) {
  joinShared(root, shared); // refuses a path that would leave the drive
  const folder = isFolder(root) ? follow(root, shared.split('/')) : undefined;
  return folder && isFolder(folder) ? folder : undefined;
}

/**
 * Where a shared path is inside this computer's drive, or null. The same folder can have another path here: shared with
 * this user directly, or in a library that is named differently. So near places are tried too, and only `matches(folder)`,
 * which reads the ID file, decides.
 */
export function locateShared({ root, path: shared, matches }) {
  joinShared(root, shared); // refuses a path that would leave the drive
  if (!isFolder(root)) return null;
  const all = shared.split('/'), rest = all.slice(1), tries = [[root, all], [root, rest], ...folders(root).slice(0, MOST_FOLDERS).flatMap(name => [[path.join(root, name), all], [path.join(root, name), rest]])];
  for (const [from, names] of tries) {
    const folder = follow(from, names);
    if (folder && matches(folder)) return folder;
  }
  return null;
}
