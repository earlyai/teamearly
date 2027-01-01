# Connect to your Early account

Optional, unless `--backend` returns `signInRequired: true`; then company work waits for sign-in
(see Sign-in required in the TeamEarly skill). These commands connect the plugin to the user's Early
account through Early's MCP server.
Status and sign-out do not read or change the company workspace. Sign-in changes it only to bring a
selected workspace's company in step with Early (see Company in Early). Every other command keeps
working locally whether or not the user is signed in, unless sign-in is required. Never run them
unless the user asked, or sign-in is required for the company work they asked for.

Run the bundled utility with `--backend` (no workspace). It returns the server name, the MCP URL
and the exact host commands as argument lists. Run those lists as given with no shell
interpolation. Never ask for, show or store tokens, and never edit host settings files by hand.
To the user there is only Early: never mention an environment, a channel or a
server URL.

**Which `codex` to run.** In Codex, the `codex` lists of `--backend` and `--update` start with the program's full path, also when it is only in the
ChatGPT app. When they start with plain `codex`, look the path up first, **inside the sandbox**: on Windows
`(Get-Command codex).Source` in PowerShell, on macOS and Linux `command -v codex`. Then run every `codex.…` list
**outside the sandbox**, with that full path (in PowerShell: `& "<path>" mcp …`): inside, `codex.get` and `codex.list` can miss a server that
exists. Never run plain `codex` there: it can be another, older program, or none. If the lookup finds nothing, do the same lookup outside the sandbox. Say that TeamEarly needs Codex 0.142 or newer, and to
update it first, only when both find nothing, or when the program at that path doesn't know `mcp get`, `mcp add`, `mcp login` or `--oauth-client-id`.
Say nothing about the lookup.

**Sign-in no longer valid.** When an Early tool answers that the sign-in is no longer valid (for
example because the user joined another team), say so in plain words, with Early's reason when it
gives one, and tell them to run `/teamearly:sign-in` again. Never repeat a command name from
Early's text: it may name another plugin. When it stops something they asked for, such as creating a company,
start **sign-in** below yourself instead of sending them to that command, and go on afterwards. Never show a status code or the raw error, such as
"(401: …)".

**sign-in**
1. When the server's `whoami` tool is available and answers, the user is already signed in: run no host
   command, never ask them to sign in again, and go to step 4. Otherwise tell the user that a browser
   window will open, where they sign in to Early or create an account, and press **Connect** there if the page asks.
   If the server exists with a different URL (`claude.get` or `codex.get` shows it), ask "TeamEarly's
   connection to Early needs to be set up again. Go ahead?" before replacing it (with `builtIn: true`, only remove the old one).
2. **Claude Code:** when `--backend` returns `builtIn: true`, TeamEarly brings the connection: add nothing, and run only `claude.get`:
   when it finds a server (one the user added before), its name in `/mcp` is `serverName`, otherwise `claude.panel.server`. Without `builtIn`, run `claude.get`. If the server is missing, run `claude.add` (after a yes to replacing
   it, `claude.remove` first). Only the user can start the sign-in, so do not run `claude mcp login`.
   Give them these steps, numbered, and stop there:
   - only when you ran `claude.add` in this session: type `/reload-plugins` (without it, `/mcp` does not list the new server);
   - type `/mcp`, find the server by that one name, and press `claude.panel.button` for it (when it is **Connect**, not **Reconnect**).
     Without a `button`, say: find **`serverName`** (the name may be longer), and press **Connect** or **Authenticate**, whichever it shows;
   - in the browser page that opens, sign in to Early, or create an account, and press **Connect** there too if the page asks;
   - come back to this chat and type "done".
   If the host says the callback port is busy, ask them to close the program using it and try again.
3. **Codex:** find the program first (**Which `codex` to run**). With `builtIn: true` there is nothing to add: go straight to `codex.list`, as for a server that exists. Otherwise run `codex.get`. If the server is missing (or after a yes to replacing it), run `codex.add`: it
   starts the sign-in by itself, so never run `codex.login` after it succeeds. If the server exists, run
   `codex.list`: when it shows `OAuth` for the server, they are signed in already and only this chat
   doesn't have it yet, so sign in no further, unless Early refused the sign-in or they already came to a new chat for this;
   otherwise run `codex.login`, also when the list doesn't show a built-in server. Wait for `codex.add` and `codex.login`: each ends when the
   user has finished in the browser. If no browser opens, give the user the link the command shows
   while it waits. If one ends without saying that it logged in, run `codex.login` once more; if that fails too, say in plain words that the
   sign-in didn't finish and what went wrong, and that they can say "try again" here. Never send them to a terminal.
   If the user says that the browser shows an
   error, stop the command, say that signing in to Early isn't available right now, and don't try again by yourself.
   After the sign-in, look for `whoami` again: a built-in connection works in this same chat, so go to step 4
   (when it isn't there yet, ask them to type "done" here, and only then use a new chat). One that `codex.add` just
   added loads only in a new chat. When `whoami` isn't available here, end with **A new chat** below.
4. When the user says it is done, this is still the same sign-in: call `whoami`. When sign-in was asked for by itself, report the
   account and team. When `--backend` returns `signInRequired: true`, also call `begin_download` and pass its
   token to the utility's `verify-sign-in` (no workspace), which lets company work start (if
   `begin_download` refuses with `company_required`, call it again with the `id` from `get_company` as
   `expectedCompanyId`). If `verify-sign-in` refuses a new token too, the connection may go to another address: run `claude.get` or `codex.get`,
   and when its URL isn't the `mcpUrl` from `--backend`, ask the question about setting it up again in step 1. Then, when
   `--version` gives `talentPoolDir: null`, bring the Talent pool in as the **Talent pool** step of
   [Bring the company in step](early-company-sync.md) describes, without workspace flags when no
   workspace is selected, so a new user's first company can hire. Say nothing about these checks.
   **They were doing something else,** such as creating a company: go on with it in the same reply, with everything they already
   said, and ask for none of it again. For creating or joining a company, leave step 5 out. Never tell them to install TeamEarly again, to run a
   command again or to start over.
   In Claude Code, when the tools appear before the user says it is done, go on by yourself.
   **They say it is done, but `whoami` still isn't available** in Claude Code: never repeat the same steps. Say that this chat isn't connected
   yet, and ask them to type `/reload-plugins`, open `/mcp` and tell you what it shows for that server. Connected: they type "done" again.
   Needs sign-in: the browser part didn't finish, so they press the same button there again and wait until the browser says they can come back. Not
   listed, or still no tools after that: use **A new chat**, without "You're signed in" when it was never connected.
   If the host reports that the endpoint was not found (404), Early sign-in is not available yet: say so and stop; without `builtIn`, also run `claude.remove` (Codex: `codex.remove`).

   **A new chat.** Only when this chat can't get the tools. Say "You're signed in. Open a new chat and paste this:" and give one
   block to copy: the command they were running (Codex: `$teamearly:create-company`; Claude Code: `/teamearly:create-company`; for sign-in alone, the `sign-in` one),
   then, in their language, everything they already said for it, and "I've signed in to Early." Leave nothing for them to fill in.
5. If `--backend` reports `storage: "backend"` and a workspace was selected in this conversation
   (never the saved default chosen only for this), bring its company in step as part of this
   sign-in; see
   [Bring the company in step](early-company-sync.md). When that would change anything, ask the one
   question it describes before writing; when nothing differs, do not ask.
   - When `workspace` returns `active.savesInEarly: true` for it, follow **At sign-in** in
     [Work directly in Early](early-direct.md) instead, and ask nothing about its records.
   - With `storage: "backend"` but no workspace selected in this conversation, say in one plain
     line why the company was left alone, then offer to pick one: "No company was selected, so
     sign-in only connected your account. Tell me which company to use and I'll finish connecting
     it." If the user then names or selects one, select it and continue this step as part of the
     same sign-in.
   - In either case never say "nothing in your company was changed" or anything else about what
     sign-in left unchanged.

**status** (read-only): if the server's `whoami` tool is available, call it and report "Signed in as
<email>, team <team>". If it returns an error, say the sign-in is no longer valid and
offer sign-in. Otherwise, in Claude Code, say the plugin is not signed in and offer sign-in; in Codex, find the program first (**Which `codex` to run**) and run `codex.list`:
`OAuth` means they are signed in and only this chat doesn't have it yet, so offer a new chat; anything else means not signed in.

**sign-out**: confirm first. If the server's `sign_out` tool is available, call it to end the
sign-in on Early's side. Then, in Claude Code, do both that apply, in this order: when `claude.get`
finds a server the user added, run `claude.remove`; when `--backend` gives a `claude.logout`, run it, for the built-in connection; in Codex, find the program first (**Which `codex` to run**), run `codex.logout`, then `codex.remove` unless `builtIn: true`. Last, run the utility's `forget-sign-in` (no workspace). Report what was done; if
`sign_out` could not run, say this computer is signed out and Early's side of the sign-in
   expires within 30 days.
