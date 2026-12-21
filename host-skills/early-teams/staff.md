# Manage staff

Select the company and read its org. If the action is clear, proceed directly;
otherwise ask one question: hire, rename, or retire? A human joining uses `department join`.

- Hire: use the existing work-routing and hire preview, including the reuse option.
- Rename: use [Persona Profile](persona-configuration.md) to preview and approve the display name.
- Names: AI employee names are unique across the whole company, not just the team: the save refuses a name another active AI employee already has (case and spacing ignored), and the preview names that employee and their team. A human's own name never clashes (`<name>` and `a/<name>` can both exist), and a retired employee's name is free again.
- Retire: resolve the exact active hire ID. Run read-only preview-retirement.
  Show whether the seat is removed (a regular seat) or reopens (a department head or CEO seat),
  any human who will remain but be unpaired,
  and each unfinished assignment, distinguishing pending steps from work awaiting approval.
  For a shared workspace, before its first retirement confirm all participating installs are on 0.3.13 or later. Older clients cannot enforce retirement or read its history correctly.
  Unfinished steps assigned to the retired hire are blocked. To continue, plan a separate task. Nothing is reassigned. No history, workflow or guidance is deleted. A later
  hire receives a new ID and does not inherit these records.
  Wait for explicit approval, then run retire-employee with the reviewed hire ID
  and reviewToken. If the preview changed, show it again; never silently retry.

Do not implement a move by silently retiring and rehiring. Those are two
independent decisions. For a retired colleague returned by resume-task,
use their files for historical reference only, not to act as that employee.

When `--backend` returns `storage: "backend"`, a saved hire, join or retirement also saves the AI
employee's and any new person's record there, as in step 11 of
[Company in Early](early-company-saves.md), and a new hire's documents, as in step 13; the
approval covers it.
