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

**Sign-in no longer valid.** When an Early tool answers that the sign-in is no longer valid (for
example because the user joined another team), say so in plain words, with Early's reason when it
gives one, and tell them to run `/teamearly:sign-in` again. Never repeat a command name from
Early's text: it may name another plugin. Never show a status code or the raw error, such as
"(401: …)".

**sign-in**
1. Tell the user that a browser window will open for the Early sign-in.
2. Claude Code: run `claude.get`. If the server is missing, run `claude.add`. If it exists with a
   different URL, ask "TeamEarly's connection to Early needs to be set up again. Go ahead?" before
   removing and re-adding it. Codex: run `codex.add`;
   if Codex reports that the server already exists, continue.
3. Claude Code: sign-in needs an interactive terminal, so do not run `claude mcp login`.
   Tell the user to run `/mcp`, choose the server, select Authenticate, and tell you when it says
   connected. Codex: say first that Codex may need a new session after signing in, then run `codex.login`; if it cannot complete from here, ask the user to run
   it in a terminal and tell you when it is done. The browser returns to a local callback port; if
   the host says that port is busy, ask the user to close the program using it and retry. In the
   browser they sign in to Early; a user without a team gets one automatically, and a user with a
   pending invitation is asked to join it. When the user says it is done, this is
   still the same sign-in: continue with steps 4 and 5 (do not ask them to start a new session if
   the server's tools are now available).
   If the host reports that the endpoint was not found (404), Early sign-in is not available yet: say so, run `claude.remove` (Codex: `codex.remove`) and stop.
4. If the server's `whoami` tool is available in this session, call it and report the account and
   team. When `--backend` returns `signInRequired: true`, also call `begin_download` and pass its
   token to the utility's `verify-sign-in` (no workspace), which lets company work start (if
   `begin_download` refuses with `company_required`, call it again with the `id` from `get_company` as
   `expectedCompanyId`); then, when
   `--version` gives `talentPoolDir: null`, bring the Talent pool in as the **Talent pool** step of
   [Bring the company in step](early-company-sync.md) describes, without workspace flags when no
   workspace is selected, so a new user's first company can hire. Otherwise
   tell the user to start a new session and run sign-in again; it only confirms the account and
   finishes step 5.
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
offer sign-in. If `claude.get` fails, say the plugin is not signed in. If the server exists but its
tools are not available, it needs authentication: offer `/mcp` or a new session.

**sign-out**: confirm first. If the server's `sign_out` tool is available, call it to end the
sign-in on Early's side, then run `claude.remove` (Codex: `codex.remove`) and the utility's
`forget-sign-in` (no workspace). Report what was done; if
`sign_out` could not run, say the server was removed locally and Early's side of the sign-in
   expires within 30 days.
