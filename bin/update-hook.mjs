#!/usr/bin/env node
// Claude Code hook entry: `update-hook.mjs <SessionStart|UserPromptSubmit>` with the hook input on
// stdin. Prints the QA label and update notice when there is one. Never fails the user's session.
import { handleHook } from './updates.mjs';

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  try {
    let parsed = {};
    try { parsed = JSON.parse(input || '{}'); } catch { parsed = {}; }
    const output = handleHook(process.argv[2], parsed, new URL('../', import.meta.url));
    if (output) process.stdout.write(JSON.stringify(output));
  } catch {
    // Advisory only: a broken check must never block a prompt or a session.
  }
  process.exit(0);
});
