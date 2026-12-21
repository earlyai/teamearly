# Classify existing workflows

On refresh, run `workflow-migration` to inspect existing workflow types. If every row
has a type, continue without another classification prompt. Refresh remains available.

For untyped methods, read their content, provenance and approved history. Classify
company-authored or approved company adaptations as `company`; untouched Talent pool,
inherited assistant and generated handover methods as `starter`. A title alone is
not evidence. Ask about ambiguous entries; keep their existing display until resolved.

Preview `classifications: [{hireId, playbookId, workflowType, provenance?}]`, including
every listed workflow once and preserving existing types. Show the proposed changes,
then save the approved batch with `save-workflow-migration`, its `reviewToken`, the
human `approverId` and `--confirm`. This atomically replaces only the organization
record. It does not change company schema, workflow files or history. No coordinated
plugin upgrade is required. Return the refreshed dashboard link.

## Record what the lists only hide

Run `workflow-cleanup` on refresh, and once the current step is done when a result carries
`workflowCleanup`. It reads only. It proposes recording, as approved workflow changes, what the
lists already hide: a paired head's own team workflow replacing the shared "Build and lead my
team", and archiving an onboarding workflow left over once an AI employee is no longer new and
its first-task learning can no longer be saved into it. With
`status: "none"`, say nothing. Otherwise ask once, naming each change in plain words and saying
the dashboard stays the same. After approval, run it again with its `reviewToken`, the approving
human's `approverId` and `--confirm`. With backend storage, send each changed employee as an
approved workflow change ([step 13](early-company-saves.md)). If declined, do not ask again in this
conversation; the lists keep hiding them.
