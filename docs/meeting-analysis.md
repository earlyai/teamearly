# Meeting records and analysis

The optional company configuration lives in `meetings/config.json`. A fresh
workspace starts disabled without a taxonomy. Summary-only accepts a
source-linked `analysis: {summary}` and adds a Meetings list to Activity.
Tracking adds company-owned categories, Insights and per-org Action items.

- `meeting-workflow` reads the effective mode and configured category IDs, labels
  and optional receiving team defaults.
- `configure-meeting-workflow {mode,categories?:[{id,label,functionKey?}]}`
  saves confirmed configuration using `disabled`, `summary-only` or `tracking`.
  With no config, legacy meetings remain readable in summary-only mode.
  `meeting-workflow` reports the category IDs used in current and historical
  analyses. A confirmed migration must supply these IDs with company-approved
  labels. Saving or retrying it leaves the meeting records unchanged.
- Tracking generates one `meetings/action-index/<categoryId>.json` file per
  configured category, including an empty `rows` array when there are no actions.
  It holds one row per explicit shared need plus individual ungrouped actions,
  with source finding references and distinct company and call counts.
  `list-meeting-actions {categoryId}` opens only the selected index and the
  configuration. It does not read other indexes or meeting history.
  A full `refresh-dashboard` rebuilds missing indexes; a preview leaves them
  unchanged. The analyzing persona assigns shared needs.
- A category's optional `functionKey` is a receiving-team default for new analysis.
  A finding may specify a different receiving team or explicitly use null.
  Its category and customer function remain independent.

Internal utility operations (both hosts use the shared meeting-analysis workflow):

- `list-meetings` reads the current record index.
- `show-meeting {meetingId}` reads full metadata, current analysis and analysis history.
- `repair-meeting {meetingId,expectedRevision,hireId,playbookId,processedDate,timezone,provenance}`
  records confirmed past processing of an untracked meeting. It preserves the meeting
  revision and appends repair metadata with a separate recording timestamp. The task is
  retrospective, not a retroactively approved plan/output. Retry the identical request
  after interruption. Conflicting facts or a pre-existing task link require inspection.
- For proposed human follow-ups set finding.humanFollowUp to true, including when
  the recipient is unknown. Omit it or use false for internal recommendations.
  Older records with an explicit target are recognized as follow-ups; records
  without a target or flag remain unclassified. Optional finding.target carries person, company
  and intermediary (the person to ask). Optional target.crm requires verified:true,
  provider, recordId, url, and a verified person or company name. This is evidence
  supplied by the operator/authorized connector, not an automatic lookup.
- `save-meeting {meetingId?, expectedRevision?, meeting}` requires confirmation and company ID.
  Updates must carry the current revision. An exclusive write lock protects the collection;
  a stale revision or duplicate source key / CRM activity is rejected.
- `refresh-dashboard {crmSnapshots?: [...]}` can render connector-supplied CRM metadata.

In a company in Early there are no `meetings/` files: Early keeps each meeting, and `save-meeting` also takes
`participants` ([{person, account}], as `meeting-access` returns them) and `sharedWithCompany`. Early shows a meeting to the person who saved it first and to
those accounts, never to one that was linked later. `metadata.transcript` and `metadata.notes` are refused. The step's input is what `meeting-source` returns
instead of the source key, and the result has no `meetingRef`, so nothing that the whole company sees names the meeting. `meeting-access`, `share-meeting`,
`delete-meeting` and `meetings-for-owner` exist only there, and `repair-meeting` does not.

Use intent `analysis` for new analysis or re-analysis, including identical findings;
use `metadata` for administrative corrections to an existing record. Neither can
replace the original source key. New or revised analysis must name a ready work step assigned to the analyzing hire.
Include the exact sourceKey in that step's inputs during planning. Metadata-only
corrections keep attribution unchanged, even on historical records without a task.

The optional `meetings/records.json` collection is schema 1, additive to existing company
workspaces. No migration occurs on open. Current meeting fields and prior analysis revisions
are saved atomically. Prior local metadata is not retained when linking a reviewed CRM match.
Back up an original local source before replacing it with CRM pointers if it is not already in CRM.
A lock left behind by a killed process requires checking that no writer is active before removal.

```json
{
  "sourceKey": "https://recording.example/unique-call",
  "authority": "local",
  "taskId": "task_example",
  "stepId": "analyze",
  "contributorId": "hire_example",
  "metadata": {
    "title": "Discovery",
    "date": null,
    "dateText": "November 19 (year unknown)",
    "startTime": null,
    "timezone": null,
    "durationMinutes": 31,
    "type": "virtual",
    "customer": "Example",
    "customerKey": "example",
    "customerAttendees": [{"name":"Customer attendee","role":null}],
    "earlyAttendees": [{"name":"Company attendee","role":null}],
    "notes": "Meeting notes",
    "transcript": null,
    "sourceUrl": "https://recording.example/unique-call"
  },
  "analysis": {
    "summary": "Short takeaway",
    "coverageChecked": true,
    "coverageNotes": "Full source checked; all explicit asks mapped to findings.",
    "findings": [{
      "id": "schedule-assistant",
      "category": "workflow-requests",
      "title": "Scope assistant scheduling",
      "priority": "now",
      "priorityReason": "Explicit immediate use case; scope before selecting pilot.",
      "origin": "customer-request",
      "summary": "Needs help arranging meetings.",
      "implication": "Evaluate a distinct assistant workflow.",
      "proposedAction": "Clarify calendar and delegation requirements.",
      "disposition": "proposed",
      "functionKey": "product",
      "ownerId": null,
      "aggregationKey": null,
      "evidence": [{"locator":"28:00","text":"Requests calendar scheduling.","verbatim":false,"strength":"medium","attribution":"participant"}]
    }],
    "categoryNotes": {}
  }
}
```

Dates require confirmed YYYY-MM-DD; keep null and preserve the source's partial date in dateText
when its year is unknown. Start time requires HH:mm plus an IANA timezone. New meeting types are video,
phone, f2f or other. Legacy virtual, notes and unknown values remain readable and display a video icon when a Fathom recording link identifies the format; otherwise they display Other. This does not rewrite the source. Customer keys are explicit stable local grouping IDs, never
inferred name-based CRM merges. Unknown customers are not merged together.

Finding categories are IDs from the company taxonomy in tracking mode. Priorities are now, next, watch. Watch requires learning or no-action
rather than proposed. Origins: customer-request, reported-pain, reported-behavior,
participant-advice, participant-objection, commitment, analyst-recommendation.
Evidence grades: strong, medium, weak; attribution: participant, interviewer, mixed, secondhand.
`no-action` requires `noActionReason`. `functionKey`/`ownerId` reference the actual org roster.
Optional `customerFunction` is a short label for the customer function where this
specific action happens (for example, Marketing, Sales, Finance, Operations,
Executive support or Cross-functional). Omit it when the evidence does not
establish a function. Use Cross-functional only for work that spans functions.
A shared requirement may suggest the tag, and the individual action can carry
its own value. The org Action items filter matches individual findings before
grouping the visible evidence, so a filtered group shows only matching sources and evidence.
`destination:{label,url}` links an externally reviewed task/follow-up; the destination owns status.
No local action approval or execution status is inferred from that link.

`aggregationKey` identifies an explicitly shared need across meetings. Category views
show the evidence in its own category. The org action list groups matching keys
within the receiving org, including evidence from different categories.
Use the same optional `aggregationTitle` on members to name the shared need in the
org action list. Keep specific use cases and platforms in each finding's title,
summary or evidence. Recurrence flags the row for priority review. The current
group priority remains the highest saved proposed priority, including while filtering.
The org list sorts by that priority, then by distinct companies, distinct calls,
and title. Filters preserve this order.

The org list counts each source meeting ID and each distinct company identity
separately. Company identity comes from the meeting's customer name and stable
`customerKey`, or its verified CRM customer ID. For a tentative attribution, set
`metadata.customerConfirmed: false`; that meeting contributes only to the call
count. Multiple findings from one meeting count as one call.
Re-analysis updates the same meeting; only current revisions contribute to aggregation.

For CRM authority omit metadata and supply:
`crm:{provider,activityId,activityUrl,customerId?,customerUrl?}`. URLs must be HTTP(S), without
credentials. Source references are links, not automatic network access or authorization.

A connector can pass `crmSnapshots:[{meetingId,provider,activityId,fetchedAt,metadata}]` to refresh.
References must match a saved CRM-owned meeting. Snapshots are rendered only in the generated HTML;
they are not saved in records.json. Every subsequent refresh without snapshots shows unavailable
fields rather than reusing stale CRM data. Attendees and transcripts in the HTML are internal
company data: do not publish the dashboard. The local customer page lists meeting history; it is
not another CRM. A CRM-linked customer page links to the authoritative customer record.

This release adds the approved meeting view, organization/Watch filters and explicit grouping
keys; it does not implement a generic dashboard builder, automatic CRM sync, or task execution.
