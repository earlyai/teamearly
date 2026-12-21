# Company in Early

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

1. **Signed out.** If the server's `get_company` tool is not available, use the workspace's values
   and handle renames and time zone changes locally, as in the commands table, after the user
   approves. Do not ask the user to sign in for this. With `signInRequired: true` there is no
   signed-out mode: the user signs in first (see Sign-in required in the TeamEarly skill).
2. **Read the company.** When signed in, call `get_company` once a workspace is selected, before
   you name the company, its time zone, or handle a request about either. With no workspace
   selected, just report Early's values; never select the saved default workspace for this.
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
5. **Rename the company.** When asked, show the current and the exact new name (including
   punctuation) and wait for the user's approval, even in an automatic permission mode. If the
   workspace is linked to a different Early company, rename it locally only, as in step 1.
   Otherwise call `update_company` with the new name, adding the workspace's `timeZone` when Early's
   is null or older. Then save the `name` and `renamedAt` it returns with rename-company; if the
   workspace is not linked yet, also pass `earlyCompanyId` set to Early's `id` from `get_company`.
   Tell the user only that the company is now named <name>. If
   `update_company` fails because the sign-in has expired, rename locally as in step 1; on any other
   error, show its message and change nothing. If only the local save fails, say the rename did not
   finish and offer to retry it.
6. **Change the time zone.** When asked, preview with workspace-timezone and wait for the user's
   approval. Then, unless the workspace is linked to a different Early company, call
   `update_company` with the `timeZone`, save it with workspace-timezone passing the
   `timeZoneSetAt` it returns, and link and bring the name in step as in step 4. Tell the user only
   that reports now use <zone>. If `update_company` fails because the sign-in expired, save locally
   only; on any other error, show it and change nothing.
7. **create-company.** When signed in, call `get_company` first and offer its name as the default.
   Creating the local workspace is unchanged; it is linked at the next sign-in or approved change.
   A returned `welcome` still opens the reply, word for word (Welcome first in the main skill).
8. **Save approved changes.** Right after an approved brief, department, head, person or AI employee,
   document, meeting-settings or task change saves, or when a user asks to remove their link to a
   person, follow steps 8–15 in [Save approved changes to Early](early-company-saves.md).
