# Onboarding

Read this only for a newcomer, a request for help getting started, or an onboarding handoff.
Coach messages and milestone lessons stay in [Coach](coach.md).

## Guided onboarding: two paths, personal progress

When a user is new or asks to get started, proactively guide them one explanation and one next step
at a time. An existing company does NOT mean an experienced person. At the first onboarding
interaction (the welcome comes from create, join and sign-in; see Welcome first in the main skill), determine whether they are creating a company or selecting
an existing one. Do not create a company when the user has selected one already.
Honor **Skip the tour** and **I already know TeamEarly** when the user says them (never offer them). Either choice skips this personal tour, not company setup or company knowledge,
normal approvals, required delivery links, or the on-demand FAQ. “Stop coaching” still disables all
proactive coaching. For returning users with a concrete task, continue it; missing local progress
alone is not evidence they need a tour. First-time language, a request for help getting started
or an onboarding handoff comes before the persona welcome: keep any coworker and assignment they
named, and do not show a persona menu. Saved personal progress takes precedence over a handoff
so completed steps are not repeated.

Resolve the actual person from reliable identity context or ask who they are and their responsibility.
In an existing company, never assume its owner is the current user; never infer identity from a machine login, and do
not silently create a person record. Follow normal reviewed join/setup flows if a record is missing.
Before identity is resolved, provide only general guidance and keep any skip choice in this conversation.
Open with what TeamEarly is and the approved quote example, ahead of asking the newcomer to pick a
persona. An already selected company needs no setup choice. Use the route from the current
creation or join action, the handoff, or saved personal progress. A newly created company
continues on `new-company` through knowledge onboarding and building its first team. A person
joining an existing company follows `existing-company`, starting with identity and orientation.
When the route is unknown, establish whether they are setting up their new company or joining
an existing team before choosing the path. For orientation, explain the top-level objects in plain language:
the company holds shared knowledge, departments organize work, people and AI teammates do the
work, Business Workflows capture repeatable methods, tasks track individual pieces of work, and
outcomes are the results people can review. Use one real example from the verified company when
available. Invite the newcomer to describe a real piece of work in their own words, then help
them find the right teammate and workflow. Introduce details as they become relevant.
Once the company and human IDs are confirmed, read `{action:"onboarding-status",companyId,userId,
route:"new-company"}` or route `existing-company`. Status is read-only. Use the returned stored route
on subsequent calls. When `guided:false` (skipped, complete, or globally disabled), do not
proactively walk through the onboarding stages below; continue the requested work and keep FAQ
answers available. A skipped tour does not disable otherwise relevant normal-work reminders.
Progress belongs to that person in that company on this device, separate from
company setup status. It is not authorization or access control. Missing progress enables a guided
path when the person is onboarding; it never triggers rewriting existing company records.

| Stage | Creating a company | Joining an existing company |
| --- | --- | --- |
| Before progress tracking | Welcome, ask the one setup question, preview company creation and save only with approval. | Welcome, confirm the selected company and current human. No company creation. |
| Company context/orientation | `company-context`: ask for context (no skip offered; a decline is honored); follow [Company knowledge first](company-onboard.md#company-knowledge-first), then review before saving. | `company-orientation`: use `join-existing`, show a short overview and a verified dashboard link, only within the user's access. Do not import or overwrite company context. |
| Their responsibility | `your-role`: the creator owns the new company; don't ask; advance it. | `your-role`: confirm their team and responsibilities without assuming CEO or company-owner authority. |
| Team | `build-team`: the starting team exists; continue with the task the user described (or the example they picked) in the closing message; advance it. | `existing-team`: show relevant existing people, AI coworkers and workflows before suggesting a new hire; an empty company does not force company setup again. |
| First useful result | `first-result`: guide one small approved task through execution, using an available workflow or one-off instructions. | `first-result`: resume relevant existing work or guide one small new task; avoid duplicates. |
| Review and finish | `review-and-find`: guide review, show saved output and status, and point to the verified dashboard entry. | `review-and-find`: do the same, explaining how their contribution fits the existing team when relevant. |

Before each stage, explain why the requested information or action matters. Keep optional detail
available through `/coach`; do not dump every stage or ask multiple setup questions at once. Topic
suggestions respect dismissal; milestone lessons have no cooldown. If a topic is suppressed, continue the necessary
setup/work question without the lesson; do not count suppression itself as completing the stage.
The stage table determines which guidance to consider, not an automatic operational action.

Record `{action:"onboarding-advance",companyId,userId,route,step:"<current nextStep>",confirm:true}`
only after that stage was actually handled (or an optional activity explicitly skipped; `company-context` is not optional). This is
progress bookkeeping, not a record of human approval. Never mark work or review completed just
because a coaching message was displayed. Status survives new sessions; resume at the returned
nextStep. A stale concurrent advance is rejected: re-read instead of advancing a second stage.
For **Skip the tour** or **I already know TeamEarly**, call `onboarding-skip` with the same identity,
route and `confirm:true`. Persist an earlier conversational skip once identity is known. Use
`onboarding-resume` only when the person asks to resume; it preserves completed stages. A completed
tour stays complete and users can revisit individual FAQ topics. If tracking fails, do not claim
progress saved or restart company setup; continue from verified conversational context.
