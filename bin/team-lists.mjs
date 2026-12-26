// Early's team lists (list_departments, list_people, ...), downloaded by the utility itself with a
// single-use begin_download token, so the lists never pass through the conversation or a file.

import { requireThat } from './store.mjs';

/** Most lists one download may ask for (POST /early-teams/download). */
export const LISTS_PER_DOWNLOAD = 20;
/** At most this many download tokens are accepted for one run of the utility. */
const TOKENS_PER_RUN = 20;

/** Each download list by its name, and the list_* tool Early reads it with. */
export const TEAM_LISTS = {
  departments: 'list_departments',
  departmentHeads: 'list_department_heads',
  departmentBriefs: 'list_department_briefs',
  people: 'list_people',
  employees: 'list_employees',
  employeeDocuments: 'list_employee_documents',
  employeeDocumentEventDigests: 'list_employee_document_event_digests',
  employeeDocumentEventKeys: 'list_employee_document_event_keys'
};

const TEAM = { departments: 'departments', departmentHeads: 'heads', people: 'people', employees: 'employees', employeeDocuments: 'documents' };

/** The lists that grow with the team: people, AI employees and their documents. */
const RECORDS = { people: 'people', employees: 'employees', employeeDocuments: 'documents' };

/**
 * Per command, which download list fills which input. A command takes `token` (or `tokens`, for a
 * team whose lists need more than one download) in place of the lists; an input passed as well is
 * used as given. talent-pool-status and download already take a token for other things and add
 * their list to that download themselves.
 */
export const LIST_INPUTS = {
  'bookkeeping-gaps': { ...TEAM, departmentBriefs: 'departmentBriefs' },
  'team-from-early': TEAM,
  'import-team': TEAM,
  'employee-sync-state': { employees: 'employees' },
  'mark-team-synced': RECORDS,
  'compare-with-early': RECORDS,
  'employee-document-event-sync-state': { employeeDocumentEventDigests: 'digests' }
};

const TOKEN = /^[\x21-\x7e]{16,}$/;

/** The download tokens a payload names (`token` or `tokens`), checked; never shown. */
function tokensOf(payload) {
  const tokens = payload.tokens !== undefined ? payload.tokens : [payload.token];
  requireThat(payload.token === undefined || payload.tokens === undefined, 'Pass token or tokens, not both');
  requireThat(Array.isArray(tokens) && tokens.length > 0 && tokens.length <= TOKENS_PER_RUN && tokens.every(token => typeof token === 'string' && TOKEN.test(token)),
    'Pass the download token from begin_download (or tokens: one per download)');
  return tokens;
}

/** Whether this payload asks the utility to download Early's lists for `command` itself. */
export function wantsTeamLists(command, payload) {
  return Object.hasOwn(LIST_INPUTS, command) && payload && typeof payload === 'object' &&
    (payload.token !== undefined || payload.tokens !== undefined);
}

/** Whether Early's `{list, employee?, result}` answers the entry asked for. */
const sameEntry = (item, asked) => typeof asked === 'string'
  ? item.list === asked && item.employee == null
  : item.list === asked.list && item.employee === asked.employee;

// Team lists are asked for by name, or {list, employee} for one AI employee's event keys.
const entryKey = entry => typeof entry === 'string' ? entry : JSON.stringify([entry?.list, entry?.employee ?? null]);

/**
 * Downloads the named lists (a name, or {list, employee} for one AI employee's) with the tokens in
 * order, at most LISTS_PER_DOWNLOAD per download, until Early has sent them all. Returns a Map from
 * each entry (as entryKey) to exactly what the list_* tool returns. `post(token, body)` sends one
 * download and returns Early's reply.
 */
export async function downloadTeamLists(entries, tokens, post) {
  const results = new Map();
  let pending = [...entries];
  let used = 0;
  while (pending.length) {
    if (used >= tokens.length) {
      const more = Math.ceil(pending.length / LISTS_PER_DOWNLOAD);
      throw new Error('Early sent only part of the team lists; run it again with ' + (tokens.length + more) +
        ' download tokens in tokens (call begin_download once for each)');
    }
    const asked = pending.slice(0, LISTS_PER_DOWNLOAD);
    const body = await post(tokens[used++], { tasks: [], outputs: [], lists: asked });
    const sent = body?.lists;
    // A reply that carries every list asked for may leave remaining.lists out.
    const left = body?.remaining?.lists ?? (Array.isArray(sent) && sent.length === asked.length ? [] : undefined);
    requireThat(Array.isArray(sent) && Array.isArray(left) && sent.length > 0 && sent.length + left.length === asked.length &&
      sent.every((item, index) => item && typeof item === 'object' && Object.hasOwn(item, 'result') && sameEntry(item, asked[index])),
    'Early returned an unexpected team list download; this Early may not send its team lists yet');
    for (const [index, item] of sent.entries()) results.set(entryKey(asked[index]), item.result);
    pending = [...asked.slice(sent.length), ...pending.slice(asked.length)];
  }
  return results;
}

/**
 * The payload with Early's lists filled in for `command`, downloaded with its token(s); the tokens
 * are removed. For employee-document-event-sync-state, `keysFor` (the employees its `fetch` named)
 * also downloads each one's list_employee_document_event_keys as `keys`.
 */
export async function withTeamLists(command, payload, post) {
  const { token: _token, tokens: _tokens, keysFor, ...input } = payload;
  const tokens = tokensOf(payload);
  const inputs = LIST_INPUTS[command];
  const wanted = Object.entries(inputs).filter(([, field]) => input[field] === undefined).map(([list]) => list);
  let employees = [];
  if (command === 'employee-document-event-sync-state' && keysFor !== undefined) {
    requireThat(input.keys === undefined, 'Pass keys or keysFor, not both');
    requireThat(Array.isArray(keysFor) && keysFor.every(item => typeof item === 'string' && item.trim()) && new Set(keysFor).size === keysFor.length,
      'keysFor names each AI employee in fetch once');
    employees = keysFor;
  } else {
    requireThat(keysFor === undefined, 'Only employee-document-event-sync-state takes keysFor');
  }
  const entries = [...wanted, ...employees.map(employee => ({ list: 'employeeDocumentEventKeys', employee }))];
  if (!entries.length) return input;
  const results = await downloadTeamLists(entries, tokens, post);
  for (const list of wanted) input[inputs[list]] = results.get(entryKey(list));
  if (employees.length) input.keys = Object.fromEntries(employees.map(employee =>
    [employee, results.get(entryKey({ list: 'employeeDocumentEventKeys', employee }))]));
  return input;
}

/**
 * Sends a download that also asks for `lists`; an Early that does not send lists yet refuses the
 * body (400) without using the token, so it is sent once more without them. Returns
 * {body, lists: Map} (an empty Map from an older Early).
 */
export async function downloadWithLists(post, token, request, lists) {
  if (!lists.length) return { body: await post(token, request), lists: new Map() };
  let body;
  try {
    body = await post(token, { ...request, lists });
  } catch (error) {
    // Only 400: Early rejects a body it does not know before it uses the token. Any other
    // status may have used the token, so it is not retried.
    if (error?.status !== 400) throw error;
    return { body: await post(token, request), lists: new Map() };
  }
  const found = new Map();
  if (Array.isArray(body?.lists)) {
    for (const item of body.lists) {
      if (item && typeof item === 'object' && typeof item.list === 'string' && Object.hasOwn(item, 'result')) found.set(item.list, item.result);
    }
  }
  return { body, lists: found };
}
