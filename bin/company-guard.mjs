// Behind the plugin's tool hooks: makes sure a conversation reads its own company from Early.
// Early answers get_company and whoami for the company the user works in now when a call names none, and
// refuses every other call that should name one. So only these two can quietly describe another company:
// a call that leaves the company out is refused here, with what to pass instead.
// Whatever this can't tell, it lets through: it must never stop a conversation.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { builtInTools, readBackendSettings } from './backend.mjs';
import { stateFile } from './updates.mjs';

const DAY = 24 * 60 * 60 * 1000;
const ID = /^[A-Za-z0-9-]{1,64}$/;
const idOf = (value) => typeof value === 'string' && ID.test(value) ? value : undefined;

/** The guarded tool a call is for, or undefined. `-test` is the connection online test runs use. */
function toolOf(name, pluginRoot) {
  const { serverName } = readBackendSettings(pluginRoot);
  return ['get_company', 'whoami'].find((tool) => [`mcp__${serverName}__`, `mcp__${serverName}-test__`, builtInTools(serverName)].some((start) => name === start + tool));
}

/** Where this conversation's calls are noted: one line each, so calls made at once never lose one. */
function notes(directory, sessionId) {
  const file = path.join(directory, createHash('sha256').update(sessionId).digest('hex').slice(0, 32) + '.jsonl');
  return {
    read: () => {
      let text = '';
      try { text = fs.readFileSync(file, 'utf8'); } catch { /* the conversation's first call */ }
      return text.split('\n').filter(Boolean).flatMap((line) => { try { return [JSON.parse(line)]; } catch { return []; } });
    },
    add: (note, now) => {
      if (!fs.existsSync(file)) {
        fs.mkdirSync(directory, { recursive: true });
        for (const old of fs.readdirSync(directory)) {
          const full = path.join(directory, old);
          try { if (now - fs.statSync(full).mtimeMs > 7 * DAY) fs.rmSync(full); } catch { /* another conversation removed it */ }
        }
      }
      fs.appendFileSync(file, JSON.stringify(note) + '\n');
    }
  };
}

/** What the conversation's calls so far say. */
function standing(calls) {
  const state = { reads: new Map(), company: undefined, whoami: undefined, admin: undefined };
  for (const { tool, event, named, linked, admin } of calls) {
    if (tool === 'get_company') {
      // `reads`: how the last read that named a company went (asked, ok, refused or failed), or `stopped` here.
      if (event === 'stopped') state.reads.set(linked, event);
      else if (named) state.reads.set(named, event);
      // The conversation's company is the one its folder is linked to; a read with neither is a folder without one.
      if (event === 'asked') state.company = linked ?? (named ? state.company : undefined);
    } else {
      if (event === 'ok') { state.whoami = { named }; state.admin = admin ?? state.admin; }
      if (event === 'stopped' || event === 'told') state.whoami = { named, event };
    }
  }
  return state;
}

const stop = (reason) => ({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason } });

export function guardCompany(input, pluginRoot, deps = {}) {
  const tool = toolOf(input?.tool_name, pluginRoot);
  if (!tool || typeof input.session_id !== 'string' || !input.session_id) return undefined;
  const now = deps.now ?? Date.now();
  const log = notes(deps.directory ?? path.join(path.dirname(stateFile(deps.env ?? process.env)), 'company-calls'), input.session_id);
  const named = idOf(input.tool_input?.expectedCompanyId);
  const linked = idOf(input.tool_input?.linkedCompanyId);
  const event = input.hook_event_name;

  if (event === 'PreToolUse') {
    const before = standing(log.read());
    // Right without the name only after Early said that the company is not the user's; after any other failure
    // the read is made again with it. A call stopped here once passes when repeated, so a connection that
    // can't take the name is never stuck.
    const mustName = (id) => !['asked', 'refused', 'stopped'].includes(before.reads.get(id));
    if (tool === 'get_company' && linked && !named && mustName(linked)) {
      log.add({ tool, event: 'stopped', linked }, now);
      return stop('Nothing was read: this call says which company the folder is linked to, but not which company to read. ' +
        `Call get_company again with expectedCompanyId and linkedCompanyId both set to ${linked}.`);
    }
    log.add({ tool, event: 'asked', named, linked }, now);
    return undefined;
  }

  if (event !== 'PostToolUse' && event !== 'PostToolUseFailure') return undefined;
  const answer = (JSON.stringify(input.tool_response ?? input.error) ?? '').replaceAll('\\', '');
  const refused = /"error":\s*"(company_changed|no_company)"/.test(answer);
  const failed = refused || event === 'PostToolUseFailure';
  const note = { tool, event: refused ? 'refused' : failed ? 'failed' : 'ok', named, linked };
  log.add(note, now);
  return undefined;
}
