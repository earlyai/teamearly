// Which saved tasks a request may be about, before a new one is started or an outcome is saved: by outcome link,
// output, conversation or title words. It only reads, and it never decides alone: the same link, or the same
// subject, does not prove that it is the same task (host-skills/early-teams/work.md has the rule).
import { requireThat } from './store.mjs';

const MOST_MATCHES = 10;
const WEIGHT = { session: 8, output: 4, title: 2, link: 1 };
const SMALL_WORDS = new Set(['a', 'an', 'and', 'the', 'of', 'for', 'to', 'in', 'on', 'our', 'my', 'with', 'new', 'task', 'של', 'את', 'על', 'עם']);

/** An address as it is compared: the same page, whatever its fragment, tracking or sharing suffix. */
export function comparableLink(value) {
  let url;
  try { url = new URL(value); } catch { return null; }
  if (url.protocol !== 'https:') return null;
  const google = /^(?:docs|drive)\.google\.com$/.test(url.hostname) && /\/d\/([\w-]+)/.exec(url.pathname);
  if (google) return 'google:' + google[1];
  for (const name of [...url.searchParams.keys()]) if (/^(?:utm_\w+|usp|gclid|fbclid)$/.test(name)) url.searchParams.delete(name);
  url.searchParams.sort();
  return url.host + url.pathname.replace(/\/+$/, '') + url.search;
}

const wordsOf = text => String(text ?? '').normalize('NFC').toLowerCase().match(/[\p{L}\p{N}\p{M}]+/gu) ?? [];
const searched = text => { const words = [...new Set(wordsOf(text))], main = words.filter(word => !SMALL_WORDS.has(word)); return main.length ? main : words; };
/** A word without a plural s, and a Hebrew one without its article, so that "FAQs" finds "FAQ". */
const plain = word => /^ה[\u05d0-\u05ea]{3,}$/.test(word) ? word.slice(1) : /^[a-z]{3,}s$/.test(word) ? word.slice(0, -1) : word;
/** "report" finds "reporting" and the other way round; a short word has to be the same. */
const alike = (word, other) => plain(word) === plain(other) || (Math.min(word.length, other.length) >= 4 && (word.startsWith(other) || other.startsWith(word)));

/** The words of the request a title has, when they are enough to be about the same thing: all of two, most of more, or all that the title says. */
export function sharedWords(asked, title) {
  const has = wordsOf(title), found = asked.filter(word => has.some(other => alike(word, other)));
  const whole = found.length > 0 && searched(title).every(word => asked.some(other => alike(word, other)));
  return whole || (found.length && found.length >= (asked.length <= 2 ? asked.length : Math.ceil(asked.length * 0.6))) ? found : [];
}

/** The day a task was finished, as the question to the user names it: "Dec 12", with the year when it is another one. */
export function finishedOn(value, timeZone, today = new Date()) {
  const date = new Date(value ?? NaN);
  if (Number.isNaN(date.getTime())) return null;
  const inZone = options => { try { return new Intl.DateTimeFormat('en-US', { ...options, timeZone }); } catch { return new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }); } };
  const year = inZone({ year: 'numeric' });
  return inZone({ month: 'short', day: 'numeric', ...(year.format(date) === year.format(today) ? {} : { year: 'numeric' }) }).format(date);
}

export function findTaskArgs(args) {
  requireThat(Object.keys(args).every(name => ['url', 'outputId', 'session', 'title', 'personId'].includes(name)), 'Find task takes url, outputId, session, title and personId');
  requireThat(['url', 'outputId', 'session', 'title'].some(name => args[name] !== undefined), 'Say what to look for: url, outputId, session or title');
  for (const name of ['url', 'outputId', 'title', 'personId']) requireThat(args[name] === undefined || (typeof args[name] === 'string' && args[name].trim()), name + ' must be text');
  requireThat(args.url === undefined || comparableLink(args.url), 'url must be an https address');
  requireThat(args.session === undefined || (typeof args.session?.host === 'string' && typeof args.session?.id === 'string'), 'session is {host, id}');
  requireThat(args.title === undefined || searched(args.title).length, 'title must have a word to look for');
  return args;
}

/** Early's list of all tasks as findTasks takes them: {tasks, outputs}. Conversations are only on the computer that had them. */
export function fromIndex(index) {
  const outputs = new Map();
  for (const { id: taskId, outputs: made } of index) for (const { id, title, links } of made) {
    if (title === null) continue; // Early does not have it.
    const output = outputs.get(id) ?? outputs.set(id, { id, title, revisions: [] }).get(id);
    output.revisions.push(...links.map(link => ({ link, producedBy: { taskId } })));
  }
  return { tasks: index.map(({ outputs: made, ...task }) => ({ ...task, steps: [{ produced: made.map(({ id }) => ({ outputId: id })) }] })), outputs: [...outputs.values()] };
}

/**
 * `tasks` are the saved task records, `outputs` the output records, `people` the company's humans and `personId`
 * who this conversation works for (null when not known).
 */
export function findTasks({ args, tasks, outputs, people, personId, timeZone, today }) {
  const link = args.url === undefined ? null : comparableLink(args.url), asked = args.title === undefined ? [] : searched(args.title);
  const byId = new Map(outputs.map(output => [output.id, output])), names = new Map(people.map(person => [person.id, person.name]));
  const sameLink = entry => comparableLink(entry?.url) === link, matches = [];

  for (const task of tasks) {
    const matched = [], made = (task.steps ?? []).flatMap(step => step.produced ?? []);
    const results = [...new Set(made.map(ref => ref.outputId))].map(id => byId.get(id)).filter(Boolean);
    if (args.session && [task.originSession, ...(task.sessions ?? [])].some(item => item?.id === args.session.id && item.host?.toLowerCase() === args.session.host.toLowerCase())) matched.push({ by: 'session' });
    if (args.outputId && made.some(ref => ref.outputId === args.outputId)) matched.push({ by: 'output', title: byId.get(args.outputId)?.title ?? null });
    if (asked.length) {
      const [title, words] = [task.title, ...results.map(output => output.title)].map(text => [text, sharedWords(asked, text)]).sort((a, b) => b[1].length - a[1].length)[0];
      if (words.length) matched.push({ by: 'title', words, ...(title === task.title ? {} : { result: title }) });
    }
    if (link) {
      const revisions = results.flatMap(output => output.revisions ?? []).filter(revision => revision.producedBy?.taskId === task.id);
      const where = (task.outcomeUrls ?? []).some(sameLink) ? 'current' : revisions.some(revision => comparableLink(revision.link) === link) ? 'result'
        : (task.outcomeHistory ?? []).some(entry => (entry.urls ?? []).some(sameLink)) ? 'earlier' : null;
      if (where) matched.push({ by: 'link', where });
    }
    if (!matched.length) continue;
    const finished = task.status === 'completed', ownerId = task.ownerId ?? null;
    const at = Date.parse(task.completedAt ?? task.recordMetadata?.updatedAt ?? task.planApprovedAt ?? '') || 0;
    matches.push({ at, weight: matched.reduce((sum, { by, words }) => sum + WEIGHT[by] * (words ? words.length / asked.length : 1), 0), match: {
      taskId: task.id, title: task.title, status: task.status, ...(finished ? { completedAt: task.completedAt ?? null, finishedOn: finishedOn(task.completedAt, timeZone, today) } : {}),
      owner: ownerId && { id: ownerId, name: names.get(ownerId) ?? null }, canUpdate: personId === null ? null : ownerId === personId,
      matched, ...(task.outcome?.tldr ? { tldr: task.outcome.tldr } : {}), ...(task.outcome?.folder ? { folder: task.outcome.folder } : {}) } });
  }

  matches.sort((a, b) => b.weight - a.weight || (a.match.status === 'completed') - (b.match.status === 'completed') || b.at - a.at);
  // A title that lacks one of the words may be another month's, so only the whole request, a result or this conversation continues a task.
  const [first] = matches, sure = first?.match.matched.some(({ by, words }) => by === 'session' || by === 'output' || words?.length === asked.length);
  const suggestion = !first ? 'new' : matches.length === 1 && first.match.status !== 'completed' && sure ? 'continue' : 'ask';
  return { matches: matches.slice(0, MOST_MATCHES).map(({ match }) => match), more: Math.max(0, matches.length - MOST_MATCHES), suggestion };
}
