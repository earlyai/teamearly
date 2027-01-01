# Create a company in Early

Only when `--backend` returns `startsInEarly: true` and the user creates or adds a company. The one exception: they **explicitly** ask for a
company that stays on their computer ("local", "only on my computer", "don't put it in Early"). Then follow [Manage companies: Create](companies.md#create)
with `local: true`, also while signed in, and make no Early call for it. Naming a folder, being signed out or being in a hurry is not such a request.

**Words.** There is one way to have a company. Never say that there are two, never ask where to keep the company itself, and never mention a folder or this computer (except for the company folder, as step 3 says), a copy,
access, a token or an ID. Say that the company is created only after `saved`.

1. **Signed out** (no `get_company` tool, or it says to sign in): create nothing. Say "To create <company>, sign in to Early first." (without a name yet, "your company") and in the same reply start **sign-in** in
   [Connect to your Early account](early-account.md), without asking whether to. Once they are signed in, go on from step 2 by yourself, with the details they gave. Never offer or make a local company instead.
2. **Look first.** Call `whoami`, then `get_company` with `ifExists: true`.
   - No company, or a placeholder from before: go on. First ask the question about archived companies in step 7 of [Company in Early](early-company.md), when there are any.
   - The team has a company: follow **The team has a company** in that step 7.
3. **Preview** with `company` `{action:"add", name, ownerName, timeZone?, language?, outcomesFolder?}` and no `path`. Ask for everything that is `missing` in one message, before you show the setup. For `outcomesFolder`,
   ask this, word for word (translated when they write in another language), with "your" for "<company>'s" until you know the name:

   > Where should <company>'s company folder be? The outcomes of all its departments will be kept there. **To work with others, it must be in a drive you all share**, such as Google Drive or OneDrive. Otherwise only you can open the files.

   Offer each `place` in `outcomesFolders` as a choice, then "Another folder" and "Only on this computer", and explain no more. Always ask it, also when they already gave both names, unless they already said where. Never answer it for them.
   When they answer the rest but not this, ask it once more; still no answer means "Only on this computer".
   - **A `place`:** pass its `root`, and its `create`, as `outcomesFolder` `{root, driveRoot?, create?}`. Without a `root` (the name wasn't known yet), preview again with the name first, and take the one in the same place.
   - **Another folder:** get its absolute path, and pass `create:true` only when it isn't there and they want it made. For `needs-drive-root` and what to say about `notes`, follow [Choose the folder](shared-outcomes.md#choose-the-folder).
   - **"Only on this computer":** pass `outcomesFolder:false`; the preview suggests a folder in their Documents. When they want another one, pass `{onlyHere:true, root, create?}` instead. It is a good answer: never argue or warn again.

   Then preview again with their answers, pass the same `outcomesFolder` in every later run, with the `address` that the preview shows in it, if any, and ask before saving, as [Manage companies: Create](companies.md#create) says. Show the name, the owner and one line for the company folder:
   "Company folder: <place>", with "(a new folder)" for `isNew`, also for one only on this computer; then a short line for each of `drafts-visible`, `personal-area` and `check-shared` ("Check that this folder is shared with your team.") in `notes`,
   and for an `address` "Check that this opens the same folder: <link>", with the address as a link.
   It is the root for the whole company, not a place for one kind of file, but never say that everything is there. Show no other folder. The question also says that everyone on their
   Early team will get this company, and that the signed-in account owns it.
4. **After the yes** in their next message, run the same command with `--confirm`, the preview's `reviewToken` and `account` (the email from `whoami`). When `create_company` takes
   `replacesCompanyId` and the team has archived companies, add it with the `id` of the one archived last. Then do what the result says, quietly:
   - `needs-early`: make its `call` with exactly its `arguments`, then run the command again with the returned `id` as `companyId`.
     For a placeholder, make these calls instead, in this order, and leave out what `get_company` shows is done: `update_company` with `owner: "me"` when it has no owner,
     `finish_migration` with its `id` as `companyId` and `withoutFolder: true` when it has no `migratedAt`, and `update_company` with the name and time zone last, so that it stays a placeholder until then.
   - `needs-access`: make its `call`, then run the command again with the `token` too, passed as **Early's single-use tokens** in the main skill says.
   - `saved`: the company is ready. Make its `call`, select it with `workspace-use` (its `workspace`, or without one its `company.id` as `--company-id`), and from now on follow [Work directly in Early](early-direct.md). The same `token` still works there.
     With `outcomesFolder` `not-connected`, say that the company is ready but its company folder isn't connected, with the `reason` in plain words, and offer to choose the folder again.
5. **Then** reply as [Manage companies: Create](companies.md#create) says after saving, with `webUrl` as the dashboard link.

**`company_exists` or `name_in_use`.** Nothing new was created. Read `get_company` again. When it has the approved name, `migratedAt` and the signed-in email as its owner, an earlier try got this far: go on with its `id` as `companyId`, without another
question, except the one about the company folder in step 3 when they never answered it. Otherwise somebody else's company is there: follow **The team has a company** in step 7, or for `name_in_use` ask what to call this one.

**It stopped.** Say "Setting up <company> didn't finish." with the reason in plain words, and offer to try again. The same command goes on where it stopped and never makes a second
company or owner. Never make a local company instead.

**`unfinished`** from `open-from-early`: creating this company stopped before it was ready. With `yours: true`, ask "Setting up <company> didn't finish. Finish it now?", and what name
the team should see for them when you don't know it. Then preview it as step 3 says, with Early's name for the company and its question about the company folder; after their yes, go on from step 4 with its `id` as `companyId`.
Otherwise say "<owner> is still setting up <company>. Once they finish, I can open it for you."
