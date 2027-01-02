import { outcomeGroup, outcomeGroups } from './outcome-groups.mjs';
import { taskSession, attachTaskSession } from './task-sessions.mjs';
import {migrateWorkflowTypes, workflowContent} from './workflow-types.mjs';
import { configureAssistant } from './assistant-setup.mjs';
import {companyOperation, companyReviewToken, companyPreviewNext, companySavedNext, requireReviewedCompany, withCompanyConfigLock, eligibleWelcome, welcomeAfterSignIn, onboardingHandoff} from './company-registry.mjs';
import {configFile,fileMessage,isWithoutFolder,heldRefusal,fileState,nameFolders,revisionFileAccess,configureOutcomeStorage,outcomeLocationsPlan,outcomeStorageLocations,outcomeStorageSettings,recordOutcomeLocations,outputContentStore,prepareOutputFiles,saveOutputBundle,previousWorkspaceOf} from './outcome-storage.mjs';
import { authorshipOf, isoTime, stampChangedRecords, stampRecord, nextRecordMetadata } from './record-metadata.mjs';
import { choiceTime, outcomeListing, recordVisible, updateTaskListings, VISIBILITY_FILE, visibilityFile, withCarriedVisibility, withListing, withQuietChange } from './outcome-visibility.mjs';
import { hiddenMeeting, isMeetingStep, meetingOperation, meetingRecords, meetingReporting, MEETING_RESULT, MEETING_RESULT_TEXT, readMeetings, REFUSED_MEETING, requireMeetingsNotTold, meetingSnapshot, repairMeeting, readMeetingWorkflow } from './meetings.mjs';
import { disk as fs, finishedWork, holdInMemory, inMemory, keepInMemory, letGo, looksFor, onlyLoaded, readable, requireLoaded, saved as recordsSaved, taskIndex, textsHere } from './memory.mjs';
import { companyIdAt, companySettings, companyWithoutFolder, placeOf, withoutPlaces } from './company-settings.mjs';
import { connectLocal } from './this-computer.mjs';
import { coach } from './coach.mjs';
import { handOver, takeHandedOver } from './hand-over.mjs';
import { hasTaskFolder, noteTaskFiles, noteTaskSummary, tidyTaskFolders, useTaskFolder } from './task-files.mjs';
import { companyInMemory, firstGuess, memoryFile, requirePlace, runLoading } from './load-company.mjs';
import { assistantProfile, assistantPlaybooks, unknownWorkflowMessage } from './personal-assistant.mjs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { buildInfo, codexNotice, updatePlan, withCodexProgram } from './updates.mjs';
import { TALENT_POOL_DOWNLOAD_MAX, pluginVersion, checkedManifest, frontMatter, downloadedManifests, downloadedReleases, keepManifest, keptManifest, finishRelease, incomingDir, isRelease, pendingEntries, readCachedRelease, recordWithdrawn, resolveTalentPool, stageDownload, talentPoolCacheRoot, talentPoolRoleList, firstJobOf, talentPoolStatus, talentPoolForRole, talentPoolWithRole } from './talent-pool.mjs';
import { distribution, pluginUpgradeCommands, pluginUpgradeFollowUp, requireDashboardUpgrade, writeDashboard } from './dashboard.mjs';
import { readTaskContext } from './task-context.mjs';
import { departmentBriefStatus, onboard } from './onboarding.mjs';
import { departmentTopicRequired } from './department-topics.mjs';
import { configureDepartmentStorage, departmentKnowledgeStorage, departmentStorage, knowledgeBriefStatus, recordDepartmentCatalog, requireDepartmentHead } from './department-knowledge.mjs';
import { departmentBriefPath, departments, departmentTeamId, leadershipSeat, withHierarchy, migrateOrganization, organizationPaths, refreshTeamReadmes } from './organization.mjs';
import { absolute, blockedFolder, digest, id, json, key, newFolder, readConfig, replaceFile, requireThat, saveCount, stage, staging, store, text, writeAll } from './store.mjs';
import { aiNameClash, aiNameKey, configurePersona, currentPersona, companyWorkflows, dashboardWorkflowIds, leftoverOnboardingIds, onboardingStarter, pendingWorkflowRecords, PersonaConfigError, personaBaseline, personaRepository, personaView, showsNewHire, showsOnboard, leaderOpening, workflowIndex, workflowSummary } from './persona-config.mjs';
import { backendConnection, createdInEarly, heldInMemory, keptInEarly, makesCopies, seenOnWeb, worksDirectly } from './backend.mjs';
import { createCall, finishInEarly } from './create-in-early.mjs';
import { NEW_ID, OLD_ID, pluginId } from './plugin-id.mjs';
import { forgetAccess, keptAccess } from './kept-access.mjs';
import { forgetSignIn, recordSignIn, requireSignIn } from './sign-in-gate.mjs';
import { BRIEF_MAX_BYTES, briefCategoriesProblem, knowledgeCategoriesProblem, knowledgeStorageLabelProblem, normalizedName, outcomeStorageProblem, DEPARTMENT_NAME_MAX_LENGTH, DEPARTMENT_PURPOSE_MAX_LENGTH, EMPLOYEE_NAME_MAX_LENGTH, EMPLOYEE_RESPONSIBILITIES_MAX_LENGTH, EMPLOYEE_ROLE_MAX_LENGTH, HEAD_TITLE_MAX_LENGTH, PERSON_NAME_MAX_LENGTH, PERSON_TITLE_MAX_LENGTH, DOCUMENT_CONTENT_MAX_LENGTH as EARLY_DOCUMENT_MAX_LENGTH, DOCUMENT_EVENT_BATCH_MAX, WORKFLOW_SUMMARY_MAX_LENGTH, departmentProblem, documentEventProblem, documentProblem, employeeProblem, generatedHeadTitle, headProblem, lineProblem, personProblem, refuse, textProblem, topicLineProblem } from './early-limits.mjs';
import { AUTHORSHIP_FIELDS, documentDigest, documentLinkKey, DOCUMENT_KINDS, recordedAuthorship, earlyKeepsReplacedDefaults, earlyKeepsSummaries, earlyKeepsWorkflowFields, earlyKeepsWorkflowSource, hireDocuments, packBatch, postDocuments, uploadRecord, uploadUrl } from './employee-documents.mjs';
import { earlyEventDigests, earlyEventKeys, eventBatches, eventKeysDigest, hireDocumentEvents, sameEvents } from './document-events.mjs';
import { normalizeWorkspaceTimeZone } from './dashboard-dates.mjs';
import { downloadWithLists, LIST_INPUTS, wantsTeamLists, withTeamLists } from './team-lists.mjs';
import { packTaskBatch, TOO_BIG, postTasks, postWithToken, taskSyncOperation, taskTitle, tasksUploadUrl } from './task-sync.mjs';
import { attempt, checkedDownload, dashboardChoices, documentItemKey, DOWNLOAD_PATH, downloadRequest, earlyUrl, localOutput, outputEntries, outputLink, outputSyncOperation, outputTitle, OUTPUTS_UPLOAD_PATH, validLink } from './output-sync.mjs';
import { lockedRecords, migratePreview, readCompany, withoutLocked } from './migrate.mjs';
import { REMOVED_GUIDANCE_DIGEST, savedChanges } from './employee-history.mjs';
import { alreadyOpen, movedTo, openCompany, openFromEarly, sharedFolder, signedInAs } from './migrate-open.mjs';
import { DIRECT_OPERATIONS, finishSaves, onlyIds, operationName, OUTCOME_FOLDER, saveDirectly, unfinishedChoices } from './direct.mjs';
import { copyFile, folderFeature, refreshAccess, refreshCompany, saveRefreshedTeam, sendUnsent } from './refresh.mjs';
import { companyRecords, downloadLists, withoutCutText, KEY_HEADER, migrationFile, readMigration, RECORDS_PATH, saveMigration, startMigration, uploadCompany } from './migrate-upload.mjs';
import { broughtInRevision, earlyChange, earlyDocumentFields, earlyDocumentForm, earlyId, earlyMetadata, earlyWorkflowVersion, managersAfterImport, savedInEarly } from './team-import.mjs';
import { embedLegacyReportImages, legacyOutcomeFile } from './outcome-exports.mjs';
import { isWorkingOutput } from './output-kind.mjs';
import { folderChanges, isWaiting, waitsForId, withFolder } from './outcome-folder.mjs';
import { folderWaitsAt, forgetFolder, foldersToTell, rememberFolder } from './placements.mjs';
import { automaticSummary, outcomeSummaryFields, outcomeSummaryNeeded } from './outcome-summary.mjs';
import { earlierOutcome, recentHistory, sameOutcome, withOutcomeHistory } from './outcome-history.mjs';
import { checkReviewed, checkUpdatable, outcomeUpdatePreview, updatedSummary, updateOutcomeArgs, versionStep } from './update-outcome.mjs';
import { findTaskArgs, findTasks, fromIndex } from './find-task.mjs';
import { backfillOutcome, withBackfilledOutcome } from './outcome-backfill.mjs';
import { connectChosen, connectKnown, destination, foldersToConnect, outcomesFolder, requireEditable,requireFolder } from './outcome-connect.mjs';
import { isMovedPlace } from './moved-folder.mjs';
import { earlierCopyOf, leaveCopy, onlyIn, removeCopy } from './earlier-copy.mjs';
import { chooseCompanyFolder, folderSaved, makeFolder, prepareFolder, REFUSED_PLACE } from './company-folder.mjs';
import { defaultFolder, newOutcomeLocation, outcomeLocationPreview, outcomePlacement, placeLater, placeOutcomes, resultFiles, withoutPaths } from './outcomes-folder.mjs';

const operations = {
  company: '{action:list|add|join|use|open, selector? (company ID or unique name), path? (absolute), companyId? and humanId? (join, for a company that has no folder here: who uses it on this computer), name?, ownerName?, timeZone?, makeDefault?, replacePath?, reviewToken? (add: from its preview)} manage local companies; list gives the earlyCompanyId of each company (null when not linked). add/join/use preview first, save with --confirm. use affects new sessions only; open returns a dashboard URL or personal launcher. When --backend gives startsInEarly: true, add takes no path and creates the company in Early. With --confirm it also takes account (the signed-in email from whoami; required with companyId), oneMore? (true: one more company, for an Early admin), replacesCompanyId?, companyId? (the id of the company once Early has it) and token? (never shown; pass the data with --data -), and returns {status: needs-early or needs-access, call}: make that call and run the same command again with its id as companyId, or its token. Safe to run again after an interruption. saved returns {company, workspace, owner, call (link_person, made next), webUrl}. There, only local: true (the user asked for a company kept only on this computer) or existing (the id of a company the team already has in Early, which get_company returns without migratedAt; the new company here is linked to it) adds one in a folder, with path. A company in Early takes outcomesFolder: {root, driveRoot?, create? (true: make the folder after the approval), address? (exactly as the preview shows it, to save it too)} for a folder that the team shares, or false for only on this computer. While it is left out, a preview has it in missing, with outcomesFolders [{place, root, create?}] to offer: ask the user',
  'repair-meeting': '{meetingId,expectedRevision,hireId,playbookId,processedDate,timezone,provenance} explicitly confirmed historical attribution, not analysis approval',
  'save-meeting': '{intent:"analysis"|"metadata", meetingId?, expectedRevision?, meeting:{sourceKey, authority, metadata?|crm?, taskId?, stepId?, contributorId?, analysis}} analysis always requires attribution, even for unchanged findings. In a company in Early also participants (as meeting-access returned them, required for a new one) and sharedWithCompany? (false unless given), and never a transcript or notes',
  'meeting-source': '{sourceKey} In a company in Early: {input}, which stands for this meeting in the inputs of the step that analyzes it, and meeting ({meetingId, revision} when it is saved and you can see it, or null)',
  'meeting-access': '{meetingId?, participants? (person IDs), sharedWithCompany?} In a company in Early: who sees a meeting, before and after this change, with the account of each, and participants to pass on after the user\'s yes. Show it before save-meeting and share-meeting',
  'share-meeting': '{meetingId, participants? (as meeting-access returned them), sharedWithCompany?} In a company in Early: change who sees a meeting, after meeting-access and the user\'s yes',
  'meetings-for-owner': 'In a company in Early, for its owner only: the meetings that the owner can\'t open, as {meetingId, savedBy, savedAt} and nothing else, so that one can be deleted, such as after its people left',
  'delete-meeting': '{meetingId, expectedRevision, or savedAt for one from meetings-for-owner} In a company in Early: delete a meeting for good, for everyone. Ask first, and say that it can\'t be undone',
  'meeting-workflow': 'Read the company meeting workflow mode and categories, with createdAt, createdBy, updatedBy and changedAt (as people-sync-state lists them; null while not configured), sha256 (of JSON [mode, [[id, label, functionKey or ""], ...]]; null while not configured), early (the Early revision it last matched, or null) and unsendable (why Early would refuse them) when that applies',
  'configure-meeting-workflow': '{mode: disabled|summary-only|tracking, categories?:[{id,label (one line, at most 120 characters),functionKey? (a department key)}] (at most 50)} save the approved workflow and taxonomy',
  'import-meeting-settings': '{mode, categories:[{id,label,functionKey}], earlyRevision, sha256 (Early\'s), reviewToken?} preview bringing in Early\'s meeting settings exactly as Early returned them; save the reviewed preview with --confirm. Refused if it drops a category saved meetings use or names a department this workspace lacks',
  'mark-meeting-settings-synced': '{earlyRevision, sha256, earlySha256} record that the meeting settings match that Early revision (sha256 from meeting-workflow and Early\'s, which must be equal)',
  'list-meeting-actions': '{categoryId} read grouped proposed needs and source references from the compact category index',
  'list-meetings': 'List saved meeting records',
  'show-meeting': '{meetingId} read a saved meeting and complete analysis',
  workspace: 'Show the active workspace and saved default; active.createdAt is the company\'s creation time to send to Early (null when not recorded or only estimated); active.savesInEarly (true) says that Early keeps this company and every change is saved there first. Without active.path the company has no folder on this computer: pass only --company-id for it; active.savesMeetings (false) says that a meeting of it can\'t be saved yet',
  'workspace-use': 'Validate a workspace for use in this session (does not save a default)',
  'workspace-set-default': 'Save the workspace as the default for new sessions',
  'create-company': '{name, ownerName, timeZone?, makeDefault?, reviewToken?} with a new --workspace path. Preview it first; save the approved preview with its reviewToken and --confirm',
  'workspace-timezone': '{timeZone?, reviewToken?, timeZoneSetAt?} view or preview the company reporting time zone. Save the reviewed value with --confirm; it records when it was set (timeZoneSetAt copies a newer setting from Early)',
  'rename-company': '{name, reviewToken?, renamedAt?, earlyCompanyId?} preview the new company name, then save it with --confirm; a company in Early needs the reviewToken of the preview. It records when; renamedAt (ISO 8601 UTC) copies a newer name from Early; earlyCompanyId links the workspace to its Early company once (null removes the link, after the user approves). Its ID and records stay the same',
  'add-person': '{name, approverId? (the person who adds them; by default the one who uses this computer, and a newcomer adds themselves)} add a person who has no seat to the company, such as someone who just joined the team. Returns {status: saved or already-there, person: {id, name}}; already-there is the person who has that name',
  'link-owner': '{email} record the Early account (email) of the company owner; null removes it. The owner and every other record stay the same',
  'read-context': '{scope:company|department, functionKey?, full?, categories?} defaults to index only; full:true explicitly assembles all categories and lists the brief\'s createdAt, createdBy, updatedBy and changedAt (each null when not recorded; createdAt also when only estimated; not part of its sha256); categories:true (with full) also lists its category index as Early keeps it (null without one): [{key, title, summary, status, group, required, revision, bytes, sha256}], not part of its sha256',
  'migrate-preview': 'What moving this company from its folder to Early would do; reads only, and sends nothing: {company: {id, name, connected (already linked to an Early company), alreadyInEarly? (true: it already opens from Early, so there is nothing to move)}, moves (how many of each kind Early would take), refused: [{kind, name, id, reason}] (records Early would refuse), partly: [{kind, name, without, reason}] (records that would move without one part), stays (what is kept only in the folder: outcome files, meetings, knowledge files, earlier brief topics, briefs in separate storage and otherFiles, which are not records of this company; meetings is null when their file could not be read)}. What belongs to a refused department or AI employee does not move and is not counted. Takes no fields',
  'migrate-start': '{asNew? (true: move this folder as a company of its own, not as the one it is linked to or was copied from), separate? (true: one more company, for an Early admin, also from a folder linked to one they have), name? (what to call the new company, when they have one with this folder\'s name), account? (the signed-in email from whoami; kept only as a digest), approved? (true: the user just said yes to the move), moved? (true: get_company returns migratedAt for the company this folder is linked to, so a teammate moved it), archived? (true: the company this folder is linked to, or that an earlier run of this move made, is archived: it stays so, and the folder moves as a new company), refused? (the sourceCompanyId of the call Early just answered with company_archived: the move starts over as a new company)} prepares moving this company to Early, or continuing a move that stopped; refused for a folder linked to a company in Early, unless with moved, archived, separate or asNew; changes only this computer\'s own settings, never the company folder. Returns {say? (what to tell the user before the call), company: {id, name}, startedHere (this account already approved this move here, or this computer started it), confirmCompany (true: the folder is linked to an Early company this move has not used yet, so ask whether to add its records there before making the call), call: {tool, arguments} (the Early tool to call next, exactly as given)}',
  'migrate-upload': '{token (from start_migration or begin_company_access; never shown; pass the data with --data -), companyId (the Early company it named), keep? ("early" or "folder": which version stays when a record changed both here and in Early, once the user chose)} sends every record Early lacks, with its ID, authors, dates and links, then checks each one against Early\'s own list. The folder is not changed. Safe to run again after an interruption: it sends only what is still missing. Returns {status, company, sent, alreadyInEarly, keptEarlys: [{kind, name, id}] (changed only in Early, which stays), refused: [{kind, name, id, reason}], partly and stays (as migrate-preview), missing: [{kind, name, id, reason}], call? (the Early tool to call next)}. status: choose (nothing was sent: differs lists what changed both here and in Early; ask which to keep, then run it with keep), incomplete (run it again), finished-except (everything but refused is in Early; show those and ask before making the call), finished (make the call)',
  'bookkeeping-gaps': '{token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads Early\'s department, head, person, AI employee, document and department brief lists itself; any of them passed is used as given, company? (get_company), departments? (list_departments), heads? (list_department_heads), people? (list_people), employees? (list_employees), documents? (list_employee_documents), meetingSettings? (get_meeting_settings), companyBrief? (get_company_brief), departmentBriefs? (list_department_briefs)} each exactly as Early returned it; reads only. Returns count, topicLists and, per kind, each record Early has with the same sha256 but missing a creation time or author the workspace recorded (a field Early shows as null), or for a head a different holderKey: company {createdAt}, departments and heads [{functionKey, baseRevision, fields}], people [{person, baseRevision, fields}], employees [{employee, baseRevision, fields}], documents [{employee, kind, key, baseRevision, fields}], meetingSettings {baseRevision, fields} or null, briefs [{scope, functionKey?, baseRevision, sha256, fields}] (fields may include categories: Early has the brief\'s text but no topic list or a different one; topicLists counts those briefs, and count leaves out a brief whose only gap that is; a department\'s fields may include knowledgeStorage: Early\'s differs from the one department sync-state lists, also counted in topicLists and not in count). Send each once more with that baseRevision; Early fills them in without a new revision. outcomeLocations [{functionKey, new?, outcomeStorage}] names each department with outcome storage location changes of this workspace\'s own that Early does not have yet (a new location, a renamed one, or a default chosen here), with the list to pass as outcomeStorage in any save_department for it (Early\'s order and names with those changes; new: Early does not have the department yet); a department whose values are the same is also in departments with the field outcomeStorage, not counted in count or topicLists. outcomeLocationsToRecord [functionKey] names departments whose locations only this workspace\'s copy must take from Early (department mark-outcome-locations-synced; no question). Tasks and outputs are never named: Early fills them from their own records',
  'migrate-open': '{token (from start_migration or begin_company_access; never shown; pass the data with --data -), companyId (the Early company it named), accept? (true: open it although the records in differs can\'t come in, once the user chose)} opens the moved company from Early, after migrate-upload finished and its call was made. It gets no folder of its own on this computer: from then on pass only its company.id as --company-id. The records in the old folder are only read from then on, and new outcomes go in that folder. Returns {status, company, previousWorkspace (the old folder, where files that are not in Early stay), outcomesFolder? ({status: connected or not-connected, reason?}, for a folder in a drive that the team shares: whether it is the team\'s folder for outcomes now), webUrl, differs: [{kind, name, id, reason}]}. status: opened, already-open (nothing was changed), choose (nothing was opened: show differs and ask)',
  'remove-earlier-copy': 'Removes the folder that an earlier TeamEarly kept for a company that is only in Early now (workspace returns it as active.earlierCopy). Takes no fields. Without --confirm it returns {status: preview, folder}: ask the user, and run it with --confirm only after a yes. Refused, with nothing removed, while something is only in that folder, when it was changed since, or when a folder in it is still used',
  'refresh-from-early': '{token? (from begin_company_access; never shown; pass the data with --data -), keep?, accept?, account? (the signed-in email from whoami)} brings what this computer has of a company kept in Early in step with Early, which holds its records: it never merges. Only before the first refresh of a company that was kept in step by the sync does it send what changed here and is not in Early yet: {status: choose, differs} means nothing changed because these changed on both sides (ask, then pass keep: early or folder), and {status: unsent, unsent} that Early did not take these (fix them, or pass accept: true to have Early\'s version replace them). Without a token it returns {status: needs-access, call: {tool, arguments}} (the Early tool to call first, exactly as given). Returns {status, updated (how many records changed), differs: [{kind, name, id, reason}] (not the same as in Early yet; tried again next time), earlier?: [{operation, status}] (changes whose answer from Early had got lost: saved, with their files now here too, not-saved, or unknown: still not answered, tried again next time), listing?: [{name, visible, status, reason?}] (outcomes hidden or added back with the dashboard\'s buttons, now saved in Early, not-saved, unknown: not answered yet, settled next time, or replaced: a teammate has since chosen the opposite, which stays), you? (with account: {person: {person, name} or null, people?: everyone without an account}), continuesInEarly? and earlierCopy? ({path, onlyThere}: the folder that an earlier TeamEarly kept for this company isn\'t used any more, so pass only continuesInEarly as --company-id from now on; onlyThere is what is only in that folder, {} when nothing is), outcomesFolder? (as migrate-open)}. status: refreshed or current (nothing had changed)',
  'migrate-context': '{scope:company|department, functionKey?, actorId?, reviewToken?} preview splitting existing context without changing its text; commit with reviewToken and --confirm',
  'preview-context': '{scope, functionKey?, edits:[{after}|{before,after}|{before,delete:true}]} preview exact edits',
  'open-from-early': '{companyId (the id from get_company), account? (the signed-in email from whoami), owner? (only after choose-owner: the ID of the person the user named), path? (absolute; a new private folder, else TeamEarly/<name> in the user\'s Documents folder), language? (he), token? (from begin_company_access; never shown; pass the data with --data -)} opens a company that is kept in Early (get_company returns migratedAt) on a computer that does not have it; takes no --workspace. Creates nothing in Early. {status: needs-access, call}: make that call and run this again with its token, which then also works as the company\'s access. {status: choose-owner, owner (their name in Early), people}: nothing was opened, because Early\'s records don\'t tell which person the owner is; ask, then run it again with owner. {status: unfinished, company: {name}, owner, yours}: creating it stopped before its owner was saved, and nothing was opened; when yours is true, company add with its id as companyId finishes it. {status: opened, workspace, company: {id, name}, person: {person, name} (who the account is) or null, people? (while person is null: those without an account), differs} also makes it the default when it is the first company here. already-open: it is on this computer, in workspace',
  'save-context': '{scope, functionKey?, edits, reviewToken} save the explicitly approved preview',
  'import-context': '{scope:company|department, functionKey?, content, earlyRevision, sha256 (Early\'s, of content), reviewToken?} preview replacing the company or department brief with Early\'s revision; save the reviewed preview with --confirm',
  'mark-context-synced': '{scope:company|department, functionKey?, earlyRevision, sha256, earlySha256} record that the company or department brief matches that Early revision (sha256 of the current brief and Early\'s sha256 for that revision, which must be equal)',
  'list-business-workflows': '{hireId?, functionKey?} list titles and descriptions at persona, department, or company scope',
  'upload-briefs': '{token (from begin_brief_upload; never shown; pass the data with --data -), briefs:[{scope:company|department, functionKey?, baseRevision (Early\'s revision the brief was compared with; 0 when Early has none), sha256 (the brief\'s sha256 when the user approved it: from read-context at sign-in, or from save-context)}]} send those briefs to Early in one upload, with the createdAt, createdBy, updatedBy and changedAt read-context lists for each and its category index (topic list, from which Early shows the brief\'s status), each only while its text still has that sha256, and record each one Early saved; returns each one\'s status (saved, unchanged, conflict, invalid, changed or unsendable) and any `remaining` that need another token. Never returns their text',
  'list-playbooks': '{hireId, overview?: true, indexOnly?: true, playbookId?} list modes, load a read-only welcome overview (isNew: New hire; leaderOpening: an AI leader that opens with its "Build your team" workflow; onboard: its Onboard badge, until its first completed task), or inspect one mode and its applicable guidance',
  'assistant-setup': '{hireId, action:view|configure, playbookId, actorId, title?, preferences?, reviewToken?} preview or save private preferences for a linked assistant',
  playbook: '{hireId, action:list|view|add|edit|remove, playbookId?, change?:{title?,content?,summary?,category?:leadership|assistant,replacesDefault?:string|null}, reviewToken?, approverId?, reason?, onboardingTaskId?}',
  'schedule': '{hireId, playbookId, action:view|set|clear, change?:{label, scheduledTaskId?}, reviewToken?, approverId?, reason?} show a recurring-job label on the dashboard; it does not run or create the job',
  'persona-profile': '{hireId, action:view|edit, change?:{name?,title?,role?,responsibilities?,avatar?:null|{mediaType,base64}}, reviewToken?, approverId?, reason?}',
  'task-feedback': '{taskId, content} save approved feedback only on this assignment',
  'preview-counterpart': '{hireId, humanId? | name?, virtualMePlaybookId?} inspect the proposed method, inherited lessons and the a/Name the agent takes (rename, when the person is named) before pairing',
  department: '{action:list|view|create|update|onboard|index|storage|outcome-storage|assign-head|preview-join|join|sync-state|import|mark-synced|head-sync-state|mark-head-synced|mark-outcome-locations-synced, functionKey?, humanId?, name?, purpose?, headTitle?, edits?, actorId?, root?, storageId?, label?, reviewToken?, approverId?, earlyRevision?, sha256?, earlySha256?} manage a company function such as Marketing, Sales, Engineering, Product or Support. A department has exactly one team, which takes its name and purpose. The name is one line of at most 120 characters and the purpose at most 4,000, as Early keeps them. Create and update may also take headTitle (one line, at most 120 characters) to name the head seat; update renames it, alone or with the name and purpose; a renamed seat keeps its title when the department is renamed later. When "Head of <name>" would be over 120 characters, create and a rename ask for headTitle. Join uses name or humanId, title and a teamId or positionId (company-wide CEO omits teamId); see the pairing workflow. Join refuses a person who already holds a seat. assign-head {functionKey, humanId or name, responsibilities?} puts a human in the head seat with their a/Name assistant: created in an empty seat (responsibilities default to leading the department), moved from a member seat of the same department, or kept where it is when they hold another seat; for a seat an AI employee holds, that employee takes their name, or, when they already have an assistant, the assistant takes the seat (or stays where it is) and the AI employee moves to a member seat of the department. Joining the seat of an existing AI employee pairs it with the person and renames it a/<name> (preview-counterpart with the person, then approverId). Running it again for the head of a seat with no assistant gives them one; department view lists such heads as headsWithoutAssistant. outcome-storage takes address? and returns askAddress as outcomes-folder set does; storage {functionKey, root?, label?, actorId?, reviewToken?} shows or changes where its knowledge is kept; label names that location as the user calls it, in one line of at most 120 characters, never a path or link (label alone renames existing separate storage; null removes the name). sync-state lists each department\'s name, purpose, createdAt (when the record was created in this workspace; null when not recorded or only estimated), createdBy, updatedBy, changedAt (who created it and made its latest change, and when; each null when not recorded; none is part of the digest), sha256 (of JSON [name, purpose]), the Early revision it last matched, unsendable (why Early would refuse it; only when it would), briefHere (true when it has a brief in this workspace to compare with Early\'s; only then) and knowledgeStorage (null when its knowledge is in the workspace, otherwise {label, categories: null or [{key, title, status, group, required}]}, not part of the digest; or knowledgeStorageUnsendable, why Early would refuse it) and outcomeStorage (when it has outcome storage locations: [{id, label, default}], names only, never a folder; default marks the department\'s shared default; not part of the digest; or outcomeStorageUnsendable, why Early would refuse them) with outcomeStorageSaveDefault (the location this workspace saves new outputs to, or null for the workspace); mark-outcome-locations-synced {functionKey, outcomeStorage (exactly as list_departments or save_department returned it)} takes Early\'s order and names for every location this workspace did not change itself, records Early\'s default as the shared default without changing where this workspace saves new outputs, adds the locations it lacks with no folder, and records what was agreed; head-sync-state lists each head seat\'s title, holder, holderKey (the workspace ID of the person or AI employee holding it; null while open; not part of the digest), createdAt, createdBy, updatedBy, changedAt as sync-state does, and unsendable the same way; import {functionKey, name, purpose, earlyRevision, sha256 (Early\'s), reviewToken?} previews, then saves with --confirm, Early\'s name and purpose for an existing department; mark-synced {functionKey, earlyRevision, sha256, earlySha256} records that it matches that Early revision.',
  'people-sync-state': 'List each person (human) as Early keeps them: {person (their ID), name, title, department (key or null), createdAt (when the record was created in this workspace; null when not recorded or only estimated), createdBy, updatedBy, changedAt (who created it and made its latest change, and when; each null when not recorded; none is part of the digest), sha256 (of JSON [name, title or "", department or ""]), early (the Early revision it last matched, or null), unsendable (why Early would refuse it; only when it would)}',
  'mark-person-synced': '{person, earlyRevision, sha256, earlySha256} record that a person matches that Early revision (sha256 from people-sync-state and Early\'s, which must be equal)',
  'employee-sync-state': '{token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads Early\'s AI employee list itself, employees? (list_employees exactly as returned, in place of a token), statusField? (true or false: whether Early keeps newHire and workflowCount; by default true when an item of employees carries newHire, false when employees lists items without it, true when it is empty, else what an earlier list or save result showed)} list each AI employee, active and retired, as Early keeps them (never one still being brought in from Early, also one an older plugin left half done, which team-from-early finishes): {employee (its ID), name, department, role:{id, version, title, source}, responsibilities, title (a display title set apart from the role\'s, or null), schedules ([{workflow, label}] of active workflows, by workflow ID; never the scheduled job), manager, pairedPerson, retiredAt, virtualMePlaybook (the workflow ID that represents the paired person\'s own perspective, or null; kept when retired, like pairedPerson), newHire and workflowCount (only when Early keeps them: whether the dashboard shows its New hire or Start badge, and the number of company business workflows its card counts; false and null when retired), createdAt, createdBy, updatedBy, changedAt (as people-sync-state lists them; an AI employee\'s latest change includes its latest profile edit or schedule label), sha256, legacySha256 (only when Early keeps newHire and workflowCount and early.sha256 equals it: the digest without them; only they are then added), early (with employees, also the revision Early has when it was saved from here without them), unsendable (only when Early would refuse it, such as an active employee with something to send whose name another active one here has, ignoring case and spacing, or, with employees, one Early has that this workspace lacks)}; sha256 is of the JSON array in docs/workspace-data.md. Listed retirements first, then employees Early has, then new ones: save them in this order. heldBack (only when there are any): [{employee, name, waitsFor}] the ones left out, whose record never goes to Early yet: waitsFor is "documents" while it is still being brought in, or "task" when a task it completed is not in this workspace',
  'mark-employee-synced': '{employee, earlyRevision, sha256, earlySha256, statusField? (true when Early\'s list item or save result carries newHire, false when it does not)} record that an AI employee matches that Early revision (sha256 from employee-sync-state and Early\'s, which must be equal; with or without newHire and workflowCount), and with statusField, whether Early keeps them',
  'mark-team-synced': '{token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads Early\'s person, AI employee and document lists itself, people?, employees?, documents? (each exactly as Early listed it, in place of a token)} with --confirm: record every person, AI employee (active or retired) and AI employee document that matches Early at once, in place of one mark command each, and whether Early keeps newHire and workflowCount. One that differs from Early\'s, is not in Early or is still being brought in is left as it is. Returns, for each list, {linked (how many it recorded now), alreadyLinked, notLinked (how many here were left as they are)}',
  'compare-with-early': '{token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads Early\'s person, AI employee and document lists itself, people?, employees?, documents? (each exactly as Early listed it, in place of a token), accountEmail? (the signed-in email from whoami)} reads only: compares them with this workspace and returns only what sign-in has to do. toMark: how many match Early without being recorded so (run mark-team-synced). people and employees: {unchanged (how many need nothing sent), send: [{name, new? (Early lacks it), fieldsOnly? (only its New hire state and workflow count are added), replaces? {by, on} (whose version in Early it replaces, and when that was made), record (the exact fields for save_person or save_employee, baseRevision included)}] in the order to save them, unsendable: [{name, message}]}. documents: {unchanged, send: [{employee, name, documents: [{kind, key, title, baseRevision, new?, fieldsOnly? (only its description, type, onboarding or source moves into its own field), replaces?}]}], unsendable: [{employee, name, kind, key, title, message}]}. documentFields {summaryField, replacesDefaultField, workflowFieldsField, sourceField}: pass these to upload-employee-documents (all but replacesDefaultField) and employee-document-event-sync-state. account (only with accountEmail): {person: {person, name} the account is linked to in Early, or null, peopleWithoutAccount: [{person, name, title, department}] the people of this workspace no account in Early is linked to}. What only Early changed, or only Early has, is left to team-from-early',
  'employee-document-sync-state': '{employee?, summaryField? (true when Early\'s list_employee_documents entries carry a summary field; pass it and the other three true when Early listed none; default false), replacesDefaultField? (true when they carry a replacesDefault field; also used once an upload result showed Early keeps it), workflowFieldsField? (true when they carry a workflowType field, false when Early listed entries without it, which wins over the record; left out when Early listed none, the record of an upload result that showed Early keeps it decides), sourceField? (true when they carry a source field, false when Early listed entries without it; left out, as workflowFieldsField: the record decides; implies workflowFieldsField)} list each AI employee document as Early keeps it (never one of an AI employee still being brought in from Early, which team-from-early finishes, nor a role that is only a placeholder), without content (workspace workflows, archived ones too, and the bundled personal-assistant workflows a paired employee inherits, keyed by their bundled ID): {employee, kind (role, onboarding, playbook or guidance), key ("" for role and onboarding; the workflow ID; "all" or a workflow ID for guidance), title, category, archived, summary (only with summaryField: a workflow\'s one-line description, sent as its own field; null when none, and for other kinds; without summaryField a description goes in a comment at the top of the text, as before), replacesDefault (only with replacesDefaultField: the ID of the shared Assistant default a workflow replaces, which no workspace that brings it in then shows; null when none, and for other kinds), workflowType, onboarding and onboardingTaskId (only with workflowFieldsField: a workflow\'s type, company or starter, whether it is an onboarding workflow, and its onboarding task, sent as their own fields with the description and replaced default, the text then keeping a leading comment only for its provenance or legacyUntyped; null, false and null when none, and for other kinds; without it they stay in that comment, as before), source and sourceVersion (only with sourceField: where a workflow came from, talent-pool (with its role version), assistant (with the shared assistant workflows\' version), generated or company (no version), sent as their own fields, the leading comment then keeping only a provenance role or workflow ID that differs from the AI employee\'s role and the workflow\'s ID; null for other kinds), approvedBy, createdAt (when the document was created in this workspace; null when not recorded or only estimated), createdBy, updatedBy, changedAt (who created it and made its latest change, and when; each null when not recorded; none is part of the digest), sha256 (of JSON [title or "", category or "", archived, content], with summary appended when there is one, and replacesDefault after it when there is one, summary then going as null when there is none; with any of workflowType, onboarding true or onboardingTaskId, all of [summary, replacesDefault, workflowType, onboarding, onboardingTaskId], nulls included; with a source, one more element, the array [source, sourceVersion], appended after that), legacySha256 (only with summaryField, workflowFieldsField or sourceField, for a workflow with a description: the digest earlier versions sent, with the description in a comment at the top of the text; with workflowFieldsField or sourceField, instead the earlier-form digest its Early link matches (the full comment, or the fields without source), when it does; when Early\'s sha256 and early.sha256 both equal it, only the description, type, onboarding or source moves into its own field), early (the Early revision it last matched, or null), starter (only when true: a role or onboarding that never matched Early and is still the text it started with; when Early has another version, that one comes in with team-from-early and this one is never sent), unsendable (why Early would refuse it; only when it would)}',
  'employee-document-event-sync-state': '{employee?, summaryField?, replacesDefaultField?, workflowFieldsField? and sourceField? (as employee-document-sync-state takes them), token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads Early\'s digests itself, and with keysFor ([employees named in fetch]) each one\'s keys too, digests? (list_employee_document_event_digests exactly as returned), keys? ({<employee>: list_employee_document_event_keys for that employee, exactly as returned})} list each approved workflow and guidance change as Early keeps it (never one of an AI employee still being brought in from Early, which team-from-early finishes), oldest first, never its text: {event (its key: the revision ID, else a stable SHA-256 of the saved revision), employee, kind (playbook or guidance), key (the workflow ID; "all" or a workflow ID for guidance), action (add, edit, archive or restore for a workflow: removing one archives it, one saved with the hire, or a bundled personal-assistant workflow edited in place, is an add, and an unedited bundled one has none; add, edit or remove for guidance), changedAt (when it was saved; null unless a real time with a zone), approvedBy, createdBy, reason (null when none), sha256 (of the document after the change, as employee-document-sync-state digests it; null when there is none), unsendable (why Early would refuse it, such as an ID that is not a workspace ID or a reason over 2,000 characters; only when it would)}. With digests or keys, compares with Early instead: matched (employees whose sendable events Early has exactly, by count and SHA-256 of their sorted keys), fetch (employees whose keys to read with list_employee_document_event_keys and pass back in keys), events (the sendable events Early lacks, for employees whose keys were passed), count, batches (those events, in order, in saves of at most 100 to pass as save_employee_document_events events) and unsendable (the events Early would refuse)',
  'mark-employee-document-synced': '{employee, kind, key, earlyRevision, sha256, earlySha256} record that a document matches that Early revision (sha256 from employee-document-sync-state and Early\'s, which must be equal)',
  'task-sync-state': '{taskId?} list each task as Early keeps it, without its record or brief: {taskId, title, status, sha256 (of JSON [record, brief]; the record leaves out session details, which stay on this device), legacySha256 (only when early.sha256 equals it: the digest earlier versions sent, with session details in the record; the task is then unchanged here), early (the Early revision it last matched, or null), unsendable (why Early would refuse it; only when it would)}',
  'mark-task-synced': '{taskId, earlyRevision, sha256, earlySha256} record that a task matches that Early revision (sha256 from task-sync-state and Early\'s, which must be equal)',
  'upload-tasks': '{token (from begin_task_upload; never shown; pass the data with --data -), tasks:[{taskId, baseRevision}]} send those tasks to Early in one upload and mark each one Early saved; returns each one\'s status (saved, unchanged, conflict, invalid or unsendable) and any `remaining` that need another token',
  'import-task': '{taskId, record, brief, earlyRevision, sha256 (Early\'s), reviewToken?} preview bringing in Early\'s task exactly as get_task returned it (adding it, or replacing the local one); save the reviewed preview with --confirm',
  'output-sync-state': '{outputId?} list each output as Early keeps it, without its record or text: {outputId, title, functionKey, categoryKey, sha256 (of JSON [record, null]: Early keeps no output text), early (the Early revision it last matched, or null), unsendable (why Early would refuse it; only when it would)}',
  'mark-output-synced': '{outputId, earlyRevision, sha256, earlySha256} record that an output matches that Early revision (sha256 from output-sync-state and Early\'s, which must be equal)',
  'upload-outputs': '{token (from begin_output_upload; never shown; pass the data with --data -), outputs:[{outputId, baseRevision}]} send those outputs to Early in one upload and mark each one Early saved; returns each one\'s status (saved, unchanged, conflict, invalid or unsendable) and any `remaining` that need another token',
  download: '{token (from begin_download; never shown; pass the data with --data -), tasks?:[{taskId, localSha256}], outputs?:[{outputId, localSha256}], documents?:[{employee, kind, key, localSha256}] (exactly as import-team returns them, with the localSha256 taken after it brought their AI employees in; anything changed since stays), departments? (list_departments exactly as Early returned it, for where outputs kept in department storage are; left out, the same download brings Early\'s list)} bring in Early\'s tasks, then its outputs, then AI employee documents (each as one version brought in from Early, never sent back as a change; a bundled assistant workflow comes from this plugin), exactly as Early keeps them, adding them or replacing the local ones; an output kept in department storage comes in as its record only, with no text here, and a location Early lists that this workspace lacks is added by name, with no folder; returns each one\'s status (saved, unchanged, missing or refused, with message; keptLocal names a local text kept beside Early\'s; storedAt names where an output kept in department storage is, or storedElsewhere is true when that place is not known here), employees [{employee, name, status: differs, message}] for an AI employee brought in whose record here is not Early\'s once its documents are in (left for the next sign-in to ask), and any `remaining` (pass it as is) that need another token. Never returns their records or text',
  'team-from-early': '{token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads the five lists below itself; any passed is used as given, departments?, heads?, people?, employees?, documents? (list_departments, list_department_heads, list_people, list_employees, list_employee_documents, each exactly as Early returned it)} reads only. What Early has that this workspace lacks and what only Early changed, to bring in at sign-in: departments [{functionKey, name, change, before?}], people [{person, name, change, before?}], employees [{employee, name, change, retired, before?}], heads [{functionKey, title, holder, change, before?}] and documents [{employee, kind, key, title, change, localSha256}] (change: new, or update when only Early changed it; pending: true on an AI employee, and its documents, whose documents never all came in after an earlier import: it is brought in again to finish it, and until then never offered to send; kept: true with it: changed here meanwhile, so its record stays (name is its name here) and only its documents come in; before: the values here; each with Early\'s revision, sha256, updatedBy, changedAt, savedBy and savedAt), count, and notes {schedules: [names of AI employees whose schedule labels come in without their jobs], roleVersions: [{employee, name, roleId, version, installed}]: roles this plugin has in another version (installed; null when it lacks the role), whose role snapshot then comes from the version it has: listed for every new AI employee on a Talent pool role whose version in Early differs, managers: [{manager (name, or null for none), department (the one they head; null for the CEO), employees: [names]}]: whose manager changes by bringing this in, because here it is whoever heads their department, waitingForTask: [{employee, name}]: AI employees never linked whose documents are all in, but who still look new here though Early no longer has them so: a task they completed is not here, and until it is, their record and changes to it never reach Early}. A record changed here, or on both sides, is never listed',
  'import-team': '{token or tokens (from begin_download, one per download; never shown; pass the data with --data -): the utility downloads the five lists itself, as team-from-early does, departments?, heads?, people?, employees?, documents? (as team-from-early takes them), reviewToken?} preview bringing in what team-from-early lists; save the reviewed preview with --confirm. Brings in departments, then people, AI employees (active and retired: everything a hire writes, with Early\'s authors and times, and its schedule labels without their jobs) and head seats, each from Early\'s item; each one whose digest here would not be Early\'s is left as it was and refused, never marked in step. Returns status saved, departments, people, employees and heads (each with status saved or refused, and message), and documents [{employee, kind, key, localSha256}]: pass them to download to bring the documents in. An AI employee whose documents are still to come is marked in step once they are in',
  'upload-employee-documents': '{token (from begin_employee_upload; never shown; pass the data with --data -), summaryField?, workflowFieldsField? and sourceField? (as employee-document-sync-state takes them), replacesDefaultField? (accepted; not needed), documents:[{employee, kind, key, baseRevision}]} send those documents\' current content (with summaryField, a workflow\'s description as its own summary field; otherwise in the text, as before; a workflow always with the shared default it replaces, null when none: Early\'s result says whether it keeps it, and each is marked in step in that form; with workflowFieldsField, or once a result showed Early keeps them, a workflow\'s type and onboarding as their own fields, otherwise in its leading comment; a result without workflowType clears that record; likewise with sourceField, or once a result showed Early keeps it, a workflow\'s source and sourceVersion, a result without source clearing that record), with their createdAt, createdBy, updatedBy and changedAt as employee-document-sync-state lists them, to Early in one upload and mark each one Early saved; returns each one\'s status (saved, unchanged, conflict, invalid or too-long) and any `remaining` that need another token',
  'talent-pool-roles': '{release?} reads only; needs no workspace. The Talent pool roles as hiring compares them, from the Talent pool in use (the newest release, bundled with this plugin or brought in from Early, that Early has not withdrawn) or the named release: {release, source (early or bundled), roles:[{role, version, title, defaultName, description, triggers, domain, draft, workflows:[{workflow, title, summary}]}]}. With --talent-pool, that folder (source: folder, release: null)',
  'talent-pool-status': '{token (from begin_download; never shown; pass the data with --data -), employees? (list_employees exactly as returned; left out, the same download brings Early\'s list)' +
    '} changes no company data. Downloads Early\'s Talent pool release list itself (withdrawn ones included) and records which Early has withdrawn, so a withdrawn one is never used, then: whether Early has a newer Talent pool release than the one in use, and which role versions the AI employees Early lists need that no local Talent pool has (with --workspace, only those not here yet): {inUse:{release, source}, newest, newer, fetch:[{release, need (newer or roles), roles:[{role, version}]}] (bring each in with talent-pool-fetch), missing:[{role, version}] (no Early release has them), withdrawn:[releases Early withdrew], needsNewerPlugin? ({release, minPluginVersion}: Early\'s newest release needs a newer plugin than this one, so it is not used)' +
    '}. Refuses when this Early cannot send the Talent pool through a download',
  'talent-pool-fetch': '{token (from begin_download; never shown; pass the data with --data -), release} with --confirm; needs no workspace and changes no company data. Downloads the release\'s manifest itself, then (with further tokens) its Talent pool entries, checks each against the manifest\'s sha256 and keeps the release for hiring and bringing the team in. Returns {release, status (saved, unchanged or partial), files, remaining (what is still to download, the manifest or entries: begin another download and run it again with the new token and the same release)}. Refuses, keeping nothing of it, when an entry does not match',
  'verify-sign-in': '{token (from begin_download; never shown; pass the data with --data -)} needs no workspace and changes no company data. Where sign-in is required (--backend returns signInRequired: true), confirms with Early that the user is signed in by spending the token on a small download, and records it for a day on this computer; company work is refused until then (error code SIGN_IN_REQUIRED). Returns {verifiedAt, validUntil}',
  'welcome-after-sign-in': '{language? (he)} needs no workspace. After a sign-in that the user asked for by itself, returns {welcome}, the approved TeamEarly welcome, and records it as shown; {} when coaching is stopped or the welcome was dismissed',
  'forget-sign-in': '{} needs no workspace. Forgets the confirmed sign-in and any access to a company on this computer, after sign-out. Returns {forgotten}',
  'talent-pool-workflow': '{roleId, workflowId} reads only; needs no workspace. One Talent pool role\'s workflow, from the Talent pool in use (as talent-pool-roles), for a leader\'s starter task run without a hire: {release, source, role:{role, version, title, description}, workflow:{workflow, title, summary, content}}',
  'start-team': '{approverId} with --confirm; only on the new-company onboarding route, right after the company knowledge is saved or skipped. Creates the starting team with no preview: the CEO, then the Marketing, Sales and Operations departments, each with its head (no human). First checks that the Talent pool has all four roles and refuses, creating nothing, when one is missing. Safe to run again: a department that exists is not created again and a filled seat keeps its holder. approverId is who approved the company knowledge, or the owner when it was skipped. Returns {created:[{hireId, name, roleTitle, department}], kept? (seats already filled: [{hireId (null for a person), name, roleTitle, department}]), nextStep, dashboard}: follow nextStep',
  'preview-hire': 'Preview the exact hire, placement and business workflows and return a review token',
  hire: '{reviewToken, approverId, teamId?, leadership? (ceo), name, roleId | customRole:{key, title, content}, responsibilities, positionId?, onboarding?, onboardingTitle?, playbooks?, playbookSummaries?}',
  'preview-retirement': '{hireId} show seat, linked human and unfinished assignments',
  'retire-employee': '{hireId, reviewToken} retire a hire without deleting its work',
  'list-tasks': 'List workspace tasks with ownerId and status without loading artifacts; an unfinished task also has lastActivityAt and stillNeeded {steps, approvals (counts), outcomeSummary (true while no outcome summary is approved)}',
  'read-task-context': '{contextNeeded:[Markdown paths under knowledge/ or outputs/, or company-folder/<path in the company folder>, with optional #Heading]} preview selected sources without saving',
  'task-session': '{taskId, session:{host,id,title,folder?,project?}} record a verified session locator without changing task status',
  'start-task': '{title, brief, session?:{host,id,title,folder?,project?}, ownerId? (human; defaults to the session human, then the company owner), planApprovedBy? (human who approved the plan; defaults to ownerId), planApproval? ("request" when the request itself approved the plan, "review" when a person approved a shown plan; defaults to "review"), contextNeeded?:[workspace Markdown paths with optional #Heading], steps:[{id, title, contributorId, playbookId?, kind? ("work" or "review"), dependsOn?, inputs?:[text], expectedOutput?}]}',
  'find-task': '{url? (an outcome link), outputId?, session? ({host, id}), title? (words that name the task or its result), personId? (default: who this conversation works for)} at least one of the first four; reads only. The saved tasks a request may be about, best first: {matches (at most 10): [{taskId, title, status, completedAt? and finishedOn? (finished tasks; such as Dec 12, in the company\'s time zone; null when not recorded), owner: {id, name} or null, canUpdate (whether this person owns it, so can approve an update; null when it is not known who they are), matched: [{by: session}, {by: output, title}, {by: title, words, result? (the result whose title matched)}, {by: link, where: current, result or earlier (a link it had before)}], tldr?, folder? (a finished task whose files are in the outcomes folder: where they are in it, starting with the department)}], more (how many others matched), suggestion: new (nothing matches), continue (one unfinished task matches by more than its link) or ask}. The suggestion doesn\'t know what the user said, which comes first',
  'save-output': '{taskId, stepId, contributorId, functionKey, categoryKey, title (one line of up to 300 characters), content?, link? (an https address where this revision lives; content, link or both), files?:[{name,base64}] (with content only; names prefixed vN-, link relative to the revision), outputId?, outputKind (required for a new output): deliverable|working, meetingRef?:{meetingId,revision}, group? and name? (a new deliverable\'s Outcomes folder: group such as messaging or campaigns/Q1Launch, default the category; name: 1 to 3 words summing it up, such as MarketLeaders; default the first 3 words of the title)}; returns taskCompletedNow, stillNeeded and outcomeSummaryNeeded as complete-step does. On an open task, a new revision clears an approved outcome summary (the approved deliverable it points to stays), so it is drafted and approved again; the result then has outcomeSummaryCleared: true',
  'complete-step': '{taskId, stepId, contributorId, note, reviewed?:[{outputId,revisionId}]}; taskCompletedNow when it completed the task, which then records completedAt and completedBy (this contributor); a task completes only once its outcome summary is approved, so this is false while it has none; stillNeeded lists the steps and approvals still left and outcomeSummary (true while no outcome summary is approved; null once complete); outcomeSummaryNeeded is true once every step is done and no outcome summary is approved (draft one and ask the owner to approve it, which completes the task)',
  'approve-output': '{taskId, outputId, revisionId, approverId (any recorded human who approved), approvedUse}; for the current approved revision of an outcome, places its files in Outcomes again (re-approval, which restores edited or removed files) and returns reapproved; taskCompletedNow when it completed the task, which then records completedAt and completedBy (this approver); stillNeeded and outcomeSummaryNeeded as for complete-step',
  'resume-task': '{taskId} reconstruct saved task context; task.outcome holds the approved deliverable\'s outputId and revisionId and, once approved, the outcome summary, with folder when its files are in the outcomes folder: where they are in it, starting with the department; task.outcomeUrls its outcome URLs; outcomeSummaryNeeded is true when every step is done and no summary is approved (an older task may be complete without one); readiness (null once complete) lists pendingSteps, pendingApprovals [{outputId, revisionId, title, link?}] and pullRequests (GitHub pull request addresses its brief, outputs and step notes name). task.outcomeHistory has the latest 3 versions an update replaced, and earlierOutcomes how many more the record has. For a company seen on the web, this and every operation that saves a result or finishes a task also return filesOnThisComputer {note, results:[{outputId, title, approved, files:[{name, label?, link} or {name, unavailable}]}]}: the files of the task\'s latest results, which are never in the dashboard',
  'preview-close-task': '{taskId} reads only. What closing this task would record: {taskId, title, ownerId, pendingSteps [{stepId, title, contributorId, kind, dependsOn, reviewed? (review steps: the revisions closing records as reviewed)}], pendingApprovals, pullRequests}',
  'close-task': '{taskId, closedBy (the task owner), steps:[{stepId, note (how it was done, such as a merged pull request), reviewed? (review steps: exactly as preview-close-task listed)}]} with --confirm, once the owner said each listed step is done. Records every unfinished step as done by the owner, then completes the task once no deliverable still needs approval and its outcome summary is approved. Never approves a deliverable: ask for approve-output for each of stillNeeded.approvals. Returns {taskId, recorded, taskCompletedNow, stillNeeded, outcomeSummaryNeeded}',
  'preview-outcome-backfill': '{taskIds?} one-time backfill preview: each completed task with an approved deliverable and no outcome summary, with the summary it would get, copied from its records (TL;DR: the latest approved deliverable\'s title; summary: a "Backfilled from the approved outcome of <date>" line, the deliverables\' titles and approved-use notes; its URLs and files, its category: the latest approved deliverable\'s), its original approver, approval time and drafter; a backfilled summary without a category gets only its category; and each task left out, with why. Writes nothing',
  'backfill-outcome-summaries': '{taskIds?} with --confirm, once a human approved the preview: saves those backfilled outcome summaries (all of them, or only taskIds). Never replaces an existing summary or category. A task whose outcome is a deliverable here also gets that deliverable\'s Outcomes folder group and listing (outcome.group, outcome.visible) when it has none or an outdated one ({taskId, listingOnly, group, visible} when that is all). Each task keeps its last-changed time and author, so it is not shown as changed today; send them with the normal task upload. Returns {written:[{taskId, tldr, approvedAt, categoryKey} or {taskId, categoryOnly, categoryKey}], skipped:[{taskId, reason}]}',
  'save-automatic-summary': '{taskId, summary (Markdown of up to 2,000 characters: what the files say)} without --confirm, as it needs no approval. Only for a task that temporaryFiles.toSummarize names: keeps in its record what its working files say, as task.automaticSummary, before they are removed from this computer. It is not the outcome summary: it approves and completes nothing, and the task is not shown as worked on. A task that is finished or has an approved outcome summary keeps that, and saved is false. Returns {taskId, saved, filesRemoved (false when something still keeps the files here, such as work on the task since)}',
  'save-outcome-summary': '{taskId, draftedBy (an AI employee with a step in the task), approvedBy (the task owner), tldr (one line of up to 200 characters), summary (Markdown of up to 2,000 characters: what was done, deliverables, key decisions, follow-ups), urls?:[{label, url}] (outcome URLs: https addresses where the deliverables were saved, at most 10), files?:[{name}] (file names of deliverables kept only on a computer, at most 20), categoryKey? (the outcome\'s category, the same key save-output takes for its deliverable, such as website)} with --confirm, once the owner approved the drafted summary. Saves the summary in the task\'s outcome (beside its approved deliverable\'s outputId and revisionId, which stay) and the URLs in its outcomeUrls, replacing earlier ones (on a completed task, what it replaces goes to the task\'s outcomeHistory); allowed once every step is done. Completes the task in the same write when no deliverable still needs approval (completedBy: the owner). Returns {taskId, outcome, outcomeUrls, outcomeSummaryNeeded (false), taskCompletedNow, stillNeeded}',
  'update-outcome': '{taskId, draftedBy (an AI employee with a step in the task), approvedBy (the task owner), tldr?, summary?, urls?, files?, categoryKey? (as save-outcome-summary takes them; each one left out stays as it is), version? {outputId (a result this task made), content?, link?, files? (as save-output takes them), contributorId? (who made it; default draftedBy), approvedUse? (default: the use the earlier version was approved for)}, reviewToken?} updates the outcome of a finished task in place. Without --confirm it saves nothing and returns {status: preview, taskId, title, completedAt, before, after, version?, reviewToken}: show after and the new version to the owner. With --confirm, the same data and that reviewToken, once the owner approved it, it saves the summary, the links and the new version with its approval in one write. The task stays completed, with its completion time and completer, and what was replaced goes to its outcomeHistory. Refused for a task that is not finished, for anyone but its owner, for a version that needs another person\'s planned review or belongs to a later task, and when the outcome changed since the preview. Returns {taskId, outcome, outcomeUrls, completedAt, earlierVersions (how many its history has), version?}',
  'set-outcome-visibility': '{outputId, revisionId, visible} change whether the outcome is listed (dashboard, and the web app after output sync) only',
  'show-output': '{outputId, revisionId?} read the output and its current approved revision',
  'outcome-groups': '{functionKey} list existing approved Outcome groups and display names before suggesting a destination',
  'outcomes-folder': '{action:"check", contributorIds? | functionKey?} the shared folders that outcomes of these AI employees\' departments, or of this department, go to (neither: the company\'s own), each with state (connected | needs-folder | folder-missing | folder-moved | confirm-folder | disconnected), storageId, name, path, driveName, suggestions [{root, personal}] and owner; addLink: true, until the user answers, for a connected folder that has no address on the web: ask this user once in a conversation whether to add it; {action:"connect", storageId, driveRoot (where the user\'s drive starts) | folder (the shared folder itself)} (one with onlyHere: true is for outcomes only on this computer: show the user its suggested root, then pass storageId, folder and, when it isn\'t there yet, create: true) (found-elsewhere with `folder`: nothing changed, ask whether it is the one; readOnly: this user can\'t add files) {action:"disconnect", storageId} and {action:"skip-link", storageId} (the user wants no address for this folder: addLink stops), with --confirm, change only this computer and send nothing to Early; {action:"set", root, driveRoot?, address?} chooses or changes the company\'s own folder for the whole team, and shows its address on the web in after.address (askAddress: true: it wasn\'t found, so ask once for the folder\'s address in the browser and pass it as address; null saves none) and {action:"off"} turns it off: preview first, then the same with reviewToken, --confirm and earlyAccess (needs-drive-root: ask where the drive starts)',
  'outcome-location': '{outputId} or {functionKey, categoryKey, title, group?, name?, keepHere? (as save-output takes it)} the Outcomes folder an outcome goes to: storage label, group, name, path, and whether that storage is connected here',
  'workflow-migration': '{classifications?:[{hireId,playbookId,workflowType,provenance?}]} preview workflow classification',
  'workflow-cleanup': '{reviewToken?, approverId?} preview the workflow changes that record what workflow lists only hide: a paired head\'s own team workflow replacing the shared "Build and lead my team" (replacesDefault), and archiving onboarding workflows left over once an AI employee is no longer new. Returns status none or preview with changes [{hireId, name, playbookId, title, action (replace-default or archive), replacesDefault?, replacedTitle?, reason}] and a reviewToken; save all of them as approved workflow changes with reviewToken, the approving human\'s approverId and --confirm',
  'save-workflow-migration': '{classifications,reviewToken,approverId} save reviewed workflow types',
  'refresh-dashboard': 'Rebuild dashboard and team READMEs; {preview:true} writes only dashboard/activity-preview.html',
  'migrate-organization': 'Move a v1 workspace to the v2 organization layout'
};
// Recording that a record matches Early (or was uploaded) only notes what the user already approved
// at sign-in or with the saved change, so its --confirm needs no new preview or question.
const syncRecord = command => /^mark-.+-(synced|uploaded)$/.test(command);
const SYNC_RECORD_CONFIRM = 'Run this again with --confirm. It only records that the workspace matches Early, which the user already approved; do not preview it or ask again';
const BRIEFS_UPLOAD_PATH = '/early-teams/briefs';
/** Early's lists that team-from-early and import-team take, exactly as Early returned them. */
const TEAM_LISTS = ['departments','heads','people','employees','documents'];
/** How a task's plan was approved: by the user's request itself, or by a person reviewing a shown plan. */
const PLAN_APPROVALS = ['request', 'review'];
/** The starting team's departments and their heads (a product decision, not every head in the Talent pool). */
const STARTING_HEADS = [
  ['marketing','Marketing','Gets the company known and brings in interested customers.','marketing/vp-marketing'],
  ['sales','Sales','Finds, wins and keeps customers.','sales/head-of-sales'],
  ['operations','Operations','Keeps the company running: people, admin and internal processes.','operations/head-of-operations']
];
const readOnly = new Set(['preview-rename-company','remove-earlier-copy','meeting-source','meeting-access','meetings-for-owner','outcomes-folder-check','refresh-from-early','open-from-early','verify-sign-in','forget-sign-in','talent-pool-roles','talent-pool-workflow','talent-pool-status','team-from-early','import-team','workflow-migration','workflow-cleanup','company','migrate-preview','migrate-start','migrate-records','bookkeeping-gaps','compare-with-early','task-sync-state','task-upload-plan','output-sync-state','output-upload-plan','import-task','import-meeting-settings','people-sync-state','employee-sync-state','employee-document-sync-state','employee-document-event-sync-state','employee-document-upload-plan','migrate-context','department-outcome-storage-read','department-outcome-locations-plan','department-storage-read','department-sync-state','department-head-sync-state', 'meeting-workflow', 'list-meeting-actions', 'list-meetings', 'show-meeting', 'workspace', 'workspace-timezone', 'department-roster', 'preview-hire', 'preview-join', 'read-context', 'preview-context', 'import-context', 'preview-retirement', 'preview-counterpart', 'list-playbooks', 'list-business-workflows', 'list-tasks', 'find-task', 'update-outcome', 'read-task-context', 'resume-task', 'preview-close-task', 'preview-outcome-backfill', 'show-output', 'outcome-location', 'outcome-groups']);
const refreshAfter = new Set(['outcomes-folder-connect','outcomes-folder-disconnect','migrate-open','open-from-early','save-import-team','save-workflow-migration','save-workflow-cleanup','save-import-task','download','save-migrate-context','configure-meeting-workflow','save-import-meeting-settings','set-outcome-visibility','repair-meeting','save-meeting', 'create-company', 'rename-company', 'link-owner', 'add-person', 'save-context', 'save-import-context', 'department-join', 'hire', 'start-team', 'retire-employee', 'task-feedback', 'task-session', 'start-task', 'complete-step', 'close-task', 'save-outcome-summary', 'save-update-outcome', 'backfill-outcome-summaries', 'save-output', 'approve-output', 'migrate-organization', 'save-automatic-summary']);
const personaOperations = new Map([['assistant-setup', 'assistant-setup'], ['playbook', 'playbook'], ['persona-profile', 'profile'], ['schedule', 'schedule']]);
const personaWriters = new Set(['save-refreshed-team','save-import-team','save-workflow-migration','save-workflow-cleanup','department-outcome-storage','save-migrate-context','department-storage','save-context','save-import-context','mark-context-synced','assistant-setup','playbook', 'persona-profile', 'schedule',
  'start-task', 'hire', 'start-team', 'department-join', 'retire-employee', 'migrate-organization',
  'task-feedback', 'task-session', 'complete-step', 'close-task', 'save-automatic-summary', 'save-outcome-summary', 'save-update-outcome', 'backfill-outcome-summaries', 'save-output', 'approve-output', 'set-outcome-visibility',
  'department-create', 'department-update', 'department-import', 'mark-department-synced', 'mark-department-head-synced', 'mark-person-synced', 'mark-employee-synced', 'mark-team-synced', 'mark-employee-document-synced', 'mark-employee-documents-uploaded', 'department-assign-head', 'save-workspace-timezone',
  'mark-task-synced', 'mark-tasks-uploaded', 'save-import-task', 'mark-output-synced', 'mark-outputs-uploaded', 'save-download', 'mark-outcome-locations-synced']);

// In Codex only: it often saved such a rename without asking, whatever the preview said, so an exact name is the yes there.
const EXACT_NAME_IS_THE_YES = 'If the user told you to rename the company and gave exactly this new name, that is their yes: save it now with this reviewToken and do not ask. Then tell them the old and the new name, and that you can change it back. In every other case, show this preview, ask, end your turn, and save it only after their yes: they only asked about a name or wanted to see it first, you chose or changed any part of it, or a save said that the name was changed in Early meanwhile.';

function resolveInvocation(command, args, confirm) {
  if (command === 'migrate-context' && confirm && args.reviewToken) return {command:'save-migrate-context',args};
  if (command === 'workspace-timezone' && confirm && args.timeZone !== undefined) {
    return {command:'save-workspace-timezone',args};
  }
  // Linking a folder to Early, or taking over its name, has its own approval.
  if (command === 'rename-company' && !confirm && args.renamedAt === undefined && args.earlyCompanyId === undefined) {
    return {command:'preview-rename-company',args};
  }
  if (command === 'import-team' && confirm && args.reviewToken !== undefined) {
    return {command:'save-import-team',args};
  }
  if (command === 'import-task' && confirm && args.reviewToken !== undefined) {
    return {command:'save-import-task',args};
  }
  if (command === 'outcomes-folder') {
    const {action,...input} = args;
    if (action === 'set' || action === 'off') {
      requireThat(!Object.hasOwn(input,'off'),'Use the action off');
      return {command:'company-outcomes-folder',args:action === 'off' ? {...input,off:true} : input};
    }
    requireThat(['check','connect','disconnect','skip-link'].includes(action),'Choose an outcomes-folder action: check, connect, disconnect, skip-link, set or off');
    return {command:'outcomes-folder-'+action,args:input};
  }
  if (command === 'update-outcome' && confirm) return {command:'save-update-outcome',args};
  if (command === 'workflow-cleanup' && confirm && args.reviewToken !== undefined) {
    return {command:'save-workflow-cleanup',args};
  }
  if (command === 'import-meeting-settings' && confirm && args.reviewToken !== undefined) {
    return {command:'save-import-meeting-settings',args};
  }
  if (command === 'import-context' && confirm && args.reviewToken !== undefined) {
    return {command:'save-import-context',args};
  }
  if (command === 'department') {
    const {action = 'list', ...input} = args;
    if (action === 'outcome-storage') return {command:input.root === undefined ? 'department-outcome-storage-read' : 'department-outcome-storage',args:input};
    if (action === 'storage') return {command:input.root === undefined && input.label === undefined ? 'department-storage-read' : 'department-storage',args:input};
    if (action === 'index') return {command:'read-context',args:{...input,scope:'department',overview:true}};
    if (action === 'onboard') {
      requireThat(Object.keys(input).every(field => ['functionKey','edits','reviewToken','actorId','full'].includes(field)),
        'Onboarding uses an existing department key, proposed edits and an optional review token');
      const operation = input.reviewToken !== undefined ? 'save-context' :
        input.edits !== undefined ? 'preview-context' : 'read-context';
      return { command:operation,args:{...input,scope:'department'} };
    }
    if (action === 'list' || action === 'view') {
      requireThat(Object.keys(input).every(field => ['functionKey','openOnly'].includes(field)), 'Invalid department selection');
      if (action === 'view') key(input.functionKey,'department key');
      return {command:'department-roster',args:input};
    }
    if (action === 'preview-join') return {command:'preview-join',args:input};
    if (action === 'join') return {command:'department-join',args:input};
    if (['create','update','import','assign-head'].includes(action)) return {command:'department-'+action,args:input};
    if (action === 'sync-state') return {command:'department-sync-state',args:input};
    if (action === 'mark-synced') return {command:'mark-department-synced',args:input};
    if (action === 'head-sync-state') return {command:'department-head-sync-state',args:input};
    if (action === 'mark-head-synced') return {command:'mark-department-head-synced',args:input};
    if (action === 'mark-outcome-locations-synced') return {command:'mark-outcome-locations-synced',args:input};
    throw new Error('Choose a department action: list, view, create, update, onboard, index, storage, assign-head, preview-join, join, sync-state, import, mark-synced, head-sync-state, mark-head-synced or mark-outcome-locations-synced');
  }
  return { command, args };
}
const personaReadOnly = args => !['reviewToken', 'approverId'].some(key => Object.hasOwn(args, key));
const departmentMetadata = new Set(['company-outcomes-folder','department-outcome-storage','department-create','department-update','department-import','department-assign-head','department-storage']);
/** What Early compares with its own copy: SHA-256 of the JSON array [name, purpose]. */
// Trimmed first, as Early trims both before it digests them.
const departmentDigest = (name, purpose) => digest(JSON.stringify([name.trim(), (purpose ?? '').trim()]));
/** The Early revision a department last matched: {revision, sha256}, or undefined. */
const departmentEarlyLink = record => {
  const early = record?.early;
  return early && Number.isSafeInteger(early.revision) && early.revision > 0 &&
    typeof early.sha256 === 'string' && /^[a-f0-9]{64}$/.test(early.sha256) ? early : undefined;
};
/** A sync-state record, with why Early would refuse it only when it would. */
const withUnsendable = (record, problem) => problem ? {...record, unsendable: problem} : record;
/**
 * AI employee sync records, with a name clash Early would refuse marked unsendable: Early keeps one
 * active AI employee per name (aiNameKey: trimmed, whitespace collapsed, case ignored), and a retired
 * one frees its name. Only a record with something to send is marked (an employee already in step
 * with Early, by its `early` link or Early's own digest, is still marked synced and never named): one
 * whose name another active employee here has, or an active employee Early has, and this workspace
 * lacks, already holds (earlyEmployees: list_employees as returned; none when not passed). Another
 * refusal comes first. Records are listed retirements first, then those Early already has (renames
 * among them), then new ones, so saving them in order frees a name before a new employee takes it.
 */
function withNameClashes(records, earlyEmployees = []) {
  earlyEmployees = Array.isArray(earlyEmployees) ? earlyEmployees.filter(item => item && typeof item === 'object') : [];
  const active = records.filter(record => record.retiredAt === null);
  const ours = new Set(records.map(record => record.employee));
  const earlyOf = new Map(earlyEmployees.map(item => [item.employee, item]));
  const elsewhere = earlyEmployees.filter(item => !ours.has(item.employee) && !item.retiredAt && typeof item.name === 'string');
  const inStep = record => record.early?.sha256 === record.sha256 || earlyOf.get(record.employee)?.sha256 === record.sha256;
  const marked = records.map(record => {
    if (record.unsendable || record.retiredAt !== null || inStep(record)) return record;
    const wanted = aiNameKey(record.name);
    const twin = active.find(other => other !== record && aiNameKey(other.name) === wanted);
    if (twin) return withUnsendable(record, 'another AI employee here, ' + twin.name + ', has the same name; rename or retire one of them');
    const theirs = elsewhere.find(item => aiNameKey(item.name) === wanted);
    return theirs ? withUnsendable(record, 'Early already has another active AI employee named ' + theirs.name + '; rename this one') : record;
  });
  const rank = record => record.retiredAt !== null ? 0 : record.early || earlyOf.has(record.employee) ? 1 : 2;
  return marked.map((record, index) => ({record, index})).sort((a, b) => rank(a.record) - rank(b.record) || a.index - b.index)
    .map(({record}) => record);
}
/** Refuses a hire or join Early would not accept, before it is previewed. */
/** A new AI leader's company workflow: real work first, then the team. `department` is null for the CEO. */
function buildYourTeam(department) {
  return '# Build your team\n\n' +
    'You lead ' + (department ?? 'the company') + '. Get real work done first, then grow the team around it.\n\n' +
    '1. Open with real work. If the user already gave a task, continue it; otherwise ask "What do you need done ' +
    (department ? 'in ' + department : 'today') + '?". Only if the user is unsure, offer two examples, one line each: ' +
    'your role\'s first example when it names one, then your starter workflows. An example may be a one-off task ' +
    'with a Talent pool workflow\'s steps written in; never offer a hiring job as an example.\n' +
    '2. Do the task. You start a task only with a workflow you own; anything else runs as a one-off task with its ' +
    'steps written in. Introduce yourself in one line when work starts.\n' +
    '3. Right after you deliver a result, offer one hire by role, with a reason. A new chat always starts at step 1. Hire earlier only when the user asks.\n' +
    '4. ' + (department
      ? 'Use a Talent pool role when one fits; when your department has none, suggest the role and define it with the user.'
      : 'Recommend the next leaders for this company, each with a reason, and hire each into a new department. ' +
        'Route specialist requests to the head who fits. For each leader you add, offer to rename them or assign a human to the role.') + '\n';
}

function checkHireLimits({name, human, role, responsibilities, onboarding, playbooks, playbookSummaries}) {
  refuse(lineProblem(name, 'The AI employee name', EMPLOYEE_NAME_MAX_LENGTH));
  if (human) {
    refuse(lineProblem(human.name, 'The person\'s name', PERSON_NAME_MAX_LENGTH));
    refuse(lineProblem(human.title ?? '', 'The person\'s title', PERSON_TITLE_MAX_LENGTH, true));
  }
  refuse(lineProblem(role.id, 'The role ID', EMPLOYEE_ROLE_MAX_LENGTH));
  refuse(lineProblem(role.version ?? '', 'The role version', EMPLOYEE_ROLE_MAX_LENGTH, true));
  refuse(lineProblem(role.title ?? '', 'The role title', EMPLOYEE_ROLE_MAX_LENGTH, true));
  refuse(textProblem(responsibilities, 'The responsibilities', EMPLOYEE_RESPONSIBILITIES_MAX_LENGTH));
  const tooLong = (content, what) => typeof content === 'string' && content.length > EARLY_DOCUMENT_MAX_LENGTH &&
    what + ' is longer than ' + EARLY_DOCUMENT_MAX_LENGTH.toLocaleString('en-US') + ' characters';
  refuse(tooLong(role.source, 'The role description'));
  refuse(tooLong(onboarding, 'The onboarding'));
  for (const [workflowId, content] of Object.entries(playbooks)) {
    refuse(tooLong(content, 'The ' + workflowId + ' workflow'));
    refuse(topicLineProblem(playbookSummaries[workflowId] ?? '', 'The ' + workflowId + ' workflow description', WORKFLOW_SUMMARY_MAX_LENGTH, true));
  }
}
/** What Early compares for a department head: SHA-256 of the JSON array [title, holder kind, holder name or ""]. */
const departmentHeadDigest = (title, holder) => digest(JSON.stringify([title.trim(), holder.kind, (holder.name ?? '').trim()]));
/** Text as Early stores it: trimmed, and "" for none. */
const earlyText = value => typeof value === 'string' ? value.trim() : '';
/** What Early compares for a person: SHA-256 of the JSON array [name, title or "", department or ""]. */
const personDigest = person => digest(JSON.stringify([earlyText(person.name), earlyText(person.title), person.department ?? '']));
/**
 * What Early compares for an AI employee: SHA-256 of the JSON array [name, department, role id, role
 * version, role title, role source, responsibilities, manager, paired person, retiredAt], each absent
 * value as "" and retiredAt in canonical ISO 8601 UTC. When it has a title, schedule labels or a
 * virtual me playbook, two more items follow: the title (or "") and [[workflow, label], ...] in
 * workflow order; with a virtual me playbook, its key follows them. Without any of them the digest
 * is the one Early kept before it had them. When it is a new hire (newHire true) or has a workflow
 * count (not null), all five tail items follow instead: title (or ""), schedules, virtual me
 * playbook (or ""), newHire and workflowCount; otherwise the digest is the one before those fields.
 */
export const employeeDigest = employee => {
  const virtualMe = employee.virtualMePlaybook ?? null;
  const newHire = employee.newHire === true;
  const workflowCount = employee.workflowCount ?? null;
  const schedules = () => (employee.schedules ?? []).map(({workflow,label})=>[workflow,label]);
  const tail = newHire || workflowCount !== null
    ? [employee.title ?? '', schedules(), virtualMe ?? '', newHire, workflowCount]
    : [...((employee.title ?? null) !== null || employee.schedules?.length || virtualMe !== null
      ? [employee.title ?? '', schedules()] : []),
    ...(virtualMe !== null ? [virtualMe] : [])];
  return digest(JSON.stringify([earlyText(employee.name), employee.department ?? '',
    earlyText(employee.role.id), earlyText(employee.role.version), earlyText(employee.role.title), employee.role.source,
    earlyText(employee.responsibilities), employee.manager ?? '', employee.pairedPerson ?? '', employee.retiredAt ?? '',
    ...tail]));
};
/**
 * Whether Early keeps each AI employee's New hire state and workflow count: its list_employees items
 * (or a save_employee result) carry `newHire`. An older Early ignores both fields and digests without them.
 */
export const earlyKeepsEmployeeStatus = earlyEmployees => Array.isArray(earlyEmployees) &&
  earlyEmployees.some(item => item && typeof item === 'object' && Object.hasOwn(item, 'newHire'));
/**
 * Whether Early's record of an active AI employee was saved without its New hire state and workflow count, as the
 * first sign-in of a company once did: Early then answers newHire false, which nobody said. A save with them always has a count.
 */
const withoutStatus = item => item.retiredAt == null && item.newHire === false && item.workflowCount === null;
const earlyRevisionOf = value => {
  requireThat(Number.isSafeInteger(value) && value > 0, 'earlyRevision must be a positive whole number');
  return value;
};
const departmentPreview = (command,args) => departmentMetadata.has(command) && args.reviewToken === undefined;
const companyPath = ['company.json'];
/** A company name: trimmed, single-spaced, 1 to 100 characters (the same rule as Early's). */
function companyName(value) {
  const name = text(value, 'Company name').trim().replace(/\s+/g, ' ');
  requireThat(name.length <= 100, 'Company name must be at most 100 characters');
  return name;
}
/**
 * A real UTC time in ISO 8601, as Early returned it. Early sets it with its own clock, so a machine
 * whose clock is behind still takes it; only a time more than a day ahead of this machine, which
 * no clock difference explains, is refused, so a mistaken one can't win every later comparison.
 */
function validTime(value, label = 'renamedAt') {
  const parsed = typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) ? new Date(value) : null;
  requireThat(parsed && !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 19) === value.slice(0, 19) && parsed.getTime() <= Date.now() + 24 * 60 * 60 * 1000,
    label + ' must be a real ISO 8601 UTC time, at most a day ahead of this machine');
  return value;
}
const now = () => new Date().toISOString();
const byId = (records, value, label) => {
  key(value, label + ' ID');
  const match = records.find((item) => item.id === value);
  requireThat(match, 'Unknown ' + label + ': ' + value);
  return match;
};

// A person already in this workspace, by ID.
function personWithId(workspace, humanId) {
  const { data } = openWorkspace(workspace);
  return byId(data.load(data.orgPath).humans, humanId, 'person').id;
}
const sameName = (a, b) => [a, b].map(name => name.trim().replace(/\s+/g, ' ').toLowerCase()).every((name, _, [first]) => name === first);
// The person named `name` in this workspace, added without a seat when no one has that name.
function personNamed(workspace, name) {
  const clean = text(name, 'Your name').trim().replace(/\s+/g, ' ');
  refuse(lineProblem(clean, 'Your name', PERSON_NAME_MAX_LENGTH));
  const { data, company } = openWorkspace(workspace);
  return data.withRecoverableLock(['persona-configuration.lock'], () => {
    const org = data.load(data.orgPath);
    const found = org.humans.find(person => sameName(person.name, clean));
    if (found) return found.id;
    requireThat(!keptInEarly(company), company.name + ' is kept in Early. Add ' + clean + ' with add-person first, then join with their humanId');
    const personId = id('human');
    org.humans.push(stampRecord({ id: personId, name: clean }, null, now(), undefined, personId));
    data.write(data.orgPath, json(org));
    return personId;
  });
}
// The person this machine's session works for, while they are still on the roster.
function sessionHumanId(config, companyId, humans) {
  try {
    const entry = (readConfig(config).companies ?? []).find(item => item.id === companyId);
    return entry?.humanId && humans().some(person => person.id === entry.humanId) ? entry.humanId : null;
  } catch { return null; }
}
function openWorkspace(value) {
  // Without a folder, there is only what this computer keeps about it until Early's records are in memory.
  const known = inMemory(value) ? undefined : companyWithoutFolder(configFile(), value);
  if (known) return { data: { root: value }, company: known };
  const data = store(value);
  const company = data.load(companyPath);
  requireThat(Number.isInteger(company.schemaVersion) && company.schemaVersion > 0, 'Invalid workspace schema');
  if (company.schemaVersion > 3) {
    const manifestPath = ['../.claude-plugin/plugin.json','../.codex-plugin/plugin.json']
      .map(file=>new URL(file,import.meta.url)).find(file=>fs.existsSync(file));
    const version = manifestPath ? JSON.parse(fs.readFileSync(manifestPath,'utf8')).version : 'unknown';
    throw new Error('This workspace requires a newer TeamEarly plugin. Upgrade the plugin, then retry. '+
      'Workspace schema: '+company.schemaVersion+'; loaded plugin: '+version);
  }
  Object.assign(data, organizationPaths(company.schemaVersion));
  key(company.id, 'company ID');
  text(company.name, 'Company name');
  // Opened by an older TeamEarly, which did not note that this company was created in Early and has to be saved there.
  if (company.openedFromEarly && !company.savesDirectly && data.isFile(data.orgPath) &&
    createdInEarly(company.earlyCompanyId,data.load(data.orgPath).humans.map(person=>person.id))) company.savesDirectly = true;
  return { data, company };
}

// Role snapshots move with the company. Keep linked Talent pool Markdown in its original
// layout so links inside a referenced page also resolve without the installed plugin. The
// snapshot folder keeps its workspace name, catalog/, which role texts already in Early link to.
function snapshotTalentPoolLinks(pool, file, source) {
  const root = fs.realpathSync(pool);
  const pages = new Map();
  function visit(from, body, entry) {
    return body.replace(/(\]\()((?![a-z][\w+.-]*:|\/)[^#()\s]+\.md)(#[^()\s]*)?\)/gi,
      (original, open, target, fragment = '') => {
        const absolute = path.resolve(path.dirname(from), target);
        const relative = path.relative(root, absolute).split(path.sep).join('/');
        requireThat(/^(roles|skills)\/(?:[A-Za-z0-9][A-Za-z0-9_-]{0,119}\/)*[A-Za-z0-9][A-Za-z0-9_.-]*\.md$/.test(relative)
          && fs.realpathSync(absolute) === absolute, 'Invalid Talent pool reference: ' + target);
        if (!pages.has(relative)) {
          const content = fs.readFileSync(absolute, 'utf8');
          pages.set(relative, content);
          visit(absolute, content, false);
        }
        return entry ? open + 'catalog/' + relative + fragment + ')' : original;
      });
  }
  return { source:visit(file, source, true), pages };
}

const talentPoolSummaryLine = /^(# [^\r\n]+\r?\n\r?\n)> ([^\r\n]+)(?:\r?\n(?:\r?\n)?|$)/;

/**
 * A Talent pool role and its snapshot. The Talent pool is --talent-pool when passed; otherwise, with
 * `version`, a local one (bundled, or a release cached from Early) that has the role at exactly that
 * version, else the one in use: the newest one Early has not withdrawn, bundled or cached. Without a
 * version, a newer local one that lacks the role gives way to the newest that has it (talentPoolForRole).
 * `release` names the Talent pool release it came from.
 */
function talentPoolRole(options, roleId, wantedVersion) {
  const segments = text(roleId, 'Role ID').split('/').map((s) => key(s, 'role ID'));
  const resolved = options['talent-pool'] ? resolveTalentPool({folder:absolute(options['talent-pool'])})
    : talentPoolWithRole(roleId, wantedVersion) ?? (wantedVersion === undefined ? talentPoolForRole(roleId) : null) ?? resolveTalentPool();
  const pool = resolved.dir;
  requireThat(pool && fs.existsSync(path.join(pool, 'roles', 'README.md')),
    'Talent pool not found; supply --talent-pool with the absolute path to a Talent pool folder that contains roles/');
  const root = fs.realpathSync(path.join(pool, 'roles'));
  const file = fs.realpathSync(path.join(root, ...segments, 'persona.md'));
  requireThat(file.startsWith(root + path.sep) && fs.statSync(file).isFile(), 'Invalid Talent pool role file');
  const source = fs.readFileSync(file, 'utf8');
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1];
  requireThat(header?.match(/^persona:\s*(\S+)\s*$/m)?.[1] === roleId, 'Talent pool role ID mismatch');
  const version = header?.match(/^version:\s*(\d+\.\d+\.\d+)\s*$/m)?.[1];
  requireThat(version, 'Talent pool role does not declare a version');
  const workflowFolder = path.join(path.dirname(file), 'playbooks');
  const files = fs.existsSync(workflowFolder) ? fs.readdirSync(workflowFolder, {withFileTypes:true}) : [];
  const playbooks = Object.fromEntries(files.filter(item => item.isFile() && item.name.endsWith('.md'))
    .map(item => [item.name.slice(0,-3), fs.readFileSync(path.join(workflowFolder,item.name),'utf8')]));
  const playbookSummaries = Object.fromEntries(Object.entries(playbooks).map(([id,content]) =>
    [id, content.match(talentPoolSummaryLine)?.[2]]));
  const firstJob = firstJobOf(source);
  return { id: roleId, title: savedRoleTitle(source, roleId), version, playbooks, playbookSummaries,
    ...(frontMatter(source).fields.readyOnHire === 'true' ? {readyOnHire:true} : {}),
    ...(firstJob && Object.hasOwn(playbooks, firstJob) ? {firstJob} : {}),
    release: resolved.release, ...snapshotTalentPoolLinks(pool, file, source) };
}

function customRole(role) {
  requireThat(role && typeof role === 'object' && !Array.isArray(role), 'Custom role must be an object');
  const roleKey = key(role.key, 'custom role key');
  const title = text(role.title, 'Custom role title').replace(/\s+/g, ' ');
  const content = text(role.content, 'Custom role text');
  const id = 'custom/' + roleKey;
  const version = '1.0.0';
  const header = ['---', 'persona: ' + id, 'version: ' + version, 'source: workspace', 'title: ' + JSON.stringify(title), '---'];
  return { id, title, version, source: header.join('\n') + '\n\n' + content.trim() + '\n', roleSource: 'custom' };
}

// A hire uses exactly one role source: a Talent pool role (role source catalog) or a custom role saved only in this workspace.
function hireRole(options, args) {
  requireThat((args.roleId === undefined) !== (args.customRole === undefined),
    'Choose either a Talent pool roleId or a customRole');
  if (args.customRole !== undefined) return customRole(args.customRole);
  requireThat(!String(args.roleId).startsWith('custom/'), 'custom/ role IDs are reserved for workspace roles');
  return { ...talentPoolRole(options, args.roleId), roleSource: 'catalog' };
}

/**
 * The files a hire writes in its people folder: the role snapshot (its text and the Talent pool pages it
 * links to), its onboarding and its business workflows. Hiring and bringing an AI employee in from
 * Early both write them; one brought in gets its workflows as versions from Early instead.
 */
function hireFiles(role, onboarding, playbooks = {}, workflowTypes = {}) {
  return [
    ...(role.pages ?? []).map(([relative,content])=>[['catalog',...relative.split('/')],content]),
    [['role.md'],role.source],
    [['onboarding.md'],onboarding],
    ...Object.entries(playbooks).map(([playbookId,content])=>[['playbooks',playbookId+'.md'],workflowTypes[playbookId]?.onboarding ? workflowContent({...workflowTypes[playbookId],content}) : content])
  ];
}

/** The onboarding a hire gets when none is written for it. */
const defaultOnboarding = responsibilities => '# Onboarding\n\n' + responsibilities + '\n';

/** The role text of an AI employee brought in from Early until its own comes in, when no local Talent pool has the role. */
const rolePlaceholder = role => ['---','persona: '+role.id,...(role.version ? ['version: '+role.version] : []),'---','',
  '# '+(role.title || role.id),''].join('\n');

/**
 * The role snapshot an AI employee brought in from Early starts with, rebuilt from a local Talent pool
 * by its role ID: one that has its version (bundled, or a release cached from Early), else the one
 * in use. Its role text then comes from Early with its other documents. `installed` is the version
 * the snapshot has (null when no local Talent pool has the role, or for a role made only in a
 * workspace), and `release` the Talent pool release it came from. A role none has starts with a short
 * placeholder.
 */
function importedRole(options, role) {
  if (role.source === 'custom' || role.id.startsWith('custom/')) return {source:rolePlaceholder(role),pages:[],installed:null,custom:true};
  try {
    const pooled = talentPoolRole(options,role.id,role.version ?? undefined);
    return {source:pooled.source,pages:[...pooled.pages],installed:pooled.version,release:pooled.release};
  } catch {
    return {source:rolePlaceholder(role),pages:[],installed:null};
  }
}

const onboardNewHeadSummary = 'Guide a new department head through the current organization, knowledge, and onboarding decisions.';

function savedRoleTitle(source, roleId) {
  const header = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  const quoted = header?.[1].match(/^title: (".*")$/m)?.[1];
  if (quoted) return JSON.parse(quoted);
  // Talent pool headings read "Department → Role"; the title is the role alone.
  return source.slice(header?.[0].length ?? 0).match(/^# (.+)$/m)?.[1]?.replace(/^[^→]*→\s*/,'').trim() || roleId.split('/').at(-1).replaceAll('-', ' ');
}

function previewCounterpart(data, hire, requestedMode, rename = null) {
  const view = personaView(personaRepository(data), hire);
  const renamed = rename ? {rename} : {};
  if (requestedMode === undefined) {
    const snapshot = {hireId:hire.id, work:workflowIndex(view), employeeGuidance:view.guidance() ?? '', ...renamed};
    const existing = view.activeIds.map(id => [id,view.getPlaybook(id),view.guidance(id)]);
    return {...snapshot, reviewToken:digest(json([snapshot,existing]))};
  }
  const mode = key(requestedMode, 'legacy perspective workflow ID');
  requireThat(mode.toLowerCase() !== 'default', 'Keep the existing assistant workflow separate');
  requireThat(!assistantPlaybooks.some(book => book.id === mode.toLowerCase()), 'Reserved assistant workflow ID: ' + mode);
  const collision = view.ids.find(id => id.toLowerCase() === mode.toLowerCase());
  requireThat(!collision || collision === mode, 'Use the exact case of the existing workflow ID');
  requireThat(collision && !view.getPlaybook(collision).archived, 'Choose an existing active perspective workflow');
  const snapshot = {
    hireId: hire.id, mode, existing: true,
    category: view.getPlaybook(mode).category ?? null,
    summary: view.getPlaybook(mode).summary ?? null,
    playbook: readPlaybook(data, hire.id, mode),
    employeeGuidance: view.guidance() ?? '',
    playbookGuidance: view.guidance(mode) ?? '',
    ...renamed
  };
  return { ...snapshot, reviewToken: digest(json(snapshot)) };
}

const onboardNewHeadId = 'onboard-new-head';

// Joins started by assign-head for its own head seat; a user-supplied join can never be one.
const headAssignments = new WeakSet();

/**
 * What a human made head of a seat no AI employee holds needs for their a/Name assistant:
 * create it in the seat when they have none (even if they hold other seats), move it there from a
 * member seat in the same department (where an older join put it), or keep the one they already
 * have elsewhere and record only the human.
 */
function headAssistant(org, team, seat, human) {
  if (!human.personaId) return {kind:'create'};
  const otherSeats = org.positions.filter(position => position !== seat && position.humanId === human.id);
  const hire = org.hires.find(item => item.id === human.personaId) ?? null;
  const from = hire && org.positions.find(position => position.hireId === hire.id);
  const sameDepartment = from && (!from.kind || from.kind === 'member') &&
    org.teams.some(item => item.id === from.teamId && item.functionKey === team.functionKey);
  return sameDepartment && !otherSeats.length ? {kind:'move', hire, from} : {kind:'keep', hire};
}

/** The head's assistant responsibilities when none are supplied: lead the department for its purpose. */
function headResponsibilities(org, team) {
  const purpose = departments(org).find(item => item.functionKey === team.functionKey)?.purpose ?? team.purpose;
  const lead = 'Lead the ' + team.name + ' department';
  return (purpose ? lead + ': ' + purpose : lead + '.').slice(0, 4000);
}

function onboardNewHead(humanName, seatTitle, functionKey) {
  return '# Onboard the new head\n\n' +
    'Help ' + humanName + ' take over as ' + seatTitle + '. You held this seat before they joined; teach them how the department works today.\n\n' +
    '1. Walk through the department brief (knowledge/teams/' + functionKey + '/brief.md) and the sources it points to.\n' +
    '2. For each of your workflows, explain what it is for, how you run it, and the lessons saved for it.\n' +
    '3. Review open work that has steps assigned to you.\n' +
    '4. Ask what they want to change. Propose each change as a previewed playbook edit or lesson for them to approve.\n\n' +
    'Identify yourself as AI. Explain and propose; the decisions are theirs.\n';
}

/**
 * The a/Name an AI employee takes when it becomes a person's assistant, as {before, after}, or
 * null when it already has it. Refuses a name another active AI employee holds, or one longer than
 * Early keeps (a person's name of up to 120 characters can make an a/Name of 122).
 */
function assistantRename(org, effectiveHire, hire, humanName) {
  const before = effectiveHire(hire).name;
  const after = 'a/' + String(humanName).trim().replace(/\s+/g,' ');
  if (before === after) return null;
  refuse(lineProblem(after, 'The AI employee name', EMPLOYEE_NAME_MAX_LENGTH));
  const clash = aiNameClash({...org,hires:org.hires.map(effectiveHire)},after,hire.id);
  if (clash) throw new Error(clash);
  return {before, after};
}

/** Saves an approved a/Name as a profile edit, so the name history and open task steps follow it. */
function renameAssistant({data,company,org,repository,effectiveHire,hire,name,reason,approverId}) {
  const configOrg = {...org,hires:org.hires.map(effectiveHire)};
  const tasks = () => openTasksOf(data,hire.id);
  const rename = {hireId:hire.id,action:'edit',change:{name},reason};
  const preview = configurePersona({repository,companyId:company.id,org:configOrg,tasks},'profile',rename,false);
  configurePersona({repository,companyId:company.id,org:configOrg,tasks},'profile',
    {...rename,reviewToken:preview.reviewToken,approverId},true);
}

/**
 * A person who already has an a/Name assistant takes over a head seat an AI employee holds. Their
 * assistant moves into the seat from a member seat of the same department, or stays in the seat it
 * holds elsewhere with only the person recorded here; either way the AI employee moves to a new
 * member seat of the department with its name, role, workflows, lessons and tasks. When the
 * assistant is in this department but the person also holds another seat, which seat it should
 * take is the user's call, so this refuses.
 */
function handOverHeadSeat({company,org,repository,effectiveHire,editOrg,command,args,team,seat,agent,human}) {
  requireThat(args.responsibilities === undefined,'Responsibilities are only for a new assistant; ' + human.name + ' already has one');
  const assistant = headAssistant(org,team,seat,human);
  const assistantSeat = assistant.hire && org.positions.find(position=>position.hireId === assistant.hire.id);
  requireThat(assistantSeat,human.name + '\'s a/Name assistant holds no seat on record; inspect the department roster');
  const inDepartment = org.teams.some(item=>item.id === assistantSeat.teamId && item.functionKey === team.functionKey);
  const otherSeat = org.positions.find(position=>position !== seat && position.humanId === human.id);
  requireThat(assistant.kind === 'move' || !inDepartment,
    human.name + '\'s a/Name assistant is in a seat of this department, and ' + human.name + ' also holds ' +
    (otherSeat?.title ? 'the ' + otherSeat.title + ' seat' : 'another seat') + '. Decide which seat they keep before making them head here');
  const current = effectiveHire(assistant.hire);
  const agentName = effectiveHire(agent).name;
  const position = {id:seat.id,title:seat.title};
  const after = {functionKey:team.functionKey,position,human:{id:human.id,name:human.name},
    assistant:assistant.kind === 'move'
      ? {id:current.id,name:current.name,moves:{fromPositionId:assistantSeat.id,fromTitle:assistantSeat.title ?? current.roleTitle ?? null,removed:true},
        playbooks:personaView(repository,assistant.hire).workflowIds}
      : {id:current.id,name:current.name,staysIn:assistantSeat.id},
    agent:{id:agent.id,name:agentName,movesTo:'member',teamId:seat.teamId,keeps:['name','role','workflows','lessons','tasks']}};
  const reviewToken = digest(json([company.id,command,seat,assistantSeat,after]));
  if (departmentPreview(command,args)) return {status:'preview',after,reviewToken};
  requireThat(args.reviewToken === reviewToken,'Head assignment changed; preview and approve again');
  const approver = byId(org.humans,key(args.approverId,'approver ID'),'approver');
  // The AI employee keeps its ID, name, role, workflows, lessons and tasks in a member seat.
  const agentSeat = {id:id('position'),teamId:seat.teamId,roleId:agent.roleId,kind:'member',hireId:agent.id,approvedBy:approver.id};
  agent.teamId = seat.teamId;
  org.positions.push(agentSeat);
  if (assistant.kind === 'move') {
    org.positions = org.positions.filter(item=>item !== assistantSeat);
    seat.hireId = assistant.hire.id;
    seat.roleId = assistant.hire.roleId;
    delete seat.humanId;
    assistant.hire.teamId = seat.teamId;
  } else {
    delete seat.hireId;
    delete seat.roleId;
    seat.humanId = human.id;
  }
  seat.approvedBy = approver.id;
  editOrg();
  return {status:'saved',position:seat,human:{id:human.id,name:human.name},hire:{id:current.id,name:current.name},
    agent:{id:agent.id,name:agentName,positionId:agentSeat.id},
    ...(assistant.kind === 'move' ? {removedPositionId:assistantSeat.id} : {})};
}

// A human takes over a head seat held by an agent: the agent takes their name, pairs with them,
// keeps its role, playbooks, lessons and tasks, and gets a playbook to onboard them. A person who
// already has an assistant hands the seat over to it instead (handOverHeadSeat).
function takeOverHeadSeat({data,company,org,repository,effectiveHire,editOrg,command,args,team,seat,agent,human}) {
  if (human.personaId) return handOverHeadSeat({company,org,repository,effectiveHire,editOrg,command,args,team,seat,agent,human});
  const current = effectiveHire(agent);
  const rename = assistantRename(org,effectiveHire,agent,human.name);
  const name = rename?.after ?? current.name;
  const view = personaView(repository,agent);
  // Reuse an active onboarding playbook; an archived one keeps its ID, so take the next free ID.
  const taken = playbookId => view.ids.find(id=>id.toLowerCase() === playbookId);
  const existingOnboarding = view.activeIds.find(id=>id.toLowerCase() === onboardNewHeadId);
  let onboardingId = existingOnboarding ?? onboardNewHeadId;
  for (let number = 2; !existingOnboarding && taken(onboardingId); number++) onboardingId = onboardNewHeadId + '-' + number;
  const onboarding = existingOnboarding ? null : onboardNewHead(human.name,seat.title,team.functionKey);
  // A head agent's existing jobs are how the department is run: the human's leadership playbooks.
  const leadership = view.workflowIds.filter(playbookId=>view.getPlaybook(playbookId).category == null);
  // Like join: a new person takes the seat's title; their team follows the seat; an existing title stays.
  const headHuman = {id:human.id,name:human.name,title:human.title ?? seat.title,teamId:team.id};
  const pairedView = personaView(repository,{...agent,humanId:human.id || 'pending'});
  const workflowCounts = {company:companyWorkflows(pairedView).length,
    starter:pairedView.workflowIds.filter(id=>pairedView.getPlaybook(id).workflowType==='starter').length + (onboarding ? 1 : 0)};
  const after = {functionKey:team.functionKey,position:{id:seat.id,title:seat.title},human:headHuman,
    workflowCounts, explanation:name+' becomes '+human.name+'’s AI counterpart. '+workflowCounts.company+
      ' company workflow'+(workflowCounts.company===1?'':'s')+' and '+workflowCounts.starter+
      ' starter workflow'+(workflowCounts.starter===1?'':'s')+(onboarding ? ', including Onboard the new head' : '')+'.',
    persona:{id:agent.id,name:{before:current.name,after:name},playbooks:view.workflowIds,leadership,
      onboarding:{playbookId:onboardingId,added:!existingOnboarding,...(onboarding ? {content:onboarding,summary:onboardNewHeadSummary} : {})}}};
  const reviewToken = digest(json([company.id,command,seat,after,previewCounterpart(data,current).reviewToken]));
  if (departmentPreview(command,args)) return {status:'preview',after,reviewToken};
  requireThat(args.reviewToken === reviewToken,'Head assignment changed; preview and approve again');
  const approver = byId(org.humans,key(args.approverId,'approver ID'),'approver');
  if (!human.id) {
    human.id = id('human');
    org.humans.push(human);
  }
  human.title ??= headHuman.title;
  human.teamId = team.id;
  if (rename) renameAssistant({data,company,org,repository,effectiveHire,hire:agent,name,
    reason:human.name + ' took over ' + seat.title,approverId:approver.id});
  const added = [
    ...(onboarding ? [[onboardingId,onboarding,'assistant',onboardNewHeadSummary]] : [])
  ];
  for (const [playbookId,content] of added) data.create(playbookFile(data,agent.id,playbookId),content);
  for (const [playbookId,,category,summary] of added) {
    (agent.initialPlaybookMetadata ??= {})[playbookId] = nextRecordMetadata(null);
    (agent.initialPlaybookCategories ??= {})[playbookId] = category;
    (agent.initialPlaybookSummaries ??= {})[playbookId] = summary;
    (agent.workflowTypes ??= {})[playbookId] = {workflowType:'starter',
      provenance:{kind:'generated',roleId:agent.roleId,workflowId:playbookId,version:'head-onboarding-1'}};
  }
  for (const playbookId of leadership) (agent.initialPlaybookCategories ??= {})[playbookId] ??= 'leadership';
  agent.humanId = human.id;
  human.personaId = agent.id;
  seat.approvedBy = approver.id;
  editOrg();
  return {status:'saved',position:seat,human:{id:human.id,name:human.name},hire:{id:agent.id,name},workflowCounts:{company:companyWorkflows(personaView(repository,agent)).length,starter:personaView(repository,agent).workflowIds.filter(id=>personaView(repository,agent).getPlaybook(id).workflowType==='starter').length},playbooks:{added:added.map(([playbookId])=>playbookId)}};
}

function taskPath(taskId, file = 'task.json') {
  return ['work', key(taskId, 'task ID'), file];
}

function findOutput(data, outputId) {
  const entry = localOutput(data, outputId);
  requireThat(entry, 'Unknown or ambiguous output: ' + outputId);
  return entry;
}

/** Why a revision's text or files can't be shown here: Early keeps only the latest text, and no files. */
const NOT_HERE = 'This revision\'s text is not in this workspace: it was brought in from Early, which keeps only the latest revision\'s text.';
const FILES_NOT_HERE = 'Supporting files stay in the workspace that saved them; these are not in this one.';

function checkOutputBacklinks(data, task) {
  for (const fn of data.dirs(['outputs'])) {
    for (const category of data.dirs(['outputs', fn])) {
      for (const outputId of data.dirs(['outputs', fn, category])) {
        const raw = data.read(['outputs', fn, category, outputId, 'output.json'], true);
        if (raw === undefined) continue;
        const output = JSON.parse(raw);
        for (const revision of output.revisions) {
          if (revision.producedBy.taskId !== task.id) continue;
          const step = task.steps.find((s) => s.id === revision.producedBy.stepId);
          requireThat(step?.produced.some((ref) => ref.outputId === outputId && ref.revisionId === revision.id),
            'Interrupted or inconsistent output save: ' + outputId + '@' + revision.id + ' is missing from task ' + task.id);
        }
      }
    }
  }
}

/** In a company kept in Early an outcome's files are only on the computer that saved them, so it says so instead of naming a path. */
function checkFilesHere(data, entry, revision, source, optional) {
  if (optional || entry.record.storageId || source.missing || !keptInEarly(data.load(['company.json']))) return;
  const names = [revision.id+'.md',...(revision.files ?? []).map(file=>file.name)];
  requireThat(names.every(name=>source.isFile([...entry.dir,'revisions',name])),
    'The files of "'+entry.record.title+'" are not all on this computer. Early keeps the record of an outcome, not its files: do this on a computer that has them, or put them back first');
}

// Approval and review (verifyFiles on) need every supporting file as it was saved. Views skip those in the workspace, and
// say what is wrong with one in a shared folder (fileProblems).
function checkedRevision(data, entry, revisionId, {metadataOnly=false,allowUnavailable=false,verifyFiles=true}={}) {
  const revision = byId(entry.record.revisions, revisionId, 'revision');
  const task = data.load(taskPath(revision.producedBy.taskId));
  const step = byId(task.steps, revision.producedBy.stepId, 'producing step');
  requireThat(step.produced.some((p) => p.outputId === entry.record.id && p.revisionId === revision.id),
    'Task and output links disagree');
  // A link revision names where the output lives and has no text here; approving it approves that link.
  const linkOnly = revision.sha256 === undefined;
  requireThat(revision.link === undefined || validLink(revision.link), 'Invalid revision link');
  if (linkOnly) requireThat(revision.link !== undefined && revision.artifact === undefined && !revision.files, 'Invalid link revision');
  else requireThat(revision.artifact === 'revisions/' + revision.id + '.md', 'Invalid artifact reference');
  let content,location,contentUnavailable;
  const filesUnavailable=[],fileProblems=[];
  // Outside a working copy a file can be away, and the answer says why.
  const isOutside=Boolean(entry.record.storageId) || isWithoutFolder(data.load(['company.json']));
  if(!metadataOnly && !linkOnly) {
    try {
      const source=outputContentStore(data,entry),parts=[...entry.dir,'revisions',revision.id+'.md'];
      // Brought in from Early, an earlier revision's text and any supporting files may not be in the
      // workspace. Department storage keeps its own answer: a missing file there means it is unavailable.
      // Only an output brought in from Early (it has an Early link) may lack them; elsewhere a missing file is an error.
      const optional=allowUnavailable && !isOutside && data.isFile([...entry.dir,'early.json']);
      checkFilesHere(data,entry,revision,source,optional);
      const textState=isOutside ? fileState(source,parts,revision.sha256) : 'ok';
      if(textState!=='ok') {
        // A view says what is wrong with a file in a shared folder; approval and review need every file as it was saved.
        requireThat(allowUnavailable,textState==='missing' ? fileMessage(parts.at(-1),textState,source) : 'Artifact changed; save a new revision instead');
        contentUnavailable=fileMessage(parts.at(-1),textState,source);
        fileProblems.push({name:parts.at(-1),state:textState,message:contentUnavailable});
      } else content=source.read(parts,optional);
      if(contentUnavailable) { /* said above */ }
      else if(content===undefined) contentUnavailable=NOT_HERE;
      else {
        requireThat(digest(content)===revision.sha256,'Artifact changed; save a new revision instead');
        location=source.location?.(parts);
      }
      for(const file of revision.files ?? []) {
        requireThat(typeof file.name==='string' && file.name.startsWith(revision.id+'-') && /^[A-Za-z0-9][\w.-]{0,159}$/.test(file.name),'Invalid supporting file reference');
        const at=[...entry.dir,'revisions',file.name];
        if(isOutside && allowUnavailable) {
          const state=fileState(source,at,file.sha256);
          if(state!=='ok') fileProblems.push({name:file.name,state,message:fileMessage(file.name,state,source),...(state==='office-differs' ? {link:source.location(at)} : {})});
          continue;
        }
        if(!verifyFiles && !optional) continue;
        requireThat(!isOutside || fileState(source,at,file.sha256)!=='missing',fileMessage(file.name,'missing',source));
        const bytes=source.read(at,optional,null);
        if(bytes===undefined) filesUnavailable.push(file.name);
        else requireThat(!verifyFiles || digest(bytes)===file.sha256,'Supporting file changed; save a new revision instead');
      }
    } catch(error) {
      if(!allowUnavailable || error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
      contentUnavailable=error.message;
    }
  }
  let approval = null;
  if (revision.approval) {
    requireThat(revision.approval.taskId === task.id, 'Approval must belong to the producing task');
    const approvalTask = data.load(taskPath(revision.approval.taskId));
    approval = byId(approvalTask.approvals, revision.approval.approvalId, 'approval');
    // approve-output requires a recorded approver. Reading one back does not: a task brought in from Early
    // may name a person this workspace has not brought in; the views show them as an unrecorded reviewer.
    key(approval.approverId, 'approver ID');
    requireThat(approval.decision === 'approved' &&
      approval.outputId === entry.record.id &&
      approval.revisionId === revision.id && approval.approvedUse?.trim(), 'Approval does not match this revision');
  }
  return { revision, content, approval, ...(revision.link?{link:revision.link}:{}), ...(location?{location}:{}),...(contentUnavailable?{contentUnavailable}:{} ),
    ...(filesUnavailable.length?{filesUnavailable,filesNote:FILES_NOT_HERE}:{}),...(fileProblems.length?{fileProblems}:{}) };
}

function refreshDashboard(data, company, crmSnapshots = [], preview = false, afterSave = false) {
  // Its team sees this company on the web, so no page is made here. Approved outcomes still get their files, which Early doesn't keep.
  if (seenOnWeb(company)) {
    if (preview) return { webUrl: webAddress(company) };
    // First what may have to be loaded, and then the files.
    const toRecord = workflowsToRecord(data);
    requireLoaded();
    return { webUrl: webAddress(company), outcomes: placedOutcomes(data, company), ...toRecord };
  }
  let published;
  {
    try {
      const { repository, ref, manifest } = distribution();
      const source = execFileSync('gh', ['api', '--hostname', 'github.com', '-H', 'Accept: application/vnd.github.raw+json',
        `repos/${repository}/contents/${manifest}?ref=${encodeURIComponent(ref)}`],
        {encoding:'utf8', timeout:5000, stdio:['ignore','pipe','ignore']});
      const {plugins} = JSON.parse(source);
      // Both IDs share one version; until the release marketplace lists teamearly, read early-teams'.
      const version = (plugins.find(p => p.name === pluginId()) ?? plugins.find(p => p.name === OLD_ID))?.version;
      if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid marketplace version');
      published = {version, date:new Date().toISOString().slice(0,10)};
    } catch {
      published = {unavailable:true};
      process.stderr.write('Marketplace check unavailable; no cached version shown.\n');
    }
  }
  // No lock for the dashboard: it is rebuilt from records and each file is replaced in one step, so the
  // next refresh fixes any overlap. Placing outcomes removes owned files, so it takes a lock on this
  // computer; two computers sharing a synced folder are not excluded (outcome.json's version check limits the effect).
  const upgrade=requireDashboardUpgrade(data,published,preview);
  if(upgrade){
    const {dashboardNotice,...pluginUpdate}=upgrade;
    const prefix=afterSave ? 'Saved successfully. ' : '';
    const dashboardWarning=[
      prefix+'Dashboard refresh skipped. Upgrade TeamEarly to v'+pluginUpdate.requiredVersion+' or later.',
      ...pluginUpgradeCommands().map(({host,commands})=>[host,...commands].join('\n')),
      pluginUpgradeFollowUp
    ].join('\n\n');
    process.stderr.write(dashboardWarning+'\n');
    return {dashboardStatus:'update-required',dashboardWarning,pluginUpdate,
      ...(dashboardNotice ? {dashboardNotice} : {})};
  }
  // Place approved outcomes first, so the dashboard rendered next shows the result.
  const outcomes = preview ? undefined : placedOutcomes(data, company);
  const result = renderDashboard(data,company,published,crmSnapshots,preview);
  if (outcomes) result.outcomes = outcomes;
  return preview ? result : Object.assign(result, workflowsToRecord(data));
}

/** Where a company created in Early is seen; undefined for every other company. */
const webAddress = company => seenOnWeb(company) ? backendConnection(new URL('../', import.meta.url)).webUrl : undefined;

/** The link that ends the reply about a hire: the web for a company in Early, its own dashboard for one only on this computer. */
function dashboardLink(data, company) {
  const file = path.join(data.root, 'dashboard', 'index.html');
  const link = company.earlyCompanyId ? backendConnection(new URL('../', import.meta.url)).webUrl : fs.existsSync(file) ? pathToFileURL(file).href : undefined;
  return link ? { dashboardLink: link, next: 'End the reply about this hire with a clickable Markdown link to dashboardLink, exactly as given.' } : {};
}

function placedOutcomes(data, company) {
  nameFolders(data, company);
  try { return data.withRecoverableLock(['outcomes-placement.lock'], () => placeOutcomes(data, company)); }
  catch (error) { return {placed:[],pending:[],conflicts:[],notConnected:[],skipped:[],warning:'Outcomes were not placed this time: ' + withoutPaths(error.message)}; }
}

/** Writes where a result's files are now in its finished tasks: no activity of its own, as nobody did anything. */
const writeFolders = (data, changes) => { for (const { taskId, outcome } of changes) data.write(taskPath(taskId), json(withQuietChange(data.load(taskPath(taskId)), { outcome }))); };
/** The same for the results just placed in a company that isn't kept in Early. What was asked for is done, whatever happens here. */
function tellFoldersHere(data, placed) {
  for (const { outputId } of placed) try { writeFolders(data, folderChanges(data, outputId) ?? []); } catch { /* The task's next save has it. */ }
}

/** The operations that end in a reply about a task's results. */
const showsResults = new Set(['save-output', 'approve-output', 'complete-step', 'close-task', 'save-outcome-summary', 'save-update-outcome', 'resume-task']);
const RESULT_FILES_NOTE = 'The dashboard has the task and its approved summary, never these files or their text. Give the user these links and say that the files are on this computer.';

/** For a company seen on the web: the files of a task's latest results, which only this computer can open. */
function filesOnThisComputer(data, company, taskId) {
  if (!seenOnWeb(company)) return {};
  const latest = new Map(data.load(taskPath(taskId)).steps.flatMap(step => step.produced).map(({ outputId, revisionId }) => [outputId, revisionId]));
  const results = [...latest].flatMap(([outputId, revisionId]) => {
    const entry = localOutput(data, outputId), revision = entry?.record.revisions?.find(item => item.id === revisionId);
    if (!revision) return [];
    let files;
    // The change is already saved, so a file that can't be read never makes the command fail.
    try { files = resultFiles(data, entry, company.id, revision); }
    catch (error) { return [{ outputId, title: entry.record.title, approved: Boolean(revision.approval), files: [], problem: withoutPaths(error.message) }]; }
    return files.length ? [{ outputId, title: entry.record.title, approved: Boolean(revision.approval), files }] : [];
  });
  return results.length ? { filesOnThisComputer: { note: RESULT_FILES_NOTE, results } } : {};
}

/** The offer to record what the lists only hide. It only counts; workflow-cleanup previews each change when it runs. */
function workflowsToRecord(data) {
  try {
    const count = pendingWorkflowCount(data);
    return count ? {workflowCleanup:{count,command:'workflow-cleanup'}} : {};
  } catch (error) {
    // The offer is optional: a refresh never fails for it, but says why it could not check.
    const workflowCleanup = {error:'Could not check for hidden workflows to record: ' + error.message};
    process.stderr.write(workflowCleanup.error + '\n');
    return {workflowCleanup};
  }
}

/** How many workflow-cleanup changes are pending, without previewing them. */
function pendingWorkflowCount(data) {
  const org = data.load(data.orgPath);
  const repository = personaRepository(data);
  const tasks = finishedTasks(data);
  // Only of the AI employees this command was about: the others' texts are not loaded just for this offer.
  return org.hires.filter(hire => textsHere(hire.id)).reduce((count, hire) => count + pendingWorkflowRecords(personaView(repository, hire), tasks, () => openTasksOf(data,hire.id,()=>tasks)).length, 0);
}

/**
 * The workflow changes that record, as data Early keeps, what TeamEarly otherwise hides only when it
 * lists workflows (pendingWorkflowRecords). Each is previewed as a normal `playbook` change, so its
 * checks apply; one they refuse (such as an onboarding workflow with an open step) is left out and
 * stays hidden as before. With `save`, every change is saved as that approved change, with its reason
 * and the approving person, after the person approved this preview's reviewToken.
 */
function workflowCleanup(data, company, args = {}, save = false) {
  requireThat(Object.keys(args).every(name => ['reviewToken','approverId'].includes(name)),
    'Workflow cleanup takes only reviewToken and approverId');
  const org = withHierarchy(data.load(data.orgPath));
  const repository = personaRepository(data);
  needTexts();
  const configOrg = {...org, hires:org.hires.map(hire => currentPersona(repository, hire))};
  const tasks = finishedTasks(data);
  const changes = configOrg.hires.flatMap(hire => {
    const openTasks = () => openTasksOf(data,hire.id,()=>tasks), context = {repository, companyId:company.id, org:configOrg, tasks:openTasks};
    const view = personaView(repository, hire);
    return pendingWorkflowRecords(view, tasks, openTasks).flatMap(({playbookId, action, change, reason}) => {
      const request = {hireId:hire.id, action, playbookId, ...(change ? {change} : {}), reason};
      let preview;
      try {
        preview = configurePersona(context, 'playbook', request, false);
      } catch (error) {
        if (error instanceof PersonaConfigError) return [];
        throw error;
      }
      const replaced = change && view.getPlaybook(change.replacesDefault);
      return [{request, preview, context, listed:{hireId:hire.id, name:view.profile.name, playbookId,
        title:view.getPlaybook(playbookId).title, action:replaced ? 'replace-default' : 'archive',
        ...(replaced ? {replacesDefault:change.replacesDefault, replacedTitle:replaced.title} : {}), reason}}];
    });
  });
  const listed = changes.map(item => item.listed);
  const reviewToken = digest(json([company.id, changes.map(item => item.preview.reviewToken)]));
  if (!save) return listed.length ? {status:'preview', changes:listed, reviewToken} : {status:'none', changes:[]};
  requireThat(listed.length, 'Nothing to record: the saved workflows already match what TeamEarly shows');
  requireThat(args.reviewToken === reviewToken, 'The workflows changed; preview and approve again');
  byId(org.humans, key(args.approverId, 'approver ID'), 'approver');
  const saved = changes.map(({request, preview, context}) => configurePersona(context, 'playbook',
    {...request, reviewToken:preview.reviewToken, approverId:args.approverId}, true, {bookkeeping:true}));
  return {status:'saved', changes:listed,
    saved:saved.map(({hireId, target, revision}) => ({hireId, playbookId:target.playbookId, revision}))};
}

/** The tasks not completed that this AI employee has a step in, and `more` task IDs; in a folder all tasks, so the caller still has to choose. */
const openTasksOf = (data, hireId, read = data => data.dirs(['work']).map(taskId => data.load(taskPath(taskId))), more = []) =>
  looksFor([{kind:'task',where:{employee:hireId,open:true}},...more.map(id=>({kind:'task',id}))],()=>read(data));
/** Says at once whose texts are read next, or everyone's: a company in memory then loads them together. */
const needTexts = hires => looksFor(hires ? hires.map(({id})=>({kind:'employee-texts',id})) : [{kind:'employee-texts'}],()=>{});
/** The tasks that tell which work each AI employee has finished. A company in memory has Early's own answer for those it did not load. */
const finishedTasks = data => [...onlyLoaded(()=>readableTasks(data)),...finishedWork()];

// A synced file can be caught mid-write; read it once more after a short pause. Other errors are final.
// Read tasks as the dashboard does; one unreadable task must not break a workflow list.
function readableTasks(data) {
  return data.dirs(['work']).flatMap(taskId => {
    try { return [settled(() => data.load(taskPath(taskId)))]; } catch { return []; }
  });
}

function settled(read) {
  try { return read(); }
  catch (error) {
    if (!(error instanceof SyntaxError) && !error.code) throw error;
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
    return read();
  }
}

// Attachments of a current revision whose bytes no longer match, or are gone (outputs from Early may lack them).
function changedAttachments(data, entry, revision) {
  const source = outputContentStore(data, entry);
  const fromEarly = data.isFile([...entry.dir, 'early.json']);
  return (revision.files ?? []).filter(file => {
    const bytes = source.read([...entry.dir, 'revisions', file.name], true, null);
    return bytes === undefined ? !fromEarly : digest(bytes) !== file.sha256;
  }).map(file => file.name);
}

// An approved outcome as the dashboard shows it: the files in its Outcomes folder and whether the
// approved version is placed. Text is embedded only for a workspace outcome without an HTML file.
function placedView(data, company, entry, revision) {
  let placement;
  try { placement = outcomePlacement(data, entry, company.id, revision); }
  catch (error) { placement = {state:'pending', reason:withoutPaths(error.message)}; }
  const files = placement.files ?? [];
  const newer = Number(placement.placedRevision?.slice(1)) > Number(revision.id.slice(1));
  const status = placement.state === 'current' ? undefined : newer ? revision.id + ' approved here; ' + placement.placedRevision + ', a newer version, is in the folder.' :
    revision.id + ' approved; ' + (placement.placedRevision ? placement.placedRevision + ' shown, placement pending' : 'placement pending') + ': ' + placement.reason;
  const markdown = files.find(file => file.format === 'md' && file.href);
  const htmlFiles = files.filter(file => file.format === 'html' && file.href);
  if (entry.record.storageId && placement.state === 'current' && markdown && htmlFiles.length !== 1) {
    // Read the exact approved revision through the existing department-storage preview.
    // Only its preview link goes into the shared dashboard; the original MD link remains the placed file.
    const preview = revisionFileAccess(data, entry, revision, [], true)?.files.find(file => file.format === 'md');
    if (preview?.previewHref) markdown.previewHref = preview.previewHref;
    else markdown.previewUnavailable = true;
  }
  const embed = !entry.record.storageId && !htmlFiles.length && markdown;
  let note;
  if (embed) {
    try { note = fs.readFileSync(path.join(data.root, ...markdown.path.split('/')), 'utf8'); } catch { note = undefined; }
  }
  if (note === undefined && !files.some(file => file.href)) {
    const where = revision.link && revision.sha256 === undefined ? 'This outcome is kept at <' + revision.link + '>.' : undefined;
    note = '# ' + entry.record.title + '\n\n' + [where, status ?? (where ? undefined : 'Not placed in Outcomes yet.')].filter(Boolean).join('\n\n') + '\n';
  }
  return { access:{label:'Outcomes · ' + (placement.label ?? 'not available here'), files}, external:!note || Boolean(entry.record.storageId),
    placement:{state:placement.state, path:placement.path ?? null, main:placement.main ?? null, placedRevision:placement.placedRevision ?? null, ...(status ? {status} : {})},
    ...(note !== undefined ? {note} : {}) };
}

// One unreadable or changed record marks only itself "Needs review"; the rest of the dashboard renders.
function renderDashboard(data, company, published, crmSnapshots, preview) {
  const needsReview = [];
  const review = (parts, error) => needsReview.push({ path: parts.join('/'), reason: error.message });
  const tasks = data.dirs(['work']).flatMap((taskId) => {
    try { return [settled(() => data.load(taskPath(taskId)))]; }
    catch (error) { review(taskPath(taskId), error); return []; }
  });
  tasks.sort((a, b) => String(b.planApprovedAt).localeCompare(String(a.planApprovedAt)));
  const outcomes = [];
  const taskRevisions = [];
  const outcomeRecords = [];
  for (const fn of data.dirs(['outputs'])) {
    for (const category of data.dirs(['outputs', fn])) {
      for (const outputId of data.dirs(['outputs', fn, category])) {
        const dir = ['outputs', fn, category, outputId];
        let record;
        try {
          record = settled(() => data.load([...dir, 'output.json']));
          requireThat(record.id === outputId && Array.isArray(record.revisions), 'Output ID does not match its folder');
        } catch (error) { review([...dir, 'output.json'], error); continue; }
        const group = outcomeGroup({dir,record}, () =>
          review([...dir, 'output.json'], new Error('Invalid saved Outcome group; showing the original category')));
        const working = isWorkingOutput(record, category);
        const latest = record.revisions.at(-1)?.id;
        for (const {id} of record.revisions) {
          const historical = id !== latest && id !== record.currentApprovedRevisionId;
          const draft = id !== record.currentApprovedRevisionId;
          // Only the latest and the approved revision are read and embedded; earlier ones open from their files.
          let saved, problem;
          try {
            saved = settled(() => checkedRevision(data, { dir, record }, id,{metadataOnly:Boolean(record.storageId) || historical,allowUnavailable:true,verifyFiles:false}));
            if (!draft) requireThat(saved.approval, 'Current approved revision has no matching approval');
            // Department storage is checked when this machine can reach it; its content is never embedded.
            let changed = [];
            if (!historical) {
              try { changed = changedAttachments(data, { dir, record }, saved.revision); }
              catch (error) { if (!record.storageId || error.code !== 'OUTCOME_STORAGE_UNAVAILABLE') throw error; }
            }
            if (changed.length) problem = new Error('Supporting file changed since it was saved: ' + changed.join(', '));
          } catch (error) { problem = error; }
          if (problem) review([...dir, 'revisions', id], problem);
          // A rendition that cannot be read marks the revision instead of stopping the refresh.
          const flag = error => { if (!problem) { problem = error; review([...dir, 'revisions', id], error); } };
          const revision = saved?.revision ?? record.revisions.find(r => r.id === id);
          const approval = saved?.approval ?? null;
          const content = saved?.content ?? '';
          const revisionLink = saved?.link;
          if (!working && saved) outcomeRecords.push({dir,title:record.title,recordMetadata:record.recordMetadata,revision,approval});
          const revisionFile = [...dir, 'revisions', id + '.md'];
          // A link revision, an earlier revision, or one brought in from Early without its text opens a short note instead.
          const note = revisionLink && revision.sha256 === undefined ? '# '+record.title+'\n\nThis revision is kept at <'+revisionLink+'>.\n'
            : !saved ? '# '+record.title+'\n\nThis revision needs review: '+problem.message+'\n'
            : historical ? '# '+record.title+'\n\nEarlier revision '+id+' is not embedded in the dashboard. '+(record.storageId
              ? 'It is kept in department storage; open it through TeamEarly.' : data.isFile(revisionFile)
              ? 'Use Open raw to read it from the workspace.' : NOT_HERE)+'\n'
            : saved.contentUnavailable === NOT_HERE ? '# '+record.title+'\n\n'+NOT_HERE+'\n' : undefined;
          // An explicit "Open ..." link identifies a designed rendition, not an incidental citation.
          const renditions = new Map();
          const renditionPaths = new Set();
          for (const match of content.matchAll(/^<!-- early-teams-rendition: ([a-f0-9]{64}) ([\w./-]+) -->\r?$/gm)) {
            const [,hash,relative] = match;
            if (relative.startsWith('/')) continue;
            const parts = path.posix.normalize([...dir,'revisions',relative].join('/')).split('/');
            const format = parts.at(-1).split('.').at(-1);
            if (!['html','pdf'].includes(format) || !dir.every((part,i)=>parts[i]===part) ||
                !parts.slice(dir.length,-1).every(part=>/^[\w-]+$/.test(part)) ||
                !/^[A-Za-z0-9][\w.-]*$/.test(parts.at(-1))) continue;
            renditionPaths.add(parts.join('/'));
            if (!data.isFile(parts)) continue;
            let bytes;
            try { bytes=settled(() => data.read(parts,false,null)); } catch (error) { flag(error); continue; }
            if (digest(bytes)===hash) renditions.set(format,{parts,bytes});
          }
          const link = content.match(/^\[Open [^\]]+\]\(([^)]+\.html)\)/im)?.[1];
          let asset;
          if (link && !link.startsWith('/') && /^[\w./-]+$/.test(link)) {
            const parts = path.posix.normalize([...dir, 'revisions', link].join('/')).split('/');
            if (parts.length >= 5 && parts.slice(0, 3).every((v,i) => v === dir[i]) &&
                parts.slice(0,-1).every(v => /^[A-Za-z0-9][\w-]{0,119}$/.test(v)) &&
                /^[A-Za-z0-9][\w.-]*$/.test(parts.at(-1))) {
              renditionPaths.add(parts.join('/'));
              if (data.isFile(parts)) asset = parts;
            }
          }
          // A mutable legacy rendition is a preview, never proof of approved bytes.
          if (!draft || id !== latest || content.includes('<!-- early-teams-rendition:')) asset = undefined;
          asset = renditions.get('html')?.parts || (asset?.at(-1).endsWith('.html') ? asset : undefined);
          const pdf = renditions.get('pdf')?.bytes.toString('base64');
          const legacyPdf = !pdf && legacyOutcomeFile(content,id,'pdf');
          const originalPdf = legacyPdf && data.isFile([...dir,legacyPdf]) ? [...dir,legacyPdf].join('/') : undefined;
          const legacyHtml = !renditions.has('html') && legacyOutcomeFile(content,id,'html');
          const originalHtml = legacyHtml && data.isFile([...dir,legacyHtml]) ? [...dir,legacyHtml] : undefined;
          let originalHtmlText;
          try { originalHtmlText = originalHtml ? embedLegacyReportImages(settled(() => data.read(originalHtml)),dir,data) : undefined; }
          catch (error) { flag(error); }
          if(originalHtml) renditionPaths.add(originalHtml.join('/'));
          const headline = content.match(/^# (.+)$/m)?.[1]?.trim().slice(0, 120);
          if (draft && asset && !dir.every((v,i) => asset[i] === v)) asset = undefined;
          // An unverified HTML preview is read later for embedding; check it here so a failure only marks this revision.
          if (asset && !renditions.has('html')) {
            try { settled(() => data.read(asset)); } catch (error) { flag(error); asset = undefined; }
          }
          // The record's choice; a file beside it that disagrees is a newer local choice (the
          // dashboard's buttons, an earlier plugin version) not yet carried into the record.
          const file=draft ? undefined : visibilityFile(data,dir);
          const visibilityInvalid=Boolean(file?.invalid);
          const chosen=draft || visibilityInvalid ? undefined : file ? file.visible : recordVisible(record);
          let visible=chosen ?? !working;
          if(visibilityInvalid){
            visible=false;
            console.warn('Skipped Outcomes card: invalid '+[...dir,VISIBILITY_FILE].join('/'));
          }

          // Keep the former visibility choice for working outputs already listed by older versions.
          const legacyListing = record.outputKind === 'working' && !revision.meetingRef && chosen !== undefined && visible;
          const listed = !draft && Boolean(approval) && (!working || legacyListing);
          // The approved outcome opens from its Outcomes folder; earlier versions are history, opened from their revisions.
          const placed = listed && !working && revision.id === record.currentApprovedRevisionId ? placedView(data, company, {dir,record}, revision) : null;
          (listed ? outcomes : taskRevisions).push({ visible, visibilityInvalid, historical, working, ...(problem ? {needsReview:problem.message} : {}), ...(!draft ? {approvedRevision:true} : {}),
            dir, group, title: record.title, recordMetadata:record.recordMetadata, revision, approval, renditionPaths:[...renditionPaths], headline,
            ...(placed ?? {access:revisionFileAccess(data,{dir,record},revision,[...renditions.values()].map(v=>v.parts),Boolean(record.storageId)||historical), external:Boolean(record.storageId),
              asset, html:renditions.get('html')?.bytes.toString('utf8'), pdf, originalPdf, originalHtml, originalHtmlText, ...(note?{note}:{})}) });
        }
      }
    }
  }
  outcomes.sort((a, b) => String(b.approval.decidedAt ?? '').localeCompare(String(a.approval.decidedAt ?? '')));
  const org = withHierarchy(settled(() => data.load(data.orgPath)));
  const repository = personaRepository(data);
  org.hires = org.hires.map(hire => {
    try { return currentPersona(repository, hire); }
    catch (error) { review([...data.peoplePath, hire.id], error); return hire; }
  });
  if(!preview) {
    try { refreshTeamReadmes(data, company, org); } catch (error) { review(['organization', 'teams'], error); }
  }
  let meetings = [], workflow;
  try { ({meetings,workflow}=meetingReporting(data,preview)); } catch (error) { review(['meetings'], error); }
  let poolRoles = [];
  try { poolRoles = talentPoolRoleList(resolveTalentPool(),{withContent:true}); } catch {} // the dashboard never fails on it
  const dashboard = writeDashboard(data, company, org, tasks, outcomes, published, taskRevisions, meetingSnapshot(meetings,crmSnapshots), preview, workflow, outcomeRecords, needsReview, poolRoles);
  return { dashboard, ...(needsReview.length ? { needsReview } : {}) };
}

function playbookFile(data, hireId, playbookId) {
  return [...data.peoplePath, key(hireId, 'hire ID'), 'playbooks', key(playbookId, 'workflow ID') + '.md'];
}

function readPlaybook(data, hireId, playbookId, { historical = false } = {}) {
  key(playbookId, 'workflow ID');
  const org = data.load(data.orgPath);
  const hire = [...org.hires, ...(org.retiredHires ?? [])].find(item => item.id === hireId);
  requireThat(hire, 'Unknown hire: ' + hireId);
  const view = personaView(personaRepository(data), hire);
  const mode = view.getPlaybook(playbookId);
  requireThat(mode || !view.ids.some(id => id.toLowerCase() === playbookId.toLowerCase()),
    'Use the exact case of the existing workflow ID');
  requireThat(mode, unknownWorkflowMessage(playbookId));
  requireThat(historical || !mode.archived, 'Workflow is archived: ' + playbookId);
  return mode.content;
}

// Named playbooks are additive: never `default`, never a case-insensitive duplicate.
function checkNewPlaybooks(existingIds, playbooks) {
  const taken = new Set(existingIds.map((name) => name.toLowerCase()));
  for (const [playbookId, content] of Object.entries(playbooks)) {
    const lower = key(playbookId, 'workflow ID').toLowerCase();
    requireThat(lower !== 'default', 'Choose a named business workflow ID');
    requireThat(!assistantPlaybooks.some(book => book.id === lower), 'Reserved assistant workflow ID: ' + playbookId);
    requireThat(!taken.has(lower), 'Workflow already exists: ' + playbookId);
    taken.add(lower);
    text(content, 'Named workflow content');
  }
}

function planSteps(steps, org, data) {
  requireThat(Array.isArray(steps) && steps.length, 'At least one step is required');
  const ids = new Set();
  const actors = [...org.humans, ...org.hires];
  needTexts(org.hires.filter(hire => steps.some(step => step?.contributorId === hire.id)));
  const plan = steps.map((step) => {
    const stepId = key(step.id, 'step ID');
    requireThat(!ids.has(stepId), 'Duplicate step: ' + stepId);
    ids.add(stepId);
    byId(actors, step.contributorId, 'contributor');
    const dependsOn = step.dependsOn ?? [];
    requireThat(Array.isArray(dependsOn), 'Dependencies must be an array');
    const inputs = typeof step.inputs === 'string' ? [step.inputs.trim()].filter(Boolean) : step.inputs ?? [];
    requireThat(Array.isArray(inputs), 'Step inputs must be a list, such as ["The attendee list"]');
    const kind = step.kind ?? 'work';
    requireThat(kind === 'work' || kind === 'review', 'Step kind must be work or review');
    if (kind === 'review') {
      byId(org.humans, step.contributorId, 'human reviewer');
      requireThat(dependsOn.length, 'A review must depend on the work it reviews');
    }
    const hire = org.hires.find((person) => person.id === step.contributorId);
    requireThat(hire || step.playbookId === undefined, 'Only hired colleagues use workflows');
    const workMode = hire ? { playbookId: step.playbookId ?? null } : {};
    if (hire) {
      const view = personaView(personaRepository(data), hire);
      if (workMode.playbookId !== null) {
        readPlaybook(data, hire.id, workMode.playbookId);
        requireThat(view.workflowIds.includes(workMode.playbookId),
          'Choose a named business workflow or omit playbookId for one-off work');
      }
      workMode.personaConfigAtStart = personaBaseline(view, workMode.playbookId);
    }
    return { id: stepId, title: text(step.title, 'Step title'), contributorId: step.contributorId, kind,
      ...workMode, dependsOn, inputs, expectedOutput: step.expectedOutput ?? null,
      status: 'pending', actualContributorIds: [], produced: [] };
  });
  requireThat(plan.some((step) => org.hires.some((hire) => hire.id === step.contributorId)),
    'Choose a hired colleague for at least one step');
  const pending = new Map(plan.map((step) => [step.id, step]));
  const done = new Set();
  while (pending.size) {
    const ready = [...pending.values()].filter((step) => step.dependsOn.every((dep) => done.has(dep)));
    requireThat(ready.length, 'Task plan contains a cycle or missing dependency');
    for (const step of ready) { pending.delete(step.id); done.add(step.id); }
  }
  return plan;
}

function dependsOnStep(task, step, producerId) {
  const pending = [...step.dependsOn];
  const seen = new Set();
  while (pending.length) {
    const current = pending.pop();
    if (current === producerId) return true;
    if (!seen.has(current)) pending.push(...byId(task.steps, current, 'dependency').dependsOn);
    seen.add(current);
  }
  return false;
}

function assignedToRetiredHire(step, org) {
  return org.retiredHires?.some(h => h.id === step.contributorId) ?? false;
}

function writableStep(task, args, org) {
  requireThat(task.status !== 'completed', 'Task is complete: use update-outcome for a new version of the same result, or start a new task for another one');
  const step = byId(task.steps, args.stepId, 'step');
  requireThat(!assignedToRetiredHire(step, org), 'Assigned employee is retired; start a separate task');
  requireThat(step.dependsOn.every((dep) => byId(task.steps, dep, 'dependency').status === 'done'),
    'Finish the dependencies first');
  byId([...org.humans, ...org.hires], args.contributorId, 'actual contributor');
  return step;
}

function finishStep(step, contributorId) {
  if (!step.actualContributorIds.includes(contributorId)) step.actualContributorIds.push(contributorId);
  step.status = 'done';
}

/** GitHub pull request addresses in text, such as a step note or an output link. */
const PULL_REQUEST = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/g;

/**
 * What a task still needs before it is complete: its unfinished steps, and the latest revision from
 * this task of each deliverable it produced that has no approval yet. Also lists the GitHub pull
 * requests its outputs and step notes name, so a session can check whether one was merged.
 */
function taskReadiness(data, task, brief = '', findOutput = outputId => localOutput(data, outputId)) {
  const pendingSteps = task.steps.filter(step => step.status !== 'done').map(step => ({ stepId: step.id,
    title: step.title, contributorId: step.contributorId, kind: step.kind ?? 'work', dependsOn: step.dependsOn ?? [] }));
  const pendingApprovals = [];
  const links = [brief, ...task.steps.map(step => step.note ?? '')];
  const outputIds = new Set(task.steps.flatMap(step => (step.produced ?? []).map(ref => ref.outputId)));
  for (const outputId of outputIds) {
    const entry = findOutput(outputId);
    if (!entry) { pendingApprovals.push({ outputId, revisionId: null, title: null, unavailable: true }); continue; }
    for (const revision of entry.record.revisions) if (revision.producedBy?.taskId === task.id && revision.link) links.push(revision.link);
    if (isWorkingOutput(entry.record, entry.dir[2])) continue;
    const latest = entry.record.revisions.findLast(revision => revision.producedBy.taskId === task.id);
    if (!latest || !task.approvals.some(approval => approval.outputId === outputId &&
        approval.revisionId === latest.id && approval.decision === 'approved')) {
      pendingApprovals.push({ outputId, revisionId: latest?.id ?? null, title: entry.record.title, ...(latest?.link ? { link: latest.link } : {}) });
    }
  }
  const pullRequests = [...new Set(links.flatMap(text => String(text).match(PULL_REQUEST) ?? []))];
  return { pendingSteps, pendingApprovals, pullRequests };
}

/**
 * The part of taskReadiness a step or approval result reports: what is left, or null when complete.
 * `outcomeSummary` is true while the task has no approved outcome summary: approving it completes the task.
 */
function stillNeeded(data, task) {
  if (task.status === 'completed') return null;
  const { pendingSteps, pendingApprovals } = taskReadiness(data, task);
  return { steps: pendingSteps.map(({ stepId, title, contributorId, kind }) => ({ stepId, title, contributorId, kind })),
    approvals: pendingApprovals, outcomeSummary: !task.outcome?.approvedAt };
}

/**
 * Completes the task once every step is done, the latest revision of each deliverable from it is
 * approved and the owner approved its outcome summary, recording when and by whom: `by` is whoever's
 * action completed it (usually the owner approving the summary), `at` that action's time. A completed
 * task never reopens, so both stay.
 */
function completeTaskIfReady(data, task, by, at) {
  if (task.status === 'completed') return false;
  const { pendingSteps, pendingApprovals } = taskReadiness(data, task);
  if (pendingSteps.length || pendingApprovals.length || !task.outcome?.approvedAt) return false;
  Object.assign(task, { status: 'completed', completedAt: at, completedBy: by });
  return true;
}

/** When a task last changed, as the dashboard's activity feed dates it (feedback included). */
function taskLastActivity(task) {
  return [task.recordMetadata?.updatedAt, task.recordMetadata?.createdAt, task.planApprovedAt,
    ...(task.feedback ?? []).map(entry => entry.recordedAt)]
    .filter(value => typeof value === 'string' && Number.isFinite(Date.parse(value)))
    .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null;
}

/**
 * The order to record a task's unfinished steps in when its owner closes it: each after the steps
 * it depends on. Review steps list the latest revisions from the steps they review, which closing
 * records as reviewed.
 */
function closingPlan(data, task) {
  const done = new Set(task.steps.filter(step => step.status === 'done').map(step => step.id));
  const pending = task.steps.filter(step => step.status !== 'done');
  const order = [];
  while (pending.length) {
    const index = pending.findIndex(step => (step.dependsOn ?? []).every(dep => done.has(dep)));
    requireThat(index >= 0, 'Task plan contains a cycle or missing dependency');
    const [step] = pending.splice(index, 1);
    done.add(step.id);
    const reviewed = step.kind !== 'review' ? undefined : task.steps.filter(other => dependsOnStep(task, step, other.id))
      .flatMap(other => other.produced.map(ref => ref.outputId)).filter((id, i, all) => all.indexOf(id) === i)
      .flatMap(outputId => {
        const entry = localOutput(data, outputId);
        const latest = entry?.record.revisions.at(-1);
        return latest && latest.producedBy.taskId === task.id ? [{ outputId, revisionId: latest.id }] : [];
      });
    order.push({ step, reviewed });
  }
  return order;
}

const earlyOn = () => backendConnection(new URL('../', import.meta.url)).storage === 'backend';
const startsInEarly = () => backendConnection(new URL('../', import.meta.url)).startsInEarly === true;

/** A new, empty company with its owner, checked but not saved. */
function newCompany(args, ownerId = id('human')) {
  const at = now();
  const timeZone = args.timeZone === undefined
    ? normalizeWorkspaceTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? 'UTC'
    : normalizeWorkspaceTimeZone(args.timeZone);
  requireThat(timeZone, 'Use a valid IANA workspace time zone');
  // A zone the user chose counts as set; one detected from this machine does not.
  const company = stampRecord({ id: id('company'), name: companyName(args.name), schemaVersion: 2, timeZone,
    ...(args.timeZone === undefined ? {} : { timeZoneSetAt: at }), ...(args.local === true ? { onlyHere: true } : {}),
    ...(args.existing === undefined ? {} : { earlyCompanyId: key(args.existing,'existing') }) },null,at);
  refuse(lineProblem(text(args.ownerName, 'Human owner'), 'The owner\'s name', PERSON_NAME_MAX_LENGTH));
  const owner = stampRecord({ id: ownerId, name: text(args.ownerName, 'Human owner') },null,at,undefined,ownerId);
  const org = withHierarchy({ ownerId: owner.id, humans: [owner], teams: [], positions: [], hires: [] });
  stampRecord(org.positions[0],null,at);
  return { company, owner, org };
}

/** Where the company of a folder that was opened from Early goes on: {continuesIn}, its working copy, or {continuesInEarly}, its ID when it has none; {} while it is still here. */
function continuesFrom(config, root, companyId) {
  // A teammate didn't move it, but opened it from Early and has the same folder. The copy that an earlier build made is such a folder too.
  const at = readConfig(config).companies?.find(({workspace,previousWorkspace,earlierCopy})=>[previousWorkspace,earlierCopy?.path].includes(root) && companyIdAt(config,workspace) !== undefined)?.workspace ??
    movedTo(readMigration(migrationFile(config,root,companyId)));
  const id = companyIdAt(config,at);
  return !at ? {} : id === undefined ? {continuesIn:at} : {continuesInEarly:id};
}
/** The same in words, or undefined. */
const whereItContinues = ({continuesIn,continuesInEarly}) => continuesInEarly ? 'continues there, as the company with the ID '+continuesInEarly : continuesIn && 'continues in '+continuesIn;

/** One company never goes on in two places: once it goes on elsewhere, the folder at `root` is only read. */
function refuseMoved(config, root, company) {
  const continues = whereItContinues(continuesFrom(config,root,company.id));
  if (continues) throw Object.assign(new Error(company.name+' has moved to Early and '+continues+'. This older folder is only for reading now, so nothing was changed'),{code:'COMPANY_MOVED'});
}

function execute(command, args, options, locked = false) {
  // EARLY_TEAMS_CONFIG moves the saved default elsewhere, for tests that must never see a real one.
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  if(command==='company') return companyOperation(args,{config,confirmed:options.confirm===true,openWorkspace,personNamed,personWithId,
    continues:(root,companyId)=>whereItContinues(continuesFrom(config,root,companyId)),
    createCompany:(payload,workspace)=>execute('create-company',payload,{...options,workspace,reviewed:true}),
    webUrl:webAddress,startsInEarly:startsInEarly(),earlyOn:earlyOn(),checkNew:newCompany,addInEarly:payload=>createInEarly(payload,options,config)});
  const selection = options.workspace;
  const pinnedId = options['company-id'];
  const checked = (value) => openWorkspace(value);
  const checkPin = (company) => {
    requireThat(pinnedId === undefined || pinnedId === company.id,
      'Company ID mismatch; reselect the workspace before continuing');
  };
  function setDefault(root, companyId) {
    withCompanyConfigLock(config, () => {
      const previous = readConfig(config);
      replaceFile(config, json({ ...previous, defaultWorkspace: root, defaultCompanyId: companyId }));
    });
  }
  if (command === 'workspace') {
    const result = { configPath: config, defaultWorkspace: null, defaultCompany: null, active: null };
    try {
      const settings = readConfig(config);
      const withoutFolder = companyIdAt(config, settings.defaultWorkspace) !== undefined;
      result.defaultWorkspace = withoutFolder ? null : settings.defaultWorkspace ?? null;
      if (withoutFolder) result.defaultCompany = checked(settings.defaultWorkspace).company;
      else if (result.defaultWorkspace !== null) {
        const {company: candidate, data: selectedData} = checked(result.defaultWorkspace);
        const registered = (settings.companies ?? []).find(entry => {
          try { return fs.realpathSync(entry.workspace) === selectedData.root; } catch { return false; }
        });
        const expectedId = settings.defaultCompanyId ?? registered?.id;
        requireThat(!expectedId || candidate.id === expectedId, 'Default company ID changed; explicitly select a company before continuing');
        result.defaultCompany = candidate;
      }
    } catch (error) { result.defaultError = error.message; }
    if (selection) {
      const { data, company } = checked(selection);
      checkPin(company);
      // The company's creation time as Early keeps it: null when not recorded or only estimated.
      const previousWorkspace = previousWorkspaceOf(data.root,company.id);
      const previousId = previousWorkspace && JSON.parse(store(previousWorkspace).read(['company.json'],true) ?? '{}').id;
      const continues = continuesFrom(config,data.root,company.id), copy = companyIdAt(config,data.root) === undefined ? undefined : earlierCopyOf(config,company.id);
      result.active = { path: data.root, company, ...(previousWorkspace ? {previousWorkspace} : {}), ...(previousId && previousId !== company.id ? {previousCompanyId:previousId} : {}), ...(copy ? {earlierCopy:{path:copy.path,companyId:copy.id}} : {}), ...continues, ...(keptInEarly(company) && !Object.keys(continues).length ? {savesInEarly:true} : {}), ...(seenOnWeb(company) ? {webUrl:webAddress(company)} : {}), ...(company.onlyHere ? {onlyHere:true} : {}), createdAt: authorshipOf(company.recordMetadata).createdAt,
        sessionHumanId: sessionHumanId(config, company.id, () => data.load(data.orgPath).humans) };
    }
    return result;
  }
  if (command === 'create-company') {
    requireThat(options.reviewed === true || args.local === true || args.existing !== undefined || !startsInEarly(), 'New companies are created in Early, with company add. Nothing was created');
    const { company, owner, org } = newCompany(args);
    if (args.makeDefault === true) readConfig(config);
    // The company operation has checked its own preview, folder included.
    if (options.reviewed !== true) {
      const reviewToken = companyReviewToken({...args, path: null, where: args.local ? 'here' : args.existing ? 'existing ' + args.existing : undefined});
      if (options.confirm !== true) return { status: 'preview', name: company.name, ownerName: owner.name, workspace: absolute(selection), reviewToken, next: companyPreviewNext(args, earlyOn()) };
      requireReviewedCompany(args, reviewToken);
    }
    const data = store(newFolder(selection));
    data.create(organizationPaths(company.schemaVersion).orgPath,
      json(org));
    data.create(companyPath, json(company));
    if (args.makeDefault === true) setDefault(data.root, company.id);
    // The company operation adds its own.
    return { ...(options.reviewed === true ? {} : companySavedNext(args, earlyOn())), company, workspace: data.root, owner, savedDefault: args.makeDefault === true };
  }
  requireThat(selection || !pinnedId || (readConfig(config).companies ?? []).some(({ id }) => id === pinnedId), 'This company is not open on this computer. Open it with open-from-early first');
  requireThat(selection, 'Pass the confirmed --workspace path; use workspace to inspect the saved default');
  const { data: files, company } = checked(selection);
  const data = options.locked ? withoutLocked(files,options.locked) : files; // only while moving to Early
  requireThat(readOnly.has(command) || (personaOperations.has(command) && personaReadOnly(args)) || departmentPreview(command,args) || pinnedId, 'Pass the confirmed --company-id for this workspace');
  checkPin(company);
  if (!readOnly.has(command) && !(personaOperations.has(command) && personaReadOnly(args)) && !departmentPreview(command,args)) refuseMoved(config,data.root,company);
  if (command === 'workspace-use' || command === 'workspace-set-default') {
    if (command === 'workspace-set-default') setDefault(data.root, company.id);
    return { company, workspace: data.root, savedDefault: command === 'workspace-set-default' };
  }
  if (!locked && personaWriters.has(command) && !departmentPreview(command,args) &&
      (!personaOperations.has(command) || !personaReadOnly(args))) {
    try {
      return data.withRecoverableLock(['persona-configuration.lock'], () => execute(command, args, options, true));
    } catch (error) {
      if (personaOperations.has(command) && error.code === 'WORKSPACE_LOCKED') {
        throw new PersonaConfigError('concurrent-write', error.message);
      }
      throw error;
    }
  }
  if (command === 'workspace-timezone' || command === 'save-workspace-timezone') {
    requireThat(Object.keys(args).every(key=>['timeZone','reviewToken','timeZoneSetAt'].includes(key)), 'Unexpected workspace time zone field');
    const current=normalizeWorkspaceTimeZone(company.timeZone);
    if (args.timeZone===undefined) return {companyId:company.id,timeZone:current??'UTC',configured:Boolean(current),
      timeZoneSetAt:company.timeZoneSetAt ?? null};
    const timeZone=normalizeWorkspaceTimeZone(args.timeZone);
    requireThat(timeZone,'Use a valid IANA workspace time zone');
    const reviewToken=digest(json([company.id,company.timeZone??null,timeZone]));
    if(command==='workspace-timezone') return {status:'preview',companyId:company.id,before:current??'UTC',after:timeZone,reviewToken};
    requireThat(args.reviewToken===reviewToken,'Preview the current workspace time zone before saving');
    const timeZoneSetAt=args.timeZoneSetAt===undefined ? now() : validTime(args.timeZoneSetAt,'timeZoneSetAt');
    // Unchanged: keep the stored time; a supplied timeZoneSetAt is only for an actual change.
    if(company.timeZone===timeZone) return {status:'unchanged',companyId:company.id,timeZone,timeZoneSetAt:company.timeZoneSetAt ?? null};
    data.write(companyPath,json(stampRecord({...company,timeZone,timeZoneSetAt},company)));
    return {status:'saved',companyId:company.id,timeZone,timeZoneSetAt};
  }
  if (command === 'migrate-organization') return migrateOrganization(data, company);
  if (command === 'start-team') {
    requireThat(Object.keys(args).every(field=>field === 'approverId'),'start-team takes only approverId');
    // Every role first, so a Talent pool without one of them stops before anyone is hired.
    const roleIds = ['ceo',...STARTING_HEADS.map(head=>head[3])];
    const poolFor = roleId => options['talent-pool'] ? absolute(options['talent-pool']) : talentPoolForRole(roleId)?.dir;
    const missing = roleIds.filter(roleId => {
      const pool = poolFor(roleId);
      return !pool || !fs.existsSync(path.join(pool,'roles',...roleId.split('/'),'persona.md'));
    });
    requireThat(!missing.length,'The Talent pool in use has no '+missing.join(', ')+
      '; nothing was created. Update TeamEarly or bring in a newer Talent pool, then run start-team again');
    const roles = Object.fromEntries(roleIds.map(roleId=>[roleId,talentPoolRole(options,roleId)]));
    // What a run already made stays: a filled seat keeps its holder, an existing department is not created again.
    const before = data.load(data.orgPath);
    const holderOf = seat => {
      const hire = seat?.hireId ? before.hires.find(item=>item.id === seat.hireId && !item.retiredAt) : null;
      const human = seat?.humanId ? before.humans.find(item=>item.id === seat.humanId) : null;
      return hire ? {hireId:hire.id,name:hire.name,roleTitle:hire.roleTitle ?? null} : human ? {hireId:null,name:human.name,roleTitle:null} : null;
    };
    const teamOf = functionKey => before.teams.find(team=>team.functionKey === functionKey);
    const headSeatOf = team => before.positions.find(position=>position.kind === 'function-lead' && position.teamId === team.id);
    // The company-knowledge approval covers the starting team: each step previews and saves at once.
    const save = (preview,save,request) => execute(save,{...request,approverId:args.approverId,
      reviewToken:execute(preview,request,options,true).reviewToken},options,true);
    const hire = (roleId,more) => {
      const {fields} = frontMatter(roles[roleId].source);
      return save('preview-hire','hire',{roleId,name:'a/'+fields.defaultName,responsibilities:fields.description,...more}).hire;
    };
    const created = [];
    const kept = [];
    const ceo = holderOf(before.positions.find(position=>position.kind === 'ceo'));
    if (ceo) kept.push({...ceo,department:null});
    else created.push({hire:hire('ceo',{leadership:'ceo'}),department:null});
    for (const [functionKey,name,purpose,roleId] of STARTING_HEADS) {
      const department = (before.departments ?? []).find(item=>item.functionKey === functionKey);
      const existingTeam = department ? teamOf(functionKey) : null;
      const teamId = existingTeam ? existingTeam.id
        : save('department-create','department-create',{functionKey,name,purpose}).headSeat.teamId;
      const holder = existingTeam ? holderOf(headSeatOf(existingTeam)) : null;
      if (holder) kept.push({...holder,department:department.name});
      else created.push({hire:hire(roleId,{leadership:'function-lead',teamId}),department:department?.name ?? name});
    }
    return {created:created.map(({hire,department})=>({hireId:hire.id,name:hire.name,roleTitle:hire.roleTitle,department})),
      ...(kept.length ? {kept} : {}),
      // The starting team gets the closing message, not each new hire's first-task flow.
      nextStep:'Deliver onboarding-guidance with company-context-ready now (the closing message), filled from this result. Do not start the new-hire first-task flow for these leaders.'};
  }
  const org = withHierarchy(data.load(data.orgPath));
  const repository = personaRepository(data);
  if (command === 'workflow-migration' || command === 'save-workflow-migration') needTexts();
  if (command === 'workflow-migration' || command === 'save-workflow-migration')
    return migrateWorkflowTypes(data,company,org,repository,personaView,args,command==='save-workflow-migration');
  if (command === 'workflow-cleanup' || command === 'save-workflow-cleanup')
    return workflowCleanup(data,company,args,command==='save-workflow-cleanup');
  const effectiveHire = hire => currentPersona(repository, hire);
  /**
   * A department's head seat as Early keeps it: its title, its holder by display name and holderKey. A seat an AI
   * employee holds for a human (after a takeover) is that person's. Reads only; a department with
   * no seat yet shows the open seat department create would make.
   */
  const departmentHead = department => {
    const seat = org.positions.find(position=>position.kind === 'function-lead' && department.teamIds.includes(position.teamId));
    const hire = seat?.hireId ? org.hires.find(item=>item.id === seat.hireId) : null;
    const humanId = seat?.humanId ?? hire?.humanId;
    const human = humanId ? org.humans.find(item=>item.id === humanId) : null;
    const holder = human ? {kind:'person',name:human.name} :
      hire ? {kind:'ai_employee',name:effectiveHire(hire).name} : {kind:'open',name:null};
    // The workspace ID of who holds the seat, null while it is open; Early keeps it outside the digest.
    const holderKey = human ? human.id : hire ? hire.id : null;
    return {title:seat?.title ?? 'Head of '+department.name,holder,holderKey,seat};
  };
  const departmentOfTeam = teamId => org.teams.find(team=>team.id === teamId)?.functionKey ?? null;
  /** A person as Early keeps them; a person with no title or team of their own takes their seat's. Reads only. */
  const personRecord = human => {
    const seat = org.positions.find(position=>position.humanId === human.id);
    const title = earlyText(human.title) || earlyText(seat?.title);
    const record = {person:human.id,name:earlyText(human.name),title:title || null,
      department:departmentOfTeam(human.teamId ?? seat?.teamId)};
    return withUnsendable({...record,...authorshipOf(human.recordMetadata),sha256:personDigest(record),
      early:departmentEarlyLink(human) ?? null},personProblem(record));
  };
  /**
   * An AI employee as Early keeps it, active or retired, with its current profile name, the title a
   * person gave it (null while it shows its role's), the schedule labels of its active workflows,
   * in workflow order, and the key of the workflow that represents its paired person's own
   * perspective (virtualMePlaybook; null when none was chosen). Like the paired person, it stays
   * when the employee retires. Which job runs a schedule stays here. Reads only.
   */
  let companyTasks;
  const employeeRecord = (hire,statusField = org.earlyKeepsEmployeeStatus === true,item) => {
    const current = effectiveHire(hire);
    const view = personaView(repository,hire);
    const optional = value => earlyText(value) || null;
    // Active workflows, bundled personal-assistant ones included: a schedule set on any of them shows.
    const schedules = view.activeIds.filter(playbookId => earlyText(view.schedule(playbookId)?.label)).sort((a,b) => a < b ? -1 : a > b ? 1 : 0)
      .map(playbookId => ({workflow:playbookId,label:earlyText(view.schedule(playbookId).label)}));
    // A profile edit keeps the title it was shown under, which is the role's until someone changes it.
    const profileTitle = optional(view.latest({kind:'profile'})?.after?.title);
    const title = profileTitle !== optional(hire.roleTitle) ? profileTitle : null;
    const record = {employee:hire.id,name:earlyText(current.name),department:departmentOfTeam(hire.teamId),
      role:{id:earlyText(hire.roleId),version:optional(hire.roleVersion),title:optional(hire.roleTitle),source:hire.roleSource ?? 'catalog'},
      responsibilities:earlyText(current.responsibilities),title,schedules,manager:hire.managerId ?? null,pairedPerson:hire.humanId ?? null,
      retiredAt:hire.retiredAt ? new Date(hire.retiredAt).toISOString() : null,virtualMePlaybook:hire.virtualMePlaybookId ?? null};
    const early = departmentEarlyLink(hire) ?? null;
    if (!statusField) return withUnsendable({...record,...authorshipOf(current.recordMetadata),sha256:employeeDigest(record),
      early},employeeProblem(record));
    // As the dashboard shows it: its New hire (or Start) badge and its card's business workflow count.
    // A retired employee has no card: never new, and no count.
    companyTasks ??= finishedTasks(data);
    const retired = record.retiredAt !== null;
    const newHire = !retired && showsNewHire(view,companyTasks);
    const status = {...record,newHire,workflowCount:retired ? null :
      dashboardWorkflowIds(view,companyTasks,newHire,org.humans.some(human=>human.id === hire.humanId)).length};
    const sha256 = employeeDigest(status);
    // The digest it last matched in Early before Early kept these fields: only they are added.
    const legacySha256 = employeeDigest(record);
    // Saved from here without them and never linked, it is that same record: only they are added.
    const link = early ?? (item && withoutStatus(item) && item.sha256 === legacySha256 ? {revision:item.revision,sha256:item.sha256} : null);
    return withUnsendable({...status,...authorshipOf(current.recordMetadata),sha256,
      ...(legacySha256 !== sha256 && link?.sha256 === legacySha256 ? {legacySha256} : {}),early:link},employeeProblem(status));
  };
  const allHires = () => [...org.hires,...(org.retiredHires ?? [])];
  /**
   * Each document of the hires (one, or all), with its content, digest and Early link; reads only.
   * With summaryField (Early keeps a workflow's description as its own field), a description goes as
   * that field; otherwise in the text, as before that field. With replacesDefaultField (Early keeps
   * the shared Assistant default a workflow replaces), that goes too; otherwise never. With
   * workflowFieldsField (Early keeps a workflow's type and onboarding as fields, and so the other two),
   * those go as fields and the text keeps only what Early does not keep; otherwise the full header.
   * workflowFieldsField left out follows the organization's record of what Early's results showed.
   * With sourceField (Early keeps where a workflow came from, and so the workflow fields too), its
   * source and sourceVersion go as fields too; left out, the organization's record decides.
   */
  const documentsOf = (employee,{summaryField = false,replacesDefaultField = false,workflowFieldsField,sourceField} = {}) => {
    const hires = employee === undefined ? allHires() : [byId(allHires(),key(employee,'employee'),'employee')];
    // Early showed it keeps the fields (an upload result carried them): use that form even when not told.
    const withSource = sourceField ?? (workflowFieldsField !== false && org.earlyKeepsWorkflowSource === true);
    const withWorkflow = withSource || (workflowFieldsField ?? org.earlyKeepsWorkflowFields === true);
    const withReplaced = withWorkflow || replacesDefaultField || org.earlyKeepsReplacedDefaults === true;
    return hires.flatMap(hire => hireDocuments(personaView(repository,hire),hire,
      data.read([...data.peoplePath,hire.id,'onboarding.md'],true),summaryField || withWorkflow,true,withWorkflow,withSource)
      .map(({replacesDefault,legacyWorkflow = [],...document}) => {
      const digested = withReplaced ? {...document,replacesDefault} : document;
      const early = departmentEarlyLink({early:hire.earlyDocuments?.[documentLinkKey(document.kind,document.key)]}) ?? null;
      // The full-header digest it last matched in Early: only its type and onboarding move into fields.
      const movedFrom = legacyWorkflow.find(sha256 => sha256 === early?.sha256);
      return {...digested,sha256:documentDigest(digested),...(movedFrom ? {legacySha256:movedFrom} : {}),
        // Internal to the upload: the value it always sends, the digest an Early without the field
        // keeps, and whether it went in the field form.
        sent:{replacesDefault,sha256WithoutReplaced:documentDigest(document),workflowFields:withWorkflow,source:withSource},
        early};
    }));
  };
  /** One document by employee, kind and key ("" for role and onboarding); throws when there is none. */
  const documentId = item => {
    requireThat(item && typeof item === 'object' && DOCUMENT_KINDS.includes(item.kind),'kind must be one of '+DOCUMENT_KINDS.join(', '));
    const docKey = ['role','onboarding'].includes(item.kind) ? (item.key ?? '') : key(item.key,'document key');
    requireThat(docKey === '' || !['role','onboarding'].includes(item.kind),'A '+item.kind+' document has no key');
    return {employee:key(item.employee,'employee'),kind:item.kind,key:docKey};
  };
  /**
   * Which document fields Early keeps, as the command says: summaryField (descriptions as their own
   * field) and replacesDefaultField (the shared default a workflow replaces), each true or false;
   * false when left out.
   */
  const documentFieldsOf = ({summaryField,replacesDefaultField,workflowFieldsField,sourceField}) => {
    requireThat(summaryField === undefined || typeof summaryField === 'boolean','summaryField must be true or false');
    requireThat(replacesDefaultField === undefined || typeof replacesDefaultField === 'boolean','replacesDefaultField must be true or false');
    requireThat(workflowFieldsField === undefined || typeof workflowFieldsField === 'boolean','workflowFieldsField must be true or false');
    requireThat(sourceField === undefined || typeof sourceField === 'boolean','sourceField must be true or false');
    // workflowFieldsField and sourceField true or false when Early's list says (an explicit false wins
    // over a stale record); left out (Early listed nothing), the organization's record decides.
    return {summaryField:summaryField === true,replacesDefaultField:replacesDefaultField === true,
      ...(workflowFieldsField === undefined ? {} : {workflowFieldsField}),...(sourceField === undefined ? {} : {sourceField})};
  };
  const findDocument = (documents,{employee,kind,key:docKey}) => documents.find(item=>
    item.employee === employee && item.kind === kind && item.key === docKey);
  /**
   * Whether a document is still only what a bring-in from Early starts with and never matched Early:
   * 'placeholder' for a role with no text of its own, 'starter' for the Talent pool's role text or the
   * default onboarding (which an AI employee hired here may have too), otherwise null. An older plugin
   * whose session ended between two downloads left these with no mark (earlyPending).
   */
  const starterOf = document => {
    if (document.early || !['role','onboarding'].includes(document.kind)) return null;
    const hire = allHires().find(item=>item.id === document.employee);
    if (document.kind === 'onboarding') return document.content === defaultOnboarding(hire.responsibilities) ? 'starter' : null;
    const role = {id:hire.roleId,version:hire.roleVersion ?? null,title:hire.roleTitle ?? null,source:hire.roleSource ?? 'catalog'};
    if (document.content === rolePlaceholder(role)) return 'placeholder';
    return document.content === importedRole(options,role).source ? 'starter' : null;
  };
  /** Whether an AI employee looks new here though Early's record (`item`) no longer has it so. */
  const newOnlyHere = (hire,item) => !hire.retiredAt && item?.newHire === false && !withoutStatus(item) &&
    showsNewHire(personaView(repository,hire),companyTasks ??= finishedTasks(data));
  /**
   * Whether an older plugin left an AI employee half brought in: never linked, with its role still a
   * placeholder, a schedule from Early for a workflow that is not here yet, a New hire badge here that
   * Early's record of it (`item`) no longer has (it is never new again, so what ended that is not here
   * yet), or fewer business workflows here than `item` counts. Its record would lose those schedules
   * or that count in Early, or get the badge back, so it is not offered until its documents are in.
   * Returns what it waits for: 'documents', 'task' (only a completed task is missing), or null.
   */
  const leftUnfinished = (hire,item) => {
    if (hire.early || hire.earlyPending) return null;
    const view = personaView(repository,hire);
    const here = new Set([...view.ids,...view.inherited.map(book=>book.id)]);
    if (view.state.revisions.some(({target,broughtIn})=>broughtIn && target.kind === 'schedule' &&
      !here.has(target.playbookId) && view.schedule(target.playbookId))) return 'documents';
    if (starterOf({employee:hire.id,kind:'role',content:view.profile.role,early:hire.earlyDocuments?.[documentLinkKey('role','')]}) === 'placeholder') return 'documents';
    if (!item || hire.retiredAt) return null;
    companyTasks ??= finishedTasks(data);
    // A workflow archived here counts, as Early may not know yet. Two that Early's count leaves out do
    // not: one that came in archived, and an onboarding workflow left over once it was no longer new,
    // which Early says it is even while it still looks new here.
    const paired = org.humans.some(human=>human.id === hire.humanId);
    const leftover = item.newHire === false ? leftoverOnboardingIds(view,companyTasks,{noLongerNew:true}) : new Set();
    const missing = item.workflowCount > view.ids.filter(playbookId=>{
      const book = view.getPlaybook(playbookId);
      return book && (book.workflowType ?? 'company') === 'company' && !(paired && book.category) && !leftover.has(playbookId) &&
        !(book.archived && view.latest({kind:'playbook',playbookId})?.broughtIn);
    }).length;
    return missing ? 'documents' : newOnlyHere(hire,item) ? 'task' : null;
  };
  /** Records (or forgets) that Early keeps New hire and workflow count, as its list or save result showed; returns whether that changed. */
  const recordStatusField = statusField => {
    if (statusField === (org.earlyKeepsEmployeeStatus === true)) return false;
    if (statusField) org.earlyKeepsEmployeeStatus = true;
    else delete org.earlyKeepsEmployeeStatus;
    return true;
  };
  /** Records that a document matches an Early revision on its hire; returns whether that changed anything. */
  const linkDocument = ({employee,kind,key:docKey},early) => {
    const hire = allHires().find(item=>item.id === employee);
    const linkKey = documentLinkKey(kind,docKey);
    const current = departmentEarlyLink({early:hire.earlyDocuments?.[linkKey]});
    if (current?.revision === early.revision && current.sha256 === early.sha256) return false;
    hire.earlyDocuments = {...hire.earlyDocuments,[linkKey]:early};
    return true;
  };
  /** Records that a person or employee matches an Early revision; shared by both mark commands. */
  const markSynced = (label,field,records,toRecord,extra = []) => {
    requireThat(Object.keys(args).every(name=>[field,'earlyRevision','sha256','earlySha256',...extra].includes(name)),
      'Mark '+label+' synced takes '+field+', earlyRevision, sha256'+extra.map(name=>', '+name).join('')+' and earlySha256');
    const recordId = key(args[field],field);
    const revision = earlyRevisionOf(args.earlyRevision);
    const target = records.find(item=>item.id === recordId);
    requireThat(target,'There is no '+label+' '+recordId);
    requireThat(args.sha256 === toRecord(target).sha256,'The '+label+' changed since it was compared; read it and compare again');
    requireThat(args.earlySha256 === args.sha256,'Early\'s revision is not the same '+label+'; compare again');
    const early = departmentEarlyLink(target);
    if (early?.revision === revision && early.sha256 === args.sha256) return {[field]:recordId,early,changed:false};
    target.early = {revision,sha256:args.sha256};
    editOrg();
    return {[field]:recordId,early:target.early,changed:true};
  };
  const initialOrg = structuredClone(org);
  /**
   * Who a change is made by: the first person or AI employee on record that the command names
   * (approver, actor, contributor, plan approver, owner), or undefined when it names none.
   */
  const commandAuthor = () => {
    const known = [...initialOrg.humans,...initialOrg.hires,...(initialOrg.retiredHires ?? [])].map(record=>record.id);
    return [args.approverId,args.actorId,args.contributorId,args.planApprovedBy,args.ownerId]
      .find(value => typeof value === 'string' && known.includes(value));
  };
  // A link to the Early revision a record matched is bookkeeping, not a change to the record.
  const SYNC_LINKS = ['early','earlyDocuments','earlyPending'];
  /** What the owner is told once, when the company gets its first other person and nobody else can open its outcomes. */
  const firstTeammate = (by = sessionHumanId(config,company.id,()=>initialOrg.humans)) => by === org.ownerId && keptInEarly(company) && Array.isArray(company.outcomeStorage) && !company.outcomeStorage.some(place=>place.default === true)
    && initialOrg.humans.length === 1 && org.humans.length === 2
    ? {next:'Tell the owner once, in one line, and end with it: "' + org.humans.find(human=>human.id !== org.ownerId).name + ' can\'t open your outcomes yet, because the company folder is only on this computer. To share them, choose a company folder in a drive you both share." Choosing one follows host-skills/early-teams/shared-outcomes.md.'} : {};
  const editOrg = (by = commandAuthor()) => {
    const at = now();
    withHierarchy(org);
    for (const key of ['humans','teams','positions','hires','departments','retiredHires']) {
      const prior = key === 'retiredHires' ? [...initialOrg.hires,...(initialOrg.retiredHires ?? [])] : initialOrg[key] ?? [];
      stampChangedRecords(org[key] ?? [],prior,record=>record.id ?? record.functionKey,at,by,SYNC_LINKS);
    }
    data.write(data.orgPath,json(org));
  };
  const configPath = hireId => [...data.peoplePath,hireId,'persona-config.json'];
  /** The Early revision an AI employee being brought in waits for, as its link: {revision, sha256}. */
  const earlyLinkOf = ({revision,sha256}) => ({revision,sha256});
  /**
   * Whether an AI employee being brought in (earlyPending) is now Early's, but perhaps for its manager:
   * here that is whoever heads its department. Linked, a differing manager is a change here to send.
   */
  const matchesEarlyButManager = (hire,statusField) => {
    const record = employeeRecord(hire,statusField);
    const {sha256,manager} = hire.earlyPending;
    return record.sha256 === sha256 || (manager !== undefined && employeeDigest({...record,manager}) === sha256);
  };
  /**
   * The digest of an AI employee's own values here while it is being brought in, without what its documents
   * and its department's head decide (New hire, workflow count, manager): it changes only when someone
   * changes the employee. Every schedule label counts, also of a workflow still to come.
   */
  const comingDigest = hire => {
    const view = personaView(repository,hire);
    const scheduled = [...new Set(view.state.revisions.filter(entry=>entry.target.kind === 'schedule').map(entry=>entry.target.playbookId))].sort();
    return employeeDigest({...employeeRecord(hire,false),manager:null,schedules:scheduled
      .map(workflow=>({workflow,label:earlyText(view.schedule(workflow)?.label)})).filter(entry=>entry.label)});
  };
  /**
   * Whether an AI employee was changed here (renamed, given other responsibilities, retired …) while it
   * was being brought in: that change stays, and is one to send once its documents are in. One an older
   * plugin left without `here` is compared with Early's record instead, while `item` is still that revision.
   */
  const changedWhileComing = (hire,statusField,item) => {
    const {here,kept,revision,sha256,manager} = hire.earlyPending;
    if (kept || here) return kept === true || comingDigest(hire) !== here;
    if (!item || item.revision !== revision || item.sha256 !== sha256) return false;
    return employeeDigest({...employeeRecord(hire,statusField),manager:manager === undefined ? item.manager ?? null : manager,
      schedules:Array.isArray(item.schedules) ? item.schedules : [],
      ...(statusField ? {newHire:item.newHire === true,workflowCount:item.workflowCount ?? null} : {})}) !== sha256;
  };
  /**
   * Ends the bring-in of an AI employee whose documents are all in: it is linked to the Early revision
   * it waited for when it is that one, or when what differs was changed here (then a change to send).
   * Returns whether it was linked.
   */
  const finishComing = (hire,statusField) => {
    const linked = matchesEarlyButManager(hire,statusField) || changedWhileComing(hire,statusField);
    if (linked) hire.early = earlyLinkOf(hire.earlyPending);
    delete hire.earlyPending;
    return linked;
  };
  /**
   * Whether an AI employee is still being brought in from Early (its documents never all came in).
   * Until team-from-early finishes it, it and its documents are never offered to send: what is here
   * may still be a placeholder, and would replace Early's.
   */
  const stillComing = employee => Boolean(allHires().find(hire=>hire.id === employee)?.earlyPending);
  /** A department's one team, by key; refuses a department this workspace lacks. */
  const teamOf = functionKey => {
    const team = org.teams.find(item=>item.functionKey === functionKey);
    requireThat(team,'This workspace has no '+functionKey+' department');
    return team;
  };
  /** Early's who and when for a record, for the sign-in question; never its values. */
  const earlyVersion = item => ({revision:item.revision,sha256:item.sha256,updatedBy:item.updatedBy ?? null,
    changedAt:item.changedAt ?? null,savedBy:item.savedBy ?? null,savedAt:item.savedAt ?? null});
  /**
   * What Early has that this workspace lacks, and what only Early changed, by record type, from
   * Early's lists exactly as returned. A record changed here, or on both sides, is left to the other
   * sign-in rules. Reads only. Each entry keeps Early's item (`item`) for import-team.
   */
  const teamFromEarly = input => {
    requireThat(input && Object.keys(input).every(name=>[...TEAM_LISTS,'reviewToken'].includes(name)),
      'Takes '+TEAM_LISTS.join(', ')+', each exactly as Early returned it');
    const early = Object.fromEntries(TEAM_LISTS.map(name=>[name,earlyList(input[name],name)]));
    const statusField = early.employees.length ? earlyKeepsEmployeeStatus(early.employees) : org.earlyKeepsEmployeeStatus === true;
    const form = earlyDocumentForm(early.documents);
    const localDepartments = departments(org);
    const plannedDepartments = early.departments.flatMap(item => {
      if (typeof item.department !== 'string') return [];
      const local = localDepartments.find(department=>department.functionKey.toLowerCase() === item.department.toLowerCase());
      // A key that differs here only by case stays as it is; the department rules name it.
      if (local && local.functionKey !== item.department) return [];
      const saved = local && (org.departments ?? []).find(department=>department.functionKey === local.functionKey);
      const change = earlyChange(local && {sha256:departmentDigest(local.name,local.purpose),early:departmentEarlyLink(saved) ?? null},item);
      return change ? [{functionKey:item.department,name:item.name,change,...(local ? {before:{name:local.name,purpose:local.purpose}} : {}),...earlyVersion(item),item}] : [];
    });
    const newDepartments = new Set(plannedDepartments.filter(entry=>entry.change === 'new').map(entry=>entry.functionKey));
    const plannedPeople = early.people.flatMap(item => {
      if (typeof item.person !== 'string') return [];
      const human = org.humans.find(person=>person.id === item.person);
      const change = earlyChange(human && personRecord(human),item);
      return change ? [{person:item.person,name:item.name,change,...(human ? {before:{name:human.name}} : {}),...earlyVersion(item),item}] : [];
    });
    const plannedEmployees = early.employees.flatMap(item => {
      if (typeof item.employee !== 'string') return [];
      const hire = allHires().find(record=>record.id === item.employee);
      // One brought in whose documents never all came in is brought in again, to finish it.
      const pending = Boolean(hire?.earlyPending) && savedInEarly(item);
      const change = pending ? 'update' : earlyChange(hire && employeeRecord(hire,statusField),item);
      // Changed here meanwhile, it keeps its record; only its documents still come in.
      if (pending && changedWhileComing(hire,statusField,item)) {
        return [{employee:item.employee,name:effectiveHire(hire).name,change,retired:Boolean(hire.retiredAt),pending:true,kept:true,
          before:{name:effectiveHire(hire).name},...earlyVersion(item),item}];
      }
      return change ? [{employee:item.employee,name:item.name,change,retired:item.retiredAt != null,...(pending ? {pending:true} : {}),
        ...(hire ? {before:{name:effectiveHire(hire).name}} : {}),...earlyVersion(item),item}] : [];
    });
    // Names stay unique among active AI employees: say up front which one here holds the name of one
    // coming in, under the name and state each will have, since import-team refuses that one.
    const planned = new Map(plannedEmployees.filter(entry=>!entry.kept).map(entry=>[entry.employee,entry.item]));
    const activeHere = org.hires.flatMap(hire => {
      const incoming = planned.get(hire.id);
      return incoming?.retiredAt != null ? [] : [{employee:hire.id,name:incoming?.name ?? effectiveHire(hire).name,
        inEarly:early.employees.some(item=>item.employee === hire.id && savedInEarly(item))}];
    });
    for (const entry of plannedEmployees) {
      if (entry.retired || entry.kept || typeof entry.name !== 'string') continue;
      const holder = activeHere.find(other=>other.employee !== entry.employee && aiNameKey(other.name) === aiNameKey(entry.name));
      if (holder) entry.nameTakenBy = holder;
    }
    const newEmployees = new Set(plannedEmployees.filter(entry=>entry.change === 'new').map(entry=>entry.employee));
    const pendingEmployees = new Set(plannedEmployees.filter(entry=>entry.pending).map(entry=>entry.employee));
    const plannedHeads = early.heads.flatMap(item => {
      if (typeof item.department !== 'string') return [];
      const department = localDepartments.find(entry=>entry.functionKey === item.department);
      const head = department && departmentHead(department);
      const change = department ? earlyChange({sha256:departmentHeadDigest(head.title,head.holder),early:departmentEarlyLink(head.seat) ?? null},item)
        : newDepartments.has(item.department) && savedInEarly(item) ? 'new' : null;
      return change ? [{functionKey:item.department,title:item.title,holder:item.holder ?? null,change,
        ...(head ? {before:{title:head.title,holder:head.holder}} : {}),...earlyVersion(item),item}] : [];
    });
    const localDocuments = new Map();
    const documentsHere = employee => {
      if (!localDocuments.has(employee)) localDocuments.set(employee,documentsOf(employee,form));
      return localDocuments.get(employee);
    };
    const plannedDocuments = early.documents.flatMap(item => {
      if (typeof item.employee !== 'string' || !DOCUMENT_KINDS.includes(item.kind) || typeof (item.key ?? '') !== 'string') return [];
      const id = {employee:item.employee,kind:item.kind,key:item.key ?? ''};
      const hire = !newEmployees.has(id.employee) && allHires().find(record=>record.id === id.employee);
      if (!hire && !newEmployees.has(id.employee)) return [];
      const local = hire ? findDocument(documentsHere(id.employee),id) : undefined;
      // Guidance removed in Early that isn't here either: nothing to bring in.
      if (!local && item.sha256 === REMOVED_GUIDANCE_DIGEST) return [];
      // A pending employee's document not yet linked to Early's revision is still to come.
      // One linked to that revision, or a newer one (the list is older), is not.
      const pending = pendingEmployees.has(id.employee) && savedInEarly(item) &&
        !(local?.early?.revision === item.revision && local.early.sha256 === item.sha256) && !(local?.early?.revision > item.revision);
      // One still as a bring-in starts it was never changed here: Early's comes in.
      const starter = !pending && local && savedInEarly(item) && local.sha256 !== item.sha256 && starterOf(local);
      const change = pending ? (local ? 'update' : 'new') : starter ? 'update' : earlyChange(local,item);
      return change ? [{...id,title:item.title ?? null,change,...(pending ? {pending:true} : {}),localSha256:local?.sha256 ?? null,...earlyVersion(item),item}] : [];
    });
    // Said once: schedule labels come in without their jobs, and a role this plugin has in another version.
    const scheduled = plannedEmployees.filter(entry=>!entry.kept && entry.item.retiredAt == null && Array.isArray(entry.item.schedules) &&
      entry.item.schedules.length && (entry.change === 'new' || JSON.stringify(entry.item.schedules) !==
        JSON.stringify(employeeRecord(allHires().find(hire=>hire.id === entry.employee),statusField).schedules)))
      .map(entry=>entry.name);
    const roleVersions = plannedEmployees.filter(entry=>entry.change === 'new' && typeof entry.item.role?.id === 'string').flatMap(entry => {
      const role = {id:entry.item.role.id.trim(),version:entry.item.role.version ?? null,title:entry.item.role.title ?? null,source:entry.item.role.source ?? 'catalog'};
      const snapshot = importedRole(options,role);
      return snapshot.custom || snapshot.installed === role.version ? [] :
        [{employee:entry.employee,name:entry.name,roleId:role.id,version:role.version,installed:snapshot.installed}];
    });
    const plan = {departments:plannedDepartments,people:plannedPeople,employees:plannedEmployees,heads:plannedHeads,documents:plannedDocuments};
    const names = new Map([...allHires().map(hire=>[hire.id,effectiveHire(hire).name]),...plannedEmployees.map(entry=>[entry.employee,entry.name])]);
    const nameOf = employee => names.get(employee) ?? null;
    const count = Object.values(plan).reduce((total,list)=>total+list.length,0);
    // Never linked and new only here, with every document in: what ended that in Early is a completed
    // task that is not here. Nothing of its record reaches Early until the task is.
    const waitingForTask = early.employees.filter(savedInEarly).flatMap(item => {
      const hire = allHires().find(record=>record.id === item.employee);
      return hire && !hire.early && !hire.earlyPending && newOnlyHere(hire,item) &&
        !plannedDocuments.some(entry=>entry.employee === item.employee) ? [{employee:hire.id,name:effectiveHire(hire).name}] : [];
    });
    return {plan,statusField,form,early,count,notes:{schedules:scheduled,roleVersions,managers:managersAfterImport(org,plan,nameOf),waitingForTask}};
  };
  /** The plan as the user sees it, without Early's items, and the review token that binds it. */
  const teamPlanView = ({plan,count,notes}) => {
    const view = Object.fromEntries(Object.entries(plan).map(([name,list])=>[name,list.map(({item,...entry})=>entry)]));
    return {...view,count,notes,reviewToken:digest(json([company.id,'import-team',view,notes.managers]))};
  };
  /**
   * Brings in what teamFromEarly planned: departments, then people, AI employees and head seats,
   * each from Early's item. Every record is checked once all are written (a member's manager is
   * whoever holds its department's head seat): one whose digest is not Early's is refused, the rest
   * are written again without it, until every one written is Early's (an AI employee whose only
   * difference is its manager is kept: see sameButManager). One refusal never stops the
   * rest. An AI employee whose documents are still to come is checked without what they decide
   * (schedules, New hire and workflow count) and linked once they are in (see the download).
   */
  const importTeam = ({plan,statusField,form}) => {
    const snapshot = structuredClone(org);
    const journal = [];
    const newFolders = [];
    const keep = parts => {
      const name = parts.join('/');
      if (!journal.some(entry=>entry.name === name)) journal.push({name,parts,before:data.read(parts,true)});
    };
    const put = (parts,content) => { keep(parts); data.write(parts,content); };
    const addRevision = (hireId,entry) => {
      const state = repository.load(hireId);
      put(configPath(hireId),json({...state,revisions:[...state.revisions,entry]}));
    };
    const undo = () => {
      for (const entry of [...journal].reverse()) {
        if (entry.before === undefined) data.remove(entry.parts);
        else data.write(entry.parts,entry.before);
      }
      for (const folder of newFolders) fs.rmSync(path.join(data.root,...folder),{recursive:true,force:true});
      journal.length = 0;
      newFolders.length = 0;
      for (const name of Object.keys(org)) delete org[name];
      Object.assign(org,structuredClone(snapshot));
    };
    const pendingDocuments = new Set([...plan.employees.filter(entry=>entry.change === 'new').map(entry=>entry.employee),
      ...plan.documents.map(entry=>entry.employee)]);
    const linkOf = item => ({revision:item.revision,sha256:item.sha256});
    let stamped;
    const applyDepartment = ({item,change}) => {
      const functionKey = key(item.department,'department key');
      requireThat(typeof item.name === 'string' && typeof item.purpose === 'string' &&
        departmentDigest(item.name,item.purpose) === item.sha256,'Early\'s name and purpose do not match its digest');
      const name = item.name.trim();
      const purpose = item.purpose.trim();
      const other = departments(org).find(department=>department.functionKey !== functionKey && department.name.toLowerCase() === name.toLowerCase());
      requireThat(!other,'Another department here is already named '+name);
      const current = departments(org).find(department=>department.functionKey === functionKey);
      const saved = (org.departments ?? []).find(department=>department.functionKey === functionKey);
      const recordMetadata = earlyMetadata(item,change === 'new' ? null : current?.recordMetadata);
      if (change === 'new') {
        requireThat(!org.teams.some(team=>team.functionKey.toLowerCase() === functionKey.toLowerCase()),'A department here has the key '+functionKey+' in other letter case');
        requireThat(!org.teams.some(team=>team.name.toLowerCase() === name.toLowerCase()),'A team here is already named '+name);
        const team = {id:departmentTeamId(functionKey),functionKey,name,purpose,leadId:null,recordMetadata};
        org.teams.push(team);
        stamped.add(team);
        leadershipSeat(org,team);
      } else {
        const own = current.teamIds.length === 1 ? org.teams.find(team=>team.id === current.teamIds[0]) : null;
        requireThat(!own || !org.teams.some(team=>team !== own && team.name.toLowerCase() === name.toLowerCase()),'A team here is already named '+name);
        if (own) Object.assign(own,{name,purpose});
        const head = org.positions.find(position=>position.kind === 'function-lead' && current.teamIds.includes(position.teamId));
        if (head && head.title === 'Head of '+current.name && generatedHeadTitle(name) !== null) head.title = 'Head of '+name;
      }
      const record = {...saved,functionKey,name,purpose,recordMetadata,early:linkOf(item)};
      org.departments = [...(org.departments ?? []).filter(department=>department.functionKey !== functionKey),record];
      stamped.add(record);
      return () => { const now = departments(org).find(department=>department.functionKey === functionKey);
        return departmentDigest(now.name,now.purpose); };
    };
    const applyPerson = ({item,change}) => {
      const personId = key(item.person,'person ID');
      requireThat(typeof item.name === 'string' && item.name.trim(),'Early\'s person has no name');
      // Two people may share a name: each keeps their own ID.
      const name = item.name.trim();
      const teamId = item.department == null ? undefined : teamOf(item.department).id;
      let human = org.humans.find(person=>person.id === personId);
      if (!human) {
        human = {id:personId,name};
        org.humans.push(human);
      }
      human.name = name;
      if (typeof item.title === 'string' && item.title.trim()) human.title = item.title.trim(); else delete human.title;
      if (teamId) human.teamId = teamId; else delete human.teamId;
      human.recordMetadata = earlyMetadata(item,change === 'new' ? null : human.recordMetadata);
      human.early = linkOf(item);
      stamped.add(human);
      return () => personRecord(human).sha256;
    };
    /** Sets each schedule label Early lists on an active workflow, and clears the others. */
    const setSchedules = (hire,item) => {
      const view = personaView(repository,hire);
      const wanted = new Map((Array.isArray(item.schedules) ? item.schedules : [])
        .filter(entry=>entry && typeof entry.workflow === 'string' && typeof entry.label === 'string')
        .map(entry=>[key(entry.workflow,'workflow ID'),entry.label.trim()]));
      const shown = view.activeIds.filter(playbookId=>earlyText(view.schedule(playbookId)?.label));
      for (const playbookId of [...new Set([...wanted.keys(),...shown])].sort()) {
        const before = view.schedule(playbookId);
        const label = wanted.get(playbookId);
        if (label === undefined ? !before : earlyText(before?.label) === label) continue;
        const target = {kind:'schedule',playbookId};
        addRevision(hire.id,broughtInRevision(hire.id,target,before,label === undefined ? null : {label},item,view.recordMetadata(target)));
      }
    };
    /** Saves Early's name, remit and display title as a profile version when they differ here. */
    const setProfile = (hire,item) => {
      const view = personaView(repository,hire);
      const current = employeeRecord(hire,false);
      const title = typeof item.title === 'string' && item.title.trim() ? item.title.trim() : null;
      const name = item.name.trim();
      const responsibilities = item.responsibilities.trim();
      if (current.name === name && current.responsibilities === responsibilities && current.title === title) return;
      const saved = view.latest({kind:'profile'})?.after ?? {name:hire.name,role:view.profile.role,responsibilities:hire.responsibilities,avatar:null};
      const {title:_title,...base} = saved;
      addRevision(hire.id,broughtInRevision(hire.id,{kind:'profile'},view.profile,{...base,name,responsibilities,...(title ? {title} : {})},
        item,view.recordMetadata({kind:'profile'})));
    };
    const applyEmployee = ({item,change}) => {
      const employeeId = key(item.employee,'employee');
      requireThat(item.role && typeof item.role === 'object' && typeof item.role.id === 'string' && item.role.id.trim(),'Early\'s AI employee has no role');
      requireThat(typeof item.name === 'string' && item.name.trim() && typeof item.responsibilities === 'string','Early\'s AI employee has no name or responsibilities');
      const optional = value => typeof value === 'string' && value.trim() ? value.trim() : null;
      const role = {id:item.role.id.trim(),version:optional(item.role.version),title:optional(item.role.title),source:item.role.source ?? 'catalog'};
      const retired = item.retiredAt != null;
      const team = item.department == null ? null : teamOf(item.department);
      const human = item.pairedPerson == null ? null : org.humans.find(person=>person.id === item.pairedPerson);
      requireThat(item.pairedPerson == null || human,'Its paired person is not in this workspace');
      if (!retired) {
        // AI employee names stay unique (two people of one name may each have an assistant).
        const twin = org.hires.map(effectiveHire).find(other=>other.id !== employeeId && aiNameKey(other.name) === aiNameKey(item.name));
        requireThat(!twin,'Another AI employee here, '+twin?.name+', has the same name, and AI employee names must be unique; rename or retire one of them, then sign in again');
        requireThat(!human?.personaId || human.personaId === employeeId,human?.name+' already has an AI counterpart here');
      }
      let hire = allHires().find(record=>record.id === employeeId);
      const seatFor = () => {
        if (team) {
          const seat = {id:id('position'),teamId:team.id,roleId:role.id,kind:'member',hireId:employeeId};
          org.positions.push(seat);
          return seat;
        }
        const seat = leadershipSeat(org,null);
        requireThat(!seat.hireId && (!seat.humanId || seat.humanId === item.pairedPerson),'The CEO seat is taken here');
        Object.assign(seat,{hireId:employeeId,roleId:role.id});
        delete seat.humanId;
        return seat;
      };
      if (change === 'new') {
        requireThat(!hire,'This workspace already has '+employeeId);
        const snapshotRole = importedRole(options,role);
        hire = {id:employeeId,teamId:team?.id ?? null,managerId:item.manager ?? null,name:item.name.trim(),roleId:role.id,
          ...(role.version ? {roleVersion:role.version} : {}),roleSource:role.source,...(role.title ? {roleTitle:role.title} : {}),
          // The Talent pool release its snapshot came from, when that release has its version (local only).
          ...(snapshotRole.release && snapshotRole.installed === role.version ? {talentPoolRelease:snapshotRole.release} : {}),
          responsibilities:item.responsibilities.trim(),...(human ? {humanId:human.id} : {}),
          ...(item.virtualMePlaybook ? {virtualMePlaybookId:key(item.virtualMePlaybook,'workflow ID')} : {}),
          ...(earlyId(item.createdBy) ? {approvedBy:earlyId(item.createdBy)} : {})};
        const folder = [...data.peoplePath,employeeId];
        data.createTree(folder,hireFiles(snapshotRole,defaultOnboarding(hire.responsibilities)),()=>{});
        newFolders.push(folder);
        if (retired) (org.retiredHires ??= []).push(Object.assign(hire,{retiredAt:item.retiredAt}));
        else {
          seatFor();
          org.hires.push(hire);
          if (human) human.personaId = employeeId;
        }
      } else {
        const wasRetired = !org.hires.includes(hire);
        Object.assign(hire,{roleId:role.id,roleSource:role.source});
        for (const [field,value] of [['roleVersion',role.version],['roleTitle',role.title]]) if (value) hire[field] = value; else delete hire[field];
        if (hire.humanId !== (human?.id ?? undefined)) {
          const previous = org.humans.find(person=>person.id === hire.humanId);
          if (previous?.personaId === hire.id) delete previous.personaId;
          if (human) hire.humanId = human.id; else delete hire.humanId;
        }
        if (item.virtualMePlaybook) hire.virtualMePlaybookId = key(item.virtualMePlaybook,'workflow ID'); else delete hire.virtualMePlaybookId;
        const seats = org.positions.filter(position=>position.hireId === hire.id);
        if (retired && !wasRetired) {
          // As retire-employee: a member seat is removed; a head or CEO seat reopens, for its paired person.
          for (const seat of seats) {
            delete seat.hireId;
            if (seat.kind === 'ceo' || seat.kind === 'function-lead') {
              delete seat.roleId;
              if (human && seat.kind === 'function-lead') seat.humanId = human.id;
            } else org.positions = org.positions.filter(position=>position !== seat);
          }
          if (human?.personaId === hire.id) delete human.personaId;
          org.hires = org.hires.filter(record=>record !== hire);
          (org.retiredHires ??= []).push(hire);
        } else if (!retired && wasRetired) {
          org.retiredHires = org.retiredHires.filter(record=>record !== hire);
          for (const field of ['retiredAt','formerPositionId','formerLinkedHuman']) delete hire[field];
          seatFor();
          org.hires.push(hire);
        } else if (!retired) {
          const member = seats.find(seat=>!seat.kind || seat.kind === 'member');
          if (member && team) Object.assign(member,{teamId:team.id,roleId:role.id});
        }
        if (!retired && human) human.personaId = hire.id;
        hire.teamId = team?.id ?? null;
        if (retired) hire.retiredAt = item.retiredAt;
        if (retired) hire.managerId = item.manager ?? null;
        setProfile(hire,item);
      }
      if (change === 'new') setProfile(hire,item);
      setSchedules(hire,item);
      hire.recordMetadata = earlyMetadata(item,change === 'new' ? null : hire.recordMetadata);
      delete hire.early;
      delete hire.earlyPending;
      // Pending, it keeps Early's manager to compare with once its documents are in (see matchesEarlyButManager).
      if (pendingDocuments.has(employeeId)) hire.earlyPending = {...linkOf(item),manager:item.manager ?? null};
      else hire.early = linkOf(item);
      stamped.add(hire);
      // Its digest here; with `early`, as if it had these fields of Early's, such as its manager.
      return early => {
        const own = employeeRecord(hire,statusField);
        const record = {...own,...early};
        if (!pendingDocuments.has(employeeId)) return early === undefined ? own.sha256 : employeeDigest(record);
        // What its documents and tasks decide is checked once they are in.
        return employeeDigest({...record,schedules:Array.isArray(item.schedules) ? item.schedules : [],
          ...(statusField ? {newHire:item.newHire === true,workflowCount:item.workflowCount ?? null} : {})});
      };
    };
    const applyHead = ({item}) => {
      const functionKey = key(item.department,'department key');
      const department = departments(org).find(entry=>entry.functionKey === functionKey);
      requireThat(department,'This workspace has no '+functionKey+' department');
      const title = typeof item.title === 'string' ? item.title.trim() : '';
      requireThat(title,'Early\'s head seat has no title');
      const kind = item.holder?.kind;
      requireThat(['open','person','ai_employee'].includes(kind),'Early\'s head seat has no holder kind');
      const home = org.teams.find(team=>team.id === department.teamIds[0]);
      const seat = org.positions.find(position=>position.kind === 'function-lead' && department.teamIds.includes(position.teamId)) ?? leadershipSeat(org,home);
      // A person who heads a department may have their AI counterpart in another one, such as the CEO's: it stays there.
      const comesAlong = hire => company.openedFromEarly !== true || department.teamIds.includes(hire.teamId);
      const holder = kind === 'open' ? null : kind === 'person'
        ? org.hires.find(hire=>hire.humanId === item.holderKey && comesAlong(hire)) ?? org.humans.find(human=>human.id === item.holderKey)
        : org.hires.find(hire=>hire.id === item.holderKey && !hire.humanId);
      requireThat(kind === 'open' || holder,'Its holder is not in this workspace');
      const isHire = holder && org.hires.includes(holder);
      const current = isHire ? seat.hireId === holder.id : holder ? seat.humanId === holder.id && !seat.hireId : !seat.hireId && !seat.humanId;
      if (!current) {
        // Whoever held it here moves to a member seat of the department (an AI employee) or keeps their record (a person).
        const occupant = seat.hireId && org.hires.find(hire=>hire.id === seat.hireId);
        if (occupant) org.positions.push({id:id('position'),teamId:seat.teamId,roleId:occupant.roleId,kind:'member',hireId:occupant.id});
        delete seat.hireId;
        delete seat.roleId;
        delete seat.humanId;
        if (holder) {
          const field = isHire ? 'hireId' : 'humanId';
          const elsewhere = org.positions.filter(position=>position !== seat && position[field] === holder.id);
          requireThat(elsewhere.every(position=>!position.kind || position.kind === 'member'),
            (isHire ? effectiveHire(holder).name : holder.name)+' holds another head seat here');
          org.positions = org.positions.filter(position=>!elsewhere.includes(position));
          if (isHire) {
            Object.assign(seat,{hireId:holder.id,roleId:holder.roleId});
            holder.teamId = seat.teamId;
          } else seat.humanId = holder.id;
        }
      }
      seat.title = title;
      seat.recordMetadata = earlyMetadata(item,seat.recordMetadata);
      seat.early = linkOf(item);
      stamped.add(seat);
      return () => { const head = departmentHead(departments(org).find(entry=>entry.functionKey === functionKey));
        return departmentHeadDigest(head.title,head.holder); };
    };
    const sameBut = (entry,early) => { try { return entry.check(early) === entry.sha256; } catch { return false; } };
    const sameButManager = entry => sameBut(entry,{manager:entry.earlyManager});
    // Early has a head's record apart from the AI employee's own, which may still name the department before.
    const sameButHeads = entry => company.openedFromEarly === true && entry.earlyManager !== undefined && sameBut(entry,{manager:entry.earlyManager,department:entry.earlyDepartment}) &&
      org.positions.some(seat=>seat.kind === 'function-lead' && 'employee:'+seat.hireId === entry.name);
    const steps = [['departments',entry=>'department:'+entry.functionKey,applyDepartment],['people',entry=>'person:'+entry.person,applyPerson],
      ['employees',entry=>'employee:'+entry.employee,applyEmployee],['heads',entry=>'head:'+entry.functionKey,applyHead]];
    // A person with no title or department of their own shows their seat's. Early keeps the two apart, so a new head
    // may have none there yet: in a company opened from Early the person comes in all the same.
    const sameButSeat = entry => {
      const human = company.openedFromEarly === true && org.humans.find(person=>'person:'+person.id === entry.name);
      return Boolean(human) && entry.sha256 === personDigest({person:human.id,name:earlyText(human.name),title:earlyText(human.title) || null,department:departmentOfTeam(human.teamId)});
    };
    const refused = new Map();
    // Each failed pass refuses at least one more record, so this ends; the cap only guards that.
    const passes = steps.reduce((total,[list])=>total+plan[list].length,0)+1;
    for (let pass = 1;; pass += 1) {
      stamped = new Set();
      const written = [];
      let failed = false;
      for (const [list,name,apply] of steps) {
        for (const entry of plan[list]) {
          if (entry.kept || refused.has(name(entry))) continue;
          try { written.push({name:name(entry),check:apply(entry),sha256:entry.item.sha256,
            ...(list === 'employees' ? {earlyManager:entry.item.manager ?? null,earlyDepartment:entry.item.department ?? null} : {})}); }
          catch (error) { refused.set(name(entry),error.message); failed = true; }
        }
      }
      withHierarchy(org);
      for (const entry of written) {
        let sha256;
        try { sha256 = entry.check(); } catch { sha256 = null; }
        // Only its manager differs: here it is whoever heads its department, which Early may not have
        // yet. It comes in linked to Early's revision, so the next sign-in sends the manager as a change here.
        if (sha256 !== entry.sha256 && entry.earlyManager !== undefined && sameButManager(entry)) continue;
        if (sha256 !== entry.sha256 && (sameButSeat(entry) || sameButHeads(entry))) continue;
        if (sha256 !== entry.sha256) {
          refused.set(entry.name,'It would not be the same as Early\'s here, so it was left as it was');
          failed = true;
        }
      }
      if (!failed) break;
      undo();
      if (pass >= passes) {
        for (const [list,name] of steps) for (const entry of plan[list]) {
          if (!refused.has(name(entry))) refused.set(name(entry),'It could not be brought in here, so it was left as it was');
        }
        break;
      }
    }
    // Documents: those already the same here (a bundled assistant workflow, which comes from this
    // plugin) are linked; the rest come in with the download, from their version here (null: none).
    const accepted = employee => !refused.has('employee:'+employee);
    const wanted = plan.documents.filter(entry=>accepted(entry.employee) && allHires().some(hire=>hire.id === entry.employee))
      .map(entry=>entry.item);
    const download = [];
    const linkedHere = new Map();
    for (const item of wanted) {
      const id = {employee:item.employee,kind:item.kind,key:item.key ?? ''};
      if (!linkedHere.has(id.employee)) linkedHere.set(id.employee,documentsOf(id.employee,form));
      const local = findDocument(linkedHere.get(id.employee),id);
      if (local?.sha256 === item.sha256) linkDocument(id,linkOf(item));
      else if (!download.some(entry=>entry.employee === id.employee && entry.kind === id.kind && entry.key === id.key)) download.push({...id,localSha256:local?.sha256 ?? null});
    }
    // An AI employee with nothing left to bring in is checked in full now.
    for (const hire of allHires()) {
      if (!hire.earlyPending) continue;
      const documents = download.filter(entry=>entry.employee === hire.id).map(({kind,key})=>({kind,key}));
      if (plan.employees.some(entry=>entry.kept && entry.employee === hire.id)) hire.earlyPending.kept = true;
      if (documents.length) Object.assign(hire.earlyPending,{documents,...(hire.earlyPending.kept ? {} : {here:comingDigest(hire)})});
      else finishComing(hire,statusField);
    }
    if (statusField) org.earlyKeepsEmployeeStatus = true; else delete org.earlyKeepsEmployeeStatus;
    const at = now();
    withHierarchy(org);
    for (const name of ['humans','teams','positions','hires','departments','retiredHires']) {
      const prior = name === 'retiredHires' ? [...initialOrg.hires,...(initialOrg.retiredHires ?? [])] : initialOrg[name] ?? [];
      stampChangedRecords((org[name] ?? []).filter(record=>!stamped.has(record)),prior,record=>record.id ?? record.functionKey,at,commandAuthor(),SYNC_LINKS);
    }
    data.write(data.orgPath,json(org));
    const outcome = (list,name,fields) => plan[list].map(entry=>({...fields(entry),change:entry.change,
      ...(refused.has(name(entry)) ? {status:'refused',message:refused.get(name(entry))} : {status:'saved'})}));
    return {status:'saved',
      departments:outcome('departments',steps[0][1],entry=>({functionKey:entry.functionKey,name:entry.name})),
      people:outcome('people',steps[1][1],entry=>({person:entry.person,name:entry.name})),
      employees:outcome('employees',steps[2][1],entry=>({employee:entry.employee,name:entry.name,retired:entry.retired})),
      heads:outcome('heads',steps[3][1],entry=>({functionKey:entry.functionKey,title:entry.title,holder:entry.holder})),
      documents:download};
  };
  /**
   * Brings in Early's documents as the download returned them, each as one version from Early, only
   * while it is still as sign-in compared it here (`expected`, by documentItemKey; null: not here).
   * A document that would not digest as Early's here is put back as it was and refused. Then each
   * AI employee brought in at sign-in whose documents are all in, over any number of downloads, is
   * linked to Early's record, when it is now the same.
   */
  const saveEarlyDocuments = (views,expected) => {
    const form = earlyDocumentForm(views.filter(view=>view && view.revision > 0));
    const forms = [form,{sourceField:true},{workflowFieldsField:true,sourceField:false},{summaryField:true,replacesDefaultField:true,workflowFieldsField:false,sourceField:false},
      {summaryField:true,workflowFieldsField:false,sourceField:false},{workflowFieldsField:false,sourceField:false}];
    const versionsHere = id => forms.map(each=>findDocument(documentsOf(id.employee,each),id)?.sha256).filter(Boolean);
    const results = views.map(view => attempt({employee:view?.employee,kind:view?.kind,key:view?.key},() => {
      const id = documentId(view);
      if (view.revision === 0) return {...id,status:'missing'};
      const revision = earlyRevisionOf(view.revision);
      requireThat(typeof view.content === 'string' && typeof view.sha256 === 'string','Early\'s document does not match its digest');
      // Early's digest of a Talent pool workflow may still name its source "catalog", as before the rename.
      // Removed guidance keeps no text, and Early gives it a digest of its own.
      const removed = view.removed === true && id.kind === 'guidance';
      const current = removed ? REMOVED_GUIDANCE_DIGEST : documentDigest(earlyDocumentFields(view));
      requireThat(current === view.sha256 || (view.source === 'talent-pool' &&
        documentDigest({...earlyDocumentFields(view),source:'catalog'}) === view.sha256),'Early\'s document does not match its digest');
      const hire = allHires().find(record=>record.id === id.employee);
      requireThat(hire,'Its AI employee is not in this workspace');
      const compared = expected[documentItemKey(id)];
      requireThat(compared !== undefined,'It was not asked for');
      const here = versionsHere(id);
      // Not here when sign-in compared it (null): still not here; otherwise still that version, in some form.
      requireThat(compared === null ? here.length === 0 : here.includes(compared),
        'It changed here after sign-in compared it, so it stays as it is; sign in again to compare it');
      const viewForm = earlyDocumentForm([view]);
      // A workflow an older plugin stored before Early kept its source, or its workflow fields too, is
      // listed with them null and carries them in its text's header: it digests in that stored form.
      const storedForms = [viewForm,{...viewForm,sourceField:false},{...viewForm,workflowFieldsField:false,sourceField:false}];
      const local = () => {
        const digests = storedForms.map(each=>findDocument(documentsOf(id.employee,each),id)?.sha256 ?? (removed ? REMOVED_GUIDANCE_DIGEST : undefined));
        return digests.some(sha256=>sha256 === current || sha256 === view.sha256) ? view.sha256 : digests[0];
      };
      const link = () => {
        linkDocument(id,{revision,sha256:view.sha256});
        if (viewForm.workflowFieldsField) org.earlyKeepsWorkflowFields = true;
        if (viewForm.sourceField) org.earlyKeepsWorkflowSource = true;
        if (viewForm.replacesDefaultField) org.earlyKeepsReplacedDefaults = true;
      };
      if (local() === view.sha256) { link(); return {...id,revision,status:'unchanged'}; }
      const files = [configPath(hire.id),[...data.peoplePath,hire.id,'role.md'],[...data.peoplePath,hire.id,'onboarding.md']];
      const before = files.map(parts=>data.read(parts,true));
      const persona = personaView(repository,hire);
      const add = (target,previous,after) => repository.save(hire.id,{...persona.state,revisions:[...persona.state.revisions,
        broughtInRevision(hire.id,target,previous,after,view,persona.recordMetadata(target))]});
      if (id.kind === 'role') {
        const profile = persona.latest({kind:'profile'});
        if (profile) add({kind:'profile'},profile.after,{...profile.after,role:view.content});
        else data.write(files[1],view.content);
      } else if (id.kind === 'onboarding') data.write(files[2],view.content);
      else if (id.kind === 'playbook') add({kind:'playbook',playbookId:id.key},persona.getPlaybook(id.key),
        earlyWorkflowVersion(view,{roleId:hire.roleId,workflowId:id.key}));
      else {
        const target = id.key === 'all' ? {kind:'guidance',scope:'all'} : {kind:'guidance',scope:'playbook',playbookId:id.key};
        add(target,persona.guidance(id.key === 'all' ? undefined : id.key) ?? null,removed ? null : view.content);
      }
      let saved;
      try { saved = local(); } catch { saved = null; }
      if (saved !== view.sha256) {
        files.forEach((parts,index)=>before[index] === undefined ? data.remove(parts) : data.write(parts,before[index]));
        throw new Error('It would not be the same as Early\'s here, so it was left as it was');
      }
      link();
      return {...id,revision,status:'saved'};
    }));
    const employees = [];
    // Each waits for its own documents, whichever download brings them. One with a document refused or
    // never downloaded, or that an older plugin left without a list, stays pending: the next sign-in
    // brings the rest in (team-from-early).
    const arrived = new Set(results.filter(result=>result.status !== 'refused').map(documentItemKey));
    for (const hire of allHires()) {
      if (!hire.earlyPending?.documents) continue;
      hire.earlyPending.documents = hire.earlyPending.documents.filter(item=>!arrived.has(documentItemKey({...item,employee:hire.id})));
      if (hire.earlyPending.documents.length) continue;
      const statusField = org.earlyKeepsEmployeeStatus === true;
      if (!finishComing(hire,statusField)) employees.push({employee:hire.id,name:effectiveHire(hire).name,status:'differs',
        message:'Its record here is not the same as Early\'s, so the next sign-in asks which to keep'});
    }
    editOrg();
    return {documents:results,...(employees.length ? {employees} : {})};
  };
  const loadTask = () => {
    const task = data.load(taskPath(args.taskId));
    requireThat(task.id === args.taskId, 'Task ID does not match its folder');
    return task;
  };
  const editTask = (task, at = now(), by = commandAuthor()) => {
    const previous = data.load(taskPath(task.id));
    if (task.outcome) task.outcome = withFolder(data,task.outcome,previous.outcome);
    stampChangedRecords(task.steps,previous.steps,step=>step.id,at,by);
    stampRecord(task,previous,at,{createdAt:previous.planApprovedAt ?? previous.repair?.recordedAt},by);
    data.write(taskPath(task.id),json(task));
  };
  /** Adds a revision to an output and to the step that made it, and writes both but the task. */
  const addRevision = (entry, task, step, {content, link, files:given, meetingRef, at, by, previous}) => {
    const revisionId = 'v' + (entry.record.revisions.length + 1);
    const files=prepareOutputFiles(given,revisionId);
    const revision = { id: revisionId,...(files.length?{files:files.map(({name,sha256})=>({name,sha256}))}:{}),
      ...(content === undefined ? {} : { artifact: 'revisions/' + revisionId + '.md', sha256: digest(content) }), ...(link ? { link } : {}),
      ...(meetingRef?{meetingRef:{meetingId:meetingRef.meetingId,revision:meetingRef.revision}}:{}),
      producedBy: { taskId: task.id, stepId: step.id } };
    stampRecord(revision,null,at,undefined,by);
    stampRecord(entry.record,previous,at,{createdAt:previous?.revisions[0]?.recordMetadata?.createdAt},by);
    if (content !== undefined) saveOutputBundle(outputContentStore(data,entry,task.id),entry.dir,revisionId,content,files);
    entry.record.revisions.push(revision);
    data.write([...entry.dir, 'output.json'], json(entry.record));
    step.produced.push({ outputId: entry.record.id, revisionId });
    finishStep(step, by);
    return revision;
  };
  /** Records a task's approval on the revision it approves, and writes the output. */
  const markApproved = (entry, revision, task, approval) => {
    const previous = structuredClone(entry.record), previousRevision = structuredClone(revision);
    revision.approval = { taskId: task.id, approvalId: approval.id };
    stampRecord(revision,previousRevision,approval.decidedAt,undefined,approval.approverId);
    stampRecord(entry.record,previous,approval.decidedAt,{createdAt:previous.revisions[0]?.recordMetadata?.createdAt},approval.approverId);
    entry.record.currentApprovedRevisionId = revision.id;
    data.write([...entry.dir, 'output.json'], json(entry.record));
    if (!isWorkingOutput(entry.record, entry.dir[2])) placeLater(company, entry.record, revision.id);
  };
  const checkMeetingRef = (ref,taskId,stepId) => {
    const m=readMeetings(data).find(m=>m.id===ref.meetingId);
    requireThat(m && m.taskId===taskId && m.stepId===stepId && (m.analysisRevision ?? m.revision)===ref.revision,
      'Review the latest meeting analysis revision for this task step');
  };
  if (command === 'assistant-setup') {
    const hire = byId(org.hires,key(args.hireId,'hire ID'),'hire');
    return configureAssistant({workspace:data.root,hire,view:personaView(repository,hire),args,confirmed:options.confirm === true});
  }
  if (personaOperations.has(command)) {
    const configOrg = { ...org, hires: org.hires.map(effectiveHire) };
    const tasks = () => openTasksOf(data,args.hireId,undefined,args.onboardingTaskId ? [args.onboardingTaskId] : []);
    const result = configurePersona({ repository, companyId: company.id, org: configOrg, tasks },
      personaOperations.get(command), args, options.confirm === true);
    return result;
  }
  switch (command) {
    case 'repair-meeting':
      requireThat(!loadedCompany?.withoutFolder,'A meeting of a company in Early can\'t be linked to past work: the task would show it to the whole company');
      readPlaybook(data,key(args.hireId),key(args.playbookId),{ historical:true });
      return repairMeeting(args,data,org);
    case 'save-meeting':
    case 'meeting-source':
    case 'meeting-access':
    case 'meetings-for-owner':
    case 'share-meeting':
    case 'delete-meeting':
    case 'meeting-workflow':
    case 'configure-meeting-workflow':
    case 'import-meeting-settings':
    case 'save-import-meeting-settings':
    case 'mark-meeting-settings-synced':
    case 'list-meeting-actions':
    case 'list-meetings':
    case 'show-meeting':
      return meetingOperation(command, args, data, org, loadedCompany?.withoutFolder ? {accounts:loadedCompany.accounts(),me:sessionHumanId(configFile(),company.id,()=>org.humans),ownerMeetings:loadedCompany.ownerMeetings()} : undefined);
    case 'task-sync-state':
    case 'mark-task-synced':
    case 'task-upload-plan':
    case 'mark-tasks-uploaded':
    case 'import-task':
      return taskSyncOperation(command, args, data);
    case 'save-import-task':
      return { ...taskSyncOperation(command, args, data), taskCompletedNow: false };
    case 'output-sync-state':
    case 'mark-output-synced':
    case 'output-upload-plan':
    case 'mark-outputs-uploaded':
      return outputSyncOperation(command, args, data);
    case 'save-download': {
      // Internal to download: tasks, then outputs, then AI employee documents.
      const {documents = [],...rest} = args;
      const result = outputSyncOperation(command, rest, data);
      return documents.length ? {...result,...saveEarlyDocuments(documents,args.expected.documents ?? {})} : result;
    }
    case 'team-from-early': {
      requireThat(args.reviewToken === undefined,'team-from-early reads only; preview the import with import-team');
      const {reviewToken:_token,...view} = teamPlanView(teamFromEarly(args));
      return view;
    }
    case 'import-team':
    case 'save-import-team': {
      const planned = teamFromEarly(args);
      const view = teamPlanView(planned);
      if (command === 'import-team') return {status:'preview',...view};
      requireThat(args.reviewToken === view.reviewToken,'What Early has, or this workspace, changed since the preview; preview again');
      return importTeam(planned);
    }
    case 'add-person': {
      requireThat(Object.keys(args).every(key=>['name','approverId'].includes(key)), 'Add person takes name and approverId');
      const name = text(args.name,'The person\'s name').trim().replace(/\s+/g,' ');
      refuse(lineProblem(name,'The person\'s name',PERSON_NAME_MAX_LENGTH));
      const found = org.humans.find(human=>sameName(human.name,name));
      if (found) return {status:'already-there', person:{id:found.id, name:found.name}};
      // Who adds them: the person named, or whoever uses this computer. Someone nobody knows here yet adds themselves.
      const by = args.approverId !== undefined ? byId(initialOrg.humans,key(args.approverId,'approverId'),'person').id
        : sessionHumanId(config,company.id,()=>initialOrg.humans);
      const human = {id:id('human'), name};
      org.humans.push(human);
      editOrg(by ?? human.id);
      return {status:'saved', person:human, ...firstTeammate(by)};
    }
    case 'link-owner': {
      requireThat(Object.keys(args).every(key=>key==='email'), 'Unexpected owner link field');
      requireThat('email' in args, 'email is required (an email address, or null to remove it)');
      requireThat(args.email===null || (typeof args.email==='string' && args.email.length<=254 &&
        /^[^\s@]+@[^\s@]+$/.test(args.email.trim())), 'email must be an email address or null');
      const email = args.email===null ? null : args.email.trim().toLowerCase();
      const owner = org.humans.find(human=>human.id===org.ownerId);
      requireThat(owner, 'This company has no recorded owner');
      // An owner without an email and a null request both mean "not linked": nothing to write.
      if ((owner.email ?? null) === email) return {status:'unchanged', ownerId:owner.id, name:owner.name, email};
      if (email === null) delete owner.email; else owner.email = email;
      editOrg();
      return {status:'saved', ownerId:owner.id, name:owner.name, email};
    }
    case 'preview-rename-company':
    case 'rename-company': {
      const name = companyName(args.name);
      const reviewToken = digest(json([company.id,'rename-company',company.name,name]));
      if (command === 'preview-rename-company') return {status:'preview',companyId:company.id,before:company.name,after:name,reviewToken};
      // A new name is there at once for the whole team. When it is the name already, the save before it only lost its answer.
      requireThat(name === company.name || (args.reviewToken === undefined ? !keptInEarly(company) : args.reviewToken === reviewToken),
        'The company\'s name is "' + company.name + '" now. Preview this rename and get approval before saving it; nothing was saved');
      const renamedAt = args.renamedAt === undefined ? now() : validTime(args.renamedAt);
      const unlink = args.earlyCompanyId === null;
      const earlyCompanyId = unlink ? undefined
        : args.earlyCompanyId === undefined ? company.earlyCompanyId : args.earlyCompanyId;
      requireThat(earlyCompanyId === undefined || (typeof earlyCompanyId === 'string' &&
        /^[A-Za-z0-9-]{1,64}$/.test(earlyCompanyId)), 'Invalid earlyCompanyId');
      requireThat(!company.onlyHere || earlyCompanyId === undefined, company.name + ' is kept only on this computer, as its owner asked. To have it in Early, move it with migrate');
      requireThat(unlink || company.earlyCompanyId === undefined || earlyCompanyId === company.earlyCompanyId,
        'This workspace is linked to a different Early company');
      const nameChanged = name !== company.name;
      const changed = nameChanged || earlyCompanyId !== company.earlyCompanyId;
      // Every other field of the record (including an earlier renamedAt) is kept; only the link may change.
      const { earlyCompanyId: _previousLink, ...withoutLink } = company;
      const renamed = !changed ? company : stampRecord({ ...withoutLink, name,
        ...(earlyCompanyId === undefined ? {} : { earlyCompanyId }),
        ...(nameChanged ? { renamedAt } : {}) }, company);
      if (changed) data.write(companyPath, json(renamed));
      return { company: renamed, previousName: company.name, changed };
    }
    case 'refresh-dashboard':
      requireThat(args.preview===undefined || typeof args.preview==='boolean','preview must be boolean');
      return refreshDashboard(data, company, args.crmSnapshots ?? [], args.preview===true);
    case 'company-outcomes-folder':
      requireThat(keptInEarly(company),company.name+' is kept on this computer, not in Early, so it can\'t have a folder that a team shares');
      return chooseCompanyFolder(data,company,args,{available:sharesFolders(config,data,company)});
    case 'department-outcome-storage':
    case 'department-outcome-storage-read':
      return configureOutcomeStorage(data,company,org,args,
        {inEarly:storageInEarly(config,data,company,args.functionKey)?.outcomeStorage,shares:sharesFolders(config,data,company)});
    case 'department-outcome-locations-plan':
    case 'mark-outcome-locations-synced': {
      requireThat(Object.keys(args).every(field=>['functionKey','outcomeStorage','sharedFolders'].includes(field)),
        'Takes a department key and outcomeStorage, exactly as Early returned it');
      const functionKey = key(args.functionKey,'department key');
      requireThat(org.teams.some(team=>team.functionKey === functionKey),'Department does not exist: '+functionKey);
      requireThat(args.outcomeStorage === null || Array.isArray(args.outcomeStorage),'Pass outcomeStorage as Early returned it');
      return command === 'mark-outcome-locations-synced'
        ? {functionKey,...recordOutcomeLocations(data,functionKey,args.outcomeStorage,args.sharedFolders === true)}
        : outcomeLocationsPlan(data,functionKey,args.outcomeStorage,args.sharedFolders === true);
    }
    case 'department-storage':
    case 'department-storage-read':
      return configureDepartmentStorage(data, company, org, args, storageInEarly(config,data,company,args.functionKey)?.knowledgeStorage);
    case 'migrate-context':
    case 'save-migrate-context':
    case 'read-context':
    case 'preview-context':
    case 'save-context':
    case 'import-context':
    case 'save-import-context':
    case 'mark-context-synced':
      {
        const {actorId, ...contextArgs} = args;
        // Writing a department's context needs its head or the CEO. Bringing in, or recording a match
        // with, a version already saved in Early does not: anyone signed in may approve that at sign-in.
        if (args.scope === 'department' && ['migrate-context','save-migrate-context','preview-context','save-context'].includes(command)) {
          requireDepartmentHead(org, args.functionKey, actorId);
        }
        // An approved edit records who it is made by (its actor); Early's version brought in records no one.
        const result = onboard(command, contextArgs, data, company, org, ['save-context','save-migrate-context'].includes(command) ? commandAuthor() : undefined);
        if (args.scope === 'department') result.storage = departmentStorage(data,company.id,args.functionKey);
        if (args.scope === 'department' && result.saved) {
          try {
            const brief = onboard('read-context',{scope:'department',functionKey:args.functionKey,overview:true},data,company,org);
            recordDepartmentCatalog(data,company.id,args.functionKey,brief.topics);
          } catch (error) {
            result.catalogWarning = 'Context saved; catalog refresh failed: '+error.message;
          }
        }
        return result;
      }
    case 'preview-counterpart': {
      requireThat(args.humanId === undefined || args.name === undefined, 'Provide one humanId or name');
      const hire = byId(org.hires, args.hireId, 'hire');
      const person = args.humanId !== undefined ? byId(org.humans, key(args.humanId, 'human ID'), 'human').name
        : args.name === undefined ? null : text(args.name, 'Human name');
      return previewCounterpart(data, effectiveHire(hire), args.virtualMePlaybookId,
        person === null ? null : assistantRename(org, effectiveHire, hire, person));
    }
    case 'list-business-workflows': {
      const tasks = finishedTasks(data);
      requireThat(Object.keys(args).every(name => ['hireId','functionKey'].includes(name)) &&
        !(args.hireId !== undefined && args.functionKey !== undefined), 'Choose one workflow index scope');
      const department = args.functionKey === undefined ? null :
        departments(org).find(item => item.functionKey === args.functionKey);
      requireThat(args.functionKey === undefined || department, 'Unknown department: ' + args.functionKey);
      const hires = args.hireId !== undefined ? [byId(org.hires, args.hireId, 'hire')] : org.hires;
      needTexts(hires.filter(hire => !department || org.teams.find(item => item.id === hire.teamId)?.functionKey === department.functionKey));
      const workflows = hires.flatMap(hire => {
        const team = org.teams.find(item => item.id === hire.teamId);
        if (department && team?.functionKey !== department.functionKey) return [];
        const view = personaView(repository, hire);
        const leftover = leftoverOnboardingIds(view, tasks);
        return workflowIndex(view).filter(workflow => !leftover.has(workflow.playbookId)).map(workflow => ({
          ...workflow, hireId:hire.id, owner:view.profile.name, functionKey:team?.functionKey ?? null
        }));
      });
      return {companyId:company.id, workflows};
    }
    case 'list-playbooks': {
      const hire = byId(org.hires, args.hireId, 'hire');
      const base = [...data.peoplePath, hire.id];
      const view = personaView(repository, hire);
      if (args.playbookId === undefined) {
        const human = hire.humanId ? byId(org.humans, hire.humanId, 'linked human') : null;
        const inherited = view.inherited;
        const tasks = finishedTasks(data);
        // Offer the same workflows as the dashboard: a leftover onboarding workflow stays readable by ID only.
        const leftover = leftoverOnboardingIds(view, tasks);
        const workflows = workflowIndex(view).filter(book => !leftover.has(book.playbookId));
        const playbookIds = workflows.map(book => book.playbookId);
        const personalAssistant = human ? { ...assistantProfile, humanId: human.id,
          playbookIds: inherited.map(book => book.id).filter(id => view.workflowIds.includes(id)), addTaskLabel: 'Add a task' } : undefined;
        if (args.overview === true) {
          const effective = effectiveHire(hire);
          return { hireId: hire.id, name: view.profile.name, roleId: hire.roleId,
          title: view.profile.title ?? undefined, responsibilities: view.profile.responsibilities, isNew:showsNewHire(view,tasks),
          leaderOpening:leaderOpening(view,org), onboard:showsOnboard(view,tasks,org),
          ...(effective.recordMetadata ? {recordMetadata:effective.recordMetadata} : {}),
          linkedHuman: human ? { id: human.id, name: human.name, title: human.title } : undefined, personalAssistant,
          team: org.teams.find(t => t.id === hire.teamId)?.name,
          companyContext:{command:'read-context',scope:'company'},
          departmentContext: org.teams.find(t => t.id === hire.teamId) ? {
            command:'department', action:'index', functionKey:org.teams.find(t => t.id === hire.teamId).functionKey
          } : undefined,
          role: view.profile.role, onboarding: data.read([...base,'onboarding.md']),
          employeeGuidance: view.guidance() ?? undefined,
          playbooks: workflows.map(({playbookId:id, ...workflow}) => ({
            id, ...workflow, ...(args.indexOnly === true ? {} : {text:view.getPlaybook(id).content})
          })) };
        }
        return { hireId: hire.id, playbookIds, workflows, personalAssistant,
          ...(human ? {playbookCategories:Object.fromEntries(playbookIds.map(id=>[id,view.getPlaybook(id).category]))} : {}) };
      }
      const playbook = readPlaybook(data, hire.id, args.playbookId);
      return { hireId: hire.id, playbookId: args.playbookId, playbook, summary:view.getPlaybook(args.playbookId).summary ?? null,
        ...(hire.humanId ? {category:view.getPlaybook(args.playbookId).category} : {}),
        employeeGuidance: view.guidance() ?? undefined,
        playbookGuidance: view.guidance(args.playbookId) ?? undefined };
    }
    case 'task-feedback': {
      const task = loadTask();
      const at = now();
      const entry = stampRecord({ id: id('feedback'), content: text(args.content, 'Approved task feedback'), recordedAt: at },null,at);
      (task.feedback ??= []).push(entry);
      editTask(task,at);
      return { taskId: task.id, feedback: entry, taskCompletedNow: false };
    }
    case 'migrate-preview':
    case 'migrate-records':
      // migrate-records is internal to migrate-upload: the records themselves, with their content.
      requireThat(command === 'migrate-records' || Object.keys(args).length === 0, 'Migrate preview takes no fields');
      for (const list of ['humans','hires']) requireThat(Array.isArray(org[list]), data.orgPath.join('/')+' has no list of '+list);
      try {
        // An AI employee whose files this session may not read is named, and everything else still counts.
        const locked = lockedRecords(data,allHires());
        // Sent without them, other records could be wrong too, such as a department's head by an old name.
        const [unreadable] = [...locked.employees.values(),...(locked.work ? ['work'] : [])];
        requireThat(command === 'migrate-preview' || !unreadable,'This session has no permission to read '+unreadable+', so nothing was sent');
        const context = {data,company,org,hires:allHires(),locked,viewOf:hire=>personaView(repository,hire),
          run:(name,input = {})=>execute(name,input,{...options,locked},true)};
        const read = readCompany(command === 'migrate-preview' ? context : {...context,inEarly:args.employees});
        const {records,refused} = withoutCutText([...companyRecords({read,org,hires:allHires(),
          documentsOf:()=>read.moving.flatMap(employee=>documentsOf(employee,{summaryField:true,replacesDefaultField:true,workflowFieldsField:true,sourceField:true}))}),
          ...(loadedCompany?.withoutFolder ? meetingRecords(data) : [])]);
        read.refused.push(...refused);
        if (command === 'migrate-preview') return migratePreview(context,read);
        // What Early's record of an AI employee follows from, besides its texts: when a change changes this, they are needed after all.
        const tasks = finishedTasks(data), finished = hireId => [...new Set(tasks.flatMap(task => task.status !== 'completed' ? [] : (task.steps ?? [])
          .filter(step=>step.status === 'done' && step.kind !== 'review' && step.actualContributorIds?.includes(hireId)).map(step=>String(step.playbookId ?? null))))].sort();
        const withoutTexts = Object.fromEntries(allHires().filter(hire=>!textsHere(hire.id)).map(hire=>[hire.id,
          json({hire,department:departmentOfTeam(hire.teamId),paired:org.humans.some(human=>human.id === hire.humanId),finished:finished(hire.id)})]));
        return {records,withoutTexts,refused:read.refused,partly:read.partly,stays:read.stays,linkedTo:company.earlyCompanyId ?? null};
      } catch (error) {
        // It only reads, so this is never a blocked save.
        if (blockedFolder(error)) throw new Error('This session has no permission to read '+error.path);
        throw error;
      }
    case 'save-refreshed-team':
      // Internal to refresh-from-early: the team as Early has it now, built in the folder `from`.
      return saveRefreshedTeam({data,company,org,from:args.from,early:args.company});
    case 'save-opened-details': {
      // Internal to migrate-open: what a sign-in does not bring in. Seats, how each AI employee was hired,
      // photos and the full history, put before the versions that just came in, which stay the current ones.
      const text = value => typeof value === 'string' && value.trim() ? value.trim() : undefined;
      const put = (record,fields) => { for (const [name,value] of Object.entries(fields)) if (value === undefined || value === null) delete record[name]; else record[name] = value; };
      for (const item of args.employees) {
        const hire = allHires().find(record=>record.id === item.employee);
        if (!hire) continue;
        put(hire,{approvedBy:item.approvedBy ?? hire.approvedBy,talentPoolRelease:item.talentPoolRelease ?? hire.talentPoolRelease});
        if (hire.retiredAt) put(hire,{formerPositionId:item.formerSeat,formerLinkedHuman:item.formerPerson
          ? {id:item.formerPerson,name:org.humans.find(human=>human.id === item.formerPerson)?.name ?? item.formerPerson} : undefined});
      }
      const claimed = new Set(), renamed = new Map(), seats = args.seats.filter(item=>!item.removed);
      for (const item of seats) {
        const team = item.department ? org.teams.find(entry=>entry.functionKey === item.department) : undefined;
        if (item.department && !team) continue;
        const lead = item.kind === 'ceo' || item.kind === 'function-lead';
        let position = org.positions.find(entry=>!claimed.has(entry) && (lead ? entry.kind === item.kind && (item.kind === 'ceo' || entry.teamId === team?.id)
          : item.holder && (entry.hireId ?? entry.humanId) === item.holder && (!entry.kind || entry.kind === 'member')));
        // A department's head has a record of its own, already in: a seat saved before that changed never undoes it.
        const head = item.kind === 'function-lead' && position ? {title:position.title,hireId:position.hireId,humanId:position.humanId} : undefined;
        const holder = head ? {hireId:head.hireId,humanId:head.humanId} : org.hires.some(hire=>hire.id === item.holder) ? {hireId:item.holder}
          : org.humans.some(human=>human.id === item.holder) ? {humanId:item.holder} : {};
        if (!position) org.positions.push(position = {});
        claimed.add(position);
        delete position.hireId;
        delete position.humanId;
        if (position.id && position.id !== item.seat) renamed.set(position.id,item.seat);
        put(position,{id:key(item.seat,'seat ID'),title:head?.title ?? text(item.title),kind:text(item.kind),teamId:team?.id,roleId:text(item.role),approvedBy:text(item.approvedBy),
          reportsToPositionId:text(item.reportsTo),recordMetadata:earlyMetadata(item,null),...holder});
      }
      // The seat an AI employee was given when it came in, when Early has it in another one.
      const seated = new Set([...claimed].map(position=>position.hireId).filter(Boolean));
      org.positions = org.positions.filter(position=>claimed.has(position) || !(position.hireId && seated.has(position.hireId) && (!position.kind || position.kind === 'member')));
      for (const position of org.positions) if (renamed.has(position.reportsToPositionId)) position.reportsToPositionId = renamed.get(position.reportsToPositionId);
      withHierarchy(org);
      data.write(data.orgPath,json(org));
      for (const hire of allHires()) {
        const photo = args.photos.find(item=>item.employee === hire.id)?.photo;
        const own = args.changes.filter(change=>change.employee === hire.id);
        if (!photo && !own.length && !repository.load(hire.id).revisions.length) continue;
        const fromEarly = args.employees.find(item=>item.employee === hire.id);
        // With Early's manager and department: history changes neither, and the head's own record may be newer there.
        const digests = () => [employeeDigest({...employeeRecord(hire,true),...(fromEarly ? {manager:fromEarly.manager ?? null,department:fromEarly.department ?? null} : {})}),json(documentsOf(hire.id,{summaryField:true,replacesDefaultField:true,workflowFieldsField:true,sourceField:true}).map(({kind,key:name,sha256})=>[kind,name,sha256].join(' ')).sort())];
        const [employee,documents] = digests();
        const saved = repository.load(hire.id);
        let current = saved.revisions;
        if (photo) {
          const {profile} = personaView(repository,hire);
          current = [...current,broughtInRevision(hire.id,{kind:'profile'},profile,{...profile,avatar:{mediaType:photo.mediaType,base64:photo.base64}},{changedAt:photo.savedAt},null)];
        }
        const history = savedChanges(own);
        // A first workflow nobody ever changed was a file from the hire, not a saved change: only so is it known as empty.
        const isFirst = entry => entry.broughtIn && entry.target.kind === 'playbook' && entry.target.playbookId === 'default';
        const first = history.some(entry=>entry.target.kind === 'playbook' && entry.target.playbookId === 'default') ? undefined : current.findLast(isFirst);
        const file = [...data.peoplePath,hire.id,'playbooks','default.md'];
        /**
         * The history without the changes to a text that is not here as Early's history has it, such as one Early
         * refused: each text's changes stay when they lead to what is here. Worked out only when all of it does not.
         */
        const partial = () => {
          const textOf = entry => json(entry.target), leads = new Map();
          for (const entry of history) if (!leads.has(textOf(entry))) {
            repository.save(hire.id,{...saved,revisions:[...history.filter(other=>textOf(other) === textOf(entry)),...current]});
            const now = digests();
            leads.set(textOf(entry),now[0] === employee && now[1] === documents);
          }
          return [...history.filter(entry=>leads.get(textOf(entry))),...current];
        };
        const tries = [...(first && !data.isFile(file) ? [{revisions:[...history,...current.filter(entry=>!isFirst(entry))],first}] : []),
          {revisions:[...history,...current]},{get revisions() { return this.found ??= partial(); }},{revisions:current},{revisions:saved.revisions}];
        // Only what leaves the AI employee as Early has it: history explains the current version, never changes it.
        const fits = accepted => tries.some(option=>{
          if (option.first) {
            data.write(file,option.first.after.content);
            hire.initialPlaybookMetadata = {...hire.initialPlaybookMetadata,default:option.first.recordMetadata};
            if (option.first.after.category) hire.initialPlaybookCategories = {...hire.initialPlaybookCategories,default:option.first.after.category};
          }
          repository.save(hire.id,{...saved,revisions:option.revisions});
          const [nowEmployee,nowDocuments] = digests();
          if (nowEmployee === accepted && nowDocuments === documents) return true;
          if (option.first) {
            data.remove(file);
            for (const field of ['initialPlaybookMetadata','initialPlaybookCategories']) {
              if (!hire[field]) continue;
              delete hire[field].default;
              if (!Object.keys(hire[field]).length) delete hire[field];
            }
          }
          return false;
        });
        if (fromEarly && fits(fromEarly.sha256)) hire.early = {revision:fromEarly.revision,sha256:fromEarly.sha256};
        else fits(employee);
      }
      data.write(data.orgPath,json(org));
      return {status:'saved'};
    }
    case 'department-sync-state': {
      requireThat(Object.keys(args).length === 0, 'Department sync state takes no fields');
      /**
       * `knowledgeStorage` as save_department takes it: null for knowledge in the workspace, or the
       * location's name and topic statuses (never a path, summary or text). When Early would refuse
       * them, `knowledgeStorageUnsendable` says why and the department goes without them.
       */
      const knowledgeStorageState = functionKey => {
        let knowledgeStorage;
        try { knowledgeStorage = departmentKnowledgeStorage(data,company.id,functionKey); }
        // In plain words: the error names the settings file or folder, which never leaves here.
        catch { return {knowledgeStorageUnsendable:'its storage settings could not be read'}; }
        const problem = knowledgeStorage && (knowledgeStorageLabelProblem(knowledgeStorage.label) ??
          (knowledgeStorage.categories ? knowledgeCategoriesProblem(knowledgeStorage.categories) : null));
        return problem ? {knowledgeStorageUnsendable:problem} : {knowledgeStorage};
      };
      /**
       * `outcomeStorage`: the department's outcome storage locations here, [{id, label, default}]
       * (names only; folders stay in each user's own config), listed when it has any. What goes to
       * Early is worked out by bookkeeping-gaps. When Early would refuse them, `outcomeStorageUnsendable` says why.
       */
      const outcomeStorageState = functionKey => {
        let locations;
        try { locations = outcomeStorageLocations(data,functionKey); }
        catch { return {outcomeStorageUnsendable:'its output locations could not be read'}; }
        if (!locations.length) return {};
        // Where this workspace saves new outputs, which may differ from the department's shared default.
        const saveDefault = {outcomeStorageSaveDefault:outcomeStorageSettings(data,functionKey).defaultStorageId};
        const problem = outcomeStorageProblem(locations);
        return problem ? {outcomeStorageUnsendable:problem,...saveDefault} : {outcomeStorage:locations,...saveDefault};
      };
      /**
       * `briefHere: true` for a department with a brief in this workspace that sign-in compares with
       * Early's, listed only then. One that cannot be read counts, so that reading it says why.
       */
      const briefState = functionKey => {
        try {
          if (departmentStorage(data,company.id,functionKey).root) return {};
          const brief = onboard('read-context',{scope:'department',functionKey,overview:true},data,company,org);
          return brief.exists || brief.requiresIndex ? {briefHere:true} : {};
        } catch { return {briefHere:true}; }
      };
      return {departments:departments(org).map(({functionKey,name,purpose,teamIds,recordMetadata}) => withUnsendable({functionKey,name,purpose,
        // A department kept only as its team (never edited as a department) has the team's metadata.
        ...authorshipOf(recordMetadata ?? org.teams.find(team=>team.id === teamIds[0])?.recordMetadata),
        sha256:departmentDigest(name,purpose),
        early:departmentEarlyLink((org.departments ?? []).find(item=>item.functionKey === functionKey)) ?? null,
        ...briefState(functionKey), ...knowledgeStorageState(functionKey), ...outcomeStorageState(functionKey)},
        departmentProblem({name,purpose})))};
    }
    case 'people-sync-state':
      requireThat(Object.keys(args).length === 0, 'People sync state takes no fields');
      return {people:org.humans.map(personRecord)};
    case 'employee-sync-state': {
      requireThat(Object.keys(args).every(name=>['employees','statusField'].includes(name)),
        'Employee sync state takes only employees (list_employees exactly as returned) and statusField');
      requireThat(args.statusField === undefined || typeof args.statusField === 'boolean','statusField must be true or false');
      const earlies = earlyList(args.employees,'employees');
      // Early's list says whether it keeps New hire and workflow count (a list without them wins over
      // a stale record). An empty list says nothing, and every Early keeps them now, so the first save has
      // them; without a list it is what an earlier list or save showed.
      const statusField = args.statusField ?? (earlies.length ? earlyKeepsEmployeeStatus(earlies) : args.employees !== undefined || org.earlyKeepsEmployeeStatus === true);
      const inEarly = new Map(earlies.filter(savedInEarly).map(item=>[item.employee,item]));
      const waiting = new Map(allHires().map(hire=>[hire.id,hire.earlyPending ? 'documents'
        : leftUnfinished(hire,inEarly.get(hire.id))]));
      const heldBack = allHires().filter(hire=>waiting.get(hire.id))
        .map(hire=>({employee:hire.id,name:effectiveHire(hire).name,waitsFor:waiting.get(hire.id)}));
      return {employees:withNameClashes(allHires().filter(hire=>!waiting.get(hire.id))
        .map(hire=>employeeRecord(hire,statusField,inEarly.get(hire.id))),earlies),...(heldBack.length ? {heldBack} : {})};
    }
    case 'mark-person-synced':
      return markSynced('person','person',org.humans,personRecord);
    case 'mark-employee-synced': {
      // statusField: whether Early's list item or save result carried newHire. It records (or forgets)
      // that Early keeps New hire and workflow count, for a sign-in or save whose list is empty.
      const {statusField} = args;
      requireThat(statusField === undefined || typeof statusField === 'boolean','statusField must be true or false');
      // Either form matches: with or without New hire and workflow count.
      const result = markSynced('employee','employee',allHires(),hire=>{
        const recorded = [false,true].map(field=>employeeRecord(hire,field));
        return recorded.find(record=>record.sha256 === args.sha256) ?? recorded[0];
      },['statusField']);
      if (statusField !== undefined && recordStatusField(statusField)) {
        editOrg();
        return {...result,changed:true};
      }
      return result;
    }
    case 'mark-team-synced': {
      const lists = ['people','employees','documents'].filter(name=>args[name] !== undefined);
      requireThat(lists.length && Object.keys(args).every(name=>lists.includes(name)),
        'Mark team synced takes only a download token (or people, employees and documents, each exactly as Early listed it)');
      const result = {};
      let changed = false;
      /** Links each record here that is the one Early saved; `recordOf` gives its values as compared, or null to leave it. */
      const linkMatching = (records,earlies,idOf,recordOf,link) => {
        const saved = new Map(earlies.filter(savedInEarly).map(item=>[idOf(item),item]));
        const count = {linked:0,alreadyLinked:0,notLinked:0};
        for (const record of records) {
          const compared = recordOf(record,saved);
          const item = compared && saved.get(compared.id);
          if (!item || compared.sha256 !== item.sha256) count.notLinked += 1;
          else if (compared.early?.revision === item.revision && compared.early.sha256 === item.sha256) count.alreadyLinked += 1;
          else {
            link(record,{revision:item.revision,sha256:item.sha256});
            count.linked += 1;
            changed = true;
          }
        }
        return count;
      };
      if (args.people !== undefined) {
        result.people = linkMatching(org.humans,earlyList(args.people,'people'),item=>item.person,
          human=>({...personRecord(human),id:human.id}),(human,early)=>{ human.early = early; });
      }
      if (args.employees !== undefined) {
        const earlies = earlyList(args.employees,'employees');
        const statusField = earlies.length ? earlyKeepsEmployeeStatus(earlies) : org.earlyKeepsEmployeeStatus === true;
        // The AI employees employee-sync-state lists, compared the same way.
        result.employees = linkMatching(allHires(),earlies,item=>item.employee,
          (hire,saved)=>hire.earlyPending || leftUnfinished(hire,saved.get(hire.id)) ? null : {...employeeRecord(hire,statusField),id:hire.id},
          (hire,early)=>{ hire.early = early; });
        changed = recordStatusField(statusField) || changed;
      }
      if (args.documents !== undefined) {
        const earlies = earlyList(args.documents,'documents');
        const idOf = item => JSON.stringify([item.employee,item.kind,item.key ?? '']);
        result.documents = linkMatching(documentsOf(undefined,earlyDocumentFieldForms(earlies)),earlies,idOf,
          document=>stillComing(document.employee) ? null : {...document,id:idOf(document)},(document,early)=>{ linkDocument(document,early); });
      }
      if (changed) editOrg();
      return result;
    }
    case 'employee-document-sync-state': {
      requireThat(Object.keys(args).every(name=>['employee','summaryField','replacesDefaultField','workflowFieldsField','sourceField'].includes(name)),
        'Employee document sync state takes only employee, summaryField, replacesDefaultField, workflowFieldsField and sourceField');
      return {documents:documentsOf(args.employee,documentFieldsOf(args)).filter(document=>!stillComing(document.employee)).flatMap(({content,sent,...document})=>{
        const starter = starterOf({...document,content});
        // A placeholder is never sent; a starter is, unless Early has another (it then comes in instead).
        return starter === 'placeholder' ? [] : [{...withUnsendable(document,documentProblem({...document,replacesDefault:sent.replacesDefault,content})),
          ...(starter ? {starter:true} : {})}];
      })};
    }
    case 'employee-document-event-sync-state': {
      requireThat(Object.keys(args).every(name=>['employee','digests','keys','summaryField','replacesDefaultField','workflowFieldsField','sourceField'].includes(name)),
        'Employee document event sync state takes only employee, digests, keys, summaryField, replacesDefaultField, workflowFieldsField and sourceField');
      const hires = (args.employee === undefined ? allHires() : [byId(allHires(),key(args.employee,'employee'),'employee')])
        .filter(hire=>!hire.earlyPending);
      const {summaryField,replacesDefaultField,workflowFieldsField,sourceField} = documentFieldsOf(args);
      const withSource = sourceField ?? (workflowFieldsField !== false && org.earlyKeepsWorkflowSource === true);
      const events = hires.flatMap(hire=>hireDocumentEvents(personaView(repository,hire),hire,summaryField,
        replacesDefaultField || org.earlyKeepsReplacedDefaults === true,
        withSource || (workflowFieldsField ?? org.earlyKeepsWorkflowFields === true),withSource))
        .map(event=>withUnsendable(event,documentEventProblem(event)));
      if (args.digests === undefined && args.keys === undefined) return {events};
      requireThat(args.keys === undefined || (args.keys && typeof args.keys === 'object' && !Array.isArray(args.keys)),
        'keys maps each employee to Early\'s keys exactly as list_employee_document_event_keys returned them');
      const keys = args.keys ?? {};
      const sendable = events.filter(event=>!event.unsendable);
      const unsendable = events.filter(event=>event.unsendable);
      // Early has only events that were sent, so only sendable ones count toward an employee's digest.
      const early = args.digests === undefined ? null : earlyEventDigests(args.digests);
      const matched = [];
      const fetch = [];
      const compared = new Map();
      for (const hire of hires) {
        const own = sendable.filter(event=>event.employee === hire.id);
        if (early && sameEvents(eventKeysDigest(own.map(event=>event.event)),early.get(hire.id))) { matched.push(hire.id); continue; }
        if (Object.hasOwn(keys,hire.id)) compared.set(hire.id,earlyEventKeys(keys[hire.id]));
        else if (early) fetch.push(hire.id);
      }
      const missing = sendable.filter(event=>compared.has(event.employee) && !compared.get(event.employee).has(event.event));
      return {matched,fetch,events:missing,count:missing.length,batches:eventBatches(missing,DOCUMENT_EVENT_BATCH_MAX),unsendable};
    }
    case 'mark-employee-document-synced': {
      requireThat(Object.keys(args).every(name=>['employee','kind','key','earlyRevision','sha256','earlySha256'].includes(name)),
        'Mark employee document synced takes employee, kind, key, earlyRevision, sha256 and earlySha256');
      const id = documentId(args);
      const revision = earlyRevisionOf(args.earlyRevision);
      // Any form matches: its description in the text or as its own field, with or without the default it
      // replaces, with its type and onboarding in the header or as their own fields.
      const forms = [false,true].flatMap(summaryField=>[false,true].map(replacesDefaultField=>
        findDocument(documentsOf(id.employee,{summaryField,replacesDefaultField,workflowFieldsField:false,sourceField:false}),id)))
        .concat(findDocument(documentsOf(id.employee,{workflowFieldsField:true,sourceField:false}),id),
          findDocument(documentsOf(id.employee,{sourceField:true}),id));
      requireThat(forms[0],'There is no '+id.kind+(id.key ? ' '+id.key : '')+' document for '+id.employee);
      requireThat(forms.some(document=>args.sha256 === document.sha256),'The document changed since it was compared; read it and compare again');
      requireThat(args.earlySha256 === args.sha256,'Early\'s revision is not the same document; compare again');
      const early = {revision,sha256:args.sha256};
      const changed = linkDocument(id,early);
      if (changed) editOrg();
      return {...id,early,changed};
    }
    case 'employee-document-upload-plan': {
      // Internal to upload-employee-documents: what to send in this upload, with content.
      requireThat(Array.isArray(args.documents) && args.documents.length,'Name the documents to upload');
      const {summaryField,workflowFieldsField,sourceField} = documentFieldsOf(args);
      // A playbook always carries the default it replaces (null when none): an Early without the field
      // drops it, and the result says which Early it was. Its type and onboarding (and its source) go
      // as fields only to an Early known to keep them (dropping them would lose them); otherwise in the header.
      const all = documentsOf(undefined,{summaryField,replacesDefaultField:true,workflowFieldsField,sourceField});
      const records = args.documents.map(item => {
        const id = documentId(item);
        requireThat(Number.isSafeInteger(item.baseRevision) && item.baseRevision >= 0,'baseRevision must be 0 or more');
        const document = findDocument(all,id);
        requireThat(document,'There is no '+id.kind+(id.key ? ' '+id.key : '')+' document for '+id.employee);
        requireThat(!stillComing(id.employee),id.employee+' is still being brought in from Early; sign in again to finish it');
        const starter = starterOf(document);
        requireThat(starter !== 'placeholder' && !(starter && item.baseRevision > 0),
          'The '+id.kind+' of '+id.employee+' never came in from Early; sign in again to bring it in');
        return uploadRecord(document,item.baseRevision);
      });
      const digests = record => { const document = findDocument(all,record);
        return {sha256:document.sha256,sha256WithoutReplaced:document.sent.sha256WithoutReplaced,
          workflowFields:document.sent.workflowFields,source:document.sent.source}; };
      return {...packBatch(records),sha256:Object.fromEntries(records.map(record=>
        [record.employee+'/'+documentLinkKey(record.kind,record.key),digests(record)]))};
    }
    case 'mark-employee-documents-uploaded': {
      // Internal to upload-employee-documents: marks each document Early saved, if it is still that version,
      // in the form Early keeps (with the replaced default when its result carried that field).
      const {summaryField} = documentFieldsOf(args);
      // Each in the form it was sent in: the field form only when Early still keeps the fields.
      const forms = new Map();
      const formOf = (workflowFieldsField,sourceField = false) => {
        const name = workflowFieldsField + '/' + sourceField;
        if (!forms.has(name)) forms.set(name,
          documentsOf(undefined,{summaryField,replacesDefaultField:true,workflowFieldsField,sourceField}));
        return forms.get(name);
      };
      let changed = false;
      if (args.keepsWorkflowSource === true && org.earlyKeepsWorkflowSource !== true) {
        org.earlyKeepsWorkflowSource = true;
        changed = true;
      } else if (args.keepsWorkflowSource === false && org.earlyKeepsWorkflowSource === true) {
        // That Early no longer keeps a workflow's source: send the provenance in the header again.
        delete org.earlyKeepsWorkflowSource;
        changed = true;
      }
      if (args.keepsWorkflowFields === true && org.earlyKeepsWorkflowFields !== true) {
        org.earlyKeepsWorkflowFields = true;
        changed = true;
      } else if (args.keepsWorkflowFields === false && org.earlyKeepsWorkflowFields === true) {
        // That Early no longer keeps them: send the full header again from now on.
        delete org.earlyKeepsWorkflowFields;
        changed = true;
      }
      if (args.keepsReplacedDefaults === true && org.earlyKeepsReplacedDefaults !== true) {
        org.earlyKeepsReplacedDefaults = true;
        changed = true;
      } else if (args.keepsReplacedDefaults === false && org.earlyKeepsReplacedDefaults === true) {
        // That Early no longer keeps the field (rolled back, or another one): forget it, so a
        // replacing workflow is compared without it and is not re-sent at every sign-in.
        delete org.earlyKeepsReplacedDefaults;
        changed = true;
      }
      for (const {employee,kind,key:docKey,revision,sha256,workflowFields = false,source = false} of args.uploaded) {
        const document = findDocument(formOf(workflowFields,source),{employee,kind,key:docKey});
        // Only the version Early saved, still the workspace's, with a valid revision.
        if (!document || ![document.sha256,document.sent.sha256WithoutReplaced].includes(sha256) ||
          !Number.isSafeInteger(revision) || revision < 1) continue;
        changed = linkDocument(document,{revision,sha256}) || changed;
      }
      // Sent as fields to an Early that dropped them: link Early's revision with Early's own digest, so
      // the next sign-in sees only the local one changed and sends the full header again.
      for (const {employee,kind,key:docKey,revision,sha256} of args.dropped ?? []) {
        const document = findDocument(formOf(false,false),{employee,kind,key:docKey});
        if (!document || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256) ||
          !Number.isSafeInteger(revision) || revision < 1) continue;
        changed = linkDocument(document,{revision,sha256}) || changed;
      }
      if (changed) editOrg();
      return {changed};
    }
    case 'department-head-sync-state': {
      requireThat(Object.keys(args).length === 0, 'Department head sync state takes no fields');
      return {heads:departments(org).map(department => {
        const {title,holder,holderKey,seat} = departmentHead(department);
        return withUnsendable({functionKey:department.functionKey,title,holder,holderKey,...authorshipOf(seat?.recordMetadata),
          sha256:departmentHeadDigest(title,holder),early:departmentEarlyLink(seat) ?? null},headProblem({title,holder}));
      })};
    }
    case 'mark-department-head-synced': {
      requireThat(Object.keys(args).every(field=>['functionKey','earlyRevision','sha256','earlySha256'].includes(field)),
        'Mark head synced takes a department key, earlyRevision, sha256 and earlySha256');
      const functionKey = key(args.functionKey,'department key');
      const revision = earlyRevisionOf(args.earlyRevision);
      const department = departments(org).find(item=>item.functionKey === functionKey);
      requireThat(department,'Department does not exist: '+functionKey);
      const head = departmentHead(department);
      requireThat(args.sha256 === departmentHeadDigest(head.title,head.holder),
        'The department head changed since it was compared; read it and compare again');
      requireThat(args.earlySha256 === args.sha256, 'Early\'s revision is not the same department head; compare again');
      // A department without a head seat yet gets the one department create would make; never the
      // company-wide CEO seat, which leadershipSeat returns when it is given no team.
      const home = org.teams.find(team=>team.id === department.teamIds[0]);
      requireThat(head.seat || home,'Department has no team: '+functionKey);
      const seat = head.seat ?? leadershipSeat(org,home);
      const early = departmentEarlyLink(seat);
      if (early?.revision === revision && early.sha256 === args.sha256) return {functionKey,early,changed:false};
      seat.early = {revision,sha256:args.sha256};
      editOrg();
      return {functionKey,early:seat.early,changed:true};
    }
    case 'mark-department-synced': {
      requireThat(Object.keys(args).every(field=>['functionKey','earlyRevision','sha256','earlySha256'].includes(field)),
        'Mark synced takes a department key, earlyRevision, sha256 and earlySha256');
      const functionKey = key(args.functionKey,'department key');
      const revision = earlyRevisionOf(args.earlyRevision);
      const current = departments(org).find(item=>item.functionKey === functionKey);
      requireThat(current,'Department does not exist: '+functionKey);
      requireThat(args.sha256 === departmentDigest(current.name,current.purpose),
        'The department changed since it was compared; read it and compare again');
      // Early's own digest for that revision must match too, so a department changed in transit is never marked.
      requireThat(args.earlySha256 === args.sha256, 'Early\'s revision is not the same department; compare again');
      const saved = (org.departments ?? []).find(item=>item.functionKey === functionKey);
      const early = departmentEarlyLink(saved);
      if (early?.revision === revision && early.sha256 === args.sha256) return {functionKey,early,changed:false};
      const linked = {revision,sha256:args.sha256};
      // As department update does: count a team-derived department as existing. Recording the Early
      // revision it matched is not a change to it, so it gets no new record metadata.
      if (!saved) initialOrg.departments = [...(initialOrg.departments ?? []),
        {functionKey,name:current.name,purpose:current.purpose}];
      const record = {...(saved ?? {functionKey,name:current.name,purpose:current.purpose}),early:linked};
      org.departments = [...(org.departments ?? []).filter(item=>item.functionKey !== functionKey),record];
      editOrg();
      return {functionKey,early:linked,changed:true};
    }
    case 'department-create':
    case 'department-update':
    case 'department-import': {
      const importing = command === 'department-import';
      const fields = ['functionKey','name','purpose','reviewToken',...(command === 'department-create' ? ['approverId'] : []),
        ...(importing ? [] : ['headTitle']),
        ...(importing ? ['earlyRevision','sha256'] : [])];
      requireThat(Object.keys(args).every(field=>fields.includes(field)),
        'Check the department fields and the exact review token');
      const functionKey = key(args.functionKey,'department key');
      const creating = command === 'department-create';
      const earlyRevision = importing ? earlyRevisionOf(args.earlyRevision) : undefined;
      if (importing) {
        requireThat(typeof args.name === 'string' && typeof args.purpose === 'string',
          'Import takes Early\'s name and purpose');
        requireThat(args.sha256 === departmentDigest(args.name.trim(),args.purpose.trim()),
          'The name and purpose do not match Early\'s revision; read them from Early again');
      }
      const all = departments(org);
      const current = all.find(item=>item.functionKey === functionKey);
      if (creating) {
        requireThat(!all.some(item=>item.functionKey.toLowerCase() === functionKey.toLowerCase()),
          'Department already exists; use department view or onboard');
      } else requireThat(current,'Department does not exist: '+functionKey);
      const before = creating ? null : current;
      const after = {
        functionKey,
        name:args.name === undefined && current ? current.name : text(args.name,'Department name').trim(),
        // Early may hold an empty purpose; an import brings it in as it is.
        purpose:args.purpose === undefined && current ? current.purpose :
          importing ? args.purpose.trim() : text(args.purpose,'Department purpose').trim()
      };
      // Only what this change sets; Early's own values are brought in as they are.
      if (!importing && args.name !== undefined) refuse(lineProblem(after.name,'The department name',DEPARTMENT_NAME_MAX_LENGTH));
      if (!importing && args.purpose !== undefined) refuse(textProblem(after.purpose,'The department purpose',DEPARTMENT_PURPOSE_MAX_LENGTH));
      const currentHead = current && org.positions.find(position=>position.kind === 'function-lead' &&
        current.teamIds.includes(position.teamId));
      // An explicit head-seat title (for example "VP Sales") replaces the generated "Head of <name>".
      const headTitle = args.headTitle === undefined ? undefined : text(args.headTitle,'Head seat title').trim();
      if (headTitle !== undefined) {
        requireThat(!/[\u0000-\u001f\u007f\u2028\u2029]/.test(headTitle) && headTitle.length <= HEAD_TITLE_MAX_LENGTH,'Head seat title must be one line of at most '+HEAD_TITLE_MAX_LENGTH+' characters');
        requireThat(creating || currentHead,'This department has no head seat to rename');
      }
      // "Head of <name>" for a long name is over Early's limit for a head title: ask for one instead.
      const askHeadTitle = () => { throw new Error('The head seat title "Head of '+after.name+'" would be over '+
        HEAD_TITLE_MAX_LENGTH+' characters, so Early would not accept it. Give the head seat a shorter title (headTitle) and try again.'); };
      const retitleHead = !creating && headTitle !== undefined && headTitle !== currentHead.title;
      if (current) {
        requireThat(after.name !== current.name || after.purpose !== current.purpose || retitleHead,'No department changes to save');
      }
      requireThat(!all.some(item=>item.functionKey !== functionKey && item.name.toLowerCase() === after.name.toLowerCase()),
        'Another department already has that name');
      if (creating) requireThat(!org.teams.some(team=>team.name.toLowerCase() === after.name.toLowerCase()),
        'A team already has that name');
      // A rename moves only a generated title; a title someone chose stays as it is.
      // An import never asks: a generated title too long for the new name stays as it is.
      const followsName = !retitleHead && headTitle === undefined && currentHead && current.name !== after.name &&
        currentHead.title === 'Head of '+current.name;
      const tooLongForHead = headTitle === undefined && generatedHeadTitle(after.name) === null;
      if (tooLongForHead && (creating || (followsName && !importing))) askHeadTitle();
      const renameHead = followsName && !tooLongForHead;
      // A department has one team, which carries its name and purpose. Older workspaces with
      // several teams in a department keep their team names.
      const ownTeam = current?.teamIds.length === 1 ? org.teams.find(team=>team.id === current.teamIds[0]) : null;
      const teamChange = ownTeam && (ownTeam.name !== after.name || (ownTeam.purpose ?? '') !== after.purpose) ?
        {id:ownTeam.id,before:{name:ownTeam.name,purpose:ownTeam.purpose ?? ''},after:{name:after.name,purpose:after.purpose}} : null;
      if (teamChange) requireThat(!org.teams.some(team=>team.id !== ownTeam.id && team.name.toLowerCase() === after.name.toLowerCase()),
        'A team already has that name');
      const setup = creating ? {team:{name:after.name,purpose:after.purpose},
        headSeat:{title:headTitle ?? 'Head of '+after.name,status:'open'}} : {
          ...(retitleHead || renameHead ? {headSeat:{id:currentHead.id,before:currentHead.title,
            after:retitleHead ? headTitle : 'Head of '+after.name}} : {}),
          ...(teamChange ? {team:teamChange} : {})
        };
      const outcomesFolder = creating ? defaultFolder(data,company,functionKey,after.name) : undefined;
      const reviewToken = digest(json([company.id,command,before,after,setup,...(importing ? [earlyRevision] : []),...(outcomesFolder ? [outcomesFolder] : [])]));
      if (departmentPreview(command,args)) return {status:'preview',before,after,...setup,...(outcomesFolder ? {outcomesFolder} : {}),reviewToken};
      requireThat(args.reviewToken === reviewToken,'Department changed; preview and approve again');
      let headSeat;
      if (creating) {
        const approver = byId(org.humans,key(args.approverId,'approver ID'),'approver');
        const team = {id:departmentTeamId(functionKey),...after,leadId:null};
        org.teams.push(team);
        headSeat = leadershipSeat(org,team);
        headSeat.title = setup.headSeat.title;
        after.createdBy = approver.id;
      } else {
        if (setup.headSeat) currentHead.title = setup.headSeat.after;
        if (teamChange) Object.assign(ownTeam,teamChange.after);
      }
      const departmentRecord = {...(org.departments ?? []).find(item=>item.functionKey === functionKey),...after,
        ...(importing ? {early:{revision:earlyRevision,sha256:args.sha256}} : {})};
      if (!creating && !org.departments?.some(item=>item.functionKey === functionKey)) {
        initialOrg.departments = [...(initialOrg.departments ?? []),current];
      }
      org.departments = [...(org.departments ?? []).filter(item=>item.functionKey !== functionKey),departmentRecord];
      editOrg();
      return {status:'saved',department:departments(org).find(item=>item.functionKey === functionKey),
        ...(creating ? {headSeat,onboardingAvailable:true,nextStep:'onboard'} : {})};
    }
    case 'department-assign-head': {
      requireThat(Object.keys(args).every(field=>['functionKey','humanId','name','responsibilities','reviewToken','approverId'].includes(field)),
        'Head assignment accepts a department key, human ID or new human name, the assistant\'s responsibilities, review token and approver');
      const functionKey = key(args.functionKey,'department key');
      const team = org.teams.find(item=>item.functionKey === functionKey);
      requireThat(team,'Department does not exist: '+functionKey);
      requireThat((args.humanId !== undefined) !== (args.name !== undefined), 'Provide one humanId or new human name');
      const human = args.humanId !== undefined ? byId(org.humans,key(args.humanId,'human ID'),'human') :
        {id:null,name:text(args.name,'Human name').trim().replace(/\s+/g,' ')};
      if (!human.id) refuse(lineProblem(human.name,'The head\'s name',PERSON_NAME_MAX_LENGTH));
      requireThat(human.id || !org.humans.some(person=>person.name.trim().replace(/\s+/g,' ').toLowerCase() === human.name.toLowerCase()),
        'A human with this name is already on record; use humanId');
      const seat = leadershipSeat(org,team);
      const agent = seat.hireId ? byId(org.hires,seat.hireId,'hire') : null;
      // Assigning the person who already holds the seat again gives them the assistant they lack.
      const again = Boolean(human.id) && seat.humanId === human.id && !agent;
      requireThat(again || (!seat.humanId && !agent?.humanId),'Department head seat is already filled');
      if (agent) return {...takeOverHeadSeat({data,company,org,repository,effectiveHire,editOrg,command,args,team,seat,agent,human}),...firstTeammate()};
      const assistant = headAssistant(org,team,seat,human);
      requireThat(!again || assistant.kind !== 'keep',human.name + ' already heads this department');
      requireThat(assistant.kind === 'create' || args.responsibilities === undefined,
        'Responsibilities are only for a new assistant; ' + human.name + ' already has one');
      const position = {id:seat.id,title:seat.title};
      if (assistant.kind === 'create') {
        // The same path as join, into this head seat: a custom assistant role from the seat's title.
        const join = {positionId:seat.id,teamId:seat.teamId,...(human.id ? {humanId:human.id} : {name:human.name}),
          title:seat.title,responsibilities:args.responsibilities ?? headResponsibilities(org,team),
          ...(args.reviewToken === undefined ? {} : {reviewToken:args.reviewToken,approverId:args.approverId})};
        headAssignments.add(join);
        const joined = execute(args.reviewToken === undefined ? 'preview-join' : 'department-join',join,options,true);
        if (joined.status === 'preview') return {status:'preview',after:{functionKey,position,human:{id:human.id,name:human.name},
          assistant:{create:true,...joined.after}},reviewToken:joined.reviewToken};
        return {status:'saved',position:joined.position,human:{id:joined.human.id,name:joined.human.name},
          hire:{id:joined.hire.id,name:joined.hire.name},...(joined.next ? {next:joined.next} : {})};
      }
      const current = assistant.hire && effectiveHire(assistant.hire);
      const after = {functionKey,position,human:{id:human.id,name:human.name},
        assistant:!current ? null : assistant.kind === 'move'
          ? {id:current.id,name:current.name,moves:{fromPositionId:assistant.from.id,fromTitle:assistant.from.title ?? current.roleTitle ?? null,removed:true},
            playbooks:personaView(repository,assistant.hire).workflowIds}
          : {id:current.id,name:current.name,staysIn:org.positions.find(item=>item.hireId === current.id)?.id ?? null}};
      const reviewToken = digest(json([company.id,command,seat,assistant.from ?? null,after]));
      if (departmentPreview(command,args)) return {status:'preview',after,reviewToken};
      requireThat(args.reviewToken === reviewToken,'Head assignment changed; preview and approve again');
      const approver = byId(org.humans,key(args.approverId,'approver ID'),'approver');
      if (assistant.kind === 'move') {
        // The assistant keeps its ID, role, workflows, lessons and tasks; only its seat changes.
        org.positions = org.positions.filter(item=>item !== assistant.from);
        seat.hireId = assistant.hire.id;
        seat.roleId = assistant.hire.roleId;
        delete seat.humanId;
        assistant.hire.teamId = seat.teamId;
        human.teamId = seat.teamId;
        seat.approvedBy = approver.id;
        editOrg();
        return {status:'saved',position:seat,human:{id:human.id,name:human.name},hire:{id:current.id,name:current.name},
          removedPositionId:assistant.from.id};
      }
      if (!human.id) {
        human.id = id('human');
        org.humans.push(human);
      }
      seat.humanId = human.id;
      seat.approvedBy = approver.id;
      editOrg();
      return {status:'saved',position:seat,human:{id:human.id,name:human.name},...firstTeammate()};
    }
    case 'department-roster': {
      const selected = args.functionKey === undefined ? undefined : key(args.functionKey,'department key');
      const teams = org.teams.filter(team=>!selected || team.functionKey === selected);
      const positions = org.positions.filter(position=>(position.kind === 'ceo' ? !selected :
        teams.some(team=>team.id === position.teamId)) && (!args.openOnly || (!position.hireId && !position.humanId)));
      const hires = org.hires.filter(hire=>positions.some(position=>position.hireId === hire.id)).map(effectiveHire);

      const list = departments(org);
      const department = selected && list.find(item=>item.functionKey === selected);
      requireThat(!selected || department,'Department does not exist: '+selected);
      const indexed = list.filter(item=>!selected || item.functionKey === selected).map(item=>{
        let storage;
        // Settings that cannot be read leave the department listed without a status; the error
        // names the settings file or folder, so it is said in plain words instead.
        try { storage = departmentStorage(data,company.id,item.functionKey); }
        catch { return {...item,storage:null,storageProblem:'its storage settings could not be read',hasBrief:null,briefStatus:null}; }
        const index = storage.root ? null : onboard('read-context',{scope:'department',functionKey:item.functionKey},data,company,org);
        const hasBrief = Boolean(index?.exists || data.isFile(departmentBriefPath(item.functionKey)));
        // "Other" is listed with its status but never required for Complete.
        const required = (index?.topics ?? []).filter(topic=>departmentTopicRequired(topic.title,item.functionKey));
        const complete = required.length && required.every(topic=>topic.status==='Ready');
        // Knowledge kept outside the workspace is not read here: its status comes from the topic
        // statuses recorded with its storage, by the rule Early uses for them.
        const separate = storage.root ? knowledgeBriefStatus(departmentKnowledgeStorage(data,company.id,item.functionKey).categories) : null;
        return {...item,storage,hasBrief,briefStatus:storage.root ? separate ?? 'Separate storage' : !hasBrief ? 'No brief yet' : complete ? 'Complete' : 'Partial'};
      });
      const humans = selected ? org.humans.filter(human=>hires.some(hire=>hire.humanId === human.id) || positions.some(position=>position.humanId === human.id)) : org.humans;
      // A head seat a human holds with no assistant, or with it in a separate member seat of the same
      // department: running assign-head again for that person gives them their assistant in the seat.
      const headsWithoutAssistant = teams.flatMap(team=>{
        const seat = positions.find(position=>position.kind === 'function-lead' && position.teamId === team.id && position.humanId && !position.hireId);
        const human = seat && org.humans.find(person=>person.id === seat.humanId);
        // An assistant retired from this seat was a choice, not a gap; assign-head can still add one.
        const retired = human && (org.retiredHires ?? []).some(hire=>hire.formerPositionId === seat.id && hire.formerLinkedHuman?.id === human.id);
        const assistant = human && !retired && headAssistant(org,team,seat,human);
        return !assistant || assistant.kind === 'keep' ? [] : [{functionKey:team.functionKey,positionId:seat.id,humanId:human.id,name:human.name,
          fix:assistant.kind,...(assistant.kind === 'move' ? {hireId:assistant.hire.id,removesPositionId:assistant.from.id} : {}),
          next:{action:'assign-head',functionKey:team.functionKey,humanId:human.id}}];
      });
      return {company,humans,teams,positions,departments:indexed,...(headsWithoutAssistant.length ? {headsWithoutAssistant} : {}),
        ...(department ? {department:indexed[0],brief:!indexed[0].storage ? null : indexed[0].storage.root ? {destination:indexed[0].storage.location,external:true} : onboard('read-context',{scope:'department',functionKey:selected},data,company,org)} : {}),
        hires};
    }
    case 'department-join':
    case 'preview-join':
    case 'preview-hire':
    case 'hire': {
      let existing = args.positionId === undefined ? null : byId(org.positions, key(args.positionId, 'position ID'), 'position');
      requireThat(args.leadership === undefined || ['ceo', 'function-lead'].includes(args.leadership), 'Invalid leadership seat');
      requireThat(!existing || !args.leadership || existing.kind === args.leadership, 'Position and leadership selection disagree');
      const assigningHead = headAssignments.has(args);
      // An agent can hold an open department head seat; a human takes it over with assign-head.
      requireThat(!['department-join','preview-join'].includes(command) || assigningHead ||
        (existing?.kind !== 'function-lead' && args.leadership !== 'function-lead'),
        'A human joins a department head seat with department assign-head');
      requireThat(args.leadership !== 'function-lead' || args.teamId !== undefined, 'Name the team whose head seat to fill');
      const rootSeat = existing?.kind === 'ceo' || args.leadership === 'ceo';
      requireThat(!rootSeat || args.teamId === undefined || args.teamId === existing?.teamId, 'CEO is a company-wide seat');
      const joining = command === 'department-join' || command === 'preview-join';
      const selectedTeamId = joining && args.teamId === undefined ? existing?.teamId : args.teamId;
      const team = rootSeat ? { id: leadershipSeat(org, null).teamId, leadId: null } : byId(org.teams, selectedTeamId, 'team');
      if (joining && args.functionKey !== undefined) {
        requireThat(key(args.functionKey,'department key') === team.functionKey, 'Position or team belongs to another department');
      }
      if (!existing && args.leadership) existing = leadershipSeat(org, rootSeat ? null : team);
      if (args.roleId === 'ceo') requireThat(rootSeat, 'Select the company-wide CEO seat');
      if (joining) requireThat((args.humanId !== undefined) !== (args.name !== undefined), 'Provide one humanId or name');
      const member = joining && args.humanId ? byId(org.humans, args.humanId, 'human') : null;
      requireThat(!member?.personaId, 'This human already has a linked persona');
      // A person holds one seat. A head without an assistant gets it in their seat from assign-head.
      const heldSeat = member && !assigningHead && org.positions.find(position => position.humanId === member.id);
      if (heldSeat) {
        const heldDepartment = org.teams.find(item => item.id === heldSeat.teamId)?.functionKey;
        throw new Error(heldSeat.kind === 'function-lead' && !heldSeat.hireId
          ? member.name + ' already holds the ' + heldSeat.title + ' seat. Give them their a/' + member.name +
            ' assistant in that seat with department assign-head (functionKey ' + heldDepartment + ', humanId ' + member.id + '), not join'
          : member.name + ' already holds the ' + (heldSeat.title ?? 'CEO') + ' seat; a person holds one seat');
      }
      const displayName = member ? member.name : text(args.name, joining ? 'Human name' : 'Hire name');
      const name = joining ? 'a/' + displayName.trim().replace(/\s+/g, ' ') : displayName;
      requireThat(!existing || existing.teamId === team.id, 'Position belongs to another team');
      const attached = joining && existing?.hireId ? byId(org.hires, existing.hireId, 'hire') : null;
      if (joining) requireThat(args.existingHireId === attached?.id, 'Confirm the exact existing persona and its position');
      requireThat(!attached || (!attached.humanId && attached.teamId === team.id && attached.roleId === existing.roleId),
        'Position already paired or inconsistent');
      let human, role;
      if (joining) {
        const humanName = name.slice(2);
        requireThat(member || !org.humans.some(p => p.name.trim().replace(/\s+/g, ' ').toLowerCase() === humanName.toLowerCase()),
          'A human with this name is already on record');
        const title = text(args.title, 'Position title').trim().replace(/\s+/g, ' ');
        const responsibilities = attached ? effectiveHire(attached).responsibilities : text(args.responsibilities, 'Responsibilities');
        // Checked here too: pairing with an existing persona saves the person and returns below.
        refuse(lineProblem(humanName, 'The person\'s name', PERSON_NAME_MAX_LENGTH));
        refuse(lineProblem(title, 'The person\'s title', PERSON_TITLE_MAX_LENGTH, true));
        human = member ?? { id: id('human'), name: humanName };
        // A person already on record keeps their own title; their team follows the seat.
        human.title ??= title;
        human.teamId = team.id;
        if (attached) {
          requireThat(command !== 'preview-join','Use preview-counterpart for an existing persona');
          requireThat(!args.roleId && !args.customRole && args.responsibilities === undefined, 'Linking preserves the existing role and responsibilities');
          // The agent becomes this person's assistant, so it takes their a/Name.
          const rename = assistantRename(org, effectiveHire, attached, humanName);
          const preview = previewCounterpart(data, effectiveHire(attached), args.virtualMePlaybookId, rename);
          requireThat(args.reviewToken === preview.reviewToken, rename
            ? 'Preview the current workflow, inherited guidance and the agent\'s new name ' + rename.after +
              ' with preview-counterpart (hireId and the person\'s humanId or name), then confirm again'
            : 'Preview the current workflow and inherited guidance, then confirm again');
          // Read what the pairing needs first, so a failure leaves the agent unrenamed as well as unpaired.
          const roleTitle = attached.roleTitle ?? savedRoleTitle(data.read([...data.peoplePath, attached.id, 'role.md']), attached.roleId);
          const approverId = rename ? byId(org.humans, key(args.approverId, 'approver ID'), 'approver').id : null;
          if (rename) renameAssistant({data, company, org, repository, effectiveHire, hire: attached, name: rename.after,
            reason: humanName + ' paired with ' + rename.before, approverId});
          attached.roleTitle = roleTitle;
          if (preview.mode) attached.virtualMePlaybookId = preview.mode;
          attached.humanId = human.id;
          human.personaId = attached.id;
          if (!member) org.humans.push(human);
          editOrg();
          return { human, hire: rename ? { ...attached, name: rename.after } : attached, position: existing,
            ...(rename ? { renamed: rename } : {}), ...firstTeammate() };
        }
        role = args.roleId || args.customRole ? hireRole(options, args)
          : existing?.roleId ? hireRole(options, { roleId: existing.roleId })
          : customRole({ key: member?.id ?? 'counterpart-' + digest(json([company.id,humanName.toLowerCase()])).slice(0,32), title, content: '# ' + title + '\n\n' + responsibilities +
          '\n\nAssistant: prepare and carry out assigned work for ' + humanName + '.' +
          '\nUse their role and approved context when making recommendations. Label drafts as AI-prepared; leave approvals and commitments to the human.' });
      } else {
        role = hireRole(options, args);
      }
      const clash = aiNameClash({ ...org, hires: org.hires.map(effectiveHire) }, name);
      if (clash) throw new Error(clash);
      requireThat(!existing || (!existing.hireId && (!existing.humanId || (assigningHead && existing.humanId === member?.id)) && existing.teamId === team.id && ((existing.kind && !existing.roleId) || existing.roleId === role.id)),
        'Position must be open and match the selected team and role');
      const hire = { id: id('hire'), teamId: team.id, managerId: team.leadId, name, roleId: role.id,
        roleVersion: role.version, roleSource: role.roleSource, roleTitle: role.title,
        // The Talent pool release the role snapshot came from (local only; Early keeps the role version).
        ...(role.release ? { talentPoolRelease: role.release } : {}),
        responsibilities: text(args.responsibilities, 'Responsibilities') };
      const position = existing ?? { id: id('position'), teamId: team.id, roleId: role.id };
      const onboarding = args.onboarding === undefined ? defaultOnboarding(hire.responsibilities) : text(args.onboarding,'Onboarding');
      requireThat(args.playbook === undefined, 'List each named business workflow in playbooks');
      const requestedPlaybooks = args.playbooks ?? role.playbooks ?? {};
      requireThat(typeof requestedPlaybooks === 'object' && !Array.isArray(requestedPlaybooks),
        'Named business workflows must be an object');
      checkNewPlaybooks([], requestedPlaybooks);
      const playbooks = Object.fromEntries(Object.entries(requestedPlaybooks).map(([workflowId, content]) => {
        const poolSummary = role.playbookSummaries?.[workflowId];
        const instructions = poolSummary && content.match(talentPoolSummaryLine)?.[2] === poolSummary
          ? content.replace(talentPoolSummaryLine, '$1') : content;
        return [workflowId, instructions];
      }));
      const summaries = args.playbookSummaries ?? {};
      requireThat(typeof summaries === 'object' && !Array.isArray(summaries) &&
        Object.keys(summaries).every(workflowId => Object.hasOwn(requestedPlaybooks, workflowId)),
        'Supply descriptions only for included business workflows');
      const playbookSummaries = Object.fromEntries(Object.keys(playbooks).map(workflowId => [
        workflowId, workflowSummary(summaries[workflowId] ?? role.playbookSummaries?.[workflowId])
      ]));
      const headHire = rootSeat || existing?.kind === 'function-lead';
      const readyOnHire = !headHire && !human && role.readyOnHire && Object.keys(playbooks).length > 0;
      const workflowTypes = Object.fromEntries(Object.keys(playbooks).map(workflowId => [
        workflowId, args.playbooks === undefined || (role.playbooks?.[workflowId] && playbooks[workflowId].trim() === role.playbooks[workflowId].replace(talentPoolSummaryLine,'$1').trim())
          ? {workflowType:readyOnHire ? 'company' : 'starter',provenance:{kind:'catalog',roleId:role.id,workflowId,version:role.version}}
          : {workflowType:'company'}
      ]));
      // Only the new-hire path creates this method. Pairing and migration never add it.
      // A Talent pool role's own first job, when hired with it, is the onboarding workflow itself (saved once).
      const firstJob = !headHire && !human && role.firstJob && Object.hasOwn(playbooks, role.firstJob) &&
        workflowTypes[role.firstJob].workflowType === 'starter' ? role.firstJob : null;
      const onboardingId = firstJob ?? (headHire ? 'build-hire-train-team' : 'learn-first-job');
      requireThat(firstJob || !Object.hasOwn(playbooks,onboardingId), 'This workflow ID is reserved for the new hire onboarding method: ' + onboardingId);
      // An AI leader with no person gets "Build your team", an ordinary company workflow: it shows Onboard, never New hire.
      const leader = headHire && !human;
      requireThat(!leader || args.onboardingTitle === undefined, 'A leader\'s workflow is Build your team; omit onboardingTitle');
      requireThat(!firstJob || args.onboardingTitle === undefined, 'This role\'s onboarding is its first job, ' + firstJob + '; omit onboardingTitle');
      const onboardingTitle = leader ? 'Build your team' : args.onboardingTitle === undefined
        ? (headHire ? 'Build, hire and train my team' : 'Train me on my first task at ' + company.name)
        : text(args.onboardingTitle, 'Onboarding workflow title');
      requireThat(!/[\r\n]/.test(onboardingTitle) && onboardingTitle.length <= 120, 'Use a short, single-line onboarding workflow title');
      const starter = onboardingStarter({title:onboardingTitle,lead:headHire,roleTitle:role.title,responsibilities:hire.responsibilities});
      const method = leader ? buildYourTeam(rootSeat ? null : team.name) : starter.content;
      if (firstJob) workflowTypes[firstJob] = {workflowType:'company',onboarding:true,provenance:workflowTypes[firstJob].provenance};
      else if (!readyOnHire) {
        playbooks[onboardingId] = method;
        playbookSummaries[onboardingId] = leader ? 'Get real work done first, then grow the team around it.'
          : starter.summary;
        workflowTypes[onboardingId] = leader
          ? {workflowType:'company',provenance:{kind:'generated',roleId:role.id,workflowId:onboardingId,version:'2'}}
          : {workflowType:'company',onboarding:true,provenance:{kind:'generated',roleId:role.id,workflowId:onboardingId,version:'1'}};
      }
      if (human) hire.initialPlaybookCategories = {[onboardingId]:headHire ? 'leadership' : 'assistant'};
      checkHireLimits({name,human,role,responsibilities:hire.responsibilities,onboarding,playbooks,playbookSummaries});
      // A department head reports to the CEO seat, not to the seat it fills.
      const head = rootSeat ? null : existing?.kind === 'function-lead' ? leadershipSeat(org,null) : leadershipSeat(org,team);
      const after = {name,team:rootSeat ? null : {id:team.id,name:team.name,functionKey:team.functionKey},
        position:existing ? {id:existing.id,title:existing.title ?? role.title} : {title:role.title},
        reportsTo:head ? {id:head.id,title:head.title,humanId:head.humanId,hireId:head.hireId} : null,
        ...(human ? {human:{id:member?.id ?? null,name:human.name,title:human.title}} : {}),
        role:{id:role.id,title:role.title,version:role.version,...(role.release ? {release:role.release} : {}),content:role.source},
        responsibilities:hire.responsibilities,onboarding,playbooks,playbookSummaries,workflowTypes};
      const {reviewToken:suppliedToken,approverId,...request} = args;
      const action = joining ? 'department-join' : 'hire';
      const rolePages = [...(role.pages ?? [])];
      // Sorted keys (arrays keep their order): the same hire approves its save whatever order its fields come in.
      const sorted = value => Array.isArray(value) ? value.map(sorted) : value && typeof value === 'object'
        ? Object.fromEntries(Object.keys(value).sort().map(field => [field, sorted(value[field])])) : value;
      const reviewToken = digest(json(sorted([company.id,action,request,existing,after,digest(json(rolePages))])));
      if (command === 'preview-hire' || command === 'preview-join') return {status:'preview',after,reviewToken};
      requireThat(suppliedToken === reviewToken,joining
        ? 'Preview this new pairing and obtain human approval before saving'
        : 'Preview this hire and obtain human approval before saving');
      byId(org.humans,key(approverId,'approver ID'),'approver');
      hire.approvedBy = approverId;
      const files = hireFiles({source:role.source,pages:rolePages},onboarding,playbooks,workflowTypes);
      if (position.kind) {
        position.roleId = role.id;
      }
      if (assigningHead) {
        // The head and their assistant share the seat: the assistant holds it for them.
        delete position.humanId;
        position.approvedBy = approverId;
      }
      position.kind ??= 'member';
      position.hireId = hire.id;
      if (!existing) org.positions.push(position);
      if (human) {
        human.personaId = hire.id;
        hire.humanId = human.id;
        if (!member) org.humans.push(human);
      }
      const hiredAt = now();
      hire.initialPlaybookSummaries = playbookSummaries;
      hire.workflowTypes = workflowTypes;
      hire.initialPlaybookMetadata = Object.fromEntries(Object.keys(playbooks)
        .map(playbookId=>[playbookId,nextRecordMetadata(null,hiredAt)]));
      org.hires.push(hire);
      data.createTree([...data.peoplePath,hire.id],files,editOrg);
      return human ? { human, hire, position, ...firstTeammate() } : { hire, position, leaderOpening: leader };
    }
    case 'preview-retirement':
    case 'retire-employee': {
      const hire = byId(org.hires, args.hireId, 'active hire');
      const seats = org.positions.filter(p => p.hireId === hire.id);
      requireThat(seats.length === 1, 'Expected one occupied position; inspect the roster');
      const position = seats[0];
      const human = hire.humanId ? byId(org.humans, hire.humanId, 'linked human') : null;
      requireThat(!human || human.personaId === hire.id, 'Inconsistent human pairing; inspect the roster');
      const assignments = openTasksOf(data,hire.id)
        .filter(t => t.status !== 'completed' && t.steps.some(s => s.contributorId === hire.id))
        .map(t => ({ taskId: t.id, title: t.title, pendingSteps: t.steps.filter(s => s.contributorId === hire.id && s.status !== 'done').map(s => s.id) }));
      // A regular seat belongs to its employee and is removed. Head, CEO and older seats with no recorded
      // kind (possibly a legacy head seat) stay and reopen.
      const leadership = position.kind !== 'member';
      const preview = { hireId: hire.id, name: hire.name, positionId: position.id, title: position.title ?? hire.roleTitle,
        seat: leadership ? 'reopens' : 'removed',
        team: org.teams.find(t => t.id === hire.teamId)?.name ?? 'Company', human: human && { id: human.id, name: human.name, title: human.title }, assignments };
      const reviewToken = digest(json(preview));
      if (command === 'preview-retirement') return { ...preview, reviewToken };
      requireThat(args.reviewToken === reviewToken, 'Preview retirement and confirm the current seat and assignments');
      (org.retiredHires ??= []).push({ ...hire, retiredAt: now(), formerPositionId: position.id, formerLinkedHuman: preview.human });
      org.hires = org.hires.filter(h => h.id !== hire.id);
      delete position.hireId;
      if (position.kind === 'ceo' || position.kind === 'function-lead') delete position.roleId;
      else org.positions = org.positions.filter(p => p !== position);
      // A human head keeps the seat when the agent paired with them retires.
      if (human && position.kind === 'function-lead') position.humanId = human.id;
      if (human) delete human.personaId;
      editOrg();
      return preview;
    }
    case 'list-tasks': {
      // Read every output record once, not once per output a task names.
      let outputsById;
      const index = taskIndex();
      const findOutput = outputId => {
        if (!outputsById) {
          outputsById = new Map();
          for (const entry of looksFor([{kind:'output',where:{open:true}}],()=>outputEntries(data))) outputsById.set(entry.dir[3], outputsById.has(entry.dir[3]) ? null : entry);
        }
        const entry = outputsById.has(outputId) || !index ? outputsById.get(outputId) : localOutput(data,outputId);
        return entry && entry.record.id === outputId ? entry : null;
      };
      const listed = index ? index.map(row=>[row.id,row]).sort(([a],[b])=>a < b ? -1 : 1) : data.dirs(['work']).map(taskId=>[taskId]);
      if (index) looksFor([{kind:'task',where:{open:true}}],()=>{});
      return listed.map(([taskId,row]) => {
        // Early's list has all that is told of a completed task.
        const task = row?.status === 'completed' ? row : data.load(taskPath(taskId));
        const { id, title, status, ownerId, recordMetadata } = task;
        const open = status === 'completed' ? {} : (() => {
          const { pendingSteps, pendingApprovals } = taskReadiness(data, task, '', findOutput);
          return { lastActivityAt: taskLastActivity(task), stillNeeded: { steps: pendingSteps.length, approvals: pendingApprovals.length,
            outcomeSummary: !task.outcome?.approvedAt } };
        })();
        return { id, title, status, ownerId:ownerId ?? null, ...(recordMetadata ? {recordMetadata} : {}), ...open };
      });
    }
    case 'read-task-context':
      return readTaskContext(data, args.contextNeeded, company.id);
    case 'task-session': {
      const task=loadTask();
      const before=JSON.stringify(task.sessions || []);
      const session=attachTaskSession(task,args.session);
      // Chats stay on this computer, so in a copy of a company kept in Early the task itself does not change.
      if(JSON.stringify(task.sessions)!==before) { if(loadedCompany?.withoutFolder) keepInMemory(()=>data.write(taskPath(task.id),json(task))); else if(keptInEarly(company)) data.write(taskPath(task.id),json(task)); else editTask(task); }
      return {taskId:task.id,session};
    }
    case 'start-task': {
      const brief = text(args.brief, 'Brief with acceptance criteria');
      const sources = readTaskContext(data, args.contextNeeded, company.id);
      // Any recorded human may own the task or approve its plan; both default to the session's human, then the company owner.
      const ownerId = args.ownerId === undefined ? sessionHumanId(config, company.id, () => org.humans) ?? org.ownerId
        : byId(org.humans, args.ownerId, 'task owner').id;
      const planApprovedBy = args.planApprovedBy === undefined ? ownerId
        : byId(org.humans, args.planApprovedBy, 'plan approver').id;
      // How the plan was approved: the user's request itself (simple work) or a person's review of a shown plan.
      const planApproval = args.planApproval ?? 'review';
      requireThat(PLAN_APPROVALS.includes(planApproval), 'planApproval must be "request" or "review"');
      const task = { id: id('task'), title: taskTitle(args.title), ownerId,
        status: 'in-progress', ...(args.session!==undefined?{sessions:[taskSession(args.session)],originSession:taskSession(args.session)}:{}), planApprovedBy, planApprovedAt: now(), planApproval, steps: planSteps(args.steps, org, data),
        approvals: [], outcome: null, contextNeeded: sources.map(s => s.ref), knowledgeAtStart: digest(json(sources)) };
      const planner = task.planApprovedBy ?? task.ownerId;
      stampRecord(task,null,task.planApprovedAt,undefined,planner);
      for (const step of task.steps) stampRecord(step,null,task.planApprovedAt,undefined,planner);
      data.createTree(['work',task.id],[[['brief.md'],brief],[['task.json'],json(task)]],()=>{});
      return { ...task, taskCompletedNow: false, ...foldersToConnect(data,company,org,task.steps.map(step=>step.contributorId)) };
    }
    case 'complete-step': {
      const task = loadTask();
      const step = writableStep(task, args, org);
      requireThat(step.status !== 'done', 'Step already completed');
      step.note = text(args.note, 'Step result');
      if (step.kind === 'review') {
        requireThat(args.contributorId === step.contributorId, 'Record review by the planned human reviewer');
        requireThat(Array.isArray(args.reviewed) && args.reviewed.length, 'A review must name the exact reviewed revision');
        step.reviewed = args.reviewed.map(({ outputId, revisionId }) => {
          const entry = findOutput(data, outputId);
          const { revision } = checkedRevision(data, entry, revisionId);
          if (revision.meetingRef) checkMeetingRef(revision.meetingRef,task.id,revision.producedBy.stepId);
          requireThat(revision.producedBy.taskId === task.id, 'Review a revision from this task');
          requireThat(dependsOnStep(task, step, revision.producedBy.stepId), 'Review an output from a dependency');
          requireThat(revision === entry.record.revisions.at(-1), 'Review the latest saved revision');
          return { outputId, revisionId };
        });
      } else {
        requireThat(args.reviewed === undefined, 'Only a planned review step can record reviewed revisions');
      }
      finishStep(step, args.contributorId);
      const at = now();
      const taskCompletedNow = completeTaskIfReady(data, task, args.contributorId, at);
      editTask(task, at);
      return { ...step, taskCompletedNow, stillNeeded: stillNeeded(data, task), outcomeSummaryNeeded: outcomeSummaryNeeded(task) };
    }
    case 'save-output': {
      const task = loadTask();
      const step = writableStep(task, args, org);
      requireThat(step.kind !== 'review', 'Record review with complete-step, not save-output');
      requireThat(!task.steps.some((dependent) => dependent.status === 'done' && dependent.dependsOn.includes(step.id)),
        'A downstream step is already complete; start a new task to revise its input');
      requireThat(args.content !== undefined || args.link !== undefined, 'Save the output\'s content, a link to where it lives, or both');
      const ofMeeting = Boolean(loadedCompany?.withoutFolder) && isMeetingStep(step);
      const content = args.content === undefined ? undefined : ofMeeting ? MEETING_RESULT_TEXT : text(args.content, 'Output Markdown');
      const link = args.link === undefined ? undefined : outputLink(args.link);
      requireThat(content !== undefined || args.files === undefined, 'Supporting files need the output\'s content');
      if (ofMeeting) {
        requireThat(args.meetingRef,'Include the saved meeting reference on the analysis output');
        requireThat(args.outputId || args.outputKind === 'working','A meeting\'s analysis is saved as outputKind: working');
        requireThat(link === undefined,'The link stays on the meeting: the whole company can see this result');
        requireThat(args.files === undefined,'A meeting\'s analysis takes no files: it is saved with the meeting');
      }
      if (!args.meetingRef && !loadedCompany?.withoutFolder) requireThat(!readMeetings(data).some(m=>m.taskId===task.id && m.stepId===step.id),
        'Include the saved meeting reference on the analysis output');
      if(args.meetingRef) checkMeetingRef(args.meetingRef,task.id,step.id);
      let entry;
      if (args.outputId) {
        requireThat(args.group === undefined && args.name === undefined, 'A new version keeps its Outcomes folder; moving it comes later');
        entry = findOutput(data, args.outputId);
        entry.record = withCarriedVisibility(entry.record, visibilityFile(data, entry.dir));
        requireThat(args.keepHere === undefined, 'keepHere is for only a new outcome; a new version stays where the outcome is');
        requireThat(args.outputKind === undefined || args.outputKind ===
          (isWorkingOutput(entry.record, entry.dir[2]) ? 'working' : 'deliverable'), 'A revision keeps its output kind');
        const previous=entry.record.revisions.at(-1)?.meetingRef;
        requireThat(!previous || previous.meetingId===args.meetingRef?.meetingId,'Keep the meeting reference when revising its output');
      } else {
        const outputId = id('out');
        const functionKey = key(args.functionKey, 'function key');
        requireThat(org.teams.some((team) => team.functionKey === functionKey), 'Unknown owning function');
        const categoryKey = key(args.categoryKey, 'category key');
        const { outputKind } = args;
        requireThat(['deliverable', 'working'].includes(outputKind), 'New outputs require outputKind: deliverable or working');
        entry = { dir: ['outputs', functionKey, categoryKey, outputId],
          record: { id: outputId, title: ofMeeting ? MEETING_RESULT : outputTitle(args.title), functionKey, categoryKey, outputKind,
            currentApprovedRevisionId: null, revisions: [],
            ...newStorage(data,company,functionKey,outputKind,args.keepHere),
            ...(outputKind === 'deliverable' ? {location:newOutcomeLocation(data,functionKey,{group:args.group,name:args.name,title:args.title,categoryKey})} : {}) } };
      }
      if (content !== undefined) requireFolder(data,company,entry,!args.outputId);
      const previous = args.outputId ? structuredClone(entry.record) : null;
      const at = now();
      const revision = addRevision(entry, task, step, {content, link, files:args.files, meetingRef:ofMeeting ? undefined : args.meetingRef, at, by:args.contributorId, previous});
      // A new result makes an approved summary of the open task stale: it is cleared, and drafted and
      // approved again. The approved deliverable it points to stays.
      const outcomeSummaryCleared = task.status !== 'completed' && Boolean(task.outcome?.approvedAt);
      if (outcomeSummaryCleared) {
        const { outputId, revisionId: approvedRevisionId } = task.outcome;
        if (outputId) task.outcome = { outputId, revisionId: approvedRevisionId };
        else delete task.outcome;
        delete task.outcomeUrls;
      }
      if (args.outputId && task.outcome?.outputId === entry.record.id) task.outcome = withListing(task.outcome, outcomeListing(data, entry));
      const taskCompletedNow = completeTaskIfReady(data, task, args.contributorId, at);
      editTask(task,at);
      // A listing choice carried into the record above reaches the tasks whose outcome it is.
      if (args.outputId) updateTaskListings(data, entry);
      return { output: entry.record, revision, taskCompletedNow, stillNeeded: stillNeeded(data, task), outcomeSummaryNeeded: outcomeSummaryNeeded(task),
        ...(outcomeSummaryCleared ? { outcomeSummaryCleared } : {}) };
    }
    case 'approve-output': {
      const task = loadTask();
      // Any recorded human can approve; the approval names who actually decided.
      byId(org.humans, args.approverId, 'approver');
      const approvedUse = text(args.approvedUse, 'Approved use');
      const entry = findOutput(data, args.outputId);
      entry.record = withCarriedVisibility(entry.record, visibilityFile(data, entry.dir));
      const { revision } = checkedRevision(data, entry, args.revisionId);
      // Approving the current approved version again places its files again, restoring any edited or
      // removed one. The approval on record stays as it is.
      if (revision.approval && revision.id === entry.record.currentApprovedRevisionId && !isWorkingOutput(entry.record, entry.dir[2])) {
        const outcomes = data.withRecoverableLock(['outcomes-placement.lock'], () => placeOutcomes(data, company, {force:entry.record.id}));
        return { reapproved:true, outputId:entry.record.id, revisionId:revision.id, outcomes };
      }
      if (revision.meetingRef) checkMeetingRef(revision.meetingRef,task.id,revision.producedBy.stepId);
      requireThat(revision.producedBy.taskId === task.id && !revision.approval, 'Approve a pending revision from this task');
      requireThat(!task.approvals.some((a) => a.outputId === entry.record.id && a.revisionId === revision.id),
        'This revision already has a task decision; check its output link');
      // Only the computer that approves an outcome places it, so its folder has to take files here.
      if (revision.sha256 !== undefined && !isWorkingOutput(entry.record, entry.dir[2])) requireEditable(data,company,entry);
      const revisions = entry.record.revisions;
      requireThat(revision === revisions.at(-1), 'Approve the latest saved revision');
      for (const step of task.steps.filter((s) => s.kind === 'review' &&
        dependsOnStep(task, s, revision.producedBy.stepId))) {
        requireThat(step.status === 'done' && step.actualContributorIds.includes(step.contributorId) &&
          step.reviewed?.some((ref) => ref.outputId === entry.record.id && ref.revisionId === revision.id),
        'Planned review did not cover this exact output revision: ' + step.id);
      }
      requireThat(revisions.indexOf(revision) > revisions.findIndex((r) => r.id === entry.record.currentApprovedRevisionId),
        'A newer revision is already approved');
      const approval = { id: id('approval'), approverId: args.approverId, decision: 'approved',
        outputId: entry.record.id, revisionId: revision.id, approvedUse, decidedAt: now() };
      stampRecord(approval,null,approval.decidedAt,undefined,args.approverId);
      task.approvals.push(approval);
      if (!isWorkingOutput(entry.record, entry.dir[2])) {
        // The task's outcome also carries its approved summary; approving a deliverable keeps it.
        task.outcome = withListing({ ...(task.outcome ?? {}), outputId: approval.outputId, revisionId: approval.revisionId },
          outcomeListing(data, entry));
      }
      const taskCompletedNow = completeTaskIfReady(data, task, args.approverId, approval.decidedAt);
      editTask(task,approval.decidedAt);
      markApproved(entry, revision, task, approval);
      if (!isWorkingOutput(entry.record, entry.dir[2])) updateTaskListings(data, entry);
      return { ...approval, taskCompletedNow, stillNeeded: stillNeeded(data, task), outcomeSummaryNeeded: outcomeSummaryNeeded(task) };
    }
    case 'preview-close-task': {
      const task = loadTask();
      requireThat(task.status !== 'completed', 'Task is already complete');
      const readiness = taskReadiness(data, task, data.read(taskPath(task.id, 'brief.md')));
      const reviewed = new Map(closingPlan(data, task).map(({ step, reviewed }) => [step.id, reviewed]));
      return { taskId: task.id, title: task.title, ownerId: task.ownerId ?? null,
        pendingSteps: readiness.pendingSteps.map(step => ({ ...step, ...(step.kind === 'review' ? { reviewed: reviewed.get(step.stepId) } : {}) })),
        pendingApprovals: readiness.pendingApprovals, pullRequests: readiness.pullRequests };
    }
    case 'close-task': {
      const task = loadTask();
      requireThat(task.status !== 'completed', 'Task is already complete');
      requireThat(task.ownerId && args.closedBy === task.ownerId, 'Only the task owner can close this task; ask them to');
      const closedBy = byId(org.humans, args.closedBy, 'task owner').id;
      requireThat(Array.isArray(args.steps), 'List each unfinished step with a note on how it was done');
      const notes = new Map();
      for (const entry of args.steps) {
        const step = byId(task.steps, entry?.stepId, 'step');
        requireThat(step.status !== 'done', 'Step already completed: ' + step.id);
        requireThat(!notes.has(step.id), 'Duplicate step: ' + step.id);
        notes.set(step.id, text(entry.note, 'Step result'));
      }
      const plan = closingPlan(data, task);
      const missing = plan.filter(({ step }) => !notes.has(step.id)).map(({ step }) => step.title);
      requireThat(!missing.length, 'Add a note for each unfinished step: ' + missing.join('; '));
      for (const { step, reviewed } of plan) {
        if (step.kind !== 'review') continue;
        requireThat(step.contributorId === closedBy, 'Only the planned reviewer can record a review: ' + step.title);
        requireThat(json(args.steps.find(entry => entry.stepId === step.id).reviewed ?? []) === json(reviewed),
          'Name exactly the revisions preview-close-task listed for ' + step.title);
      }
      const at = now();
      for (const { step, reviewed } of plan) {
        step.note = notes.get(step.id);
        if (reviewed?.length) step.reviewed = reviewed;
        finishStep(step, closedBy);
      }
      const taskCompletedNow = completeTaskIfReady(data, task, closedBy, at);
      editTask(task, at, closedBy);
      return { taskId: task.id, recorded: plan.map(({ step }) => step.id), taskCompletedNow, stillNeeded: stillNeeded(data, task),
        outcomeSummaryNeeded: outcomeSummaryNeeded(task) };
    }
    case 'preview-outcome-backfill':
    case 'backfill-outcome-summaries': {
      requireThat(args.taskIds === undefined || (Array.isArray(args.taskIds) && args.taskIds.length > 0 && args.taskIds.every(value => typeof value === 'string')),
        'taskIds is a non-empty list of task IDs; leave it out for every task');
      const wanted = args.taskIds === undefined ? null : new Set(args.taskIds);
      const outputsById = new Map();
      for (const entry of outputEntries(data)) outputsById.set(entry.record.id, entry);
      const people = new Set(org.humans.map(human => human.id));
      const hires = new Set([...org.hires, ...(org.retiredHires ?? [])].map(hire => hire.id));
      const helpers = { findOutput: outputId => outputsById.get(outputId) ?? null, isHuman: id => people.has(id), isHire: id => hires.has(id),
        listing: outputId => {
          const entry = outputsById.get(outputId);
          return entry && !isWorkingOutput(entry.record, entry.dir[2]) ? outcomeListing(data, entry) : null;
        } };
      const tasks = [];
      const skipped = [];
      const taskIds = data.dirs(['work']);
      for (const taskId of taskIds) {
        if (wanted && !wanted.has(taskId)) continue;
        const task = data.load(taskPath(taskId));
        const plan = backfillOutcome(task, helpers);
        if (plan.skip) {
          // Only tasks with something to tell: an approved deliverable or a summary already there.
          if (wanted || !['no approved deliverable', 'not completed'].includes(plan.skip)) skipped.push({ taskId, title: task.title, reason: plan.skip });
          continue;
        }
        tasks.push({ task, plan });
      }
      const present = new Set(taskIds);
      if (wanted) for (const taskId of wanted) if (!present.has(taskId)) skipped.push({ taskId, reason: 'no such task' });
      if (command === 'preview-outcome-backfill') {
        return { count: tasks.length, tasks: tasks.map(({ task, plan }) => plan.listingOnly
          ? { taskId: task.id, title: task.title, ownerId: task.ownerId ?? null, listingOnly: true, ...plan.listing }
          : plan.categoryOnly
          ? { taskId: task.id, title: task.title, ownerId: task.ownerId ?? null, categoryOnly: true, categoryKey: plan.categoryKey }
          : { taskId: task.id, title: task.title, ownerId: task.ownerId ?? null,
            outcome: withListing(plan.outcome, plan.listing), outcomeUrls: plan.outcomeUrls, outputs: plan.outputs }), skipped };
      }
      const written = [];
      for (const { task, plan } of tasks) {
        data.write(taskPath(task.id), json(withBackfilledOutcome(task, plan)));
        written.push(plan.listingOnly ? { taskId: task.id, listingOnly: true, ...plan.listing }
          : plan.categoryOnly ? { taskId: task.id, categoryOnly: true, categoryKey: plan.categoryKey }
          : { taskId: task.id, tldr: plan.outcome.tldr, approvedAt: plan.outcome.approvedAt, categoryKey: plan.outcome.categoryKey });
      }
      return { written, skipped };
    }
    case 'save-automatic-summary': {
      requireThat(loadedCompany?.withoutFolder, 'An automatic summary is only for a company whose working files are removed. Nothing was saved');
      // By whoever made the latest result, so that nothing has to open the task, which would count as work on it.
      const task = loadTask(), draftedBy = (task.steps.findLast(step => step.produced?.length) ?? task.steps.at(-1))?.contributorId ?? null;
      if (task.status === 'completed' || task.outcome?.approvedAt) return { taskId: task.id, saved: false };
      if (task.steps.some(isMeetingStep)) return { taskId: task.id, saved: false,
        next: 'This task has a private meeting, and the whole company can see a task\'s summary, so none was saved. If filesRemoved is true, tell the user in one sentence that the task\'s working file was removed from this computer without one' };
      const summary = automaticSummary({ ...args, draftedBy }, now());
      data.write(taskPath(task.id), json(withQuietChange(task, { automaticSummary: summary })));
      return { taskId: task.id, saved: true };
    }
    case 'save-outcome-summary': {
      const task = loadTask();
      requireThat(task.steps.every(step => step.status === 'done'), 'Save the outcome summary once every step of the task is done');
      requireThat(task.ownerId && args.approvedBy === task.ownerId, 'Only the task owner can approve its outcome summary; ask them to');
      const approvedBy = byId(org.humans, args.approvedBy, 'task owner').id;
      const draftedBy = byId([...org.hires, ...(org.retiredHires ?? [])], args.draftedBy, 'AI employee').id;
      requireThat(task.steps.some(step => step.contributorId === draftedBy), 'The outcome summary is drafted by an AI employee with a step in this task');
      const at = now(), earlier = task.status === 'completed' ? earlierOutcome(task, at, approvedBy) : null;
      const { urls, ...summary } = outcomeSummaryFields(args);
      const categoryKey = args.categoryKey === undefined ? undefined : key(args.categoryKey, 'category key');
      // The summary goes in the task's outcome beside the approved deliverable it points to, if any.
      const pointer = task.outcome?.outputId ? { outputId: task.outcome.outputId, revisionId: task.outcome.revisionId } : {};
      task.outcome = { ...pointer, ...summary, ...(categoryKey ? { categoryKey } : {}), draftedBy, approvedBy, approvedAt: at };
      // How Early's web Outcomes lists it: its deliverable's Outcomes folder group and whether it is listed.
      // An output that is missing or unreadable here leaves the listing out; it never stops the summary.
      let deliverable = null;
      try { deliverable = pointer.outputId ? localOutput(data, pointer.outputId) : null; } catch { /* no listing */ }
      if (deliverable) task.outcome = withListing(task.outcome, outcomeListing(data, deliverable));
      task.outcomeUrls = urls;
      delete task.automaticSummary;
      if (!earlier || !sameOutcome(earlier, task)) Object.assign(task, withOutcomeHistory(task, earlier));
      // Approving the summary is what completes the task: both are saved together, or neither.
      const taskCompletedNow = completeTaskIfReady(data, task, approvedBy, at);
      editTask(task, at, approvedBy);
      return { taskId: task.id, outcome: task.outcome, outcomeUrls: task.outcomeUrls, outcomeSummaryNeeded: false,
        taskCompletedNow, stillNeeded: stillNeeded(data, task) };
    }
    case 'find-task': {
      const personId = findTaskArgs(args).personId === undefined ? sessionHumanId(config, company.id, () => org.humans) : byId(org.humans, args.personId, 'person').id;
      const index = taskIndex(), folderOf = taskId => { try { return data.load(taskPath(taskId)).outcome?.folder; } catch { return undefined; } };
      const found = findTasks({ args, ...(index ? fromIndex(index) : { tasks: data.dirs(['work']).map(taskId => data.load(taskPath(taskId))), outputs: outputEntries(data).map(({ record }) => record) }),
        people: org.humans, personId, timeZone: company.timeZone });
      if (!index) return found;
      // Early's list has no folders, so the finished tasks that were found are read for them.
      const finished = readable(found.matches.filter(match => match.status === 'completed').map(match => ({ kind: 'task', id: match.taskId })));
      const folders = new Map(looksFor(finished, () => finished.map(({ id: taskId }) => [taskId, folderOf(taskId)])));
      return { ...found, matches: found.matches.map(match => folders.get(match.taskId) ? { ...match, folder: folders.get(match.taskId) } : match) };
    }
    case 'update-outcome':
    case 'save-update-outcome': {
      const task = loadTask(), { version } = updateOutcomeArgs(args), nameOf = personId => org.humans.find(person => person.id === personId)?.name;
      checkUpdatable(task, args.approvedBy, nameOf);
      const approvedBy = byId(org.humans, args.approvedBy, 'task owner').id;
      const draftedBy = byId([...org.hires, ...(org.retiredHires ?? [])], args.draftedBy, 'AI employee').id;
      requireThat(task.steps.some(step => step.contributorId === draftedBy), 'The outcome summary is drafted by an AI employee with a step in this task');
      let entry, step, contributorId, approvedUse;
      if (version) {
        entry = findOutput(data, version.outputId);
        entry.record = withCarriedVisibility(entry.record, visibilityFile(data, entry.dir));
        step = versionStep(task, entry, { dependsOnStep, nameOf });
        contributorId = byId([...org.humans, ...org.hires], version.contributorId ?? draftedBy, 'contributor who works here now').id;
        if (!isWorkingOutput(entry.record, entry.dir[2])) {
          approvedUse = text(version.approvedUse ?? task.approvals.findLast(approval => approval.outputId === entry.record.id)?.approvedUse, 'Approved use');
        }
      }
      if (args.categoryKey !== undefined) key(args.categoryKey, 'category key');
      const content = version?.content === undefined ? undefined : text(version.content, 'Output Markdown');
      const link = version?.link === undefined ? undefined : outputLink(version.link);
      if (version) prepareOutputFiles(version.files, 'v' + (entry.record.revisions.length + 1));
      // Before the preview, so that nobody approves a version that can't be saved.
      if (content !== undefined) requireFolder(data,company,entry);
      const preview = outcomeUpdatePreview({ task, args, entry, nameOf });
      if (approvedUse) preview.version.approvedUse = approvedUse;
      if (command === 'update-outcome') return preview;
      checkReviewed(preview, args.reviewToken);
      const save = () => {
        const at = now(), earlier = earlierOutcome(task, at, approvedBy), { urls, ...summary } = updatedSummary(task, args);
        let pointer = task.outcome?.outputId ? { outputId: task.outcome.outputId, revisionId: task.outcome.revisionId } : {};
        let revision;
        if (entry) {
          revision = addRevision(entry, task, step, { content, link, files: version.files, at, by: contributorId, previous: structuredClone(entry.record) });
          if (approvedUse) {
            const approval = { id: id('approval'), approverId: approvedBy, decision: 'approved', outputId: entry.record.id, revisionId: revision.id, approvedUse, decidedAt: at };
            stampRecord(approval, null, at, undefined, approvedBy);
            task.approvals.push(approval);
            markApproved(entry, revision, task, approval);
            // The outcome stays on the result it is about: a new version of another result of the task does not move it.
            if (!pointer.outputId || pointer.outputId === entry.record.id) pointer = { outputId: entry.record.id, revisionId: revision.id };
          }
        }
        task.outcome = { ...pointer, ...summary, draftedBy, approvedBy, approvedAt: at };
        // As for save-outcome-summary, a listing that can't be read never stops the update.
        let deliverable = entry?.record.id === pointer.outputId ? entry : null;
        try { deliverable ??= pointer.outputId ? localOutput(data, pointer.outputId) : null; } catch { /* no listing */ }
        if (deliverable) task.outcome = withListing(task.outcome, outcomeListing(data, deliverable));
        task.outcomeUrls = urls;
        Object.assign(task, withOutcomeHistory(task, earlier));
        editTask(task, at, approvedBy);
        if (approvedUse) updateTaskListings(data, entry);
        return { taskId: task.id, outcome: task.outcome, outcomeUrls: urls, completedAt: task.completedAt ?? null, earlierVersions: task.outcomeHistory?.length ?? 0,
          ...(revision ? { version: { outputId: entry.record.id, title: entry.record.title, revisionId: revision.id, approved: Boolean(approvedUse) } } : {}) };
      };
      // In a company kept in Early the whole save is already held back until Early has it; here all files are written, or none.
      if (staging()) return save();
      const { result, writes } = stage(save);
      requireThat(writeAll(writes), 'The task changed meanwhile, so nothing was saved; preview the update again');
      return result;
    }
    case 'resume-task': {
      const task = loadTask();
      looksFor([{kind:'output',where:{task:task.id}}],()=>checkOutputBacklinks(data, task));
      const current = [];
      const contextIssues = [];
      for (const ref of task.contextNeeded ?? []) {
        try { current.push(...readTaskContext(data, [ref], company.id)); }
        catch (error) { contextIssues.push({ref, error:error.message}); }
      }
      const actorIds = new Set(task.steps.map((step) => step.contributorId));
      const actors = [...org.hires, ...(org.retiredHires ?? [])].filter((hire) => actorIds.has(hire.id));
      needTexts(actors);
      const colleagues = actors.flatMap((hire) => {
        const base = [...data.peoplePath, hire.id];
        const view = personaView(repository, hire);
        const onboarding = data.read([...base, 'onboarding.md']);
        const shared = view.guidance() ?? '';
        const selected = new Map();
        for (const step of task.steps.filter((step) => step.contributorId === hire.id)) {
          const playbookId = step.playbookId === undefined && view.getPlaybook('default') ? 'default' : step.playbookId ?? null;
          if (!selected.has(playbookId)) selected.set(playbookId, []);
          selected.get(playbookId).push(step.id);
        }
        return [...selected].map(([playbookId, stepIds]) => {
          const playbook = playbookId === null ? null : readPlaybook(data, hire.id, playbookId, {historical:true});
          const scoped = playbookId === null ? null : view.guidance(playbookId);
          const baseline = personaBaseline(view, playbookId);
          const configChanges = task.steps.filter(step => stepIds.includes(step.id) && step.status !== 'done').map(step => ({
            stepId:step.id,
            changed:step.personaConfigAtStart ? Object.keys(baseline).filter(scope => baseline[scope] !== step.personaConfigAtStart[scope]) : null,
            ...(step.personaConfigAtStart ? {} : { revisedSincePlan: view.state.revisions.filter(entry =>
              entry.savedAt > task.planApprovedAt && (!entry.target.playbookId || entry.target.playbookId === playbookId))
              .map(entry => entry.target) })
          }));
          const guidance = scoped ? [shared.trimEnd(), scoped].filter(Boolean).join('\n\n') : shared;
          const human = !hire.retiredAt && hire.humanId ? byId(org.humans, hire.humanId, 'linked human') : null;
          const counterpart = hire.retiredAt ? { representsHumanPerspective: false } : human ? { linkedHuman: { id: human.id, name: human.name, title: human.title },
            representsHumanPerspective: playbookId === hire.virtualMePlaybookId } : {};
          return { ...effectiveHire(hire), ...counterpart, personalAssistant: human ? { ...assistantProfile, humanId: human.id } : undefined,
            role:view.profile.role, onboarding, playbookId, stepIds, playbook, guidance, configChanges };
        });
      });
      // A task brought in from Early may name outputs, or revisions, this workspace does not have yet.
      const outputs = task.steps.flatMap((step) => step.produced.map(({ outputId, revisionId }) => {
        const entry = localOutput(data, outputId);
        if (!entry?.record.revisions?.some((revision) => revision.id === revisionId)) {
          return { outputId, revisionId, unavailable: 'This output revision is not in this workspace yet; sign in to Early to bring it in.' };
        }
        const saved = checkedRevision(data, entry, revisionId,{allowUnavailable:true,verifyFiles:false});
        requireThat(saved.revision.producedBy.taskId === task.id && saved.revision.producedBy.stepId === step.id,
          'Task and output links disagree');
        return { outputId, ...saved };
      }));
      requireThat(task.approvals.every((approval) => outputs.some((output) => output.approval?.id === approval.id ||
        (output.unavailable && output.outputId === approval.outputId && output.revisionId === approval.revisionId))),
        'Task approval is not linked to its output revision');
      // Only project the block on resume; do not rewrite historical task records.
      for (const step of task.steps) {
        if (step.status !== 'done' && assignedToRetiredHire(step, org)) {
          step.status = 'blocked';
          step.blockedReason = 'assigned-employee-retired';
        }
      }
      const nextStepIds = task.steps.filter((step) => step.status !== 'done' && step.status !== 'blocked' &&
        step.dependsOn.every((dep) => byId(task.steps, dep, 'dependency').status === 'done')).map((step) => step.id);
      const brief = data.read(taskPath(task.id, 'brief.md'));
      return { company, workspace: data.root, ...recentHistory(task), brief, colleagues,
        outcomeSummaryNeeded: outcomeSummaryNeeded(task),
        readiness: task.status === 'completed' ? null : taskReadiness(data, task, brief),
        knowledge: current, contextIssues, knowledgeChanged: task.contextNeeded === undefined ? null :
          contextIssues.length > 0 || digest(json(current)) !== task.knowledgeAtStart, outputs, nextStepIds,
        ...foldersToConnect(data,company,org,task.steps.filter(step => step.status !== 'done').map(step => step.contributorId),
          task.steps.flatMap(step => step.produced.map(({ outputId }) => localOutput(data, outputId)?.record).filter(Boolean))) };
    }
    case 'set-outcome-visibility': {
      const entry=findOutput(data,args.outputId);
      requireThat(typeof args.visible==='boolean' && args.revisionId && entry.record.currentApprovedRevisionId===args.revisionId,'Choose the current approved revision');
      requireThat(!args.visible || !isWorkingOutput(entry.record, entry.dir[2]),'Not an eligible outcome');
      const {approval}=checkedRevision(data,entry,args.revisionId,{metadataOnly:Boolean(entry.record.storageId) || keptInEarly(company),verifyFiles:false});
      requireThat(approval,'Not an approved deliverable');
      // An explicit visibility change also repairs an invalid file.
      const file = visibilityFile(data,entry.dir);
      const previous = file?.invalid ? null : file?.saved ?? null;
      // In a company kept in Early, a choice from the dashboard's buttons gets the time it was made, so the latest one wins.
      const chosen = previous?.visible === args.visible;
      const visibility = chosen && (file.changedAt || !keptInEarly(company)) ? previous :
        stampRecord({visible:args.visible},previous,chosen ? choiceTime(data,entry.dir).toISOString() : undefined);
      if (visibility !== previous) data.write([...entry.dir,VISIBILITY_FILE],json(visibility));
      // The record carries it too, so output sync tells Early; the file stays in step for the
      // dashboard's buttons and earlier plugin versions.
      if (recordVisible(entry.record) !== args.visible) {
        const changedAt = isoTime(visibility.recordMetadata?.updatedAt);
        entry.record.visibility = {visible:args.visible,...(changedAt ? {changedAt} : {})};
        data.write([...entry.dir,'output.json'],json(entry.record));
      }
      // Early's web Outcomes lists tasks: each task whose outcome this is carries it as well.
      updateTaskListings(data,entry);
      return {outputId:args.outputId,...visibility};
    }
    case 'outcomes-folder-check':
    case 'outcomes-folder-connect':
    case 'outcomes-folder-disconnect':
    case 'outcomes-folder-skip-link':
      return outcomesFolder(data,company,org,command.slice('outcomes-folder-'.length),args,sessionHumanId(config,company.id,()=>org.humans));
    case 'outcome-groups':
      return {groups:outcomeGroups(data,args.functionKey)};
    case 'outcome-location': {
      let entry;
      if (args.outputId) entry = findOutput(data, args.outputId);
      else {
        const functionKey = key(args.functionKey, 'function key');
        requireThat(org.teams.some((team) => team.functionKey === functionKey), 'Unknown owning function');
        const categoryKey = key(args.categoryKey, 'category key');
        entry = { dir: ['outputs', functionKey, categoryKey, 'new'], record: { title: outputTitle(args.title), outputKind: 'deliverable', ...newStorage(data,company,functionKey,'deliverable',args.keepHere),
          location: newOutcomeLocation(data,functionKey,{group:args.group,name:args.name,title:args.title,categoryKey}) } };
      }
      const record = entry.record;
      if (!record.location) record.location = { group: entry.dir[2] };
      return outcomeLocationPreview(data, company, entry);
    }
    case 'show-output': {
      const entry = findOutput(data, args.outputId);
      const revisionId = args.revisionId ?? entry.record.currentApprovedRevisionId;
      const current = revisionId ? checkedRevision(data, entry, revisionId,{allowUnavailable:true,verifyFiles:false}) : null;
      requireThat(args.revisionId || !current || current.approval, 'Current approved revision has no matching approval');
      return { output: entry.record, current };
    }
  }
}

/**
 * Sends the named documents' current content to Early with the single-use upload token, then marks
 * each one Early saved, if it is still that version. What does not fit in one upload is returned as
 * `remaining`, for another token. The token and content are never part of the result.
 */
async function uploadEmployeeDocuments(args, values) {
  requireThat(Object.keys(args).every(name=>['token','documents','summaryField','replacesDefaultField','workflowFieldsField','sourceField'].includes(name)),
    'Upload takes token, documents, summaryField, replacesDefaultField, workflowFieldsField and sourceField');
  requireThat(typeof args.token === 'string' && /^[\x21-\x7e]{16,}$/.test(args.token),'Pass the upload token from begin_employee_upload');
  requireThat(args.summaryField === undefined || typeof args.summaryField === 'boolean','summaryField must be true or false');
  requireThat(args.replacesDefaultField === undefined || typeof args.replacesDefaultField === 'boolean','replacesDefaultField must be true or false');
  requireThat(args.workflowFieldsField === undefined || typeof args.workflowFieldsField === 'boolean','workflowFieldsField must be true or false');
  requireThat(args.sourceField === undefined || typeof args.sourceField === 'boolean','sourceField must be true or false');
  const form = Object.fromEntries(['summaryField','replacesDefaultField','workflowFieldsField','sourceField'].filter(name=>args[name] !== undefined).map(name=>[name,args[name]]));
  const plan = execute('employee-document-upload-plan',{documents:args.documents,...form},values);
  const ref = ({employee,kind,key}) => ({employee,kind,key});
  const results = plan.tooLong.map(record=>({...ref(record),status:'too-long',
    message:'Early keeps documents of up to 65,536 characters; this one is '+record.content.length+'.'}));
  if (plan.batch.length) {
    const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
    const early = await postDocuments(uploadUrl(mcpUrl),args.token,plan.batch);
    const uploaded = [];
    // Early's own result says whether it keeps the replaced default: each saved one carries the field.
    // true when a result carried it, false when results came back without it (an Early without the
    // field, as after a rollback), undefined when nothing was saved.
    let keepsReplacedDefaults;
    // Likewise for a workflow's type and onboarding as fields (`workflowType` in each result).
    let keepsWorkflowFields;
    // And for a workflow's source and sourceVersion (`source` in each result).
    let keepsWorkflowSource;
    const dropped = [];
    early.forEach((result,index) => {
      const sent = plan.batch[index];
      const digests = plan.sha256[sent.employee+'/'+documentLinkKey(sent.kind,sent.key)];
      const kept = result && typeof result === 'object' && Object.hasOwn(result,'replacesDefault');
      const keptWorkflow = result && typeof result === 'object' && Object.hasOwn(result,'workflowType');
      const keptSource = result && typeof result === 'object' && Object.hasOwn(result,'source');
      const done = ['saved','unchanged'].includes(result?.status);
      if (done) {
        if (keptWorkflow) keepsWorkflowFields = true;
        else if (keepsWorkflowFields !== true) keepsWorkflowFields = false;
        if (keptSource) keepsWorkflowSource = true;
        else if (keepsWorkflowSource !== true) keepsWorkflowSource = false;
      }
      if ((digests.workflowFields && !keptWorkflow) || (digests.source && !keptSource)) {
        // Sent as fields to an Early that dropped them: never in step; sent again with the header.
        if (done) dropped.push({...ref(sent),revision:result.revision,sha256:result.sha256});
      } else {
        const sha256 = digests.workflowFields || kept ? digests.sha256 : digests.sha256WithoutReplaced;
        if (done && result.sha256 === sha256) {
          if (kept) keepsReplacedDefaults = true;
          else if (keepsReplacedDefaults !== true) keepsReplacedDefaults = false;
          uploaded.push({...ref(sent),revision:result.revision,sha256,workflowFields:digests.workflowFields,source:digests.source});
        }
      }
      results.push({...ref(sent),status:result?.status ?? 'invalid',
        ...(Number.isSafeInteger(result?.revision) ? {revision:result.revision} : {}),
        ...(typeof result?.message === 'string' ? {message:result.message} : {})});
    });
    // Early's list showed it lacks the fields: forget any record that says otherwise.
    if (args.workflowFieldsField === false && keepsWorkflowFields !== true) keepsWorkflowFields = false;
    if ((args.sourceField === false || args.workflowFieldsField === false) && keepsWorkflowSource !== true) keepsWorkflowSource = false;
    if (uploaded.length || dropped.length || keepsWorkflowFields !== undefined || keepsWorkflowSource !== undefined) {
      execute('mark-employee-documents-uploaded',{uploaded,dropped,keepsReplacedDefaults,keepsWorkflowFields,keepsWorkflowSource,
        ...(form.summaryField === undefined ? {} : {summaryField:form.summaryField})},values);
    }
  }
  return {results,remaining:plan.remaining.map(record=>({...ref(record),baseRevision:record.baseRevision}))};
}

/**
 * Sends the named tasks to Early with the single-use upload token, then links each one Early saved,
 * if it is still that version. What does not fit in one upload is returned as `remaining`, for
 * another token. The token, records and briefs are never part of the result.
 */
async function uploadTasks(args, values) {
  requireThat(Object.keys(args).every(name=>['token','tasks'].includes(name)),'Upload takes token and tasks');
  requireThat(typeof args.token === 'string' && /^[\x21-\x7e]{16,}$/.test(args.token),'Pass the upload token from begin_task_upload');
  const plan = execute('task-upload-plan',{tasks:args.tasks},values);
  const results = plan.refused.map(({taskId,message})=>({taskId,status:'unsendable',message}));
  if (plan.batch.length) {
    const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
    const early = await postTasks(tasksUploadUrl(mcpUrl),args.token,plan.batch);
    const uploaded = [];
    early.forEach((result,index) => {
      const taskId = plan.batch[index].task;
      const sha256 = plan.sha256[taskId];
      if (['saved','unchanged'].includes(result?.status) && result.sha256 === sha256) {
        uploaded.push({taskId,revision:result.revision,sha256});
      }
      results.push({taskId,status:result?.status ?? 'invalid',
        ...(Number.isSafeInteger(result?.revision) ? {revision:result.revision} : {}),
        ...(typeof result?.message === 'string' ? {message:result.message} : {})});
    });
    if (uploaded.length) execute('mark-tasks-uploaded',{uploaded},values);
  }
  return {results,remaining:plan.remaining.map(record=>({taskId:record.task,baseRevision:record.baseRevision}))};
}

/**
 * Sends the named outputs to Early with the single-use upload token, then links each one Early saved,
 * if it is still that version. What does not fit in one upload is returned as `remaining`, for
 * another token. The token, records and text are never part of the result.
 */
async function uploadOutputs(args, values) {
  requireThat(Object.keys(args).every(name=>['token','outputs'].includes(name)),'Upload takes token and outputs');
  requireThat(typeof args.token === 'string' && /^[\x21-\x7e]{16,}$/.test(args.token),'Pass the upload token from begin_output_upload');
  const plan = execute('output-upload-plan',{outputs:args.outputs},values);
  const results = plan.refused.map(({outputId,message})=>({outputId,status:'unsendable',message}));
  if (plan.batch.length) {
    const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
    const body = await postWithToken(earlyUrl(mcpUrl,OUTPUTS_UPLOAD_PATH),args.token,{outputs:plan.batch},'save the outputs');
    requireThat(Array.isArray(body?.results) && body.results.length === plan.batch.length,'Early returned an unexpected upload result');
    const uploaded = [];
    body.results.forEach((result,index) => {
      const outputId = plan.batch[index].output;
      const sha256 = plan.sha256[outputId];
      if (['saved','unchanged'].includes(result?.status) && result.sha256 === sha256) {
        uploaded.push({outputId,revision:result.revision,sha256});
      }
      results.push({outputId,status:result?.status ?? 'invalid',
        ...(Number.isSafeInteger(result?.revision) ? {revision:result.revision} : {}),
        ...(typeof result?.message === 'string' ? {message:result.message} : {})});
    });
    if (uploaded.length) execute('mark-outputs-uploaded',{uploaded},values);
  }
  return {results,remaining:plan.remaining.map(record=>({outputId:record.output,baseRevision:record.baseRevision}))};
}

/** This folder's move to Early, as this computer remembers it: {file, state, company, workspace}. */
function migrationOf(values) {
  execute('workspace',{},values); // the workspace and company pin are checked first
  const {data,company} = openWorkspace(values.workspace);
  requireThat(company.id === values['company-id'],'Pass the confirmed --company-id for this workspace');
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  const file = migrationFile(config,data.root,company.id);
  return {file,state:readMigration(file),company,workspace:data.root};
}

/** Prepares or continues moving this company to Early; see startMigration. */
function migrateStart(args, values) {
  requireThat(Object.keys(args).every(name=>['asNew','separate','account','approved','moved','archived','refused','name'].includes(name)),'Migrate start takes asNew, separate, account, approved, moved, archived, refused and name');
  requireThat(args.refused === undefined || (typeof args.refused === 'string' && args.refused !== ''),'refused must be the sourceCompanyId of the call Early refused');
  requireThat(args.account === undefined || (typeof args.account === 'string' && args.account.trim()),'account must be the signed-in email');
  requireThat(!args.approved || args.account,'Pass the account that approved the move');
  for (const field of ['asNew','separate','approved','moved','archived']) requireThat(args[field] === undefined || typeof args[field] === 'boolean',field+' must be true or false');
  const move = migrationOf(values);
  requireThat(!move.company.openedFromEarly,move.company.name+' is already in Early');
  return startMigration({...move,...args,...(args.name === undefined ? {} : {name:companyName(args.name)}),createdAt:authorshipOf(move.company.recordMetadata).createdAt,
    timeZone:normalizeWorkspaceTimeZone(move.company.timeZone),pluginVersion:pluginVersion()});
}

/** Sends one request of a move with this computer's one-hour access; `state` holds the key it needs. */
const migrationPost = (state,token,ended = 'Early\'s access for this move has ended. What was sent is saved: run migrate-start and its call again, then continue') => {
  requireThat(typeof token === 'string' && /^[\x21-\x7e]{16,}$/.test(token),'Pass the access token from start_migration');
  requireThat(state.key,'Prepare the move with migrate-start first');
  const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
  const endpoints = {download:DOWNLOAD_PATH,records:RECORDS_PATH};
  // Reading or writing a large company takes a while between requests, and Early closes an idle connection.
  return async (endpoint,body,what) => {
    try { return await postWithToken(earlyUrl(mcpUrl,endpoints[endpoint]),token,body,what,undefined,{[KEY_HEADER]:state.key,connection:'close'}); }
    catch (error) {
      if (error.status !== 401) throw error;
      throw Object.assign(new Error(ended),{status:401});
    }
  };
};

/** Brings this computer's private copy of a moved company in step with Early; see refreshCompany. */
async function refreshFromEarly(args, values) {
  requireThat(Object.keys(args).every(name=>['token','keep','accept','account'].includes(name)),'Refresh from Early takes token, keep, accept and account');
  requireThat(args.account === undefined || (typeof args.account === 'string' && args.account.trim()),'account must be the signed-in email');
  requireThat(args.keep === undefined || ['early','folder'].includes(args.keep),'keep must be early or folder');
  requireThat(args.accept === undefined || typeof args.accept === 'boolean','accept must be true or false');
  execute('workspace',{},values); // the workspace and company pin are checked first
  const {data,company} = openWorkspace(values.workspace);
  requireThat(company.id === values['company-id'],'Pass the confirmed --company-id for this workspace');
  refuseMoved(configFile(),data.root,company);
  requireThat(!company.openedFromEarly || keptInEarly(company),'Refreshing from Early is not in use yet for '+company.name);
  requireThat(keptInEarly(company),company.name+' is kept in this folder, not in Early, so there is nothing to refresh');
  const copy = earlyCopy(values);
  if (args.token === undefined) return copy.access();
  const post = copy.postWith(args.token);
  const unsent = await copy.sendUnsent(post,args);
  if (unsent) return unsent;
  let updated = 0;
  const refresh = async () => { const result = await copy.refresh(post); updated += result.updated; return result; };
  const earlier = await finishSaves({...copy,post,refresh,pluginVersion:pluginVersion()});
  const result = await refresh(), listing = [];
  nameFolders(openWorkspace(values.workspace).data,company);
  // What the user hid or added back with the dashboard's buttons since the last refresh.
  for (const {name,replaced,...choice} of loadedCompany ? [] : dashboardChoices(openWorkspace(values.workspace).data,unfinishedChoices(copy.state().pending))) {
    if (replaced) { listing.push({name,visible:choice.visible,status:'replaced'}); continue; }
    // The next one would only wait for the same answer first; it is still here for the next refresh.
    if ([...earlier,...listing].some(({status})=>status === 'unknown')) { listing.push({name,visible:choice.visible,status:'not-saved',reason:'Early did not answer; it is tried again next time'}); continue; }
    try { await saveInEarly('set-outcome-visibility',choice,values,args.token); listing.push({name,visible:choice.visible,status:'saved'}); }
    catch (error) {
      if (error.status === 401) throw error;
      if (error.unknown) { listing.push({name,visible:choice.visible,status:'unknown'}); continue; }
      listing.push({name,visible:choice.visible,status:'not-saved',reason:error.message});
    }
  }
  const left = await withoutCopy(values,args.token,[...earlier,...listing]), you = args.account === undefined ? undefined : await signedInAs(post,args.account);
  return {...result,updated,...left,...(you ? {you} : {}),...(listing.length ? {listing} : {}),...(left || updated || listing.length || earlier.some(({status})=>['saved','files-added'].includes(status)) ? {status:'refreshed'} : {}),...(earlier.length ? {earlier} : {})};
}

/** What is in the working copy that an earlier build made, and not in Early; see onlyIn. */
const onlyInCopy = ({path:workspace,id}, values) => onlyIn(execute('migrate-preview',{},{...values,workspace,'company-id':id}));

/**
 * Goes on without the working copy that an earlier build made, once everything in it is settled: {continuesInEarly, earlierCopy, ...}.
 * Undefined while it stays in use, or when there is none. `told` is what this refresh found out about changes from before.
 */
async function withoutCopy(values, token, told) {
  const config = configFile(), {data,company} = openWorkspace(values.workspace);
  if (makesCopies() || loadedCompany || companyIdAt(config,data.root) !== undefined) return undefined;
  const file = copyFile(config,data.root,company.id), {key:accessKey,pending = {},waiting = {}} = readMigration(file);
  if (Object.keys(pending).length || Object.keys(waiting).length || told.some(({status})=>status === 'unknown')) return undefined;
  const {companyId,previousWorkspace} = leaveCopy({config,workspace:data.root,company,org:data.load(data.orgPath)}), place = placeOf(config,companyId);
  // The next command goes on with this access.
  const next = memoryFile(config,place,companyId);
  saveMigration(next,{version:1,...readMigration(next),key:accessKey});
  keptAccess({config,workspace:place,companyId,mcpUrl:backendConnection(new URL('../', import.meta.url)).mcpUrl}).keep(token);
  fs.rmSync(file,{force:true});
  let onlyThere;
  try { onlyThere = onlyInCopy({path:data.root,id:company.id},values); } catch (error) { onlyThere = {problem:error.message}; }
  return {continuesInEarly:companyId,earlierCopy:{path:data.root,onlyThere},
    ...(company.savesDirectly !== true && previousWorkspace && fs.existsSync(previousWorkspace) ? await movedFolder(companyId,previousWorkspace,token,accessKey,values) : {}),...webOf(config,companyId)};
}

/** Removes that copy, after the user's yes; see removeCopy. */
function removeEarlierCopy(args, values) {
  requireThat(Object.keys(args).length === 0,'Remove earlier copy takes no fields');
  requireThat(values['company-id'],'Pass the confirmed --company-id of the company whose earlier copy is removed');
  execute('workspace',{},values); // the company pin is checked first
  const config = configFile(), {data,company} = openWorkspace(values.workspace);
  refuseMoved(config,data.root,company);
  requireThat(companyIdAt(config,data.root) !== undefined,'The folder of '+company.name+' is still in use, so nothing was removed');
  return removeCopy({config,company,confirmed:values.confirm === true,onlyThere:copy=>onlyInCopy(copy,values)});
}

/** The company that this command holds in memory instead of using its working copy; see companyInMemory. */
let loadedCompany;
/** Commands that work on the working copy itself, or on no company yet. */
const NEEDS_FOLDER = new Set(['upload-employee-documents','upload-tasks','upload-outputs','upload-briefs','migrate-start','migrate-upload','migrate-open','open-from-early','remove-earlier-copy','bookkeeping-gaps',
  'compare-with-early','download','create-company','company','verify-sign-in','forget-sign-in','workspace-use','workspace-set-default']);
/** Whether there is a company at --workspace: a folder with one, or one that is only in Early. */
const hasCompany = values => Boolean(values.workspace) && (companyIdAt(configFile(),values.workspace) !== undefined || fs.existsSync(path.join(values.workspace,...companyPath)));
/** What the user hears for a reason that Early gives as a code. */
const REFUSED = {...REFUSED_PLACE,...REFUSED_MEETING};
/** Commands for a company that is still in a folder. One that is only in Early has nothing for them. */
const NEVER_IN_EARLY = new Set(['migrate-preview','migrate-start','migrate-upload','migrate-open','compare-with-early']);
/**
 * Loads the company from Early into memory when this command is to run on it there. Returns {post, token} for its next requests, or
 * {access} when it has none: the call for access, and nothing of the company but its name. `given` is the access that came with the
 * command, which is kept for the next ones. `ended(error)` is that answer when Early no longer takes the one that was kept.
 */
async function loadInMemory(command, args, given, values) {
  loadedCompany = undefined;
  if (!hasCompany(values)) return undefined;
  const {data,company} = openWorkspace(values.workspace), withoutFolder = companyIdAt(configFile(),values.workspace) !== undefined;
  requireThat(!withoutFolder || !NEVER_IN_EARLY.has(command),company.name+' is in Early already, so '+command+' is not used for it');
  const holds = heldInMemory() ?? (withoutFolder ? {} : undefined);
  if (!holds || NEEDS_FOLDER.has(command)) return undefined;
  if (!keptInEarly(company)) return undefined;
  requireThat(company.id === values['company-id'],'Pass the confirmed --company-id for this workspace');
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  loadedCompany = companyInMemory({root:data.root,config,first:firstGuess(command,args),wanted:holds.wanted,runIn:(folder,companyId)=>(name,input)=>execute(name,input,{...values,workspace:folder,'company-id':companyId})});
  const copy = earlyCopy(values);
  const kept = keptAccess({config,workspace:data.root,companyId:company.id,mcpUrl:backendConnection(new URL('../', import.meta.url)).mcpUrl});
  const token = given ?? kept.token(), needed = () => { const {status,call} = copy.access(); return {status,company:{name:company.name},call}; };
  if (token === undefined) return {access:needed()};
  const ended = error => {
    if (given !== undefined || error.status !== 401) return undefined;
    kept.forget(token);
    return needed();
  };
  const post = copy.postWith(token);
  try { await loadedCompany.load(post); }
  catch (error) {
    const access = ended(error);
    if (access) return {access};
    throw error;
  }
  if (given !== undefined) kept.keep(given);
  return {post,token,ended};
}

/** What this computer knows of a company kept in Early: {file, state(), remember(state)}. */
function copyOf(config, data, company) {
  if (loadedCompany) return loadedCompany;
  const file = (companyIdAt(config,data.root) === undefined ? copyFile : memoryFile)(config,data.root,company.id);
  return {file,state:()=>readMigration(file),remember:next=>saveMigration(file,next)};
}

/** The private copy of a company kept in Early: its access, its refresh and what this computer knows of it. */
function earlyCopy(values) {
  const {data,company} = openWorkspace(values.workspace);
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  const {file,state,remember} = copyOf(config,data,company);
  const current = () => { const now = openWorkspace(values.workspace); return {state:state(),company:now.company,org:now.data.load(now.data.orgPath)}; };
  return {file,state,remember,...(loadedCompany ? {inShort:onlyIds,own:()=>loadedCompany.ownChanges()} : {}),
    rootOf:storageId=>readConfig(config).outcomeStorage?.[company.id]?.[storageId],
    onSaved:(command,result,own)=>{ try { if (own) loadedCompany.keepSettings(own); } finally { folderSaved(company,command,result); } },
    refused:write=>{ const now = openWorkspace(values.workspace); return heldRefusal(now.data,now.company,write); },
    access:()=>refreshAccess({state:state(),companyId:company.earlyCompanyId,pluginVersion:pluginVersion(),remember}),
    postWith:token=>{
      const post = migrationPost(state(),token,'Early\'s access has ended. Run the same command without a token, make its call again and then run it with the new one');
      return !loadedCompany ? post : async (endpoint,...rest)=>{
        if (endpoint === 'records') { loadedCompany.saving(); return post(endpoint,...rest); }
        try { return await post(endpoint,...rest); }
        catch (error) {
          if (error.unreachable || error.status >= 500) error.message = 'Early is not answering, so '+company.name+' can\'t be read now. Try again in a moment';
          throw error;
        }
      };
    },
    sendUnsent:(post,{keep,accept} = {})=>sendUnsent({state:state(),company,keep,accept,post,remember,pluginVersion:pluginVersion(),run:(name,input)=>execute(name,input,values)}),
    // A folder that Early lists only now may be in a drive that the user showed before.
    refresh:async post=>{ const result = loadedCompany ? await loadedCompany.refresh(post) : await refreshCompany({file,current,workspace:data.root,config,post,remember,
      run:(name,input)=>execute(name,input,values),runIn:(folder,companyId)=>(name,input)=>execute(name,input,{...values,workspace:folder,'company-id':companyId})}); connectFolders('refresh-from-early',values); return result; }};
}

/** Where Early says a department of a company kept there keeps its files, as this computer last saw it. */
const storageInEarly = (config, data, company, functionKey) => keptInEarly(company) ? copyOf(config,data,company).state().departments?.[functionKey] : undefined;

/** Whether Early keeps shared folders for this company, as this computer last saw it. */
const sharesFolders = (config, data, company) => keptInEarly(company) && folderFeature(copyOf(config,data,company).state());

/** Where a new output's files go, as its record keeps it; see destination. `keepHere` is the user's choice for this one. */
function newStorage(data, company, functionKey, outputKind, keepHere) {
  requireThat(keepHere === undefined || typeof keepHere === 'boolean', 'keepHere must be true or false');
  const {storageId} = keepHere ? {} : destination(data,company,functionKey,outputKind);
  return storageId ? {storageId} : {};
}

/** What may read or write an outcome's files, so that a folder in a drive the user showed before is connected first. */
const usesFolders = new Set(['refresh-from-early','start-task','resume-task','save-output','approve-output','update-outcome','save-update-outcome','show-output','outcome-location','outcomes-folder-check']);
/** Connects those folders on this computer. When it can't, the command itself says what is missing. */
function connectFolders(command, values) {
  if (!values.workspace || !usesFolders.has(command)) return;
  try {
    const {data,company} = openWorkspace(values.workspace);
    if (company.id === values['company-id'] && keptInEarly(company)) connectKnown(data,company);
  } catch { /* As above. */ }
}

/** Whether this is the approved version of a deliverable. */
function approvedAlready(data, args) {
  const entry = typeof args.outputId === 'string' ? outputEntries(data,args.outputId)[0] : undefined;
  return Boolean(entry) && entry.record.currentApprovedRevisionId === args.revisionId && !isWorkingOutput(entry.record,entry.dir[2]);
}

/** What only the sync uses: it would write here what Early did not accept (as link-owner does), or send Early what a refresh brings anyway. */
const syncOnly = command => /^(?:save-)?import-|^department-import$|^mark-.+-(?:synced|uploaded)$|^upload-|^(?:download|bookkeeping-gaps|team-from-early|link-owner)$/.test(command);
const SENDS = /^upload-/;
function refuseSync(command, values) {
  // Without a company there, the command itself says what is wrong.
  if (!syncOnly(command) || !hasCompany(values)) return;
  const {company} = openWorkspace(values.workspace);
  requireThat(!(company.onlyHere && SENDS.test(command)),company.name+' is kept only on this computer, as its owner asked, so nothing was sent. To have it in Early, move it with migrate');
  requireThat(!keptInEarly(company),company.name+' is kept in Early, so '+command+' is not used for it. refresh-from-early brings in what changed there, and each change is saved in Early by its own command');
}

/** Whether this operation changes a company kept in Early, so that Early has to accept it before it is saved here. */
function savesInEarly(command, args, values) {
  if (!values.workspace || !DIRECT_OPERATIONS.has(command)) return false;
  if ((personaOperations.has(command) && personaReadOnly(args)) || departmentPreview(command,args)) return false;
  // One with a folder here has its meetings in that folder.
  if (['save-meeting','share-meeting','delete-meeting'].includes(command) && companyIdAt(configFile(),values.workspace) === undefined) return false;
  const {data,company} = openWorkspace(values.workspace);
  // Approving the approved version again only places its files here again.
  return keptInEarly(company) && !(command === 'approve-output' && approvedAlready(data,args));
}

/** What a command replaces as a whole without a preview, as the company here has it: {name, value, now}; see saveDirectly. */
function replacedBy(command, args, values) {
  const {data,company} = openWorkspace(values.workspace);
  if (command === 'rename-company') return {name:'The company\'s name',value:company.name,now:'"' + company.name + '"'};
  if (command === 'configure-meeting-workflow') {
    const {configured,mode,categories} = readMeetingWorkflow(data,loadedCompany?.withoutFolder ? [] : undefined);
    return {name:'The meeting workflow',value:configured ? {mode,categories:categories.map(({id,label,functionKey})=>[id,label,functionKey ?? null])} : null,
      now:configured ? 'mode ' + mode + ', ' + (categories.length ? 'categories ' + categories.map(({label})=>'"' + label + '"').join(', ') : 'no categories') : 'not set up'};
  }
  if (command !== 'save-outcome-summary') return undefined;
  const saved = data.read(taskPath(args.taskId),true);
  if (saved === undefined) return undefined;
  const {title,outcome,outcomeUrls} = JSON.parse(saved);
  if (!outcome?.approvedAt) return {name:'The outcome summary of "' + title + '"',value:undefined,now:'none'};
  // The deliverable beside it, and how it is listed, stay when the summary is replaced.
  const {tldr,summary,files,categoryKey,approvedBy,approvedAt} = outcome;
  const approver = data.load(data.orgPath).humans.find(person=>person.id === approvedBy)?.name;
  return {name:'The outcome summary of "' + title + '"',value:[tldr,summary,files ?? [],categoryKey ?? null,outcomeUrls ?? [],approvedBy,approvedAt],
    now:'"' + tldr + '"' + (approver ? ', approved by ' + approver : '')};
}

/** Runs one operation and saves what it changed in Early first; see saveDirectly. `token` is the company access, and `run` what changes it. */
async function saveInEarly(command, args, values, token, run = () => execute(command,args,values)) {
  execute('workspace',{},values); // the workspace and company pin are checked first
  const {data:{root},company} = openWorkspace(values.workspace);
  requireThat(company.id === values['company-id'],'Pass the confirmed --company-id for this workspace');
  refuseMoved(configFile(),root,company);
  const copy = earlyCopy(values);
  if (token === undefined) return copy.access();
  const post = copy.postWith(token);
  requireThat(!await copy.sendUnsent(post),'This computer has changes from before that Early does not have yet, so nothing was saved. Run refresh-from-early first: it shows them');
  // From when it is sent, the change is never made again: only a command that has not come that far may start over with more loaded.
  let sent = false, withoutTexts = {};
  const attempt = () => { sent = false; return run(); };
  const result = await saveDirectly({file:copy.file,rootOf:copy.rootOf,refused:copy.refused,onSaved:copy.onSaved,prepare:(name,result,writes)=>{
      const {data,company} = openWorkspace(values.workspace);
      if (loadedCompany?.withoutFolder) requireMeetingsNotTold(data,writes);
      requireLoaded();
      requirePlace(data.root,writes,loadedCompany?.withoutFolder);
      prepareFolder(company,name,result);
      sent = true;
    },operation:operationName(command,args),post,inShort:copy.inShort,own:copy.own,state:copy.state,remember:copy.remember,pluginVersion:pluginVersion(),
    ...(command === 'department-storage' ? {chosen:{functionKey:args.functionKey,root:args.root}} : {}),
    ...(command === 'save-context' && args.scope === 'department' ? {brief:args.functionKey} : {}),
    ...(command === 'delete-meeting' && loadedCompany ? {hidden:()=>hiddenMeeting(args,openWorkspace(values.workspace).data,loadedCompany.ownerMeetings())} : {}),
    attempt,refresh:()=>copy.refresh(post),replaced:()=>replacedBy(command,args,values),
    read:()=>{
      const read = onlyLoaded(()=>execute('migrate-records',{},values));
      if (staging()) needTexts(Object.keys(read.withoutTexts).filter(id=>read.withoutTexts[id] !== withoutTexts[id]).map(id=>({id})));
      else withoutTexts = read.withoutTexts;
      return {...read,company:openWorkspace(values.workspace).company};
    },
    rowsNow:async()=>loadedCompany ? loadedCompany.rows() : (await downloadLists(post,['manifest'])).get('manifest')})
    .catch(error=>{ throw Object.assign(REFUSED[error.code] ? Object.assign(new Error(REFUSED[error.code]),{code:error.code}) : error,{afterSaving:sent}); });
  recordsSaved();
  return result;
}

/**
 * After outcomes were placed in a company kept in Early: saves the folder of each in its finished tasks, when it is another one
 * than they have. It is a save of its own that nobody asked for, so nothing is told of it, and what fails waits for the next command that places outcomes.
 */
async function tellFolders(values, token, loading) {
  const config = configFile(), companyId = values['company-id'];
  for (const outputId of foldersToTell(config,companyId)) {
    // Only its ID in Google Drive is still to tell, and the drive doesn't have it yet.
    const waitsAt = folderWaitsAt(config,companyId,outputId);
    if (waitsAt && isWaiting(waitsAt)) continue;
    try {
      await loading(async () => {
        const changes = folderChanges(openWorkspace(values.workspace).data,outputId);
        if (changes === undefined) return;
        requireLoaded();
        // Also without access: when nothing is to be saved, the note can go.
        if (changes.length && token === undefined) return;
        if (changes.length) await saveInEarly(OUTCOME_FOLDER,{outputId,folders:changes.map(({taskId,outcome})=>[taskId,outcome.folder ?? null,...(outcome.driveFolder ? [outcome.driveFolder.id] : [])])},values,token,
          () => { const {data} = openWorkspace(values.workspace); writeFolders(data,folderChanges(data,outputId) ?? []); return {status:'saved'}; });
        const waits = waitsForId(openWorkspace(values.workspace).data,outputId);
        if (waits) rememberFolder(config,companyId,outputId,waits); else forgetFolder(config,companyId,outputId);
      });
    } catch (error) { if (error.unknown || error.unreachable || error.status) return; }
  }
}

/** Opens the moved company from Early in a private folder; see openCompany. */
async function migrateOpen(args, values) {
  requireThat(Object.keys(args).every(name=>['token','companyId','path','accept'].includes(name)),'Migrate open takes token, companyId, path and accept');
  requireThat(args.accept === undefined || typeof args.accept === 'boolean','accept must be true or false');
  const {file,state,company,workspace} = migrationOf(values);
  const post = migrationPost(state,args.token);
  const {data} = openWorkspace(workspace);
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  const opened = await openCompany({state,companyId:key(args.companyId,'companyId'),folder:args.path,from:workspace,local:company,org:data.load(data.orgPath),accept:args.accept === true,
    withoutFolder:!makesCopies() && worksDirectly(),config,post,remember:next=>saveMigration(file,next),
    runIn:(folder,companyId)=>(name,input)=>execute(name,input,{...values,workspace:folder,'company-id':companyId})});
  if (!opened.workspace) return opened.status === 'choose' ? opened : {...opened,...await movedFolder(opened.company.id,workspace,args.token,state.key,values),...webOf(config,opened.company.id)};
  if (opened.status === 'opened' && keptInEarly(openWorkspace(opened.workspace).company)) {
    // It holds only what just came from Early, so the first refresh has nothing of its own to send.
    const copy = copyFile(config,opened.workspace,opened.company.id);
    saveMigration(copy,{version:1,...readMigration(copy),etags:{}});
  }
  return opened;
}

/** The access goes on for the copy, which holds only what just came from Early: its first refresh has nothing of its own to send. */
const openingHere = (config, state, values, token) => ({
  withoutFolder:!makesCopies(),
  prepared:(workspace,company)=>{
    if (companyIdAt(config,workspace) === undefined) return keptInEarly(company) && saveMigration(copyFile(config,workspace,company.id),{version:1,key:state.key,etags:{},sharedFolders:Array.isArray(company.outcomeStorage)});
    // The next command goes on with the access that opened it.
    const file = memoryFile(config,workspace,company.id);
    saveMigration(file,{version:1,...readMigration(file),key:state.key});
    keptAccess({config,workspace,companyId:company.id,mcpUrl:backendConnection(new URL('../', import.meta.url)).mcpUrl}).keep(token);
  },
  runIn:(folder,id)=>(name,input)=>execute(name,input,{...values,workspace:folder,'company-id':id})});

/**
 * Creates a company in Early, after its preview was approved: first the call that creates it, then the one that gives
 * access to it, then its owner, and only then this computer's private copy; see create-in-early.mjs.
 */
function createInEarly(args, values, config) {
  requireThat(Object.keys(args).every(name=>['action','name','ownerName','timeZone','makeDefault','language','reviewToken','account','oneMore','replacesCompanyId','companyId','token','outcomesFolder'].includes(name)),
    'Company add takes name, ownerName, timeZone, makeDefault, language, outcomesFolder, reviewToken, account, oneMore, replacesCompanyId, companyId and token here');
  const name = companyName(args.name), {company:{timeZone}} = newCompany(args);
  if (args.companyId === undefined) {
    requireThat(args.oneMore === undefined || typeof args.oneMore === 'boolean','oneMore must be true or false');
    return createCall({name,timeZone,oneMore:args.oneMore === true,replacesCompanyId:args.replacesCompanyId === undefined ? undefined : key(args.replacesCompanyId,'replacesCompanyId')});
  }
  const companyId = key(args.companyId,'companyId');
  requireThat(typeof args.account === 'string' && args.account.trim(),'Pass account, the signed-in email from whoami');
  const file = migrationFile(config,'open-from-early',companyId), state = readMigration(file);
  if (args.token === undefined) return refreshAccess({state,companyId,pluginVersion:pluginVersion(),remember:next=>saveMigration(file,next)});
  return finishInEarly({companyId,name,account:args.account,config,timeZone,makeDefault:args.makeDefault,pluginVersion:pluginVersion(),
    post:migrationPost(state,args.token,'Early\'s access has ended. Run the same command without a token, make its call and then run it with the new one'),
    ownerRecords:ownerId=>recordsOfNew(args,ownerId,values),
    forget:()=>fs.rmSync(file,{force:true}),...openingHere(config,state,values,args.token)})
    .then(async ({owner,workspace,company})=>({status:'saved',company,...(workspace ? {workspace} : webOf(config,company.id)),owner:{id:owner.person,name:owner.name},
      ...(args.outcomesFolder ? {outcomesFolder:await folderOfNew(args,{...values,workspace:workspace ?? placeOf(config,company.id),'company-id':company.id,confirm:true},state.key)} : {}),
      savedDefault:readConfig(config).defaultCompanyId === company.id,
      call:{tool:'link_person',arguments:{person:owner.person,expectedCompanyId:companyId}},...onboardingHandoff(company.id,'new-company','company-context')}));
}

/** The web address of a company that has no folder here. One with a folder gets it with its pages; see refreshDashboard. */
const webOf = (config, companyId) => companySettings(config,companyId) ? {webUrl:webAddress(openWorkspace(placeOf(config,companyId)).company)} : {};

/**
 * Tells Early that the folder a company was in, when it is in a shared drive, is where the team's outcomes go: {outcomesFolder}, or
 * {} when there is nothing to tell. The company is open whatever happens here, and the next run tries again.
 */
async function movedFolder(companyId, from, token, accessKey, values) {
  const folder = sharedFolder(from), connected = readConfig(configFile()).outcomeStorage?.[companyId] ?? {};
  if (!folder || Object.keys(connected).some(isMovedPlace)) return {};
  const {root,driveRoot} = folder;
  return {outcomesFolder:await folderOfNew({token,outcomesFolder:{root,driveRoot}},{...values,workspace:placeOf(configFile(),companyId),'company-id':companyId,confirm:true},accessKey)};
}

/** Connects the outcomes folder that was approved with a new company. The company is there whatever happens here. */
async function folderOfNew(args, values, accessKey) {
  try {
    if (args.outcomesFolder.onlyHere) {
      connectLocal(openWorkspace(values.workspace).company,{root:args.outcomesFolder.root,create:true});
      return {status:'connected'};
    }
    // A company that an earlier run opened has that run's access; this token goes with the newest.
    const copy = earlyCopy(values);
    copy.remember({...copy.state(),key:accessKey});
    if (companyIdAt(configFile(),values.workspace) === undefined) return await connectOfNew(args,values);
    const {post} = await loadInMemory('company-outcomes-folder',{},args.token,values);
    return await runLoading(loadedCompany,post,()=>connectOfNew(args,values));
  } catch (error) { return {status:'not-connected',reason:error.message}; }
  finally { letGo(); loadedCompany = undefined; }
}
async function connectOfNew(args, values) {
  // It may have stopped while it saved this folder; that save is finished first.
  await refreshFromEarly({token:args.token},values);
  if (args.outcomesFolder.create) makeFolder(args.outcomesFolder);
  const {root,driveRoot,address} = args.outcomesFolder, at = {root,...(driveRoot === undefined ? {} : {driveRoot})};
  const look = chosen => execute('company-outcomes-folder',chosen,values);
  // Only an address that the user saw in the preview is saved. Otherwise its owner is asked later.
  const first = look(at), chosen = address === undefined || first.after?.address !== address ? {...at,address:null} : at;
  const {status,after,reviewToken} = chosen === at ? first : look(chosen);
  requireThat(status === 'preview','Where this drive starts isn\'t known now');
  // An earlier run got this far.
  const {data,company} = openWorkspace(values.workspace), [now] = outcomesFolder(data,company,data.load(data.orgPath),'check',{}).folders;
  if (now?.state === 'connected' && now.path === after.path && now.root === fs.realpathSync(root)) return {status:'connected'};
  // The team has decided already where its outcomes go, also when it turned this folder off.
  if (company.movedFromFolder && company.outcomeStorage?.some(place=>place.default && !isMovedPlace(place.id))) return {status:'not-connected',reason:'The team has another folder for its outcomes already'};
  const listed = company.outcomeStorage?.find(place=>isMovedPlace(place.id));
  if (listed) { connectChosen(company,{id:listed.id,root:fs.realpathSync(root),driveRoot,place:after}); return {status:'connected'}; }
  const saved = await saveInEarly('company-outcomes-folder',{...chosen,reviewToken},values,args.token);
  return saved.status === 'saved' ? {status:'connected'} : {status:'not-connected',reason:'Early did not save it yet'};
}

/** The records of a new company's owner and first seat, read as every other company's are, from one that is only in memory. */
function recordsOfNew(args, ownerId, values) {
  const folder = path.join(os.tmpdir(),'teamearly-new');
  holdInMemory(folder);
  try {
    const {company,org} = newCompany(args,ownerId), data = store(folder);
    data.create(organizationPaths(company.schemaVersion).orgPath,json(org));
    data.create(companyPath,json(company));
    const {records,refused} = execute('migrate-records',{},{...values,workspace:folder,'company-id':company.id});
    requireThat(!refused.length,'Early can\'t save '+refused[0]?.name+': '+refused[0]?.reason);
    return records.map(({kind,data:fields})=>({kind,data:{...fields,baseRevision:0}}));
  } finally { letGo(); }
}

/** Opens a company that is kept in Early on a computer that does not have it; see openFromEarly in migrate-open.mjs. */
async function openHere(args, values) {
  requireThat(Object.keys(args).every(name=>['token','companyId','account','owner','path','language'].includes(name)),'Open from Early takes companyId, account, owner, path, language and token');
  const companyId = key(args.companyId,'companyId');
  requireThat(args.account === undefined || (typeof args.account === 'string' && args.account.trim()),'account must be the signed-in email');
  const owner = args.owner === undefined ? undefined : key(args.owner,'owner');
  requireThat(args.language === undefined || args.language === 'he','language must be he when given');
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  const here = alreadyOpen(config,companyId);
  if (here) return here;
  const file = migrationFile(config,'open-from-early',companyId), state = readMigration(file);
  if (args.token === undefined) return refreshAccess({state,companyId,pluginVersion:pluginVersion(),remember:next=>saveMigration(file,next)});
  const opened = await openFromEarly({companyId,folder:args.path,account:args.account,ownerId:owner,config,
    timeZone:normalizeWorkspaceTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? 'UTC',
    post:migrationPost(state,args.token,'Early\'s access has ended. Run the same command without a token, make its call and then run it with the new one'),
    forget:()=>fs.rmSync(file,{force:true}),
    ...openingHere(config,state,values,args.token)});
  return opened.status === 'opened' ? {...eligibleWelcome(true,args.language),...opened,...(opened.workspace ? {} : webOf(config,opened.company.id)),...onboardingHandoff(opened.company.id,'existing-company','company-orientation')} : opened;
}

/** Sends this company's records to Early with its one-hour access and checks them; see uploadCompany. */
async function migrateUpload(args, values) {
  requireThat(Object.keys(args).every(name=>['token','companyId','keep'].includes(name)),'Migrate upload takes token, companyId and keep');
  requireThat(args.keep === undefined || ['early','folder'].includes(args.keep),'keep must be early or folder');
  const {file,state} = migrationOf(values);
  const post = migrationPost(state,args.token), companyId = key(args.companyId,'companyId');
  return uploadCompany({state,companyId,keep:args.keep,pluginVersion:pluginVersion(),
    read:employees=>execute('migrate-records',{employees},values),remember:next=>saveMigration(file,next),post});
}

/** One brief named in upload-briefs: {ref: {scope, functionKey?}, baseRevision, sha256}. */
function briefUploadItem(item) {
  requireThat(item && typeof item === 'object' && !Array.isArray(item) &&
    Object.keys(item).every(name=>['scope','functionKey','baseRevision','sha256'].includes(name)),
  'Each brief takes scope, functionKey, baseRevision and sha256');
  requireThat(['company','department'].includes(item.scope),'scope must be company or department');
  requireThat(item.scope === 'department' ? typeof item.functionKey === 'string' : item.functionKey === undefined,
    'Name the functionKey of a department brief, and none for the company brief');
  requireThat(Number.isSafeInteger(item.baseRevision) && item.baseRevision >= 0,'baseRevision must be 0 or more');
  requireThat(typeof item.sha256 === 'string' && /^[a-f0-9]{64}$/.test(item.sha256),
    'Pass the sha256 the brief had when the user approved it');
  const ref = item.scope === 'company' ? {scope:'company'} : {scope:'department',functionKey:key(item.functionKey,'department key')};
  return {ref,baseRevision:item.baseRevision,sha256:item.sha256};
}

/**
 * Sends the named company and department briefs to Early with the single-use upload token. Each is
 * sent only while its text still has the sha256 the user approved, with that sha256, so Early refuses
 * a copy changed on the way and a brief edited since is never sent unseen. Each one Early saved is
 * recorded as matching that revision. What does not fit in one upload is returned as `remaining`,
 * for another token. The token and the briefs' text are never part of the result.
 */
async function uploadBriefs(args, values) {
  requireThat(Object.keys(args).every(name=>['token','briefs'].includes(name)),'Upload takes token and briefs');
  requireThat(typeof args.token === 'string' && /^[\x21-\x7e]{16,}$/.test(args.token),'Pass the upload token from begin_brief_upload');
  requireThat(Array.isArray(args.briefs) && args.briefs.length,'Name the briefs to upload');
  const items = args.briefs.map(briefUploadItem);
  const names = items.map(({ref})=>ref.functionKey ?? '');
  requireThat(new Set(names).size === names.length,'Name each brief once');
  const results = [];
  const entries = [];
  for (const item of items) {
    let current;
    try {
      // A brief kept in separate storage is never read for Early, so its text cannot leave that folder.
      if (item.ref.scope === 'department' && execute('department-storage-read',{functionKey:item.ref.functionKey},values).root) {
        results.push({...item.ref,status:'unsendable',message:'This department\'s brief is kept in separate storage, which is not kept in step with Early.'});
        continue;
      }
      current = execute('read-context',{...item.ref,full:true,categories:true},values);
    }
    catch (error) { results.push({...item.ref,status:'unsendable',message:error.message}); continue; }
    if (!current.exists) {
      results.push({...item.ref,status:'unsendable',message:'There is no brief here to send.'});
    } else if (current.sha256 !== item.sha256) {
      results.push({...item.ref,status:'changed',message:'The brief changed after it was approved, so it was not sent; read it and compare again.'});
    } else if (Buffer.byteLength(current.content,'utf8') > BRIEF_MAX_BYTES) {
      results.push({...item.ref,status:'unsendable',message:`The brief is over Early's ${BRIEF_MAX_BYTES.toLocaleString('en-US')}-byte limit, so it was not sent; shorten it first.`});
    } else {
      // The topic list goes with the text when Early would take it; otherwise the text goes alone and
      // Early shows the brief without a status, as for a brief saved before topic lists were sent.
      const categoriesProblem = current.categories ? briefCategoriesProblem(current.categories) : null;
      entries.push({...item,categoriesProblem,brief:{scope:item.ref.scope,...(item.ref.functionKey ? {department:item.ref.functionKey} : {}),
        content:current.content,...recordedAuthorship(current),baseRevision:item.baseRevision,sha256:item.sha256,
        ...(current.categories && !categoriesProblem ? {categories:current.categories} : {})}});
    }
  }
  const packed = packTaskBatch(entries.map(entry=>entry.brief));
  const {batch} = packed;
  const entryOf = brief => entries.find(entry=>entry.brief === brief);
  const sent = batch.map(entryOf);
  // A brief is at most 100,000 bytes, so none should be too big for an upload; if one is, say so once.
  for (const brief of packed.tooBig) results.push({...entryOf(brief).ref,status:'unsendable',message:'The brief was not sent: '+TOO_BIG+'.'});
  if (batch.length) {
    const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
    const body = await postWithToken(earlyUrl(mcpUrl,BRIEFS_UPLOAD_PATH),args.token,{briefs:batch},'save the briefs');
    requireThat(Array.isArray(body?.results) && body.results.length === batch.length,'Early returned an unexpected upload result');
    body.results.forEach((result,index) => {
      const {ref,sha256,categoriesProblem} = sent[index];
      let message = typeof result?.message === 'string' ? result.message : undefined;
      if (!message && categoriesProblem && ['saved','unchanged'].includes(result?.status)) {
        message = 'Sent without its topic list, so Early shows no status for it: '+categoriesProblem+'.';
      }
      if (['saved','unchanged'].includes(result?.status)) {
        if (result.sha256 === sha256 && Number.isSafeInteger(result.revision)) {
          // Records the match only while the brief is still that text; mark-context-synced checks it again.
          try { execute('mark-context-synced',{...ref,earlyRevision:result.revision,sha256,earlySha256:result.sha256},values); }
          catch (error) { message = 'Early saved it, but this workspace could not record that: '+error.message; }
        } else {
          message = 'Early did not name the approved text and a revision, so this workspace did not record it as matching; read Early\'s brief and compare again.';
        }
      }
      results.push({...ref,status:result?.status ?? 'invalid',
        ...(Number.isSafeInteger(result?.revision) ? {revision:result.revision} : {}),
        ...(typeof result?.briefStatus === 'string' ? {briefStatus:result.briefStatus} : {}),
        ...(message ? {message} : {})});
    });
  }
  return {results,remaining:packed.remaining.map(entryOf).map(({ref,baseRevision,sha256})=>({...ref,baseRevision,sha256}))};
}

/**
 * Whether Early's stored category index is the local one: entry by entry in order, on the nine
 * fields Early keeps, with one-line values trimmed and a missing group or revision as null.
 */
function sameBriefCategories(early, local) {
  if (!Array.isArray(early) || early.length !== local.length) return false;
  const fields = entry => {
    const line = value => typeof value === 'string' ? value.trim() : value;
    return JSON.stringify([entry?.key,line(entry?.title),line(entry?.summary ?? ''),line(entry?.status),line(entry?.group ?? null),
      entry?.required,entry?.revision ?? null,entry?.bytes,entry?.sha256 ?? null]);
  };
  return early.every((entry,index) => fields(entry) === fields(local[index]));
}

/**
 * Whether Early's knowledgeStorage is the local one: both null, or the same name and the same topics
 * in order on the five fields Early keeps (trimmed; a missing group as null). Early's own briefStatus
 * is worked out from them, so it is not compared.
 */
function sameKnowledgeStorage(early, local) {
  if (early == null || local == null) return early == null && local == null;
  const line = value => typeof value === 'string' ? value.trim() : value;
  // Names are compared as Early keeps them: normalized (NFKC, no invisible characters, trimmed).
  const list = categories => Array.isArray(categories) ? categories.map(entry =>
    [entry?.key,normalizedName(entry?.title),line(entry?.status),line(entry?.group ?? null),entry?.required]) : null;
  return normalizedName(early.label) === normalizedName(local.label) && JSON.stringify(list(early.categories)) === JSON.stringify(list(local.categories));
}

/** Early's list result as given: an array of records, or {key: array} as some tools return it. */
function earlyList(value, field) {
  if (value === undefined) return [];
  const list = Array.isArray(value) ? value : value?.[field];
  requireThat(Array.isArray(list),'Pass '+field+' as Early listed them');
  return list.filter(item => item && typeof item === 'object');
}

/** The document fields Early keeps, as its document list shows; with none listed (a new company), all of them. */
const earlyDocumentFieldForms = documents => documents.length ? {summaryField:earlyKeepsSummaries(documents),
  replacesDefaultField:earlyKeepsReplacedDefaults(documents),workflowFieldsField:earlyKeepsWorkflowFields(documents),
  sourceField:earlyKeepsWorkflowSource(documents)}
  : {summaryField:true,replacesDefaultField:true,workflowFieldsField:true,sourceField:true};

/**
 * What sign-in has to do for people, AI employees and their documents: this workspace compared with
 * Early's lists, so no list has to be compared in a conversation. Reads only. For each record the
 * first rule that fits: Early would refuse it; it matches Early (toMark when that is not recorded
 * yet); only fields Early did not keep before are added; it changed here, so it is sent. One only
 * Early changed, or only Early has, is left to team-from-early. With `accountEmail`, also says who
 * the signed-in account is in Early and which people here have no account there.
 */
function compareWithEarly(args, values) {
  const inputs = ['people','employees','documents'];
  requireThat(Object.keys(args).every(name=>[...inputs,'accountEmail'].includes(name)) && inputs.some(name=>args[name] !== undefined),
    'Compare with Early takes only a download token (or people, employees and documents, each exactly as Early listed it) and accountEmail');
  requireThat(args.accountEmail === undefined || (typeof args.accountEmail === 'string' && args.accountEmail.trim() && args.people !== undefined),
    'accountEmail is the signed-in email from whoami, and needs Early\'s people');
  const run = (command, input = {}) => execute(command,input,values);
  const early = Object.fromEntries(inputs.map(name=>[name,earlyList(args[name],name)]));
  const locals = {people:run('people-sync-state').people,
    employees:run('employee-sync-state',args.employees === undefined ? {} : {employees:args.employees}).employees};
  const names = new Map([...early.people,...locals.people].map(item=>[item.person,item.name])
    .concat([...early.employees,...locals.employees].map(item=>[item.employee,item.name])));
  /** Who made Early's version and when: its latest change as recorded, else the account that saved it. */
  const versionOf = item => ({by:(item.updatedBy && names.get(item.updatedBy)) || item.savedBy?.name || null,on:item.changedAt ?? item.savedAt ?? null});
  let toMark = 0;
  /** Sorts the local records by the first rule that fits; `movesFields` says when only new fields are added. */
  const sort = (records, earlies, idOf, movesFields) => {
    const byId = new Map(earlies.map(item=>[idOf(item),item]));
    const sorted = {unchanged:0,send:[],unsendable:[]};
    for (const local of records) {
      const item = byId.get(idOf(local));
      const linked = local.early;
      if (local.unsendable) { sorted.unsendable.push(local); continue; }
      if (item && item.sha256 === local.sha256) {
        if (linked?.revision !== item.revision || linked.sha256 !== item.sha256) toMark += 1;
        sorted.unchanged += 1;
        continue;
      }
      const about = {baseRevision:item?.revision ?? 0,...(item ? {} : {new:true})};
      if (item && local.legacySha256 && item.sha256 === local.legacySha256 && movesFields(linked,item)) {
        sorted.send.push({local,about:{...about,fieldsOnly:true}});
      } else if (item && (local.starter || linked?.sha256 === local.sha256)) {
        sorted.unchanged += 1;
      } else {
        sorted.send.push({local,about:{...about,...(item && item.revision !== linked?.revision ? {replaces:versionOf(item)} : {})}});
      }
    }
    return sorted;
  };
  const records = kind => {
    const idOf = item => kind === 'people' ? item.person : item.employee;
    const {unchanged,send,unsendable} = sort(locals[kind],early[kind],idOf,(linked,item)=>linked?.sha256 === item.sha256);
    return {unchanged,send:send.map(({local,about:{baseRevision,...about}})=>{
      const {sha256:_sha256,legacySha256:_legacy,early:_early,unsendable:_unsendable,...record} = local;
      return {name:local.name,...about,record:{...record,baseRevision}};
    }),unsendable:unsendable.map(local=>({name:local.name,message:local.unsendable}))};
  };
  const result = {};
  if (args.people !== undefined) result.people = records('people');
  if (args.employees !== undefined) result.employees = records('employees');
  if (args.documents !== undefined) {
    const documentFields = earlyDocumentFieldForms(early.documents);
    const {unchanged,send,unsendable} = sort(run('employee-document-sync-state',documentFields).documents,early.documents,
      item=>JSON.stringify([item.employee,item.kind,item.key ?? '']),(linked,item)=>!linked || linked.sha256 === item.sha256);
    const byEmployee = new Map();
    for (const {local:{employee,kind,key,title},about} of send) {
      if (!byEmployee.has(employee)) byEmployee.set(employee,{employee,name:names.get(employee) ?? null,documents:[]});
      byEmployee.get(employee).documents.push({kind,key,title:title ?? null,...about});
    }
    Object.assign(result,{documents:{unchanged,send:[...byEmployee.values()],unsendable:unsendable.map(({employee,kind,key,title,unsendable:message})=>
      ({employee,name:names.get(employee) ?? null,kind,key,title:title ?? null,message}))},documentFields});
  }
  if (args.accountEmail !== undefined) {
    const emailOf = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
    const linked = early.people.find(item=>emailOf(item.account?.email) === emailOf(args.accountEmail));
    const withAccount = new Set(early.people.filter(item=>item.account).map(item=>item.person));
    result.account = {person:linked ? {person:linked.person,name:linked.name} : null,
      peopleWithoutAccount:locals.people.filter(item=>!withAccount.has(item.person)).map(({person,name,title,department})=>({person,name,title,department}))};
  }
  return {toMark,...result};
}

/**
 * Which bookkeeping fields Early lacks for a record whose values it already has: each of createdAt,
 * createdBy, updatedBy and changedAt that Early shows as null while the workspace has one, and for a
 * department head a holderKey that differs. A field Early does not show at all (an older Early) is
 * never counted. Nothing for a record Early would refuse or whose sha256 differs from Early's.
 */
function missingBookkeeping(local, early, extra = []) {
  if (!local || !early || local.unsendable || typeof local.sha256 !== 'string' || local.sha256 !== early.sha256) return [];
  return [...AUTHORSHIP_FIELDS.filter(field => Object.hasOwn(early,field) && early[field] == null && local[field] != null),
    ...extra.filter(field => Object.hasOwn(early,field) && (early[field] ?? null) !== (local[field] ?? null))];
}

/**
 * Read-only, for sign-in: given Early's records as its list and get tools returned them, names each
 * record whose values Early already has (same sha256) but whose creation time, authors or, for a
 * department head, holder key Early is missing. Sending such a record once more with Early's
 * revision as its base fills them in without a new revision. Tasks and outputs are filled by Early
 * from their own records, so they are never named.
 */
function bookkeepingGaps(args, values) {
  const inputs = ['company','departments','heads','people','employees','documents','meetingSettings','companyBrief','departmentBriefs'];
  requireThat(args && Object.keys(args).every(name=>inputs.includes(name)),'Bookkeeping gaps takes '+inputs.join(', '));
  const run = (command, input = {}) => execute(command,input,values);
  const company = run('workspace').active?.company;
  requireThat(company,'Pass the confirmed --workspace path');
  const gaps = {company:null,departments:[],heads:[],people:[],employees:[],documents:[],meetingSettings:null,briefs:[],outcomeLocations:[],outcomeLocationsToRecord:[]};
  /** Each local record with Early's record by the same ID, and what Early is missing for it. */
  const compare = (locals, earlies, localId, earlyId, extra) => {
    const byKey = new Map(earlies.map(item => [earlyId(item), item]));
    return locals.flatMap(local => {
      const early = byKey.get(localId(local));
      const fields = missingBookkeeping(local, early, extra);
      return fields.length ? [{local, baseRevision:early.revision, fields}] : [];
    });
  };
  if (args.company !== undefined) {
    const createdAt = authorshipOf(company.recordMetadata).createdAt;
    if (args.company && Object.hasOwn(args.company,'createdAt') && args.company.createdAt == null && createdAt) gaps.company = {createdAt};
  }
  if (args.departments !== undefined) {
    const locals = run('department-sync-state').departments;
    const earlies = earlyList(args.departments,'departments');
    gaps.departments = compare(locals, earlies,
      local => local.functionKey, early => early.department).map(({local,baseRevision,fields}) => ({functionKey:local.functionKey,baseRevision,fields}));
    // Where a department's knowledge is kept, and its topic statuses when kept outside the workspace,
    // are not part of its values: Early takes them with the same values, without a new revision.
    // An older Early shows no knowledgeStorage field at all; then nothing is sent for them.
    for (const local of locals) {
      const early = earlies.find(item => item.department === local.functionKey);
      if (!early || local.unsendable || local.sha256 !== early.sha256 || !Object.hasOwn(local,'knowledgeStorage') ||
          !Object.hasOwn(early,'knowledgeStorage') || sameKnowledgeStorage(early.knowledgeStorage,local.knowledgeStorage)) continue;
      const gap = gaps.departments.find(item => item.functionKey === local.functionKey);
      if (gap) gap.fields.push('knowledgeStorage');
      else gaps.departments.push({functionKey:local.functionKey,baseRevision:early.revision,fields:['knowledgeStorage']});
    }
    // Outcome storage locations (names only) are not part of a department's values either. Early is
    // the source of truth for every location this workspace did not change itself: a department is
    // named in outcomeLocations only with this workspace's own changes Early does not have yet, with
    // the list to send in any save_department for it (with a change, or once as a fill-in when its
    // values are the same), and in outcomeLocationsToRecord when only this workspace's copy needs
    // Early's. Only an Early whose department list carries outcomeStorage (an array) keeps them; with
    // no list, or an older Early without the field, nothing is planned.
    const takesLocations = earlies.some(item => Array.isArray(item.outcomeStorage));
    for (const local of locals) {
      if (!takesLocations || local.unsendable || local.outcomeStorageUnsendable) continue;
      const early = earlies.find(item => item.department === local.functionKey);
      if (early && !Array.isArray(early.outcomeStorage)) continue;
      let plan;
      try { plan = run('department-outcome-locations-plan',{functionKey:local.functionKey,outcomeStorage:early ? early.outcomeStorage : null}); }
      catch { continue; }
      if (plan.record && early) gaps.outcomeLocationsToRecord.push(local.functionKey);
      if (!plan.send || outcomeStorageProblem(plan.send)) continue;
      const outcomeStorage = plan.send;
      gaps.outcomeLocations.push({functionKey:local.functionKey,...(early ? {} : {new:true}),outcomeStorage});
      if (!early || local.sha256 !== early.sha256) continue;
      const gap = gaps.departments.find(item => item.functionKey === local.functionKey);
      if (gap) gap.fields.push('outcomeStorage');
      else gaps.departments.push({functionKey:local.functionKey,baseRevision:early.revision,fields:['outcomeStorage']});
    }
  }
  if (args.heads !== undefined) {
    gaps.heads = compare(run('department-head-sync-state').heads, earlyList(args.heads,'heads'),
      local => local.functionKey, early => early.department, ['holderKey'])
      .map(({local,baseRevision,fields}) => ({functionKey:local.functionKey,baseRevision,fields}));
  }
  if (args.people !== undefined) {
    gaps.people = compare(run('people-sync-state').people, earlyList(args.people,'people'),
      local => local.person, early => early.person).map(({local,baseRevision,fields}) => ({person:local.person,baseRevision,fields}));
  }
  if (args.employees !== undefined) {
    const earlyEmployees = earlyList(args.employees,'employees');
    gaps.employees = compare(run('employee-sync-state',earlyEmployees.length ? {statusField:earlyKeepsEmployeeStatus(earlyEmployees)} : {}).employees, earlyEmployees,
      local => local.employee, early => early.employee).map(({local,baseRevision,fields}) => ({employee:local.employee,baseRevision,fields}));
  }
  if (args.documents !== undefined) {
    const documentKey = item => JSON.stringify([item.employee,item.kind,item.key ?? '']);
    gaps.documents = compare(run('employee-document-sync-state',{summaryField:earlyKeepsSummaries(args.documents),
      replacesDefaultField:earlyKeepsReplacedDefaults(args.documents),
      // Entries without workflowType: an Early without the fields (false); none listed: the record decides.
      ...(Array.isArray(args.documents) && args.documents.length ? {workflowFieldsField:earlyKeepsWorkflowFields(args.documents),
        sourceField:earlyKeepsWorkflowSource(args.documents)} : {})}).documents,
      earlyList(args.documents,'documents'),
      documentKey, documentKey).map(({local,baseRevision,fields}) =>
      ({employee:local.employee,kind:local.kind,key:local.key,baseRevision,fields}));
  }
  if (args.meetingSettings !== undefined) {
    const local = run('meeting-workflow');
    const fields = local.configured ? missingBookkeeping(local, args.meetingSettings) : [];
    if (fields.length) gaps.meetingSettings = {baseRevision:args.meetingSettings.revision,fields};
  }
  /** A brief as read-context reads it in full, or undefined when it cannot be sent from here. */
  const localBrief = ref => {
    try {
      if (ref.scope === 'department' && run('department-storage-read',{functionKey:ref.functionKey}).root) return undefined;
      const brief = run('read-context',{...ref,full:true,categories:true});
      return brief.exists ? brief : undefined;
    } catch { return undefined; }
  };
  const briefGap = (ref, early) => {
    const local = localBrief(ref);
    const fields = local ? missingBookkeeping(local, early) : [];
    // Early has this text without its topic list, or with an older one (a plugin release can change
    // statuses or groups without changing the text). An older Early shows no categories field at all.
    if (local && local.sha256 === early?.sha256 && Object.hasOwn(early,'categories') &&
        local.categories && !briefCategoriesProblem(local.categories) &&
        !sameBriefCategories(early.categories,local.categories)) fields.push('categories');
    if (fields.length) gaps.briefs.push({...ref,baseRevision:early.revision,sha256:local.sha256,fields});
  };
  if (args.companyBrief) briefGap({scope:'company'}, args.companyBrief);
  if (args.departmentBriefs !== undefined) {
    const local = new Set(run('department-sync-state').departments.map(item => item.functionKey));
    for (const early of earlyList(args.departmentBriefs,'briefs')) {
      if (typeof early.department === 'string' && local.has(early.department)) {
        briefGap({scope:'department',functionKey:early.department}, early);
      }
    }
  }
  // A brief's topic list is named on its own (topicLists), not as a creation time or author, and so
  // is a department's knowledge kept outside the workspace (its topic statuses).
  const count = (gaps.company ? 1 : 0) + (gaps.meetingSettings ? 1 : 0) +
    ['heads','people','employees','documents'].reduce((total,field) => total + gaps[field].length, 0) +
    gaps.departments.filter(item => item.fields.some(field => !['knowledgeStorage','outcomeStorage'].includes(field))).length +
    gaps.briefs.filter(brief => brief.fields.some(field => field !== 'categories')).length;
  const topicLists = gaps.briefs.filter(brief => brief.fields.includes('categories')).length +
    gaps.departments.filter(item => item.fields.includes('knowledgeStorage')).length;
  return {count,topicLists,...gaps};
}

/**
 * Downloads the named tasks, outputs and AI employee documents with the single-use download token and
 * brings them in, tasks first and documents last. Their records and text never pass through the
 * conversation: the result names each one's status only.
 * What one download could not carry is returned as `remaining`, for another token.
 */
async function download(args, values) {
  requireThat(Object.keys(args).every(name=>['token','tasks','outputs','documents','departments'].includes(name)),'Download takes token, tasks, outputs, documents and departments');
  requireThat(typeof args.token === 'string' && /^[\x21-\x7e]{16,}$/.test(args.token),'Pass the download token from begin_download');
  const {token:_token,departments:earlyDepartments,...items} = args;
  const {request,expected} = downloadRequest(items);
  execute('workspace',{},values); // the workspace and company pin are checked before the token is used
  // Where outputs kept in department storage are: each department's locations as list_departments
  // showed them ({id, label} only; Early keeps no folder). An older Early lists none.
  const locations = {};
  // Anything other than Early's list is ignored, as if absent: it never stops the download.
  let listed = [];
  try { listed = earlyList(earlyDepartments,'departments'); } catch { listed = []; }
  for (const item of listed) {
    if (typeof item.department === 'string' && Array.isArray(item.outcomeStorage)) {
      locations[item.department] = item.outcomeStorage.filter(entry=>entry && typeof entry === 'object').map(({id,label,default:isDefault})=>({id,label,default:isDefault}));
    }
  }
  const localDepartments = execute('department-sync-state',{},values).departments.map(item=>item.functionKey);
  const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
  const what = request.documents ? 'send the tasks, outputs and documents' : 'send the tasks and outputs';
  // Without departments, the download brings Early's department list itself (an older Early: none).
  const {body,lists} = await downloadWithLists((token,body)=>postWithToken(earlyUrl(mcpUrl,DOWNLOAD_PATH),token,body,what),
    args.token,request,earlyDepartments === undefined ? ['departments'] : []);
  if (earlyDepartments === undefined) {
    try { listed = earlyList(lists.get('departments'),'departments'); } catch { listed = []; }
    for (const item of listed) {
      if (typeof item.department === 'string' && Array.isArray(item.outcomeStorage)) {
        locations[item.department] = item.outcomeStorage.filter(entry=>entry && typeof entry === 'object').map(({id,label,default:isDefault})=>({id,label,default:isDefault}));
      }
    }
  }
  const early = checkedDownload(request,body);
  const remaining = {tasks:early.remaining.tasks.map(taskId=>({taskId,localSha256:expected.tasks[taskId]})),
    outputs:early.remaining.outputs.map(outputId=>({outputId,localSha256:expected.outputs[outputId]})),
    ...(request.documents ? {documents:early.remaining.documents.map(({employee,kind,key:docKey = ''})=>({employee,kind,key:docKey,
      localSha256:expected.documents[documentItemKey({employee,kind,key:docKey})]}))} : {})};
  // An AI employee with documents still to come is checked once the last of them is in.
  return {...execute('save-download',{tasks:early.tasks,outputs:early.outputs,documents:early.documents,expected,locations,
    departments:localDepartments},values),remaining};
}

/** One Talent pool role's workflow, read without a hire: the role's title and description and the workflow's text. */
function talentPoolWorkflow(args, values) {
  requireThat(Object.keys(args).every(name=>['roleId','workflowId'].includes(name)),'Talent pool workflow takes roleId and workflowId');
  const roleId = text(args.roleId,'Role ID');
  const workflowId = text(args.workflowId,'Workflow ID');
  const pool = values['talent-pool'] ? resolveTalentPool({folder:absolute(values['talent-pool'])}) : resolveTalentPool();
  requireThat(pool.dir && fs.existsSync(path.join(pool.dir,'roles','README.md')),
    'Talent pool not found; supply --talent-pool with the absolute path to a Talent pool folder that contains roles/');
  // Both IDs are matched against the Talent pool's own list before any path is built from them.
  const role = talentPoolRoleList(pool).find(item=>item.role === roleId);
  requireThat(role,'Talent pool role not found: '+roleId);
  const workflow = role.workflows.find(item=>item.workflow === workflowId);
  requireThat(workflow,'Talent pool workflow not found: '+roleId+' has no '+workflowId);
  const content = fs.readFileSync(path.join(pool.dir,'roles',...roleId.split('/'),'playbooks',workflowId+'.md'),'utf8');
  return {release:pool.release,source:pool.source,role:{role:roleId,version:role.version,title:role.title,description:role.description},
    workflow:{...workflow,content}};
}

/** The roles of the Talent pool in use (or a named release, or --talent-pool), as hiring compares them. Reads only. */
function talentPoolRoles(args, values) {
  requireThat(Object.keys(args).every(name=>name === 'release'),'Talent pool roles takes only release');
  const pool = values['talent-pool'] ? resolveTalentPool({folder:absolute(values['talent-pool'])}) : resolveTalentPool({release:args.release});
  requireThat(pool.dir && fs.existsSync(path.join(pool.dir,'roles','README.md')),
    'Talent pool not found; supply --talent-pool with the absolute path to a Talent pool folder that contains roles/');
  return {release:pool.release,source:pool.source,roles:talentPoolRoleList(pool)};
}

/** Confirms the Early sign-in by spending one download token on Early's newest Talent pool release. */
async function verifySignIn(args) {
  requireThat(Object.keys(args).every(name=>name==='token'),'verify-sign-in takes only token');
  const token = checkedToken(args.token,'begin_download');
  const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
  await postWithToken(earlyUrl(mcpUrl,DOWNLOAD_PATH),token,{tasks:[],outputs:[],pluginVersion:pluginVersion(),talentPoolReleases:{includeWithdrawn:false,limit:1}},
    'confirm your sign-in');
  forgetAllAccess(); // it may be someone else's sign-in now
  return recordSignIn(new URL('../', import.meta.url));
}

const forgetAllAccess = () => forgetAccess(process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json'));

function forgetSignInOf(args) {
  requireThat(Object.keys(args).length === 0,'forget-sign-in takes no fields');
  forgetAllAccess();
  return forgetSignIn();
}

/** A single-use Early token, checked; never shown. */
const checkedToken = (token, tool) => {
  requireThat(typeof token === 'string' && /^[\x21-\x7e]{16,}$/.test(token),'Pass the token from '+tool);
  return token;
};

/** Sends one Talent pool download with the single-use token; returns Early's answer. */
// Every Talent pool download says which plugin asks, so Early can leave out releases needing a newer one.
function talentPoolDownload(token, request) {
  const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
  return postWithToken(earlyUrl(mcpUrl,DOWNLOAD_PATH),token,{tasks:[],outputs:[],...request,pluginVersion:pluginVersion()},'send the Talent pool');
}

/**
 * What to bring in from Early's Talent pool: a release newer than the one in use, and the role
 * versions the AI employees Early lists need that no local Talent pool has (with --workspace, only
 * those not here yet; a company role never). Downloads Early's release list itself with the token,
 * and records Early's withdrawn releases in the cache only.
 */
async function talentPoolStatusOf(args, values) {
  let named = ['token','employees'];
  requireThat(Object.keys(args).every(name=>named.includes(name)),'Talent pool status takes '+named.slice(0,-1).join(', ')+' and '+named.at(-1));
  const token = checkedToken(args.token,'begin_download');
  let here = new Set();
  if (values.workspace) {
    const {data,company} = openWorkspace(values.workspace);
    requireThat(values['company-id'] === undefined || values['company-id'] === company.id,'Company ID mismatch; reselect the workspace before continuing');
    const org = data.load(organizationPaths(company.schemaVersion).orgPath);
    here = new Set([...org.hires ?? [],...org.retiredHires ?? []].map(hire=>hire.id));
  }
  // Without employees, the same download brings Early's AI employee list too (an older Early: none).
  const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
  const {body:downloaded,lists} = await downloadWithLists((token,body)=>postWithToken(earlyUrl(mcpUrl,DOWNLOAD_PATH),token,body,'send the Talent pool'),
    token,{tasks:[],outputs:[],pluginVersion:pluginVersion(),talentPoolReleases:{includeWithdrawn:true,limit:200}},args.employees === undefined ? ['employees'] : []);
  let employees = args.employees;
  if (employees === undefined) { try { employees = earlyList(lists.get('employees'),'employees'); } catch { employees = []; } }
  // Early's employee record names a Talent pool role with role source "catalog".
  const needs = earlyList(employees,'employees').filter(item=>!here.has(item.employee) && item.role &&
    typeof item.role.id === 'string' && typeof item.role.version === 'string' && (item.role.source ?? 'catalog') === 'catalog' &&
    !item.role.id.trim().startsWith('custom/')).map(item=>({role:item.role.id.trim(),version:item.role.version.trim()}));
  const releases = downloadedReleases(downloaded);
  const status = talentPoolStatus(releases,needs);
  return status;
}

/**
 * Brings one Talent pool release in from Early with single-use download tokens. The first download
 * brings its manifest, kept until the release is in; each next one brings the entries still missing,
 * each checked against the manifest's sha256 and assembled apart, then the release is moved into the
 * Talent pool cache whole. What a download could not carry is returned as `remaining`, for another
 * token; an entry that does not match refuses the release and keeps nothing of it. The token and
 * content are never part of the result. A release already kept here needs no download.
 */
async function talentPoolFetch(args) {
  requireThat(Object.keys(args).every(name=>['token','release'].includes(name)),'Talent pool fetch takes token and release');
  const token = checkedToken(args.token,'begin_download');
  requireThat(isRelease(args.release),'Name the Talent pool release to fetch');
  const env = process.env;
  const root = talentPoolCacheRoot(env);
  const release = args.release;
  if (readCachedRelease(root,release)) return {release,status:'unchanged',files:0,remaining:[]};
  let manifest = keptManifest(root,release);
  if (!manifest) {
    const {manifests:[found],deferred} = downloadedManifests(await talentPoolDownload(token,{talentPoolManifests:[release]}),[release]);
    // A manifest that did not fit this download is still to come, never missing.
    if (deferred.length) return {release,status:'partial',files:0,remaining:[{release}]};
    requireThat(found,'Early has no Talent pool release '+release);
    manifest = checkedManifest(found,release);
    keepManifest(root,manifest);
    return {release,status:'partial',files:0,remaining:pendingEntries(root,manifest).map(entry=>({release,path:entry.path}))};
  }
  fs.mkdirSync(incomingDir(root,release),{recursive:true});
  const asked = pendingEntries(root,manifest).slice(0,TALENT_POOL_DOWNLOAD_MAX).map(entry=>({release,path:entry.path}));
  let files = 0;
  if (asked.length) files = stageDownload(root,manifest,asked,await talentPoolDownload(token,{talentPool:asked}));
  const left = pendingEntries(root,manifest);
  if (left.length) return {release,status:'partial',files,remaining:left.map(entry=>({release,path:entry.path}))};
  finishRelease(root,manifest);
  return {release,status:'saved',files,remaining:[]};
}

/** Operations that preview without --confirm and run with it; the public build has none. */
const staffOperations = new Map();

// The CLI and integration tests use the same parsing, guards, dispatch and refresh path.
// Synchronous operations stay synchronous; network operations return a Promise.
export function runCli(argv = process.argv.slice(2), readInput = () => fs.readFileSync(0, 'utf8')) {
  const savesBefore = saveCount(), CODES = ['WORKSPACE_LOCKED','SIGN_IN_REQUIRED','COMPANY_MOVED','HAND_OVER_BLOCKED','HAND_OVER_GONE'];
  let place, handed;
  const fail = error => {
    // Of a company that has no folder here, only the name of the record is told.
    if (place) error.message = error.message.replaceAll(place + path.sep, '');
    // The preview only reads, so this is never a blocked save.
    if (blockedFolder(error) && argv.includes('migrate-preview')) error = new Error('This session has no permission to read '+error.path);
    const folder = blockedFolder(error);
    // The command did nothing yet and is run again once that is solved, so what was handed over still waits for it.
    if (handed && saveCount() === savesBefore && (folder || error.noNetwork || ['SIGN_IN_REQUIRED','WORKSPACE_LOCKED'].includes(error.code))) handed.putBack();
    // Codex says in each command's environment that it is Codex, but not whether that command is in its sandbox.
    if (error.noNetwork && process.env.CODEX_THREAD_ID) {
      process.stdout.write(json({error:{code:'NETWORK_BLOCKED',message:'This command can\'t reach Early. Nothing was sent or saved'}}));
      process.stderr.write('TeamEarly [NETWORK_BLOCKED]\n');
      return 1;
    }
    if (folder) {
      // saved:false means nothing was written, so the same command can safely run again with permission.
      process.stdout.write(json({error:{code:'WRITE_BLOCKED',folder,saved:saveCount() > savesBefore,message:error.message}}));
      process.stderr.write('TeamEarly [WRITE_BLOCKED]: ' + folder + '\n');
      return 1;
    }
    if (error instanceof PersonaConfigError || CODES.includes(error.code)) {
      process.stdout.write(json({error:{code:error.code,message:error.message}}));
    }
    process.stderr.write('TeamEarly' + (CODES.includes(error.code) ? ' [' + error.code + ']' : '') + ': ' + error.message + '\n');
    return 1;
  };
  try {
    const { positionals, values } = parseArgs({ args: argv, allowPositionals: true, options: {
      workspace: { type: 'string' }, 'talent-pool': { type: 'string' }, data: { type: 'string' }, from: { type: 'string' },
      'company-id': { type: 'string' },
      confirm: { type: 'boolean' }, help: { type: 'boolean' }, version: { type: 'boolean' }, backend: { type: 'boolean' }, update: { type: 'boolean' }
    } });
    const [requestedCommand] = positionals;
    if (values.version) {
      const pluginRoot = fileURLToPath(new URL('../', import.meta.url));
      const manifests = ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json']
        .map((file) => path.join(pluginRoot, file))
        .filter((file) => fs.existsSync(file))
        .map((file) => JSON.parse(fs.readFileSync(file, 'utf8')));
      const manifest = manifests[0];
      requireThat(manifest && [OLD_ID, NEW_ID].includes(manifest.name) && /^\d+\.\d+\.\d+$/.test(manifest.version) &&
        // The Claude manifest has no version on purpose: Claude Code then takes it from the marketplace
        // entry (customer releases) or the commit (staff QA installs). Any version present must agree.
        manifests.every(({ name, version }) => name === manifest.name && (version === undefined || version === manifest.version)),
      'TeamEarly bundle has missing or mismatched version metadata');
      // Staff QA installs also report their build; customer releases never mention a channel.
      let qa = {};
      try {
        const { channel, installed } = buildInfo(new URL('../', import.meta.url));
        if (channel === 'qa') qa = { channel, build: installed?.commit ? installed.commit.slice(0, 12) : 'source checkout' };
      } catch {
        // The version check must still work when the connection settings are missing or overridden badly.
      }
      // The Talent pool in use (bundled or from Early) holds the approved templates; null when there is none here yet.
      let talentPoolDir = null;
      try { talentPoolDir = resolveTalentPool().dir ?? null; } catch { talentPoolDir = null; }
      process.stdout.write(json({ name: manifest.name, version: manifest.version, ...qa, pluginRoot, talentPoolDir }));
    } else if (values.update) {
      // Host commands that update this install; needs no workspace and changes nothing itself.
      process.stdout.write(json(withCodexProgram(updatePlan(new URL('../', import.meta.url)))));
    } else if (values.backend) {
      // Early account connection settings for sign-in, status and sign-out; needs no workspace.
      // As for --version, only staff QA installs report a channel.
      const { channel, ...connection } = backendConnection(new URL('../', import.meta.url));
      process.stdout.write(json(withCodexProgram(channel === 'qa' ? { channel, ...connection } : connection)));
    } else if (values.help || !requestedCommand) {
      process.stdout.write(json({ usage: 'node teams.mjs <operation> [--workspace <absolute-path>] [--company-id <id>] [--data <JSON or -> | --from <ID from hand-over>] [--confirm]', handOver: 'node teams.mjs hand-over --data -', version: 'node teams.mjs --version', backend: 'node teams.mjs --backend', update: 'node teams.mjs --update', operations }));
    } else {
      requireThat(positionals.length === 1 && (['hand-over','coach'].includes(requestedCommand) || Object.hasOwn(operations, requestedCommand)), 'Unknown operation; use --help');
      requireThat(values.data === undefined || values.from === undefined, 'Pass --data or --from, not both');
      if (values.from !== undefined) handed = takeHandedOver(values.from);
      const given = handed?.data ?? (values.data === '-' ? readInput() : values.data ?? '{}');
      const payload = JSON.parse(given);
      requireThat(payload && typeof payload === 'object' && !Array.isArray(payload), 'Expected a JSON object');
      if (requestedCommand === 'hand-over') {
        requireThat(values.data === '-', 'Pass what to hand over with --data -');
        process.stdout.write(json({ from: handOver(given) }));
        return 0;
      }
      // Coaching needs no company and no sign-in. Here it is the command that the host already allowed.
      if (requestedCommand === 'coach') { process.stdout.write(json(coach(payload))); return 0; }
      if (requestedCommand === 'welcome-after-sign-in') { process.stdout.write(json(welcomeAfterSignIn(payload))); return 0; }
      // teamearly: company work waits until the utility has confirmed the Early sign-in itself.
      requireSignIn(requestedCommand, new URL('../', import.meta.url));
      // A company that is only in Early is named by its ID alone.
      if (values.workspace === undefined && values['company-id'] !== undefined && companySettings(configFile(), values['company-id'])) values.workspace = placeOf(configFile(), values['company-id']);
      if (companyIdAt(configFile(), values.workspace) !== undefined) place = values.workspace;
      refuseSync(requestedCommand, values);
      // With a download token in place of Early's lists, the utility downloads them itself first.
      if (wantsTeamLists(requestedCommand, payload)) {
        const {mcpUrl} = backendConnection(new URL('../', import.meta.url));
        return withTeamLists(requestedCommand, payload, (token,body)=>postWithToken(earlyUrl(mcpUrl,DOWNLOAD_PATH),token,body,'send the team lists'))
          .then(prepared => dispatch(requestedCommand, prepared, values)).catch(fail);
      }
      return dispatch(requestedCommand, payload, values);
    }
    return 0;
  } catch (error) {
    return fail(error);
  }

  /** Runs one operation with its parsed payload; a number, or a Promise of one for Early calls. */
  function dispatch(requestedCommand, given, values) {
      // The access to a company kept in Early travels beside an operation's own fields.
      const { earlyAccess, ...payload } = given;
      const { command, args } = resolveInvocation(requestedCommand, payload, values.confirm);
      const staff = staffOperations.get(command);
      requireThat(readOnly.has(command) || personaOperations.has(command) || departmentPreview(command,args) || staff?.preview(args) || ['create-company', 'save-automatic-summary'].includes(command) || values.confirm,
        syncRecord(command) ? SYNC_RECORD_CONFIRM : 'Preview the change and get human approval before passing --confirm');
      refuseSync(command, values);
      // Any other command's own token is for something else.
      const loading = (heldInMemory() || companyIdAt(configFile(), values.workspace) !== undefined) && loadInMemory(command, args, earlyAccess ?? (command === 'refresh-from-early' ? args.token : undefined), values);
      if (!loading) return carryOut();
      // One process can run several commands: the next one starts without this company.
      return loading.then(async ready => {
        if (!ready) return carryOut();
        if (!ready.access) {
          let result;
          try { result = await runLoading(loadedCompany, ready.post, () => run(ready.token)); }
          catch (error) {
            const access = ready.ended(error);
            if (!access) throw error;
            process.stdout.write(json(access));
            return 0;
          }
          try { loadedCompany.keepSettings(); }
          catch (error) {
            result.settingsWarning = 'This is done, but the settings of this computer for it could not be kept: ' + withoutPaths(error.message);
            process.stderr.write(result.settingsWarning + '\n');
          }
          if (loadedCompany.withoutFolder) taskFiles(result);
          try { await runLoading(loadedCompany, ready.post, () => addToResult(result)); }
          catch (error) {
            if (!savesInEarly(command, args, values)) throw error;
            result.dashboardWarning = 'Saved successfully, but what follows a save could not be finished: ' + withoutPaths(error.message);
            process.stderr.write(result.dashboardWarning + '\n');
          }
          await keepFolders(result, ready.token, callback => runLoading(loadedCompany, ready.post, callback));
          return tell(result);
        }
        process.stdout.write(json(ready.access));
        return 0;
      }).catch(fail).finally(letGo);

      /** The temporary folder of the task that was worked on, and what the user has to hear about older ones. It never makes a command fail. */
      function taskFiles(result) {
        const config = configFile(), companyId = values['company-id'], isObject = result && typeof result === 'object' && !Array.isArray(result);
        const taskId = command === 'start-task' ? result?.id : args.taskId, isOpen = command === 'start-task' ? result?.status !== 'completed' : command === 'resume-task' && result?.task?.status !== 'completed';
        try {
          if (typeof taskId === 'string' && isOpen) result.temporaryFolder = useTaskFolder(config, companyId, taskId);
          // Also when nothing was saved: the task has a summary already, so its files can go.
          else if (command === 'save-automatic-summary') noteTaskSummary(config, companyId, taskId);
          else if (typeof taskId === 'string' && !readOnly.has(command)) noteTaskFiles(config, companyId, taskId, { closed: result?.taskCompletedNow === true, summarized: { 'save-output': false, 'save-outcome-summary': true }[command],
            texts: [args.content, args.version?.content].filter(text => typeof text === 'string'), files: (result?.revision?.files ?? []).map(({ sha256 }) => sha256) });
          const { tasks, toSummarize } = tidyTaskFolders(config, companyId, isObject);
          if (command === 'save-automatic-summary') result.filesRemoved = !hasTaskFolder(config, companyId, taskId);
          const next = [
            ...(tasks.length ? ['Tell the user that these files of a task were never saved as a result and are removed after the date in removedAfter, and offer to save them. Name the files, and never the folder.'] : []),
            ...(toSummarize.length ? ['The tasks in toSummarize were not worked on for 30 days, and their working files are only on this computer. For each one, without asking: read its outputs with show-output (outputId and revisionId), sum up what they say and save that with save-automatic-summary, without opening the task. Only once that returns saved, tell the user in one sentence, and that the file was removed only when filesRemoved is true.'] : [])];
          if (next.length) {
            // First in the result, as an agent that reads only its start would miss it.
            const rest = { ...result };
            for (const name of Object.keys(result)) delete result[name];
            Object.assign(result, { temporaryFiles: { next: next.join(' '), ...(tasks.length ? { tasks } : {}), ...(toSummarize.length ? { toSummarize } : {}) } }, rest);
          }
        } catch (error) { process.stderr.write('The temporary files of a task could not be looked after: ' + withoutPaths(error.message) + '\n'); }
      }

      function carryOut() {
        const result = run(), finish = result => {
          addToResult(result);
          const kept = keepFolders(result, earlyAccess ?? (command === 'refresh-from-early' ? args.token : undefined));
          return kept ? kept.then(() => tell(result)) : tell(result);
        };
        return result instanceof Promise ? result.then(finish).catch(fail) : finish(result);
      }

      /** The command itself: its result, or a Promise of it. `access` is the one its company was loaded with. */
      function run(access = earlyAccess) {
      connectFolders(command, values);
      const direct = savesInEarly(command, args, values);
      requireThat(direct || earlyAccess === undefined || (values.workspace && keptInEarly(openWorkspace(values.workspace).company)), 'earlyAccess is only for a change to a company kept in Early');
      return direct ? saveInEarly(command, args, values, access)
        : command === 'upload-employee-documents' ? uploadEmployeeDocuments(args, values)
        : command === 'upload-tasks' ? uploadTasks(args, values)
        : command === 'upload-outputs' ? uploadOutputs(args, values)
        : command === 'upload-briefs' ? uploadBriefs(args, values)
        : command === 'migrate-start' ? migrateStart(args, values)
        : command === 'migrate-upload' ? migrateUpload(args, values)
        : command === 'migrate-open' ? migrateOpen(args, values)
        : command === 'refresh-from-early' ? refreshFromEarly(access === undefined ? args : { ...args, token: access }, values)
        : command === 'open-from-early' ? openHere(args, values)
        : command === 'remove-earlier-copy' ? removeEarlierCopy(args, values)
        : command === 'bookkeeping-gaps' ? bookkeepingGaps(args, values)
        : command === 'compare-with-early' ? compareWithEarly(args, values)
        : command === 'download' ? download(args, values)
        : command === 'talent-pool-roles' ? talentPoolRoles(args, values)
        : command === 'talent-pool-workflow' ? talentPoolWorkflow(args, values)
        : command === 'talent-pool-status' ? talentPoolStatusOf(args, values)
        : command === 'verify-sign-in' ? verifySignIn(args)
        : command === 'forget-sign-in' ? forgetSignInOf(args)
        : command === 'talent-pool-fetch' ? talentPoolFetch(args, values)
        : staff ? staff.run(args, values) : execute(command, args, values);
      }

      /** What follows a command: its files and what else to tell. The change is saved, whatever goes wrong here. */
      function addToResult(result) {
        // Codex's own instructions let a request count as the approval, so a preview says that it isn't approved.
        if (result?.reviewToken && !values.confirm && process.env.CODEX_THREAD_ID) {
          result.approval = command === 'preview-rename-company' ? EXACT_NAME_IS_THE_YES : 'The user has not approved this preview. Show it, ask, and end your turn. Save it only after their yes.';
        }
        const reviewed = personaOperations.has(command) || departmentMetadata.has(command) || command==='save-workspace-timezone';
        // Only a company that was just opened: the old folder is never written.
        if (result.status !== 'needs-access' && !(command === 'refresh-from-early' && result.continuesInEarly) && (result.workspace || (command !== 'migrate-open' && hasCompany(values))) && ((refreshAfter.has(command) && result.status !== 'preview' && (!['migrate-open','open-from-early'].includes(command) || result.status === 'opened')) || (command === 'refresh-from-early' && result.status === 'refreshed') || (reviewed && result.status === 'saved') || (command==='company' && args.action==='add' && result.status==='saved'))) {
          try {
            const { data, company } = openWorkspace(result.workspace ?? values.workspace);
            requireThat(company.id === (['create-company','company','migrate-open','open-from-early'].includes(command) ? result.company.id : values['company-id']),
              'Company ID changed before dashboard refresh');
            const own = result.outcomes;
            Object.assign(result,refreshDashboard(data, company, [], false, true));
            // A re-approval placed its outcome itself; keep that next to what the refresh placed.
            if (own && result.outcomes) for (const bucket of ['placed','pending','conflicts','notConnected','skipped']) result.outcomes[bucket] = [...(own[bucket] ?? []), ...(result.outcomes[bucket] ?? [])];
            if (reviewed && result.dashboard) result.dashboardStatus = 'refreshed';
            if (command === 'hire') Object.assign(result, dashboardLink(data, company));
          } catch (error) {
            if (error.notLoaded) throw error;
            if (reviewed) result.dashboardStatus = 'failed';
            result.dashboardWarning = 'Saved successfully, but the dashboard and team views may be out of date: ' + error.message;
            process.stderr.write(result.dashboardWarning + '\n');
          }
        }
        if (showsResults.has(command) && result.status !== 'needs-access') {
          // Whatever goes wrong here, the change is saved and its result is told.
          try {
            const { data, company } = openWorkspace(values.workspace);
            Object.assign(result, filesOnThisComputer(data, company, args.taskId));
          } catch (error) { if (error.notLoaded) throw error; result.filesOnThisComputer = { problem: 'The files of this result could not be listed: ' + withoutPaths(error.message) }; }
        }
      }

      /** After outcomes were placed: their finished tasks say where. A Promise when Early has to be told. It never makes a command fail. */
      function keepFolders(result, token, loading = callback => callback()) {
        if (!result?.outcomes || !hasCompany(values)) return undefined;
        try {
          const { data, company } = openWorkspace(values.workspace);
          if (!keptInEarly(company)) return tellFoldersHere(data, result.outcomes.placed ?? []);
          return company.id === values['company-id'] && foldersToTell(configFile(), company.id).length ? tellFolders(values, token, loading) : undefined;
        } catch { return undefined; }
      }

      function tell(result) {
        if (place) result = withoutPlaces(result, place);
        const update = command === 'workspace' ? codexNotice(new URL('../', import.meta.url)) : undefined;
        if (update) result = { ...result, update };
        // First, so that it is seen when only the start of a long result is read.
        process.stdout.write(json(result.dashboardLink ? { dashboardLink: result.dashboardLink, next: result.next, ...result } : result));
        return 0;
      }
  }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await runCli();
}
