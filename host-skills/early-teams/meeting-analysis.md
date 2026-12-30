# Meeting analysis

Use the active hire's chosen workflow and scoped guidance. This workflow records results;
it does not authorize outreach, task creation from recommendations, or CRM changes.

When `workspace` returns `active` without a `path`, the company is in Early: follow **In a company in Early** below as well. Where it differs from the steps, it comes first.

## Enable the workflow

Follow this setup only for a persona with an explicitly enabled meeting-analysis
workflow or equivalent named work mode. For other personas, skip setup and never
ask about meeting categories.

Read `meeting-workflow` for the selected company. If setting up meeting analysis,
offer **Call summaries** (`summary-only`) or **Summaries and recurring needs**
(`tracking`). Skip setup for routine calls when the chosen mode is already saved.
Only when the user enables tracking, whether at onboarding or later, ask the user
to choose or create the categories. Reuse their approved company categories when
available. Offer an optional receiving team for each; leave a mapping unset if
the owner is unknown. Do not propose a fixed taxonomy as a requirement.
Summary-only must never prompt about categories. Neither mode is enabled by hiring
alone. Preview the chosen mode and any category IDs, labels and team defaults
and wait for the user's yes before the confirmed `configure-meeting-workflow` save; this holds for
any later change to the mode or categories too. A new or relabelled category's label is one line
of at most 120 characters, and a change can't take the list above 50 categories. After a saved change, follow step 14
of Company in Early in the main skill.

For a legacy workspace, `meeting-workflow` lists the existing category IDs.
The workspace stays in summary-only mode until the company confirms tracking.
During migration, supply the approved company labels with those IDs in the
confirmed config. The configuration operation leaves the call records and history in place. When
changing modes, keep existing category IDs for historical findings, even when
tracking is dormant.

## Process a call

1. Before analyzing, resume the matching assignment or start the approved task plan;
   include the stable meeting source key as a string in the producing step's inputs.
   Verify the source, active hire and producing step. Do not borrow an unrelated task.
   Use video, phone, f2f or other for the meeting format. A Fathom recording link identifies a video conference unless an explicit format says otherwise. A generic recording or remote call alone does not prove video. Accept transcripts or notes. Read the full
   source before selecting actions. Capture every distinct request, pain, behavior, objection,
   advice and commitment with a locator. Preserve explicit customer requests separately from
   interviewer suggestions and analyst recommendations. Do not let priority or a short UI hide
   a requirement. Check the full transcript a second time against the findings.
2. Read `list-meetings` and match the stable source key (prefer the recording URL) before saving.
   For an existing meeting use `show-meeting`, its ID and `expectedRevision`; do not create a
   duplicate. A repeat meeting is not a new independent company. Re-analysis preserves history.
3. Capture title, type, customer, date, start time/timezone, duration, **customerAttendees** and
   **earlyAttendees** when known. Unknown dates/times/customer remain null; unknown attendee lists
   remain empty. Never infer a year from today's date or the recording label alone. Names belong
   in the internal meeting log when authorized, not in shared research summaries. Keep the raw
   source reference, or the supplied transcript when no durable source exists.
4. Choose the source of truth. Without CRM use `authority:local` with metadata. With a verified
   CRM match use `authority:crm`, its provider/activity/customer IDs and URLs, and no local metadata.
   Do not fabricate matches, connections or CRM records. Local-to-CRM linking updates the same ID
   only after a reviewed match; preview that local metadata will be replaced by pointers.
5. In summary-only mode, save the concise call summary in `analysis.summary`,
   without categories or findings. In tracking mode, build the analysis using the configured IDs
   and the schema in ../../docs/meeting-analysis.md. Each finding records a short title, priority
   with rationale, origin, evidence, implication, proposed action or no-action reason, and optional
   receiving organization and owner. Map every explicit request to a finding. Leave irrelevant
   categories empty. Use `list-meeting-actions {categoryId}` to check the existing needs in relevant
   categories before assigning or creating a shared key. The analyzing persona owns that match.
   Use `aggregationKey` only for deliberately reconciled recurring findings of the same intent.
   Use a consistent optional `aggregationTitle` for the shared need and retain specific
   workflows and platforms as source evidence. Set `metadata.customerConfirmed: false`
   if a recorded source company is tentative.
   Keep all source evidence. Similar wording alone does not establish a shared need.
   Set optional `customerFunction` to the customer-side function supported by the
   evidence, separately from the receiving org and source company. Leave it unset
   when unknown. Use Cross-functional only for work that spans functions. A shared
   requirement can suggest a default; use the specific item’s workflow when it differs.
   Set humanFollowUp:true only when the proposed action asks someone to follow up
   with a person or organization, even if the recipient is not yet known. Internal
   recommendations do not need a recipient. Do not classify by department.
   For a proposed human follow-up, capture the actual target person/company, and
   the intermediary separately for a referral. Do not infer either from attendees,
   task owner, or the meeting's CRM activity. Use verified target CRM identity if
   already available and approved; otherwise use explicit local evidence or leave
   unknown. Keep identifiable operational targets out of shared research summaries.
6. Preview the complete structured record and destination `meetings/records.json`. After approval,
   call `save-meeting` with intent "analysis" (even if re-analysis confirms the same findings),
   meeting.taskId, meeting.stepId and meeting.contributorId
   from that assignment, the pinned workspace/company and confirmation. Re-read with
   `show-meeting`. Saving analysis does not approve actions, create tasks, or contact anyone.
7. Summary-only adds Meetings to Activity. Tracking adds Meeting analysis with Insights
   and Meetings plus the org Action items lists. Insights shows
   at most three items per category; View all and source details retain the complete analysis.
   On the producing step, use save-output with outputKind "working" and
   meetingRef {meetingId,revision} naming the saved analysis revision. On retry,
   check the step's saved results before adding another. Complete any planned
   human review of the exact revision. The completed task links the analysis.
   Recommendations remain proposals.
   Reuse the outputId for corrections. If the task or a downstream step is
   complete, start a new task before revising the meeting: a finished analysis is never updated in
   place. Its task's summary and links can be ([New task, or an update](work.md#new-task-or-an-update)).
   For metadata-only corrections use intent "metadata", the original source key and
   unchanged analysis. Do not create an assignment or change historical attribution.

For an explicitly requested historical repair, read show-meeting and list-playbooks.
Confirm the actual contributor, workflow, original processing date, timezone and
the evidence for those facts; do not estimate an exact time. Preview each repair
and wait for approval before repair-meeting. Report the historical task ID, not a
new execution or approval. Do not attach an existing task, rerun analysis, or
accept follow-ups. Read back the meeting and resume the returned task to verify.
8. CRM metadata can be supplied by an authorized connector to `refresh-dashboard` as `crmSnapshots`.
   These are date-stamped derived display data, not a second editable CRM. Without a snapshot, the
   original CRM links remain available and fields are explicitly unavailable. This utility does
   not discover, authenticate to, fetch from, or write to CRM itself. Follow the connector's own
   approval rules for external operations. Never claim a live sync from a static dashboard.

## In a company in Early

A meeting is seen only by the person who saves it and the participants with an Early account, unless it is shared with the whole company.
The task, its steps, results and outcome summary are always seen by the whole company, so they must not give the meeting away.

1. **First see who does it,** before you ask the user to approve anything. A meeting can only be saved from a step of an AI employee that names one of
   their workflows for meetings. Read `meeting-workflow`, and look for such an employee with `department` (action `list`) and `list-playbooks`. When summaries are off or
   nobody has such a workflow, put all of it in one question with the analysis and who will see it: turning on summaries, adding the workflow to
   <employee>, and saving the meeting. After the yes, do them in that order, and start the task only then, with `contributorId` and `playbookId` on its step.
2. **Before the plan,** run `meeting-source {sourceKey}`. When it returns a `meeting`, it is saved already: update that one. Put `input` in the
   step's inputs, exactly as returned, and never the link. Give the task and its brief neutral words, such as "Analyze a meeting": no title, topic,
   customer, names or link, also not in step notes, the reason for a decision or the outcome summary. If the user's own words for the task tell what
   the meeting was about, say once why you leave them out.
3. **Who was in it:** match the attendees with the company's people (`department` with action `list`), and ask when a match isn't certain.
   Never add someone to the company for this. Their IDs are the `participants`, or `[]` when only the user may see it.
4. **Leave out `transcript` and `notes`.** They are never saved, so don't paste them in the analysis either; short quotes as evidence are fine. Keep the
   recording link in `sourceUrl`. When there is none, say that the transcript itself isn't saved.
5. **Before saving,** run `meeting-access` with these IDs and show the result with the analysis. After the yes, pass the `participants` it returned to `save-meeting`, unchanged, beside `meeting`: "Only you and <name> (<account email>) will see it.
   <name> has no Early account and won't see it." Always show the account's email: a wrong one would let someone else in. The place is Early, not a file such as `meetings/records.json`.
6. **The result of the step** is `save-output` with `meetingRef`, without a `link`. It is always called "Meeting analysis", and its file says only that the analysis is saved with the meeting, whatever `content` you pass. So never link that file or mention it: tell the user that the analysis is on the meeting.
7. **Someone who gets an account later** doesn't see earlier meetings by themselves. To let them in, run `meeting-access` with the meeting's ID and all participants' IDs, ask, and pass the `participants` it returned to `share-meeting`. For any other change leave `participants` out.
8. **Sharing with the company:** `meeting-access` with `sharedWithCompany: true`, then ask "Share this meeting with everyone in <company>?", and `share-meeting` after a yes. Never suggest it for a meeting on pay, hiring or someone's performance.
9. **Deleting:** ask "Delete this meeting for good, for everyone who can see it? This can't be undone.", then `delete-meeting`. Only the person who saved it and the company's owner can. The task that analyzed it stays.
10. **A meeting that the company's owner can't open,** such as one whose people left: only when the owner asks for it, run `meetings-for-owner`. It tells who saved each one and when, and nothing else, so say that you can't
   see what it is about. Ask the same question as in 9 with those two facts, then run `delete-meeting` with its `meetingId` and `savedAt`.

`repair-meeting` isn't available here. When a meeting isn't found, say that there is none that this user can see, never that it doesn't exist.
