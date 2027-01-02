# Coach

Use the bundled coach utility `bin/coach.mjs` (its own script, not a `teams.mjs` operation), e.g.
`node <plugin root>/bin/coach.mjs -` with `{"action":"suggest","trigger":"hire-saved"}` on stdin. Never interpolate user text
into shell code. Coaching needs no company, account connection, or persona selection. Shared content
lives in `../../talent-pool/coach/entries.json`. Use TeamEarly in product explanations. Introduce
Business Workflows by the full name; use workflows afterward. Technical IDs remain unchanged.

## On request

“About TeamEarly” and “What is TeamEarly?” both resolve to `welcome`, available through `/coach`
without a company. The introduction is delivered by the host conversation when onboarding begins;
there is no install-time hook that automatically displays it. Do not intercept an unrelated task
from an established user just because this device has no coaching history.

For `/coach` without a question, call `{action:"index"}` and show questions grouped by category.
The compact index contains IDs, questions, summaries and triggers. Select by meaning, then call
`{action:"read",id:"..."}`. Natural-language questions need not match exactly. Direct questions
always work, even when reminders are dismissed. If outside the index, help using reliable context;
do not invent features. Host commands are `/teamearly:coach` and `$teamearly:coach`.

## Approved messages and Hebrew presentation

For the welcome / “What is TeamEarly?”, read `welcome` with `language:"he"` for Hebrew or omit
language for English. The approved answer includes the quote-preparation example: deliver it
verbatim, not a fresh paraphrase or translation. Keep setup/join prompts separate
from this approved copy; omit dismissal prompts during onboarding, in the conversation language. Do not append the older elevator pitch.
For a welcome in any other conversation language, use the approved English answer as source and
provide a faithful translation, including the example. The verbatim rule applies only when an
approved version exists for that language (currently English and Hebrew). Do not call a generated
translation approved copy or save it into the approved catalog. Do not switch the conversation to
English merely because an approved translation is missing. Apply the RTL rules for RTL languages.
For other entries without an approved translation, adapt coaching to the conversation language.
The utility returns canonical English as source fallback; the host translates it, not the utility.

Preserve the Hebrew answer’s U+200F RIGHT-TO-LEFT MARK at the start of each paragraph and its
U+2066 LEFT-TO-RIGHT ISOLATE / U+2069 POP DIRECTIONAL ISOLATE around English names. The marks
keep a paragraph that begins with TeamEarly anchored RTL in bidi-aware text renderers. For newly
written RTL prose in any answer (Hebrew, Arabic, Persian or another RTL language), prefix each
paragraph with U+200F, including paragraphs whose
first visible word is an English name. For example, the underlying text is
`[U+200F]Rachel היא העוזרת המשפטית שלך.`; insert the actual invisible character, not the label.
There is no need to rewrite the sentence merely to put a Hebrew letter first. Keep English names
isolated within Hebrew text when mixing scripts. Markdown alone
does not guarantee alignment in every host; do not promise a universal rendering result. For an
HTML surface under our control, use `lang="he" dir="rtl"` and isolate inline LTR names.
The approved “אני טוענת” example stays as written; do not infer anyone’s gender from it or a name.

## Guided onboarding

For a newcomer, a request for help getting started, or an onboarding handoff, follow
[Onboarding](onboarding.md).

## Explicit coaching conditions

### Tasks versus Outcomes lesson

At the Outcomes question ([Review the result](work.md#review-the-result)), check `suggest` with
`trigger:"deliverable-review"` for `tasks-outcomes`. If eligible, explain it with this result in a
separate **How TeamEarly works** section of the same message, without adding a question. Apply
normal cooldown, receipts and dismissal gates below. Required task guidance
lives in [Work and approve](work.md#plan-the-task), not in this optional lesson.

| Point in the flow | Condition and behavior |
| --- | --- |
| First TeamEarly interaction, company creation or join | The welcome comes only from create and join results and after a sign-in (see Welcome first in the main skill); never fetch or show it otherwise. Continue setup without asking for a first outcome prematurely. |
| After company creation | Deliver `company-guidance` with `company-created`: explain the organization and guide knowledge onboarding. Do not repeat the welcome. |
| After company knowledge onboarding | Deliver `onboarding-guidance` with `company-context-ready` after `start-team` created the team: the closing message, then continue as the CEO. |
| Joining an existing company | Deliver `join-existing` with `existing-company-onboarding` after confirming the person and company. [Onboarding](onboarding.md) sets the welcome order. |
| After every successful hire | Follow **Milestone education** below with `hire-guidance`, even if a task was already supplied or the tour is complete/skipped. Continue the task after the short orientation. For a specialist hired to run a request ([route-work](route-work.md), step 2), give it after the result. |
| Successful company setup, knowledge save, or saved or approved result | Once a result is saved, deliver its exact verified link (for an outcome, its direct outcome link) and actual status, even if the task remains open. If that revision is visible on the dashboard, consider a short `dashboard` pointer. An unsaved proposal, preview, or failed save is not a success trigger. |
| First concrete assignment | If choosing a contributor or method is unclear, offer `relationships` and/or `after-hire` with that job as the example. If the user already chose clearly, continue the plan without an additional terminology lesson; this never suppresses the required after-hire or new-workflow guidance. |
| After every new workflow | Follow **Milestone education** with `workflow-guidance` after a new workflow is successfully saved. Do not treat edits, summary backfills, previews or duplicate retries as new workflows. |
| First task | Explain `task` or `one-off` when useful. Never require a workflow for one-off work, and do not duplicate a creation lesson already shown in this turn. |
| After task completion | Deliver `completion-guidance` with `task-completed` when an operation returns `taskCompletedNow: true`. Keep the required task report separate from the labeled educational section below; never repeat an answered review or workflow-save question. |
| Review | Use `review` to shape the workflow-save proposal, asked with the Outcomes question in one message ([Review the result](work.md#review-the-result)), around the specific correction, such as a mobile preview. Combine reusable corrections into one proposal. Never ask a separate coaching question, repeat an answered approval, or save a new rule automatically. |
| Resumption | First read the actual task and show saved progress, latest output/review status, outstanding decisions, and next step. Use `continue` only if the user needs help understanding continuity. |
| Repeated work | Offer `save-workflow` when a proven process is useful again and no existing workflow covers it. |
| Juggling work | Use `focus` when the user expresses overload or asks for prioritization. A task count alone is not a trigger. Help choose what to finish; the three-to-five guideline is optional if requested. |
| New idea during work | Offer `backlog` if capturing the idea helps preserve focus. Do not start it automatically. |
| Session change or handoff | Use `sessions` when unrelated work would confuse the current task; use `saved-work` for questions about finding outputs or handing off with access. |
| Exploration or learning | Offer `ask-first` or `learn` when the user wants research guidance or to learn an unfamiliar skill. Do not turn a clear execution request into a lesson. |

Use existing authorized context; do not load private knowledge just for coaching, invent task counts,
or assume installed workflows from role examples. All normal approval and access boundaries remain.
Human owners remain accountable. Preparing, approving, and publishing work are separate decisions.
Read the actual workflow index and summaries before suggesting work; no workflow is default.

## When dismissal prompts become available

Keep teaching, but do not advertise “Don’t show me this again”, “Stop tips”, “Skip the tour”,
or equivalent opt-outs during onboarding. Outside onboarding, only offer a coaching-dismissal
prompt after this human has hired at least **5 employees AND completed 10 tasks** in the selected
company. Both thresholds must be met. Company-wide totals, other people's work, task starts,
outputs, workflow counts and repeated approvals do not count. This gate hides prompts, not lessons.

For `suggest`, pass `onboarding:true` during setup/tour; use `onboarding:false` only during normal
work after onboarding has ended or been explicitly skipped. If unsure, omit it (prompts stay hidden).
Once company and human identity are confirmed, use the current read-only `department` roster and
`list-tasks` results, not lesson receipts or guessed counts. Pass minimal evidence as
`experience:{companyId,userId,hires:[{id,approvedBy}],tasks:[{id,ownerId,status}]}` from that company.
Include retired hires when the roster provides them. Count unique hires approved by this human
and unique completed tasks owned by this human; missing attribution contributes nothing.
Do not load task briefs, outputs or company knowledge for this check. Do not ask extra identity
questions just to display an opt-out. Missing identity, unavailable records or missing evidence
means omit `experience` and keep prompts hidden. No activity counters or new company records are written.

Use each suggested entry's `showDismissalPrompt` flag. Only `true` permits a dismissal choice,
and only on actual proactive teaching. Welcome, company-setup, knowledge-onboarding and company-joining
lessons never advertise dismissal. Direct FAQ answers and ordinary task reports never do either.
Record `seen` for education actually shown even without a prompt, so a spontaneous dismissal can
still resolve to the visible lesson. Always honor explicit dismissals, “Stop coaching”, “Skip the
tour”, and “I already know TeamEarly” immediately, at any experience level. Existing preferences
remain effective; never reset them when the threshold is reached.

## Milestone education (teach after creation)

Education is part of the product journey, not a discretionary tip. At EVERY occurrence of a
milestone below, check `suggest` for its trigger and deliver the returned lesson before moving to
the next operation, except the specialist hand-off in [route-work](route-work.md), step 2, where it follows the result. Read its answer and nextStep; adapt the example to the actual saved objects.

For a combined department/head/employee setup, deliver eligible `hire-guidance`
once after the required save confirmation, focused on the requested employee,
with one receipt. Do not repeat the confirmation or offer separate head onboarding.

| Milestone | Trigger | Independently dismissible topic |
| --- | --- | --- |
| Company successfully created | `company-created` | `company-guidance` |
| Company knowledge onboarding finished | `company-context-ready` | `onboarding-guidance` |
| User joins an existing company | `existing-company-onboarding` | `join-existing` |
| Employee successfully hired | `hire-saved` | `hire-guidance` |
| New Business Workflow successfully saved | `workflow-created` | `workflow-guidance` |
| Task changes from not completed to completed | `task-completed` | `completion-guidance` |

These topics repeat until individually dismissed, without a seven-day cooldown. A supplied task,
completed/skipped tour, experienced user, or agent judgment that the user probably understands is
not a reason to skip an eligible lesson. Global “Stop coaching” still applies. Skip the tour skips
the guided sequence, not milestone education as actual work happens. Ordinary FAQ tips remain
situational. The welcome is shown on the first create or join, on each later company creation and after a sign-in, decided in code (see Welcome first in the main skill). The ordinary `start` FAQ
uses `starting-work`; its former `company-context-ready` trigger now belongs exclusively to the
post-onboarding lesson. A direct “How do I start?” question still reads `start` on demand.

After a successful hire, use the `hire-guidance` entry for the short orientation;
its operational next step comes from [the first-task flow](first-task.md).

Completion is a status transition, not merely a task whose current status is completed.
Pass the operation's `taskCompletedNow` boolean to `suggest`, including
when selecting explicit topic IDs. The coach filters out `completion-guidance` unless it is true.
Use only the transition reported by the operation. Share verified result links and actual status after each approval.
Do not replay completion guidance on retry or resumption.

Every lesson teaches a TeamEarly concept or working principle, the terms needed next, and one concrete next step.
A task report alone is not a lesson; follow **Keep task reports separate from education** below.
Use the actual company, employee, workflow or result. Do not list the whole journey each time.
Include verified dashboard links when useful. If the dashboard is stale, explain the saved result
and the refresh limitation; do not withhold the lesson or claim unverified visibility.

Only when `showDismissalPrompt:true`, a single lesson ends with **Don’t show me this again**.
Every displayed lesson uses its OWN receipt containing only that
topic ID. Never combine milestone topics in a receipt. Dismissal of one milestone does not dismiss
any other. Existing `hire-guidance` and `workflow-guidance` dismissals stay valid; do not reset them.
Record `seen` after actual display; it records the receipt without throttling these lessons.

Do not treat edits, summary backfills, previews or duplicate retries as new workflows. Re-reading
records, refreshing the dashboard and resuming an already completed task are not new milestones.
If several milestones genuinely happen in one operation, give a short separate lesson for each
relevant type with its own receipt and, only when permitted by the prompt gate, dismissal choice; this is the exception to one reminder per
turn. Always use distinct named dismissal choices when several lessons appear, for example
“Stop workflow tips” and “Stop completion tips”; map each to its own receipt in this reply.
Do not use identical generic dismissal prompts for multiple lessons. Bundled workflows that come with
a hire are explained in the hire lesson; separately created workflows get their own lesson.
Coaching never starts work, saves a workflow or grants approval. Keep the educational section
separate from the task report. Any operational proposal to save learned corrections still belongs
in the existing reviewed workflow-save proposal; never ask twice. Preserve required delivery links
and actual status even when education is dismissed. A failed operation gets recovery guidance,
not a success lesson. If preferences cannot be read, report that limitation and do not guess consent.

## Keep task reports separate from education

Task status, approved-result links, dashboard location, actual review/sending status, next steps,
and a task-specific reuse note are normal delivery—not a coaching lesson. ALWAYS provide these
when needed, whether coaching is enabled or dismissed. Never append “Don’t show me this again”
to a task summary or confirmation, and never call that summary “completion explanations”.

A milestone makes a lesson eligible; it does not turn the required task report into education.
At completion, deliver the report first. If the completion lesson is eligible, teach a TeamEarly
concept in a separate section labeled **How TeamEarly works** (localized to the conversation
language). Explain a term or general working principle and illustrate it with the actual work.
For example: a task is one specific run; a Business Workflow is the reusable method; for the next run,
create a new task using that method and fresh inputs. A fix to this same result updates this task
([New task, or an update](work.md#new-task-or-an-update)). Merely saying the result is approved,
where it is saved, that a workflow can be reused, or that approval does not send anything is not
sufficient teaching. Do not relabel the task report as a tip to justify a dismissal footer.

Only a separately delivered educational section with `showDismissalPrompt:true` gets its own coaching dismissal choice directly
inside that section. Phrase it as hiding this TeamEarly tip, never hiding task summaries, results,
status or links. If no educational section was actually delivered, omit the dismissal prompt and
do not record `seen` or a reminder receipt. Do not manufacture a receipt for routine delivery.
When education is dismissed, omit that section and its prompt; keep the full task report.
Direct answers to a requested explanation need no unsolicited coaching-dismissal prompt.
The default milestone teaching policy remains; this rule controls what counts as teaching and
where it is presented, not a silent opt-out from the user's chosen coaching preferences.

## Dashboard pointers after success

Use `dashboard` with the matching success trigger only after verifying the result. `outcome-saved`
means a saved result ready for review; it does not require the task to be complete. Examples:
- After a hire: “Your new employee is ready. [Meet them on the dashboard](<verified profile link>).”
- After a workflow save: “The workflow is saved. [See it on the dashboard](<verified workflow link>).”
- Once a result is saved and ready for review, even while the task remains open: “The pricing page is ready for your review. [Open it](<verified output link>).” State its actual status plainly; do not imply approval, completion, or publication. Add a dashboard pointer only when that exact revision is verified there and the pointer is useful. Do not teach draft/revision terminology unless needed or asked.
- After company knowledge is saved: “Your company knowledge is saved. [Find it here](<verified knowledge link>).”

These are templates, not real URLs. Resolve links from the selected workspace's actual records and
current dashboard. Prefer a direct verified profile/workflow/output link. If a deep link cannot be
verified, give the verified dashboard link and short navigation instructions. Never invent hash routes,
claim all teammates have access, or describe the dashboard as live when it is a generated saved view.
When the save succeeded but refresh failed or requires an upgrade, deliver the saved result and state
that the dashboard is stale; follow the existing refresh recovery flow instead of claiming visibility.

A plain dashboard pointer is delivery, not education: attach no coaching-dismissal prompt and
record no coaching receipt for it. If teaching what the dashboard is or how to use it, check the
shared `dashboard` topic with `suggest`, present that teaching as a distinct educational section,
and record `seen` only for that section. For milestone education, put any useful explanatory pointer
inside its lesson rather than adding a second dashboard lesson. Keep required result/dashboard
links in the task report; if they are already present, do not duplicate them as a coaching nudge.
Dismissal removes optional coaching, never links required to deliver requested work or a directly
requested dashboard link. It does not change completion or review requirements.

## Select and present a reminder

1. Apply a condition above before selecting content. For one topic call `suggest` with its trigger.
   For a combined reminder call `{action:"suggest",ids:["relationships","after-hire"]}`. The utility
   checks EVERY member against global disable and dismissal. Ordinary topics use a seven-day cooldown;
   all topics marked `repeat:until-dismissed` repeat at their milestones until dismissed. Use only the
   returned entries. An empty result means no reminder. Never append an unchecked second topic.
2. Read the eligible entries, then offer one short, natural message tied to the next decision—not
   obligatory Q&A. For example: “You’re trying to finish several pieces of work. We can choose what
   to finish next and keep the other ideas in your backlog.” Skip ordinary eligible advice if it would distract; always deliver eligible milestone education prominently before the next operation.
3. Only after delivering actual education (never just a task report) AND receiving
   `showDismissalPrompt:true`, attach the dismissal choice
   to that educational section. For one lesson, offer “Don’t show me this again” as a conversational choice. For multiple
   lessons, use distinct named choices and the ambiguity-safe dismissal flow below; never offer
   several identical “this” choices. These are not fake clickable buttons. Show at
   most one coaching message in a turn except separate milestone lessons when multiple milestones occurred. After actually showing it, record exactly the topics displayed:
   `{action:"seen",ids:["relationships","after-hire"],confirm:true}`. This bookkeeping needs no extra
   question. Save the returned `reminderId` in THIS conversation, along with its displayed topic IDs.
   Do not record topics that were filtered out, skipped, or never displayed.
4. If preferences cannot be read, skip proactive coaching. If bookkeeping fails, retain the exact
   displayed topic IDs in this conversation and report the persistence problem; do not claim saved state.

## Dismiss the visible reminder in one reply

Keep the receipt IDs for ALL lessons displayed in the current reply, separately mapped to their
visible labels. For a single lesson, “Don’t show me this again” dismisses that lesson. For multiple
lessons, “Stop workflow tips” selects the workflow receipt and “Stop completion tips” selects the
completion receipt. Never silently select the last lesson when “this” is ambiguous.

Use `{action:"dismiss-visible",reminderIds:["<all receipts in this reply>"],confirm:true}` for a
generic dismissal. With multiple receipts it returns `needsClarification:true` and makes no change:
ask “Workflow tips, completion tips, or both?” using the actual displayed labels. After a named
choice, pass the same `reminderIds` plus the selected `reminderId`. If the user explicitly chooses
both/all, dismiss each of those receipts; do not infer that from a bare “this”. The single-lesson
case remains one reply without asking which internal topics its one receipt contains.
If receipts could not be saved, retain the displayed topic sets and apply the same ambiguity rule
before using `dismiss` for the explicitly chosen set. If context is missing, ask instead of guessing.
Never use another conversation's receipts. Explicitly named topics can still use `dismiss` with `id`.

“Stop coaching” uses `{action:"disable",confirm:true}`. Restore one topic with
`{action:"restore",id:"...",confirm:true}` or multiple topics with `ids`. Global `enable` does not
restore individually dismissed topics. `preferences` shows saved settings. Explicit requests authorize
these preference writes without another confirmation. Direct answers remain available after dismissal.

Mutations use a recoverable lock and an atomic state snapshot, including grouped dismissal. If another
session is writing, the utility retries briefly; on failure, report that it was not saved and retry
only the same authorized operation. Never bypass the lock or overwrite settings manually.
Preferences and reminder receipts live in `~/.early-teams/coach/` for this OS user across local hosts,
sessions and companies. They do not sync across devices or separate people sharing an OS login.
Only topic/reminder IDs, dismissal flags, timestamps, and onboarding route/stage progress keyed by a
hash of the confirmed company and human IDs are saved, never conversation text.
`EARLY_TEAMS_COACH_STATE` is an isolated-test override. Prior topic files are migrated on the first
successful locked write; subsequent reads use `state.json`.
