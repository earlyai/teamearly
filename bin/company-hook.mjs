#!/usr/bin/env node
// Claude Code hook entry for calls to Early's get_company and whoami, with the hook input on stdin.
// Prints a refusal or a note for Claude when there is one. A failure here never stops the call.
import { guardCompany } from './company-guard.mjs';

let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => { input += chunk; });
process.stdin.on('end', () => {
  try {
    const output = guardCompany(JSON.parse(input), new URL('../', import.meta.url));
    if (output) process.stdout.write(JSON.stringify(output));
  } catch {
    // Early still refuses every call that reads or saves company data without naming the company.
  }
});
