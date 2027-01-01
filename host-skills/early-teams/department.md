# Departments

A department is a function inside the company, such as **Marketing**, **Sales**,
**Engineering**, **Product**, or **Support**. A department has exactly one team, which has
the department's name and purpose; renaming the department renames its team. There is no
command to add a second team.
If the user asks to create a department without naming it, give a few of these
examples and invite their own name. Use the confirmed company workspace and ID.

| Action | Utility payload |
| --- | --- |
| List departments or view the company roster | `{"action":"list"}` |
| View a department, its people, and brief | `{"action":"view","functionKey":"engineering"}` |
| Create a department and its team | `{"action":"create","functionKey":"engineering","name":"Engineering","purpose":"Build and operate the product"}` |
| Update a name or purpose | `{"action":"update","functionKey":"engineering","purpose":"Build, operate and release the product"}` |
| Rename the head seat (alone or with a name or purpose change) | `{"action":"update","functionKey":"sales","headTitle":"VP Sales"}` |
| Read the current department brief | `{"action":"onboard","functionKey":"engineering"}` |
| Assign a human department head (with their a/Name assistant), or let a human take over an agent's head seat | `{"action":"assign-head","functionKey":"engineering","humanId":"..."}`; use `"name":"..."` instead of `humanId` for a new human; optional `"responsibilities"` for a new assistant |
| Preview a new human and AI pairing | `{"action":"preview-join", ...}` using the [position and pairing workflow](join-department.md) |
| Join a position | `{"action":"join", ...}` using the [position and pairing workflow](join-department.md) |

Invoke the bundled utility as `department` with the selected action in JSON via
`--data -`. For create or update, run the action without a review token and show the
exact before and after. Save the identical payload with the returned `reviewToken`,
the company ID and `--confirm` after explicit approval. Creation also requires the
actual human `approverId`. When a creation's preview has `outcomesFolder`, show it as one line, "Folder: <place>": the same yes
covers it, so never ask about it separately. When they want another folder, save the department first, then follow
[Outcome storage](#outcome-storage) for the folder they named. If the key already exists,
show the existing department. A display name change preserves the key, teams,
dashboard link, and brief.
When `--backend` returns `storage: "backend"`, also save the department's name and purpose there
after it is created or updated, as in step 9 of [Company in Early](early-company-saves.md), and
its head seat after any change to its title or holder, as in step 10; the approval covers both. The
`sync-state`, `import`, `mark-synced`, `head-sync-state` and `mark-head-synced` actions are only for
that. Run `mark-synced` and `mark-head-synced` with `--confirm`; that approval covers them.

For a first-hire setup, use [One setup approval](department-onboarding.md#one-setup-approval)
instead of a separate department approval. Standalone creation previews the department,
team and open head seat; after saving, offer department onboarding through the same guide.

An update or import also previews the team's name and purpose and head-seat title
when they follow the change. Include these in the approval preview.

The head seat is titled "Head of <department name>" until someone renames it. When the
user asks to rename it (for example to "VP Sales"), pass `headTitle` to `update`; the
preview shows the seat's `headSeat` before and after, and the department keeps its name.
A renamed seat keeps its title when the department is renamed later; only the generated
"Head of <old name>" follows a rename.

Early keeps a department name of one line up to 120 characters, a purpose up to 4,000
characters and a head title up to 120 characters; create and update refuse anything longer.
When "Head of <name>" would be over 120 characters (a name over 112), create and a rename stop
and ask for a shorter head title: ask the user for one, for example "VP <short name>", and
pass it as `headTitle` with the same change. This renames the seat, not the person or AI
employee holding it, whose own title is changed with `persona-profile`.

A matching head persona is part of the onboarding setup. Reuse the existing
persona and position. Pair the human with that persona when they confirm they are
the head, preserving domain work and adding assistant capabilities.

## A human department head and their assistant

Every human has one a/Name assistant, and a person holds one seat. A human head always gets the
head seat with `assign-head`, never with `join`; `join` and `preview-join` refuse a person who
already holds a seat. The `assign-head` preview shows its `assistant`:

- **Person with no assistant** (even one who already heads another department): `assistant.create` is true. Their a/Name assistant is
  created in the head seat with a custom assistant role from the seat's title and the
  responsibilities (default: lead the department for its purpose; pass `responsibilities` to
  change it). Show the name, role, responsibilities and workflows like a join preview. The name
  must not belong to another active AI employee.
- **Person whose assistant is in a member seat of the same department:** `assistant.moves`. The
  assistant moves into the head seat with its ID, role, workflows, lessons and tasks, and the
  member seat is removed.
- **Person whose assistant holds another seat** (for example they already head another
  department): `assistant.staysIn`. Only the person is recorded as head here.
- **Seat an AI employee holds, person with no assistant:** the takeover described in
  [joining a department](join-department.md). The AI employee becomes their a/Name assistant;
  a new person takes the seat's title, and the person's team becomes this department.
- **Seat an AI employee holds, person with an assistant:** `agent.movesTo` is `member`. Their
  assistant takes the head seat (`assistant.moves`) or stays where it is (`assistant.staysIn`) as
  above, and the AI employee moves to a new member seat of the department with its name, role,
  workflows, lessons and tasks, unpaired. When their assistant is in this department and the person
  also holds another seat, `assign-head` refuses: ask the user which seat the person keeps.

`department view` lists `headsWithoutAssistant` when an older version left a head without an
assistant, or shown twice (their a/Name in a separate member seat). A head whose assistant in that
seat was retired is not listed; add one only if the user asks. Offer the fix it names: run
its `next` payload, `assign-head` again for the same person, preview it, and save after approval.
Never edit organization.json by hand.

## Knowledge and storage

Every department starts onboarding from existing company context and its own saved
knowledge. Use shared categories, department-specific additions, and flexible custom
categories (including Other); show these three groups in the review. Prefill relevant categories, show inherited facts and remaining gaps,
then ask for additions or corrections. Preserve source references and approval
status, and flag conflicts before replacing anything. Follow the shared
[context sequence](department-onboarding.md#collect-and-synthesize-context) for both
initial onboarding and refreshes; this is not specific to Marketing.

| Action | Utility payload |
| --- | --- |
| Read a compact context index | `{"action":"index","functionKey":"marketing"}` |
| Inspect storage | `{"action":"storage","functionKey":"marketing"}` |
| Preview a storage change | `{"action":"storage","functionKey":"marketing","root":"/absolute/folder","label":"Marketing drive","actorId":"..."}` |
| Preview a new name for existing separate storage | `{"action":"storage","functionKey":"marketing","label":"Marketing drive","actorId":"..."}` (`label:null` removes it) |
| Preview synthesized context | `{"action":"onboard","functionKey":"marketing","actorId":"...","edits":[{"after":"## Brand & voice\n..."}]}` |

Storage and context changes require the actual department head or CEO actor ID.
`label` is optional: a short name for the folder's location (one line, at most 120 characters).
Ask the user what to call it ("What should Early call this location, for example Marketing
drive?"); never make one up from the folder, its path or a link, and never suggest one. If they
give none, leave `label` out. A name that looks like a path or link is refused. With backend
storage, Early shows that name and each topic's title and status for a department whose knowledge
is kept in its own folder, never the folder or its text; without a name it shows "Separate storage".
Writing department context
(onboard, preview-context, save-context, migrate-context) requires the actual department
head or CEO `actorId`; do not substitute another persona to obtain authority. Company-owner
status alone does not establish a department leadership position.
The dashboard displays the command to run in Claude. Setup and approvals happen
in the session. Category summaries and references are saved in a separate index; full context
is saved in individual category documents. Sessions read indexes first, then selected documents. See the [onboarding workflow](department-onboarding.md)
for Marketing categories, other departments, partial input, storage permissions
and session loading.

## Outcome storage

A department needs no choice here. By default, its approved outcomes go to a folder with its name in the company folder,
and in a company without a company folder they stay in the company workspace. Change it to an existing separate folder
when the user asks, or during onboarding as [Choose outcome storage](department-onboarding.md#choose-outcome-storage) says.
This is independent of knowledge storage. Do not migrate existing outcomes. Use the
`department` command with `action:"outcome-storage"`:

| Request | Utility payload |
| --- | --- |
| View | `{"action":"outcome-storage","functionKey":"marketing"}` |
| Preview a new default | `{"action":"outcome-storage","functionKey":"marketing","root":"/absolute/local/folder","label":"Marketing files","actorId":"<head or CEO>"}` |
| Preview a folder that the team shares (company kept in Early) | The same, with `driveRoot`: where the team's drive starts on this computer. Leave it out first; ask for it when the result is `needs-drive-root` |
| Preview a folder that isn't in a shared drive (company kept in Early) | The same, with `driveRoot:null`. With `each-teammate-picks` in `notes`, say before the question that the folder's place isn't shared, also when the team shared it before, so each teammate has to pick it. When the preview still has `after.path`, it is the folder that the team shares already: say that it stays at "<path>" in <driveName> for everyone |
| Return new outcomes to company storage | Same preview with `root:null` |
| Connect another user's local folder | `{"action":"outcome-storage","functionKey":"marketing","storageId":"<saved ID>","root":"/this/users/folder"}` |

Show the exact preview, then save the same payload with `reviewToken` and `--confirm` after
approval. Only the department head or CEO can change the shared default. Binding an existing
storage ID changes only this user's local configuration and requires the correct storage marker
and filesystem access; it does not grant access or change the department default. Use a shareable
label without a local path. The plugin keeps absolute roots only in the user's local configuration.
Ask the user for the label; never take it from the folder's name. When signed in to Early, Early
shows the label of each location and the record of each output kept there, never its text or
supporting files. A location brought in from Early has no folder here until this user binds one.

Several computers can connect the same shared folder. Each user picks it where it is on their own
computer, and TeamEarly checks its ID file. When it says "Folder does not match this outcome
storage", ask for the folder that was chosen for the department itself, not one above or inside it,
and to check that the drive has finished syncing. A teammate whose TeamEarly is older may be
refused the right folder: they need to update first. When it says the folder "isn't confirmed to be
this company's", the person who connected it first needs to update TeamEarly and refresh the
company; never edit an ID file to get past this. When it belongs to the company as it was before it
moved to Early as a new one, offer to choose a new outcomes folder for the department.

In a company kept in Early, a folder in a shared drive gets a path that is the same for everyone, so teammates connect it without looking for it. Ask for the address when the preview has `askAddress`, and show its `after.path`, `after.address` and `notes`, as
[Choose the folder](shared-outcomes.md#choose-the-folder) says. Choosing a folder that the department already has keeps it the same folder: do that to add the shared path, or after the team moved it.
Teammates connect a department's folder as
[The team's shared outcomes folder](shared-outcomes.md) says; the last row above does the same for one folder.

In a company opened from Early, only the computer where an outcome was approved adds it to
`Outcomes/` in a department's shared folder, or to the department's folder in the company folder, so that two computers never write the same files. When it is missing
there, refresh the dashboard on that computer. If that doesn't add it, or isn't possible, approve
the approved version again on a connected computer, after the user asks for it. An outcome approved
before this rule, and not added by then, always needs that.

New outcomes use the configured default. Each outcome retains its original storage ID for every
revision even if the default changes. Task records, output metadata, dates, hashes and approvals
stay in the company workspace. Never put private outcome text in shared task briefs, notes,
feedback, titles, or approval-use text; use a safe label/reference instead. The shared dashboard
shows metadata and instructions to open via the plugin, never separately stored content, exported
bytes, snippets or absolute local paths. Do not work around this by manually embedding content.

Use `show-output` with `outputId` and optional `revisionId` to open an exact revision, including
a draft. With access it returns the content and a local file URL; without access it returns
metadata and `contentUnavailable`. Ask the user to connect their folder, unless `fileProblems` says
what is wrong with a file in a connected one: then tell them each `message` as it is. Never silently fall back
to the company folder. Review and approval require accessible, hash-verified content. Dashboard
counts, task history and metadata remain available offline. Ordinary task-selected references
under `outputs/.../revisions/vN.md` resolve through the same storage binding.

For supporting HTML, PDF or attachments, pass `files:[{name,base64}]` with `save-output`.
Use revision-prefixed filenames such as `v1-report.pdf` and the same relative link in the
reviewed Markdown. The plugin saves them alongside the revision and verifies their hashes;
never write a second copy in the company folder. For an existing output, read its revisions
before choosing the next version prefix. Both text and files stay with that output's original
storage location after default changes.
