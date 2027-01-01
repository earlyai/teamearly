// The Talent pool as a release: the plugin's talent-pool/ tree and the shared assistant workflows
// (under assistant/), each file an entry Early keeps by release. The bundled copy is the offline
// one; a release downloaded from Early is cached under ~/.early-teams/talent-pool/<release>/ in the
// same layout and is used only while every file still matches its sha256.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assistantPlaybooks } from './personal-assistant.mjs';

/** Shown when this plugin has no Talent pool yet: teamearly ships none and gets it from Early after sign-in. */
export const NO_TALENT_POOL = 'Talent pool not found. TeamEarly gets the Talent pool from Early: once you are signed in to your Early account, it is brought in.';
export const ENTRY_KINDS = ['role', 'workflow', 'skill', 'page', 'coach', 'assistant'];
export const ENTRY_PATH_MAX_LENGTH = 300;
/** At most this many Talent pool entries in one download, as for the other download types. */
export const TALENT_POOL_DOWNLOAD_MAX = 500;
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;
const SHA256 = /^[a-f0-9]{64}$/;
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const RELEASE_FILE = 'release.json';
const WITHDRAWN_FILE = 'withdrawn.json';

const fail = message => { throw new Error(message); };
export const sha256 = content => crypto.createHash('sha256').update(content, 'utf8').digest('hex');
export const isRelease = value => typeof value === 'string' && value.length <= 100 && SEMVER.test(value);

/** Semver order (build metadata ignored): negative when a is older than b. */
export function compareReleases(a, b) {
  const parse = value => {
    const [, major, minor, patch, pre] = value.match(SEMVER);
    return { core: [major, minor, patch].map(Number), pre: pre ? pre.split('.') : [] };
  };
  const left = parse(a);
  const right = parse(b);
  for (let index = 0; index < 3; index++) {
    if (left.core[index] !== right.core[index]) return left.core[index] - right.core[index];
  }
  if (!left.pre.length || !right.pre.length) return right.pre.length - left.pre.length;
  for (let index = 0; index < Math.max(left.pre.length, right.pre.length); index++) {
    const x = left.pre[index];
    const y = right.pre[index];
    if (x === undefined || y === undefined) return x === undefined ? -1 : 1;
    if (x === y) continue;
    const numeric = [/^\d+$/.test(x), /^\d+$/.test(y)];
    if (numeric[0] && numeric[1]) return Number(x) - Number(y);
    if (numeric[0] !== numeric[1]) return numeric[0] ? -1 : 1;
    return x < y ? -1 : 1;
  }
  return 0;
}
const newestFirst = (a, b) => compareReleases(b.release, a.release);

/** The bundled release: the plugin version that ships this Talent pool. */
export function pluginVersion() {
  const manifest = JSON.parse(fs.readFileSync(new URL('../.codex-plugin/plugin.json', import.meta.url), 'utf8'));
  if (!isRelease(manifest.version)) fail('The plugin manifest has no valid version');
  return manifest.version;
}

/**
 * The Talent pool's own release name and the oldest plugin that can use it, from
 * talent-pool-release.json: {version, minPluginVersion (or null)}. Released apart from the plugin, so
 * it does not follow the plugin version. Without the file (teamearly carries no Talent pool), the
 * plugin version, with no minimum.
 */
export function talentPoolRelease() {
  const file = new URL('../talent-pool-release.json', import.meta.url);
  if (!fs.existsSync(file)) return { version: pluginVersion(), minPluginVersion: null };
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (!isRelease(saved?.version)) fail('talent-pool-release.json has no valid version');
  if (saved.minPluginVersion !== undefined && saved.minPluginVersion !== null && !isRelease(saved.minPluginVersion)) {
    fail('talent-pool-release.json has an invalid minPluginVersion');
  }
  return { version: saved.version, minPluginVersion: saved.minPluginVersion ?? null };
}

/** A release's minPluginVersion as Early or the cache gives it: a semver version, null (none) or invalid. */
const minPluginOf = item => item?.minPluginVersion === undefined || item.minPluginVersion === null ? null : item.minPluginVersion;

/**
 * Whether this plugin (`version`, default the installed one) can use a release: it names no
 * minPluginVersion, or one no newer than the plugin. An invalid minimum is never usable.
 */
export function compatibleRelease(item, version = pluginVersion()) {
  const min = minPluginOf(item);
  return min === null || (isRelease(min) && compareReleases(min, version) <= 0);
}


/** The installed plugin carries its own Talent pool; a source checkout keeps the legacy product/catalog fallback. */
export function bundledTalentPoolDir() {
  return ['../talent-pool/', '../../../product/catalog/']
    .map(relative => fileURLToPath(new URL(relative, import.meta.url)))
    .find(dir => fs.existsSync(path.join(dir, 'roles', 'README.md')));
}
export const bundledAssistantDir = () => fileURLToPath(new URL('../playbooks/personal-assistant/', import.meta.url));

/** Where releases downloaded from Early are kept; EARLY_TEAMS_TALENT_POOL_CACHE moves it (tests). */
export const talentPoolCacheRoot = (env = process.env) =>
  env.EARLY_TEAMS_TALENT_POOL_CACHE || path.join(os.homedir(), '.early-teams', 'talent-pool');

/** An entry path as Early takes it: relative, forward slashes, at most 300 characters, no `..` or empty segments. */
export function validEntryPath(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= ENTRY_PATH_MAX_LENGTH &&
    value.split('/').every(segment => SEGMENT.test(segment) && segment !== '.' && segment !== '..') && value !== RELEASE_FILE;
}

/** Every regular file under dir as a relative forward-slash path, sorted; dot files and links are skipped. */
function filesUnder(dir, prefix = '') {
  const found = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (item.name.startsWith('.')) continue;
    const relative = prefix + item.name;
    if (item.isDirectory()) found.push(...filesUnder(path.join(dir, item.name), relative + '/'));
    else if (item.isFile()) found.push(relative);
  }
  return found.sort(byText);
}
function byText(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

/** The kind of an entry, from its path. */
export function entryKind(entryPath) {
  if (/^assistant\/[^/]+\.md$/.test(entryPath)) return 'assistant';
  if (/^roles\/.+\/persona\.md$/.test(entryPath)) return 'role';
  if (/^roles\/.+\/playbooks\/[^/]+\.md$/.test(entryPath)) return 'workflow';
  if (/^skills\/[^/]+\/skill\.md$/.test(entryPath)) return 'skill';
  if (entryPath === 'coach/entries.json') return 'coach';
  return 'page';
}

/** One front matter value: quotes removed, a trailing `# comment` dropped; null when empty. */
function scalar(raw) {
  const value = raw.trim();
  if (value.startsWith('"')) {
    const end = value.match(/^"(?:[^"\\]|\\.)*"/)?.[0];
    if (end) { try { return JSON.parse(end); } catch { return end.slice(1, -1); } }
  }
  if (value.startsWith('\'')) {
    const end = value.match(/^'(?:[^']|'')*'/)?.[0];
    if (end) return end.slice(1, -1).replaceAll('\'\'', '\'');
  }
  const plain = value.startsWith('#') ? '' : value.replace(/\s+#.*$/, '').trim();
  return plain === '' ? null : plain;
}

/** The front matter fields (a plain key: value, or a key followed by `- item` lines) and the body after it. */
export function frontMatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  if (!match) return { fields: {}, body: content };
  const fields = {};
  let list = null;
  for (const line of match[1].split(/\r?\n/)) {
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && list) { const value = scalar(item[1]); if (value !== null) list.push(value); continue; }
    const pair = line.match(/^([A-Za-z_][\w-]*):(?:\s+(.*))?$/);
    if (!pair) { list = null; continue; }
    const value = scalar(pair[2] ?? '');
    if (value === null) { list = []; fields[pair[1]] = list; } else { fields[pair[1]] = value; list = null; }
  }
  return { fields, body: content.slice(match[0].length) };
}

const text = value => typeof value === 'string' && value.trim() ? value.trim() : null;
const texts = value => Array.isArray(value) ? value.map(text).filter(Boolean) : text(value) ? [text(value)] : [];

/** The first `# ` heading and the `> ` line under it (null when there is none). */
function headingAndSummary(body) {
  const lines = body.split(/\r?\n/);
  const at = lines.findIndex(line => /^# \S/.test(line));
  if (at === -1) return { title: null, summary: null };
  const next = lines.slice(at + 1).find(line => line.trim() !== '');
  return { title: text(lines[at].slice(2)), summary: next?.startsWith('> ') ? text(next.slice(2)) : null };
}

/** An entry's meta, as the contract names it per kind. */
export function entryMeta(kind, entryPath, content) {
  if (kind === 'role') {
    const { fields, body } = frontMatter(content);
    const defaultName = text(fields.defaultName);
    return { role: entryPath.slice('roles/'.length, -'/persona.md'.length), version: text(fields.version),
      title: headingAndSummary(body).title ?? defaultName, defaultName, description: text(fields.description),
      triggers: texts(fields.triggers), domain: text(fields.domain), draft: text(fields.talent_pool_status ?? fields.catalog_status) === 'draft' };
  }
  if (kind === 'workflow') {
    const [, role, workflow] = entryPath.match(/^roles\/(.+)\/playbooks\/([^/]+)\.md$/);
    return { role, workflow, ...headingAndSummary(frontMatter(content).body) };
  }
  if (kind === 'skill') {
    return { skill: entryPath.split('/')[1], description: text(frontMatter(content).fields.description) };
  }
  if (kind === 'assistant') {
    const workflow = entryPath.slice('assistant/'.length, -'.md'.length);
    const parsed = headingAndSummary(frontMatter(content).body);
    // The bundled assistant workflows carry their title and description in personal-assistant.mjs.
    const bundled = assistantPlaybooks.find(book => book.id === workflow);
    return { workflow, title: text(bundled?.title) ?? parsed.title, summary: text(bundled?.summary) ?? parsed.summary };
  }
  return {};
}

/** The workflow ID a role's "## First job" section names (in backticks), or null. */
export function firstJobOf(source) {
  return String(source ?? '').match(/^## First job\s*\n[^\n]*?`([a-z0-9][a-z0-9-]*)`/m)?.[1] ?? null;
}

/** One entry: {path, kind, content, sha256, bytes, meta}. */
export function talentPoolEntry(entryPath, content) {
  if (!validEntryPath(entryPath)) fail('Invalid Talent pool entry path: ' + entryPath);
  const kind = entryKind(entryPath);
  return { path: entryPath, kind, content, sha256: sha256(content), bytes: Buffer.byteLength(content, 'utf8'),
    meta: entryMeta(kind, entryPath, content) };
}

/** SHA-256 of JSON [[path, sha256], ...] sorted by path. */
export const releaseDigest = entries => sha256(JSON.stringify([...entries]
  .sort((a, b) => byText(a.path, b.path)).map(entry => [entry.path, entry.sha256])));

/** The entries of a Talent pool folder in the bundled (or cached) layout, assistant/ included when present. */
export function folderEntries(dir) {
  return filesUnder(dir).filter(file => file !== RELEASE_FILE)
    .map(file => talentPoolEntry(file, fs.readFileSync(path.join(dir, ...file.split('/')), 'utf8')));
}

/** The release this plugin ships: its talent-pool/ tree and the shared assistant workflows under assistant/. */
export function buildRelease({ release = talentPoolRelease().version, minPluginVersion = talentPoolRelease().minPluginVersion, talentPoolDir = bundledTalentPoolDir(), assistantDir = bundledAssistantDir() } = {}) {
  if (!isRelease(release)) fail('A release is named by a semver version');
  if (!talentPoolDir || !fs.existsSync(path.join(talentPoolDir, 'roles'))) fail('Talent pool not found');
  const entries = [...folderEntries(talentPoolDir),
    ...filesUnder(assistantDir).filter(file => file.endsWith('.md'))
      .map(file => talentPoolEntry('assistant/' + file, fs.readFileSync(path.join(assistantDir, file), 'utf8')))]
    .sort((a, b) => byText(a.path, b.path));
  const paths = new Set(entries.map(entry => entry.path));
  if (paths.size !== entries.length) fail('The Talent pool has two entries with one path');
  for (const entry of entries.filter(item => item.kind === 'role')) {
    if (!isRelease(entry.meta.version)) fail('Talent pool role ' + entry.meta.role + ' has no semver version');
  }
  return { release, releaseSha256: releaseDigest(entries), entries, minPluginVersion };
}

/** A cached release, when its release.json is whole and every file still matches its sha256; otherwise null. */
export function readCachedRelease(root, release) {
  if (!isRelease(release)) return null;
  const dir = path.join(root, release);
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(dir, RELEASE_FILE), 'utf8'));
    if (saved?.release !== release || !Array.isArray(saved.entries) || !saved.entries.length ||
      !saved.entries.every(entry => validEntryPath(entry?.path) && SHA256.test(entry?.sha256 ?? '')) ||
      releaseDigest(saved.entries) !== saved.releaseSha256) return null;
    for (const entry of saved.entries) {
      const file = path.join(dir, ...entry.path.split('/'));
      if (!fs.lstatSync(file).isFile() || sha256(fs.readFileSync(file, 'utf8')) !== entry.sha256) return null;
    }
    if (!fs.existsSync(path.join(dir, 'roles'))) return null;
    return { source: 'early', release, releaseSha256: saved.releaseSha256, dir, minPluginVersion: minPluginOf(saved),
      entries: saved.entries.map(({ path: entryPath, sha256: digest }) => ({ path: entryPath, sha256: digest })) };
  } catch {
    return null;
  }
}

/** Every valid cached release, newest first, each with `withdrawn` (Early withdrew it: {at, reason}) or null. */
export function cachedReleases(env = process.env) {
  const root = talentPoolCacheRoot(env);
  let names = [];
  try { names = fs.readdirSync(root); } catch { return []; }
  const withdrawn = withdrawnReleases(env);
  return names.filter(isRelease).map(name => readCachedRelease(root, name)).filter(Boolean)
    .map(cached => ({ ...cached, withdrawn: withdrawn[cached.release] ?? null })).sort(newestFirst);
}

/**
 * The releases Early has withdrawn, as this machine last heard: {release: {at, reason}}. Kept in the
 * cache's withdrawn.json, as Early reports them; a withdrawn release stays
 * readable by name but is never the one in use.
 */
export function withdrawnReleases(env = process.env) {
  try {
    const saved = JSON.parse(fs.readFileSync(path.join(talentPoolCacheRoot(env), WITHDRAWN_FILE), 'utf8'));
    return saved && typeof saved.releases === 'object' && !Array.isArray(saved.releases)
      ? Object.fromEntries(Object.entries(saved.releases).filter(([name, value]) => isRelease(name) && value && typeof value === 'object'))
      : {};
  } catch {
    return {};
  }
}

/** Records Early's withdrawals: `changes` is {release: {at, reason} (withdrawn) or null (not withdrawn)}. Returns the releases changed. */
export function recordWithdrawn(changes, env = process.env) {
  const current = withdrawnReleases(env);
  const changed = Object.entries(changes).filter(([name, value]) => isRelease(name) &&
    JSON.stringify(current[name] ?? null) !== JSON.stringify(value ?? null)).map(([name]) => name);
  if (!changed.length) return [];
  const next = { ...current };
  for (const name of changed) { if (changes[name]) next[name] = changes[name]; else delete next[name]; }
  const root = talentPoolCacheRoot(env);
  fs.mkdirSync(root, { recursive: true });
  const temporary = path.join(root, '.' + WITHDRAWN_FILE + '-' + process.pid + '-' + crypto.randomBytes(6).toString('hex'));
  fs.writeFileSync(temporary, JSON.stringify({ releases: next }, null, 2) + '\n');
  fs.renameSync(temporary, path.join(root, WITHDRAWN_FILE));
  return changed.sort(compareReleases);
}

/** The bundled Talent pool, resolved. */
export function bundledTalentPool(env = process.env) {
  const dir = bundledTalentPoolDir();
  if (!dir) return null;
  const { version: release, minPluginVersion } = talentPoolRelease();
  return { source: 'bundled', release, dir, minPluginVersion, withdrawn: withdrawnReleases(env)[release] ?? null };
}

/**
 * The Talent pool to read roles from: `folder` (an absolute Talent pool folder, --talent-pool); a
 * named `release` (bundled or cached, withdrawn or not); otherwise the newest one Early has not
 * withdrawn and this plugin can use, bundled or cached (the bundled one on a tie), else the bundled one.
 * {source: early|bundled|folder, release, dir}.
 */
export function resolveTalentPool({ folder, release, env = process.env } = {}) {
  if (folder) return { source: 'folder', release: null, dir: folder };
  const bundled = bundledTalentPool(env);
  if (release !== undefined) {
    if (!isRelease(release)) fail('A Talent pool release is a semver version');
    if (bundled?.release === release) return bundled;
    return readCachedRelease(talentPoolCacheRoot(env), release) ?? fail('Talent pool release ' + release + ' is not available here');
  }
  // A release that needs a newer plugin is skipped: it may rely on something this plugin cannot do.
  // The bundled files already ship with this code. The minimum gates separately distributed files.
  const usable = [bundled, ...cachedReleases(env)].filter(pool => pool && !pool.withdrawn && (pool === bundled || compatibleRelease(pool)));
  const newest = usable.reduce((best, pool) => !best || compareReleases(pool.release, best.release) > 0 ? pool : best, null);
  return newest ?? bundled ?? fail(NO_TALENT_POOL);
}

/** A role's version in a Talent pool folder, or null when it lacks the role. */
function roleVersionIn(dir, roleId) {
  try {
    return text(frontMatter(fs.readFileSync(path.join(dir, 'roles', ...roleId.split('/'), 'persona.md'), 'utf8')).fields.version);
  } catch {
    return null;
  }
}

/**
 * The Talent pool a hire of `roleId` with no version reads: the one in use when it has the role, else
 * the newest other local one Early has not withdrawn that has it (the bundled one on a tie), else
 * null. A release cached from Early can rank above the bundled Talent pool yet lack a role this
 * build added, such as a leftover test release; the bundled role is then used, not refused.
 */
export function talentPoolForRole(roleId, env = process.env) {
  if (typeof roleId !== 'string') return null;
  const inUse = resolveTalentPool({ env });
  if (roleVersionIn(inUse.dir, roleId)) return inUse;
  const usable = [bundledTalentPool(env), ...cachedReleases(env)].filter(pool => pool && !pool.withdrawn)
    .sort((a, b) => compareReleases(b.release, a.release) || (a.source === 'bundled' ? -1 : b.source === 'bundled' ? 1 : 0));
  return usable.find(pool => roleVersionIn(pool.dir, roleId)) ?? null;
}

/** Every local Talent pool: the bundled one, then the cached releases, newest first, withdrawn ones last. */
export const localTalentPools = (env = process.env) => {
  const pools = [bundledTalentPool(env), ...cachedReleases(env)].filter(Boolean);
  return [...pools.filter(pool => !pool.withdrawn), ...pools.filter(pool => pool.withdrawn)];
};

/** A local Talent pool (as localTalentPools orders them) that has this role at exactly this version, or null. */
export function talentPoolWithRole(roleId, version, env = process.env) {
  if (typeof roleId !== 'string' || typeof version !== 'string') return null;
  return localTalentPools(env).find(pool => roleVersionIn(pool.dir, roleId) === version) ?? null;
}

/** The roles of a Talent pool as hiring needs them, ordered by role, each with its workflows. */
/** With `withContent` (the dashboard's not-hired drawer), each role and workflow also carries its Markdown. */
export function talentPoolRoleList(pool, {withContent = false} = {}) {
  const entries = filesUnder(path.join(pool.dir, 'roles')).map(file => 'roles/' + file)
    .filter(file => ['role', 'workflow'].includes(entryKind(file)))
    .map(file => talentPoolEntry(file, fs.readFileSync(path.join(pool.dir, ...file.split('/')), 'utf8')));
  return entries.filter(entry => entry.kind === 'role').map(entry => ({ ...entry.meta,
    ...(frontMatter(entry.content).fields.readyOnHire === 'true' ? {readyOnHire:true} : {}),
    ...(withContent ? { content: entry.content } : {}) }))
    .sort((a, b) => byText(a.role, b.role))
    .map(role => ({ ...role, workflows: entries.filter(entry => entry.kind === 'workflow' && entry.meta.role === role.role)
      .map(entry => ({ workflow: entry.meta.workflow, title: entry.meta.title, summary: entry.meta.summary, ...(withContent ? { content: entry.content } : {}) }))
      .sort((a, b) => byText(a.workflow, b.workflow)) }));
}

/** Early's withdrawn value for a listed release ({at, by} or null) as the cache keeps it: {at, reason} or null. */
const withdrawnOf = item => item?.withdrawn && typeof item.withdrawn === 'object'
  ? { at: typeof item.withdrawn.at === 'string' ? item.withdrawn.at : null,
    reason: typeof item.withdrawn.reason === 'string' ? item.withdrawn.reason : null } : null;

/**
 * What to fetch from Early, from its release list (list_talent_pool_releases' shape, downloaded with
 * includeWithdrawn) and the role versions an import needs ([{role, version}]): a newer release than
 * the one in use, and a release holding each needed role version no local Talent pool has (one Early
 * has not withdrawn first). First records which listed releases Early has withdrawn or restored, so
 * a withdrawn one is never the one in use; that is the only thing it writes, and only in the cache.
 */
export function talentPoolStatus(releases, needs = [], env = process.env) {
  const listed = Array.isArray(releases) ? releases : Array.isArray(releases?.releases) ? releases.releases : null;
  if (!listed) fail('Early returned an unexpected Talent pool release list');
  const known = listed.filter(item => item && isRelease(item.release)).sort(newestFirst);
  const withdrawnHere = recordWithdrawn(Object.fromEntries(known.filter(item => Object.hasOwn(item, 'withdrawn'))
    .map(item => [item.release, withdrawnOf(item)])), env);
  // Releases that need a newer plugin are not used here; the newest of them is reported as needsNewerPlugin.
  const early = known.filter(item => !withdrawnOf(item) && compatibleRelease(item));
  const tooNew = known.find(item => !withdrawnOf(item) && !compatibleRelease(item));
  let inUse = null;
  try { inUse = resolveTalentPool({ env }); } catch (error) {
    if (error?.message !== NO_TALENT_POOL) throw error; // none here yet: every Early release is newer
  }
  const newest = early[0] ?? null;
  const fetch = [];
  const fetchOf = (item, need) => {
    let entry = fetch.find(each => each.release === item.release);
    if (!entry) fetch.push(entry = { release: item.release, need, roles: [] });
    return entry;
  };
  const newer = Boolean(newest && (!inUse || compareReleases(newest.release, inUse.release) > 0));
  if (newer) fetchOf(newest, 'newer');
  const missing = [];
  const seen = new Set();
  const holders = [...early, ...known.filter(item => withdrawnOf(item) && compatibleRelease(item))];
  for (const { role, version } of needs) {
    const id = role + '@' + version;
    if (seen.has(id) || talentPoolWithRole(role, version, env)) continue;
    seen.add(id);
    const holder = holders.find(item => Array.isArray(item.roles) &&
      item.roles.some(entry => entry?.role === role && entry?.version === version));
    if (holder) fetchOf(holder, 'roles').roles.push({ role, version });
    else missing.push({ role, version });
  }
  const needsNewerPlugin = tooNew && (!newest || compareReleases(tooNew.release, newest.release) > 0)
    ? { release: tooNew.release, minPluginVersion: tooNew.minPluginVersion } : null;
  return { inUse: inUse ? { release: inUse.release, source: inUse.source } : null, newest: newest?.release ?? null, newer, fetch, missing,
    ...(needsNewerPlugin ? { needsNewerPlugin } : {}),
    withdrawn: Object.keys(withdrawnReleases(env)).sort(compareReleases), ...(withdrawnHere.length ? { withdrawnChanged: withdrawnHere } : {}) };
}


/**
 * A get_talent_pool_release result checked as the cache will keep it: its release, digest and entries
 * [{path, kind, sha256, bytes}] with valid paths and a releaseSha256 that matches them.
 */
export function checkedManifest(manifest, release) {
  if (!manifest || typeof manifest !== 'object' || manifest.release !== release || !isRelease(release)) {
    fail('Early returned no valid manifest for Talent pool release ' + release);
  }
  const entries = manifest.entries;
  if (!Array.isArray(entries) || !entries.length || !entries.every(entry => entry && validEntryPath(entry.path) &&
    ENTRY_KINDS.includes(entry.kind) && SHA256.test(entry.sha256 ?? '') && Number.isSafeInteger(entry.bytes) && entry.bytes >= 0)) {
    fail('Early\'s Talent pool release lists an invalid entry');
  }
  if (new Set(entries.map(entry => entry.path)).size !== entries.length) fail('Early\'s Talent pool release lists a path twice');
  if (releaseDigest(entries) !== manifest.releaseSha256) fail('Early\'s Talent pool release does not match its digest');
  const min = minPluginOf(manifest);
  if (min !== null && !isRelease(min)) fail('Early\'s Talent pool release names an invalid minPluginVersion');
  return { release, releaseSha256: manifest.releaseSha256, minPluginVersion: min,
    entries: entries.map(({ path: entryPath, kind, sha256: digest, bytes }) => ({ path: entryPath, kind, sha256: digest, bytes })) };
}

/** The folder a release is assembled in before it is moved into place. */
export const incomingDir = (root, release) => path.join(root, '.incoming-' + release);

/** Where a release's checked manifest is kept while its entries are still being downloaded. */
const manifestFile = (root, release) => path.join(root, '.manifest-' + release + '.json');

/** The checked manifest kept for a release being downloaded, or null. */
export function keptManifest(root, release) {
  try { return checkedManifest(JSON.parse(fs.readFileSync(manifestFile(root, release), 'utf8')), release); } catch { return null; }
}

/** Keeps a checked manifest until its release is in the cache (finishRelease) or refused (stageDownload). */
export function keepManifest(root, manifest) {
  fs.mkdirSync(root, { recursive: true });
  fs.writeFileSync(manifestFile(root, manifest.release), JSON.stringify(manifest) + '\n');
}
const dropManifest = (root, release) => fs.rmSync(manifestFile(root, release), { force: true });

/** What an Early that cannot send the Talent pool through a download is told. */
export const UPDATE_EARLY = 'This Early does not send the Talent pool through downloads yet; update Early, then try again';

/**
 * The release list a download returned for talentPoolReleases, as list_talent_pool_releases returns
 * it. Only a field the request asked for is checked: Early sends null or [] for one it was not asked.
 */
export function downloadedReleases(body) {
  if (!Array.isArray(body?.talentPoolReleases)) fail(UPDATE_EARLY);
  return body.talentPoolReleases;
}

/**
 * The manifests a download returned for talentPoolManifests `asked` (a release, or null for the
 * newest), in order: `manifests` holds each one served, as get_talent_pool_release returns it, or
 * null when Early has none; `deferred` the asked ones that did not fit this download
 * (remaining.talentPoolManifests), still to download, never taken as missing. Early always serves
 * the first.
 */
export function downloadedManifests(body, asked) {
  const items = body?.talentPoolManifests;
  if (!Array.isArray(items)) fail(UPDATE_EARLY);
  const deferred = body?.remaining?.talentPoolManifests ?? [];
  const unexpected = () => fail('Early returned an unexpected download result');
  if (!Array.isArray(deferred) || items.length + deferred.length !== asked.length || (asked.length && !items.length)) unexpected();
  const same = (got, named) => named === null ? got === null || got === 'newest' : got === named;
  if (!deferred.every((got, index) => same(got, asked[items.length + index]))) unexpected();
  const manifests = items.map((item, index) => {
    const named = asked[index];
    if (!item || typeof item !== 'object' || (named !== null && item.release !== named) ||
      (item.found !== false && !isRelease(item.release))) unexpected();
    return item.found === false ? null : item;
  });
  return { manifests, deferred: asked.slice(items.length) };
}

/** The manifest entries not yet in the incoming folder with their sha256. */
export function pendingEntries(root, manifest) {
  const dir = incomingDir(root, manifest.release);
  return manifest.entries.filter(entry => {
    try { return sha256(fs.readFileSync(path.join(dir, ...entry.path.split('/')), 'utf8')) !== entry.sha256; } catch { return true; }
  });
}

/**
 * Checks one download's Talent pool items against what was asked, in order, and the manifest's digests,
 * then writes them to the incoming folder. Any mismatch removes that folder and refuses, so the cache
 * never keeps a file Early did not publish.
 */
export function stageDownload(root, manifest, asked, body) {
  const dir = incomingDir(root, manifest.release);
  const items = body?.talentPool;
  const remaining = body?.remaining?.talentPool ?? [];
  const same = (item, wanted) => item && item.release === manifest.release && item.path === wanted.path;
  const shaped = Array.isArray(items) && Array.isArray(remaining) && items.length + remaining.length === asked.length &&
    items.every((item, index) => same(item, asked[index])) &&
    remaining.every((item, index) => same(item, asked[items.length + index]));
  const refuse = message => { fs.rmSync(dir, { recursive: true, force: true }); dropManifest(root, manifest.release); fail(message); };
  if (!shaped) refuse(Array.isArray(items) ? 'Early returned an unexpected download result' : 'This Early does not download the Talent pool yet');
  const byPath = new Map(manifest.entries.map(entry => [entry.path, entry]));
  for (const item of items) {
    const expected = byPath.get(item.path);
    if (item.found === false) refuse('Early\'s Talent pool release ' + manifest.release + ' has no ' + item.path);
    if (typeof item.content !== 'string' || sha256(item.content) !== expected.sha256 || item.sha256 !== expected.sha256 ||
      Buffer.byteLength(item.content, 'utf8') !== expected.bytes) {
      refuse('Early\'s ' + item.path + ' does not match its digest, so nothing was kept');
    }
  }
  for (const item of items) {
    const file = path.join(dir, ...item.path.split('/'));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, item.content);
  }
  return items.length;
}

/**
 * Moves a complete incoming release into place with its release.json; an invalid copy already there
 * is replaced. When a valid copy of the same release is already there (another fetch finished it),
 * the incoming folder is removed and that copy is kept.
 */
export function finishRelease(root, manifest) {
  const dir = incomingDir(root, manifest.release);
  dropManifest(root, manifest.release);
  if (readCachedRelease(root, manifest.release)?.releaseSha256 === manifest.releaseSha256) {
    fs.rmSync(dir, { recursive: true, force: true });
    return;
  }
  fs.writeFileSync(path.join(dir, RELEASE_FILE), JSON.stringify({ release: manifest.release, releaseSha256: manifest.releaseSha256,
    ...(minPluginOf(manifest) ? { minPluginVersion: manifest.minPluginVersion } : {}),
    entries: manifest.entries.map(({ path: entryPath, sha256: digest }) => ({ path: entryPath, sha256: digest })) }, null, 2) + '\n');
  const target = path.join(root, manifest.release);
  if (fs.existsSync(target)) {
    const old = path.join(root, '.replaced-' + manifest.release + '-' + process.pid + '-' + crypto.randomBytes(6).toString('hex'));
    fs.renameSync(target, old);
    fs.renameSync(dir, target);
    fs.rmSync(old, { recursive: true, force: true });
  } else {
    fs.renameSync(dir, target);
  }
  if (!readCachedRelease(root, manifest.release)) fail('The Talent pool release could not be kept');
}

