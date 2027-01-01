# TeamEarly

Hire and manage AI employees for your company in Claude Code and Codex.

Install in Claude Code:

```
claude plugin marketplace add earlyai/teamearly
claude plugin install teamearly@teamearly
```

Then start a new session and run `/teamearly:create-company`.

Install in Codex:

```
codex plugin marketplace add earlyai/teamearly
codex plugin add teamearly@teamearly
```

Then start a new chat and run `$teamearly:create-company`. In Codex, every command starts with
`$teamearly:` instead of `/teamearly:`. TeamEarly needs Claude Code 2.1.186 or newer, or Codex 0.142 or newer.

Codex asks once whether TeamEarly may work outside its sandbox, which it needs to reach Early. Choose
the option to not ask again; it asks again after an update. Codex has to be allowed to edit files in
the folder you work in.

TeamEarly needs your Early account. Creating your company takes you through signing in, or creating an
account, and then goes on. If your team already has a company, you join it. Roles, workflows and
templates come from Early once you are signed in.

To learn more, run `/teamearly:coach` (Codex: `$teamearly:coach`).
