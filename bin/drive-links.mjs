// The web address of a shared folder, so that Early's website can open it in the drive. Google Drive and SharePoint only.
// The places where the drives' apps keep it are not documented, so an address is always shown before it is saved, and a
// person pastes it when it isn't found. Early refuses any other form, and the folder with it: see the same rules there.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { below, sharedPathProblem } from './shared-path.mjs';
import { requireThat } from './store.mjs';

const MAX_LENGTH = 2048, GOOGLE = 'https://drive.google.com/drive/folders/';
/** A folder's ID in Google Drive. A new folder first has a value that starts with "local", until the drive has synced it. */
const ID = /^(?!local)[A-Za-z0-9_-]{10,128}$/;
const PRODUCT = { 'google-drive': 'Google Drive', onedrive: 'SharePoint' };

/** Whether folders in this drive can have an address in Early. */
export const hasAddresses = drive => Object.hasOwn(PRODUCT, drive ?? '');

/** The address of a folder in a SharePoint site, from its readable path there; undefined for a personal OneDrive or no folder. */
function inSharePoint(host, folder) {
  const names = folder.split('/').filter(Boolean);
  if (!/^[a-z0-9-]+\.sharepoint\.com$/.test(host) || host.endsWith('-my.sharepoint.com') || names.length < 3 || !['sites', 'teams'].includes(names[0])
    || names.some(name => /^:|^_|^\.+$|\.aspx$/i.test(name) || name === 'Forms')) return undefined;
  return 'https://' + host + '/' + names.map(encodeURIComponent).join('/');
}

/** The one form of an address that Early keeps, from what is in a browser's address bar; undefined when it isn't a folder in this drive. */
function addressIn(text, drive) {
  let url;
  try { url = new URL(text.trim()); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined;
  const isGoogle = url.hostname === 'drive.google.com';
  if (drive !== (isGoogle ? 'google-drive' : 'onedrive')) return undefined;
  let address;
  if (isGoogle) {
    const [, id] = /^\/drive\/(?:u\/\d+\/)?folders\/([^/]+)\/?$/.exec(url.pathname) ?? [];
    address = ID.test(id ?? '') ? GOOGLE + id : undefined;
  } else {
    // A library's own page names the open folder in its query, which is decoded already.
    const isPage = /\/Forms\/[^/]+\.aspx$/i.test(url.pathname);
    try { address = inSharePoint(url.hostname, isPage ? url.searchParams.get('id') ?? url.searchParams.get('RootFolder') ?? '' : decodeURIComponent(url.pathname)); } catch { return undefined; }
  }
  return address?.length <= MAX_LENGTH ? address : undefined;
}

/** Whether this is an address of a folder in this drive, in the form that Early keeps. */
export const isAddress = (value, drive) => typeof value === 'string' && addressIn(value, drive) === value;

/** The address that a user pasted, in the form that Early keeps. */
export function pastedAddress(text, drive) {
  requireThat(typeof text === 'string' && text.trim(), 'Pass address, the folder\'s address in the browser');
  const address = addressIn(text, drive);
  requireThat(address || !/^\s*https:\/\/[^/]+\/:[a-z]:\//i.test(text), 'This is a sharing link. Open this link, then copy the address from the top of the browser. Nothing was changed');
  requireThat(address, 'This isn\'t the address of a folder in ' + PRODUCT[drive] + ' that a team shares. Open the folder in the browser, then copy the address from the top. Nothing was changed');
  return address;
}

const run = (command, args) => execFileSync(command, args, { encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] });

/**
 * What Google Drive's app keeps with a folder: {id}, or {waiting} while the drive hasn't synced a new one yet, or {} when
 * there is nothing. Windows has it in a stream of the folder, and a Mac in an attribute.
 */
export function googleFolder(folder, { platform = process.platform, run: call = run } = {}) {
  let value;
  try { value = (platform === 'darwin' ? call('/usr/bin/xattr', ['-p', 'com.google.drivefs.item-id#S', folder]) : fs.readFileSync(folder + ':user.drive.id', 'utf8')).replace(/\0/g, '').trim(); }
  catch { return {}; }
  return ID.test(value) ? { id: value } : value.startsWith('local') ? { waiting: true } : {};
}

/** The libraries in what `reg export` writes: [{MountPoint, UrlNamespace, FullRemotePath, IsFolderScope}], each only with what it has. */
export function syncedLibraries(text) {
  return text.split(/^\[.*\]\r?$/m).slice(1).map(part => Object.fromEntries([...part.matchAll(/^"([^"\\]+)"="((?:[^"\\]|\\.)*)"\r?$/gm)].map(([, name, value]) => [name, value.replace(/\\(.)/g, '$1')])))
    .filter(({ MountPoint }) => MountPoint);
}
/** The libraries that OneDrive syncs on Windows. `reg export` writes Unicode; what `reg query` prints loses the names that the console's code page doesn't have. */
export function readLibraries(key = 'HKCU\\Software\\SyncEngines\\Providers\\OneDrive') {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'teamearly-libraries-')), file = path.join(folder, 'libraries.reg');
  try {
    run(path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe'), ['export', key, file, '/y']);
    return syncedLibraries(fs.readFileSync(file, 'utf16le'));
  } finally { fs.rmSync(folder, { recursive: true, force: true }); }
}
/** A folder in a synced library: where the library is synced from, and the way from there. */
function inLibrary(folder, libraries) {
  const [library] = libraries.filter(({ MountPoint }) => below(folder, MountPoint, path.win32) !== undefined).sort((a, b) => b.MountPoint.length - a.MountPoint.length);
  // `UrlNamespace` is always the whole library, also when only a folder of it is synced.
  const from = library?.FullRemotePath ?? (library?.IsFolderScope ? undefined : library?.UrlNamespace);
  const [, host, start] = /^https:\/\/([^/]+)\/(.*)$/i.exec(from ?? '') ?? [];
  const address = host && inSharePoint(host.toLowerCase(), start + '/' + below(folder, library.MountPoint, path.win32).split('\\').join('/'));
  return address?.length <= MAX_LENGTH ? address : undefined;
}

/** The address of a folder on this computer, when its drive's app has it; otherwise undefined. It never fails. */
export function addressOf({ root, drive }, { platform = process.platform, libraries = readLibraries } = {}) {
  try {
    if (drive === 'google-drive') { const { id } = googleFolder(root, { platform }); return id && GOOGLE + id; }
    return drive === 'onedrive' && platform === 'win32' ? inLibrary(root, libraries()) : undefined;
  } catch { return undefined; }
}

/** Whether Early keeps addresses and the IDs of folders for this company, as its latest answer said. An older one refuses them. */
export const keepsAddresses = company => company?.outcomeAddressSupported === true;

/**
 * The address to save with a folder that is being chosen: {tries, askAddress?}. The first of `tries` is what is shown; what
 * was approved without one is still good when the drive has it a moment later. `given` is what the user pasted, or null for
 * none, and `known` is the place as Early has it, whose address stays with the same folder. A place takes `null` to lose its address.
 */
export function chosenAddress(company, folder, given, known) {
  if (!keepsAddresses(company) || !hasAddresses(folder.drive)) {
    requireThat(given === undefined || given === null, 'Early can\'t keep the address of this folder. Leave out address. Nothing was changed');
    return { tries: [undefined] };
  }
  const now = known && known.path === folder.path && known.drive === folder.drive && isAddress(known.address, folder.drive) ? known.address : undefined;
  if (given === null) return { tries: [now ? null : undefined] };
  if (given !== undefined) return { tries: [pastedAddress(given, folder.drive)] };
  const found = addressOf(folder), first = found ?? now;
  // A personal OneDrive has no address that a team can use, and a new folder in Google Drive gets its own in a moment.
  const none = first || (folder.drive === 'onedrive' ? folder.personal : googleFolder(folder.root).waiting);
  return { tries: [first, ...(first !== now ? [now] : [])], ...(none ? {} : { askAddress: true }) };
}

/** The one of `tries` whose token the user approved, which can be none; the first before that. */
export const approvedOf = (tries, tokenOf, reviewToken) => tries[Math.max(0, tries.findIndex(link => tokenOf(link) === reviewToken))];

/** An outcome's own folder in Google Drive as its task keeps it: the ID, and the folder it is the ID of. */
export const isDriveFolder = (value, folder) => value !== null && typeof value === 'object' && Object.keys(value).sort().join() === 'folder,id'
  && typeof value.id === 'string' && ID.test(value.id) && value.folder === folder && !sharedPathProblem(folder);
