// The folder that a finished task's outcome names in Early, so that a teammate with the outcomes folder can find its
// files: the department's folder, the group and the outcome's name, as "Marketing/website/PricingPage". It is where the
// files really are, never a guess and never a path of this computer. Early refuses a whole save for one that is not a
// valid shared path, so such a value is left out here.
import { looksFor, onlyLoaded } from './memory.mjs';
import { placedFolder } from './outcomes-folder.mjs';
import { localOutput } from './output-sync.mjs';
import { sharedPathProblem } from './shared-path.mjs';

/** A file's name as it is compared: a saved version's "v2-report.pdf" is "report.pdf" in the outcome's folder. */
const plainName = name => String(name).normalize('NFC').toLowerCase().replace(/^v\d+-/, '');
const namesOf = outcome => [...new Set((outcome.files ?? []).map(({ name }) => plainName(name)))].sort();

/** The outcome without a folder that Early would refuse, or the same outcome. */
export function withoutBadFolder(outcome) {
  if (outcome?.folder === undefined || !sharedPathProblem(outcome.folder)) return outcome;
  const { folder: _folder, ...rest } = outcome;
  return rest;
}

/** Where this outcome's files are, as placedFolder says it. Whatever goes wrong here never stops a save. */
function placedNow(data, outputId) {
  try {
    const entry = onlyLoaded(() => localOutput(data, outputId));
    return entry ? placedFolder(data, entry) : undefined;
  } catch { return undefined; }
}

/**
 * A task's outcome with the folder its files are in, when it has an approved summary and that folder has every file it
 * names. `saved` is the outcome as it was: when the files can't be found on this computer, such as on a teammate's, its
 * folder stays as long as it is the same result with the same files.
 */
export function withFolder(data, outcome, saved) {
  if (!outcome) return outcome;
  const { folder: _folder, ...rest } = outcome;
  if (!rest.approvedAt || !rest.outputId) return rest;
  const placed = placedNow(data, rest.outputId), names = namesOf(rest);
  const folder = placed === undefined ? (saved?.outputId === rest.outputId && JSON.stringify(namesOf(saved)) === JSON.stringify(names) ? saved.folder : undefined)
    : placed && names.every(name => placed.names.some(there => plainName(there) === name)) ? placed.folder : undefined;
  return withoutBadFolder(folder === undefined ? rest : { ...rest, folder });
}

/**
 * The finished tasks whose outcome is this result and names another folder than its files are in now, as
 * [{taskId, outcome}] with the outcome to save; undefined while this computer can't tell where they are.
 */
export function folderChanges(data, outputId) {
  const taskIds = looksFor([{ kind: 'output', id: outputId }, { kind: 'task', where: { output: outputId } }], () => data.dirs(['work']));
  if (placedNow(data, outputId) === undefined) return undefined;
  return taskIds.flatMap(taskId => {
    let task;
    // An unreadable task never stops the others.
    try { task = data.load(['work', taskId, 'task.json']); } catch (error) { if (error.notLoaded) throw error; return []; }
    if (task.status !== 'completed' || task.outcome?.outputId !== outputId) return [];
    const outcome = withFolder(data, task.outcome, task.outcome);
    return outcome.folder === task.outcome.folder ? [] : [{ taskId, outcome }];
  });
}
