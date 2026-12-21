# Scope feedback and lessons

Use the confirmed workspace and company ID. Resolve the named employee with `department list` and
read their actual workflows from `list-playbooks`. Use job names with the user,
not internal IDs. If the scope is unclear, ask: “For this run, or remember for
future [job name] work?” Do not ask again when the user already specified scope.
Personal writing, email or calendar preferences for a paired assistant go through
[Assistant setup](personal-assistant.md#custom-work-and-personal-preferences), not playbooks or task feedback.

For learning during a first assignment, follow [the first-task flow](first-task.md);
review the result before offering to save one complete workflow.
Map the approved scope to:

- **One workflow:** preview a `playbook edit` under the same ID. Integrate the correction
  into the relevant steps. Check for conflicts with active legacy instructions and
  follow the first-task flow for conflicts or bundled read-only workflows.
- **All jobs for this employee:** preview a `persona-profile edit` to put the
  rule in the persona's role instructions.
- **This task only:** confirm the task ID and record with `task-feedback`.

Use the [persona configuration review flow](persona-configuration.md) for
workflow and role edits. Show the exact preview and wait for explicit human approval before
saving with the review token and approver. Existing unscoped employee guidance remains
employee-wide; do not infer a narrower scope or rewrite it. Named workflows can be
provided during an approved hire or added later with
[Add a workflow](route-work.md#add-a-playbook); do not invent one while saving feedback.
