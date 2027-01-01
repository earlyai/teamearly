# Move a company to Early

Moves a company kept in a folder on this computer to Early, for the user's whole team. From then on
it opens from Early. The folder stays where it is: what is in it is only for reading, and the company's
new outcomes go there too. Run it only when the user asks, or says yes to an offer to move the company.
The move changes nothing in the folder, and it is safe to run again: it continues where it stopped.

**Words.** Here you may say that a company "moves to Early" and that files stay in "the older folder".
Otherwise the usual rules hold: never show an ID, a token, a key or an operation's name, and never
mention a sync, a copy, a database or a server. Progress in a few plain words: "Sending your company
to Early…", "Checking that everything arrived…", "Opening it from Early…".

**The calls.** Call an Early tool that `migrate-start` or `migrate-upload` returns as `call` with
exactly its `arguments`. Pass the `token` it answers with as **Early's single-use tokens** in the main
skill says; this one works for an hour, for every step below. Every local operation runs on the old
folder with its `--company-id`; after the yes in step 3, pass `--confirm` to `migrate-upload` and `migrate-open`. Do not bring the company in step first, and skip sign-in's step 5: the move does all of it.

## 1. Which company, and the account

Use the company the user named or this conversation works in. Otherwise run `company` with `action: "list"`: with one,
use it; with several, ask which one to move. With none, say that there is no company on this computer
to move, and stop.

- `workspace` returns `continuesInEarly` or `continuesIn`, or `migrate-preview` returns `alreadyInEarly`: say "<name> is
  already in Early.", work in it from now on, and stop: select it with `workspace-use`, by the ID in `continuesInEarly`
  as `--company-id` without a `--workspace`, or in the folder `continuesIn` names. When that folder no longer exists, say "<name> is in Early, but its folder on this computer is gone. Open it from Early again?"
  and after a yes follow this file from step 4.
- When `whoami` is not available or fails, sign in with steps 1–4 of
  [Connect to your Early account](early-account.md), then continue here.
- When Early has no `start_migration` tool, say "Moving a company to Early isn't available yet. Nothing
  was changed." and stop.

## 2. Look, without sending anything

Run `migrate-preview`, and read `get_company` with `ifExists: true` and, for a linked workspace, its
`earlyCompanyId` as `linkedCompanyId` (never as `expectedCompanyId` here). Go by the first line that fits:

| What you find | What to do |
| --- | --- |
| Linked, and its company was deleted | "<name> was deleted for your team, so it can't be moved. The folder on this computer keeps working." Stop |
| The team has a company | It can be the one that this move made before it stopped, so say nothing yet: run `migrate-start` with the signed-in email as `account`. With `startedHere: true`, go on as said below this table, still without a word about it. Otherwise read **You already have a company** below: nothing moves |
| Linked, and its company is archived | Ask **Create it**, with `archived: true` in `migrate-start`, whoever owned that company |
| Linked to any other company | "The company this folder belongs to isn't available to your account." Offer to move it as a new company. After a yes to that, go on as if it were not linked, with `asNew: true` |
| Not linked, and the team has no company | Ask **Create it** |

**Archived companies** play no part in a move: they stay archived. Never mention one, offer to bring it back or ask about it here, whatever
`get_company` or another file says. When the user asks for one, that is a request of its own, after or instead of the move.

**You already have a company.** A move never adds to a company in Early and never replaces one, also when it is empty, has the same name or
came from this folder at an earlier sign-in, and also when the user insists. When the folder is linked to it and `get_company` returns `migratedAt`, follow **A teammate already moved it**. Otherwise change nothing and say
"You already have a company in Early: <Early's name>. So <name> can't be moved, and nothing was changed." Then add:

- The owner (`whoami` returns `isCompanyOwner: true`): "You can archive <Early's name> first and then move <name>. Anything only Early has, such as your
  teammates' work, stays in the archived one." Only when they choose that, follow **Archive the team's company** in
  [Company in Early](early-company.md), which asks its own question, and start again here afterwards.
- Anyone else: "Only the person who owns <Early's name> can archive it."
- When the folder is not linked and `get_company` returns `migratedAt`, offer to open <Early's name> on this computer (**Open it on a new computer** in [Work directly in Early](early-direct.md)).

Before refusing or asking **Create it**, run `migrate-start` with the signed-in email as `account`, and `asNew` or `archived` where the table says so; it only prepares, and sends nothing.
When it returns `startedHere: true`, the user already approved this move, whatever the table says about a company in Early: that is the one this move made.
An error that the folder already has a company in Early confirms that it can't move.
Go to step 4 without the question, and say only "Checking with Early…": the company it made may be archived since, and then this is a new move. Only once its call answers `resumed`, say "Continuing the move of <name>."

## 3. One question

Show, in a few lines and by name: what moves (AI employees, departments, workflows, tasks and
outcomes, with their numbers), what stays in the older folder (outcome files, meetings and knowledge files; leave this out when it has none), and
each record in `refused` or `partly` with its reason; for a department's separate teams, say that the department stays and its teams become one.
Then say, always: "Before the move, everyone who uses this folder has to update TeamEarly. After it, they open <name> from Early. What someone still
saves with an older TeamEarly stays in the folder and never reaches the team." Then ask one question and stop.
**Create it**: "Move <name> to Early? Everyone on your team will see it, and you will own it."

Only a yes in the user's next message counts, also when they said not to ask. On a no, change nothing.

A team has one company in Early. When `company list` has others that are not in
Early, say once "Only one of your companies can move. The others keep working on this computer."

## 4. Send and check

1. Run `migrate-start` with `account`, `approved: true` and, when decided, `asNew` or `archived`, and make its `call`. Until it answers `created` or `resumed`, never say that the company is moving or being sent. Go by the answer:
   - `created` or `resumed`: continue.
   - `exists`: Early already has a company from this folder. When its `lastChangedAt` is null, nothing arrived yet: make the
     same call again with `resume: true`, without asking. Otherwise refuse as **You already have a company** says.
   - `company_exists`: refuse as in step 2. `company_archived`: run `migrate-start` again with the
     `sourceCompanyId` of the refused call as `refused`, ask **Create it** unless the user just answered it in this conversation, and make its call without a word about the refusal. `name_in_use`: they already have a company with
     this name; ask what to call the new one, and run `migrate-start` again with that `name`. `several_companies`: ask which one by name and date, and call again with its `companyId`.
     `company_changed`: read the company again and start over at step 2, once.
2. Run `migrate-upload` with the `token` and the company's `id` as `companyId`. For a large company it takes a
   minute; let it finish. Go by its `status`:
   - `choose`: nothing was sent. Name what changed both here and in Early and ask once "Which version should stay: Early's (suggested),
     or the one on this computer?" Then run it again with `keep`.
   - `incomplete`: run it again. When the same records are missing twice, name them and stop: "Not everything arrived yet. Run this again later."
   - `finished-except`: when `refused` has a record that step 3 did not show, name it with its reason and ask "Finish without it?"
   - `finished`: continue. This was the check: every record was compared with Early's own list. Never check again with other tools or lists.

When a step says that Early's access for this move has ended, run `migrate-start` and its call again and
repeat that step. When any step fails, say in plain words that the move did not finish, that nothing on this
computer was changed, and that running it again continues it. Never work around it by sending records another way.

## 5. Open it from Early

1. Make the `finish_migration` call that `migrate-upload` returned.
2. Run `migrate-open` with the same `token` and `companyId`. It asks for no folder: none is made, and new outcomes go in the company's existing one. On `choose`, name what could not come in with the reason and ask "Open <name> without
   it? It stays in the older folder." Then run it again with `accept: true`.
3. Work in it from now on in this conversation: select it with `workspace-use` and the returned `company.id` as `--company-id`, without a `--workspace`.
   New conversations open it by themselves. [Work directly in Early](early-direct.md) applies from now on.
4. Follow **Who you are** there. Their yes in step 3 covers it when `sessionHumanId` (from `workspace`) is one of `people` and is the company's owner: link them without asking.

Then say how it went, short: "<name> is in Early now, and this is where you continue." or, when something was
refused, "<name> is in Early now, except these <number>:" with each name and reason. Give the dashboard
link (`webUrl`). Then, in a few short lines:

- Their folder, with its path: nothing in it was changed, new outcomes go there too, and they should keep it. When something is only there, say once what.
- `outcomesFolder` with `not-connected`: the team can't use the folder for new outcomes yet. Give its reason in plain words, and say that you can try again.
- Always: "Everyone on the team has to update TeamEarly, sign in and open <name> from Early. Nobody should go on working in the folder."

## Afterwards

**The older folder** (`previousWorkspace` in `workspace`; `earlierCopy` is one that an earlier TeamEarly made, with its own `path` and `companyId`). Outcome files open by themselves. For meetings and
knowledge files, run the reading operations with that folder as `--workspace` and `previousCompanyId` as `--company-id` (the same one when `workspace` returns none). Never write there: a change is
refused with `COMPANY_MOVED`. When a command is refused with that code, work in the company its message names, by its ID or in its folder, and do it there; tell the
user only when they asked for the older folder.

**A teammate already moved it.** When `get_company` returns `migratedAt` for a linked workspace whose company has no
`openedFromEarly`, do not bring it in step. Say once "<name> has moved to Early." and offer: "Open it from Early here too?
Anything only this computer has is added first." After a yes, follow this file from step 4, with `moved: true` in `migrate-start`: that yes is the approval.

**Nobody has the folder anymore.** Only the owner, and only when they ask: "<name> will open from Early without the files that were kept only in
its folder. Go ahead?" After the yes, call `finish_migration` with the company's `id` as `companyId` and `withoutFolder: true`, then set the
company up on this computer as **Open it on a new computer** in [Work directly in Early](early-direct.md) says.
