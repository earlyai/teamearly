---
name: early-teams
description: Work in a TeamEarly company workspace, sign in to an Early account, or report the loaded plugin version. Use to sign in or out, to load or speak with a hired persona, create, join or select a company, onboard context, hire, rename or train an employee, manage departments, Business Workflows and company settings, or plan, approve and resume tasks. Use it before calling any TeamEarly tool that reads or changes the company in Early.
---

# TeamEarly

Use the bundled [local command utility](../../bin/teams.mjs) for records, not ad hoc edits. Resolve
its absolute path from this skill's installed location. Run it with Node and use its help for the
request fields. Pass payloads as JSON data (for example via standard input with the data argument
set to a single hyphen); never interpolate draft text or user input into executable shell code.
When Node isn't found, or is older than 20, stop and say only: "TeamEarly needs Node.js 20 or newer on this computer. Install it from
https://nodejs.org, then quit and reopen this app and ask me again." Offer to install it for them, and do that only after a yes. Never work around it.

**In Codex**, when `--backend` returns `storage: "backend"`, read [Run TeamEarly in Codex](codex.md) before any other command: it replaces how to run the utility and pass data to it.

**Early's single-use tokens.** A `begin_*` tool returns a token that one utility run spends. Pass it
only inside the JSON the utility reads on standard input, piped straight to it in the same command:
`printf '%s' '<the JSON>' | node <utility> <command> --data - …` (`printf` is a shell builtin, so
the token stays out of the process list). That command is the only place it may appear: never
write it to a file, never put it in a URL, an argument, a script or another command, and never
show or repeat it in a reply. Build the JSON inline in that one `printf`; do not assemble it with
helper files or scripts. A token is spent or expires: for the next run, call the `begin_*` tool again.

First, once per conversation and before any company work, run the bundled utility with `--backend`
(it only reads settings), and `workspace` for the company this conversation works in (its `--company-id`; `defaultCompany` names the saved default). When `workspace` returns
`active.savesInEarly: true`, read [Work directly in Early](early-direct.md) before naming the company or acting on it, and
none of the files it replaces. Otherwise, if `--backend` returns `storage: "backend"`, read [Company in Early](early-company.md)
and [Save approved changes to Early](early-company-saves.md) first. Check `workspace` again whenever the conversation changes company.

**Only Early.** To the user there is one Early. Never mention an environment, a channel, a server address or a choice between Early servers, in a question, a
status line or your own explanation of a problem; say "sign in to Early".

**Approved templates.** A saved workflow may name the plugin folder's `templates/` (the `pluginRoot`
from `--version`). When that folder isn't there, use the same path in the Talent pool folder that
`--version` gives as `talentPoolDir`; with neither, sign in first so the Talent pool is brought in.

**Sign-in required.** Only when `--backend` also returns `signInRequired: true`: TeamEarly needs the
user's Early account before any company work, and the utility enforces it. It refuses every company
operation with error code `SIGN_IN_REQUIRED` until it has confirmed the sign-in itself, which lasts a
day. Whenever a result has that code: call the server's `whoami` tool. If it succeeds, call
`begin_download` and pass its token to the utility's `verify-sign-in`, then run the refused operation
again without mentioning the check. If `begin_download` refuses with `company_required`, call it again
with the `id` from `get_company` (`ifExists: true`) as `expectedCompanyId`. If `whoami` is not available or fails, say in one plain line that
TeamEarly needs them to sign in to their Early account first, and in the same reply start sign-in as
[Connect to your Early account](early-account.md) says, without asking whether to. Once it is confirmed, go on with their request
in the same chat, with everything they already said.
Once confirmed, when `--version` gives `talentPoolDir: null`, bring the Talent pool in before any
company work, as the **Talent pool** step of [Bring the company in step](early-company-sync.md)
describes (without workspace flags when none is selected); roles, templates and assistant workflows
come only from there. Say nothing about it. Never work around a refusal: do not create, join, select, open or
change a company, hire, or plan or resume tasks any other way. Version, status, update, sign-in,
sign-out and questions about TeamEarly need no sign-in. Without `signInRequired`, sign-in stays
optional and nothing here applies.

**Welcome first.** When a create or join result includes `welcome`, start your reply with it, word for word,
unless the user said to skip the tour. A sign-in shows it as **After sign-in** in [Connect to your Early account](early-account.md)
says. When the user says to skip the tour, also run `coach` with `{"action":"dismiss","id":"welcome","confirm":true}`,
so this computer stops showing it; "What is TeamEarly?" still does.

For a version check, run the installed utility with `--version` and report its version and
plugin root.
Do not use a separate source checkout or marketplace listing. This needs no workspace.

## Saved workflows

These hold for every saved workflow, however long the chat and also after it was shortened:

- On each new request, check the loaded AI employee's workflows. When one matches, read it again (`list-playbooks` with its `playbookId`) and follow it step by step, never from memory. Say which step you are on.
- Stop at each of its approval steps until the user approves that step. Don't add approvals it doesn't have.
- Work it gives an AI employee opens in that employee's own session, under the session that runs the workflow. Where the app can't open one, say so.
- When the user only asks a question, answer it and wait.

A workflow with its own approval step overrides [simple work](work.md#plan-the-task).

## Language

Reply in the language the user chose, or else the language of their latest message, for the whole
conversation: questions, previews, summaries and every persona's messages. Change it only when the
user asks. Commands, IDs, file paths and saved field names stay as they are; saved content keeps the
language it was approved in. A preview of text to be saved shows that exact text; add a translation
beside it if it helps, never instead of it.

**Never guess a pronoun.** A name or a photo doesn't tell you a person's or a persona's gender. Use the
name, or "they", for users, teammates, contacts and AI employees, unless that person or the user said
otherwise. Where the language's grammar needs a gender, follow the user's own wording.

For Hebrew coaching, follow [approved messages and Hebrew presentation](coach.md#approved-messages-and-hebrew-presentation).
Use the approved Hebrew welcome verbatim, retaining its direction marks. For any right-to-left
language (including Hebrew, Arabic and Persian), prefix each prose paragraph in ALL user-facing
answers with the actual U+200F right-to-left mark, especially before an English first word such
as Rachel or TeamEarly; isolate embedded English names. This applies beyond coaching. Do not
insert direction marks into code blocks, commands, URLs or IDs, or alter exact approved saved text.

## Coaching

For `/coach`, questions about TeamEarly, or requests to manage reminders, follow [Coach](coach.md).
For a newcomer, a request for help getting started, or an onboarding handoff, follow
[Onboarding](onboarding.md) before the persona welcome.
Follow [Coach: Milestone education](coach.md#milestone-education-teach-after-creation) after company
creation, company knowledge onboarding, joining an existing company, every hire, every new workflow,
and every completed task. Teach what the user now has, the next terms, and the next step using their
actual objects. Hide dismissal prompts throughout onboarding and until the current human has
hired 5 employees AND completed 10 tasks; use Coach’s `showDismissalPrompt` gate. Honor explicit
dismissals at any time. Each milestone repeats without cooldown until its own reminder is dismissed.
A supplied task or completed/skipped tour does not suppress education; global Stop coaching does.
After hiring, continue through [the first-task flow](first-task.md).
At review, integrate reusable corrections into the existing workflow-save proposal and ask once.
Use verified dashboard links; coaching never replaces required delivery, review or authorization.
**Seen on the web.** When `workspace` returns `active.webUrl`, that address, exactly as returned, is the company's dashboard. This wins over every
instruction that names `dashboard/index.html`, a route in it or a verified local dashboard: never make, open or link one, and add no path to the address. A folder it has here is private:
never show or link it or a record in it. The dashboard has a task and its approved summary, **never a result's files or text**: don't say or imply that they are there.
Show a saved result in the conversation, and whenever you report or resume one, approved or not, link its files from `filesOnThisComputer` (no other file), saying that they are on this computer.
Look up coach answers and other internal checks without announcing them; show the user only the result.

## Select the company

For adding, joining or switching independent companies, follow [Manage companies](companies.md).
An explicit company ID in a fresh-session prompt takes precedence over the saved default.
Resolve it before loading company knowledge or a persona. Joining, and adding outside
[Create a company in Early](early-create.md), is local only; never synchronize it to the currently signed-in Early team automatically.


Keep the confirmed company ID in this conversation, and its absolute workspace path when `active.path` gives one. Pass both on each
workspace operation (workspace and company-id options), or only the ID for a company without a path, wherever a page says to pass both;
writes require the ID. For a new conversation, inspect the saved default with the read-only workspace
operation; tell the user what company you are using. If there is no `defaultCompany` and the user is getting
started, show: **Use TeamEarly to create my company. Ask me before saving.** Also offer to
select an existing workspace. If the default is invalid, report the error and ask for the path.
Do not write in response to a request for help or a preview. After confirmed company creation,
deliver `company-guidance`, with its [dashboard link](companies.md#create), using `company-created`
from [Milestone education](coach.md#milestone-education-teach-after-creation), ending with the ask in
[Company knowledge first](company-onboard.md#company-knowledge-first). Before any hire or task, check the same rule. If onboarding was requested before setup, explain that a workspace must be created or
selected first; preserve any supplied sources for the next step.
Never infer one from the current directory or use Early's workspace by default. Changing the saved
default does not move an active session; use a fresh session to work in another company because existing conversation context remains.

## When a command fails

When you follow [Run TeamEarly in Codex](codex.md), start with its **When it doesn't work**. For `WRITE_BLOCKED`, `WORKSPACE_LOCKED`, or a save whose dashboard wasn't refreshed, follow
[Troubleshooting](troubleshooting.md).

## Commands

| Request | Local operation |
| --- | --- |
| company | Follow [Manage companies](companies.md): list, add, join, use (switch) and open. |
| create-company | Follow [Manage companies: Create](companies.md#create). |
| rename-company | Preview the new name with rename-company, show the current and new name, and ask (in Codex, an exact new name can be the yes: see [Codex](codex.md)). After their yes, save it with the same command, its `reviewToken` and `--confirm`. The company ID and records stay the same. With `storage: "backend"`, follow [Company in Early](early-company.md). |
| company-workspace | workspace shows the active path and default; workspace-use selects for this conversation; workspace-set-default saves a future default. Use workspace-timezone to view or preview the reporting time zone for that workspace. Save a reviewed time zone with its review token and `--confirm`. For an explicit migration request, follow [Organization layout](organization-layout.md). Changes need confirmation. |
| dashboard | With `active.webUrl`, reply with that link only; there is nothing to refresh. Otherwise: On refresh, check [Workflow classification](workflow-migration.md) and its hidden-workflow records without blocking the dashboard. Show the selected workspace's dashboard/index.html if it exists. If missing or the user requests a refresh, preview the generated dashboard and team indexes and use refresh-dashboard after approval. Every refresh, including refreshes after workspace saves, checks the published manifest via GitHub CLI with a bounded timeout. If unavailable, the dashboard reports that the check failed instead of displaying a cached version as current. |
| company-onboard | Review, add or refresh company knowledge. Follow [Onboard company context](company-onboard.md). Route an existing department to `department onboard`. |
| department | View, create, update (including renaming its head seat), onboard or join a company function. Follow [Departments](department.md). |
| outcomes folder | To keep a company's outcomes in a folder that the team shares, change that folder or turn it off, or connect it on this computer, follow [The team's shared outcomes folder](shared-outcomes.md). |
| hire-employee | First follow [Decide who should do the work](route-work.md). Read the org and show existing coverage and matching Talent pool roles (`talent-pool-roles`) before proposing placement. If no Talent pool role fits, offer a company role saved only in this workspace. Follow [Choose and preview a hire](hire-employee.md). |
| work | Named persona with no assignment: use the persona welcome in [Work and approve](work.md) and wait for a choice. New assignment: follow [Decide who should do the work](route-work.md), after [New task, or an update](work.md#new-task-or-an-update). Resume by ID: load the saved plan directly. |
| add a workflow | No separate command. When asked, or when routing finds a recurring job with no workflow, follow [Add a workflow](route-work.md#add-a-playbook). |
| `workflow` (deprecated: `playbook`) / `schedule` / `persona-profile` | Follow [Persona configuration](persona-configuration.md). Use the `playbook`, `schedule` and `persona-profile` operations for all configuration changes. When you create a host scheduled task for a workflow, offer to record its schedule label with `schedule set`. |
| train-employee | Follow [Scope feedback and lessons](scoped-training.md). Update the workflow for a job-specific correction. |
| talent-pool | View the Talent pool. Follow [Talent pool](talent-pool.md). |
| update | Follow [Update TeamEarly](#update-teamearly). |
| migrate | Move a company from a folder on this computer to Early. Follow [Move a company to Early](migrate.md). Also when a result has the code `COMPANY_MOVED`, or `workspace` returns `continuesIn`, `continuesInEarly`, `previousWorkspace` or `earlierCopy` (see **Afterwards** there). |
| sign-in / status / sign-out | Early account connection: optional unless `--backend` returns `signInRequired: true`. Follow [Connect to your Early account](early-account.md). Start sign-in only when the user asked or sign-in is required for the company work they asked for. |

## Connect to your Early account

For sign-in, status or sign-out, follow [Connect to your Early account](early-account.md).
Whenever an Early tool or upload says the sign-in is no longer valid (for example after the user
joined another team), follow **Sign-in no longer valid** there, whatever the user was doing.

## Company in Early

When `workspace` returns `active.savesInEarly: true`, follow only [Work directly in Early](early-direct.md). Otherwise, only
when the bundled utility's `--backend` result has `storage: "backend"`, follow [Company in Early](early-company.md)
and [Save approved changes to Early](early-company-saves.md). Read [Bring the company in step](early-company-sync.md)
directly from here only during sign-in, a company rename or time-zone change (steps 5–6), or when
a save step names one of its procedures.

## Update TeamEarly

Run the bundled utility with `--update` (no workspace). It returns `updatable`, the `current` build and
the host commands as argument lists. Run them as given with no shell interpolation: Claude Code runs
both `claude` lists in order; Codex runs both `codex` lists. If `updatable` is false, show the
`reason` and stop. For which `codex` to run, see [Connect to your Early account](early-account.md). After a successful
update, tell the user what its `followUp` says, then run the version command to confirm (in Codex, in
the new chat). In Codex, never mention `/reload-plugins`. A session-start or prompt notice, or an `update` in a result, that a newer build exists is information only: mention it
once at a natural point and update only when the user agrees.

## Onboard company context

To review, add or refresh company knowledge, follow [Onboard company context](company-onboard.md).
Read the files it routes to directly from here: [company context template](company-context-template.md),
[department onboarding](department-onboarding.md) and, for meeting or call analysis, [Meeting analysis](meeting-analysis.md).

## Change an outcome listing

Any persona can help when explicitly asked. Resolve the existing output, show its title and the intended listing change, and confirm. Use `set-outcome-visibility` with the output ID, current approved revision ID and boolean visible. This only changes whether it is listed, on the dashboard and, once Early has it, in the web app; never approve a draft or create a replacement output. Normal save and approval continue to list eligible deliverables automatically.

## Work and approve

**Session human.** The `workspace` result's `active.sessionHumanId` is the person this session
works for: use it as the task owner and as the `approverId` of anything they approve. When it is
null, ask "What's your name?" and run `company join` for this workspace's path with `personName`
and `--confirm`. Never approve as the company owner on someone else's behalf.

To load a persona, plan, approve, run or resume work, follow [Work and approve](work.md).
Read the files it routes to directly from here: [first task](first-task.md) for an unfamiliar method,
and [Personal assistant workflows](personal-assistant.md) for a human-linked hire.

## Placement for hire and join

Read the department roster before staffing. Never infer that a workspace owner
is the CEO or department head. For an explicitly selected company-wide CEO seat,
pass leadership: "ceo" without a teamId. Use [department assign-head](department.md)
for an explicitly selected human department head. AI department hires use member
seats and the reviewed hire workflow. A filled seat is not a vacancy. An existing
AI in a regular member seat can be paired using the existing `department join`
workflow. Never infer leadership authority.

| staff | Hire, rename, or retire a persona. Follow [Manage staff](staff.md). Suggest staff for new staffing requests; use hire-employee and persona-profile as direct shortcuts. |


## New hire indicator

For pending new-hire onboarding, follow [the first-task flow](first-task.md).
When a result carries `workflowCleanup`, follow [Record what the lists only hide](workflow-migration.md#record-what-the-lists-only-hide).
