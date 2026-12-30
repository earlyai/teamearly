// The drives that a sync app keeps on this computer, and the team's shared folder inside one. Where each app puts its
// folder is known from the products themselves; a drive that is not found here only means that the user is asked.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RECORD_FOLDERS } from './moved-folder.mjs';
import { below, joinShared, splitFolder } from './shared-path.mjs';
import { requireThat } from './store.mjs';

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
const DISK = { isFolder, folders, real: folder => { try { return fs.realpathSync(folder); } catch { return folder; } }, read: file => fs.readFileSync(file, 'utf8') };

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

/** Whether a drive only holds the places that teams share, such as Google's shared drives or the libraries of an organization. */
const holdsPlaces = ({ drive, personal }) => !personal && drive !== 'dropbox';
/** A place in a drive as the user sees it: "Google Drive, Shared drives/Files/Acme". */
export const placeName = (drive, root, shared) => [driveName(drive), [...(drive === 'google-drive' ? [path.win32.basename(root)] : []), ...(shared ? [shared] : [])].join('/')].filter(Boolean).join(', ');
/** A name as a folder that every computer takes: `other` when nothing is left of it, and with `kind` added when it means something else there. */
function folderName(name, { most, kind, other, reserved = [] }) {
  const plain = [...name.normalize('NFC').replace(/[<>:"/\\|?*@\p{C}\p{Zl}\p{Zp}\s]+/gu, ' ').replace(/^[\s.~]+/, '')].slice(0, most).join('').replace(/[\s.]+$/, '');
  return /^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(plain) || reserved.includes(plain.toLowerCase()) ? plain + ' ' + kind : plain || other;
}
export const companyFolderName = name => folderName(name, { most: 80, kind: 'company', other: 'Company' });
/** The folder with TeamEarly's own files in a shared folder. */
export const OWN_FOLDER = 'early-teams';
/**
 * A department's folder in the company folder: its name as people see it. Short, since a path on Windows has little room.
 * `moved` is for the folder that the company was in before it moved to Early, which has folders with the company's records.
 */
export const departmentFolderName = (name, functionKey, { moved = false } = {}) => folderName(name, { most: 60, kind: 'department', other: functionKey, reserved: [OWN_FOLDER, ...(moved ? RECORD_FOLDERS : [])] });
/** Whether a company that isn't one of `own` (IDs in Early) already has this as its company folder. */
export const usedByAnother = (folder, own, { disk = DISK, flavor = path } = {}) => disk.folders(flavor.join(folder, OWN_FOLDER)).some(id => {
  if (own.includes(id)) return false;
  // The second is of a folder that a company uses only on this computer.
  return ['storage.json', 'this-computer.json'].some(name => { try { return JSON.parse(disk.read(flavor.join(folder, OWN_FOLDER, id, name))).companyId === id; } catch { return false; } });
});
const MOST_SUGGESTED = 3;

/**
 * Folders to offer for a new company's outcomes, in the places that a team shares: [{place, root, create?}], with `create`
 * for one that isn't there yet. Without the company's name, only [{place}]. One that a company outside `own` uses is left out. Every drive comes before a second place in one.
 */
export function foldersToSuggest(name, { own = [], drives = findDrives(), disk = DISK, takes = takesFiles, flavor = path } = {}) {
  const inDrive = found => (holdsPlaces(found) ? disk.folders(found.root).slice(0, MOST_FOLDERS).map(item => flavor.join(found.root, item)) : [found.root]).filter(takes).slice(0, MOST_SUGGESTED).flatMap(area => {
    const root = name && flavor.join(area, ...(flavor.basename(area) === 'TeamEarly' ? [] : ['TeamEarly']), companyFolderName(name));
    if (root && usedByAnother(root, own, { disk, flavor })) return [];
    const place = placeName(found.drive, found.root, below(root || area, found.root, flavor).split(flavor.sep).join('/'));
    return root ? { place, root, ...(disk.isFolder(root) ? {} : { create: true }) } : { place };
  });
  // An app may also link its drive from an older place.
  const seen = new Set(), real = disk.real ?? (folder => folder);
  const each = drives.filter(({ root, personal }) => !personal && !seen.has(real(root)) && seen.add(real(root))).map(inDrive);
  return Array.from({ length: MOST_SUGGESTED }, (_, index) => each.flatMap(places => places[index] ?? [])).flat().slice(0, MOST_SUGGESTED);
}

/** The innermost of these drives that contains this folder, or undefined. */
export const driveOf = (folder, drives, flavor = path) => drives.filter(({ root }) => below(folder, root, flavor) !== undefined).sort((a, b) => b.root.length - a.root.length)[0];

const nfc = name => name.normalize('NFC');
/** A folder's name as the disk has it, since macOS and Windows also find it by other capitals. */
function storedName(folder, name) {
  const there = folders(folder), like = change => there.find(item => change(item) === change(name));
  return there.includes(name) ? name : like(nfc) ?? like(item => nfc(item).toLowerCase()) ?? name;
}
/** A folder by its own name. Node would turn some drives on Windows into network addresses, so there the names are read here. */
export function realFolder(folder) {
  if (process.platform === 'darwin') return fs.realpathSync.native(folder);
  const real = fs.realpathSync(folder);
  if (process.platform !== 'win32') return real;
  const { root } = path.parse(real), start = root.replace(/^[a-z]:/, letter => letter.toUpperCase());
  return path.relative(root, real).split(path.sep).filter(Boolean).reduce((at, name) => path.join(at, storedName(at, name)), start);
}
/** The same for a folder that may not be there yet: what is there by its own name, and the rest as given. */
function realOrNew(folder) {
  const rest = [];
  while (!fs.existsSync(folder) && path.dirname(folder) !== folder) { rest.unshift(path.basename(folder)); folder = path.dirname(folder); }
  requireThat(fs.existsSync(folder), 'There is no drive at ' + folder + '. Nothing was changed');
  requireThat(isFolder(folder), folder + ' is a file, not a folder. Nothing was changed');
  return path.join(realFolder(folder), ...rest);
}
/** The names of a shared path as the disk has them. */
function asOnDisk(folder, names) {
  return names.map(name => {
    const own = storedName(folder, name);
    folder = path.join(folder, own);
    return nfc(own);
  });
}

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

/** Whether files can be added in a folder, or where it will be made. On Windows this doesn't see every permission. */
export function takesFiles(folder) {
  while (!fs.existsSync(folder) && path.dirname(folder) !== folder) folder = path.dirname(folder);
  try { fs.accessSync(folder, fs.constants.W_OK); return true; } catch { return false; }
}

const UNSHAREABLE = {
  path_required: 'Choose a folder inside the drive, not the drive itself.', path_email: 'A folder\'s name there has an email address in it, which is never shared. Choose another folder.',
  path_too_long: 'The folder\'s path is too long to share.'
};
/**
 * The folder that a user chose for the team, split where their drive starts: {root, driveRoot, path, drive, personal}. When
 * that isn't known and wasn't given, {status: 'needs-drive-root'}. The path is split as the user gave it, since a drive's
 * app may show a shared folder as a link; `root` is the folder itself. With `create` the folder may be one that isn't there
 * yet (`isNew`); nothing is made here.
 */
export function teamFolder({ root, driveRoot, create = false }, { found = findDrives(), home = os.homedir() } = {}) {
  for (const given of [root, driveRoot]) {
    if (given === undefined) continue;
    requireThat(typeof given === 'string' && path.isAbsolute(given), 'Pass an existing absolute folder');
    requireThat(isFolder(given) || (create && given === root), 'There is no folder at ' + given + '. Nothing was changed');
  }
  requireThat(root !== undefined, 'Pass root, the folder that the team shares');
  const at = path.normalize(root).replace(/(?<=[^\\/:])[\\/]+$/, ''), known = driveOf(at, found) ?? driveOf(realOrNew(at), found);
  if (!known && driveRoot === undefined) return { status: 'needs-drive-root', folder: at };
  const start = driveRoot === undefined ? known.root : path.normalize(driveRoot).replace(/(?<=[^\\/:])[\\/]+$/, '');
  // Above where a drive starts are the account and this computer's own folders.
  requireThat(!known || start === known.root || below(start, known.root) !== undefined, 'The drive starts at ' + known?.root + ', not above it. Nothing was changed');
  requireThat([[home, start], [realFolder(fs.existsSync(home) ? home : path.parse(start).root), realFolder(start)]].every(([own, from]) => below(own, from) === undefined), 'This is more than the shared drive: it has the user\'s own folder in it. Pass where the drive starts. Nothing was changed');
  const typed = splitFolder(at, start), { path: given, problem } = typed.problem === 'outside_drive' ? splitFolder(realOrNew(at), realFolder(start)) : typed;
  requireThat(problem !== 'outside_drive', 'The folder isn\'t inside ' + start + '. Nothing was changed');
  requireThat(!problem, (UNSHAREABLE[problem] ?? 'A folder\'s name there can\'t be used on every computer (' + problem + '). Choose another folder.') + ' Nothing was changed');
  const real = realOrNew(at), realStart = realFolder(start), shared = asOnDisk(realStart, given.split('/')).join('/'), isNew = !isFolder(at), again = isNew ? undefined : sharedAt(realStart, shared);
  requireThat(isNew || (again && realFolder(again) === real), 'The folder can\'t be found again from ' + start + '. Choose it by its own path in the drive. Nothing was changed');
  requireThat(!isNew || !known || !holdsPlaces(known) || isFolder(path.join(realStart, shared.split('/')[0])), 'A new folder has to be inside a folder that the team already has there. Nothing was changed');
  return { root: real, driveRoot: realStart, path: shared, drive: known?.drive ?? 'other', personal: known?.personal ?? false, ...(isNew ? { isNew } : {}) };
}
