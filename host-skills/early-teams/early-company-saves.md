# Company in Early: save approved changes

Steps 8–15 of [Company in Early](early-company.md), read right after that kind of save. Step 4 is in [Bring the company in step](early-company-sync.md); steps 1–3 and 5–7 are in [Company in Early](early-company.md).

Pass `expectedCompanyId` in every read, save and `begin_*` call here, as **Name the company in every call** in [Company in Early](early-company.md) says.

After `start-team`, do step 9 (and 10) for each department it created and steps 11 and 13 for each hire.

8. **Save an approved brief.** After save-context saves the company brief (company-onboard or any
   approved company brief edit), if the workspace is linked to this Early company: call
   `get_company_brief`; if its `revision` equals the brief's `early.revision` (0 when there is no
   `early`), send it as in **Send briefs** (step 4) with that `baseRevision` and the `sha256`
   save-context returned. Otherwise someone else changed it meanwhile: ask as for "Both changed"
   in step 4. The approval of the edit covers this save; do not ask again. Tell the user only that
   the brief was saved. A department brief (department onboard or any approved department brief
   edit) is saved the same way with `get_department_brief` for its department key and its
   `functionKey` in the upload.
9. **Save an approved department change.** After department create or update saves, if the
   workspace is linked to this Early company: read the department with sync-state and Early's with
   `list_departments`. Save it with `save_department` (the saved `name` and `purpose`), then run
   mark-synced with the returned `revision` and `sha256`, when either holds:
   - Early does not have the department and it has no `early`: `baseRevision` 0.
   - Early's `revision` equals the department's `early.revision`: that `baseRevision`.
   Otherwise someone else changed it meanwhile: ask as for "Both changed" in step 4. The approval of the
   change covers this save; do not ask again, and tell the user only what changed in the company.
   Only the department's name and purpose go to Early here; its head follows in step 10.
   When bookkeeping-gaps (run with a download `token`, as in step 4) lists the department
   in `outcomeLocations`, pass that `outcomeStorage` in this call too. After a new default place
   for the department's outputs is saved (department outcome-storage with `actorId`, not a
   user's own folder), do the same: when `outcomeLocations` names it and Early's `sha256` equals
   sync-state's, call `save_department` with sync-state's `name` and `purpose`, Early's
   `revision` as `baseRevision` and that `outcomeStorage`; say nothing about it. Each time Early
   accepts an `outcomeStorage`, run department mark-outcome-locations-synced with `--confirm` and
   the `outcomeStorage` it returned.
   In steps 9 to 13, a record sync-state lists as `unsendable` is never sent: the change is kept
   here, and you say once "Early can't keep <name> yet: <unsendable>." The plugin refuses new
   changes Early would refuse, so this comes from records saved before it checked.
10. **Save an approved head change.** After department create, update (including a renamed head seat), import or assign-head saves,
   or a hire, join, retirement or rename changes who holds a department's head seat or the name
   it is held under, if the workspace is linked to this Early company and Early has that
   department: read the head with head-sync-state and Early's with `list_department_heads`. When
   the local `sha256` differs from `early.sha256` (or there is no `early`), save it with
   `save_department_head` (`baseRevision`: Early's `revision`, 0 when it has none) and run
   mark-head-synced with the returned `revision` and `sha256`. The approval of the change covers
   this save; do not ask again. If Early's head had changed since `early` (its `revision` differs
   from `early.revision`) and named another holder, say so once when reporting the change:
   "…, replacing <Early's holder>, saved by <savedBy name> on <date>." If the save is refused,
   leave it for the next sign-in and say nothing about where it is kept.
11. **Save an approved person or employee change.** After create-company, department join, an assign-head that creates or moves an assistant, hire,
   retire-employee, persona-profile edit (name, title or responsibilities), schedule set or clear, playbook remove
   (a removed workflow's schedule label leaves Early), a department rename or head-seat
   title change (a person without a title of their own takes their seat's), an approved workflow add, edit or
   remove or a completed task that changes an AI employee's New hire state or workflow count (its
   `newHire` or `workflowCount` in employee-sync-state), or any other approved change to
   a person or AI employee saves, if the workspace is linked to this Early company: read it with
   people-sync-state or employee-sync-state and Early's with `list_people` or `list_employees`
   (pass employee-sync-state `employees` set to that result, as at sign-in).
   **Held back.** When employee-sync-state lists the AI employee in `heldBack`, the change is saved on
   this computer only: send nothing of its record. Never say that a teammate changed it too, or that
   the next sign-in will send it. Say once why: for `waitsFor: "task"`, "This stays on this computer for
   now, because a task a/<name> completed isn't here yet."; for `"documents"`, "This stays on this
   computer for now, because a/<name> hasn't fully come in from Early yet. Signing in finishes that."
   Otherwise, when the local `sha256` differs from `early.sha256` (or there is no `early`) and Early's
   `revision` equals `early.revision` (0 when it has none), save it with `save_person` or
   `save_employee` (with `newHire` and `workflowCount` only when employee-sync-state lists them) and mark it synced: a person
   as in step 4, one AI employee with mark-employee-synced (the save result's `revision` as `earlyRevision` and `sha256` as
   `earlySha256`, the local `sha256`, and `statusField` true when the result has a `newHire` field, else false), several with
   **Mark the team synced** in step 4. If Early's changed meanwhile, leave it for the
   next sign-in. If Early refuses it (such as a name another active AI employee in Early already
   has), keep the change here and show Early's message once. The approval of the change covers this save; do not ask again and say nothing about
   where it is kept.
12. **Not this person.** When a signed-in user asks to remove their account's link to a person (for
   example "I'm not <name>, remove that" or "I'm leaving"), call `unlink_person` with that person's
   ID; their request is the approval. If they only mention it without asking for the change,
   confirm first: "Your account (<email>) will no longer be recorded as <name>. Go ahead?" When the
   person is the workspace owner and their email is the signed-in one, also run link-owner with
   `null`. Only the account itself can unlink; for someone else's link, say that person has to do it.
13. **Save an approved document change.** After a hire, join (or an assign-head that creates an assistant), workflow change, or role edit saves, if the workspace is linked to this Early company: read
   Early's documents with `list_employee_documents` (`employee`; when Early lists none for that
   employee, once more without it, only to tell `summaryField`, `replacesDefaultField`, `workflowFieldsField` and `sourceField`, all four true when it lists none at all), then that employee's with
   employee-document-sync-state (`employee`, `summaryField`, `replacesDefaultField`, `workflowFieldsField` and `sourceField`, as in **Employee documents** in step
   4). Send each one whose local `sha256` differs from
   `early.sha256` (or there is no `early`) and whose Early `revision` equals `early.revision` (0
   when Early has none or there is no `early`), as in **Send documents** in step 4. If Early's
   changed meanwhile, leave it for the next sign-in. After a hire, join, assistant-creating assign-head or workflow change, also send its change
   events: run employee-document-event-sync-state with that `employee`, the same `summaryField`,
   `replacesDefaultField`, `workflowFieldsField` and `sourceField`, a download `token` and `keysFor` (`["<employee>"]`),
   as in step 4's **Early's lists in the utility** (it downloads that employee's keys itself), and save each batch with
   `save_employee_document_events`, as in **Workflow and guidance changes** in step 4. The
   approval of the change covers this; do not ask again and say nothing about where it is kept.
14. **Save approved meeting settings.** A change to the meeting workflow (mode or categories) is
   first shown to the user, with the exact mode and categories it will have, and waits for their
   yes, even in an automatic permission mode; never call `save_meeting_settings` before that yes
   and before configure-meeting-workflow saved the change with `--confirm`. After it saves a change (not
   `unchanged`), if the workspace is linked to this Early company: read the settings with
   meeting-workflow and Early's with `get_meeting_settings`. If Early's `revision` equals
   `early.revision` (0 when there is no `early`), save them with `save_meeting_settings` (that
   `baseRevision`) and run mark-meeting-settings-synced with the returned `revision` as
   `earlyRevision`, its `sha256` as `earlySha256`, and the local `sha256` from meeting-workflow.
   Otherwise someone else changed them meanwhile: ask as for "Both changed" in step 4. The approval
   of the change covers this save; do not ask again and say nothing about where they are kept.
15. **Save a changed task.** After start-task, complete-step, save-output, approve-output,
   task-feedback or repair-meeting saves, if the workspace is linked to this Early company: read
   that task with task-sync-state (`taskId`). Unless it is `unsendable`, send it as in **Send
   tasks** in step 4 with `baseRevision` = `early.revision` (0 when there is no `early`). After
   save-output or approve-output, also read that output with output-sync-state (`outputId`) and,
   unless it is `unsendable`, send it the same way with `begin_output_upload` and upload-outputs.
   When the task is completed, also save the record of each AI employee who worked on it whose
   New hire state or workflow count changed, as in step 11.
   For a `conflict` (someone else changed it meanwhile) or a refusal, leave it for the next
   sign-in and carry on with the work. The approval of the change covers this; do not ask again
   and say nothing about where it is kept.
