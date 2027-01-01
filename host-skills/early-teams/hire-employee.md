# Choose and preview a hire

Use the confirmed company. Treat picking a role or team as a proposal,
not authorization to change the workspace. First apply [Company knowledge first](company-onboard.md#company-knowledge-first).

**From a dashboard Hire link** (a head, a Talent pool role ID and the head's department given):
the role and placement are chosen. Skip step 1's comparison and step 2's placement question;
place the hire in that department, reporting to that head, and go to step 3 (preview).

1. **Show existing coverage and role matches first.** Run the read-only `department list` operation.
   Look for hires whose responsibilities cover the requested work and mention their current
   teams. If a hire is a reasonable fit, offer using that person or hiring a new one;
   do not assign work during hiring. Also note matching open positions where relevant.
   Read the Talent pool with the read-only `talent-pool-roles` operation (no workspace needed): each
   role's ID, version, title, `defaultName`, description, triggers, department, draft flag and
   workflows. Never read the Talent pool folders yourself.
   Recommend the best verified Talent pool match with its ID, or a company role when
   none fits. Show alternatives only when useful to choose between plausible matches,
   not a forced shortlist. An exact role ID skips unrelated alternatives. Accept an
   outcome or first assignment if the user has one; do not require a task to exist.
   In the hire preview, keep persona highlights to the deciding facts; expand on request. Use the Talent pool profile and the user's stated
   need to cover what the person owns, how they work, what they deliver, and where their
   authority stops. Note material prerequisites or limits when relevant. Do not promise
   capabilities or access the workspace does not have. Keep alternative roles to one sentence
   each unless the user asks for details; refresh the highlights if they choose another role.
   If no Talent pool role fits the need, or the Talent pool cannot be found, offer to **define a
   company role** alongside the closest Talent pool match. A missing Talent pool role never blocks a hire.
2. **Let the human choose the role and placement.** Suggest an existing department (each has one
   team) or, when a lasting responsibility has no appropriate home, a new department. Do not
   assume a department exists from the Talent pool role prefix. Show a compact org tree with the relevant existing departments,
   the lead where known, and the proposed hire under the recommended placement. Label current
   and proposed nodes; don't invent reporting relationships. Offer choosing another department,
   creating the suggested department, using an existing hire, or stopping as applicable. Update
   the tree if the placement changes. For the CEO select the company-wide positionId and omit teamId.
   An AI hire can fill a department's open head seat (pass its positionId), for example to run and train the department
   until a human head joins. Otherwise use a regular seat. Show the existing head or open seat above the proposed hire. Use a plain-text tree that works in either host.
3. **Preview the exact changes.** Once the role and team are chosen, confirm the employee's
   name, responsibilities, and working instructions. Suggest the role's default name (its `defaultName` in `talent-pool-roles`, for example `a/Tom` for `marketing/website`). If that name is already on the company roster (active or retired, AI or human), or the role has none, suggest another human given name familiar in the U.S. that is not on the roster. Avoid AI-themed names, machine names, puns, and job titles. The human may choose any name. For a new AI employee, preview and save the chosen name with exactly one `a/` prefix; human roster names have no prefix. AI employee names are unique across the whole company, not just the team: the save refuses a name another active AI employee already has (case and spacing ignored), and the preview names that employee and their team. A human's own name never clashes (`<name>` and `a/<name>` can both exist), and a retired employee's name is free again. If the preview refuses the name, suggest another and preview again. Never rename an existing employee during hiring.
   Preview the role and version, team
   and lead, whether a position will be filled or created, and the onboarding and workflow
   additions. For the first member in a new or empty department, follow
   [One setup approval](department-onboarding.md#one-setup-approval).
   A department has one team; never propose a second team inside a department. Flag
   missing inputs or permissions as limits; do not silently grant them. Do not make an
   unsaved memo or an unrelated first-task input a hiring prerequisite.
   For a company role, draft it from the user's stated need in the Talent pool's shape: what the
   role owns, how it works, what it delivers, and where its authority stops. Propose a short
   lowercase key (for example `plugin-developer`) and a title. Show concise responsibilities,
   its `custom/<key>` ID and workspace-only scope; offer full role text on request.
   **Business Workflows.** When a standalone AI specialist’s Talent pool role has `readyOnHire: true`,
   keep its supplied workflows as Business Workflows ready to use, in title order.
   Follow the preview’s workflow titles and types. Omit `onboardingTitle` when keeping these workflows.
   Otherwise, a new hire includes one company onboarding workflow,
   shown in the hire preview, to learn their first job at the company. When that job is known, pass `onboardingTitle`
   in the preview and approved hire (for example, “Onboard your website”). Use the
   generic title only when the job is unknown. This names the same company method. An AI CEO
   or head gets the company workflow "Build your team" instead (no `onboardingTitle`). A Talent pool role
   whose persona names a first job uses that workflow as its onboarding (no `onboardingTitle`): a Business
   Workflow from the hire, and its first completed task ends onboarding. Its other Talent-pool workflows are optional Starters, shown after the hire as **Suggested workflows**, set up on first use
   and not counted until then; never call them the employee's business workflows. Present
   their titles and one-line descriptions (the role's `workflows` in `talent-pool-roles`), and use `playbooks` to select them (an empty
   object omits all optional workflows, not the company onboarding method). A custom
   hire also includes the onboarding method. For extra workflows, pass descriptions in
   `playbookSummaries` keyed by the same IDs. No workflow is automatically selected for
   execution; the task still needs its approved plan. Human-linked personas also have
   named leadership and assistant workflows available for explicit selection.
4. **Wait for explicit approval.** For combined setup use the approval flow above.
   For a standalone hire, run `preview-hire` with the
   exact proposed payload for the selected team and Talent pool role or company role.
   Show the returned role, responsibilities, seat, reporting line, onboarding and
   workflows. Ask the human to approve this preview in the current session using
   the host's confirmation interface if available. General intent to hire, department
   creation approval, and approval of onboarding do not approve a hire. On approval,
   run `hire` with the same payload, its `reviewToken`, the approving human's
   `approverId`, company ID and `--confirm`. Re-preview after a change. Read back the
   roster and report what was saved.
5. In the hire-confirmation reply, deliver `hire-saved` / `hire-guidance` through
   [Milestone education](coach.md#milestone-education-teach-after-creation).
   For a specialist hired to run a request ([route-work](route-work.md), step 2), confirm the hire in
   one line and run the request; the lesson and next-step question come after the result.
   When `hire` returned `leaderOpening:true`, first read `teamearly-recap` with the coach utility
   and show it word for word, once per chat, unless coaching is stopped.
6. Finish that same reply with the next step. When `hire` returned `leaderOpening:true`, continue
   with the leader's "Build your team" workflow: carry on any task the user already gave, otherwise
   ask what they need done. Otherwise use [Choose the first job](first-task.md#choose-the-first-job).
   Do not end at the saved-hire confirmation or postpone this handoff to a later load.

   **The saved-hire reply**, short, in this order (fold the after-hire lesson into it):
   1. Who joined: name, role, team and who they report to, and in one sentence what they will do here.
   2. When the user already gave a task, carry it forward. Otherwise, with Suggested workflows, say what
      each accomplishes for this company, one line each (for example "Draft keywords from your website: an
      initial list from your site, no sign-in"), and any input they need first. Without them, name one
      concrete first task from the role.
      With two or more, use a numbered list ("1. … 2. …"), one outcome per line.
   3. Recommend one ("I recommend option 1.") and ask one direct question ("Which would you like [Name] to
      do?"). Reuse inputs the company knowledge already has (for example the website URL in the brief);
      never ask for them again.
   4. Always end with a clickable dashboard link, as a Markdown link to the `dashboardLink` that `hire` returned. For a company in Early, link to `webUrl` from `--backend`,
      exactly as returned: "[Meet [Name] on the dashboard](https://…)". For a company only on this computer, link to the workspace's
      verified `dashboard/index.html`: "[Meet [Name] on the dashboard](file:///…/dashboard/index.html)".
      It is the same link as **Its dashboard link** in [Manage companies: Create](companies.md#create).
   Keep role IDs, versions, Talent pool releases, seat details and approver out of it (they stay in the
   preview and records). Never list workflows as a bullet of "Business workflows", say "set up", "set up on
   first use" or "run" for them, or mention fetching guidance or a failed coach command.
   For a persona with an explicitly enabled meeting-analysis workflow, offer the optional
   [meeting workflow setup](meeting-analysis.md#enable-the-workflow). Ask for categories only
   when the user enables tracking. Summary-only and hires without that workflow skip categories.

Verify role IDs against `talent-pool-roles`. If the utility cannot locate the Talent pool,
ask for the absolute path of another Talent pool folder (passed with `--talent-pool`), or offer a
company role instead. Never present a company role as a Talent pool role, and never write to the Talent pool
during a hire. Proposing a company role for the reusable Talent pool is a separate change.
