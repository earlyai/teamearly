# Manage companies

**The dashboard** of a company is the `webUrl` that `workspace` (`active.webUrl`) or a result gives for it, when there is one. See
**Seen on the web** in the main skill.

This is local workspace management, not an
administrative permission grant. Use the bundled `company` operation. The registry
and personal launcher live beside the current user's config, not in company files.
Never copy the registry, private company names or local paths into shared dashboards.

| Host command | Utility data | Effect |
| --- | --- | --- |
| `company list` | `{action:"list"}` | Show registered companies, availability and the default. |
| `company create` | `{action:"add",path,name,ownerName,makeDefault?,local?,language?,outcomesFolder?,reviewToken?}` | Create a new, empty company. |
| `company join <path>` | `{action:"join",path,personName?,humanId?,language?}` | Register an existing accessible company; show its dashboard. |
| `company use <name or ID>` | `{action:"use",selector}` | Set the default for **future** sessions. |
| `company open <name or ID>` | `{action:"open",selector}` | Open its dashboard without selecting it for this session. |
| `company open` | `{action:"open"}` | One company: its dashboard. Multiple companies: personal launcher. |

## Create

**When `--backend` returns `startsInEarly: true`,** follow [Create a company in Early](early-create.md) first: it says which parts of this
section apply. Only for a company the user explicitly asked to keep on their computer does the rest apply as it is: pass `local: true` in the preview
and when saving, and skip the paragraph that begins "When signed in".

First preview the create with whatever the user gave, even nothing (`language:"he"` in Hebrew); a result
may include `welcome` (see Welcome first in the main skill). Ask one short question only for what it
lists as `missing`: the company's name and the user's name (they own it). When both are missing, ask for both.
(`outcomesFolder` in `missing` is only for a company in Early: ask it as step 3 of [Create a company in Early](early-create.md) says.)
Suggest `TeamEarly/<company name>` inside the user's Documents folder, passed as an absolute path
(on Windows, use the actual Documents folder, which OneDrive may have moved). If that folder exists,
suggest `<company name> 2` or ask. Use another folder only when the user names one. Don't ask about
a time zone. A first and only company becomes the default by itself; never mention it. When other companies
exist, ask in the preview whether to make it the default, never after saving.

When signed in, follow create-company (step 7) in [Company in Early](early-company.md) before you show
the preview: call `whoami` and `get_company` (with `ifExists: true`) first. With no company yet, the one question
below is "Everyone on your Early team will get <name>, and <signed-in email> will own it. Create <name>?", and
after the user's yes step 7 creates the company in Early just before saving. When the team already has one, the
user joins it instead. Then continue below with that company.

**Always ask before creating a company**, even in an automatic permission mode. A request is not
approval, even when it gives the name, the folder and the owner, says "create" or asks to skip the tour.
"Don't ask me anything", "just create it" and "I approve in advance" don't change this: the user has not
seen the setup, or who will get and own the company. Ask the one question anyway, without arguing.
Run without `--confirm`, show the name, owner and folder in a few words, end the reply with one
question ("Create <name>?") and stop there: in that turn save nothing and don't call `create_company`.
Only a yes in the user's next message is approval. Then save the same details with `--confirm`
and the preview's `reviewToken`; when a detail changed, preview and ask again.

After saving, reply with only the `company-guidance` answer from [Company knowledge first](company-onboard.md#company-knowledge-first):
the company name, its dashboard link and the company knowledge ask. **Its dashboard link:** when the company is in
Early (created there, or the team's), `webUrl` from `--backend`, exactly as returned: add no path, and never link to a file on this
computer. When it is only on this computer, its verified local dashboard, as a `file://` link. Never show the folder, owner, company ID, time zone or
default status, never narrate creating or selecting the company, and never offer hiring or a task. Then follow
[Continue onboarding](#continue-onboarding) on the `new-company` route. Show any dashboard refresh
failure separately from successful creation. Do not retry creation if the folder
was created; inspect or join that company instead.

## Join

The only required input is an accessible absolute path. Validate it with the utility. Without a path,
preview the join anyway: it may return `welcome` (see Welcome first in the main skill); then ask for the path.
Joining does not hire a person, grant permissions or synchronize to Early; adding the person
named by `personName` is its only write to the shared company folder. The user's request to join this exact
path authorizes local registration: inspect the preview, then confirm that same
registration without a redundant question. If a different path already has this
company ID, show both paths and ask which to keep; only after explicit relocation
approval pass `replacePath:true`. A copied folder is not a fresh company: add one
instead. If already registered, simply show/open the company.

Open the returned dashboard URL with the host's file/browser opener, or give the
clickable local file link. If no readable dashboard exists, explain that and offer
a refresh only if the user can write that company folder. Do not claim the browser
opened unless the host actually opened it. Registration does not change the default.
Start your reply with a returned `welcome` (see Welcome first in the main skill), then follow
[Continue onboarding](#continue-onboarding) on the `existing-company` route, keeping any coworker the person asked for.

## Continue onboarding

Use the route and initial next step returned by add or join. If there is no different company
pinned or represented in conversation context, validate the returned company with `workspace-use`,
pin it, and continue [Coach guided onboarding](onboarding.md#guided-onboarding-two-paths-personal-progress)
**in this chat**. A different saved default alone is no
reason to start a fresh chat. When no welcome was returned, keep local registration and dashboard-only requests brief.

If another company's context is already loaded, preserve that context and give one ready-to-paste
prompt in a single copyable block for a fresh conversation. Use the returned `freshSessionPrompt`, which carries the company
ID, route and initial next step. Append “Please start with the TeamEarly welcome.” unless the
full welcome already appeared in this chat; then append “The Coach already showed me the
TeamEarly welcome in the previous chat.” instead. If the
user explicitly skipped the tour or stopped coaching, carry that choice too. Do not ask the user
to reconstruct these details. A handoff guides presentation and cannot authorize any write.

## Switch and fresh sessions

`use` changes only the local default for new sessions. Read its preview and, for an
explicit request to use that exact company, save it. Display the company name and
return the generated fresh-session prompt containing its exact ID. Do not redirect
an active task or discard its company pin. Tell the user to start a fresh Claude or
Codex conversation and paste the prompt. Opening a dashboard alone changes neither
the session nor default.

At the start of a fresh session, resolve an explicitly requested company **by ID**
from the registry before loading any company knowledge or persona. Otherwise use the
legacy `workspace` default lookup. Validate it using `workspace-use`, by its ID alone when it has no path.
For an onboarding handoff, follow [Coach guided onboarding](onboarding.md#guided-onboarding-two-paths-personal-progress)
with the route, next step and welcome state it carries.

Keep that ID, and its path when it has one, pinned on every operation for the session. Do not reread the
default to choose where an existing task writes. If asked to switch the active
conversation, recommend a fresh session because previously read knowledge remains
in its context. Never claim to erase that context.

Duplicate names require an ID, displaying folder labels to distinguish them.
An inaccessible company remains registered as Unavailable. Never fall back to
another company, expose cached document content, or automatically remove it.
If a saved default is unavailable, stop and ask the user to choose explicitly.

## Backend and permissions

Folder access is enforced by the storage provider/OS, not by this command. Different
users may register different local paths for the same shared company ID. This does
not create a new backend tenant or change the signed-in account. Do not automatically
connect, import or upload a newly added/joined company to the currently signed-in
Early team: for those, follow the separate reviewed connection workflow and verify the
target company first. A company created while signed in becomes the team's company in Early only when the team
has none yet; otherwise the user joins the team's company, as create-company says in
[Company in Early](early-company.md). A fresh local test company must never overwrite the existing team's
backend company merely because the host remains signed in.
