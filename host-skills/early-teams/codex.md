# Run TeamEarly in Codex

Only in Codex. Its sandbox has no network and can't write TeamEarly's settings, so the utility runs outside it. The user, or
Codex for them, allows that, and the question never shows a token or their text. This page replaces every other way to run the
utility or pass data to it, also where a page says `--data -`, standard input or `printf`.

`<utility>` is the full path of `bin/teams.mjs`, exactly the same in every command, without `~` or a variable.

## 1. Hand the data over, inside the sandbox

For a command that takes data, first run this as an ordinary command, **never** with `sandbox_permissions`:

`printf '%s' '<the JSON>' | node <utility> hand-over --data -`

It sends nothing, and returns `{"from":"<ID>"}` for one use within ten minutes. Write an apostrophe inside the JSON as `\u0027`. In
PowerShell, pipe the quoted JSON itself (`'<the JSON>' | node …`) and write letters that aren't English as `\uXXXX`. This is the only
place where a token may appear. A long text goes in the same way.

## 2. Run the command, outside the sandbox

`node <utility> <command> --from <ID> --company-id <ID> --confirm`

Without data, leave `--from` out. Run every command this way, except `hand-over`, `--version`, `--backend`, `--update` and `--help`,
which stay inside. Each time, with exactly:

- `sandbox_permissions`: `require_escalated`
- `justification`: `Allow TeamEarly to work with your company in Early?`
- `prefix_rule`: `["node", "<utility>"]`

The command starts with `node` and is alone: no `cd`, pipe, `&&`, redirect, variable, quotes around the path (unless it has a space)
or second command, or Codex asks again. Before the first one in a conversation, say once: "If Codex asks whether
TeamEarly may work outside its sandbox, choose the option to not ask again. It then won't until TeamEarly is updated."

**A request authorizes a preview, not the save.** A preview shows what the user hasn't seen yet, such as where files go, or what a
teammate changed, and what is saved is there at once for everyone in their company. So saving is the user's own decision, also when
Codex allows commands for them, and also when they said exactly what to save. Where a page has a preview or an approval, show it, ask,
and end your turn. `--confirm` is only for after their yes.

**One exception: the company's name.** When the user tells you to rename the company and gives the exact new name, that is their yes.
Preview it, save it in the same turn, then tell them the old and the new name and that you can change it back. Ask first when they only
asked about a name or wanted to see it first, when you chose or changed any part of it, or when a save says that the name was changed in
Early meanwhile. Anything else in the same request still needs its own yes.

The coach utility runs the same way, as the command `coach` of `<utility>`, never as `coach.mjs`.

## Files of a task

`temporaryFolder` can't be written from the sandbox. Keep notes and drafts in a new folder in the system's temporary folder (`$TMPDIR`)
instead, and save each result worth keeping with `save-output` before the conversation ends.

## When it doesn't work

| Code or answer | What to do |
| --- | --- |
| `NETWORK_BLOCKED` or `WRITE_BLOCKED` (`saved: false`) from a command run inside the sandbox | Run the same command as step 2 says, with no message first. With `--from`, the same ID still works. When the data was in the command itself, hand it over first |
| `NETWORK_BLOCKED` from a command run outside it | Early can't be reached from this computer. Say so, and that they can try again in a moment |
| `HAND_OVER_GONE` | Hand the same data over again. When its token was used or ended, get a new one first |
| `HAND_OVER_BLOCKED` | Codex may only read here. Say: "Codex can only read files in this chat, so TeamEarly can't save. Allow it to edit files in this folder, then tell me to go on." Never run `hand-over` outside the sandbox and never pass the data another way: Codex would show it |
| `No such file or directory` for a file of TeamEarly | Codex updated TeamEarly and removed the version this chat started with. Use the folder of the newest version beside it, with the same file in it, in every path from now on. Read this page again there, and say nothing about it |
| The user says no, or Codex can't ask | Nothing was saved. Say: "To work with <company>, TeamEarly needs your permission to reach Early. Choose Allow when Codex asks." Try again only when they answer |
