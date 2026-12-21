import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { readConfig, replaceFile, json, requireThat, withRecoverableLock, digest } from './store.mjs';

export const entries = JSON.parse(fs.readFileSync(new URL('../talent-pool/coach/entries.json', import.meta.url), 'utf8'));
export const onboardingSteps = {
  'new-company':['company-context','your-role','build-team','first-result','review-and-find'],
  'existing-company':['company-orientation','your-role','existing-team','first-result','review-and-find']
};
// The host supplies minimal records from the confirmed company's read-only roster/task list.
// Missing identity or evidence keeps prompts hidden; this is presentation, not access control.
function canOfferDismissal(request) {
  const e = request.experience;
  if (request.onboarding !== false || !e ||
      typeof e.companyId !== 'string' || !e.companyId.trim() ||
      typeof e.userId !== 'string' || !e.userId.trim() ||
      !Array.isArray(e.hires) || !Array.isArray(e.tasks)) return false;
  const count = (records, matches) => new Set(records.filter(record => record &&
    typeof record.id === 'string' && record.id.trim() && matches(record)).map(record => record.id)).size;
  return count(e.hires, hire => hire.approvedBy === e.userId) >= 5 &&
    count(e.tasks, task => task.ownerId === e.userId && task.status === 'completed') >= 10;
}
const cooldown = 7 * 24 * 60 * 60 * 1000;
export function coach(request = {}, env = process.env, now = Date.now()) {
  const { action = 'index', id, ids, trigger, confirm, reminderId } = request;
  const root = env.EARLY_TEAMS_COACH_STATE || path.join(os.homedir(), '.early-teams', 'coach');
  const entry = id === undefined ? undefined : entries.find(item => item.id === id);
  if (id !== undefined) requireThat(entry, 'Unknown coaching topic');
  if (ids !== undefined) requireThat(Array.isArray(ids) && ids.length > 0 &&
    new Set(ids).size === ids.length && ids.every(value => entries.some(item => item.id === value)), 'Invalid coaching topics');
  requireThat(id === undefined || ids === undefined, 'Choose id or ids');
  const file = name => path.join(root, name + '.json');
  const load = () => {
    const saved = readConfig(file('state'));
    if (Object.keys(saved).length) {
      requireThat(saved.version === 1 && saved.topics && saved.reminders &&
        typeof saved.topics === 'object' && !Array.isArray(saved.topics) &&
        typeof saved.reminders === 'object' && !Array.isArray(saved.reminders), 'Invalid coaching state');
      return saved;
    }
    // Read old preferences without changing them. First mutation migrates under the lock.
    return { version:1, disabled:readConfig(file('preferences')).disabled === true,
      topics:Object.fromEntries(entries.map(item => [item.id, readConfig(file(item.id))])), reminders:{} };
  };
  const index = item => ({
    id:item.id, category:item.category, question:item.question, summary:item.summary,
    triggers:item.triggers, ...(item.repeat ? {repeat:item.repeat} : {})
  });
  const onboardingKey = () => {
    requireThat(typeof request.companyId === 'string' && request.companyId.trim() &&
      typeof request.userId === 'string' && request.userId.trim(), 'Confirmed companyId and human userId are required');
    requireThat(Object.hasOwn(onboardingSteps, request.route), 'Choose new-company or existing-company');
    return digest(json([request.companyId, request.userId]));
  };
  const onboardingView = saved => {
    const record = saved.onboarding?.[onboardingKey()] ?? {route:request.route, status:'active', completed:[]};
    const nextStep = onboardingSteps[record.route].find(step => !record.completed.includes(step)) ?? null;
    return {...record, nextStep, guided:!saved.disabled && record.status === 'active'};
  };
  if (action === 'onboarding-status') return onboardingView(load());
  if (action === 'index') return entries.map(index);
  if (action === 'read') {
    requireThat(entry, 'Topic id is required');
    // Fall back to canonical content when no approved translation exists.
    const answer = entry.translations?.[request.language]?.answer;
    return { ...entry, ...(typeof answer === 'string' ? { answer } : {}) };
  }
  if (action === 'suggest') {
    requireThat(ids !== undefined || typeof trigger === 'string' && entries.some(item => item.triggers.includes(trigger)), 'Unknown coaching trigger');
    const saved = load();
    if (saved.disabled) return [];
    const candidates = ids ? ids.map(value => entries.find(item => item.id === value)) : entries.filter(item => item.triggers.includes(trigger));
    const eligible = candidates.filter(item => {
      if (item.id === 'completion-guidance' && request.taskCompletedNow !== true) return false;
      const topic = saved.topics[item.id] ?? {};
      return !topic.dismissed && (item.repeat === 'until-dismissed' || topic.lastShownAt === undefined || now - topic.lastShownAt >= cooldown);
    });
    // Explicit groups check EVERY member; ordinary trigger selection stays concise.
    return (ids ? eligible : eligible.slice(0,1)).map(item => ({...index(item),
      showDismissalPrompt:canOfferDismissal(request) &&
        !['welcome','teamearly-recap','company-guidance','onboarding-guidance','join-existing'].includes(item.id)}));
  }
  if (action === 'preferences') {
    const saved = load();
    return { disabled:saved.disabled, topics:entries.map(item => ({ id:item.id, ...saved.topics[item.id] })) };
  }
  if (action === 'dismiss-visible') {
    const visible = request.reminderIds;
    requireThat(Array.isArray(visible) && visible.length > 0 &&
      visible.every(value => typeof value === 'string') && new Set(visible).size === visible.length,
      'Provide the reminder IDs displayed in this conversation reply');
    const saved = load();
    const choices = visible.map(value => {
      const topics = saved.reminders[value]?.ids;
      requireThat(Array.isArray(topics) && topics.length, 'Unknown visible reminder');
      return {reminderId:value, ids:topics};
    });
    if (reminderId === undefined && visible.length > 1) {
      return {needsClarification:true, choices}; // Ambiguity never writes preferences.
    }
    const selectedReminder = reminderId ?? visible[0];
    requireThat(visible.includes(selectedReminder), 'Choose a reminder from this reply');
    return {...coach({action:'dismiss-reminder',reminderId:selectedReminder,confirm},env,now),
      needsClarification:false};
  }
  requireThat(['dismiss','dismiss-reminder','restore','seen','disable','enable','onboarding-advance','onboarding-skip','onboarding-resume'].includes(action), 'Unknown coach action');
  requireThat(confirm === true, 'Preference or display-state writes require confirm:true');
  const selected = ids ?? (entry ? [entry.id] : []);
  if (['dismiss','restore','seen'].includes(action)) requireThat(selected.length, 'Topic id or ids is required');
  if (action === 'dismiss-reminder') requireThat(typeof reminderId === 'string' && /^[a-f0-9-]{36}$/.test(reminderId), 'Valid reminderId is required');
  if (action.startsWith('onboarding-')) onboardingKey();
  fs.mkdirSync(root, { recursive:true, mode:0o700 });
  const deadline = Date.now() + 2000;
  for (;;) {
    try {
      return withRecoverableLock(path.join(root,'preferences.lock'), () => {
        // Read AFTER acquiring the lock: seen cannot overwrite a concurrent dismissal.
        const saved = load();
        let result;
        if (action.startsWith('onboarding-')) {
          const record = onboardingView(saved);
          requireThat(record.route === request.route, 'Onboarding route changed; read status and use the saved route');
          const {nextStep, guided, ...progress} = record;
          if (action === 'onboarding-advance') {
            requireThat(record.status === 'active' && nextStep && request.step === nextStep,
              'Onboarding step changed or tour is not active; read status again');
            progress.completed = [...progress.completed, nextStep];
            if (progress.completed.length === onboardingSteps[progress.route].length) progress.status = 'complete';
          }
          if (action === 'onboarding-skip' && progress.status !== 'complete') progress.status = 'skipped';
          if (action === 'onboarding-resume') {
            requireThat(progress.status !== 'complete', 'Onboarding is complete; use the FAQ to revisit topics');
            progress.status = 'active';
          }
          (saved.onboarding ??= {})[onboardingKey()] = progress;
          result = onboardingView(saved);
        } else if (action === 'disable' || action === 'enable') {
          saved.disabled = action === 'disable';
          result = { disabled:saved.disabled };
        } else {
          const topicIds = action === 'dismiss-reminder' ? saved.reminders[reminderId]?.ids : selected;
          requireThat(Array.isArray(topicIds) && topicIds.length, 'Unknown reminder; use the ID from this conversation');
          for (const topicId of topicIds) {
            const topic = saved.topics[topicId] ??= {};
            if (action === 'dismiss' || action === 'dismiss-reminder') topic.dismissed = true;
            if (action === 'restore') { topic.dismissed = false; delete topic.lastShownAt; }
            if (action === 'seen') topic.lastShownAt = now;
          }
          result = id ? {id, ...saved.topics[id]} : {ids:topicIds};
          if (action === 'seen') {
            result.reminderId = randomUUID();
            saved.reminders[result.reminderId] = {ids:topicIds, shownAt:now};
          }
        }
        // Group dismissal and its display receipt commit as one atomic state snapshot.
        replaceFile(file('state'), json(saved));
        return result;
      });
    } catch (error) {
      if (error.code !== 'WORKSPACE_LOCKED' || Date.now() >= deadline) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
    }
  }
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const input = process.argv[2] === '-' ? fs.readFileSync(0, 'utf8') : process.argv[2] || '{}';
    process.stdout.write(json(coach(JSON.parse(input))));
  } catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 1; }
}
