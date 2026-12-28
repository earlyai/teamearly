# Run the first task and learn from it

Use for new-hire onboarding (`isNew:true`: an AI employee not yet taught a company
workflow, including one hired before onboarding existed), or a job whose method is
unknown or does not fit this user and these inputs. This conversation happens
in the host. A matching workflow title is not proof that its sources,
integrations, assumptions and expected output fit; adapt the existing method
under the same ID when appropriate.

## Choose the first job

After a combined setup, focus on the employee the user requested, not the added head.
Continue a supplied task; otherwise infer a useful first job from that employee's role.
For a new hire, read its company onboarding workflow when it has one. Lead the session to a real
first task. End the reply with one direct question offering a job with a named first result, using
the role and available starters. For a notes assistant: “Want to send me your meeting notes
now so I can prepare your first action list?” Do not replace the question with
“when you’re ready”, “hand over notes”, or a description of possible work. For example,
a webmaster with a suitable starter can offer “Want me to onboard your website
and produce a first review?” These are examples, not promises of integrations.
Only when no useful first job can be inferred, ask “What first task would you
like to teach me?” Do not append a workflow menu or “What would you like to
start with?”
When the hire has Suggested workflows and no task was given, offering their outcomes (one line each)
with one recommendation and one direct question is this question, not a workflow menu.

The employee card’s instruction (opened in Claude or Codex, or copied) enters this same flow, not another coach
lesson. Link the first task’s work step to the existing onboarding workflow ID, when there is one.
When the user chose to train on something new instead, learn that job and save it as a new company workflow;
leave the role's own first job as it is.
If the user describes how the job is done, use it to plan that first task. Only a completed first
task ends onboarding; writing or editing the workflow without one does not.
Carry a supplied job forward without another choice. Resume a matching saved
task without repeating setup; if its result is complete but learning is pending,
continue at the method review below. The hire lesson and first load share this
one next step, even when coaching is dismissed. Accepting the offer starts
planning, not execution. “Not now” leaves onboarding pending and starts no task.
Existing employees without pending onboarding keep their normal work routing.

## Set expectations and run once

1. Retain the original brief and check existing hires, workflows and duplicate
   tasks through [work routing](route-work.md). If hiring is needed, complete the
   reviewed hire first. Do not require a complete workflow before the first run.
2. Follow [Plan the task](work.md#plan-the-task). Offer to capture the method after
   learning from the work; this is not permission to save learning or a promise that the
   method is already proven.
3. Unless the work is simple (see Plan the task), preview the concrete task plan: employee,
   selected inputs, output, destination, reviewer and context needed. Use an existing suitable workflow for execution;
   when adapting an existing job, make the proposed task-local overrides explicit
   (such as bank exports instead of QuickBooks) and load them with the task.
   For one-off work within the hire's remit, omit `playbookId` and put the
   task-specific instructions in the brief.
   After the request or plan approval, use `start-task` and `resume-task`. Hire approval alone
   does not approve execution. Access, external actions and publication retain
   their own boundaries.
   Apply the [sensitive-read check](#before-reading-sensitive-inputs) during
   planning and before opening the first source.
4. Work through the real example. Ask only what is needed next, surface material
   assumptions and show an early result. Apply corrections to this task; confirm
   persisted task feedback through `task-feedback` where needed. Keep temporary
   values, private figures and current source files out of standing instructions.
   After each meaningful reviewed step or correction, give a short checkpoint:
   what is complete, whether the correction is task-only or already saved in the workflow, and
   what happens next. For example: "Cash checked. This correction applies to
   this run for now. Next: build the workbook." Do not claim review before it
   happened, imply a lesson was saved before approval, or narrate every tool call.

## Before reading sensitive inputs

Before the first read of sensitive task data, explain which exact files or
folder will be used and the intended output path. Separate this task's chosen
inputs from the host's actual access scope: state what permissions or access
boundaries can be verified from available host settings and what is unknown.
Selecting files is not evidence that the host cannot read other files. Never
claim isolation or that the user is permitted to share data without evidence.
Do not inspect unrelated files to test access.

This check applies during planning and to commands that load source contents
indirectly. Plan from file names and the brief until the inputs and scope are
clear. If scope or authorization is unclear, offer synthetic sample data and
pause sensitive reads until the user chooses sample data or resolves the scope
and authorizes proceeding. Reuse confirmed scope for the same sources and
destination when resuming, and revisit it if either changes.

## Review the result before extracting the method

Show the result first and save it by the answer, as in [Review the result](work.md#review-the-result). Follow planned
human reviews; never approve on the human's behalf or add output approval to a working result.

Once saved, give the user a clickable **Open [result title]** link: for an outcome, its
`dashboard/index.html#outcome/<outputId>` link; otherwise the saved local artifact (or its saved
revision when no separate rendition exists). With `active.webUrl`, link the files in
`filesOnThisComputer` instead, and say that they are on this computer. Add a clickable **Open dashboard** link. A saved revision is at
`outputs/<functionKey>/<categoryKey>/<outputId>/revisions/<revisionId>.md` in the workspace;
build the link from the values `save-output` used and returned, never a shortened path.

## Save one Business Workflow for next time

A Talent pool role's own first job is already a Business Workflow: a completed task on it ends
onboarding. Skip this section for it unless the user corrected the method; then offer only that edit.

Start with the user's job title and a short description of the outcome. After
reviewing the first run, propose one complete business workflow with a one-line description, inputs, steps,
checks, expected outcome, and reusable corrections in the relevant steps.
For example, put “Exclude credit-card information” in the source-selection
step of Run Rate Analysis. Keep one-off choices in the task. Keep confidential
figures, private source contents and the actual first outcome in their own
authorized records, separate from reusable instructions.

Show the exact proposed text or edit and add “and save the method as [title] for next time?” (or
“update [title]”) to the Outcomes question; with a `working` result, ask only this. A yes covers
every named part; the user can accept just one. If the user declines or does not respond, leave
the workflow unchanged; a “no” still saves the result, as in [Review the result](work.md#review-the-result). For pending onboarding, say that saving the method also
completes onboarding, and save into the same onboarding workflow under its existing ID, renaming it for the learned job
when appropriate. Do not create a second workflow for this first job. Task start,
setup alone and declining learning do not complete onboarding.

Follow [persona configuration](persona-configuration.md) for the reviewed save,
including completion evidence when onboarding is pending. Preserve the original
task reference and history. Read back the saved workflow before reporting success.

Before editing an existing workflow, inspect any applicable legacy or
employee-wide instructions. If the proposed edit conflicts with active
instructions elsewhere, identify the exact conflict and keep the adaptation on
this task until the conflicting instructions can be reconciled through a
separately reviewed cleanup. For a bundled read-only workflow, keep the
correction on this task unless the user wants to set up an editable company
workflow. Job-specific learning is saved in the workflow.

## Close with the result and how to repeat it

When an operation returns `taskCompletedNow: true`, deliver `completion-guidance` with
`task-completed` and pass that boolean to `suggest` from
[Milestone education](coach.md#milestone-education-teach-after-creation). Deliver the required task
report first; put actual education in a separate **How TeamEarly works** section. Only that section
gets a coaching-dismissal choice only when `suggest` returns `showDismissalPrompt:true`
(outside onboarding, after this human has hired 5 employees AND completed 10 tasks). A task summary never gets that footer or a coaching receipt.
Do not re-ask a completed review or workflow-save question. Saved work awaiting review
still gets delivery links and its actual status, but not a task-completed lesson.

After the Outcomes or workflow answer, or once a working result is saved, use the
[First-task handoff template](persona-configuration.md#first-task-handoff) once.
Use the selected workspace's `dashboard/index.html`; an exact verified outcome
route is also valid. With `active.webUrl`, the dashboard is that address, the result links are those in
`filesOnThisComputer`, and the check of the dashboard below doesn't apply. If an existing method still mismatches the inputs because
adaptation was task-only, explain that limitation instead of offering it to rerun.

Verify the artifact exists, the output is registered and the dashboard includes
its output/revision before claiming that both links are ready. Use absolute
local links in the conversation, not guessed paths, organization-page links or
raw IDs. For a dashboard refresh failure/update-required notice, deliver the
working artifact link, give the dashboard link labeled stale/unavailable as
appropriate, and report the specific recovery instructions from the utility.
Do not claim a successful refresh or withhold the completed result.

A later request follows [New task, or an update](work.md#new-task-or-an-update). For a new run, create
an approved new task using the saved workflow and fresh selected inputs. Load the
effective instructions with `resume-task`. Do not rerun onboarding or silently
reuse the first run's confidential inputs. A successful assisted first run is
not evidence that an independent rerun has been validated.
