# Work directly in Early

Only for a company whose `workspace` result has `active.savesInEarly: true`, or one that is being opened as **Open it on a new computer** below says. Early keeps this company; a
folder that it has on this computer is only for reading it quickly. **Then this file replaces** [Company in Early](early-company.md),
[Save approved changes to Early](early-company-saves.md) and [Bring the company in step](early-company-sync.md), except for
the parts named here. Skip every step elsewhere that also saves, sends, uploads, imports or marks something for Early
(such as "also save it there, as in step 9"): each command below does all of it. Never call a `save_*` tool, a `begin_*_upload` tool or `begin_download` for company records.

**Words.** To the user there is one company. Never mention a refresh, a sync, a copy, a token, access, a folder it is read from or an
operation's name, and never show an ID. Say "saved" only when the command succeeded. One folder may be told: an outcome's own `folder`, as **A result's files** below says.

## Without a folder here

When `active` has no `path`, this computer has nothing of the company but its settings:

- **Name it by its ID:** pass `--company-id` and never `--workspace`. Never make a folder for it, and never look for its records in files: every record comes from a command, such as `list-tasks`,
  `resume-task`, `read-context` and `department`. Pages that name a file of the workspace are for other companies.
- **Files you make during a task** go in the `temporaryFolder` that `start-task` and `resume-task` return: research notes in its `notes`, drafts beside it. It goes away with the task, so save each
  result with `save-output`. Never link that folder or say where it is; only files in `filesOnThisComputer` are linked. When a result has `temporaryFiles`, do what its `next` says.
- **A result kept on the task goes away with it.** When the user keeps one there, and again in the question that would complete the task, say "Its file is removed when the task is completed." and offer
  to add it to Outcomes instead. Never let them learn it afterwards.
- **Files of a task that was never finished** are removed after 30 days without use. When a result has `temporaryFiles.toSummarize`, first finish what the user asked. Then, for each task there and without
  asking, read its `outputs` with `show-output` and save what they say with `save-automatic-summary`, without opening the task: the main findings, numbers, decisions and what
  is still open, never the whole text. Only once it returned `saved: true`, tell the user in one sentence: "<task> had no activity for 30 days, so I saved a short summary of its file on the task and removed the
  file." Leave the removal out unless `filesRemoved` is true. When `saved` is false, follow `next` if there is one (a task with a private meeting gets no summary); otherwise the task already has a summary: say nothing. This summary is not the outcome summary, so never call it approved. When someone asks for a removed file, answer from `task.automaticSummary` (`resume-task`) and say that it is a summary.
- **Brand and other knowledge files** are in the company folder. To use a Markdown file there, name it in `contextNeeded` as `company-folder/<its path in that folder>`.
- **Meetings** are kept in Early, and only the people who were in one see it. The task is seen by the whole company, so follow **In a company in Early** in [Meeting analysis](meeting-analysis.md) before you plan it.

## Before company work

Once per conversation, before you name the company's people, tasks or knowledge or change anything, and again when the user
comes back after a long break or says that a teammate changed something:

1. Run `refresh-from-early` (with `--company-id`, no `--confirm`). It returns `needs-access` with a `call`.
2. Make that call with exactly its `arguments`. It answers with a `token` that works for an hour, for every command here. Pass it as **Early's single-use tokens** in the main skill says.
3. Run `refresh-from-early` again with `{"token": "…"}`.

Do this quietly. When it returns `continuesInEarly`, follow **A folder from an earlier TeamEarly** below too. Go by the result:

| Result | What to do |
| --- | --- |
| `refreshed`, `current` | Go on, and say nothing about it |
| `choose` | Nothing changed. Name what changed both here and in Early, and ask once "Which version should stay: Early's (suggested), or the one on this computer?" Run it again with `keep`: `early` or `folder` |
| `unsent` | Nothing changed. Name each record with its reason, and ask "Early can't keep these changes. Use Early's version instead?" Only after a yes, run it again with `accept: true` |
| `differs` | Say it only when the user's request is about one of them: "<name> can't be shown as it is now." with the reason in plain words |
| `earlier`, `listing` with `saved` | A change from before is saved now. Say so once when the user was told that it was not known |
| `earlier`, `listing` with `not-saved` | Name it once and say that it was not saved |
| `filesWaiting: true`, or `earlier` with `files-waiting` | Say once: "It's saved for the team, but its files couldn't be added to <folder>. I kept them and will add them when the drive is back." They are added by a later refresh or save, also when the folder is connected again at another path. With a `reason`, say that instead of the drive being away, with what to do about it |
| `earlier` with `files-lost` | Files that waited are gone from this computer before they reached the shared folder. Say so once, and offer to save a new version |
| `earlier` with `files-added` | The files that waited are in their folder now. Say so once when the user was told that they waited |
| `earlier`, `listing` with `unknown` | Name it once and say that Early didn't answer, so you'll check it again. Never say that it was or was not saved |
| `listing` with `replaced` | Say once that a teammate has since chosen the opposite for <name>, so theirs stays, and that you can change it back |

**A folder from an earlier TeamEarly.** `continuesInEarly` says that this company no longer uses the folder it had on this computer: everything in it that Early keeps is there now. From now on in this
conversation, select the company with `workspace-use` and that ID as `--company-id`, without a `--workspace`, and never write in `earlierCopy.path`. First finish what the user asked. Then say it once:

- `onlyThere` is `{}`: "<name> no longer needs the folder <path>. Everything in it is in Early. Remove it?" Leave out earlier versions of the company's knowledge only when there are none; otherwise add "except earlier versions of its knowledge". Only after a yes to that,
  run `remove-earlier-copy` with `--confirm`. On a no, keep it and don't ask again in this conversation. When it is refused, say why in plain words and that nothing was removed.
- `onlyThere` with `problem`: "<name> no longer uses the folder <path>. I couldn't check whether something is only there, so keep it for now."
- Otherwise: "<name> no longer uses the folder <path>, but keep it: <what is only there> are only there." Name them by kind, such as "2 meetings and 3 outcome files". They still open from there, as **The older folder** in
  [Move a company to Early](migrate.md) says. Never offer to remove it, and never delete or move anything in it yourself.
- `outcomesFolder` with `not-connected`: say that the team can't use the company's folder for new outcomes yet, with its reason.

When the user asks later whether a folder can go, `workspace` returns `active.earlierCopy`: run `remove-earlier-copy` without `--confirm`, which only checks, and ask the same question.

**Signed out, or Early doesn't answer.** Without a folder here, a command returns only the company's name: say "I can't open <company> until you're signed in to Early." and offer sign-in, or, when Early doesn't answer,
that it can be tried again in a moment. Never answer from memory of an earlier conversation. With a folder, reading still works: answer from what is here, and say once that it may not be the latest. Nothing can be saved: say
"I can't save this until you're signed in to Early." and offer sign-in, or, when Early doesn't answer, that it can be tried again in a moment. Never save it another way or promise to save it later.

**The call was not allowed.** When the user declines the permission prompt for it, do as when they are signed out, but say "To work in <company>, I need your permission to use <company>
in Early. Choose Allow when you're asked." Try again only when they answer.

**The company is no longer theirs.** When the call is refused with `company_changed` or `no_company`, read `get_company` with `ifExists: true` and this
company's `earlyCompanyId` as `linkedCompanyId`, and say what **Linked to a different Early company** in [Bring the company in step](early-company-sync.md) says for it.
Change nothing here.

## Save a change

Preview and ask as usual; previews need no token. After the user's yes, run the same command as for any company, with `--confirm`, and add
`"earlyAccess": "<the token>"` to its data. This holds for every change: a brief, a department, its head or its storage, a hire or retirement, a
workflow, a profile, a task and its steps, outcomes, approvals, meeting settings, the company's name and time zone. When the command succeeds, the change is saved for the whole
team and nothing else has to be sent or checked (a revision of Early's in its result is the one before this change). When it returns `needs-access`, or says that access has ended, make the `call` and run the same command again with the new token.

**Rename and time zone:** only `rename-company` and `workspace-timezone`, each previewed first and saved with its `reviewToken`. Never `update_company` with a name or a time zone: Early refuses it for this company.

**Company knowledge** (`save-context`): with `scope` and, for a department, `functionKey` and `actorId`, as always.

**Nothing was saved.** Each refusal says so, and why. Say in plain words that it was not saved, never that it was. Then:

| The command says | What to do |
| --- | --- |
| The preview, the review, the outcome or the record changed | Preview it again. When it shows the same change the user approved, save it without asking again. Otherwise show the difference and ask |
| `… changed in Early since this computer last had it … Now: …` | Show what is there now and who approved it, beside the new text, and ask "Replace it?" Run the same command again only after a yes, a rename with the `reviewToken` of a new preview |
| Teammates keep changing the same records, or others are saving | Run it again once, then tell the user |
| It is not known whether this was saved | Tell the user at once that Early isn't answering and that you're trying once more. Then run exactly the same command with the same data again: it never saves twice. When it still isn't known, say "I couldn't confirm that this was saved. I'll check it before anything else." and refresh before the next change |
| This department already has knowledge, and it stays … | Tell the user where its knowledge is and that choosing another place doesn't move it, so nothing changed. When it says how to go on here, offer that |
| In Early, `<department>` keeps its knowledge somewhere else | Tell the user where. When this computer already has knowledge for it, offer to go on with that: `department` `storage` with the place it is in now. Otherwise ask where it should be kept. Save that, then the brief |
| The files of an outcome are not all on this computer | Say so, and that it can be done on a computer that has them, or here once the files are put back. Its record, summary and links can still be read here |
| … isn't connected on this computer | An outcomes folder is missing here. Follow [The team's shared outcomes folder](shared-outcomes.md) |
| A record is not here as in Early | It can't be changed from this computer. Say which one, and offer to update TeamEarly |
| Early can't save or did not accept a record | Give its reason and offer to fix it |

**Before an outcome summary or a new version of an outcome**, and when a task is resumed, refresh first, so a teammate's newer work is seen before it is replaced.
When the summary in the task is no longer the one you drafted from, show the newer one before you ask to replace it.

**A result's files.** With `active.webUrl`, Early gets the task, its summary and the names of its files, not the files. "Saved for the whole team" never covers them:
link those in `filesOnThisComputer` and say that they are on this computer. One that is `unavailable` is not on this computer: say so.
When someone asks where a finished result is and its files are not here, tell them its `folder` (in `find-task`, and in `task.outcome` of `resume-task`), such as "in Marketing/website/PricingPage, in the outcomes folder".
Tell only that, exactly as it is: never a full path, a storage ID or which drive it is in. Without a `folder`, say that its place isn't known; never work one out.

**Storage.** A preview of where a department keeps its knowledge or outcomes may return `inEarly`: the place the team uses now. When it differs from
the new one, name both and say that this changes it for the whole team, in the same question. When it returns `leaves`, say that in the question too.

**Must update.** When an Early tool answers `update_required`, nothing was saved: a command above should have been used. Use it. When the user is told so by a teammate's
TeamEarly, that teammate has to update it.

## Open it on a new computer

When the team's company is in Early (`get_company` returns `migratedAt`) and this computer doesn't have it. The user asked for it, or agreed to set it up, so ask nothing first.
Never create a workspace for it with `company` or `create-company`: that makes a second owner.

1. Run `open-from-early` (no `--workspace`) with `companyId` (the `id` from `get_company`) and `account` (the email from `whoami`). On `already-open`, select it as step 3 says and stop here.
2. On `needs-access`, make its `call` and run the same command again with the `token` too. That token then also works as the access for this company.
   On `unfinished`, follow **`unfinished`** in [Create a company in Early](early-create.md) and stop here.
   On `choose-owner`, ask once "<owner> owns <company>. Which of these people is that: <names in `people`>?" (without `owner`, "Who owns <company>: …?") and run it again with that person's ID as `owner`.
3. Select it with `workspace-use`: the returned `workspace`, or without one its `company.id` as `--company-id`. A returned `welcome` opens the reply, word for word. When `workspace` returns no `active.savesInEarly` for it, the rest of this file
   doesn't apply: a new teammate is added with `add-person` and `--confirm`; then bring it in step as sign-in does for a linked workspace, following [Bring the company in step](early-company-sync.md).
4. **Who they are.** When `person` is not null, that is the user: ask nothing. Otherwise ask once, on its own line: "Which of these people are you: <names in `people`>? Or are you new here?" (without
   `people`, "What name should your team see for you?").
   (Hebrew: "‏מי מהאנשים האלה אתם: <names>? או שאתם חדשים כאן?" Without `people`: "‏איזה שם יראה הצוות?") Skip the question when the user has already said who they are. Then:
   - **One of `people`.** Only a reply that clearly names that person counts. Call `link_person` with their ID.
   - **New.** When the user has given their name and asked to be added, that is the approval; otherwise ask "Add you to <company> as <name>?" Run `add-person` with `name`, `--confirm` and `earlyAccess`,
     then call `link_person` with the returned `person`'s ID. On `already-there`, somebody has that name: when they are not in `people`, that person belongs to another account, so ask for a name that tells the two apart.
   - Then run `company` `join` with `companyId` (for one with a folder, its `path` instead) and that ID as `humanId`, and `--confirm`.
   When they don't say, leave it: everything can be read, and they can say it later.

**Adding somebody else**, in any company kept in Early: `add-person` with their `name` and, as `approverId`, the ID of the person who asked for it. Never link an account to them.

Check the team's outcomes folder as [The team's shared outcomes folder](shared-outcomes.md) says.
Then say that <company> is ready here, and who they are in it. The owner is the `owner` from `get_company`; ask who owns it only on `choose-owner`, and never call `update_company` with an owner here.
Continue as [Continue onboarding](companies.md#continue-onboarding) says, on the `existing-company` route.

## At sign-in

After steps 1–4 of [Connect to your Early account](early-account.md), ask nothing about the company's name, time zone or records:

1. Bring in the Talent pool, as **Talent pool** in [Bring the company in step](early-company-sync.md) says.
2. Refresh, as above.
3. Follow **Who you are** below. The company's owner is the `owner` from `get_company`; never run link-owner.

Then go on as **After sign-in** in [Connect to your Early account](early-account.md) says. That ending also replaces the last paragraph of **Open it on a new computer** when sign-in opened the company.

**Who you are.** Run `refresh-from-early` with `{"account":"<the email from whoami>"}`. When `you.person` is not null, that is the user: ask nothing. Otherwise, when `sessionHumanId` from
`workspace` is one of `you.people`, ask "Are you <their name>? Your account (<email>) will be recorded as theirs."; when it isn't, ask as **Who they are** in step 4 above, and add someone new as it says.
Only a clear answer to this question counts. Then call `link_person` with that person's ID, and run `company` `join` as step 4 says. When they don't say, leave it.

**Not this person.** Follow step 12 of [Save approved changes to Early](early-company-saves.md), without link-owner.

**Archive or bring back** the company: the parts with those names in [Company in Early](early-company.md) apply as they are.
