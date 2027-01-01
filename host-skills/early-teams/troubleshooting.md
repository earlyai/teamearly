# Troubleshooting

Read only when a TeamEarly command fails with one of these codes, or a save reports that the dashboard
wasn't refreshed. Fix it quietly first; tell the
user only when they must act, in one sentence.

## `WRITE_BLOCKED`
The host didn't let TeamEarly write to `folder` (for example Codex's sandbox, which only allows the
project folder). In Codex, when `--backend` returns `storage: "backend"`, follow
[Run TeamEarly in Codex](codex.md) instead of this section.
- `saved: false`: nothing was written. Run the same command again once, at once and with no message
  first, asking the host for permission. Codex: `sandbox_permissions: "require_escalated"` with the
  justification "Allow TeamEarly to save its settings in <folder>?". Claude: the normal approval prompt.
- Otherwise (declined, the host can't ask, still blocked, or `saved: true`): don't run it again. Say
  in one sentence what didn't save and how to allow it. Codex: open it in the company folder, or add
  the folder to `writable_roots` under `[sandbox_workspace_write]` in `config.toml`.

## `WORKSPACE_LOCKED`
Another save in this company was still running after TeamEarly waited for it. Say in one sentence
that the company is busy (naming the other computer when the message gives one) and to try again
shortly. Never delete the lock.

## Dashboard not refreshed after a save
The save counts. Say in one sentence that the dashboard will update on the next save. Never ask the
user to delete anything or contact IT.
