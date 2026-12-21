// Where the plugin requires sign-in (teamearly), company work waits until the utility itself has
// confirmed the user's Early account: verify-sign-in spends one Early download token, which only a
// signed-in user can get, and records when. The record is good for a day, for this Early address only.
// early-teams never checks it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { backendConnection } from './backend.mjs';
import { featureOn } from './plugin-id.mjs';

export const SIGN_IN_VALID_MS = 24 * 60 * 60 * 1000;

/** Operations that never wait for the check: the check itself, forgetting it, and the Talent pool
 * commands sign-in runs, which carry their own Early token. */
export const SIGN_IN_FREE = new Set(['verify-sign-in', 'forget-sign-in', 'talent-pool-status', 'talent-pool-fetch',
]);

export const SIGN_IN_REQUIRED_MESSAGE = 'TeamEarly needs you signed in to your Early account first. ' +
  'If you are signed in, confirm it with verify-sign-in; otherwise sign in.';

/** The file that records the last confirmed sign-in; EARLY_TEAMS_SIGN_IN_FILE moves it for tests. */
export function signInFile(env = process.env) {
  return env.EARLY_TEAMS_SIGN_IN_FILE || path.join(os.homedir(), '.early-teams', 'sign-in.json');
}

function readRecord(env) {
  try {
    const record = JSON.parse(fs.readFileSync(signInFile(env), 'utf8'));
    return record && typeof record === 'object' ? record : null;
  } catch {
    return null;
  }
}

/** 'verified', 'expired' (confirmed before, more than a day ago or for another Early) or 'none'. */
export function signInState(pluginRoot, env = process.env, now = Date.now()) {
  const record = readRecord(env);
  if (!record) return 'none';
  const { mcpUrl } = backendConnection(pluginRoot, env);
  const at = Date.parse(record.verifiedAt);
  return record.mcpUrl === mcpUrl && Number.isFinite(at) && at <= now && now - at < SIGN_IN_VALID_MS ? 'verified' : 'expired';
}

/** Records that Early accepted a token from this user just now. */
export function recordSignIn(pluginRoot, env = process.env, now = Date.now()) {
  const { mcpUrl } = backendConnection(pluginRoot, env);
  const file = signInFile(env);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const verifiedAt = new Date(now).toISOString();
  fs.writeFileSync(file, JSON.stringify({ mcpUrl, verifiedAt }, null, 2) + '\n', { mode: 0o600 });
  return { verifiedAt, validUntil: new Date(now + SIGN_IN_VALID_MS).toISOString() };
}

/** Forgets the confirmed sign-in, after sign-out. */
export function forgetSignIn(env = process.env) {
  const existed = fs.existsSync(signInFile(env));
  fs.rmSync(signInFile(env), { force: true });
  return { forgotten: existed };
}

/** The sign-in state where the plugin requires sign-in; undefined where it is optional. */
export function signInRequiredState(pluginRoot, env = process.env, now = Date.now()) {
  return featureOn('requireSignIn', pluginRoot) ? signInState(pluginRoot, env, now) : undefined;
}

/** Refuses company work until sign-in is confirmed, where the plugin requires it. */
export function requireSignIn(command, pluginRoot, env = process.env, now = Date.now()) {
  // early-teams never reads the connection settings or the record here.
  if (SIGN_IN_FREE.has(command) || !featureOn('requireSignIn', pluginRoot)) return;
  if (signInState(pluginRoot, env, now) === 'verified') return;
  const error = new Error(SIGN_IN_REQUIRED_MESSAGE);
  error.code = 'SIGN_IN_REQUIRED';
  throw error;
}
