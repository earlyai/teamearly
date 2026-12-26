// Early account connection settings for the optional sign-in commands.
// The plugin talks to Early's backend only through an MCP server that the user registers by running
// sign-in; nothing here contacts the network or changes the host's configuration.
import { featureOn } from './plugin-id.mjs';
import fs from 'node:fs';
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
 * Whether a company that was moved to Early works directly with it: refreshed from Early, never synced. Off
 * until saving directly is ready too; EARLY_TEAMS_DIRECT=1 turns it on for tests only.
 */
export const worksDirectly = (env = process.env) => env.EARLY_TEAMS_DIRECT === '1';

/** Whether Early holds the records of this company, and the folder is only this computer's copy of them. */
export const keptInEarly = company => worksDirectly() && company.openedFromEarly === true && Boolean(company.earlyCompanyId);

/** Reads and validates backend.json next to the plugin's bin folder. */
export function readBackendSettings(pluginRoot) {
  const settings = JSON.parse(fs.readFileSync(new URL('backend.json', pluginRoot), 'utf8'));
  const valid = settings && typeof settings.serverName === 'string' && typeof settings.clientId === 'string' &&
    Number.isInteger(settings.callbackPort) && Array.isArray(settings.productionMarketplaces) &&
    // The public teamearly build carries no QA address: it connects to production only.
    [...CHANNELS].every((channel) => (channel === 'qa' && settings.mcpUrls?.qa === undefined) ||
      /^https:\/\/[^\s]+\/mcp$/.test(settings.mcpUrls?.[channel] ?? ''));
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

/** Everything the sign-in, status and sign-out commands need, including the exact host commands. */
export function backendConnection(pluginRoot, env = process.env) {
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
  return {
    channel, serverName: name, mcpUrl, clientId: settings.clientId, callbackPort: settings.callbackPort,
    tools: { whoami: 'whoami', signOut: 'sign_out' },
    ...(signInRequired ? { signInRequired } : {}),
    ...(storage === 'backend'
      ? { storage, companyTools: { getCompany: 'get_company', updateCompany: 'update_company' } }
      : {}),
    claude: {
      get: ['claude', 'mcp', 'get', name],
      add: ['claude', 'mcp', 'add', '--transport', 'http', '--scope', 'user', '--client-id', settings.clientId,
        '--callback-port', port, name, mcpUrl],
      remove: ['claude', 'mcp', 'remove', '--scope', 'user', name]
    },
    codex: {
      add: ['codex', 'mcp', 'add', name, '--url', mcpUrl, '--oauth-client-id', settings.clientId],
      login: ['codex', 'mcp', 'login', name],
      remove: ['codex', 'mcp', 'remove', name]
    }
  };
}
