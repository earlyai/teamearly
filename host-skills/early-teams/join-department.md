# Join a position

Use after onboarding or when anyone wants to join. Workspace ownership is
not a job title. Ask for the person's position, not whether they are CEO.
For a returning human, use their confirmed humanId; otherwise use their
display name. Do not collect contact details. If already linked, show the
pair from the department roster and stop without writing.

1. Run `department list` and match the position, as during hiring: show the closest
   existing seat and team, then suggest a Talent pool or company role only if a
   new seat is needed. A title match alone never selects a seat. Let the user
   choose; suggest a new department only if no existing one fits.
2. Preview the human, title, team, responsibilities and both names: an existing agent is renamed a/<human name> when paired; new counterparts are named a/<human name>. That name must not already belong to another active AI employee anywhere in the company; the preview names the clash.
   The paired assistant uses the person's role and responsibilities directly. Pairing grants no permissions.
   Distinguish existing records from new ones:
   - CEO: select the company-wide positionId without a teamId. Do not create an executive team.
   - Department head: use [department assign-head](department.md), never join. For an open seat it records the human
     and creates their a/Name assistant in the head seat (or moves the one they have in a member seat of that
     department). For a seat an agent holds, the agent takes the human's name and onboards them (or, when they
     already have an assistant, the assistant takes the seat and the agent moves to a member seat). Join refuses a person who already holds a seat; follow the command it names. Joining moves the person
     to the team of the new seat; their own title stays.
   - Other open seat: pass its positionId and teamId; match its Talent pool role, or
     supply the matching approved customRole for a workspace-only role.
   - Existing unpaired persona: show the actual AI role and remit alongside the human title. Highlight any mismatch; never infer a role change. The agent takes the person's a/Name; pass
     both positionId and existingHireId. Keep its role, responsibilities,
     workflows, guidance and task IDs. Do not take a seat paired to another human. Run read-only preview-counterpart with hireId and the person's humanId or name. Preview the existing workflows, scoped guidance and its `rename` (the agent's name before and after) before pairing, then pass its reviewToken and the approver's `approverId` to `department join`. If stale, preview again.
   - New seat: reuse hiring's roleId or customRole. If neither exists,
     confirm the position title and remit for a company-only role.
3. After explicit approval only, create the proposed department if needed using
   [department setup](department.md). Offer department onboarding once the department exists.
   Resume pairing after onboarding or an explicit deferral. Then
   for a new counterpart run `department preview-join` with the exact proposed
   payload. Show its human, role, seat, responsibilities and workflows. Wait for
   the human to approve the preview in the session. Save using `department join`
   with the same payload, `reviewToken`, the approver's human `approverId`, company
   ID and `--confirm`. For an existing counterpart retain the preview-counterpart
   workflow. Read back the pair. Report any partial result; do not repeat
   a team creation. For a newly created counterpart ask what first assignment they
   want, using the persona welcome if no brief was given. For a newly paired
   existing persona, offer its saved choices without treating the pairing as a hire.
   This is local roster setup, not an invite,
   authentication, or permission grant.

After pairing, the shared personal-assistant profile becomes available on load, alongside
the preserved role and workflows. It works the same for a new counterpart or an existing
hire. Do not copy shared workflows into the workspace or connect accounts during pairing.
