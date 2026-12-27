# Company in Early

**Not for a company that Early keeps:** when `workspace` returns `active.savesInEarly: true`, follow
[Work directly in Early](early-direct.md) instead of this file.

**Not for a company the user keeps only on this computer:** when `workspace` returns `active.onlyHere: true`, always work as step 1 says for
signed out. At sign-in too, make no Early call about it, send and link nothing, and never offer to connect it. Only when the user asks to have it in
Early, follow [Move a company to Early](migrate.md).

Brief synchronization is an explicit full-context operation: pass `full:true` to
`read-context` for the exact assembled text and its Early link. Normal session
reads omit that flag and return the index only. Importing a brief splits it into
category documents while preserving its exact bytes and backend hash.

Department knowledge may use separate storage. Inspect `department storage` first.
When its current brief has an external root, skip brief import, upload and marking
it synchronized. Its content remains at that location. Bringing in a version
already saved in Early (import-context) or recording that a brief matches one
(mark-context-synced) needs no `actorId`: anyone signed in may approve it at sign-in, so
never ask who heads the department for it.

Only when the bundled utility's `--backend` result has `storage: "backend"` (always: sign-in is required). Otherwise ignore this section and
never mention it. Being signed out is handled in step 1.

Run every `mark-…-synced` and `mark-…-uploaded` operation (including department `mark-synced` and
`mark-head-synced`) with `--confirm`. They only record what the user already approved, so they need
no preview or second question.

The company's name and reporting time zone are kept both in Early (one company per Early team,
created at sign-in with the team's name) and in the workspace, which is only local storage. Its
owner is an Early user in Early, and the workspace's owner records that user's email once linked.
Each person (human) and AI employee, active or retired, is kept in Early too, by its workspace ID; a person is linked to an Early account only by that account,
after it confirmed it is them (the link records who someone is and grants nothing).
The company brief (`knowledge/context.md`) and each department's brief
(`knowledge/teams/<department key>/brief.md`) are kept in step too, with every saved version kept in
Early. Each department's key, name and purpose are kept in step as well, and so is its head seat's
title and who holds it. Each AI employee's documents (its role text, onboarding, workflows and
guidance) are kept in step too, with only their latest version in Early. A department, head,
person, AI employee or document Early has that the workspace lacks, or that only Early changed,
is brought in at sign-in after the user's yes. The Talent pool (roles to hire) is the product's,
not the company's: at sign-in, a newer one, or a role version an AI employee being brought in needs, comes in
from Early without a question (see Talent pool in [bring the company in step](early-company-sync.md)). The company's meeting settings (its meeting workflow mode and
categories, each with its receiving department) are kept in step both ways, with only the latest
version in Early; meeting records and analyses stay local. Each task (its record and brief) is kept
in step both ways too, with only its latest version in Early, and so is each output's record (Early keeps no output text); its revisions' text and supporting
files stay local. Everything else (other seats and
other knowledge) stays local; a department's one team needs nothing of its own. Being signed out never takes anything
away: the workspace keeps working exactly as before, including renames and time zone changes. A
workspace is linked to one Early company (`earlyCompanyId` in its company record); only a linked
workspace is kept in step, and then the newest value wins.

**Where anything is stored is invisible to the user.** To them there is one company with one name,
one time zone and one owner. Never mention Early versus the workspace, `company.json`, a database, a sync, a
copy or saving "in both", and never ask which place to update. Never show company IDs
unless asked. Never add a note,
aside or footnote about files, storage, links or the build after sign-in or any change.

**Write only when the user asked for something.** Change Early or the workspace only while doing
what the user asked: signing in, or a rename or time zone change they approved. Never write just
because you noticed a difference; when values differ at other times, show the newer one (step 3)
and leave the rest for the next sign-in or approved change.

**Change the local name only through rename-company, the local time zone only through
workspace-timezone, and the owner's account only through link-owner.** Never edit, rewrite or delete `company.json` by hand or with a shell command.
The workspace folder and its company ID stay the same and are still passed to every local
operation. Both operations record when the value changed and refresh the dashboard themselves.

When sending a department, department head, person, AI employee or meeting settings, pass
`createdAt`, `createdBy`, `updatedBy` and `changedAt` exactly as its sync-state (or
meeting-workflow) lists them, nulls included; a head also passes `holderKey`. When calling
`update_company` with the workspace's values, pass `createdAt` as workspace lists it
(`active.createdAt`). None is part of a digest. Employee documents and briefs carry them in the
plugin's own upload, so pass nothing extra for them.

**Name the company in every call.** The team can switch companies while you work, and some users
belong to several. In every call for a workspace that reads or saves company data (`get_*`, `list_*`,
`save_*`, `link_person`, `unlink_person`, `update_company`, `reset_company`) or that begins an upload
or a download (`begin_*`), pass `expectedCompanyId` when the tool lists it: the workspace's own
`earlyCompanyId`, never an `id` you read again later. Only while the workspace is not linked yet,
use the `id` of the company that you just created or that the user approved connecting to, and before
that the `id` `get_company` returned (leave it out while the team has no company). For `whoami` and
`get_company` themselves, follow step 2. For verify-sign-in's `begin_download`, leave it out: only when
that refuses with `company_required`, name the `id` from `get_company`. The Talent pool tools (`*_talent_pool_*`) belong to no
company. A refusal with `company_changed` or `no_company` means nothing was read or saved: follow
step 8, and never repeat the call with another ID or without one. `company_required` means the call
named no company: nothing was read or saved; make it once more with the ID.

1. **Signed out.** If the server's `get_company` tool is not available, use the workspace's values
   and handle renames and time zone changes locally, as in the commands table, after the user
   approves. Do not ask the user to sign in for this. With `signInRequired: true` there is no
   signed-out mode: the user signs in first (see Sign-in required in the TeamEarly skill).
2. **Read the company.** When signed in, call `get_company` with `ifExists: true` (always pass it)
   once a workspace is selected, before you name the company, its time zone, or handle a request
   about either. **For a linked workspace, pass its `earlyCompanyId` twice, in the first read too**:
   as `expectedCompanyId` (the company to read) and as `linkedCompanyId` (what became of it), each
   when the tool takes it. Neither stands in for the other: `linkedCompanyId` alone reads whichever
   company the user works in now. If you left one out, read again with both before you use the answer. With no workspace selected, just report Early's values; never select the saved
   default workspace for this. If it refuses with `company_changed`, the workspace's company is not
   one of the user's: call it once more without `expectedCompanyId` (keep `linkedCompanyId`), only to learn which company they
   have, and treat the workspace as linked to a different Early company. Pass `whoami` the same
   `expectedCompanyId` (none after that refusal), so that `teamName` and `isCompanyOwner` are about
   that company. **No company yet**: it returns `company: null` until someone on the
   team creates one. Then name no company in Early, never call `update_company` (it would make one
   named after the team), and create it only as step 7 says, when the user creates, renames or
   connects a company. "No company yet" is only for an unlinked workspace, or none. A workspace whose
   `earlyCompanyId` is not the `id` of the team's company, also when the team has none, is **linked
   to a different Early company** (step 4): never create a company from it.
3. **Show the newest values.** For a linked workspace, compare each value. Early's name loses while
   it is the default (`isDefaultName: true`), and Early's time zone loses while it is null;
   otherwise the newer of Early's and the workspace's times wins (`renamedAt`, `timeZoneSetAt`; a
   workspace without one was never changed by a person, so Early's is newer). For an unlinked
   workspace, or one linked to a different Early company, show the workspace's values. Use these
   whenever you tell the user which company they are in or which time zone reports use. For the
   owner of a linked workspace, use one name throughout: the workspace owner's name when their
   email is Early's `owner` email (the name the person question used); otherwise Early's `owner`
   name when it has one; otherwise the workspace owner's name. Early's `owner` name is the account's
   own name, which may differ: never use it while the emails match. Early's owner never changes who
   the workspace records as its owner.
4. **Bring the company in step** (only during sign-in or an approved change, never on its own):
   follow [Bring the company in step](early-company-sync.md).
   **Archived companies.** `get_company` names the company archived last in `archived`. When it also
   returns `archivedCompanies`, Early keeps every archived company with no time limit: never mention
   an end date, a number of days or deletion. Without `archivedCompanies`, Early keeps one, until
   `archived.restorableUntil`. Always call it "archived", never "set aside", "reset" or "replaced".
   In these questions and answers <current name> is the name `get_company` returned, even when this
   workspace has a newer one: it is the name the team knows.
   **Bring back an archived company** (only the person who owned it). When the user asks for it, find
   the one they mean. With `archivedCompanies`, they can bring back only entries with
   `ownedByYou: true`, each of them. When they have several and did not name one, list each name with
   the date it was archived, newest first (add the time when the name and date are the same), and
   ask "Which one should come back?" When they have none, or ask for someone else's, say that only the
   person who owned it can bring it back, and call nothing. Without `archivedCompanies`, it is
   `archived` when that has `restorable: true`; also name the date it can be brought back until.
   Then ask: "<archived name> will come back. Go ahead?" (not when the user already chose to bring it
   back in step 7's question). When the team has a company now, add before the question:
   "<current name> will be archived in its place." and, without `archivedCompanies`, "You can bring
   it back for 30 days." Choosing from the list is not that yes. After the yes call
   `restore_company`, with `archivedCompanies` always with the chosen entry's `id` as `companyId`. If
   it refuses, say in plain words why and change nothing else; never show an ID or a tool's name.
   Otherwise tell the user only that <archived name> is back: a company on this computer still
   linked to it is in step again, so select it when there is one; otherwise offer to set it up as
   step 7's join does. A workspace for the company archived in its place is now linked to an archived
   company: leave it as it is and never sync it, and do not show the archived-company notice for it.
   **Archive the team's company** (the owner only: `whoami` returns `isCompanyOwner: true`).
   Only when the owner asks for it (also as "set aside" or "reset"), or chooses it after
   hearing that the team's company can't be replaced; never suggest it otherwise. Ask on its own,
   even in an automatic permission mode: "<current name> and everything in it will be archived for
   everyone on your team. You can bring it back at any time. Archive it?"
   Without `archivedCompanies`, Early keeps only one. When `archived` has `restorable: true`, do not
   ask: say "<current name> can't be archived yet, because <archived name> can still be brought back
   until <date>." and stop. Otherwise say "You can bring it back for 30 days." instead of "at any
   time", and when `archived` has `restorable: false`, add before the question "<archived name>,
   archived earlier, will be deleted for good."
   An earlier yes, or a yes to anything else, never counts. After the yes, call
   `reset_company` with Early's exact name as `confirmName`. If it refuses, say in plain words why
   and change nothing else; if the tool is not available, say that it can't be archived yet.
   Then say that <current name> is archived and can be brought back, until when only if the returned
   `restorableUntil` has a date. When the owner
   wanted to connect an unlinked workspace, ask step 4's question for it and, after the yes, create
   it in Early as step 7 does, without step 7's question about bringing a company back.
5. **Rename the company.** When asked, show the current and the exact new name (including
   punctuation) and wait for the user's approval, even in an automatic permission mode. If the
   workspace is linked to a different Early company, or is unlinked and the team already has a
   company, even one with the same name (unless it is a placeholder or an unfinished creation, as
   **Unlinked workspace** in [Bring the company in step](early-company-sync.md) says, judged by the
   name before this rename), rename it locally only, as in step 1. With no
   company yet, rename locally, then **create it in Early** (step 7) with the new name.
   Otherwise call `update_company` with the new name, adding the workspace's `timeZone` when Early's
   is null or older. Then save the `name` and `renamedAt` it returns with rename-company; if the
   workspace is not linked yet, also pass `earlyCompanyId` set to Early's `id` from `get_company`.
   Tell the user only that the company is now named <name>. If
   `update_company` fails because the sign-in has expired, rename locally as in step 1; on
   `no_company` or `company_changed`, follow step 8; on any other
   error, show its message and change nothing. If only the local save fails, say the rename did not
   finish and offer to retry it.
6. **Change the time zone.** When asked, preview with workspace-timezone and wait for the user's
   approval. With no company yet, save it locally, then **create it in Early** (step 7). Otherwise,
   unless the workspace is one that step 5 renames locally only (then save it locally only), call
   `update_company` with the `timeZone`, save it with workspace-timezone passing the
   `timeZoneSetAt` it returns, and link and bring the name in step as in step 4. Tell the user only
   that reports now use <zone>. If `update_company` fails because the sign-in expired, save locally
   only; on any other error, show it and change nothing.
7. **create-company.** When signed in, call `get_company` (with `ifExists: true`) before creating
   anything. Everything the user does next reaches Early, so connect the company right away.
   **With `startsInEarly: true` in `--backend`,** follow [Create a company in Early](early-create.md), which uses this step only for archived companies, the definition of a
   placeholder and a team that has a company; where this step then creates a workspace for a company the team already has, preview and save it with `existing`: Early's `id`:
   - **No company yet** (`company: null`). With `archivedCompanies`, look at the entries with
     `ownedByYou: true`. For one, before anything else ask once "<archived name> was archived. Bring
     it back, or start a new company?" For several, ask once "Your team has archived companies:
     <each name with the date it was archived, newest first>. Bring one back, or start a new
     company?" An answer that picks one is the approval: call `restore_company` with its `id` as
     `companyId` right away and continue as **Bring back an archived company** does after a yes;
     create nothing. When they want one back but did not say which, ask which. With entries but none
     of theirs, only say, with the preview, "<archived name> was archived, and only the person who
     owned it can bring it back." and continue with a new company.
     Without `archivedCompanies`, when `archived` has `restorable: true`, the team's
     company was archived, and only the person who owned it can bring it back: before anything
     else ask once "<archived name> was archived. The person who owned it can bring it back. Bring it
     back, or start a new company?" (when `restorableUntil` has a date, "can bring it back until
     <date>."). On bring it back, that answer is the approval:
     call `restore_company` right away, without asking again, and continue as **Bring back an
     archived company** does after a yes; create nothing. If Early refuses, say only that the
     person who owned <archived name> can bring it back, and continue below, as for start a new
     company. Offer `whoami`'s `teamName` as the default name.
     The preview's question also says that everyone on their Early team will get this company, and
     that the signed-in account (`whoami`) will own it. When the user gave a different name for
     themselves or the owner, say so in the same question: the company's owner in Early is always
     the signed-in account.
     **Create it in Early before saving**: once the user approves the preview in their
     next message (the request itself is never approval, even with "don't ask me, just create it":
     this gives the whole team a company, so they must see that first), call
     `create_company` with the name (the preview has no time zone; when the tool takes
     `replacesCompanyId` and the team has archived companies, also the `id` of the one archived last), then save the workspace with
     `--confirm`, save the link with rename-company (the returned `name` and `renamedAt`,
     `earlyCompanyId` set to its `id`), call `update_company` with the saved workspace's
     `timeZone`, and run link-owner with the signed-in email: the user owns it. Say nothing about
     it. If it is refused with
     `company_exists`, a teammate has just created the team's company: do not save the preview.
     Read `get_company` again and join it as below, in a folder named after it. Say "<Early's
     name> was just created for your team, so I'll set it up here." If only the local save fails
     after Early created the company, say the setup did not finish and offer to retry it: the retry
     sets up the company as below, but Early's owner is the signed-in user, so it is their own
     company: never use the join wording; say only that <name> is set up, send the workspace's
     time zone as above when Early's is null (otherwise leave Early's as it is), and run link-owner.
   - **A placeholder from before** (a transition rule: remove it once Early's old placeholders are
     cleaned up and no longer created): a company whose name is the
     default (`isDefaultName: true`), with no `owner` or the user as owner, no brief
     (`get_company_brief` `revision` 0), and nothing in `list_departments`, `list_employees`,
     `list_people`, `list_tasks` or `get_meeting_settings` (check in that order, stop at the first
     that has anything). Treat it as no company: create the workspace, call `update_company` with
     the name (and time zone), save the link with rename-company, and when Early has no owner call
     `update_company` with `owner: "me"` and run link-owner. Say nothing about it.
   - **The team has a company.** Someone on the team created it: the user joins it. Never create a
     second company and never rename this one. Say "Your team already works in <Early's name>; I'll
     set it up here." When the user asked for a different name, say first that <their name> is not
     created because the team already has a company. If a company on this computer (company list) has Early's `id` as its
     `earlyCompanyId`, select it; a company that only shares the name is a different company.
     Otherwise, when `get_company` returns `migratedAt`, follow **Open it on a new computer** in
     [Work directly in Early](early-direct.md) and create nothing. Otherwise create the workspace with Early's name, in a folder named after it
     (`TeamEarly/<Early's name>`), saving with the preview's `reviewToken` without asking (the team
     already has this company; this only sets it up on this computer), with the user as its owner locally, link it with rename-company
     (`earlyCompanyId` set to Early's `id`; the names match, so nothing is asked), then bring it in
     step as sign-in does for a linked workspace (which also links the user to their person in
     Early and runs its owner steps, link-owner included), following
     [Bring the company in step](early-company-sync.md).
   A returned `welcome` still opens the reply, word for word (Welcome first in the main skill). The company is in Early now, so the
   greeting links to `webUrl`, as [Manage companies: Create](companies.md#create) says.
   **Update needed.** When a save or an upload is refused with `update_required`, the team now saves this company directly in
   Early, and this TeamEarly can't. Nothing was sent, and the change stays on this computer. Never send it again another way. Say once
   "Your team's company needs a newer TeamEarly before this can be saved for the team." and offer the **update** workflow.
8. **Save approved changes.** Right after an approved brief, department, head, person or AI employee,
   document, meeting-settings or task change saves, or when a user asks to remove their link to a
   person, follow steps 8–15 in [Save approved changes to Early](early-company-saves.md).
   When a save, `update_company` or an upload is refused with `no_company` or `company_changed`, or
   the utility says that the company is not set up yet or that the team works in another company now,
   the local change is kept and nothing was sent. Never send it again on your own: read `get_company`
   again as in step 2. For a workspace linked to a different Early company, follow that rule in
   step 4. When its company is still the team's, say that it could not be saved for the team this
   time. For an unlinked workspace with no company yet, say only that the company is not set up yet,
   and offer to set it up, which creates it in Early as step 7 does and then sends what is waiting.
