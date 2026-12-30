import { disk as fs } from './memory.mjs';
import os from 'node:os';
import path from 'node:path';
import { companyIdAt } from './company-settings.mjs';
import { assistantPlaybooks } from './personal-assistant.mjs';
import { digest, json, store } from './store.mjs';

function requireSetup(condition, message) {
  if (!condition) throw new Error(message);
}

function settingsLocation(workspace, humanId, playbookId) {
  const config = process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(), '.config', 'early-teams', 'config.json');
  const directory = path.resolve(path.dirname(config), 'assistant-settings');
  const outsideWorkspace = candidate => {
    const relative = path.relative(workspace, candidate);
    return relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative);
  };
  requireSetup(outsideWorkspace(directory), 'Assistant settings must live outside the shared workspace');
  return { directory, outsideWorkspace, file: digest(json([companyIdAt(config, workspace) ?? workspace, humanId, playbookId])) + '.json' };
}

export function assistantSettings(workspace, humanId, playbookId, create = false) {
  const {directory, outsideWorkspace, file} = settingsLocation(workspace, humanId, playbookId);
  if (create) fs.mkdirSync(directory, {recursive:true, mode:0o700});
  if (!fs.existsSync(directory)) return null;
  const stat = fs.lstatSync(directory);
  requireSetup(stat.isDirectory() && (process.platform === 'win32' ||
    (stat.uid === process.getuid() && (stat.mode & 0o077) === 0)), 'Assistant settings require a private directory owned by this user');
  requireSetup(outsideWorkspace(fs.realpathSync(directory)), 'Assistant settings must live outside the shared workspace');
  const data = store(directory);
  const read = () => JSON.parse(data.read([file],true) ?? 'null');
  return {read, save: value => data.write([file],json(value))};
}

const requiredSettings = {
  'assistant-writing': ['voiceProfile'],
  'assistant-email': ['provider','account'],
  'assistant-scheduling': ['provider','calendar']
};
const optionalSettings = {'assistant-email':['signature','crmLogging']};

export function configureAssistant({workspace, hire, view, args, confirmed}) {
  const {action, playbookId, actorId, title, preferences, reviewToken} = args;
  const allowedFields = action === 'view' ? ['action','hireId','playbookId','actorId'] :
    ['action','hireId','playbookId','actorId','title','preferences','reviewToken'];
  requireSetup(Object.keys(args).every(key => allowedFields.includes(key)), 'Unexpected Assistant setup fields');
  requireSetup(hire?.humanId && actorId === hire.humanId, 'Use the linked human when reading or configuring the assistant');
  requireSetup(assistantPlaybooks.some(book => book.id === playbookId && book.requiresSetup) &&
    view.workflowIds.includes(playbookId), 'Choose an available shared Assistant workflow');
  const location = assistantSettings(workspace,actorId,playbookId);
  const before = location?.read() ?? null;
  if (action === 'view') return {playbookId, setup:before};
  requireSetup(action === 'configure', 'Choose view or configure');
  requireSetup(typeof title === 'string' && title.trim() && title.trim().length <= 120 &&
    !/[\r\n\u2028\u2029]/.test(title), 'Choose a one-line workflow name up to 120 characters');
  const required = requiredSettings[playbookId];
  const allowed = [...required,...(optionalSettings[playbookId] ?? [])];
  requireSetup(preferences && typeof preferences === 'object' && !Array.isArray(preferences) &&
    Object.entries(preferences).every(([key,value]) => allowed.includes(key) && typeof value === 'string' && value.length <= 12000) &&
    required.every(key => preferences[key]?.trim()), 'Provide the required Assistant preferences');
  const after = {title:title.trim(),preferences:Object.fromEntries(allowed
    .filter(key => Object.hasOwn(preferences,key)).map(key => [key,preferences[key].trim()]))};
  const token = digest(json([workspace,actorId,playbookId,before,after]));
  if (!reviewToken) return {status:'preview',playbookId,before,after,reviewToken:token};
  requireSetup(confirmed && reviewToken === token, 'Preview and approve the current Assistant setup before saving');
  assistantSettings(workspace,actorId,playbookId,true).save(after);
  return {status:'saved',playbookId,title:after.title};
}
