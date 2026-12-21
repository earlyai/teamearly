// The plugin ships under two IDs from one source: early-teams (private, maintained) and teamearly
// (generated into plugins/teamearly; the future public plugin). Behaviour that belongs to only one of
// them is switched here, by the running plugin's own ID, so the other is never affected.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

export const OLD_ID = 'early-teams';
export const NEW_ID = 'teamearly';

/**
 * Features that run in only one plugin, by name: the ID they are on for. Add an entry before shipping
 * such a feature, and check it with featureOn(name). Anything not listed runs in both plugins.
 */
export const FEATURES = Object.freeze({
  // teamearly needs the user's Early account before any company work; early-teams keeps it optional.
  requireSignIn: NEW_ID
});

const own = new Map();

/** The running plugin's ID, from its own Claude manifest. */
export function pluginId(pluginRoot = new URL('../', import.meta.url)) {
  const key = String(pluginRoot);
  if (!own.has(key)) {
    let name;
    try {
      name = JSON.parse(fs.readFileSync(fileURLToPath(new URL('.claude-plugin/plugin.json', pluginRoot)), 'utf8')).name;
    } catch {
      name = undefined;
    }
    own.set(key, name === NEW_ID ? NEW_ID : OLD_ID);
  }
  return own.get(key);
}

/** Whether a one-plugin feature is on in this plugin. Unknown names are a programming error. */
export function featureOn(name, pluginRoot, features = FEATURES) {
  if (!Object.hasOwn(features, name)) throw new Error('Unknown plugin feature: ' + name);
  const id = features[name];
  if (id !== OLD_ID && id !== NEW_ID) throw new Error('Plugin feature ' + name + ' names no plugin ID');
  return pluginId(pluginRoot) === id;
}
