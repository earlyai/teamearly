// Installed build identity and the update check behind the plugin's hooks and /teamearly:update.
// Staff on the QA channel follow main and see that they are on a QA build; customers follow release
// tags and never see a channel. The check is throttled, bounded by a timeout, and quiet on failure.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { channelFor, readBackendSettings } from './backend.mjs';
import { NEWCOMER_REMINDER, promptWelcome, sessionReminder } from './session-reminder.mjs';
import { NEW_ID, OLD_ID } from './plugin-id.mjs';
import { signInRequiredState } from './sign-in-gate.mjs';

export { NEW_ID, OLD_ID };

const SEMVER = /^\d+\.\d+\.\d+$/;
const HOUR = 60 * 60 * 1000;
/** How old a saved check may be before an event fetches again. */
export const CHECK_INTERVAL = { SessionStart: HOUR, UserPromptSubmit: 3 * HOUR };
const FETCH_TIMEOUT_MS = 4000;
const REMEMBERED_SESSIONS = 50;

const compareVersions = (a, b) => {
  const right = b.split('.').map(Number);
  return a.split('.').map(Number).reduce((order, value, i) => order || Math.sign(value - right[i]), 0);
};

/**
 * The installed build, read from the host's cache path: plugins/cache/<marketplace>/<plugin>/<folder>.
 * A release install's folder is its version; a QA install's folder starts with the source commit.
 * Returns undefined for a source checkout.
 */
export function installedBuild(pluginRoot) {
  const parts = fileURLToPath(pluginRoot).split(/[\\/]/).filter(Boolean);
  const cache = parts.findIndex((part, index) => part === 'cache' && parts[index - 1] === 'plugins');
  const [marketplace, plugin, folder] = cache === -1 ? [] : parts.slice(cache + 1, cache + 4);
  if (!marketplace || !plugin || !folder) return undefined;
  if (SEMVER.test(folder)) return { marketplace, plugin, version: folder };
  const commit = folder.match(/^([0-9a-f]{7,40})(?:-|$)/)?.[1];
  return commit ? { marketplace, plugin, commit } : { marketplace, plugin };
}

function repository(pluginRoot) {
  const value = JSON.parse(fs.readFileSync(new URL('distribution.json', pluginRoot), 'utf8'));
  if (!/^[\w.-]+\/[\w.-]+$/.test(value?.repository ?? '') || !/^[\w./-]+$/.test(value?.ref ?? '')) {
    throw new Error('Invalid distribution.json');
  }
  return value;
}

/** The release version this bundle was built from (main carries the last release's version). */
function bundleVersion(pluginRoot) {
  const version = JSON.parse(fs.readFileSync(new URL('.codex-plugin/plugin.json', pluginRoot), 'utf8')).version;
  return SEMVER.test(version) ? version : undefined;
}

/** Everything a caller needs to describe this install. Production never carries a channel. */
export function buildInfo(pluginRoot, env = process.env) {
  const channel = channelFor(pluginRoot, readBackendSettings(pluginRoot), env);
  const installed = installedBuild(pluginRoot);
  return { channel, installed, version: bundleVersion(pluginRoot) };
}

const readJson = (file) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
};

/**
 * The host's installs (plugin@marketplace and scope) of `name` that are active next to this install:
 * installed for the user, or for the project in `cwd` (project or local scope), and not turned off in
 * the user's, the project's or the local settings (local wins, then project, then user, as in Claude
 * Code). Read from the Claude Code folder this install lives in, so a separate config folder is
 * respected. Empty for a source checkout or when the host's records cannot be read.
 */
export function activeInstallScopes(pluginRoot, name, cwd) {
  const parts = fileURLToPath(pluginRoot).split(path.sep);
  const cache = parts.findIndex((part, index) => part === 'cache' && parts[index - 1] === 'plugins');
  if (cache === -1) return [];
  const configDir = parts.slice(0, cache - 1).join(path.sep) || path.sep;
  const installed = readJson(path.join(configDir, 'plugins', 'installed_plugins.json'))?.plugins;
  if (!installed || typeof installed !== 'object') return [];
  const here = typeof cwd === 'string' && cwd ? path.resolve(cwd) : undefined;
  const switches = (file) => {
    const value = readJson(file)?.enabledPlugins;
    return value && typeof value === 'object' ? value : {};
  };
  const enabled = {
    ...switches(path.join(configDir, 'settings.json')),
    ...(here ? switches(path.join(here, '.claude', 'settings.json')) : {}),
    ...(here ? switches(path.join(here, '.claude', 'settings.local.json')) : {})
  };
  const found = [];
  for (const [id, entries] of Object.entries(installed)) {
    if (!id.startsWith(name + '@') || enabled[id] === false || !Array.isArray(entries)) continue;
    for (const scope of ['user', 'project', 'local']) {
      if (entries.some((entry) => entry?.scope === scope && (scope === 'user' ||
        (here && typeof entry?.projectPath === 'string' && path.resolve(entry.projectPath) === here)))) found.push({ id, scope });
    }
  }
  return found.sort((a, b) => a.id.localeCompare(b.id) || a.scope.localeCompare(b.scope));
}

/** The install IDs of `name` active next to this install (see activeInstallScopes). */
export function activeInstalls(pluginRoot, name, cwd) {
  return [...new Set(activeInstallScopes(pluginRoot, name, cwd).map(({ id }) => id))].sort();
}

/** This install's own ID name, from its cache folder. */
const ownId = (info) => info.installed?.plugin;


export function parseLatest(channel, output, ref = 'main') {
  const refs = output.split('\n').map((line) => line.trim().split(/\s+/)).filter(([sha, name]) => sha && name);
  if (channel === 'qa') {
    const commit = refs.find(([, name]) => name === 'refs/heads/' + ref)?.[0];
    return /^[0-9a-f]{40}$/.test(commit ?? '') ? { commit } : undefined;
  }
  const versions = refs.map(([, name]) => name.replace(/^refs\/tags\//, '').replace(/\^\{\}$/, ''))
    .filter((name) => SEMVER.test(name)).sort(compareVersions);
  return versions.length ? { version: versions.at(-1) } : undefined;
}

/** Whether `latest` is a different (QA) or higher (production) build than the installed one. */
export function isNewer(installed, latest) {
  if (!installed || !latest) return false;
  if (latest.commit) return Boolean(installed.commit) && !latest.commit.startsWith(installed.commit);
  if (latest.version) return Boolean(installed.version) && compareVersions(latest.version, installed.version) > 0;
  return false;
}

/** git ls-remote arguments; options must come before the URL or git reads them as ref patterns. */
export function lsRemoteArgs(channel, repo, ref) {
  const url = 'https://github.com/' + repo + '.git';
  return channel === 'qa' ? ['ls-remote', url, 'refs/heads/' + ref] : ['ls-remote', '--tags', url];
}

/** Reads the newest build with git, using the user's own git access; never prompts. */
export function fetchLatest(pluginRoot, channel) {
  const { repository: repo, ref } = repository(pluginRoot);
  const args = lsRemoteArgs(channel, repo, ref);
  const output = execFileSync('git', args, {
    encoding: 'utf8', timeout: FETCH_TIMEOUT_MS, stdio: ['ignore', 'pipe', 'ignore'],
    // Never ask for anything: no terminal, GUI askpass or SSH passphrase prompts.
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never', GIT_ASKPASS: '', SSH_ASKPASS: '',
      GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' }
  });
  return parseLatest(channel, output, ref);
}

export function stateFile(env = process.env) {
  return path.join(env.CLAUDE_PLUGIN_DATA || path.join(os.homedir(), '.early-teams'), 'update-check.json');
}

function readState(file) {
  try {
    const state = JSON.parse(fs.readFileSync(file, 'utf8'));
    return state && typeof state === 'object' ? state : {};
  } catch {
    return {};
  }
}

function writeState(file, state) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(temp, JSON.stringify(state));
    fs.renameSync(temp, file);
  } catch {
    // The check is advisory; a read-only home only means it runs again next time.
  }
}

const shortCommit = (commit) => commit.slice(0, 12);

export function qaLabel(info) {
  const build = info.installed?.commit ? 'QA build ' + shortCommit(info.installed.commit) : 'QA (source checkout)';
  return 'TeamEarly ' + build + (info.version ? ', after release ' + info.version : '') + '.';
}

export function updateNotice(info, latest, codex = false) {
  const what = latest.commit
    ? 'A newer TeamEarly QA build is available (' + shortCommit(latest.commit) + ').'
    : 'A newer version of TeamEarly is available (' + latest.version + ').';
  return what + (codex ? ' Ask me to update it.' : ' Run /teamearly:update, or ask Claude to update it.');
}

/**
 * Handles one hook event and returns the hook's JSON output, or undefined for no output.
 * `deps` lets tests replace the clock, fetch and state file.
 */
const SIGN_IN_FIRST = 'TeamEarly: build and work with an AI team that knows your company. To start, say ' +
  '"Create my TeamEarly company". TeamEarly works with your Early account.';
const SIGN_IN_TO_CONTINUE = 'TeamEarly: sign in to your Early account to continue: say "Sign me in to TeamEarly" or ' +
  'run /teamearly:sign-in.';

export function handleHook(event, input, pluginRoot, deps = {}) {
  const env = deps.env ?? process.env;
  const now = deps.now ?? Date.now();
  const fetch = deps.fetch ?? fetchLatest;
  const file = deps.stateFile ?? stateFile(env);
  if (!(event in CHECK_INTERVAL)) return undefined;

  const info = buildInfo(pluginRoot, env);
  const installs = deps.activeInstalls ?? activeInstalls;
  // With both IDs installed, the old one stays silent so nothing is shown twice; teamearly speaks.
  if (ownId(info) === OLD_ID && installs(pluginRoot, NEW_ID, input?.cwd).length) return undefined;
  const messages = [];
  const context = [];
  if (event === 'SessionStart' && info.channel === 'qa') {
    messages.push(qaLabel(info));
    context.push(qaLabel(info) + ' This is an internal QA install of the plugin.');
  }
  // teamearly: 'none' when this computer never confirmed a sign-in (or signed out), 'expired' when the
  // daily check is due; undefined where sign-in is optional.
  let signIn;
  try { signIn = (deps.signIn ?? signInRequiredState)(pluginRoot, env, now); } catch { signIn = undefined; }
  if (event === 'SessionStart') {
    const reminder = (deps.reminder ?? sessionReminder)(env);
    // A newcomer's reminder says to create a company; before a confirmed sign-in, signing in comes first.
    const newcomer = !reminder || reminder.startsWith(NEWCOMER_REMINDER);
    if (reminder && !(signIn === 'none' && newcomer)) {
      messages.push(reminder);
      context.push('The one-line TeamEarly session reminder was already shown to the user. It is not the ' +
        'TeamEarly welcome: a newcomer still gets the welcome.');
    }
    if (signIn === 'none') {
      messages.push(newcomer ? SIGN_IN_FIRST : SIGN_IN_TO_CONTINUE);
      // They may be signed in already: the web's setup signs in before the first session.
      context.push('Company work is refused until sign-in is confirmed, which has not happened on this computer yet. The user ' +
        'may already be signed in: on the first request for company work, call whoami when it is available. If it works, confirm quietly with ' +
        'begin_download and verify-sign-in, and never ask them to sign in; otherwise sign them in, then go on with their request.');
    }
    if (signIn === 'expired') {
      // Signed in before: not told again, but if Early's own sign-in lapsed too, they hear it up front.
      context.push('TeamEarly\'s daily sign-in check is due. On the first TeamEarly request this session, ' +
        'call whoami before anything else: if it works, confirm quietly with begin_download and verify-sign-in; ' +
        'if it fails, tell the user their Early sign-in has ended and sign them in before any company work.');
    }
  }

  // The welcome offers to create or join a company; before sign-in, it waits for the create or join result.
  if (event === 'UserPromptSubmit' && signIn !== 'none') {
    let welcome;
    try { welcome = (deps.welcome ?? promptWelcome)(input?.prompt, env, now); } catch { welcome = undefined; }
    if (welcome) {
      messages.push(welcome);
      context.push('The app just showed the user the approved TeamEarly welcome. Do not repeat it; ' +
        'continue with their request.');
    }
  }

  const latest = newBuild(info, event, input?.session_id, pluginRoot, { now, fetch, file });
  if (latest) {
    messages.push(updateNotice(info, latest));
    context.push('A newer TeamEarly build is available. Do not interrupt the current work for it. ' +
      'If the user wants to update, follow the /teamearly:update workflow.');
  }

  if (event === 'SessionStart' && ownId(info) === NEW_ID) {
    const scopes = deps.activeInstallScopes ?? activeInstallScopes;
    // Offer to remove an early-teams install only where teamearly's own install covers it: user covers
    // user and local, project covers project and local, local covers local. A project install is shared
    // with teammates through the project's settings, so only a project teamearly may replace it.
    const covers = { user: ['user', 'local'], project: ['project', 'local'], local: ['local'] };
    const mine = new Set(scopes(pluginRoot, NEW_ID, input?.cwd).flatMap(({ scope }) => covers[scope] ?? []));
    const both = scopes(pluginRoot, OLD_ID, input?.cwd);
    const old = both.filter(({ scope }) => mine.has(scope));
    if (both.length && !old.length) {
      const wider = [...new Set(both.map(({ scope }) => scope))];
      messages.push('TeamEarly\'s commands appear twice here because ' + OLD_ID + ' is installed more widely than ' +
        NEW_ID + ' (' + wider.join(', ') + ' scope). Both work on the same company. ' +
        (wider.includes('project')
          ? 'The project\'s ' + OLD_ID + ' is shared with teammates; whoever manages the project decides when it changes.'
          : 'Install ' + NEW_ID + ' for your user to be offered the old one\'s removal.'));
      context.push('The old TeamEarly plugin ID is installed more widely than this one, so commands appear twice. ' +
        'Do not offer to uninstall it; mention this only if the user asks about the duplicates.');
    }
    if (old.length) {
      const commands = old.map(({ id, scope }) => 'claude plugin uninstall ' + id + (scope === 'user' ? '' : ' --scope ' + scope));
      messages.push('TeamEarly is installed twice, as ' + OLD_ID + ' and ' + NEW_ID + ', so its commands appear twice. ' +
        'Your company and sign-in are shared. To remove the old one, ask Claude or run: ' + commands.join(' && '));
      context.push('The old TeamEarly plugin ID is still installed next to this one (' + [...new Set(old.map(({ id }) => id))].join(', ') + '). ' +
        'Offer once, at a natural point, to remove it; company data and the Early sign-in are shared and stay. ' +
        'Only with the user\'s yes, run ' + commands.map((c) => '`' + c + '`').join(' then ') +
        ', then tell them to run /reload-plugins. Do not interrupt the current work for it.');
    }
  }

  if (!messages.length) return undefined;
  return {
    systemMessage: messages.join('\n'),
    hookSpecificOutput: { hookEventName: event, additionalContext: context.join(' ') }
  };
}

/** The newest build, when it is newer than this one and this conversation was not told of it yet. Checks at most once per interval. */
function newBuild(info, event, conversation, pluginRoot, { now, fetch, file }) {
  if (!info.installed?.commit && !info.installed?.version) return undefined;
  const state = readState(file);
  const sameChannel = state.channel === info.channel;
  if (!sameChannel || !(now - (state.checkedAt ?? 0) < CHECK_INTERVAL[event])) {
    let latest = sameChannel ? state.latest : undefined;
    try {
      latest = fetch(pluginRoot, info.channel) ?? latest;
    } catch {
      // Offline or no access: keep what we knew and try again after the interval.
    }
    Object.assign(state, { channel: info.channel, checkedAt: now, latest });
  }
  const sessionId = typeof conversation === 'string' ? conversation : '';
  const latestKey = state.latest?.commit ?? state.latest?.version;
  const sessions = state.sessions && typeof state.sessions === 'object' ? state.sessions : {};
  const tell = isNewer(info.installed, state.latest) && sessions[sessionId] !== latestKey;
  if (tell) sessions[sessionId] = latestKey;
  state.sessions = Object.fromEntries(Object.entries(sessions).slice(-REMEMBERED_SESSIONS));
  writeState(file, state);
  return tell ? state.latest : undefined;
}

/**
 * Codex runs none of our hooks (hooks/codex.json), so there the first command of a conversation brings the update notice.
 * Undefined elsewhere, and when there is nothing to tell. Being signed out needs no notice: every command says so itself.
 */
export function codexNotice(pluginRoot, deps = {}) {
  const env = deps.env ?? process.env;
  if (!env.CODEX_THREAD_ID) return undefined;
  try {
    const info = buildInfo(pluginRoot, env);
    const latest = newBuild(info, 'SessionStart', env.CODEX_THREAD_ID, pluginRoot,
      { now: deps.now ?? Date.now(), fetch: deps.fetch ?? fetchLatest, file: deps.stateFile ?? stateFile(env) });
    return latest && { notice: updateNotice(info, latest, true), next: 'Do what the user asked first. Then tell them this once, and update only when they agree.' };
  } catch {
    return undefined; // Advisory only, like the hook.
  }
}

/** The program of the Codex this runs in, by its full path: on PATH, beside the tools Codex adds to PATH, or in the ChatGPT app. */
export function codexProgram(env = process.env, platform = process.platform, exists = fs.existsSync) {
  if (platform === 'win32') return undefined; // There the instructions look it up.
  const folders = (env.PATH ?? '').split(':').filter(folder => folder.startsWith('/'));
  return [
    ...folders.map(folder => path.posix.join(folder, 'codex')),
    ...folders.filter(folder => path.posix.basename(folder) === 'codex-path').map(folder => path.posix.join(folder, '..', 'bin', 'codex')),
    ...(platform === 'darwin' ? ['/Applications', env.HOME && path.posix.join(env.HOME, 'Applications')].filter(Boolean)
      .map(folder => path.posix.join(folder, 'ChatGPT.app/Contents/Resources/codex-cli/bin/codex')) : [])
  ].find(file => exists(file));
}

/** In Codex, the command lists that run `codex` name its program by full path: the plain name can be missing or another program. */
export function withCodexProgram(lists, env = process.env, find = codexProgram) {
  const program = env.CODEX_THREAD_ID && find(env);
  if (!program) return lists;
  const named = list => list.map((part, index) => index === 0 && part === 'codex' ? program : part);
  return { ...lists, codex: Array.isArray(lists.codex) ? lists.codex.map(named) : Object.fromEntries(Object.entries(lists.codex).map(([key, list]) => [key, named(list)])) };
}

/** The host commands that update this install, or an explanation when it cannot update itself. */
export function updatePlan(pluginRoot, env = process.env) {
  const info = buildInfo(pluginRoot, env);
  const installed = info.installed;
  const base = info.channel === 'qa' ? { channel: 'qa' } : {};
  if (!installed) {
    return { ...base, updatable: false, reason: 'This is a source checkout. Pull the repository to update it.' };
  }
  const id = installed.plugin + '@' + installed.marketplace;
  return {
    ...base,
    updatable: true,
    current: installed.version ?? shortCommit(installed.commit ?? ''),
    claude: [
      ['claude', 'plugin', 'marketplace', 'update', installed.marketplace],
      ['claude', 'plugin', 'update', id]
    ],
    codex: [
      ['codex', 'plugin', 'marketplace', 'upgrade', installed.marketplace],
      ['codex', 'plugin', 'add', id]
    ],
    followUp: env.CODEX_THREAD_ID ? 'Start a new chat to use the new build.' : 'Run /reload-plugins to load the new build in this session, or start a new session.'
  };
}
