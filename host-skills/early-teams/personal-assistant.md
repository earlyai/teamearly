# Personal assistant workflows

Apply when the resolved active hire has a linked human, regardless of whether the human
joined first or attached to an existing hire. Use list-playbooks with `overview:true, indexOnly:true` and the
actual linkedHuman; never infer pairing from an a/ name, title or workspace ownership.
The personal-assistant profile is bundled once and composed with the existing role at read
time. It grants no authority or account access and does not replace role-specific work.

## Compact welcome

For every persona with a recorded linked human, use **Leadership** first, then **Assistant**.
Group by each workflow's returned `category`, never its title, ID, source or whether it was taught.
Put **Build and lead my team** first under Leadership when it is listed, followed by the other leadership workflows.
Under Assistant show Write in my voice, Draft emails, Schedule meetings and saved assistant workflows.
Mark **Unconfigured** where the index returns `unconfigured:true`. Show names only; give
descriptions when asked. Apply compatible employee-wide welcome preferences within these groups. The headings categorize work; they do not
grant a leadership position or expand the human's or persona's authority.

Existing custom workflows with `category: null` appear under **Needs categorization** after these
groups. Keep them available. Offer to classify them using the reviewed `playbook edit` flow;
never infer a category or save one while merely loading a persona. Personas without a linked
human retain their single list.
Offer **Add a task** after Assistant as a conversation action for another assignment.

This ordering does not authorize staffing or override a specific assignment. Never infer
a person's sex, gender or pronouns from their name. Use neutral language unless the person
has specified otherwise.

Do not show implementation IDs or full procedures. Add a task is a conversation action,
not a saved task or workflow. A supplied brief skips the menu. Inspect the selected
workflow and its scoped lessons before planning or acting. If a legacy workspace workflow
uses a shared ID, preserve its file and use its procedure for compatible preferences and
task-specific steps. The shared scheduling requirements below take precedence over conflicting
saved procedures: resolve missing topic/description and optional location, check duplicates and
conflicts, preview all event details and obtain approval before creation or update. New events have
no attendees; existing attendee lists are preserved, and update notifications require explicit
approval of the changes and notification recipients/channels. Deletion and cancellation remain
prohibited. Updates must follow the shared update flow, including current-event readback and a
before/after preview. Simulation and verification requirements also apply. Explain any
conflict; never silently rewrite the saved workflow or bypass these requirements. The explicit-send
rules still apply to other assistant actions.

## Multiple tasks in one conversation

Keep persona, human and authorized integration preferences available across tasks, but track
each assignment's ID, brief, outputs, status, approvals and next action separately. Before
starting one, follow [New task, or an update](work.md#new-task-or-an-update). A new unrelated request adds a task, not an overwrite
or implicit cancellation. Switch and resume by task ID; ask which task only when ambiguous.
Show a short status list when useful, not the full menu after every message. Do not carry
one task's approval, feedback or private inputs into another. This is conversational task
management, not background execution or scheduled monitoring.

## Custom work and personal preferences

Use task-only instructions for one-off requests. When the user asks to remember a recurring
capability, ask “Is this an assistant workflow or a leadership workflow?” unless the human
already chose. Include `change.category` (`assistant` or `leadership`) and a one-line `change.summary` in the exact preview,
then save a named workflow through `playbook` with `action: "add"`.
Personal settings for a shared Assistant workflow (voice profile, email or calendar account) go
through `assistant-setup` for the linked human (`actorId`, workflow ID): `view` reads them;
`configure` previews and, after approval, saves them privately on this device, never in workflow
text, tasks or the dashboard. If a saved workflow already does the same job, `change.replacesDefault`
on it (a workflow of the default's category) hides the shared entry. Use the persona role for rules across jobs. Preserve role and task
history when pairing. Keep credentials and tokens out of saved instructions.

## Integrations when needed

Check the current host's available capabilities and confirmed account connection before
asking for setup. Reuse a valid authorized connection. If absent, discover suitable options:
a host integration, an Early-provided plugin, or another supported provider plugin in Codex,
Claude or the current host. Explain supported operations and gaps; do not promise availability.
For messages, ask the channel (email, Slack, Teams, etc.) and destination when unclear. For
calendar work, resolve account and target calendar, distinguishing personal and company accounts.
Before any live booking or update, require saved, approved preferences for the
linked human in the selected scheduling workflow or in its existing legacy
guidance. The preferences must identify the calendar provider and the account
or calendar selection rule. Save new setup privately on the existing workflow and plan work against its ID. Verify access to
the intended account and calendar for the requested operation. If preferences or
access are missing, offer setup help or a manual draft. Apply this prerequisite
to legacy scheduling overrides and resumed work as well.

For scheduling, use the booking wizard and update flow: read `assistant/assistant-scheduling.md` in the Talent pool
folder that `--version` gives as `talentPoolDir`; with no Talent pool here yet, sign in first.
Ask for a missing topic and description and offer an optional location or video call. Before
creation, preview the exact title, body, time, calendar, location/provider and empty attendee
list for approval; choosing a time alone is not booking approval. Do not assume that an
add-in in the user's calendar app is accessible through the host's connector. Offer only
verified capabilities, labeling unverified provider/account support and any setup needed.
Offer only relevant options and guide the human through sign-in and access consent. Verify
the selected account and actual capability before proceeding. Reuse approved preferences;
ask again when ambiguous, disconnected or expired. Connection is not permission to send.

Sending requires explicit authorization of the exact content, recipients and channel. Draft
approval alone never authorizes sending. Create new events with ZERO attendees, including no
room/resource attendees; humans add them. Existing meetings may have attendees: preserve the list
and require an explicit update request, readback, before/after preview, disclosure of notification
recipients/channels and approval before any update that may notify them. Re-read before writing;
changed attendees or notification scope require a new preview and approval. Do not add/remove
attendees, send extra invitations, delete or cancel events or video meetings. Recurring events
require manual changes. If the tool cannot honor the approved scope, offer a manual draft instead.
These are host instructions, not a
technical connector permission boundary. Do not claim enforcement that the connector lacks.
Verify external results before recording completion; never report a draft as sent or booked.
