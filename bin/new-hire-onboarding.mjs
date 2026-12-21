// Derived presentation only; the approved workflow and task remain the source of truth.
export function onboardingAction({isNew, hireId, name, companyName, playbookId, title, tasks = []}) {
  if (!isNew) return null;
  // Hired before onboarding existed: no onboarding workflow yet; the first task creates one.
  if (!playbookId) return {title, state:'start', instruction:name + ' · ' + title + '. Load ' + name + ' (' + hireId + ') at ' + companyName + '. ' +
    'Help me train you on your first task: learn it from a real task I give you. ' +
    'For a task, ask for plan approval before execution and show the outcome and dashboard links. Ask before saving the workflow.' + sessionNameInstruction(name)};
  const matching = tasks.filter(task => task.steps?.some(step =>
    step.contributorId === hireId && step.playbookId === playbookId && step.kind !== 'review'));
  const active = matching.filter(task => task.status !== 'completed');
  const completed = matching.filter(task => task.status === 'completed' && task.steps.some(step =>
    step.playbookId === playbookId && step.status === 'done' && step.actualContributorIds?.includes(hireId)));
  const candidates = active.length ? active : completed;
  const task = candidates.length === 1 ? candidates[0] : null;
  const state = active.length ? 'resume' : completed.length ? 'review' : 'start';
  // The opening title names the new session (apps title it from the first message).
  const instruction = name + ' · ' + title + '. Load ' + name + ' (' + hireId + ') at ' + companyName + '. ' +
    (task ? (state === 'review' ? 'Review the learning from completed task ' : 'Resume task ') + task.id + '. ' :
      candidates.length ? 'Find my saved tasks for this workflow and ask which one to continue; do not create a duplicate. ' :
      'Help me start “' + title + '”. Check for a matching saved task first. ') +
    'Use company workflow ' + playbookId + '. Follow the first-task flow and ask for plan approval before execution. ' +
    'After the result, show the outcome and dashboard links. Review what we learned and ask before updating this same workflow ID; rename it for the ongoing job if needed. Do not create a second workflow for this job.' + sessionNameInstruction(name);
  return {playbookId, title, state, ...(task ? {taskId:task.id} : {}), instruction};
}

/** A prefilled request to run one saved workflow; the plan still needs the user's approval. */
export function runWorkflowInstruction({hireId, name, companyName, playbookId, title}) {
  return name + ' · ' + title + '. Load ' + name + ' (' + hireId + ') at ' + companyName + '. Run the “' + title + '” workflow (' + playbookId + '). ' +
    'Ask me for this run\'s inputs and show the plan for my approval before starting.' + sessionNameInstruction(name);
}

/** The agent's name as a chat names it: always with the a/ prefix. */
export const agentName = name => /^a\//i.test(name) ? name : 'a/' + name;

// Put the naming request in the launch prompt as well as the shared work instructions.
const sessionNameInstruction = name => {
  const prefix = agentName(name) + ' @ TeamEarly | ';
  return ' Before starting work, rename this session to "' + prefix + '{short workflow}". ' +
    'Preserve the fixed prefix "' + prefix + '" exactly. Replace only {short workflow} with 2–3 meaningful words describing the workflow. ' +
    'Do not move TeamEarly into the workflow description or include the braces in the actual title. ' +
    'Preserve a title I explicitly chose. Rename it with the host capability if available and verify success; ' +
    'otherwise give me the supported rename command or manual instruction once. Do not claim it was renamed unless verified.';
};


/**
 * A leader's Onboard card: opens the leader on its "Build your team" workflow. The first words name
 * the agent and role, since hosts title a new chat from its first message.
 */
export function leaderOnboardAction({hireId, name, roleLabel, companyName, purpose = 'Onboarding',
  request = 'ask me what I need done first'}) {
  return {title:'Build your team', state:'start', instruction:agentName(name) + ' · ' + roleLabel + ' · ' + purpose + '. Load ' +
    agentName(name) + ' (' + hireId + ') at ' + companyName + '. Run my “Build your team” workflow: ' + request + '.' + sessionNameInstruction(name)};
}

/** Set up a Talent pool or assistant workflow for this company: its questions and parts, then an approved company version. */
export function setupWorkflowInstruction({hireId, name, companyName, playbookId, title}) {
  return name + ' · Set up ' + title + '. Load ' + name + ' (' + hireId + ') at ' + companyName + '. Set up my “' + title + '” workflow (' + playbookId + ') for ' + companyName + ': ' +
    'check what it needs, ask its setup questions and offer its parts, then preview our version and ask before saving it.' + sessionNameInstruction(name);
}
