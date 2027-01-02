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
**outside the sandbox**, with that full path (in PowerShell: `& "<path>" mcp …`): inside, `codex.get` can miss a server that
exists. Never run plain `codex` there: it can be another, older program, or none. If the lookup finds nothing, do the same lookup outside the sandbox. Say that TeamEarly needs Codex 0.142 or newer, and to
update it first, only when both find nothing, or when the program at that path doesn't know `mcp get`, `mcp add`, `mcp login` or `--oauth-client-id`.
Say nothing about the lookup.

**Sign-in no longer valid.** When an Early tool answers that the sign-in is no longer valid (for
example because the user joined another team), say so in plain words, with Early's reason when it
gives one, and tell them to run `/teamearly:sign-in` again. Never repeat a command name from
Early's text: it may name another plugin. When it stops something they asked for, such as creating a company,
start **sign-in** below yourself instead of sending them to that command, and go on afterwards. Never show a status code or the raw error, such as
"(401: …)". None of this applies to a `whoami`
refusal right after a sign-in: there the sign-in steps decide, so never open the browser again for it.

**sign-in**
1. When the server's `whoami` tool is available and answers, the user is already signed in: run no host
   command, never ask them to sign in again, and go to step 4. Otherwise tell the user that a browser
   window will open, where they sign in to Early or create an account, and press **Connect** there if the page asks.
   In the same message, before the browser opens, say: "When you finish, a plain page may appear in the browser. Close it and come back to this chat."
   (Hebrew: "‏בסיום ייתכן שיופיע בדפדפן עמוד פשוט. סגרו אותו וחזרו לצ'אט הזה.")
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
3. **Codex:** find the program first (**Which `codex` to run**). With `builtIn: true`, TeamEarly brings the connection: run no
   `codex.get`. Otherwise run `codex.get`; if the server is missing, or after a yes to replacing it (`codex.clear` first, when `--backend` gives it),
   run `codex.add`: it starts the sign-in by itself, so never run `codex.login` after it succeeds. When the server is built in or
   exists, run `codex.clear`, when `--backend` gives it, and then `codex.login`; if `codex.clear` fails, go on with the sign-in.
   Wait for `codex.add` and `codex.login`: each ends when the
   user has finished in the browser. If no browser opens, give the user the link the command shows
   while it waits. If one ends without saying that it logged in, run `codex.login` once more; if that fails too, say in plain words that the
   sign-in didn't finish and what went wrong, and that they can say "try again" here. Never send them to a terminal.
   If the user says that the browser shows an
   error, stop the command, say that signing in to Early isn't available right now, and don't try again by yourself.
   Only after one said that it logged in, call `whoami`: when it answers, go to step 4. When it doesn't answer (it
   is missing, or refuses the sign-in), end with **A new chat** below: after `codex.add` at once; after
   `codex.login`, first ask them to type "done" here, and only if it still doesn't answer then. But when they already came to a new chat for this
   (their message says they've signed in to Early), offer no other. In the app, say once:
   "You're signed in to Early, but this chat still isn't connected. In the app, open Settings, then MCP, find **<serverName>** and press **Authenticate**. Then type "done" here."
   (Hebrew: "‏התחברתם ל־⁦Early⁩, אבל הצ'אט הזה עדיין לא מחובר. באפליקציה פתחו את ⁦Settings⁩, אחר כך ⁦MCP⁩, מצאו את **⁦<serverName>⁩** ולחצו על **⁦Authenticate⁩**. אחר כך כתבו כאן "סיימתי".")
   If `whoami` still doesn't answer after their next "done", say this and stop:
   "Codex isn't connecting to Early in this chat. If this is a Work chat, a Codex chat may work."
   (Hebrew: "‏⁦Codex⁩ לא מצליח להתחבר ל־⁦Early⁩ בצ'אט הזה. אם זה צ'אט ⁦Work⁩, ייתכן שבצ'אט ⁦Codex⁩ זה יעבוד.")
   In a terminal, say that at once in place of the **Authenticate** text, without its second sentence.
4. When the user says it is done, this is still the same sign-in: call `whoami`. What to tell them is **After sign-in** below. When `--backend` returns `signInRequired: true`, also call `begin_download` and pass its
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
   **They say it is done, but `whoami` still doesn't answer** in Claude Code: never repeat the same steps. Say that this chat isn't connected
   yet, and ask them to type `/reload-plugins`, open `/mcp` and tell you what it shows for that server. Connected: they type "done" again.
   Needs sign-in: the browser part didn't finish, so they press the same button there again and wait until the browser says they can come back. Not
   listed, or still no tools after that: use **A new chat**, without "You're signed in" when it was never connected.
   If the host reports that the endpoint was not found (404), Early sign-in is not available yet: say so and stop; without `builtIn`, also run `claude.remove` (Codex: `codex.remove`).

   **A new chat.** Only when this chat can't use the tools. Say "You're signed in. Open a new chat and paste this:" and give one
   block to copy: the command they were running (Codex: `$teamearly:create-company`; Claude Code: `/teamearly:create-company`; for sign-in alone, the `sign-in` one),
   then, in their language, everything they already said for it, and "I've signed in to Early." Leave nothing for them to fill in.
5. If `--backend` reports `storage: "backend"` and a workspace was selected in this conversation
   (never the saved default chosen only for this), bring its company in step as part of this
   sign-in; see
   [Bring the company in step](early-company-sync.md). When that would change anything, ask the one
   question it describes before writing; when nothing differs, do not ask.
   - When `workspace` returns `active.savesInEarly: true` for it, follow **At sign-in** in
     [Work directly in Early](early-direct.md) instead, and ask nothing about its records.
   - With `storage: "backend"` but no workspace selected in this conversation, call `get_company`
     with `ifExists: true`. With no company, there is nothing to bring in step. With one, run local `company list` and, for each
     entry whose `earlyCompanyId` is its `id`, `workspace` with its path and ID.
     - **Kept on this computer:** one whose `workspace` result has none of `savesInEarly`, `continuesInEarly` and `continuesIn`, also
       when `get_company` returns `migratedAt`. Never select, connect, link or update it, don't ask to, and make no other Early call
       about it. Say once "<Company> stays on this computer as it is. If you want to connect it, just ask me." (Hebrew: "‏החברה ⁦<Company>⁩ נשארת במחשב הזה כפי שהיא. כדי לחבר אותה, אפשר פשוט לבקש ממני."; with
       `onlyHere`, only the first sentence), then ask the **Otherwise** question below. Connect it only when they ask: then select it and
       follow this step as for a selected one.
     - Otherwise follow **The team has a company** in step 7 of [Company in Early](early-company.md), without the line it says to the
       user and without asking which company: this sets it up on this computer when it isn't there.
   - In either case never say "nothing in your company was changed" or anything else about what
     sign-in left unchanged.

**After sign-in.** A sign-in is a browser sign-in or the user running the sign-in command, never the
`verify-sign-in` check alone. Each one gets the signed-in line:
"Signed in to TeamEarly as <email>, team <team>, company <Company>."
(Hebrew: "‏התחברתם ל־⁦TeamEarly⁩ עם ⁦<email>⁩, בצוות <team>, בחברה <Company>.")
Take <email> and <team> from a fresh `whoami` and <Company> from `get_company`; with no company, leave the company out.

**In the middle of something else,** such as creating or joining a company or a task, say only that line and carry on.

**Asked for by itself,** never end on the account and team alone. After step 5, reply in this order:
1. The signed-in line.
2. The welcome: run the utility's `welcome-after-sign-in` (no workspace; `language:"he"` in Hebrew) and give a returned `welcome` word for word
   (one that step 5 already returned goes here instead). Leave it out when this chat already showed it.
3. What step 5 says or asks. When it asks something, end there and do 4 after the answer.
4. The one question below that fits, and nothing after it.

- **The team has no company:** "Your team has no company in TeamEarly yet. If your company already uses TeamEarly, ask whoever set it up to invite <email>. Otherwise, what's your company called? I'll set it up with you. If you already have a company on this computer, tell me its name and I'll connect it."
  (Hebrew: "‏לצוות שלכם עדיין אין חברה ב־⁦TeamEarly⁩. אם החברה שלכם כבר משתמשת ב־⁦TeamEarly⁩, בקשו ממי שהקים אותה להזמין את ⁦<email>⁩. אם לא, איך קוראים לחברה? נקים אותה יחד. אם כבר יש לכם חברה במחשב הזה, כתבו לי את שמה ואחבר אותה.")
  For a name in the answer, run local `company list` first. No match: [Manage companies: Create](companies.md#create). A match is
  connected, never created again (ask which, when it's unclear): select it and follow step 5 as for a selected one. Never connect one with an
  `earlyCompanyId` (see **Linked to a different Early company** in [Bring the company in step](early-company-sync.md); giving its name here is not asking to connect it to this account). For one whose
  `workspace` result has `onlyHere`, follow [Move a company to Early](migrate.md) instead.
- **TeamEarly doesn't know yet which person the user is:** ask only that, as **Who you are** in the page step 5 followed says. Then go on below.
- **They are new to the company** (added now, or they picked a person who isn't this computer's own; a yes to "Are you <name>?" about this computer's person is not new):
  "You've joined <Company>. What's your role there?" (Hebrew: "‏הצטרפתם ל־<Company>. מה התפקיד שלכם שם?")
  Skip it when their record has a title. The answer guides this conversation only; don't save it. Then: "What would you like to do first: a task, or hire an AI employee?"
  (Hebrew: "‏מה תרצו לעשות קודם: משימה, או לגייס עובד ⁦AI⁩?")
- **Otherwise:** "What would you like to do next: a task, or hire an AI employee?" (Hebrew: "‏מה תרצו לעשות עכשיו: משימה, או לגייס עובד ⁦AI⁩?")

**status** (read-only): if the server's `whoami` tool is available, call it and report "Signed in as
<email>, team <team>". If it returns an error, say the sign-in is no longer valid and
offer sign-in. Otherwise, in Claude Code, say the plugin is not signed in; in Codex, say that this chat isn't signed in. Then
offer sign-in, never a new chat.

**sign-out**: confirm first. If the server's `sign_out` tool is available, call it to end the
sign-in on Early's side. Then, in Claude Code, do both that apply, in this order: when `claude.get`
finds a server the user added, run `claude.remove`; when `--backend` gives a `claude.logout`, run it, for the built-in connection; in Codex, find the program first (**Which `codex` to run**), run `codex.logout`; if it fails and there is a `codex.logoutFile`, run that. Never run `codex.remove` here: the connection stays, so the next sign-in works in the same chat. Last, run the utility's `forget-sign-in` (no workspace). Report what was done. Say this
computer is signed out only when `sign_out` or a logout or removal here worked (in Codex, `codex.logout`, or `codex.logoutFile` only when it says "Removed OAuth credentials");
otherwise say that it may still be signed in, and they can ask to sign out again. When `sign_out` could not run, also say that
Early's side of the sign-in expires within 30 days.
