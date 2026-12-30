// The access to a company in Early, kept for its hour so that a command that only reads doesn't have to ask for it each time.
// It can change the company as well as read it. So it is readable by this computer's user only, in the plugin's settings folder
// and never in a company's, it is never shown, and it is deleted once it ended and at sign-out, which also ends it in Early.
import path from 'node:path';
import { disk as fs } from './memory.mjs';
import { migrationFile, saveMigration } from './migrate-upload.mjs';

const HOUR = 60 * 60 * 1000;
const START = 'access-';
const accessFile = (config, workspace, companyId) => migrationFile(config, workspace, companyId).replace(/([^/\\]+)$/, START + '$1');

function read(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
}
/** Whether Early may still take it. A time further away than its hour comes from a clock that was changed. */
const lasts = kept => typeof kept?.token === 'string' && kept.until > Date.now() && kept.until <= Date.now() + HOUR;

/** Deletes the access to every company here, or only what `which` says of what was kept. */
export function forgetAccess(config, which = () => true) {
  const folder = path.dirname(accessFile(config, '', ''));
  if (!fs.existsSync(folder)) return;
  for (const name of fs.readdirSync(folder)) {
    const file = path.join(folder, name);
    if (name.startsWith(START) && which(read(file))) fs.rmSync(file, { force: true });
  }
}

/** The access kept for one company: {token(), keep(token), forget(token)}. `mcpUrl` is the Early that gave it, the only one it is sent to. */
export function keptAccess({ config, workspace, companyId, mcpUrl }) {
  const file = accessFile(config, workspace, companyId);
  return {
    token() {
      forgetAccess(config, kept => !lasts(kept));
      const kept = read(file);
      return kept?.mcpUrl === mcpUrl ? kept.token : undefined;
    },
    /** Keeps one that Early just took. Its hour is not counted again when it is passed again. */
    keep(token) {
      const kept = read(file);
      if (kept?.token !== token || kept.mcpUrl !== mcpUrl) saveMigration(file, { token, mcpUrl, until: Date.now() + HOUR });
    },
    /** Another conversation may have kept a newer one meanwhile, which stays. */
    forget(token) { if (read(file)?.token === token) fs.rmSync(file, { force: true }); }
  };
}
