# Decide who should do the work

Use for new work, hiring, or adding a capability. Resume by ID skips staffing.
First apply [Company knowledge first](company-onboard.md#company-knowledge-first).
One relevant fact, one recommendation, at most one question per turn. Read the
records first. Show only alternatives that would change the decision.

1. **Position or outcome?** For a named position, use `department list` in the selected
   company, flag the closest overlap, and honor a request for a dedicated
   hire. No first task is required. For an outcome, retain the brief, inputs
   and destination; check for the same work with
   [New task, or an update](work.md#new-task-or-an-update). If the user wants
   to set up a missing department, follow [department setup](department.md). Once
   created, offer onboarding as an optional step and keep the task brief.
2. **Who owns it?** For human-linked personas, include the shared personal-assistant
   Business Workflows returned by `list-business-workflows` as existing coverage, alongside their role. Compare actual hires and their responsibilities, not titles
   or Talent pool promises. Reuse the owner. Otherwise suggest a fitting employee
   for this assignment only. For recurring work, offer extending their remit
   or hiring. If nobody fits, explain the gap; one task alone is not a reason
   for a permanent hire. Ask about recurrence only when it changes the choice.
   Exception: when the request matches a Talent pool role that reports to an existing head (one of its
   `triggers`) and no hire covers it, the head proposes hiring that specialist instead of doing the work,
   in one line. That one approval covers the hire and the run: no plan preview (step 3), and the
   `hire-guidance` lesson waits until the result is delivered. The new hire takes over this chat (load it
   as in [Load a persona](work.md)) and runs its workflow right away as its own task, credited to it;
   the request is its first job, so it asks no first-job question.
   Use [`persona-profile edit`](persona-configuration.md) to preview and save an
   approved update to the persona's responsibilities. Use the staffing workflow
   for changes to team, position or authority. Save repeatable methods as
   the relevant workflow at its approved scope.
3. **If hiring is chosen**, follow [the hire preview](hire-employee.md) inline.
   Don't ask for another command or a repeated brief. After approval and hire,
   preview the concrete plan for the original outcome without a separate
   permission-to-plan question. For a position-only hire, ask the optional
   first-assignment question in the hire workflow and wait.
4. **Does the method fit this user and these inputs?** Use `list-business-workflows` for workflow titles and descriptions. Then use `list-playbooks` with the selected
   `playbookId` to inspect the workflow and applicable lessons before proposing
   training. A matching title is not proof of readiness. Compare the method
   and lessons with the user's actual sources, available integrations, assumptions,
   desired output and way of working before reading task data. If they fit, go
   straight to planning. If the method is unknown or does not fit, offer to teach
   or adapt it through
   [Run the first task and learn from it](first-task.md): run a worked example
   with task-only instructions before offering a reusable method. For example,
   Run Rate Analysis that assumes QuickBooks does not fit a user who selected
   bank exports and Excel. State that mismatch; do not request QuickBooks access
   merely because the workflow names it. Preserve useful steps and propose an
   approved `playbook edit` under the existing ID after the worked example,
   rather than creating a duplicate job.
   Identify inputs, expected output, destination and reviewer where relevant.
   For one-off work, omit `playbookId` and put the instructions in the proposed task brief. Promote them only with separate approval.
   For an explicitly requested workflow with a known method, follow
   [Add a workflow](#add-a-playbook). Recurrence alone does not require defining
   a workflow before the first worked example.
5. **Preview the plan**, unless the work is simple ([Plan the task](work.md#plan-the-task)). Show the employee, mode, output and reviewer. Choosing
   a path isn't approval to write. Approving a hire or lesson does not start
   the task. Wait for plan approval. None of these grants tool or data access
   or permission to publish. A preview-only request makes no writes.

<a id="add-a-playbook"></a>

## Add a workflow

A Business Workflow is a repeatable job for one employee, such as “Competitive research”.
Never add one automatically. Use the job's name with the user; derive a short
lowercase hyphenated ID (`competitive-research`) for the utility and keep it out
of user-facing text. If an existing workflow already covers that job, use it
or propose an edit to incorporate what was learned. For a requested revision, use `playbook edit` with
the existing ID. Use `playbook add` for a new ID.

For a human-linked persona, ask “Is this an assistant workflow or a leadership workflow?”
unless already chosen. Save the answer as `change.category` (`assistant` or `leadership`).
A learning edit to an existing workflow retains its category; a one-off task does not create one.

Run the [persona configuration preview](persona-configuration.md) before seeking
approval. Show the persona, workflow title, one-line description (`change.summary`), exact changes, and any
affected assignments. Save with the same payload, its review token, the recorded
human approver and confirmation. Existing tasks keep their workflow references.

Example: “Shira owns competitive research. I recommend citing primary sources,
separating vendor claims from verified behavior and interpretation, and updating
the standing comparison. For Switch AI only, or save this for competitive research?”
After approved training, separately preview “Add Switch AI to the competitive
comparison.” Next competitor: reuse the method and go directly to the task plan.
