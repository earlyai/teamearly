# TeamEarly local workspace data

This is the file-backed data contract for TeamEarly. The workspace is an explicitly selected company folder
outside the plugin. The user's local preference points to it; it does not store company data. The reusable
Talent pool (roles, skills, templates and the assistant workflows) comes from Early: a release brought in from Early at sign-in is kept outside every workspace, under
`~/.early-teams/talent-pool/<release>/` in the same layout (the shared assistant workflows under
`assistant/`) with a `release.json` listing each file's sha256, and is used only while every file still
matches. The cache's `withdrawn.json` lists the releases Early has withdrawn, as last heard at sign-in. Hiring uses the newest release brought in from Early that Early has not
withdrawn; `--talent-pool` names another folder.

For new Talent pool hires, local Markdown references in the role snapshot point to
copies alongside it. They travel with the workspace, not with a particular host's
plugin cache. An upgrade does not rewrite existing employee records.

## Folder Structure

Saves lock the workspace on this computer, never inside it: a workspace is often a
synced folder, and OneDrive warns everyone syncing a shared library each time a file
there is deleted. The locks live in a per-user folder under the system temporary
folder (`EARLY_TEAMS_LOCK_DIR` overrides it), named by the workspace folder they guard.
A lock an older plugin build left inside the workspace still blocks until that build
finishes; an abandoned one from this computer is recovered as before.

An onboarding save temporarily creates a per-brief `.early-onboard-<hash>.lock`
directory there. A busy save fails without overwriting the brief. If a process dies,
verify that no writer is active before manually removing the empty lock directory
named in the error. Review the current brief before retrying.


```text
<company workspace>/
├── company.json                     # Company ID, display name, schema version
├── organization.json                # Functions, teams, positions, hires, reporting lines
├── people/
│   └── <hire-id>/
│       ├── onboarding.md            # Company context and access boundaries for the hire
│       ├── guidance.md              # Approved lessons for this hire only
│       └── playbooks/<mode>.md      # Company-specific working instructions
├── knowledge/
│   ├── index.json                   # Company category summaries and references
│   ├── categories/<id>/<sha>.md      # Immutable company category documents
│   ├── context.metadata.json        # Save journal; `early` = the Early revision the brief last matched
│   ├── teams/<department-key>/
│   │   ├── index.json               # Department category summaries and references
│   │   ├── categories/<id>/<sha>.md  # Immutable department category documents
│   │   └── brief.metadata.json      # Its save journal and Early revision, as for context.md
│   └── guidance.md                  # Optional company-wide guidance; not written by train-employee
├── work/
│   └── <task-id>/
│       ├── brief.md                 # Original request, intended outcome, acceptance criteria
│       ├── task.json                # Step graph, actual work, approvals, task outcome
│       └── early.json               # Optional: the Early revision the task last matched
├── outputs/
│   └── <function-key>/<category-key>/<output-id>/
│       ├── output.json              # Artifact metadata, revision history, approved revision
│       └── revisions/<artifact>     # Local files; metadata can instead point outside
├── Outcomes/                         # Readable copy of each approved outcome (see below)
│   └── <function-key>/<group>/<Name>/
│       ├── outcome.json             # Which version is placed, who approved it and when
│       └── <Name>.md, report.pdf …  # The approved files, version prefixes dropped
└── projects/
    └── <project-id>/
        └── project.json             # Cross-team objective and accountable human owner
```

Use JSON for records commands need to validate, Markdown for instructions and briefs. Create
folders as needed. Output categories are company choices, not mandatory setup: for example,
Marketing / Messaging, Marketing / Collaterals, Sales / Enablement, and Product / Roadmap.
The category path helps people browse; it is not an identity or an access-control boundary.

Company and department context use the same split layout: `index.json` and
`categories/<stable-id>/<content-sha256>.md`. Company files live under `knowledge/`;
department files live under `knowledge/teams/<key>/` or configured external storage.
Indexes contain category titles, one-line summaries, status, revisions, timestamps,
source-document hashes and stable logical category references. They do not embed
full category content. Custom level-two headings are retained; a preamble becomes
an Overview document. Fenced code headings are not categories. Repeated category
titles receive deterministic occurrence IDs; their text stays separate and unchanged.
Full assembly preserves all original bytes, including CRLF.

Category versions are immutable. Writes publish the index atomically only after all
documents exist. Failed publication leaves the old index readable; unreferenced files
may remain for recovery. Unchanged categories retain their revision. Reads validate
hashes and storage boundaries. Index reads never open category documents; selected
reads open only selected categories. Full reads require `full:true`.

Existing `context.md` / `brief.md` paths remain logical full-document references for
legacy tasks and explicit backend sync. `migrate-context` previews and commits an
exact-text conversion using a review token and `--confirm`, preserving the original
brief metadata and removing the legacy file only after the index is published.
It never runs automatically on read. Retrying an indexed migration is unchanged.
An absent index reports `requiresIndex`; it never returns the legacy content.

Marketing uses the categories in the [onboarding workflow](../host-skills/early-teams/department-onboarding.md).
Other departments retain their defaults and custom categories.

Department category grouping extends this split model without a new storage layout.
Every department starts with shared Remit, Priorities, Ways of working, Handoffs,
Tools & integrations and Reference material. Marketing adds its specialist topics.
Other and user-named topics belong to Custom. Other is optional: it is listed with its status, but
a department brief is Complete when every other topic is Ready. Index reads expose `group` as
`shared`, `specific` or `custom` on department topics and document descriptions;
company indexes are unchanged. Classification is derived from titles, so older
indexes and external title/status catalogs need no migration to display groups.
Legacy Goals & priorities and Tools & measurement headings count as shared aliases
without renaming saved documents or creating duplicate default gaps. Existing
alias and canonical documents are both retained if both are already present.

Custom categories are open-ended Markdown documents, not typed domain records.
Their compact index entry describes the content; a selected read returns the
complete selected text blob. No required fields are imposed on its body. Shared
category names do not share department content or grant cross-department access.
The Company department configuration and in-page context reader show Shared,
Department-specific and Custom groups; private storage continues to expose only
its explicitly shareable titles/statuses in the dashboard.

The Company page's local category buttons render the selected saved section beside
the list; View all renders the complete department context. Empty categories show
an onboarding prompt. Status indicators mean Has content, Needs review or Empty,
not approval. Inline status markers with explanatory text retain their review-needed
meaning. External categories show an access notice and storage-index link without
reading private documents. Browser selection uses already embedded local documents;
session index-first loading and category references are unchanged.

Optional `knowledge/teams/<key>/storage.json` has format
`early-teams-department-storage`, companyId, functionKey, root (the default folder or
null), briefRoot (the current context folder or null), an optional label (a short name for the
location, never a path or link), recordMetadata and a catalog
of shareable category titles/statuses. It contains no section summaries. An external
index, category documents and revision journal live under `<briefRoot>/early-teams/<companyId>/<key>/`.
Company-local briefs retain the existing path. Changing root preserves briefRoot for saved context,
so existing links and context reads continue to resolve. Metadata never grants
filesystem access. A separate folder must exist outside the company folder and
product checkout. Replaced paths and symlinked brief files are rejected.

Department onboarding, context writes and storage mutations validate actorId against the
recorded department head or CEO position. Importing a department brief revision from Early and
marking a brief as matching one do not: anyone signed in may approve them at sign-in. This is a local workflow boundary, not identity
authentication. The host must pass the actual active persona or verified human.
Context previews retain exact-content stale checks and bind the storage location.
External context is excluded from backend brief synchronization and from generated
dashboard content. An offline folder leaves company metadata and navigation usable.
With backend storage, Early instead keeps, outside the department's digest, its `knowledgeStorage`:
`{label, categories}` built from storage.json alone (never the folder's documents): the label
(or "Separate storage" when none is set) and one `{key, title, status, group, required}`
per catalog topic (`required` is true for every topic except "Other"; `key` = SHA-256 of `category:<lower-case title>`, as for a topic with no
document in a workspace brief), or `categories: null` with no catalog. No path, summary or text is
sent. A department whose brief is in the workspace sends `null`, which clears what Early kept.
Sign-in sends it with `save_department` when Early's differs (`bookkeeping-gaps` names it, counted
in `topicLists`); a label or list Early would refuse (`knowledgeStorageUnsendable` in department
sync-state) is left out and named once. Early works out `briefStatus` from it with the same rule as
for a brief, and the department view shows the same Complete or Partial ("Separate storage" while
no catalog was recorded). The label and topic titles are normalized (NFKC, invisible characters
removed, trimmed) and refused when they look like a path or link (a scheme or drive prefix such as
`https:` or `C:` directly followed by a non-space, so "Team: Marketing" is a name, a start of `/`, `\`, `~`, `./`, `../`, `$` or `%`, any `://` or `\`, a domain
followed by `/`, or two or more `/` with one between non-spaces); one-line fields also refuse
U+2028, U+2029 and U+0085, as the fields of a brief's topic list do. Titles, statuses and groups are
otherwise free text kept as typed: names, not content, are expected, and the caps and the path or
link rule are the only rules enforced, with the one-line rule.

Once signed in with backend storage, the plugin sends company and department briefs to Early
itself (`upload-briefs`) with a single-use token from Early's `begin_brief_upload`, so their text
never passes through the conversation. Each brief is named with the SHA-256 it had when the user
approved it (from `read-context`, or the one `save-context` returns) and is sent only while its
text still has that digest; a brief edited since is reported as `changed`. Early refuses text whose
digest differs and a brief over 100,000 UTF-8 bytes, which the plugin reports as `unsendable`
without sending it, as it does a department brief kept in separate storage. A brief Early saved, or
already had, with the same digest is recorded as matching that revision. One upload carries at most
500 briefs and 4 MiB of JSON; the rest are returned as `remaining` for another token.

Each brief goes with its category index (`read-context` with `full` and `categories`), outside
its digest: one entry per category document in order (`key` = the document ID, `title`, `summary`,
`status`, `group`, `revision`, and the UTF-8 `bytes` and `sha256` of its text, which together make
up the brief exactly), then one entry with no text (`bytes` 0) per topic that has no document. For a
department, `required` marks exactly the topics the department view's Complete rule reads (the
shared and department-specific topics, such as Marketing's, and any custom ones; never "Other",
which is listed with its status but not required), so Early works
out the same "Complete" (every required entry `Ready`) or "Partial" with no department-specific
code and can return selected categories' text. The company brief has no such rule, so none of its
entries is required and Early shows no status for it. A brief without an index (not yet migrated)
goes without one. An index Early would refuse (see Early's limits) is left out with a message, so
the text is still sent. When Early has a brief's text but no index for it (saved before Early kept
them), or an index that differs from the local one (a plugin release can change topic statuses,
groups or which topics are required without changing the text, as when "Other" stopped being required; compared entry by entry on trimmed values), `bookkeeping-gaps` names it with the field `categories` and counts it in `topicLists` (not in
`count`, which sign-in names as creation times and authors), and sending it once more fills the
index in, or replaces Early's, without a new revision.

## Records And Relationships

- **Organization:** one `organization.json` is enough. A department has exactly one team, which
  carries the department's name and purpose (older workspaces may have more; they keep working, and
  no command adds a team). A position belongs to a team and points
  to its hire if staffed. A hire has a stable ID, name, manager, responsibilities, role ID and
  version, role source (`catalog` for a Talent pool role, or `custom` for a company role saved only in
  the workspace as `custom/<key>`; Early's employee record uses the same values), for a Talent pool role
  the `talentPoolRelease` its snapshot came from (local only; Early keeps the role version; records
  saved before the rename name it `catalogRelease`), its snapshot's linked pages under `catalog/`, skills, links to onboarding and playbooks, and expected inputs and outputs. These
  describe responsibilities, not work already produced. A hire's name is unique among the
  company's active AI employees (trimmed, whitespace collapsed, case ignored); it is checked when a
  name is set, so a workspace that already has duplicates still loads. Early refuses the same
  clash, so employee-sync-state lists each such active employee with a change to send as
  `unsendable` until one is renamed or retired (one already in step with Early is not), and, given Early's `list_employees`, also one whose name an active employee
  Early has, and this workspace lacks, already holds. Record humans by ID and name in the same
  file. The company owner (`ownerId`) may also carry `email`, the Early account it is linked to
  (set only with `link-owner`). Task contributors can reference either a human (e.g. `human_01`) or a hire (e.g. `hire_04`).
- **Department:** a department is identified by its key (`functionKey`, for example `marketing`),
  which never changes. `departments` in `organization.json` holds its `name` and `purpose`; older
  workspaces may know a department only from its teams. When the company is connected to Early, a
  department record may also carry `early: {revision, sha256}`, the Early revision its name and
  purpose last matched, where `sha256` is the SHA-256 of the JSON array `[name, purpose]` (an empty
  purpose is `""`). Teams follow their department, so they need no record of their own in Early.
  A department's head seat (the `function-lead` position) may carry the same kind of `early` link
  for its title and holder, where `sha256` is the SHA-256 of `[title, holder kind, holder name or
  ""]`, the kind being `open`, `person` or `ai_employee` (a seat an AI employee holds for a human
  counts as that person's). Heads are kept in step both ways (see Team brought in from Early);
  other seats stay in the workspace.
- **People and AI employees in Early:** when the company is connected to Early, each human and each
  hire (in `hires` or `retiredHires`) may carry `early: {revision, sha256}`, the Early revision its
  record last matched; records are kept in step by ID (see Team brought in from Early). A person's `sha256` is
  the SHA-256 of `[name, title or "", department key or ""]` (title and team from the person, else
  from the seat they hold). An AI employee's is of `[name, department key, role ID, role version,
  role title, role source, responsibilities, manager ID, paired person ID, retiredAt]`, absent values
  as `""`, text trimmed, `retiredAt` in ISO 8601 UTC with milliseconds, and the name and
  responsibilities from its current profile. When the employee has a display title of its own (a
  profile title that differs from its role title), schedule labels on active workflows or a virtual
  me workflow, two more items follow: the title (or `""`) and `[[workflow ID, label], ...]` sorted by
  workflow ID; with a virtual me workflow, its ID follows them. A paired AI employee sends
  `virtualMePlaybook`, the ID of the workflow that represents its person's own perspective (the
  hire's `virtualMePlaybookId`, chosen when a person is paired with an existing persona), else null;
  like the paired person, it stays when the employee retires. Null leaves the digest as it was before
  Early kept it, so unpaired employees are not sent again. To an Early that keeps them (its
  `list_employees` items, or a `save_employee` result, carry `newHire`), an AI employee also sends
  `newHire` (true exactly when the dashboard shows its New hire or Start badge: `showsNewHire` in
  `bin/persona-config.mjs`) and `workflowCount` (the company business workflows its dashboard card
  counts: `dashboardWorkflowIds`, there); a retired one sends `false` and `null`. Then, when
  `newHire` is true or `workflowCount` is not null, the digest's tail is always all five items:
  the title (or `""`), the schedules, the virtual me workflow ID (or `""`), `newHire` and
  `workflowCount`; otherwise it is the one before. Neither is stored in the workspace; both are
  worked out from its workflows and tasks, so completing a first task or approving a workflow
  changes the digest and the next sign-in or save sends the employee. An explicit list without
  `newHire` means an older Early, which gets neither; with an empty list the organization's
  `earlyKeepsEmployeeStatus: true` (recorded when a save result carried the field, removed when
  one did not) decides. An employee Early kept in the earlier form lists that digest as
  `legacySha256`, so the one-time re-save is not reported as a change. A schedule's `scheduledTaskId` names a job
  on one machine and is never sent. People and AI
  employees also send `createdAt`, `createdBy`, `updatedBy` and `changedAt` from their record
  metadata (an AI employee's include its latest profile edit), outside the digest; `createdAt` is
  null when it was not recorded or is only an estimate (`dateSources.createdAt` is set). Each time
  is sent only when it is a real calendar date and time with a zone (`Z` or `±hh:mm`), as Early
  accepts it; anything else, such as a bare date or a time without a zone, is sent as null. The company
  (`createdAt` only), departments (a department kept only as its team, as in older workspaces,
  sends that team's metadata), department
  heads (the seat's metadata, plus `holderKey`: the `human_…` or `hire_…` ID holding the seat,
  null while open), meeting settings and company and department briefs (from the brief's metadata
  file) send the same fields, also outside their digests; tasks and outputs carry them in their
  records' own `recordMetadata`. A record Early already has with the same digest but without these
  fields is sent once more at the next sign-in, and Early fills them in without a new revision. A person is linked to an Early account only in Early,
  by that account.
- **AI employee documents in Early:** each hire's role text (its current profile role), onboarding
  (`onboarding.md`), workspace playbooks (archived ones too), the Talent pool personal-assistant
  playbooks a paired hire inherits and guidance (`all`, or per playbook) go only from the workspace to
  Early, which keeps only their latest version. A Talent pool playbook goes as an ordinary playbook keyed
  by its Talent pool ID (for example `assistant-writing`), with its Talent pool title, category and
  description, exactly as the hire reads it; one the workspace replaced with its own file or edited
  goes as that version instead. It has no creation time (none is estimated); its creator and
  approver are the hire's. When a new Talent pool release changes an assistant playbook's text, the next sign-in
  sends it as a new revision. The paired person's private assistant settings are never sent. A
  hire may carry `earlyDocuments`, keyed `<kind>:<key>` (`role:`,
  `onboarding:`, `playbook:<id>`, `guidance:all`, `guidance:<id>`), each `{revision, sha256}`, the
  Early revision that document last matched. A document's `sha256` is the SHA-256 of
  `[title or "", category or "", archived, content]`, content exact, with the workflow's one-line
  description (`summary`, trimmed) appended as a fifth item only when it has one, so a document
  without one keeps its digest; only playbooks have a title, category, description or archived
  flag. The description goes as that field only to an Early that keeps it: one whose
  `list_employee_documents` entries carry `summary`; the sync commands take `summaryField` for
  this. To an older Early, or one with no documents yet, it goes inside the text as before, as a
  leading `<!-- early-teams-workflow-summary: "<JSON string>" -->` line, and the digest is of that
  text. Early refuses a description over 300 characters or with a line break (including U+0085,
  U+2028 and U+2029); such a workflow is listed as unsendable. With `summaryField`,
  employee-document-sync-state lists the in-text digest as `legacySha256` for a workflow with a
  description, so sign-in can tell a workflow whose description only moves into its own field; it
  is then sent once as a normal new revision, without the comment, and a workspace on this
  version never moves it again. A workspace still on an older version that never recorded that
  workflow as in step may still send it in the comment form, which clears the field in Early.
  Nothing loops (no newer workspace brings Early's version in), but that workflow converges only
  once that workspace updates. A company Assistant workflow that replaces a Talent pool Assistant default
  (its persona-configuration revision's `replacesDefault`, the Talent pool ID such as
  `assistant-scheduling`) sends that ID as `replacesDefault` (exact; null when none). A workflow
  replaces a default of its own category, so a paired head's Leadership `build-hire-train-team`
  records `replacesDefault: "assistant-team"` once a person approves `workflow-cleanup`; until then
  the lists hide that Talent pool default only while it has no guidance or schedule label. Every playbook
  upload carries it; an older Early drops it. Early's upload result decides the form: a result
  carrying `replacesDefault` means Early keeps it, so the document is marked in step on the digest
  with it, and the organization records `earlyKeepsReplacedDefaults: true`; otherwise on the digest
  without it, so nothing loops; a later result without the field (an Early that no longer keeps it)
  removes that record again. With that record, or `replacesDefaultField` (Early's
  `list_employee_documents` entries carry the field), the sync commands list and digest it:
  `[title, category, archived, content, summary or null, replacesDefault]`; a document without one
  keeps its digest. A value Early would refuse (not an ID Early accepts as a key, or the workflow's
  own ID) is listed as unsendable. A workflow already in Early without it differs, so the next
  sign-in sends it once as a normal new revision, and then nothing. As with descriptions, a
  workspace on an older version that sends that workflow clears it in Early, and a newer one sets it
  again: each workspace is in step after its own upload, but Early's revisions keep alternating
  while both versions sync the same employee, until the older workspace updates. A workflow's type
  (`workflowType`, `company` or `starter`; null when none), onboarding flag (`onboarding`, true or
  false) and onboarding task (`onboardingTaskId`, a task ID Early accepts as `task_` and up to 115
  letters, digits, `_` or `-`; null when none) otherwise go in the leading
  `<!-- early-teams-workflow: {...} -->` comment of the text. An Early that keeps them as their own
  fields shows `workflowType` on its `list_employee_documents` entries and upload results. Only to
  such an Early (its list showed them, `workflowFieldsField`, or an upload result did, recorded as
  `earlyKeepsWorkflowFields: true` in the organization, used only when Early listed no documents;
  a list whose entries lack `workflowType` passes `workflowFieldsField` false, which wins over the
  record, and the next upload clears it) do they go as fields, with the description
  and replaced default too; the comment then carries only what Early does not keep (`provenance`,
  `legacyUntyped`), and there is none without them. Until then the comment goes as before, since an
  Early without the fields would drop them. The digest with any of them is `[title, category,
  archived, content, summary or null, replacesDefault or null, workflowType or null, onboarding,
  onboardingTaskId or null]`; a document with none keeps its digest. A workflow Early has with the
  full comment is listed with that digest as `legacySha256` when its link matches it, and is sent
  once as a normal new revision. A later upload result without `workflowType` (an Early that no
  longer keeps them) removes the record and links Early's revision with Early's own digest, so the
  next sign-in sends the comment form again. Brought in from Early, the fields and any remaining
  comment give the same workflow (`readEarlyWorkflow`). An Early that also keeps where a workflow came
  from shows `source` on its entries and upload results (`sourceField`, recorded as
  `earlyKeepsWorkflowSource: true`, with the same rules). To it, each workflow also goes with `source`
  and `sourceVersion`: its provenance's kind and version (`talent-pool`, for provenance kind `catalog`,
  with the role version, `assistant`
  with the shared assistant workflows' version, `generated`), or `company` with no version for one
  typed company that was not generated. The comment then keeps only a provenance role or workflow ID
  that differs from the AI employee's role (`personal-assistant` for an assistant workflow) and the
  workflow's ID, and a company workflow's whole provenance; bringing it in rebuilds the provenance from
  the fields, the employee's role and the key. Its digest appends one more element, `[source,
  sourceVersion]`; a document without a source keeps its digest. A workflow Early has without it is
  listed with its earlier digest as `legacySha256` and sent once; so is one whose Early digest still
  names a Talent pool workflow's source `catalog`, as Early digested it before the rename. Each document also sends, outside its digest,
  `createdAt` and `createdBy` (from the persona-configuration revision that added it, else the hire
  and its approver), `updatedBy` (its `approvedBy`) and `changedAt` (its latest revision's
  `savedAt`, else its creation time). The plugin uploads content itself (`upload-employee-documents`) with a
  single-use token from Early's `begin_employee_upload`, so content never passes through the
  conversation; the upload goes to the same host as the plugin's Early MCP server.
- **Team brought in from Early:** at sign-in, after the user's yes, the plugin brings in the
  departments, head seats, people, AI employees (active and retired) and documents Early has that
  the workspace lacks, or that only Early changed (`team-from-early` lists them; `import-team`
  writes the records; `download` brings the documents). A record changed here, or on both sides,
  is never replaced. An AI employee's manager here is whoever heads its department, so the list also
  names each manager that changes (`notes.managers`), for the user to approve. A department gets its one team and head seat; an AI employee gets everything a
  hire writes (`hireFiles`: its role snapshot rebuilt at its role ID from a Talent pool that has its
  version: a release brought in from Early, recorded as `talentPoolRelease`; else the
  one in use, and the plan notes the other version; and `onboarding.md`), a plain member seat (a
  head seat when Early's head names it, the CEO seat when it has no department), Early's authors and
  times as its `recordMetadata`, its name, remit and title as a `profile` revision when they differ
  from the hire's, and its schedule labels as `schedule` revisions without a `scheduledTaskId`.
  Every version brought in is one persona-configuration revision with `broughtIn: true`, reason
  "Brought in from Early", Early's `approvedBy` as `approverId` and its `changedAt` as `savedAt`; it
  is never sent back as a change event. Role and onboarding text replace `role.md` and
  `onboarding.md` (a `profile` revision when the employee has one). A Talent pool assistant workflow a
  paired employee inherits is never written: it comes from the Talent pool, and is linked when it is the
  same. After writing, each record's digest is computed again; one that is not Early's is put back
  (its files and organization entry removed or restored) and reported as refused, never linked. An
  AI employee that differs only by its manager (here, whoever heads its department) is kept and
  linked to Early's revision, so the next sign-in sends its manager as a change here. An AI
  employee whose documents are still to come is linked once they are all in, over any number of
  downloads (`earlyPending`, with Early's `manager`, the `documents` it waits for and `here`, the digest of its own
  values as they came in, until then). A change made here meanwhile (a new name, responsibilities, schedule …) makes
  that digest differ: the change is kept (`kept`), only the documents still come in, and it is linked to the revision
  that came in, so the next sign-in sends the change. If its record is otherwise not Early's, the link is dropped and the
  next sign-in asks. In older versions a session that ended between two downloads left no mark: a role
  still a placeholder is therefore never sent, an unlinked role or onboarding still as it started
  gives way to Early's (`starter`), and the record waits until its documents are in (also while Early's record
  counts more business workflows than are here, archived ones included). People may share a name; an AI employee whose name an active one here has is refused.
- **Workflow and guidance change events in Early:** Early also keeps an append-only history of
  each hire's approved workflow (playbook) and guidance changes, as events only, never their text.
  Each event comes from one `persona-config.json` revision whose `target.kind` is `playbook` or
  `guidance` (profile and schedule revisions are not events): `event` (the revision's `id`; a
  revision without one Early accepts as a key is keyed by the SHA-256 of `["early-teams-revision",
  hireId, the revision as saved]`, stable because revisions are append-only),
  `employee`, `kind`, `key` (the workflow ID; `all` or a workflow ID for guidance, as document
  keys; guidance for a workflow named `all` stays local), `action` (`add`, `edit`, `archive` or
  `restore` for a workflow, where `playbook remove` archives it; `add`, `edit` or `remove` for
  guidance, `remove` when a change leaves no text at all; guidance saved as empty text is an `edit`), `changedAt` (its `savedAt`, sent only when it is a
  real time with a zone, else null), `approvedBy` (its `approverId`), `createdBy` (its record
  metadata's `updatedBy`, else its approver), `reason` (trimmed, null when empty) and `sha256`
  (the document digest above of the version after the change, in the same form as the documents,
  with `summaryField` and `replacesDefaultField` when Early keeps those fields; null when there is none). Events Early already
  has keep the digest they were sent with: the comparison is by key, so none is sent again. Moving
  a description into its own field is not an approved change, so it makes no event: the latest
  event's digest can then differ from the document's, which Early treats as opaque. A
  workflow saved with the hire (its `playbooks/<id>.md`, with no revision adding it) is one `add`
  event keyed by the SHA-256 of `["early-teams-initial-playbook", hireId, workflowId]`, dated by
  `initialPlaybookMetadata` (null when unrecorded or estimated) and approved by the hire's
  approver. An unedited Talent pool personal-assistant playbook has no event: it is product content, not
  an approved change. One edited in place has that `add` event, from its Talent pool version, then its
  edits; guidance for it is an event like any other. Revisions are
  append-only, so nothing records which events were sent. At sign-in the
  plugin compares each employee's sendable events with Early's digest of that employee's events
  (their count and the SHA-256 of their keys sorted ascending and joined by `\n`); only for an
  employee that differs does it read Early's event keys, and it sends only the events Early lacks
  (the first sign-in after this release sends the whole past history once), in saves of at most 100. Early keeps an event as
  first sent; a re-send with the same fields changes nothing. An event whose employee, document key,
  approver or author is not a workspace ID, or whose reason is over 2,000 characters, is listed as
  `unsendable` and never sent.
- **Task:** `work/<task-id>/` is named for a generated ID, not the task title. For example,
  `task_01JABC123` can have the title “Launch messaging” and keep the same ID when renamed.
  The task stores the human owner (`ownerId`, the human who asked for the work; defaults to the
  company owner), the human who approved the plan (`planApprovedBy`) and how (`planApproval`: `request` when the
  user's request itself approved a simple task's plan, `review` when a person approved a shown plan),
  optional project ID, proposed plan, and progress. The plan is
  a list of steps with task-local IDs, dependencies, planned contributors, inputs, and expected
  outputs. Get human approval on the plan before work begins. The activity feed says **Approved with
  the request** for `request` and **Plan approved** otherwise; older tasks have no `planApproval`,
  keep it absent (nothing back-fills it) and still say **Plan approved**. `planApproval` is sent to
  Early with the rest of the record. Record actual contributors, inputs
  used, and resulting output revisions separately from the plan.
  When the task completes it records `completedAt`, the time of the action that completed it, and
  `completedBy`, the workspace ID of whoever took it: the contributor whose finished step completed
  it, or the human whose approval did. A measured time has no `dateSources` entry. A completed task
  never reopens, so both are kept on later edits. When its approved outcome is updated in place, `outcomeHistory` (oldest first)
  keeps what was replaced: `tldr`, `summary`, `urls`, `files`, `categoryKey`, the deliverable's `outputId` and `revisionId`, `draftedBy`,
  `approvedBy`, `approvedAt`, `replacedAt` and `replacedBy`. Older tasks have no such field. It is sent to Early with the record, so to stay
  within Early's 262,144 characters the oldest entries lose their summary, links and files first (`shortened: true`), and are removed only when that is not enough. Older completed records are not back-stamped and
  have an unknown completion date here; last-edit, approval and import dates are not substitutes.
  A retrospective meeting repair records neither, since its exact time was not recorded.
  Early shows a task's `completedAt` and `completedBy` from its record; for an older record without
  `completedAt` it keeps its former rule, the first approval's time, and `completedBy` is null.
  Dashboard contributor credit uses actual contributor IDs. Outcome revision credit uses that revision's recorded author, never the step's cumulative contributors. Workflow names require recorded execution and a saved workflow title; unknown values stay blank.
  A task's title is one line of up to 300 characters. Once signed in with backend storage, each
  task is kept in step with Early by its ID, with only its latest version there: Early keeps the
  record as compact JSON (`JSON.stringify` of `task.json`) and `brief.md` exactly, and compares
  them by the SHA-256 of the UTF-8 JSON array `[record, brief]`. `early.json` beside the task holds
  `{revision, sha256}`, the Early revision it last matched; it is kept apart so recording a match
  never changes the task. Early refuses a record over 262,144 characters, a brief over 65,536, or a
  title or status that is not one line (status up to 40 characters). The plugin uploads tasks itself
  with a single-use token from Early's `begin_task_upload`, and brings tasks in itself with a
  single-use token from `begin_download` (or import-task), only when a record is that compact JSON,
  names the same task and matches Early's digest. The record names its outputs by ID; they are kept
  in step separately.
- **Output:** one canonical record per deliverable, under its owning function and category.
  Its `outputKind` is `deliverable` (listed in Outcomes once approved) or `working` (kept on its task).
  A record without it is working when its title names a handoff or intermediate result, or its
  category is tasks, handoffs or workspaces ([output-kind.mjs](../bin/output-kind.mjs)); Early
  applies the same rule to show each output's kind and filter its outputs by kind.
  Each revision records its artifact location and producing task/step. For PoC approval, save
  a local revision file under a new name and never overwrite an approved file. External links
  can be references; to approve their content, save an authorized local snapshot first.
  An employee's output history and a project's output view follow these links; they do not
  maintain copies of the artifacts.
  A revision can instead, or also, carry `link`: an https address (up to 2,048 characters, no user
  name or password) where the output lives. A link-only revision has no `artifact` or `sha256`;
  approving it approves that link at that time. A new output's title is one line of up to 300
  characters. Once signed in with backend storage, each output is kept in step with Early by its
  ID, with only its latest version there: the record as compact JSON (`JSON.stringify` of
  `output.json`) and the latest revision's text (null for a link alone), compared by the SHA-256 of
  the UTF-8 JSON array `[record, text]`. `early.json` beside `output.json` holds the Early revision
  it last matched. Earlier revisions' text and supporting files stay in the workspace that saved
  them, so an output brought in from Early names them without having them; resume-task notes this
  instead of failing. The plugin uploads outputs with a token from `begin_output_upload` and
  downloads tasks and outputs with one from `begin_download`, so records never pass through the
  conversation. An output is brought in only after every task it names is here and lists its
  revisions, and a task only when it still lists the output revisions saved here. Each download item
  carries the local digest sign-in compared, so anything changed since stays. Local text that
  differs from Early's under the same revision ID is kept beside it as `<revision>.local-<digest>.md`.
  A missing revision file is only noted for an output linked to Early; elsewhere it is an error.
- **Approval:** record the decision once in the task, with a task-local approval ID, the ID of
  the human who actually decided (any recorded human, not only the task owner), exact output and revision IDs, timestamp, decision (`approved` or `rejected`), and
  approved use when applicable. The output revision references the approval.
  An approval for one revision never carries over to another or implies permission
  to publish. Task completion and output approval are separate states.
- **Project:** optional grouping for cross-team work. Tasks reference the project; find project
  outputs through those tasks, including when the outputs belong to different functions.

Generate stable IDs once. Display names can change. Step and approval IDs are scoped to a task,
and revision IDs are scoped to an output. Store source and approval references with their parent
IDs so they resolve unambiguously. Record links never depend on an absolute filesystem path.

## Bidirectional Example

A step in `work/task_01JABC123/task.json` records:

```json
{
  "id": "step_03",
  "dependsOn": ["step_02"],
  "actualContributorIds": ["hire_04"],
  "produced": [{"outputId": "out_07", "revisionId": "v3"}]
}
```

The corresponding revision in `outputs/marketing/messaging/out_07/output.json` records:

```json
{
  "id": "out_07",
  "title": "Messaging one-pager",
  "currentApprovedRevisionId": "v3",
  "revisions": [
    {
      "id": "v3",
      "artifact": "revisions/v3.md",
      "producedBy": {"taskId": "task_01JABC123", "stepId": "step_03"},
      "approval": {"taskId": "task_01JABC123", "approvalId": "approval_03"}
    }
  ]
}
```

`approval_03` in the task targets exactly `out_07@v3`:

```json
{
  "id": "approval_03",
  "approverId": "human_01",
  "decision": "approved",
  "outputId": "out_07",
  "revisionId": "v3",
  "approvedUse": "internal company messaging",
  "decidedAt": "2026-11-18T12:00:00Z"
}
```

The examples show excerpts, not complete records. Navigation works both ways:
a task lists what each step produced, and an output revision
leads back to its step, contributor, input revisions, and human approval. A task may record an
accepted deliverable as its outcome; a later business result needs separate evidence.

## PoC Boundaries

Validate that the step graph has no cycles or missing dependencies, and that task/output links
agree. Only show a revision as approved if the local artifact exists and the referenced decision
is `approved`, names a recorded human, and targets that exact output revision. Show the approved
use; do not imply approval for another use. If a local write is interrupted or references disagree,
surface the issue instead of silently treating the revision as approved. Keep storage access behind operations the plugin
can later call through MCP; the hosted backend need not reproduce this folder tree.

The human advances the graph; no autonomous workflow engine is required. First prove one real
task with one hired colleague and a human review handoff: save and approve an output revision,
find it from the task and the company library, and resume from the saved records in a fresh
session. **Phase 2:** recurring task templates, triggers, schedules, and per-run task creation.
No recurrence format or scheduler is required for the PoC. A reviewed `schedule set` stores only a
dashboard label (`{label, scheduledTaskId?}`) for a playbook that a host scheduler runs; TeamEarly
does not run it.



## Company branded assets

A company may maintain an optional `knowledge/branded-assets/README.md` packet index,
with a brandbook and folders for logos, fonts, templates and product-design references.
The company owns these assets and approvals; they are not plugin Talent pool content.
When the index exists, the dashboard shows **Branded assets** inside the initially collapsed **Knowledge base** section
and embeds Markdown documents in that folder tree for its local reader. Binary assets
and standalone HTML previews remain ordinary relative file links. Refresh the dashboard
after changing the packet. Companies without a packet get no empty navigation item.

Every dashboard regeneration checks the marketplace version, including automatic refreshes after workspace saves. The GitHub CLI lookup has a five-second timeout. A failed lookup leaves the dashboard usable and keeps the version it showed before, labeled “last known”.

## Dashboard refresh in synced folders

The dashboard is rebuilt from the records every time; there is no cache. Three rules keep it
working when the workspace is in OneDrive or SharePoint:

1. **A mismatch marks only that record "Needs review".** A task, output revision, persona or the
   meetings file that cannot be read or parsed (retried once), revision text that no longer matches its hash, a
   rendition that cannot be read, an attachment of the latest or approved revision whose hash changed
   (in department storage too, when this machine can reach it; its content is never embedded), or task and output links that
   disagree mark only that record. The page shows a banner listing them, the refresh result has
   `needsReview: [{path, reason}]`, and the rest renders. If the latest revision needs review but
   the approved one is healthy, Outcomes keeps the approved one. Nothing is repaired automatically,
   and approval and review still refuse a changed attachment.
2. **Shared files are written only when they change.** `index.html` (ignoring the refresh time),
   team READMEs and meeting action indexes are rewritten only if their content differs. The version
   footer (refresh time, plugin and marketplace versions, "last known") differs per machine, so it
   alone never rewrites the page. The page carries no other per-user values: no local account and no local storage path (department outcome
   storage shows its label). Two machines can still overwrite each other's page; the banner makes a
   page built with unreadable records obvious.
3. **Only current revisions are embedded.** Per output, only the latest and the approved revision
   are read and embedded with their renditions. Older revisions stay in the version list; their raw
   file opens from the workspace, or the reader shows that they are kept in department storage or not
   in this workspace. Nothing on disk changes.

## Task results and Outcomes

Open a task in Activity to find its saved results. A deliverable appears in Outcomes when
approved, and its approved version stays visible while a replacement is under review.
Working results stay on the task.

The Outcomes page opens on Recent: each department's five latest approvals, whatever their folder
group and whether or not they are pinned. "Show all" lists the department's outcomes by folder group.
Pinned lists the pinned outcomes of every department. Each folder group of a department has its own
color. A card shows its title, folder group and date; resting on it for a second, or focusing it with
the keyboard, shows its version, approver and one-line summary.

An explicit revision link labeled “Open …” can identify a designed HTML rendition in the output folder. Its same-name sibling PDF is optional. The report opens in the existing script-disabled reader; use Open original for interactive features, or download the HTML or PDF from the reader.

## Meeting analysis

Optional `meetings/records.json` contains local meeting logs or CRM pointers plus structured,
source-linked six-category analyses. See [record contract](meeting-analysis.md). The dashboard
adds Insights and Meetings under Activity; tasks and approved outcomes retain their semantics.

`meetings/config.json` holds the meeting workflow: `mode`, `categories` ({`id`, `label`,
`functionKey`?}) and, once kept in step with Early, `early` ({`revision`, `sha256`}), the Early
revision it last matched. Its digest is the SHA-256 of the UTF-8 JSON
`[mode, [[id, label, functionKey or ""], ...]]`, with category order and exact strings. A new or
relabelled category needs a one-line label of at most 120 characters, and a change can't take the
list above 50 categories; older settings are still read and can still change mode, but are not
sent to Early until they meet these limits. Meeting records, analyses and action indexes stay local.

## Early's limits

`bin/early-limits.mjs` holds the limits Early keeps for company records, counted as Early counts
them (string length after trimming; briefs in UTF-8 bytes): a department name of one line up to
120 characters and a purpose up to 4,000; a head title and holder name of one line up to 120; a
person's name and title of one line up to 120; an AI employee's name of one line up to 120, role
ID, version and title up to 200 and responsibilities up to 4,000; a workflow title up to 200, a
category up to 120 and a document up to 65,536 characters; a workflow or guidance change
event's reason up to 2,000 characters; a brief up to 100,000 bytes, and its category index up
to 200 entries, each with a key Early accepts, a title of one line up to 200 characters, a summary
up to 200, a status up to 60 and a group up to 40. A change
that would break one is refused when it is saved here. When "Head of <name>" would be over 120
characters, department create and rename ask for a head title, and an import of Early's name
keeps the current one. Records saved before these checks still load; department sync-state,
head-sync-state, people-sync-state, employee-sync-state, employee-document-sync-state and
employee-document-event-sync-state list
them with `unsendable`, and sign-in names them instead of sending them.

## Human-linked playbook categories

A human-linked persona's effective playbook has `category: "leadership" | "assistant" | null`.
New playbooks require a category. Reviewed `playbook add` and `playbook edit` store it with the
playbook's title, content, source and archived flag in the revision's `after` value in
`organization/people/<hire-id>/persona-config.json` (version 1). It participates in review tokens,
audit history and task configuration fingerprints. Schedule revisions (`target.kind: "schedule"`)
share the same file and audit history but are excluded from task fingerprints. Category-only edits preserve IDs, content,
scoped guidance and task/output references. No workspace schema migration is required.

New human pairs use the role and inherit the Talent pool workflows. Existing generic
Virtual me records remain readable for history and are omitted from workflow lists.
Named perspective workflows remain available. Talent pool metadata defines assistant-team as
leadership and assistant-writing/assistant-email/assistant-scheduling as assistant, including legacy overrides
of those shared IDs unless explicitly categorized by a reviewed workspace revision.

Effective precedence is the saved playbook revision category, initial roster category, then
Talent pool category. Other existing custom playbooks return null, remain usable, and display under
Needs categorization. Reads and dashboard refreshes never migrate persona records. Classify
legacy playbooks with category-only `playbook edit` previews and human approval. Use an updated
plugin on every writer before categorizing; old plugins do not enforce the new category requirement.
Unpaired personas keep their existing list and do not accept category writes.

The Company configuration page uses Company as its first, default tab alongside departments. Company shows workspace-wide people, task and visible-outcome counts, its own knowledge categories, the same category reader and View all, and collapsed company settings. Department counts and Shared/Department-specific/Custom groups remain scoped to that department. This changes presentation only; it does not migrate knowledge records.

## Separate department outcome storage

Company records remain canonical for tasks and output metadata. Optional
`knowledge/teams/<function>/outcome-storage.json` contains a default storage ID and an
append-only list of shareable `{id,label}` locations, plus record metadata. It contains no
absolute roots. `outcomeStorage[companyId][storageId]` in the user's local TeamEarly config
maps a location to an absolute root. Another user binds the same ID to their own accessible
folder; a marker validates that the folder belongs to this company, department and location.
This is not an access-control grant: filesystem/OneDrive permissions govern actual access.
Only the recorded head or CEO changes the shared default. Binding only changes local config.

**Shared paths.** In a company opened from Early, a location can also have `path` and `drive`: where it
is below the team's drive, the same for everyone (`Files/Marketing`, `onedrive`), as Early keeps it. The
company's own shared folders are in `company.json` as `outcomeStorage` (`[{id, path, drive, address, default}]`),
exactly as Early listed them. Nothing here holds a path on someone's computer. When Early stops
returning these fields, what is known here stays; a list it does return replaces it, also an empty one.
`address` is optional: the folder's own web address in Google Drive or SharePoint, so that Early's website can
open it. It is found when the folder is chosen (Google's ID of the folder, or where OneDrive on Windows says the
library is synced from) or pasted, and saved in one form only; see `bin/drive-links.mjs`. It and `driveFolder` below
are sent only while Early says `outcomeAddressSupported`, which is kept in `company.json`. A check asks who may
change the folder about it (`addLink`) until there is an address or they skip it. `outcomeLinksSkipped[companyId]` in the
user's config lists the storage IDs that they skipped, on this computer only. `outcomeLinksAsked`, which an earlier build
wrote before the user had answered, isn't read any more.
The rules for a path are in `bin/shared-path.mjs`, and Early checks the same ones. On
each computer, `driveStarts[companyId]` in the user's config lists where their drives start
(`[{drive, root}]`), and `outcomeStorage[companyId][storageId]` is the connected folder, or `null` when
the user disconnected it. A place whose drive is listed is connected without a question once its ID
file is found there, unless the computer has another drive of that kind (the user's own area doesn't count beside a
drive that is shared).

`sharedPlaces[companyId][storageId]` (`{root, path, drive, driveRoot?, moved?}`) keeps what Early had when that folder was
connected. The team can move its folder by copying it, and the old copy still has the ID file, so a folder is used for
saving only while Early has the same path and drive as then. In any other case, also when nothing was noted, it has to be exactly at the shared path in the only drive of that kind on the computer: one that the user
showed, or, when nothing was noted, one that is found there and isn't the user's own area. Otherwise the user is asked
once (`confirm-folder`), and nothing is saved there until then. `moved` says that the team moved the folder
since and the user hasn't answered; such a note never counts again, whatever Early has later, but the folder
is still followed when that is certain. 0.3.76 and before noted this in `sharedPaths` and `sharedDrives`, also
for old copies, so those are never read. `driveRoot` is there when the folder was at its shared path;
only then is the new place looked for, in the same drive.

**Choosing a folder.** `outcomes-folder` with `set` (the company's) or `department` with `outcome-storage` (a department's)
splits the folder where the drive starts and sends Early only `path` and `drive`. The ID file is written first, then Early
saves the list, then this computer's config connects the folder. A folder that already has the ID file keeps its ID.
One that a department's head says isn't in a shared drive keeps it only when it is the folder that is connected now; a copy gets an ID of its own.

**The company's own folder** has one ID file, `early-teams/<ID>/storage.json` with `{companyId, storageId}`
(Early's company ID). Versions are in `early-teams/<ID>/company-outcomes/<department>/<category>/<output>/revisions/`
and approved outcomes in `<Department>/<group>/<Name>/`, directly in the company folder, where people look for them.
The department's folder has its name as people see it, made safe for macOS and Windows (`early-teams` itself is never one).
A folder with that name that is there already is used, and people's own files in it are never overwritten, renamed or
deleted. A file or link with that name, or another TeamEarly outcome in the same place, puts the outcome in
`<Department> (<key>)/`. Each outcome is found by its own `outcome.json` in any folder directly in the company folder, so
it still opens after the department, or its folder, is renamed: its next versions stay in that folder, and new outcomes
go to the folder with the new name. TeamEarly up to 0.3.77 placed them in `early-teams/<ID>/Outcomes/<department>/`. Those
stay there and still open, and only their next version goes to the department's folder. Where both have a version, the
newest opens. On a computer with 0.3.77 or older, an outcome placed in a department's folder isn't found: the dashboard
says it isn't placed yet, and its text and files still open from its saved version. A folder that is another company's
company folder is refused when it is chosen.

New outcomes go to the
department's shared default, then the company's, then where they went before. Working files never go to the
company's folder.

In the separate folder, `<companyId>` is the company's ID in Early when the company was opened from
Early (its own ID differs on each computer), and otherwise the company's own ID. A folder made by an
older plugin keeps the name it has, the ID of the copy that made it. That copy adds an ID file under
Early's ID, `storage.json` with `folder`, which names it, when its folder is connected or refreshed.
Other computers use a folder with another ID only through that file, and only inside `early-teams/`.
Nothing is moved or renamed. After a move to Early as a new company, the older company's folder never
gets that file: it is refused on every computer, and only the one that moved the company still reads
its older outcomes there. When companies that started from copies of one company folder, and so have the
same own ID, both moved to Early, the first to add its ID file keeps the folder. The other one is told
to choose a new folder, and no longer reads its earlier outcomes in that one. If both files are there,
both are refused. A copy that never moved to Early can't be told apart. A damaged ID file is written
again by the computer whose folder it is.

```text
Company workspace/
  work/<task>/task.json                 # status, steps, revision references, approvals
  outputs/<department>/<category>/<id>/output.json
                                        # title, revision hashes, approvals, storageId
  knowledge/teams/<department>/outcome-storage.json

User-local config.json
  outcomeStorage[companyId][storageId] -> local folder
placements/<companyId>/<outputId>.json   # beside config.json: an approved version this computer still has to place
outcome-folders/<companyId>/<outputId>.json   # beside config.json: a placed outcome whose task may not name its folder, or the folder's Google ID, yet

Separate folder/
  early-teams/<companyId>/<department>/outcomes/<storageId>/storage.json
  early-teams/<companyId>/<department>/outcomes/<storageId>/<category>/<id>/
    revisions/v1.md
    revisions/v1-report.html             # optional supporting file
    revisions/v1-report.pdf
```

**Outcomes folder.** Approving a revision makes it the outcome. Its files are placed in
`Outcomes/<department>/<group>/<Name>/` in the outcome's storage: the company workspace, or
`early-teams/<companyId>/Outcomes/...` in a department storage folder. The company folder has
`<Department>/<group>/<Name>/` instead (see above). `output.json` keeps where:
`location: {group, name}`, synced to Early with the record (no root or path). A new deliverable
takes its group from the request or the category and its name from the request (1 to 3 words
summing it up, proposed by the agent) or else the title's first 3 words ( PascalCase, English letters and digits, a hyphen only before a date or number). An
outcome approved before Outcomes existed gets a name on its first placement (a title with no
English words falls back to its group), with `-2` added when it is taken. File names drop the `vN-` prefix and the
report is named `<Name>.md`; links between the revision's own files are rewritten to the new names.

A finished task with an approved summary names the folder its files are in, for people who look for
them: `outcome.folder` in `task.json`, such as `Marketing/content/LaunchPlan`. It starts with the
department and never has the `Outcomes` level, a full path, a storage ID or a drive. It is NFC, with `/`, and
Early must accept it: any other value is left out, as one bad value makes Early refuse the whole save.
It is there only when the folder's `outcome.json` has every file the outcome names, and not for an outcome
that is only a link, or whose files are in a department storage folder or in the older place. A computer that can't
find the folder keeps the saved one while the result and its file names are the same. Placement runs after
the save, so when the folder is new or another one, the command saves the task once more, without
activity. What fails there never fails the command, and the next command that places outcomes tries again.
In Google Drive the task also has `outcome.driveFolder`, `{id, folder}`: the folder's ID, and the `folder` it was read for.
Google gives a new folder its ID some seconds late. The folder is then saved without it, and the note stays until
a later command that saves something finds the ID. Nothing waits for it, and commands that only read don't send it.
`outcomeHistory` has no folder, and older finished tasks get none until they are saved again.

In a company opened from Early, an outcome in a department storage folder is placed only by the
computer that approved it, or by one that approves the approved version again. Other computers never
write there, and don't place it again when someone removes it.

Placement runs on every dashboard refresh, before rendering, so approval places at once. It is
recorded in the folder's `outcome.json` (`format: early-teams-outcome`): `status` (`updating` or
`current`), `revision`, `main`, `files [{name, source, label?}]`, `pending {revision, files}` while
an update is in progress, `approvedAt`, `approvedBy`, `producedBy`, `taskId`, `link`. A new version
overwrites files in place and removes only files this list owns; a file someone added with a name
the new version needs stops the placement as a conflict. An older version never replaces a newer
one. The dashboard opens an approved outcome only from this folder; when it is behind it says which
version is approved and which is shown. After placement TeamEarly does not check or repair these
files. Hiding an outcome changes only the dashboard.

**In Early.** When the workspace is connected to Early, sign-in sends each department's
locations as `save_department`'s `outcomeStorage` (`[{id, label, default}]`, at most 20, names
only, normalized and checked as knowledge storage names are; outside the department digest).
Early is the source of truth for the order, names and default of every location a workspace did
not change itself. Each location records `early`, the `{label, default}` last agreed with Early,
and the settings record `defaultPending: true` while a default the head chose here is not yet in
Early (a default never agreed at all counts too). A workspace sends only its own changes not yet
in Early: a location it created, a name it changed, or such a default, on top of Early's list.
Otherwise it takes Early's list (`department mark-outcome-locations-synced`, no question): names
and missing locations, so workspaces settle after one sign-in each. Early's default is recorded only
as the department's shared default (`earlyDefaultStorageId`, shown as `default` where locations
are listed); it never changes where this workspace saves new outputs (`defaultStorageId`, listed
as `outcomeStorageSaveDefault`), which only its head changes. Removing a location from Early is deferred: what Early lists stays listed, and a location
Early no longer lists is kept here. An output whose record names a
`storageId` goes to Early as its record only: `content` is `null`, its digest is SHA-256 of JSON
`[record, null]`, and its text and supporting files never leave the separate folder. Its record
keeps only names and SHA-256 hashes of its text and files, never text, file contents or a folder;
a record that carries one is not sent. Downloading such an output into another workspace brings in
its record with no text, and adds its location from Early's `list_departments`
(`{id, label, addedFromEarly: true}`, no folder; each user binds their own) when the department is
there; otherwise it shows as stored elsewhere. A location only added from Early (and no default)
is not sent back. Outputs Early received with their text before this change keep it there unserved;
nothing is deleted.

An output without `storageId` uses the existing company layout exactly as before. A new output
captures the current default once; all later revisions retain that location. Resetting the
default to null affects only new outputs. There is no automatic migration or deletion.

`save-output` supports optional `files:[{name,base64}]`, up to 20 files of at most 14 million
base64 characters each. Names must start with that revision's `vN-` prefix; link from Markdown
using the same relative name, e.g. `[Open report](v1-report.pdf)`. Files and revision text use
the same destination. The output record keeps only names and SHA-256 hashes. Recording a
review and approving check the supporting files against those hashes. Dashboard refreshes check
only the latest and approved revisions' files and mark a change "Needs review" (see Dashboard
refresh in synced folders). For an outcome in a department storage folder, resume-task and show-output
also compare the text and every supporting file, and name each one that is missing or differs in
`fileProblems`; for one in the company folder they do not read supporting files. OneDrive and SharePoint
may rewrite metadata inside a newly synced Office file; approval of that revision is then refused,
so save a new revision from the synced file. Do not manually put supporting files in company storage
for an externally stored outcome. Existing legacy rendition links remain supported locally.

A failed content write does not mark the task step done or publish its output metadata. A
filesystem failure can leave unreferenced content files; no fallback copy is made in company
storage. The existing interrupted-save consistency check still refuses mismatched task/output
records. A missing binding, unavailable folder or unavailable revision returns explicit
unavailability on show-output/resume; approval is blocked until content is accessible and
hash-verified. In a department storage folder, changed bytes are named in `fileProblems` and the
changed text is never returned; in the company folder, and for approval everywhere, they are an error.

Shared dashboards never resolve external content, even on a machine that has access. They
render metadata and a plugin open instruction, with raw-file/export controls disabled. No
private content, supporting bytes or local binding roots are embedded. History, counts and
outcome/task links remain navigable while offline. `show-output {outputId,revisionId?}` reads
through the current user's binding and returns a file URL for accessible external content.
Metadata titles, task briefs/notes and approval descriptions remain shared; use safe references
rather than private content in these fields.

## Produced outcomes and approvals in reports

Company and department outcome totals count each deliverable ID once, including
drafts and hidden items. Revisions do not increase that total. Explicit working
outputs and inferred legacy task/handoff records are excluded. Listing visibility
does not determine whether an explicitly classified deliverable was produced.

The Tasks & outcomes report plots produced deliverables by their creation date
alongside completed tasks. A separate approval chart counts each deliverable at
its first recorded approval. Dates use the workspace time zone. When an output
creation date is unavailable, the earliest recorded revision creation date is
used; approval dates are never substituted for creation dates. Undated items are
reported separately from the dated chart.

Counting uses metadata independently of content visibility. A legacy unlisted
draft can contribute to totals without embedding its Markdown or renditions or
adding a document link to the shared dashboard.

Company department tabs use portable URLs such as
`index.html?department=marketing#company`. Selecting Company removes the
department parameter; reload and browser history restore the selected department.


### Task activity and work reporting

Activity lists every saved task, newest update first. Open tasks with no recorded update for at least 72 hours display **Stale** at dashboard refresh time. The badge does not mutate status or imply abandonment. Recent feedback or approval activity resets inactivity; completed tasks and tasks with no known date are not marked stale.

The work report offers three independently selectable series, each with period bars and cumulative curves: **Tasks created**, **Deliverables created**, and **Revisions saved**. Tasks include every status and use creation dates (legacy plan approval or explicitly repaired processing dates only when creation is unavailable). Deliverables count each output ID once, regardless of approval or listing visibility. Revision events count saved v2 and later by their own creation date; v1 is the initial deliverable. Unknown dates are reported separately and never guessed from completion dates. Approval events remain a separate graph. Hiding a series affects its graph and drill-down, not stored data or totals.

The Playbooks report uses the same combined chart: **Playbooks created** and **Revisions saved (training)** have independently selectable curved cumulative lines and period bars. Period drill-downs show persona, playbook name, and current version for creations or saved version for edits. Only recorded playbook edits count as training revisions; additions and archival operations do not.


### Personal company registry

The local config may contain `companies: [{id, name, workspace, humanId?}]` and
`defaultCompanyId`, alongside the backward-compatible `defaultWorkspace` and all
existing per-company storage settings. `defaultWorkspace` remains authoritative for
legacy commands; the registry validates its current ID when listing. Legacy defaults
are represented without rewriting config on reads and registered on the next company
management save. `humanId` is the person this machine's sessions work for: the owner on
create, or the person given on join by `humanId` (sign-in) or `personName` (added without a seat if no one has that
name). `workspace` shows it as `active.sessionHumanId`, and tasks default to it as owner.
Company IDs identify records; names may collide and paths are local.
Duplicate IDs at new paths require explicit relocation approval. An unavailable
registration retains metadata but exposes no dashboard link. Registry writes use a
local lock and atomic replacement. The personal `companies.html` contains navigation
metadata only, never company documents, and is generated outside company storage.
No company schema migration or test-only gate is introduced.


## Workflow types

Each executable workflow has `workflowType: starter | company`. Initial files use the hire's `workflowTypes[workflowId]`; reviewed revisions carry the same fields. Optional `provenance` records `kind` (catalog for the Talent pool, assistant or generated), `roleId`, `workflowId` and `version`. Copying, running, pairing and title edits preserve the type. Saving a reviewed company adoption explicitly sets `workflowType: company`. Company-authored additions default to company. Talent pool methods, assistant ones included, are starters, not necessarily onboarding.

Only active company methods count on employee cards. Role placeholders remain excluded; the last company method can be archived subject to pending-task safeguards. New hire tracks unfinished onboarding independently of the count. Starter methods remain accessible in a separate drawer group, shown only when it has methods.

Workflow classification does not change the company schema. `workflow-migration` previews a reviewed batch; `save-workflow-migration` atomically replaces only the organization record. Workflow files and history remain unchanged. Refresh continues while classifications are unresolved; untyped legacy methods remain visible and count as company methods until classified. Known starters never count. The `legacyUntyped` marker preserves original add-event digests through later edits and sync.

For Early document sync, typed metadata is encoded in a leading `early-teams-workflow` JSON comment in existing opaque document content (analogous to the existing summary comment). The document digest includes that content. Reading the downloaded workflow restores the type and provenance and removes the transport header from execution text. This does not require new backend columns; verify the existing opaque-content round trip against the deployed service before release. No backend implementation is included here.

### New-hire onboarding metadata

Only the new-hire creation path adds a company workflow with `onboarding:true`. A new AI leader (the CEO or a department head seat, no paired person) gets none: its `build-hire-train-team` is a company workflow titled "Build your team" without `onboarding`, so it is never a new hire. Its dashboard shows Onboard until it completes a task (`showsOnboard`; Early's `newHire` stays false). Its exact method is included in the hiring preview. It uses the existing typed-workflow content header, including provenance, so no extra backend column is needed. Pairing and schema migration never inject it into existing employees.

A reviewed company-method save can record `onboardingTaskId` (its preview may come before the task finishes) after verifying that task is completed and a done step lists the hire in `actualContributorIds`. That field travels in the same document header. The badge is pending only when an onboarding-marked method exists and no saved method/revision records completion. An AI employee (not a paired person) is also no longer new once a company method besides onboarding was saved for it (archiving it later does not undo this), or once it completed a task on another workflow, or on its Talent pool role's own first job, which is ready to run (a task with no workflow counts only once it has an onboarding workflow). Its never-completed onboarding method is then left out of the dashboard and workflow lists but stays readable by ID, and the onboarding save still accepts its learning until it is archived. `workflow-cleanup` proposes archiving each such active method as a normal reviewed `playbook` remove (with a recorded reason and approver), so Early receives the archive event; refreshes and saves return `workflowCleanup: {count, command}` while any is pending. The lists keep hiding it until a person approves. A method with an open step is not proposed, nor any while its learning may still be saved into it (onboarding pending and a completed task the employee performed on no workflow or on onboarding). Each cleanup revision carries `bookkeeping: true`: it syncs to Early as usual, but is not training, so it keeps the workflow's version, latest-change metadata and the Business Workflows report counts. Completion survives archiving; existing employees without the marker are not new hires.

### Task session locators

A task may contain `sessions`, an array of `{host, id, title, folder?, project?}` snapshots supplied by the host or user. `start-task` accepts an initial `session`; `task-session` updates or appends a locator by host and ID. When supplied at creation, `originSession` preserves the original locator snapshot. Later session attachments never invent or overwrite that origin; older tasks label their first available locator as First recorded session. Existing tasks need no migration. Locators are shared with the task and do not include transcripts, live archive state, or access grants. The task reader shows them and Activity search includes them. Task status remains `in-progress` or `completed`; chat archival does not change it.
