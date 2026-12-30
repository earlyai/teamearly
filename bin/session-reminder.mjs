// The short TeamEarly reminder shown at the start of every Claude Code session: what TeamEarly is,
// the saved default company, and a few things to try. Reads only; any problem means no reminder.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { heldInMemory, keptInEarly } from './backend.mjs';
import { coach } from './coach.mjs';
import { companyIdAt, companyWithoutFolder } from './company-settings.mjs';

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** The saved default company's name and one active AI teammate to suggest, or undefined. */
function defaultCompany(env) {
  const config = env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  const workspace = readJson(config).defaultWorkspace;
  if (typeof workspace !== 'string' || !workspace) return undefined;
  const company = companyWithoutFolder(config, workspace) ?? readJson(path.join(workspace, 'company.json')), { name } = company;
  if (typeof name !== 'string' || !name) return undefined;
  // Its team is only in Early, which is not asked for a reminder.
  if (companyIdAt(config, workspace) || (heldInMemory(env) && keptInEarly(company))) return { name };
  let teammate;
  try {
    const hires = readJson(path.join(workspace, 'organization', 'organization.json')).hires ?? [];
    const active = hires.filter((hire) => !hire.retiredAt && typeof hire.name === 'string');
    teammate = (active.find((hire) => hire.roleId !== 'ceo') ?? active[0])?.name;
  } catch {
    // No organization yet: suggest generic work only.
  }
  return { name, teammate };
}

/** How the reminder for someone with no company yet begins. */
export const NEWCOMER_REMINDER = 'TeamEarly: build and work with an AI team that knows your company.';

/** The reminder text, or undefined when the user said "Stop coaching". */
export function sessionReminder(env = process.env) {
  try {
    if (coach({ action: 'preferences' }, env).disabled) return undefined;
  } catch {
    // Unreadable coaching state: still remind.
  }
  let company;
  try { company = defaultCompany(env); } catch { company = undefined; }
  if (!company) {
    return NEWCOMER_REMINDER + ' To start, say ' +
      '"Create my TeamEarly company" or "Join my team\'s TeamEarly".';
  }
  const examples = ['"Hire a Sales Development Rep"', '"Prepare a quote for a customer"'];
  if (company.teammate) examples.push(`"Load ${company.teammate}"`);
  examples.push('"Open the dashboard"');
  return `TeamEarly · your AI team for ${company.name}. Try: ${examples.join(' · ')}.`;
}

/** Asking to create or join a company, in English or Hebrew. */
const STARTS_ONBOARDING = /\b(creat(e|ing)|join(ing)?|set(ting)? ?up|start(ing)?)\b[^.?!\n]*\b(company|teamearly|team early|early ?teams?|workspace|owner)\b|(צור|ליצור|הקם|להקים|הצטרף|להצטרף)[^.?!\n]*(חברה|TeamEarly)/i;
/** Saying to skip the tour itself; skipping something else (such as the browser) does not count. */
const SKIPS_ONBOARDING = /\bskip (the |this )?(tour|onboarding|welcome|intro(duction)?)\b|\balready know (team ?early|early)\b|דלג על (הסיור|ההיכרות)/i;

/**
 * The approved welcome, shown by the app itself the first time someone with no company yet asks
 * TeamEarly for something (create or join), unless they said to skip it. Records it as shown.
 */
export function promptWelcome(prompt, env = process.env, now = Date.now()) {
  if (typeof prompt !== 'string' || !STARTS_ONBOARDING.test(prompt) || SKIPS_ONBOARDING.test(prompt)) return undefined;
  const config = env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  let settings = {};
  if (fs.existsSync(config)) settings = readJson(config); // unreadable settings: show nothing
  if ((settings.companies ?? []).length || settings.defaultWorkspace) return undefined;
  const preferences = coach({ action: 'preferences' }, env);
  const topic = preferences.topics.find((item) => item.id === 'welcome');
  if (preferences.disabled || topic?.dismissed || topic?.lastShownAt !== undefined) return undefined;
  // Hebrew only when the message is mostly Hebrew, not when it just names a Hebrew company.
  const words = prompt.split(/\s+/).filter((word) => !/[\\/]/.test(word)).join(' '); // paths don't count
  const letters = (pattern) => (words.match(pattern) ?? []).length;
  const language = letters(/[\u05D0-\u05EA]/g) > letters(/[A-Za-z]/g) ? { language: 'he' } : {};
  const { answer } = coach({ action: 'read', id: 'welcome', ...language }, env);
  coach({ action: 'seen', ids: ['welcome'], confirm: true }, env, now);
  return answer;
}
