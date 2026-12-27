# Persona configuration

Talent pool and inherited assistant workflows, including legacy generated head handover, are Starters. The new hire’s company onboarding method is approved with the hire and is Company. To adopt or adapt one for the company, preview a `playbook edit` with `change.workflowType: "company"` and obtain approval. Running, pairing or renaming alone preserves its type. New company-authored methods added here default to Company.

**Set up a workflow** (a Talent pool Starter, `needsSetup:true` in the workflow index), only when the user asks to set it up:
check its `## Needs`; ask for a missing tool or input rather than running onboarding first. Ask its `## Setup questions`
and offer its `## Parts`; without them, ask how the company wants it done. Preview the company's version: its purpose,
the chosen parts as steps, the answers written in, its Boundaries kept and no setup sections. Save it with an approved
`playbook edit` with `change.workflowType: "company"`. An assistant workflow that needs setup uses its private setup instead
([Personal assistant workflows](personal-assistant.md)).

Business Workflows include an editable **Description** stored as `summary` beside the title and content. Write one line of about 20 words or fewer describing the result (Early keeps at most 300 characters). Use `playbook edit` with `change.summary` for a description-only edit. Legacy workflows can run with an empty description.

Select the company and resolve the active persona with `department list`. Pass the workspace
and company ID to the bundled utility. For actual configuration, use `playbook`, `schedule` or
`persona-profile`. Keep proposals separate from active settings.
If an operation is unavailable, report it and leave the configuration alone.

| Command | Actions |
| --- | --- |
| `playbook` | `list`, `view`, `add`, `edit`, `remove` |
| `schedule` | `view`, `set`, `clear` |
| `persona-profile` | `view`, `edit` |

## Review and save

1. Read the selected target. Follow [feedback scope](scoped-training.md)
   for corrections to a task, a workflow or a persona role.
   For a new workflow on a human-linked persona, ask “Is this an assistant workflow or a
   leadership workflow?” unless already specified. Assistant means work done for the human;
   Leadership means leading the team and managing its work. Include the chosen category in
   the preview. An existing workflow keeps its category; do not ask again or move it
   unless the human requests reclassification. Unknown legacy categories require review.
2. Run the change action with `hireId`, the target and a structured `change`.
   Include `reason` if supplied. The utility returns the exact before and
   after, current revision, affected pending steps and a review token without
   saving. Show the whole replacement or the explicit removal. For an avatar,
   show the actual image and use its exact reviewed bytes in the payload.
3. Wait for explicit human approval. Send the same request with its
   `reviewToken`, the actual recorded human's `approverId` and `--confirm`.
   Re-preview stale requests. A replay of the same approval returns the
   original revision. Report dashboard refresh status separately. If refresh
   failed, refresh the dashboard without repeating the configuration change.
   When a saved name change is for an AI employee who heads a department and `--backend` returns
   `storage: "backend"`, also save the head there, as in step 10 of
   [Company in Early](early-company-saves.md); the approval covers it. A saved name or
   responsibilities change also saves the AI employee's record there, as in step 11. A saved
   workflow or role change also sends that employee's changed documents there, as in step 13, and,
   when it changes the employee's New hire state or workflow count (for example saving the
   onboarding workflow with its completed first task, or adding or removing a company workflow),
   also saves the AI employee's record there, as in step 11.
4. After the first-task answer or a saved working result, use the [First-task handoff](#first-task-handoff) below once, even if the task completed earlier.

Pass JSON data with `--data -`. Examples of preview payloads:

```json
{"hireId":"hire_example","action":"add","playbookId":"interviews","change":{"title":"Customer interviews","summary":"Capture what customers asked for and the source of each request.","content":"# Customer interviews\n\nCapture the source and the customer’s request."}}
```

For a human-linked persona, classify an existing custom workflow without changing its text:

```json
{"hireId":"hire_example","action":"edit","playbookId":"interviews","change":{"category":"leadership"}}
```

```json
{"hireId":"hire_example","action":"edit","change":{"role":"# Product discovery\n\nTurn evidence into product questions.","responsibilities":"Own interview synthesis."}}
```

## What changes

- **Schedule.** Records that a workflow runs on a recurring schedule outside TeamEarly, such as a
  host scheduled task. `set` takes `change.label` (a short, human-readable time such as "Sun–Thu 11:00",
  up to 80 characters) and an optional `change.scheduledTaskId` naming the host job. `clear` takes no
  change fields. The dashboard shows a clock on the persona card and the label on the workflow. It is a
  label only: it does not create, run, pause or verify the job, so update or clear it when the job
  changes. It does not affect task configuration fingerprints.
- **Business Workflow.** Add a unique named ID with `content`, a one-line `summary`, and optional `title`.
  For a human-linked persona, `change.category` is required on add and must be
  `leadership` or `assistant`. Edit title, description, content or category under the same ID.
  A category-only edit preserves content, guidance, history and task references.
  Unpaired personas do not accept categories. Remove with no change fields. Removal
  archives the workflow and prevents reassignment or reuse of its ID. The
  legacy default and paired virtual-me records stay available.
  A legacy default with its own instructions, guidance, or schedule remains selectable
  under its existing ID. Keep its instructions and lessons scoped to that workflow.
  A bare generated role scaffold stays out of the workflow index.
  Resolve pending assignments first. Bundled workflows are read-only, including their predefined categories:
  Build and lead my team is Leadership; Write in my voice, Draft emails and Schedule meetings are Assistant.
  Dashboard and welcome show Leadership first, Assistant second, with uncategorized legacy
  custom workflows under Needs categorization. Missing categories are not guessed.
  The persona, department and company dashboards have a **Business Workflows** index.
  **Show summaries** reveals the saved descriptions. Opening a workflow shows its
  instructions, version and approval details. Use **Workflow guidance** for any separately saved guidance.
- **Existing guidance.** Older instructions stay readable for
  [manual consolidation](#verify-manual-guidance-consolidation).
- **Profile.** Edit any of `name`, `title`, `role`, `responsibilities` and `avatar`.
  The display title appears beneath the persona name. Supply the role body
  without Talent pool front matter. Names must be unique among
  the company's active AI employees, in every team (case and spacing ignored). A human's name never
  clashes, and a retired employee's name is free. The preview names the clashing employee and team.
  Set the avatar using `{mediaType, base64}` with a PNG, JPEG or WebP up to 256 KiB. Pass `avatar: null` to restore initials. The profile
  retains its hire ID, role identity, team and permissions. In the dashboard,
  **About my role** links to the persona's organization when one is assigned.

Historical task and output files stay intact. New tasks capture configuration
fingerprints. Resuming unfinished steps loads effective guidance and lists
relevant changes since planning. A legacy task has no captured baseline and
can only report revisions recorded after it started. Archived workflows remain
readable for historical tasks. Retired hires are ineligible for configuration.

## First-task handoff

Use this response template once, as in [first-task delivery](first-task.md#close-with-the-result-and-how-to-repeat-it). Replace every placeholder
with the verified result link (for an outcome, its `#outcome/<outputId>` dashboard link; with `active.webUrl`, its file in `filesOnThisComputer`), dashboard path, employee name and saved workflow title.
Repeat the result link even when it appeared earlier in the conversation.

```text
Saved [workflow title].
[Open result](verified-result-path) · [Open dashboard](verified-dashboard-path)
Next time, say: “[name], run [workflow title] with [new inputs].”
```

If learning was declined or failed, state that instead of “Saved” and omit the rerun
line unless a suitable saved workflow already exists. Follow [first-task delivery](first-task.md#close-with-the-result-and-how-to-repeat-it)
for verification and stale-dashboard handling.

## Verify manual guidance consolidation

This is a one-time workspace operator cleanup, separate from routine training
and dashboard refresh.

1. Read effective instructions with `list-playbooks` for each affected workflow.
   Review the proposed merged instructions with the workspace owner. Put rules
   for one job in its existing workflow and rules for all jobs in the persona
   role. Resolve contradictions before saving, then read back the approved
   revisions under the same IDs.
2. Back up the affected legacy records. Retire each reviewed scope in its
   authoritative source. For Markdown-only guidance, archive the file outside
   the active guidance paths. If `persona-config.json` has revisions for that
   scope, the latest matching revision controls what loads. Preserve those
   revisions and have the operator record a clearing revision for the exact
   scope (`kind: "guidance"`, scope and workflow ID where applicable, and
   `after: null`). Deleting the Markdown projection alone leaves a nonempty
   saved revision active. Archive the superseded projection too.
3. In a fresh command, run `list-playbooks` for each affected job. Confirm the
   approved instructions are present and the retired `playbookGuidance` or
   `employeeGuidance` field is absent. Resume an affected task if one exists
   and check its effective instructions without running the task. After an
   approved dashboard refresh, open the workflow and verify its retired
   guidance section is gone. Check another workflow when retiring employee-wide
   guidance. If any check fails, report the remaining active source and keep
   the cleanup open.

## Local storage and future adapters

The domain contract uses a company ID, hire ID, typed target, reviewed payload
and revision. Validation returns structured error codes. The local adapter
reads existing Markdown and roster values as a baseline and stores reviewed
modifications in a per-hire `persona-config.json` record. Each revision saves
before/after values and provenance with its active change in one atomic
replacement. The legacy Markdown path contains the effective guidance for
that scope. The revision record remains authoritative. A workspace lock
serializes local planning and configuration writes. Retrying recovers a lock
when the operating system confirms its local owner has exited. For a lock
from another machine, retry there or have the workspace operator verify that
the writer has stopped before recovering it. Use an updated plugin on each
machine before editing a configured persona. A future MCP adapter can supply the same state and transaction semantics
without callers naming workspace files.

## After creating a Business Workflow

After a successful new `playbook add`, follow
[Coach: Milestone education](coach.md#milestone-education-teach-after-creation) with `workflow-created` /
`workflow-guidance`. Give a concrete task example and verified dashboard link, then its own
“Don’t show me this again” option. Do this for every new workflow until that topic is dismissed,
regardless of onboarding progress or a supplied task. No cooldown applies. An edit, description
backfill, preview, failed write or retry returning already-saved is not a new creation.

For pending onboarding learned from a task, include top-level `onboardingTaskId` on the company
`playbook edit` preview and save for the existing onboarding workflow ID (or `playbook add` of a
company workflow when the employee has none). Do not add another workflow for the first job. The
preview can come with the first result; at save, the task must be completed with a done step whose
`actualContributorIds` includes this employee, so save the result first. Only a completed first task ends onboarding; editing the workflow does not.
Read back the saved method and overview `isNew`. Omit this field for employees without pending
onboarding. The conversation is owned by [the first-task flow](first-task.md).
