# The team's shared outcomes folder

A team can keep its outcomes in one folder of a drive that everyone syncs, such as Google Drive. Early
knows where the folder is in the drive; each person says once where that drive is on their computer.
Checking and connecting send nothing to Early, so they need no `earlyAccess`; choosing the folder does. Working files never go to the company's folder; a department's
own folder also keeps the working files of the person who chose it.

**Words.** Say "the outcomes folder" and the drive's name. Never mention an ID file, a storage, a binding or an operation.

## When to check

- **A company was just opened on this computer:** `outcomes-folder` with `{"action":"check"}`, before you say that the company is ready.
- **Before `start-task`:** the same with `contributorIds`, the AI employees in the plan. One answer about where the drive starts often covers every department in it; otherwise ask about each folder that still isn't `connected`.
- **After `start-task` and `resume-task`:** `outcomeFolders` in the result lists what still needs an answer. Don't repeat a question that was skipped in this conversation.

Ask only about a folder that isn't `connected`. When nothing is returned, say nothing about folders.

| `state` | What to do |
| --- | --- |
| `needs-folder` with a `path` | Ask "Outcomes for <company or department> are in <driveName>, in "<path>". Where is your <driveName> on this computer?" Offer each `suggestions` root as a choice, another folder, and "Skip" |
| `needs-folder` without a `path` | Ask "Outcomes for <department> are in a shared folder called <name>. Where is that folder on this computer?" with "Skip" |
| `folder-missing` | Say "I can't find "<path>". Check that <driveName> is running, or ask <owner> for access." (without a `path`, the folder's name). Offer to pick the folder, and "Skip" |
| `folder-moved` | Ask "Your team now keeps outcomes in "<path>" in <driveName>. Where is that folder on this computer? If it isn't there yet, your drive may still be syncing." Offer to pick the folder, and "Skip". `folder` is the one used until now: connect it only when the user says that it is still the team's folder |
| `confirm-folder` | Ask "Your team's outcomes folder is "<path>" in <driveName>. This computer uses <folder>. Is that still your team's folder, and not an older copy?" Offer "Yes", another folder, and "Skip". After a yes, connect it as `folder`. Never answer for the user |
| Any of these with `onlyHere: true` | This company's outcomes stay on this computer. Ask "Where should I keep the outcomes on this computer?" and offer `suggested.root` first, then another folder. Connect the answer as `folder`, with `create: true` only when it isn't there yet. For `folder-missing`, first say that `folder` isn't there and ask whether they moved it. Never offer "Skip" when an outcome has to be saved |
| `disconnected` | The user turned it off here. Don't ask before a task. Offer to connect it only when an outcome has to be saved or opened |

"Skip" is always a choice, and the task goes on without the folder.

**`addLink: true`** comes with every check, for the person who may change that folder, until they answer. Ask about each folder at most once in a conversation, however many checks return it: "Do you want teammates to open outcomes in <driveName> from Early's website? I'd save the web address of <company or department>'s outcomes folder." with "Yes" and "Skip". After a yes, choose the same folder again at its `root`, as below: the saved address ends the question.
After "Skip", also when they said yes and then skip the address, save nothing else and run `outcomes-folder` with `--confirm` and `{"action":"skip-link","storageId":"<from the check>"}`. It is never asked again for that folder on this computer. Never run it when they didn't answer.

## Choose the folder

When the user asks to have a shared folder for the company's outcomes, or to change it or turn it off. A new company is asked about it once, as [Create a company in Early](early-create.md) says; don't propose one at any other time, unless a result says so. Any drive that the whole team syncs works.
The company's folder can be changed by its owner or a team admin. For one department's own folder, follow [Outcome storage](department.md#outcome-storage).

1. Get the absolute path of an existing folder. Never create one unless the user asks.
2. Preview: `outcomes-folder` with `{"action":"set","root":"<folder>"}`, or `{"action":"off"}`. **`needs-drive-root`:** ask "Where does your team's drive start on this computer?" and preview again with `driveRoot`.
   It is the folder that every teammate has too, such as "Shared drives/Marketing" or a synced library, never their own user folder.
   **`askAddress: true`:** the folder's address on the web wasn't found here. Ask once, before you show the preview: "To let teammates open this folder from Early, open it in your browser and paste its address here." with "Skip". Preview again with the answer as `address`, exactly as pasted; when it is refused, say why and ask for it once more. After "Skip", go on with the preview you have, and once the folder is saved run `skip-link` with its `storageId`, as for `addLink`.
3. Show `after.path` in `after.driveName` and, when there is one, what it replaces (`before`). Show `after.address`, when there is one, as a link to open: "Check that this opens the same folder: <link>". It is saved with the same approval, gives nobody access by itself, and lets the team open the folder from Early's website. When it opens another folder, ask for the right address as for `askAddress`, or pass `address: null` to save none. Say what `notes` names, one short line each:
   - `whole-team`: this changes where outcomes go for the whole team.
   - `drafts-visible`: everyone who has access to this folder can see drafts too.
   - `files-stay`: outcomes that are already saved stay in the old folder, and still open from there.
   - `personal-area`: this folder is in the user's own area of the drive. Teammates can use it only if it is shared with them.
   - `teammates-not-asked`: the team already has this path, so teammates aren't asked again. If this is the same folder, that is fine. If it is a new copy in another drive, their outcomes still go to the old one: suggest another name for the new folder first. If the user goes on, each teammate has to connect it.
4. End with one question. After a yes in their next message, run the same with `reviewToken`, `--confirm` and `earlyAccess`, as [Work directly in Early](early-direct.md) says for every change.

Approved outcomes are in a folder for each department, directly in the company folder; drafts and versions are in `early-teams`, which nobody should change. Outcomes that were there before stay where they are and still open.
People can keep their own files in a department's folder: TeamEarly never changes them.

When the team moved or renamed its folder, choose it again at its new path: it stays the same folder. Teammates with only one drive of that kind mostly follow by themselves, and the others are asked once. Until they answer, nothing is saved in the old one. Only a move to the same path in another drive isn't noticed: see `teammates-not-asked`.
After it is turned off, new outcomes stay on each person's computer, and teammates can't open their files. Say so before the question.

## Connect it

The user's answer is the approval. Run `outcomes-folder` with `--confirm` and
`{"action":"connect","storageId":"<from the check>","driveRoot":"<where their drive starts>"}`, or with `folder` instead of
`driveRoot` when they picked the shared folder itself. It checks that the folder is the right one, and changes only this computer.

- **`connected`:** say so in one line, with the names in `alsoConnected`, and go on. With `readOnly`, add that they can open outcomes there but not save any, and need permission to edit the folder.
- **`found-elsewhere`:** nothing changed yet. It can be the same folder under another path, or an old copy. Show `folder` and ask "Is this the folder your team uses?" After a yes, connect it as `folder`.
- **"I can't find …":** the folder can have another path for this person. Ask them to pick the folder itself, and pass it as `folder`.
- **"There is no folder at …":** check the path with the user.
- **"This folder isn't …":** it is another folder. Ask for the one that was chosen for the team, not one above or inside it, and whether the drive has finished syncing. Never create or edit a file there to get past this.

To stop using it on this computer, when the user asks: `{"action":"disconnect","storageId":"…"}` with `--confirm`. Files that are there stay there.

## Save an outcome

Before the first draft is saved, ask again when the folder was skipped. `save-output` chooses the place itself: the department's shared folder, then the company's.

**"Nothing was saved: … isn't connected on this computer."** Nothing reached Early or any folder. Ask once, with these choices: connect the folder, or keep this outcome on this
computer. After the first, connect it and run the same command again. After the second, run it again with `keepHere: true`; say that teammates will see its record but can't open its
files, and that its later versions stay on this computer too. Never choose `keepHere` for the user.

**"Nothing was saved: choose a folder on this computer …"** Ask as for `onlyHere` above, connect the answer and run the same command again.

**"Nothing was saved: … takes no files from this computer."** The user can only read the folder. Say so, and that <owner> can give them permission to edit it; or, for a new outcome, keep it on this computer as above.

**An approval or another command says that the folder isn't connected on this computer, or takes no files from it:** nothing changed. Connect it, or get permission to edit it, then run the same command again. A teammate who can edit the folder can approve instead.

**The same from `update-outcome`, or for a new version:** connect the folder first, then preview again. That version can't be kept elsewhere, because it belongs with the earlier ones.

Everyone who has access to the folder can see drafts in it. Say so once, when a user connects it.

## Open a teammate's outcome

When its folder isn't connected, offer to connect it. When `fileProblems` names a file, say its `message` as it is. A file that hasn't arrived may still be syncing: never say that it was deleted.
