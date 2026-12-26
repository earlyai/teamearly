# Move a company to Early

Moves a company kept in a folder on this computer to Early, for the user's whole team. From then on
it opens from Early, and the old folder is only for reading. Run it only when the user asks, or says
yes to an offer to move the company. It never changes the old folder, and it is safe to run again:
it continues where it stopped.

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

- `workspace` returns `continuesIn`, or `migrate-preview` returns `alreadyInEarly`: say "<name> is
  already in Early.", work in the folder `continuesIn` names from now on, and stop.
  When that folder no longer exists, say "<name> is in Early, but its folder on this computer is gone. Open it from Early again?"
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
| Linked, and its company is the team's | Ask **Add to it** |
| Linked, and its company is archived | The owner (as **Archived** in [Bring the company in step](early-company-sync.md) tells): follow **Bring back an archived company** in [Company in Early](early-company.md), which archives the team's current one, so its question must say so; after that, start again here. Anyone else: "<name> was archived, and only the person who owned it can bring it back." Stop |
| Linked, and its company was deleted | "<name> was deleted for your team, so it can't be moved. The folder on this computer keeps working." Stop |
| Linked to any other company | "The company this folder belongs to isn't available to your account." Offer to move it as a new company. After a yes to that, go on as if it were not linked, with `asNew: true` |
| Not linked, and the team has no company | Ask **Create it** |
| Not linked, and the team has a company | Its owner, while the company has nothing in it (the checks step 7 of [Company in Early](early-company.md) lists for a placeholder): ask **Create it**, and say "<Early's name>, which is empty, will be archived." Otherwise refuse, in the words of **Always refuse to replace it** in [Bring the company in step](early-company-sync.md): the owner may archive it first |

Before any **Create it** or **Add to it** question, run `migrate-start` with the signed-in email as `account`; it only prepares, and sends nothing.
When it returns `startedHere: true`, the user already approved this move, whatever the table says about an empty company in Early: that is the one this move made.
Say "Continuing the move of <name>." and go to step 4 without the question.

## 3. One question

Show, in a few lines and by name: what moves (AI employees, departments, workflows, tasks and
outcomes, with their numbers), what stays in the older folder (outcome files, meetings and knowledge files; leave this out when it has none), and
each record in `refused` or `partly` with its reason. Then ask one question and stop:

- **Create it**: "Move <name> to Early? Everyone on your team will see it, and you will own it."
- **Add to it**: "Move <name> to Early? What only this folder has is added to <Early's name>, and everyone on your team will see it."
  When Early's name differs from the folder's, or `company list` has this company in another folder, first ask on its own: "Is this
  folder part of <Early's name>, or a separate company?" Separate means `asNew: true`, under the rules for a company that is not linked.

Only a yes in the user's next message counts, also when they said not to ask. On a no, change nothing.

A team has one company in Early. When `company list` has others that are not in
Early, say once "Only one of your companies can move. The others keep working on this computer."

## 4. Send and check

1. Run `migrate-start` with `account`, `approved: true` and, when decided, `asNew`, and make its `call`. Go by the answer:
   - `created` or `resumed`: continue.
   - `exists`: Early already has the company from this folder. When its `lastChangedAt` is null, nothing arrived yet: make the
     same call again with `resume: true`, without asking. Otherwise ask "Early already has <name>, last changed on <date>.
     Add what only this folder has?" and call again with `resume: true` after a yes.
   - `company_exists`: refuse as in step 2. `company_archived`: follow that line in step 2. `name_in_use`: they already have a company with
     this name; ask them to rename one of the two. `several_companies`: ask which one by name and date, and call again with its `companyId`.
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
2. Run `migrate-open` with the same `token` and `companyId`. Pass `path` only for a folder the user chose, or on Windows for `TeamEarly/<name>`
   in the actual Documents folder. On `choose`, name what could not come in with the reason and ask "Open <name> without
   it? It stays in the older folder." Then run it again with `accept: true`.
3. Work in the returned `workspace` from now on in this conversation: select it with `workspace-use`. New conversations open it by themselves.
   When `workspace` returns `active.savesInEarly: true` for it, [Work directly in Early](early-direct.md) applies from now on.
4. Call `begin_download`, run `compare-with-early` in the new workspace with its `token`, and use only its `account`, ignoring the rest: there is
   nothing to bring in step. When its `person` is null, follow **Who you are** in [Bring the company in step](early-company-sync.md) for the new workspace. When its owner's recorded email is the signed-in one, their yes in step 3 covers it: ask nothing.

Then say how it went, short: "<name> is in Early now, and this is where you continue." or, when something was
refused, "<name> is in Early now, except these <number>:" with each name and reason. Give the dashboard
link. When something stays in the older folder, say once what, give
the folder's path and ask them to keep it; otherwise say only that the older folder is for reading now. When
there are teammates, say that they connect their own accounts the next time they sign in.

## Afterwards

**The older folder** (`previousWorkspace` in `workspace`). Outcome files open by themselves. For meetings and
knowledge files, run the reading operations with that folder as `--workspace` and `previousCompanyId` as `--company-id` (the same one when `workspace` returns none). Never write there: a change is
refused with `COMPANY_MOVED`. When a command is refused with that code, work in the folder its message names and do it there; tell the
user only when they asked for the older folder.

**A teammate already moved it.** When `get_company` returns `migratedAt` for a linked workspace whose company has no
`openedFromEarly`, do not bring it in step. Say once "<name> has moved to Early." and offer: "Open it from Early here too?
Anything only this computer has is added first." After a yes, follow this file from step 4: that yes is the approval.

**Nobody has the folder anymore.** Only the owner, and only when they ask: "<name> will open from Early without the files that were kept only in
its folder. Go ahead?" After the yes, call `finish_migration` with the company's `id` as `companyId` and `withoutFolder: true`, then set the
company up on this computer as step 7's join in [Company in Early](early-company.md) does.
