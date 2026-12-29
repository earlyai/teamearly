# Department onboarding

Use the department command through the installed plugin. Claude and Codex carry out
setup in conversation. The dashboard displays the saved settings and commands.

## One setup approval

Read the roster first; reuse existing heads and pairings. During the first member
hire into a new or empty department with an open head seat, include an AI head by
default in the same setup proposal. Explicit department onboarding also proposes a
missing head persona, even when the department already has employees. A requested
head hire needs no second head. Dashboard refresh and unrelated work do not hire heads.

Use `marketing/vp-marketing` for Marketing and `product/vp-product` for Product;
verify the role exists with `talent-pool-roles`. For other departments use a suitable
verified head role. Only when none fits or is available, propose a company role,
“Head of <department>”: lead the department, build and train its team, and own
onboarding. Use a normal AI employee name and check both proposed names against
the roster and each other. Show concise responsibilities; full instructions are
available on request. Never claim a custom role comes from the Talent pool.

Show the department (including creation when needed), head and any requested employee,
with names, roles, reporting lines and included workflows. For a new department, also show its default folder, as
[Manage departments](department.md) says for `outcomesFolder`. Ask **“Approve this setup?”**
For a combined hire with an AI head, mention that a human head can later be paired
with the named AI head as their AI counterpart. Present only the setup approval.
Honor leadership changes only when requested. For standalone department onboarding
with no recorded human head, ask whether the user or another person leads
it; a no leaves the AI head leading onboarding. Never infer human leadership from
company ownership. Resolve a supplied human and preview `assign-head`; never silently
move a human from another seat. Omitting the AI head during a hire leaves the seat
open without another leadership question.

One explicit approval covers exactly that setup, including department creation and
both hires. Before approval, preview operations whose inputs exist and keep dependent
hires as clearly proposed drafts: `preview-hire` requires a saved team. After approval:

1. Save the department if missing, using its creation preview token and approver ID.
2. Read its team and head position IDs. Preview and save the head into `positionId`,
   then any requested employee into the team, using each returned `reviewToken` and
   the same human approver. For a legacy missing head seat use `leadership:"function-lead"`.
3. Apply an approved human pairing when selected. Verify the roster and normal backend
   saves. Do not ask again when the tool previews match the approved setup.
4. **Required save confirmation, before optional coaching:** after both hires are
   verified, say “[Employee] is hired. I also hired [Head] as [Head role] to help build
   the department and support future hires.” Use the actual saved names and roles.
   In Hebrew: “הגיוס הושלם: [Employee]. גייסתי גם את [Head] לתפקיד [Head role],
   כדי לסייע בבניית המחלקה ובגיוסים עתידיים.” This confirmation is required whether
   coaching is enabled or disabled. Report only actual hires, not a reused or skipped head.

If a later preview fails or materially changes the proposal, retain successful saves,
explain what succeeded, and seek approval only for the corrected part. Read the roster
on retry and resume remaining operations; never repeat a successful creation or hire.
Task execution and saving learned workflows still require their own approvals.

For standalone onboarding, omit member-hire steps and continue with department
storage and context after the approved leadership setup.

After the save confirmation, follow [Milestone education](coach.md#milestone-education-teach-after-creation)
for the optional lesson and requested employee's first-job handoff. Do not interrupt with the storage
and context onboarding below; those remain available for department onboarding.

## Choose outcome storage

When the user already saw the department's default folder in its approval, or the department came with a new company, don't
ask about this. Otherwise say once where its outcomes go by default, and offer an existing separate folder instead,
independently of knowledge storage. Follow [Outcome storage](department.md#outcome-storage)
for preview, approval and per-user binding. Keep the default if the user skips this step.
This can also be configured later. Never move existing outputs during onboarding.

## Collect and synthesize context

This sequence applies to every department, including custom departments, during
initial onboarding and later refreshes. Only the category structure varies.

1. Read the company index first through `read-context` with `scope:"company"`.
   It returns only category descriptions and references. Select categories relevant
   to this department and fetch their `ref` values through `read-task-context`.
   Read the department index through `department index`, then fetch its relevant
   category documents. Do not fetch all company knowledge to discover what exists.
   Respect source access and the sensitive-read check. If an index reports
   `requiresIndex`, explain that legacy context needs a reviewed `migrate-context`
   operation; never fall back to loading the full brief silently. If an index reports `leftover`, an older build left the brief's single file beside its
   categories: preview `migrate-context`. When the preview has `proposed` (a later save the categories
   lack), show what it adds and save it only on approval; otherwise say it only removes an outdated copy. An absent or
   inaccessible source is not evidence that its content is empty.
2. Use the shared categories plus this department's specific categories and its
   custom topics (see below). Recognize legacy equivalent headings instead of
   creating duplicate gaps. Prefill the department's categories from relevant company facts and existing
   department knowledge. Preserve useful department-specific details and custom
   categories. Keep source references and recorded approval status; an inherited
   proposal remains a proposal. Summarize what applies instead of copying the
   company brief wholesale. Show **Category | Starting context | Gap or conflict**
   before asking for additional input. Flag stale information and contradictions;
   do not silently choose a winner or replace department decisions with company text.
3. Ask only about gaps, conflicts, or changes, prioritizing current department work.
   Invite newer documents, notes, links, a folder, or a conversation to fill those
   gaps. If the user already supplied sources, analyze them before asking again.
   Let the user keep, supplement, edit, or replace the proposed department summary.
   Capture facts, decisions and unresolved questions explicitly; do not turn an
   inference into a fact. A department-specific override stays in this department.
   Flag any proposed correction to company-wide facts for a separate company update;
   department approval never silently changes company context. Let the human finish
   with gaps. Save synthesized summaries under level-two Markdown headings, retaining
   source references; do not retain raw input copies or delete the original sources.
4. Show the outcome for EVERY section, including empty sections, grouped as
   **Shared / Department-specific / Custom**. Use one short
   summary per category and offer details when requested. Ask for corrections and
   approval to save the actual context. There is no separate index-editing step.
5. Preview and save `department onboard` with `functionKey`, `edits`, and `actorId`
   of the active department head or CEO. Save with the exact returned review token
   and `--confirm` after the human approves. The utility splits the reviewed context into category documents and publishes
   their compact index after every document has been saved.
6. Report the saved context and any catalog or dashboard refresh warning separately.
   Generated content is stored in the department brief's configured location.

For unfilled sections write `Status: Empty`. For partial or unresolved context write
`Status: Needs confirmation` and the specific gap. Use the first substantive line as
a short section description; the generated contents lists it with the status.
Categories are open ended. Keep the summaries concise enough for repeated use.

## Shared categories for every department

| Category | Context to collect |
| --- | --- |
| Remit | Purpose, responsibilities, scope and boundaries |
| Priorities | Goals, current priorities and success measures |
| Ways of working | Processes, planning, reviews, approvals and working conventions |
| Handoffs | Ownership and collaboration with other departments |
| Tools & integrations | Tools, services, storage, measurement systems and integrations |
| Reference material | Useful approved sources, documents and links |

These are starting points, not a required-content schema. Try to fill them using
relevant company context and the user's inputs; show remaining gaps and let the
human finish with empty sections. Never fabricate information to complete a category.
Engineering, Professional Services and custom departments currently use these
shared defaults; add specific topics when the user's material warrants them.

Keep existing headings when they cover the same topic. `Goals & priorities` maps
to shared Priorities; `Tools & measurement` maps to shared Tools & integrations.
Do not create a second section with the same purpose. When both headings already
exist, preserve both and propose consolidation for review; do not merge or rename
saved content automatically. Shared means a common category, not shared values:
each department keeps its own content and access boundaries.

## Marketing-specific categories

Marketing uses all shared categories above, plus:

| Category | Context to collect |
| --- | --- |
| Audience & buying journey | Segments, buyer roles, pain, objections, triggers and decision process |
| Positioning & messaging | Value proposition, differentiation, approved claims and supporting proof |
| Brand & voice | Tone, terminology, visual guidelines, assets and examples |
| Website & content | Website purpose, key pages, existing content, analysis findings and gaps |
| SEO / GEO | Target keywords, buyer questions, intent, priority topics and findings |
| Channels & campaigns | Active channels, campaigns, offers, results and lessons |

Retain an existing Target keywords section and its links when refreshing older
Marketing briefs. Incorporate it into SEO / GEO only as part of the reviewed edits.
Within SEO / GEO, use `### Target keywords` for the actual keyword set so existing
specialist workflows can continue requesting that exact section.

## Custom categories and Other

Every department also has **Other** for useful context that does not yet have a
named home. Other is optional: it is listed with its status, but a brief is
Complete without it, so never press the user to fill it. Invite the user to add any named custom category whenever needed;
do not force a matching predefined topic or funnel all custom information into
one Other section. A custom category is a level-two heading with a free-form
Markdown body: prose, lists, tables, links or nested headings are all allowed.
It has no prescribed fields or content schema. For example, Marketing can add
`## Partner program`, while Engineering can add `## Architecture decisions`.

The index describes each custom document with its title, short summary, status,
reference and `group:custom` in index reads. A selected read returns the document
body as one text blob; it does not parse it into a new domain model. Use subheadings
inside that blob when appropriate. Keep existing custom content during refreshes;
absence from the default template is never permission to delete or rewrite it.
The index and immutable documents introduced by PR #89 remain the storage model.

## Storage and access

The department head or CEO can set or change storage during creation, onboarding,
or later. `/teamearly:department storage set Marketing` guides the user through
choosing an existing absolute folder. The utility payload is
`{"action":"storage","functionKey":"marketing","root":"/absolute/folder","actorId":"..."}`.
Use `root:null` to select the company folder. Preview first, then save the reviewed
request with its `reviewToken` and `--confirm`. Omit root to inspect the settings.
For a separate folder, also ask the user what Early should call its location and pass their words
as `label`; never derive it from the folder, its path or a link. `label` alone (no `root`) renames
existing separate storage; `label:null` removes the name.

Choose storage before the first context save. Changing the default preserves the
existing brief's location and links; explain that the existing brief continues to
be updated there. Moving existing documents requires a separate explicit request.
Company metadata holds storage pointers and shareable category titles/statuses.
The summaries stay in the department storage. A shared static dashboard must not
embed external summaries even when the person generating it can read them.

Run configuration as the recorded department head or CEO, passing that actor's ID.
The host must use the persona actually loaded or the verified human, never choose a
different actor ID to obtain authority. The local CLI checks the recorded role but
cannot authenticate a person who controls the workspace files. Storage access is
still enforced by the filesystem or storage provider. An inaccessible folder is a
blocker for reading its context, not permission to copy protected summaries elsewhere.

## Session loading

A persona overview returns `companyContext` and `departmentContext` lookups.
Load these indexes first; they contain descriptions, status, dates, revisions and
stable category references, not full documents. Fetch only the references relevant
to the current task through `read-task-context`. Full assembly is explicit:
`read-context` with `full:true`. It is reserved for a requested whole-context review,
legacy migration verification or backend synchronization, never routine loading.

Both the index and documents stay in the configured storage. Shared company metadata
contains only category titles/statuses and a location pointer, not private summaries.

When records are synchronized with Early, external department context must remain
in its configured storage. Do not upload it as a side effect of sign-in, sync, or
onboarding. Local company-stored briefs keep their existing explicit sync workflow.
