import fs from 'node:fs';
import path from 'node:path';
import { resolveTalentPool } from './talent-pool.mjs';

// Bundled once; human-linked personas reference this profile at read time.
export const assistantProfile = Object.freeze({ id: 'personal-assistant', version: '1.0.0' });
export const assistantPlaybooks = [
  {
    "id": "assistant-team",
    "title": "Build and lead my team",
    "category": "leadership",
    "summary": "Hire, train, manage, and measure team outcomes."
  },
  {
    "id": "assistant-writing",
    "requiresSetup": true,
    "setupHint": "Share a writing sample or describe your tone.",
    "title": "Write in my voice",
    "category": "assistant",
    "summary": "Write in your style."
  },
  {
    "id": "assistant-email",
    "requiresSetup": true,
    "setupHint": "Choose the mailbox where you want drafts saved.",
    "title": "Draft emails",
    "category": "assistant",
    "summary": "Review emails and save them to Drafts."
  },
  {
    "id": "assistant-scheduling",
    "requiresSetup": true,
    "setupHint": "Choose the calendar you want to use.",
    "title": "Schedule meetings",
    "category": "assistant",
    "summary": "Schedule and update meetings."
  }
];
export function assistantPlaybook(id, resolvePool = resolveTalentPool) {
  if (!assistantPlaybooks.some(book => book.id === id)) return undefined;
  const bundled = new URL('../playbooks/personal-assistant/' + id + '.md', import.meta.url);
  if (fs.existsSync(bundled)) return fs.readFileSync(bundled, 'utf8');
  // teamearly ships no playbooks: they come with the Talent pool release from Early, under assistant/.
  let dir;
  try { dir = resolvePool().dir; } catch { return undefined; }
  const file = dir && path.join(dir, 'assistant', id + '.md');
  return file && fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;
}

/** Why a workflow can't be found: an assistant workflow this plugin can't read yet comes with the Talent pool. */
export function unknownWorkflowMessage(id) {
  const lower = String(id).toLowerCase();
  return assistantPlaybooks.some(book => book.id === lower) && assistantPlaybook(lower) === undefined
    ? 'Workflow ' + id + ' comes with the Talent pool from Early: sign in first, and it is brought in.'
    : 'Unknown workflow: ' + id;
}
