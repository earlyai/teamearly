# Company in Early: bring the company in step

Step 4 of [Company in Early](early-company.md), read only during sign-in, a company rename or time-zone change (steps 5–6), or when a save step names one of its procedures. Steps 1–3 and 5–7 are in [Company in Early](early-company.md); steps 8–15 are in [Save approved changes to Early](early-company-saves.md).

Contents: Owner; Company brief; Department briefs; Departments; Department heads; People and AI employees; Employee documents; Talent pool; Bring the team in; Workflow and guidance changes; Meeting settings; Tasks; Outputs; Who you are; Unlinked workspace; Linked workspace; Linked to a different Early company.

Pass `expectedCompanyId` in every save and `begin_*` call here, as **Name the company in every save** in [Company in Early](early-company.md) says.

4. **Bring the company in step** (only during sign-in or an approved change, never on its own).
   During sign-in, first work out every value that would change, going through every item below
   in order (owner, company brief, department briefs, departments, department heads, people and AI
   employees, employee documents, Talent pool (first, before owner, when `--version` gives `talentPoolDir: null`), bring the team in, workflow and guidance changes, meeting settings, tasks, who you are; skip none), then ask the user once, before any write: "To finish connecting, your company will be <name>, with reports in <zone>. Go ahead?"
   Ask who the user is as described under **Who you are** below. Name only what the user will see; never
   say where it is saved. A user who signed in has not yet
   approved a change to their company, and an automatic permission mode refuses a write the user
   did not approve. If they decline, change nothing, keep showing the newest values, and ask again
   at the next sign-in. A rename or time zone change the user already approved (steps 5 and 6)
   needs no second question.
   **Who changed it, and when.** Wherever these steps name "<savedBy name>" and "<date>" for
   Early's version of a person, AI employee, task or output, use who made its latest change and
   when, as the workspace that sent it recorded them: Early's `updatedBy` (a person's or AI
   employee's ID; name them as `list_people` or `list_employees`, or this workspace, names them)
   and `changedAt`. When either is null, use `savedBy` and `savedAt`, the account that uploaded it.
   **Early's lists in the utility.** The utility downloads Early's team lists itself: wherever a
   step below says to run a command with a download `token`, call `begin_download` and pass its
   `token`, never a `list_*` result. A token is used once, so begin a new download for every run.
   If the utility says Early sent only part of the team lists, call `begin_download` as many times
   as it names and run it again with those tokens as `tokens`. If it says this Early does not send
   its team lists, pass the lists that command names instead, exactly as the `list_*` tools
   returned them. The token is a secret: never show or repeat it, and never put it in any other
   command, file or URL.
   **Fill in creation time and authors.** After reading Early's records for every item below, call
   `begin_download` and run bookkeeping-gaps once with its `token` (it downloads Early's
   departments, heads, people, AI employees, documents and department briefs itself) and
   `company` from `get_company`, `meetingSettings` and `companyBrief` exactly as Early returned
   them (leave out what Early has no tool for), passing that data on stdin as in **Send documents**. It reads only. When its `count` is above 0, add to the one sign-in question "…, and
   creation times and authors are filled in on <count> records" (if that is the only change, ask
   "To finish connecting, creation times and authors will be filled in on <count> records. Go
   ahead?"); never ask separately. When its `topicLists` is above 0, add its own clause the same way,
   never counted in those records: "…, and the topic list is brought up to date on <topicLists>
   briefs" (for one, "on the company brief" or "on the <name> brief"); it counts both `briefs`
   with the field `categories` and `departments` with the field `knowledgeStorage`. After the yes, send each record it names once more, with its
   `baseRevision`, exactly as for a local change: `update_company` with only `createdAt`;
   `save_department`, `save_department_head`, `save_person`, `save_employee` or
   `save_meeting_settings` with the values its sync-state lists (for a department, with its
   `knowledgeStorage` and `outcomeStorage` as under Departments); documents in the same
   upload-employee-documents and briefs in the same upload-briefs (with the `sha256` it names). Early
   fills them in without a new revision; mark them synced as usual. A record that is also being
   sent for a change needs nothing more. Tasks and outputs are filled in by Early itself; never
   resend them for this. If a fill-in is refused, leave it for the next sign-in without mentioning
   it.
   - **Owner.** Handled with the person question in **Who you are** below. When Early's owner is
     someone other than the signed-in user, change neither owner and say once "<name> owns this
     company."
   - **Company brief.** Only for a workspace linked, or being linked, to this Early company. Read
     the local brief with read-context (company scope: its `sha256` and `early`, the Early revision
     it last matched) and Early's with `get_company_brief`. Apply the first rule that fits:
     - Same text: the local `sha256` equals Early's `sha256`. Nothing to ask; if `early` is missing
       or has another revision, run mark-context-synced (`earlyRevision` and `earlySha256` from
       Early, `sha256` from read-context).
     - Otherwise the local brief changed if it exists and its `sha256` differs from `early.sha256`
       (or there is no `early`), and Early's changed if its `revision` is above 0 and differs from
       `early.revision` (or there is no `early`).
     - Only the local brief changed (or Early has none): send it (**Send briefs** below) with
       `baseRevision` = Early's `revision`. Add to the question: "…, and the company brief stays as
       you last edited it."
     - Only Early's changed (or there is no local brief): add to the question "…, and the company
       brief will be updated to the version <savedBy name> saved on <date>." After the user agrees,
       preview with import-context (Early's exact `content`, `revision` as `earlyRevision`, and its
       `sha256`), then save with the preview's `reviewToken` and `--confirm`.
     - Both changed: in the same question, ask "The company brief has two newer versions: yours
       from <local date> and <savedBy name>'s from <date>. Which should the company keep?" and
       summarize how they differ, without saying where either is stored. Keep the chosen one as
       above (yours: save with Early's `revision` as `baseRevision`).
     **Send briefs.** A brief's text goes only through the plugin's own upload, never through a tool
     call or this conversation. After the user's yes, call `begin_brief_upload`, then run
     upload-briefs with `--confirm`, its `token` and every brief to send at once
     (`{scope, functionKey?, baseRevision, sha256}`), passing that data on stdin as in **Send
     tasks**. `sha256` is the one read-context showed when you compared, which the user agreed to;
     never read it again for the upload. The token is a secret: never show or repeat it, and never
     put it in any other command, file or URL. While the result has `remaining`, begin another
     upload for those. If an upload sends nothing and returns the same `remaining`, stop: say those could not be sent this time. Each brief's `status`: `saved` and `unchanged` are done (the plugin
     records them itself); for `conflict`, read Early's brief again and ask as for "Both changed";
     `changed` means it was edited after the user agreed: read both again and compare; for
     `invalid` or `unsendable`, show its message by brief and leave it for the next sign-in. If
     Early has no `begin_brief_upload`, use `save_company_brief` (or `save_department_brief` with
     the department key) with the exact local content and that `baseRevision` instead, then run
     mark-context-synced with the returned `revision` and `sha256` as `earlySha256` and the
     local `sha256`; if it reports a newer revision, ask as for "Both changed". If mark-context-synced or import-context refuses because the text does
     not match, read both again and compare; never retype or reformat a brief when passing it on.
     Never copy one brief over the other without the user's yes.
     Early's `briefStatus` and `categories` come from the brief's text; never compare them or ask about them.
   - **Department briefs.** Same workspaces and the same rules as the company brief, once per
     department in the workspace (department list): read-context with department scope and its
     `functionKey`, and Early's with `get_department_brief` and that key as `department`; send it
     with the company brief in the same upload, with its `functionKey`; import-context and
     mark-context-synced take the same `functionKey`.
     Call `list_department_briefs` once to skip departments that have no brief on either side. Put
     every department brief in the same one question, by department name ("…, the Marketing brief
     stays as you last edited it, and the Sales brief will be updated to the version <savedBy name> saved on
     <date>"); ask "which should the company keep" per department when both changed. A department
     brief in Early whose department is not in the workspace is never created; say once "<key> has
     a brief, but this workspace has no <key> department." and change nothing for it. If Early
     has no department brief tools (`list_department_briefs` is not available), skip department
     briefs without mentioning them and finish the rest of sign-in as usual.
   - **Departments.** Same workspaces. Each department's name and purpose are kept in step by its
     key, which never changes. Read the workspace's with department sync-state (each department's
     `name`, `purpose`, `sha256` and `early`, the Early revision it last matched, and `unsendable`
     when Early would refuse it) and Early's with `list_departments` once. For each workspace
     department, apply the first rule that fits:
     - Early would refuse it (`unsendable`): never send it, and send neither its head nor its brief
       when Early does not have it yet. Say once, for all of them, "These can't be shared with Early
       yet: <name>: <unsendable>. Change them here and they will be." and change nothing for them.
     - Same values: the local `sha256` equals Early's. Nothing to ask; if `early` is missing or
       has another revision, run department mark-synced (`earlyRevision` and `earlySha256` from
       Early, `sha256` from sync-state).
     - Otherwise the department changed locally if its `sha256` differs from `early.sha256` (or
       there is no `early`), and in Early if Early has it and its `revision` differs from
       `early.revision` (or there is no `early`).
     - Only the local one changed (or Early does not have it): `save_department` with the local
       `name`, the local `purpose` (an empty string when it has none) and `baseRevision` =
       Early's `revision` (0 when Early does not have it), then mark-synced with the returned
       `revision` and `sha256`. Name these in the question too, all together: "…, and your
       departments Marketing and Sales are added" for ones Early does not have yet, and "…,
       Marketing keeps the name and purpose you gave it" for a changed one. This is separate from
       their briefs, which are still named as in Department briefs.
     - Only Early's changed: add "…, Marketing will be renamed Growth" (or "…, Marketing's purpose
       will be updated") naming who saved it and when. It comes in with **Bring the team in** below.
     - Both changed: in the same question, show both versions and ask which the company should
       keep; keep the chosen one as above (yours: save with Early's `revision` as `baseRevision`).
     **Topic statuses of a brief kept elsewhere.** Sync-state also lists `knowledgeStorage`: null
     for a department whose brief is in the workspace, or `{label, categories}` for one whose brief
     is kept outside it (Early shows that name and each topic's title and status, never its text).
     Only when `save_department` takes `knowledgeStorage`: whenever you call it for a department,
     pass `knowledgeStorage` exactly as sync-state lists it. When sync-state lists
     `knowledgeStorageUnsendable` instead, call it without `knowledgeStorage` and say once "Early
     can't show how complete the <name> brief is yet: <knowledgeStorageUnsendable>." When the name
     and purpose are the same, bookkeeping-gaps names the department with the field
     `knowledgeStorage` when Early's differs, counted in `topicLists` ("…, and the topic list is
     brought up to date on the Marketing brief"); send it once with `save_department` as for any
     fill-in. Never compare or ask about Early's `knowledgeStorage.briefStatus`.
     **Where a department keeps its outputs.** Sync-state also lists `outcomeStorage` (the names
     of the places the department keeps its outputs, never a folder) when it has any. Early is the
     source of truth for them, except changes made in this workspace that Early does not have yet.
     Only when `save_department` takes `outcomeStorage`: bookkeeping-gaps'
     `outcomeLocations` names each department with such changes, with the
     `outcomeStorage` to send. Pass that `outcomeStorage` exactly as given in every
     `save_department` call for that department (a change, a new department, or a fill-in); when
     the name and purpose are the same, `departments` also names it with the field
     `outcomeStorage`, so send it once as a fill-in. Leave `outcomeStorage` out for a department
     `outcomeLocations` does not name. After `save_department` accepts it, run department
     mark-outcome-locations-synced with `--confirm` (`functionKey` and the `outcomeStorage` the
     result returned). For each department in `outcomeLocationsToRecord`, run the same with
     the `outcomeStorage` `list_departments` returned for it, after the yes (or at once when
     nothing else needs a question); it only brings this workspace up to date, so never ask
     about it or mention it. Add to the one question, for departments Early already has:
     "…, and the names of the places Marketing keeps its outputs are brought up to date" (never
     counted in the records or topic lists). When sync-state lists `outcomeStorageUnsendable`
     instead, send nothing for it and say once "Early can't show where <name> keeps its outputs
     yet: <outcomeStorageUnsendable>." If `save_department` refuses only because of
     `outcomeStorage`, send it once more without it; no retry loop.
     Put every department in the same one question as the rest of sign-in. A department Early has
     that the workspace does not comes in with **Bring the team in** below. If `save_department`
     reports a newer revision, read Early's again and ask as for "Both changed". If it refuses for any other reason
     (the key differs only by case, another department has the name, or the name or purpose is too
     long for Early), show its message and leave that department as it is; the rest of sign-in
     continues. It comes up again at the next sign-in until the department is changed. If Early has no department tools (`list_departments` is not available), skip
     departments without mentioning them and finish the rest of sign-in as usual.
   - **Department heads.** Same workspaces, only for departments Early has (including ones sent in
     this sign-in). Each head seat's title and holder go from the workspace to Early; a holder is
     set only in the workspace, where the people and employees are. Read the workspace's with
     department head-sync-state (each department's `title`, `holder` {`kind`: open, person or
     ai_employee, `name`}, `sha256`, `early` and `unsendable`) and Early's with
     `list_department_heads` once. For each department, apply the first rule that fits:
     - Early would refuse it (`unsendable`): never send it; name it with the others Early would
       refuse ("Head of Marketing: its title is not one line of 1 to 120 characters"). A long title
       is changed with department update and `headTitle`.
     - Same values: the local `sha256` equals Early's. Nothing to ask; if `early` is missing or
       has another revision, run department mark-head-synced (`earlyRevision` and `earlySha256`
       from Early, `sha256` from head-sync-state).
     - The local head changed (its `sha256` differs from `early.sha256`, or there is no `early`):
       `save_department_head` with the local `title`, `holder`, `holderKey` and `baseRevision` = Early's
       `revision` (0 when Early has none), then mark-head-synced with the returned `revision` and
       `sha256`. Name it in the question: "…, <person name> heads Marketing" (or "…, Head of Marketing is
       open", or for an AI employee "…, a/<name> heads Marketing"). If Early's head also changed
       since `early` (its `revision` differs), add whose it replaces: "…, replacing a/<name>, saved
       by Sam on <date>".
     - Only Early's changed: add "…, <holder> heads <department>, as <savedBy name> recorded on
       <date>". It comes in with **Bring the team in** below.
     If `save_department_head` reports a newer revision, read Early's again and apply the rules
     once more; for any other refusal show its message and leave that head as it is. If Early has
     no head tools (`list_department_heads` is not available), skip heads without mentioning them.
   - **People and AI employees.** Same workspaces. Each person and each AI employee (active or
     retired) goes from the workspace to Early by its ID, which never changes. Read Early's with
     `list_people` and `list_employees` once, and the workspace's with people-sync-state and
     employee-sync-state (each record's fields, `sha256`, `early` and `unsendable`); run
     employee-sync-state with a download `token`, so it downloads Early's AI employee list itself
     and marks an AI employee whose name another active one already has, here or in Early.
     That list also tells it whether Early keeps each AI employee's `newHire` and `workflowCount`
     (an item carries `newHire`): only then does it list them, and its `sha256` includes them.
     Save AI employees in the order it lists them (retirements and renames before new ones, so a
     freed name can be taken in the same sign-in). Whenever you run mark-employee-synced, pass
     `statusField` true when Early's item or save result has a `newHire` field, false when it has
     none. For each record:
     - Early would refuse it (`unsendable`): never send it; name it with the others Early would
       refuse, by name, and change nothing for it. For a name clash, that says to rename one.
     - Same values: the local `sha256` equals Early's. Nothing to ask; if `early` is missing or has
       another revision, run mark-person-synced or mark-employee-synced (`earlyRevision` and
       `earlySha256` from Early, `sha256` from sync-state).
     - Only its New hire state and workflow count are added: the AI employee has a `legacySha256`,
       Early's `sha256` equals it, and `early.sha256` equals it too. Early kept it before it kept
       those fields. Save it as below, with `baseRevision` = Early's `revision`. Never call it
       changed or updated, and never say it replaces anyone's; count them together in the question:
       "…, and Early gets the New hire state and workflow count of <n> AI employees" (for one, "of a/<name>").
     - The local record changed (its `sha256` differs from `early.sha256`, or there is no `early`):
       `save_person` or `save_employee` with the record's fields exactly as sync-state lists them
       (without `sha256`, `legacySha256`, `early` and `unsendable`; `newHire` and `workflowCount` only when it lists them)
       and `baseRevision` = Early's `revision` (0 when Early does not
       have it), then mark it synced with the returned `revision` and `sha256`. A change in an AI
       employee's New hire state or workflow count (its first task taught it, or a workflow was
       approved or removed) is a change like any other: "…, a/<name>'s record is updated". Name these in the
       question all together and briefly: "…, and your 2 people and 25 AI employees
       are added" (or "…, a/<name>'s record is updated"). If Early's record also changed since
       `early` (its `revision` differs from `early.revision`), say whose it replaces: "…, a/<name>'s
       record is updated, replacing the one <savedBy name> saved on <date>".
     - Only Early's changed, or Early has it and the workspace does not: it comes in with **Bring
       the team in** below.
     If a save reports a newer revision, read Early's again and apply the rules once more; for any
     other refusal show its message and leave that record for the next sign-in. If Early has no
     people tools (`list_people` is not available), skip people, employees and **Who you are**
     without mentioning them.
   - **Employee documents.** Same workspaces, after people and AI employees. Each AI employee's
     role text, onboarding, workflows (archived ones too, and the bundled assistant workflows a
     paired employee inherits) and guidance go from the workspace to
     Early by employee, `kind` and `key`; only their latest version is kept there. Read Early's
     with `list_employee_documents` once, then the workspace's with employee-document-sync-state
     (each document's `sha256`, `early` and `unsendable`, without content), with `summaryField`
     true when an entry Early listed has a `summary` field (null or not): that Early keeps a
     workflow's description as its own field. **When Early listed none** (a new company), pass all
     four of these fields true: Early keeps them, so nothing has to move later. Otherwise (entries
     without it, an older Early) pass `summaryField` false, and the description stays in the text, as before. Likewise pass
     `replacesDefaultField` true when an entry Early listed has a `replacesDefault` field, and
     `workflowFieldsField` true when one has a `workflowType` field (that Early keeps a workflow's
     type and onboarding as their own fields), false when Early listed entries and none has it (an
     older Early: they stay in the text). Pass
     `sourceField` the same way for a `source` field (Early keeps where a workflow came from). Pass the same `summaryField`,
     `workflowFieldsField` and `sourceField` to upload-employee-documents, and all four to
     employee-document-event-sync-state. For each workspace document:
     - Early would refuse it (`unsendable`): never send it; name it with the others Early would
       refuse, by employee and document name, and change nothing for it.
     - Same version: the local `sha256` equals Early's. Nothing to ask; if `early` is missing or has
       another revision, run mark-employee-document-synced (`earlyRevision` and `earlySha256` from
       Early, `sha256` from sync-state).
     - Only its description, type, onboarding or source moves: the document has a `legacySha256`, Early's
       `sha256` equals it, and `early` is missing or its `sha256` equals it too. Earlier versions
       kept a workflow's description, type and onboarding inside its text; now they are their own
       fields. Send it as in **Send documents** below, with `baseRevision` = Early's `revision`.
       Never call these changed or updated; count them together in the question: "…, and workflow
       details move into their own fields on <n> workflows" (for one, "on a/<name>'s Launch workflow").
     - It has `starter: true` (still the text it started with) and Early has another version: never
       send it or name it as a change; Early's comes in with **Bring the team in** below.
     - The local one changed (its `sha256` differs from `early.sha256`, or there is no `early`):
       send it as in **Send documents** below, with `baseRevision` = Early's `revision` (0 when
       Early does not have it). Name these in the question all together and briefly, by employee:
       "…, and the workflows and guidance of a/<name> and 24 other AI employees are added" (or "…,
       a/<name>'s Launch workflow is updated"). A workflow that replaces an Assistant default, sent
       before Early kept that, is sent once this way too. If Early's also changed since `early` (its `revision`
       differs from `early.revision`), say whose it replaces: "…, replacing the version <savedBy
       name> saved on <date>".
     - Only Early's changed, or Early has it and the workspace does not: it comes in with **Bring
       the team in** below.
     If Early has no document tools (`list_employee_documents` is not available), skip documents
     without mentioning them.

     **Send documents.** Their content goes only through the plugin's own upload, never through a
     tool call or this conversation: never call `get_employee_document` to send or compare, and
     never pass content anywhere. After the user's yes, call `begin_employee_upload`, then run
     upload-employee-documents with `--confirm`, its `token`, `summaryField`, `workflowFieldsField` and `sourceField` (as above) and the documents
     (`{employee, kind, key, baseRevision}`), passing that data on stdin, never as a command-line argument:
     `printf '%s' '<the JSON>' | node <utility> upload-employee-documents --data - --confirm …`,
     following [the rule for Early's single-use tokens](SKILL.md). While the result has `remaining`, begin
     another upload for those. If an upload sends nothing and returns the same `remaining`, stop: say those could not be sent this time. Each document's `status`: `saved` and `unchanged` are done (the
     plugin records them itself); for `conflict`, read Early's list again and apply the rules once
     more; for `invalid` or `too-long`, show its message by employee and document name and leave it
     for the next sign-in. If the upload itself is refused (for example the token expired), begin
     a new one once; if it fails again, say the documents could not be saved this time and will be
     at the next sign-in.
   - **Talent pool.** At every sign-in, before **Bring the team in**; when `--version` gives `talentPoolDir: null` (no Talent pool here yet), first, before **Owner**, so the assistant workflows and roles are here for the rest. Call `begin_download`, then run
     talent-pool-status with its `token`, with the workspace flags when one is selected, passing that data on
     stdin as in **Send documents**. It downloads Early's Talent pool release list and AI employee list itself; never call
     `list_talent_pool_releases` or `get_talent_pool_release` for it, nor copy what they return. It
     changes no company data; it records the releases Early has withdrawn or restored, so a
     withdrawal made elsewhere reaches this computer here, at its next sign-in. For each entry of
     its `fetch`: call `begin_download`, then run talent-pool-fetch with `--confirm`, the `token` and
     the entry's `release`, the same way. It downloads the release's manifest first, so its first
     result has `remaining`. While its result has `remaining`, begin another download and run it
     again with the new token and the same `release`; if it brings nothing and returns the same
     `remaining`, stop. This only updates TeamEarly's Talent pool, never company data, so it needs no
     question; never mention it, a Talent pool release or where it is kept. If it is refused, go on without it.
     - **Newer plugin needed.** When its result has `needsNewerPlugin`, Early has newer roles that
       need a newer TeamEarly; this one keeps using the roles it can run. After sign-in has been
       reported, say once in this conversation: "Newer roles are available in a newer TeamEarly
       version." and offer the **update** workflow. Never name the release or the version.
   - **Bring the team in.** Same workspaces, after employee documents, so a second workspace or a
     new install gets the company's team. Run team-from-early once with a download `token`; it downloads
     Early's departments, heads, people, AI employees and documents itself. It reads only and lists, per kind, each record Early
     has that the workspace lacks (`change: "new"`) and each only Early changed (`"update"`, with
     `before`); a record changed here, or on both sides, is never listed and stays under the rules
     above.
     **Two AI employees with one name.** An employee with `nameTakenBy` has the name of another AI
     employee here, and names must be unique in the company, so both can't be promised. Before the
     one sign-in question, ask only this, in one message for all of them: "Your team already has an
     AI employee named <name>, and names must be unique. What should yours, <nameTakenBy.name>, be
     called? You can also keep the name for now, and I'll leave both as they are." With a new name,
     rename the one here with **persona-profile** (the answer approves the rename), then read both
     sides again (ask again if that name is taken too) and ask the one question, with the new name in it. If they keep the name, or
     `nameTakenBy.inEarly` is true (the team already has both, so renaming is the team's choice), leave
     both out of the question: never say either is added, and say once, "<name> can't come in until
     one of the two is renamed." Never choose a name yourself.
     Add the rest to the one question, all together and briefly: "…, and the Sales department,
     <person name> and 3 AI employees from your team are added: a/<name>, a/<name>, a/<name>" (name them; only the
     count above five; a retired one as "…, and the records of 2 retired AI employees"), "…, a/<name>'s
     record is updated to the version <savedBy name> saved on <date>", "…, and a/<name>'s Launch
     workflow is updated to the version <savedBy name> saved on <date>". For each of `notes.managers`
     (whose manager changes, since here it is whoever heads their department), always add to the
     same question, before "Go ahead?": "…, and a/<manager>, who heads <department name>, becomes the
     manager of a/<name> and a/<name>" (the CEO when `department` is null; with `manager` null, "…, and
     a/<name> has no AI employee as manager"). Name them; only the count above five. The yes covers
     the managers in this workspace; sending them to Early is asked at the next sign-in. Say once, for the other `notes`:
     each name in `schedules`, "<name>'s schedules are listed; set them up here to run them."; each
     of `roleVersions` (listed only when no Talent pool here, including what **Talent pool** brought in, has
     Early's version of a new AI employee's role), "<name>'s role comes from the version of <roleId> this TeamEarly has." (when
     `installed` is null, "…this TeamEarly doesn't have <roleId>; its role text comes from Early.").
     An entry with `pending: true` is an AI employee brought in earlier whose documents never all came
     in: say "…, and bringing in a/<name> is finished", never "updated". With `kept: true` it was changed
     here meanwhile (`name` is its name here): say "…, and bringing in a/<name> is finished, keeping the
     changes made here". Those changes are offered to Early at the next sign-in. Until then the sync-state
     commands leave it and its documents out, so nothing of it is ever sent to Early.
     After the yes, preview with import-team (with a new download `token`), then save with its
     `reviewToken`, `--confirm` and another new `token`. A record it returns `refused` stays as it is here; show its message by name. Then
     bring its `documents` in with the download, exactly as import-team returned them (never from
     team-from-early's list), together with tasks and outputs (**Bring tasks and
     outputs in**). Nothing comes in without the yes, and nothing changed here is replaced.
   - **Workflow and guidance changes.** Same workspaces, after employee documents. Early keeps a
     history of each AI employee's approved workflow and guidance changes: who approved and made
     each, when, why, and the digest of the document after it, never the text. Each change is sent
     once, by its event key, and never changes afterwards, so nothing is recorded here: Early says
     what it already has. Run employee-document-event-sync-state with a download `token`
     (it downloads Early's event digests itself) and `summaryField`, `replacesDefaultField` and
     `workflowFieldsField` as for employee documents. It reads only. When its `fetch` names
     employees, run it once more with a new `token` and `keysFor` set to that `fetch` exactly as
     listed; it downloads those employees' event keys itself. It lists
     the events Early lacks, with `count` and `batches`; an employee in `matched` needs nothing.
     When `fetch` is empty, the first run already has `count` 0 and nothing to send. The first sign-in after this release sends the workspace's whole past
     history once; later sign-ins send only what is new. When `count` is above 0, add to the one
     sign-in question "…, and <count> workflow and guidance changes are sent" (if that is the only
     change, ask "To finish connecting, <count> workflow and guidance changes will be sent. Go
     ahead?"); never ask separately. After the yes, call `save_employee_document_events` once per
     batch, passing the batch as `events` exactly as listed. Each event's `result`: `saved` and
     `unchanged` are done; for `refused`, leave it without mentioning it (it is offered again at
     the next sign-in). The events in `unsendable` are never sent: when there are any, name them
     once, together, "Early can't keep <n> workflow and guidance changes yet." If a save itself
     fails, say the changes could not be sent this time and will be at the next sign-in. If Early
     has no event tools (`list_employee_document_event_digests` is not available), skip them
     without mentioning them.
   - **Meeting settings.** Same workspaces, after departments. The meeting workflow's mode and
     categories are kept in step both ways, as a whole, like a department. Read the workspace's with
     meeting-workflow (`mode`, `categories`, `configured`, `sha256`, `early`, the Early revision they
     last matched, and `unsendable` when Early would refuse them) and Early's with
     `get_meeting_settings`. Apply the first rule that fits:
     - Neither has any: the workspace is not `configured` and Early's `revision` is 0. Nothing to
       ask or mention.
     - Same settings: the local `sha256` equals Early's. Nothing to ask; if `early` is missing or
       has another revision, run mark-meeting-settings-synced (`earlyRevision` and `earlySha256`
       from Early, `sha256` from meeting-workflow).
     - Otherwise the local settings changed if they are `configured` and their `sha256` differs from
       `early.sha256` (or there is no `early`), and Early's changed if its `revision` is above 0 and
       differs from `early.revision` (or there is no `early`).
     - Only the local ones changed (or Early has none): `save_meeting_settings` with the local
       `mode`, `categories` exactly as meeting-workflow lists them (`functionKey` null when there is
       none) and `baseRevision` = Early's `revision`, then mark-meeting-settings-synced with the
       returned `revision` as `earlyRevision`, its `sha256` as `earlySha256`, and the local `sha256`. Add to the question: "…, and meeting tracking covers
       Hiring needs and Risks" (or "…, meetings are only summarized"). When `unsendable` is set,
       never send them: say once "Your meeting settings can't be shared yet: <unsendable>. Change
       them here to share them." and change nothing for them.
     - Only Early's changed (or the workspace has none): add "…, and meeting settings will be
       updated to the ones <savedBy name> saved on <date>", naming the mode and categories. After
       the user agrees, preview with import-meeting-settings (Early's exact `mode`, `categories`,
       `revision` as `earlyRevision` and its `sha256`), then save with the preview's `reviewToken`
       and `--confirm`. If the import is refused (it would drop a category saved meetings use, or
       names a department this workspace lacks), show its message instead, change nothing for
       them, and say they stay as they are here.
     - Both changed: in the same question, show both versions and ask which the company should
       keep; keep the chosen one as above (yours: save with Early's `revision` as `baseRevision`).
     If `save_meeting_settings` reports a newer revision, read Early's again and ask as for "Both
     changed"; for any other refusal show its message and leave them for the next sign-in. If Early
     has no meeting settings tools (`get_meeting_settings` is not available), skip them without
     mentioning them.
   - **Tasks.** Same workspaces, after meeting settings. Each task's record and brief are kept in
     step both ways by its task ID; only the latest version is kept in Early, and its outputs follow
     in **Outputs**. Read the workspace's with task-sync-state (each task's `title`, `status`, `sha256`,
     `early`, the Early revision it last matched, `legacySha256` when it last matched Early in the
     earlier form, and `unsendable` when Early would refuse it; never its content) and Early's with
     `list_tasks` once. For each workspace task, the local one changed if its `sha256` differs from
     `early.sha256` and it has no `legacySha256` (or there is no `early`), and Early's
     changed if Early has it and its `revision` differs from `early.revision` (or there is no
     `early`). Apply the first rule that fits:
     - Same task: the local `sha256` equals Early's. Nothing to ask; if `early` is missing or has
       another revision, run mark-task-synced (`earlyRevision` and `earlySha256` from Early,
       `sha256` from task-sync-state).
     - Early would refuse it (`unsendable`): never send it. Say once, for all of them, "These tasks
       can't be shared yet: <title>: <unsendable>." and change nothing for them.
     - Only its session details leave: it has a `legacySha256` and Early's `revision` equals
       `early.revision`. Send it as in **Send tasks** below, with `baseRevision` = Early's
       `revision`, without naming it in the question: Early's copy loses this device's chat IDs and
       folders, and nothing else changes.
     - Only the local one changed (or Early does not have it): send it as in **Send tasks** below,
       with `baseRevision` = Early's `revision` (0 when Early does not have it). Name them in the
       question briefly: "…, and 12 tasks are added" (or "…, and the task Launch messaging is
       updated").
     - Only Early's changed: add "…, and the task <title> is updated to the version <savedBy name>
       saved on <date>". After the user agrees, bring it in as in **Bring tasks and outputs in** below.
     - Both changed: in the same question, show both versions (title, status and Early's
       `savedBy` and date) and ask which the company should keep; send the local one with Early's
       `revision` as `baseRevision`, or bring Early's in.
     Tasks Early has that the workspace does not are brought in too: add "…, and <n> tasks from
     your team are added: <titles>" (only the count when there are more than five), and after the
     user agrees bring each one in. If Early has no task tools (`list_tasks` is not available),
     skip tasks without mentioning them.

     **Send tasks.** Records and briefs go only through the plugin's own upload, never through a
     tool call or this conversation: never call `get_task` to send or compare. After the user's
     yes, call `begin_task_upload`, then run upload-tasks with `--confirm`, its `token` and the
     tasks (`{taskId, baseRevision}`), passing that data on stdin exactly as in **Send documents**
     (`printf '%s' '<the JSON>' | node <utility> upload-tasks --data - --confirm …`). The token is a
     secret: never show or repeat it, and never put it in any other command, file or URL. While
     the result has `remaining`, begin another upload for those. If an upload sends nothing and returns the same `remaining`, stop: say those could not be sent this time. Each task's `status`: `saved` and
     `unchanged` are done (the plugin records them itself); for `conflict`, read `list_tasks` again
     and apply the rules once more; for `invalid` or `unsendable`, show its message by task title
     and leave it for the next sign-in. If the upload itself is refused (for example the token
     expired), begin a new one once; if it fails again, say the tasks could not be saved this time
     and will be at the next sign-in.

     **Bring tasks and outputs in.** Their records come only through the plugin's own download,
     never through a tool call or this conversation: never call `get_task` or `get_output` to bring
     them in. After the user's yes, call `begin_download`, then run download with `--confirm`, its
     `token` and the items (`{tasks:[{taskId, localSha256}], outputs:[{outputId, localSha256}],
     documents:[{employee, kind, key, localSha256}], departments}`, the tasks and outputs from the
     **Tasks** and **Outputs** items and the documents import-team returned, together, so outputs
     come in after the tasks they name), passing that data on stdin exactly as in **Send documents**.
     It downloads Early's department list itself, for where outputs kept elsewhere are.
     `localSha256` is the `sha256` task-sync-state or output-sync-state showed for it when the user
     agreed, or null when the workspace did not have it; anything changed here since then stays as
     it is. The token is a secret, as above. While the result has `remaining`, begin another
     download and pass `remaining` as given. Each one's `status`: `saved` and `unchanged` are done
     (the plugin records them itself); `missing` means Early no longer has it; for `refused`, show
     its message by title and leave it as it is here. When a saved output has `keptLocal`, say
     once that this workspace's own text for that revision was kept beside Early's. When it has
     `storedAt`, say once "The output <title> is kept at <storedAt>; its text isn't here." (for
     `storedElsewhere`, "The output <title> is kept elsewhere; its text isn't here."); never
     ask for a folder during sign-in. A document `refused` stays as it is here; an AI employee in
     `employees` is asked about at the next sign-in; say nothing about either beyond its message. If the
     download itself is refused, begin a new one once; if it fails again, say they could not be
     brought in this time and will be at the next sign-in.
   - **Outputs.** Same workspaces, after tasks. Each output's record (with a revision's link, when
     it has one) is kept in step both ways by its output ID; only the latest version is kept in
     Early. Early keeps no output text: every output goes as its record only, and its text and
     supporting files stay in the workspace or the department's separate place for outputs that
     saved them. What a task achieved reaches Early as the task's outcome summary, with the task.
     An output Early saved before then may still come back with its latest text. Read the workspace's with output-sync-state
     (each output's `title`, `sha256`, `early` and `unsendable`; never its content) and Early's with
     `list_outputs` once. Apply the **Tasks** rules to each output, by title, with these
     differences: send them with `begin_output_upload` and upload-outputs (`{outputId,
     baseRevision}`), exactly as in **Send tasks**, and bring them in with the tasks in **Bring
     tasks and outputs in**. Name them briefly in the same question: "…, and 4 outputs are added"
     (or "…, and the output Launch copy is updated"). Outputs Early has that the workspace does
     not are brought in too, with their tasks. If Early has no output tools (`list_outputs` is not
     available), skip outputs without mentioning them.
   - **Who you are.** Only for a workspace linked, or being linked, to this Early company, after
     people are brought in step. Compare emails and names ignoring case. If a person in
     `list_people` has an `account` whose email is the signed-in email from `whoami`, that is who
     the user is: nothing to ask, and when that person is the workspace owner and the owner steps
     below would change something, apply them as part of the main question's yes ("…, and you (<whoami email>) are <name>, the
     company's owner"). Otherwise:
     - **Already confirmed.** When the workspace owner's email is the signed-in email, or Early's
       owner is the signed-in user under the workspace owner's name, add to the main question:
       "…, and you (<whoami email>) are <owner's name>." (If that is the only change, ask "To finish
       connecting, you'll be recorded as <name>. Go ahead?")
     - **This machine's person.** When the workspace's `sessionHumanId` is a workspace person not
       linked to an account, ask separately as below, but only: "Are you <their name>? Your account
       (<whoami email>) will be recorded as theirs." A clear yes means that person; a no means ask
       the question below instead.
     - **Otherwise ask separately.** Never fold it into the main question: one "Go ahead" must not
       record the signed-in account as someone. In the same message, after the main question, ask on
       its own line: "Which of these people are you: <names of workspace people not linked to an
       account in Early>? Your account (<whoami email>) will be recorded as theirs." When two of them
       share a name, add each one's title, else department: "<name> (Writer), <name> (Sales)". Only a reply
       that clearly names one of them as the user (for example "I'm <name>") counts. A general "Go
       ahead" approves only the other values: bring them in step, then ask this question once more
       on its own. "None of them" or a no links no one; do not ask again in this sign-in.
     After that yes, call `link_person` with that person's ID. If it is refused, show its message
     and link no one. Owner steps: when the person is the workspace owner and Early's owner is not someone else:
     when Early has no owner, call `update_company` with `owner: "me"`; then run link-owner with the
     signed-in email unless the workspace owner already has it. Afterwards name the owner as step 3
     says. If `update_company` refuses the owner, say only "<name> owns this company" once
     `get_company` shows who.
     Once the user is known as a workspace person (linked now or before), run `company join` for this
     workspace's path with that person's ID as `humanId` and `--confirm`, so they are this
     session's human.
   - **Unlinked workspace.** With no company yet, **create it in Early** as step 7 of
     [Company in Early](early-company.md) does, with the workspace's name and time zone, as part of
     the main question. When Early has a placeholder from before (as step 7 defines it): call
     `update_company` with the workspace's name (and its time zone when Early's is null or older),
     then save the link with rename-company (the returned `name` and `renamedAt`, `earlyCompanyId`
     set to Early's `id`).
     Otherwise, check for an **unfinished creation**: the user created the company from this workspace, but the link was
     not saved. Only when all three hold: `whoami` returns `isCompanyOwner: true`, Early's name is
     exactly the workspace's, and the company has nothing in it (the checks step 7 lists for a
     placeholder, in that order). Then finish it: save the link with rename-company as above, and
     call `update_company` with the workspace's time zone only when Early's is null.
     A matching name alone never makes it the same company, however it came to match: two companies
     can share a name. In every other case the team already works
     in <Early's name>: never overwrite it and never send anything from this workspace. Leave it
     unlinked and offer once, on its own line, to set up <Early's name> on this computer, as step
     7's join does.
     **Always refuse to replace it.** When the user wants this workspace's company in its place,
     insisting, a second yes or owning the company changes nothing: never ask them to confirm it.
     Send no name, time zone, brief, department, person, AI employee, document, task or output, and
     do not link the workspace. Say "Your team already works in <Early's name>, so I can't replace
     it with <workspace name>." When both have the same name, say this instead: "Your team already
     has its own <Early's name>, separate from the one on this computer, so I can't replace it."
     Then, when `whoami` returns `isCompanyOwner: true`, add "You can archive
     <Early's name> first, then connect <workspace name>.", and only when they choose that,
     follow **Archive the team's company** in [Company in Early](early-company.md). For anyone
     else, add "Only the person who owns <Early's name> can archive it."
   - **Linked workspace.** For each value that differs, write the winner from step 3 to the other
     side: `update_company` when the workspace's is newer; rename-company or workspace-timezone
     (preview, then save with its review token, `--confirm` and Early's time) when Early's is newer.
   - **Linked to a different Early company** (the workspace's `earlyCompanyId` is not the `id` of the
     team's company, also when the team has none). Never sync it, never send its values to Early and
     never create a company from it.
     **Deleted**: `linkedCompany` has `status: "deleted"`. Say once "<workspace name> was deleted for
     your team. The copy on this computer is still here, but it's no longer connected to Early." This
     goes for its owner too. Keep the link and every file, and later changes stay on this computer.
     Never offer to upload it, bring it back or connect it, and when the user asks for that, however
     often, say that a deleted company can't be connected again. When the team has a company now,
     offer once to set up <current name> on this computer, as step 7's join does. When it has none,
     say only that they can start a new company, and create one only when they ask, in a new
     workspace, as step 7 does.
     **Archived**: `linkedCompany` has `status: "archived"`, or this workspace's company is `archived` or any entry of `archivedCompanies` in
     `get_company`'s answer (its `id` is the workspace's `earlyCompanyId`; only when Early gives no
     `id`, its `name` is the workspace's). Leave this workspace as it is. When the workspace owner's recorded email is the
     signed-in one, or `whoami` returns `isCompanyOwner: true`, the user is the owner, who archived
     the company or brought another back: say nothing about it, except when its entry has the `reason` `admin`: then someone else archived it,
     so say once "<archived name> was archived. You can bring it back." (`isCompanyOwner` is
     false for everyone while the team has no company, so it alone never means a teammate.) For
     anyone else, say once "<archived name> was archived." When the team has a company now, add
     "Your team now works in <current name>." and offer to set it up on this computer, as step 7's
     join in [Company in Early](early-company.md) does.
     **Moved to another team**: otherwise, when this workspace's company is neither the team's
     company nor an archived one of the team and the workspace owner's recorded email is the signed-in one,
     the user joined another team (accepting an invite moves them, and the company they had stays
     behind). Say once "You've moved to <whoami teamName>. <workspace name> stays on this computer
     and is no longer connected to Early." **Company outside this team**: in any other case (a
     teammate who moved, an owner with no recorded email, or another Early account), say once
     "<workspace name> is connected to a company outside <whoami teamName>, so it stays on this
     computer and isn't connected to Early." Never call it a different account. In both cases
     never send anything from this workspace and never offer to connect it. Then offer once to set
     up <whoami teamName>'s company on this computer, as step 7 of [Company in Early](early-company.md)
     does: join it, or create it when the team has none, in a new workspace. Only when the user
     asks to connect this workspace to the current account: show that and, after approval, remove
     the link with rename-company (`earlyCompanyId: null`, the same name); then link it as above.
   If an approved write is blocked (for example by a permission check) or fails, keep showing the
   newest values and tell the user only that the company could not be updated this time and will
   be at the next sign-in. Never say what was being saved or where, and do not suggest permission
   rules.
