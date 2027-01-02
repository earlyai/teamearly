// Early account connection settings for the optional sign-in commands.
// The plugin talks to Early's backend only through an MCP server that the user registers by running
// sign-in; nothing here contacts the network or changes the host's configuration.
import { featureOn } from './plugin-id.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHANNELS = new Set(['qa', 'production']);
const STORAGES = new Set(['local', 'backend']);

/**
 * Where migrated records live. `backend` (the default) keeps the records that have moved in step
 * with Early through its MCP server, but only while the user is signed in: signed out, the skill
 * finds no Early tools and everything stays in the workspace folder. `local` forces the workspace
 * only, even when signed in. No local file is removed either way.
 */
export function storageFor(env = process.env) {
  const value = env.EARLY_TEAMS_STORAGE || 'backend';
  if (!STORAGES.has(value)) throw new Error('EARLY_TEAMS_STORAGE must be local or backend');
  return value;
}

/**
 * Whether a company that was moved to Early works directly with it: refreshed from Early, never synced. It does;
 * EARLY_TEAMS_DIRECT=0 is for tests of the copies that earlier builds kept in step with the sync.
 */
export const worksDirectly = (env = process.env) => env.EARLY_TEAMS_DIRECT !== '0';

/**
 * Whether a company that was created in Early gets a working copy when it is made or opened here. It doesn't: this computer keeps
 * only its settings. EARLY_TEAMS_IN_MEMORY=0 is for tests of the copies that earlier builds made, which go on as they are.
 */
export const makesCopies = (env = process.env) => env.EARLY_TEAMS_IN_MEMORY === '0';

/** What a command holds in memory instead of using a working copy that is here: 1 for all of the company, or its parts as JSON. For tests only. */
export const heldInMemory = (env = process.env) => !env.EARLY_TEAMS_IN_MEMORY || makesCopies(env) ? undefined : env.EARLY_TEAMS_IN_MEMORY === '1' ? {} : { wanted: JSON.parse(env.EARLY_TEAMS_IN_MEMORY) };

/**
 * Whether Early holds the records of this company, and the folder is only this computer's copy of them. A company
 * created in Early always does (`savesDirectly`, on every computer that opens it), and one that was moved too.
 */
export const keptInEarly = company => company.openedFromEarly === true && Boolean(company.earlyCompanyId) && (company.savesDirectly === true || worksDirectly());

/**
 * The owner of a company created in Early has an ID that follows from the company's, so two runs that save the owner at
 * once can't make two. It also tells, on every computer and for good, that a company was created there and not moved.
 */
export const ownerIdFor = earlyCompanyId => 'human_' + earlyCompanyId;
export const createdInEarly = (earlyCompanyId, personIds) => personIds.includes(ownerIdFor(earlyCompanyId));

/** Whether the company is seen on the web only: no dashboard or team pages are made for it on this computer. */
export const seenOnWeb = company => company.savesDirectly === true && keptInEarly(company);

/** `startsInEarly` in backend.json says, for each channel, whether a new company is created in Early; EARLY_TEAMS_STARTS_IN_EARLY=0 or 1 is for tests. */
const startsIn = (settings, channel, env) => ['0', '1'].includes(env.EARLY_TEAMS_STARTS_IN_EARLY) ? env.EARLY_TEAMS_STARTS_IN_EARLY === '1' : settings.startsInEarly[channel];

/** Reads and validates backend.json next to the plugin's bin folder. */
export function readBackendSettings(pluginRoot) {
  const settings = JSON.parse(fs.readFileSync(new URL('backend.json', pluginRoot), 'utf8'));
  const valid = settings && typeof settings.serverName === 'string' && typeof settings.clientId === 'string' &&
    Number.isInteger(settings.callbackPort) && Array.isArray(settings.productionMarketplaces) &&
    // The public teamearly build carries no QA address: it connects to production only. A web address has no path, not even a slash.
    [...CHANNELS].every((channel) => (channel === 'qa' && settings.mcpUrls?.qa === undefined) ||
      (/^https:\/\/[^\s]+\/mcp$/.test(settings.mcpUrls?.[channel] ?? '') && /^https:\/\/[^\s/]+$/.test(settings.webUrls?.[channel] ?? '') &&
        typeof settings.startsInEarly?.[channel] === 'boolean'));
  if (!valid) throw new Error('backend.json is missing or invalid');
  return settings;
}

/**
 * Production when the plugin was installed from a customer marketplace (its cache path names the
 * marketplace); QA for staff installs from the internal marketplace and for source checkouts.
 */
export function channelFor(pluginRoot, settings, env = process.env) {
  if (settings.mcpUrls.qa === undefined) {
    if (env.EARLY_TEAMS_CHANNEL && env.EARLY_TEAMS_CHANNEL !== 'production') throw new Error('This build connects only to Early');
    return 'production';
  }
  if (env.EARLY_TEAMS_CHANNEL) {
    if (!CHANNELS.has(env.EARLY_TEAMS_CHANNEL)) throw new Error('EARLY_TEAMS_CHANNEL must be qa or production');
    return env.EARLY_TEAMS_CHANNEL;
  }
  const parts = fileURLToPath(pluginRoot).split(/[\\/]/);
  const cache = parts.findIndex((part, index) => part === 'cache' && parts[index - 1] === 'plugins');
  const marketplace = cache === -1 ? undefined : parts[cache + 1];
  return settings.productionMarketplaces.includes(marketplace) ? 'production' : 'qa';
}

/** How Claude Code names a server that a plugin of the same name brings, in its commands. */
const builtInServer = (name) => `plugin:${name}:${name}`;
/** The start of that server's tool names in Claude Code. */
export const builtInTools = (name) => `mcp__plugin_${name}_${name}__`;

/**
 * What the user looks for in Claude Code's `/mcp`: the server's name there and its sign-in button. The desktop app
 * shows the short name, also for a plugin's server, and a terminal the full one. Claude Code says which it is in
 * CLAUDE_CODE_ENTRYPOINT; anywhere else (an editor, or a value not known here) no button is named.
 */
function mcpPanel(name, builtIn, { CLAUDE_CODE_ENTRYPOINT: app } = {}) {
  if (app === 'claude-desktop') return { server: name, button: 'Connect' };
  if (app === 'cli') return { server: builtIn ? builtInServer(name) : name, button: 'Authenticate' };
  return { server: name };
}

/**
 * What a connection file holds when the plugin brings the connection: `.mcp.json` for Claude Code, with the fixed
 * callback port, and `.mcp.codex.json` for Codex, without it. In the Codex app, the Install button holds a fixed port
 * for five minutes when its browser tab is closed, so the next sign-in fails.
 */
export const builtInConnection = ({ serverName, mcpUrls, clientId, callbackPort }, { fixedPort = true } = {}) =>
  ({ mcpServers: { [serverName]: { type: 'http', url: mcpUrls.production, oauth: { clientId, ...(fixedPort ? { callbackPort } : {}) } } } });

/**
 * Where Codex saves the sign-in that this plugin makes, for our command only. By default `codex mcp login` saves it to
 * the keychain, while the ChatGPT app can look in an encrypted file (features.secret_auth_storage) and not find it.
 * Both look in ~/.codex/.credentials.json when their own store has nothing. Change the store here, and only here.
 */
const CODEX_STORE = 'file';

/**
 * Whether to use that store: on macOS and Linux, unless the user's own config.toml names one with a top-level key.
 * Settings that can't be read, other than ones that don't exist, count as naming one: then nothing is changed.
 */
function usesOurStore(env, platform, readFile) {
  if (platform !== 'darwin' && platform !== 'linux') return false;
  const home = env.CODEX_HOME || path.join(env.HOME || os.homedir(), '.codex');
  let settings;
  try {
    settings = readFile(path.join(home, 'config.toml'), 'utf8');
  } catch (error) {
    return error.code === 'ENOENT';
  }
  // Top-level keys come before the first table header.
  const topLevel = settings.split(/^\s*\[.*\]\s*(?:#.*)?$/m)[0];
  return !/^\s*(["']?)mcp_oauth_credentials_store\1\s*=/m.test(topLevel);
}

/** The `codex mcp` commands that add and end a sign-in. */
function codexSignIn({ name, mcpUrl, clientId, builtIn }, ourStore) {
  // No quotes around the value: Codex takes a value that isn't TOML as plain text, and shells drop quotes.
  const mcp = ['codex', ...(ourStore ? ['-c', `mcp_oauth_credentials_store=${CODEX_STORE}`] : []), 'mcp'];
  // Removes the sign-in from the keychain, the encrypted file and the plain file. It deliberately names no store:
  // with the file store, Codex hides a keychain error.
  const logout = ourStore ? ['codex', '-c', 'features.secret_auth_storage=true', 'mcp', 'logout', name] : ['codex', 'mcp', 'logout', name];
  return {
    // Signs in by itself, also when the server exists: it replaces it and never says so.
    ...(builtIn ? {} : { add: [...mcp, 'add', name, '--url', mcpUrl, '--oauth-client-id', clientId] }),
    login: [...mcp, 'login', name],
    // `remove` keeps the sign-in.
    logout,
    // `clear` runs before a sign-in, so no old one wins over the new one. `logoutFile` is for when logout fails: it
    // removes the entry in the file in spite of a keychain error.
    ...(ourStore ? { clear: logout, logoutFile: [...mcp, 'logout', name] } : {})
  };
}

/** Everything the sign-in, status and sign-out commands need, including the exact host commands. */
export function backendConnection(pluginRoot, env = process.env, { platform = process.platform, readFile = fs.readFileSync } = {}) {
  const settings = readBackendSettings(pluginRoot);
  const channel = channelFor(pluginRoot, settings, env);
  // Where sign-in is required there is no local-only mode: EARLY_TEAMS_STORAGE=local does not apply.
  const signInRequired = featureOn('requireSignIn', pluginRoot);
  const requested = storageFor(env); // still rejects an invalid value
  const storage = signInRequired ? 'backend' : requested;
  if (settings.mcpUrls.qa === undefined && env.EARLY_TEAMS_MCP_URL) throw new Error('This build connects only to Early');
  const mcpUrl = env.EARLY_TEAMS_MCP_URL || settings.mcpUrls[channel];
  if (!/^https?:\/\/[^\s]+$/.test(mcpUrl)) throw new Error('EARLY_TEAMS_MCP_URL must be an http(s) URL');
  const name = settings.serverName;
  const port = String(settings.callbackPort);
  // The plugin itself brings the connection (.mcp.json), so nobody adds it. EARLY_TEAMS_BUILT_IN is for tests.
  const builtIn = settings.builtIn === true || env.EARLY_TEAMS_BUILT_IN === '1';
  return {
    // Where a company in Early is seen on the web; the same for every company.
    channel, webUrl: settings.webUrls[channel], serverName: name, mcpUrl, clientId: settings.clientId, callbackPort: settings.callbackPort,
    tools: { whoami: 'whoami', signOut: 'sign_out' },
    ...(signInRequired ? { signInRequired } : {}),
    ...(builtIn ? { builtIn } : {}),
    ...(storage === 'backend'
      ? { storage, ...(startsIn(settings, channel, env) ? { startsInEarly: true } : {}), companyTools: { getCompany: 'get_company', updateCompany: 'update_company' } }
      : {}),
    claude: {
      get: ['claude', 'mcp', 'get', name],
      panel: mcpPanel(name, builtIn, env),
      ...(builtIn ? { logout: ['claude', 'mcp', 'logout', builtInServer(name)] } : {
        add: ['claude', 'mcp', 'add', '--transport', 'http', '--scope', 'user', '--client-id', settings.clientId,
          '--callback-port', port, name, mcpUrl]
      }),
      // Also with a built-in connection: one the user added before it. Claude Code shows only that one when both have the same address.
      remove: ['claude', 'mcp', 'remove', '--scope', 'user', name]
    },
    codex: {
      get: ['codex', 'mcp', 'get', name],
      ...codexSignIn({ name, mcpUrl, clientId: settings.clientId, builtIn }, usesOurStore(env, platform, readFile)),
      remove: ['codex', 'mcp', 'remove', name]
    }
  };
}
