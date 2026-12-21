# Organization layout

New workspaces use schema 2. All organization records live under `organization/`:

- `organization.json` is the source of truth for people, teams, positions, and membership.
- `people/<hire-id>/` holds the role snapshot, onboarding, workflow, and optional guidance.
- `teams/<team-slug>/README.md` is a generated text view of the team purpose, lead,
  hires, open positions, and links to their files. It is not an editable record.

Schema 1 workspaces still work without an upgrade of their data. Do not migrate on open,
plugin installation, a dashboard refresh, or unrelated writes.

If the user requests `company-workspace migrate` or an organization layout migration,
inspect the selected company's schema and pin. If it is schema 1, ask the user to back up
the workspace and pause other writers, then preview these changes without saving:

1. Move `organization.json` into `organization/`.
2. Move `people/`, when present, into `organization/`.
3. Update the schema marker and regenerate the dashboard and team READMEs. Keep all IDs,
   links between records, company context, tasks, and outputs intact.

Only after approval, run `migrate-organization` with the confirmed workspace, company ID,
and `--confirm`. Never overwrite a preexisting `organization/` folder. If a migration is
interrupted, stop writes and inspect or restore the backup before retrying.
