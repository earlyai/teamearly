// Builds the Approved outcomes directory at dashboard generation time: one row per
// outcome, repeating runs folded into one series, departments in a fixed order.

import { outcomeGroupLabel } from './outcome-groups.mjs';
import { isolatedHtml } from './text-direction.mjs';
const escape = value => String(value ?? '').replace(/[&<>"']/g,
  char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]);
const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const monthNames = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const isoDate = /\b(\d{4})-(\d{2})-(\d{2})(?:\s+to\s+\d{1,2})?\b/;
const RERUN = /\(\s*re-?run\s*\)|\bre-?run\b/i;

/** "25 Nov 2026" for an ISO timestamp, read in UTC like the stored approval date. */
export function displayDate(value) {
  const stamp = Date.parse(value);
  if (!Number.isFinite(stamp)) return undefined;
  const date = new Date(stamp);
  return {label:date.getUTCDate()+' '+months[date.getUTCMonth()]+' '+date.getUTCFullYear(), datetime:date.toISOString().slice(0,10)};
}

/** Version and approval date. v1 is shown too; a revision that is not vN shows the date only. */
export function versionLabel(revisionId, decidedAt) {
  return {version:/^v\d+$/.test(String(revisionId)) ? revisionId : '', date:displayDate(decidedAt)};
}

/** The title with dates and "(re-run)" removed, used to recognise runs of the same job. */
export function seriesTitle(title) {
  return String(title)
    .replace(new RegExp(isoDate.source,'g'),' ')
    .replace(new RegExp('\\b(?:\\d{1,2}\\s+)?(?:'+monthNames+')\\.?\\s+\\d{4}\\b','gi'),' ')
    .replace(new RegExp(RERUN.source,'gi'),' ')
    .replace(/-(?=\s)/g,'')
    .replace(/[\s·:,–—-]+$/,'').replace(/^[\s·:,–—-]+/,'')
    .replace(/\s+/g,' ').trim();
}

const runDate = item => item.title.match(isoDate)?.slice(1,4).join('-') || String(item.approval?.decidedAt ?? '').slice(0,10);

/** Daily, Weekly or Monthly from the gaps between runs; a recorded schedule label wins. */
export function cadence(runs, label) {
  if (label) return label;
  const days = [...new Set(runs.map(runDate).filter(Boolean))].sort().map(d => Date.parse(d)/864e5);
  const gaps = days.slice(1).map((d,i) => d-days[i]).sort((a,b) => a-b);
  const median = gaps[Math.floor(gaps.length/2)];
  return median === undefined ? 'Repeating' : median <= 1.5 ? 'Daily' : median >= 6 && median <= 8 ? 'Weekly' :
    median >= 27 && median <= 32 ? 'Monthly' : 'Repeating';
}

/** Marketing first, Engineering last, the rest by their most recent approval. */
export function departmentOrder(keys, latestApproval = () => '') {
  const rank = key => key === 'marketing' ? 0 : key === 'engineering' ? 2 : 1;
  return [...keys].sort((a,b) => rank(a)-rank(b) || String(latestApproval(b)).localeCompare(String(latestApproval(a))));
}

/**
 * Groups outcomes (newest approval first) by department into rows. Outcomes in the same
 * department and category with the same series key form a series of two or more runs;
 * the key is the recorded schedule when there is one, otherwise the title without dates.
 */
export function outcomeDirectory(outcomes, {schedule = () => undefined} = {}) {
  const departments = new Map();
  for (const item of outcomes) {
    const [, fn, legacyCategory] = item.dir;
    const category = item.group ?? legacyCategory;
    if (!departments.has(fn)) departments.set(fn, new Map());
    const scheduled = schedule(item);
    const key = category + '\u0000' + (scheduled ? 'schedule:' + scheduled.key : 'title:' + seriesTitle(item.title).toLowerCase());
    const rows = departments.get(fn);
    if (!rows.has(key)) rows.set(key, {category, runs:[], scheduleLabel:scheduled?.label});
    rows.get(key).runs.push(item);
  }
  const latest = new Map([...departments].map(([fn,rows]) => [fn, [...rows.values()].flatMap(r => r.runs)
    .map(item => String(item.approval?.decidedAt ?? '')).sort().at(-1)]));
  return departmentOrder(departments.keys(), fn => latest.get(fn)).map(fn => ({fn, rows:[...departments.get(fn).values()].flatMap(row => {
    if (row.runs.length < 2) return row.runs.map(item => ({kind:'single', category:row.category, item, runs:[item], approvedAt:item.approval?.decidedAt}));
    const byApproval = [...row.runs].sort((a,b) => String(b.approval?.decidedAt).localeCompare(String(a.approval?.decidedAt)));
    // Newest first by run date; a re-run follows its original.
    const runs = [...row.runs].sort((a,b) => runDate(b).localeCompare(runDate(a)) ||
      Number(RERUN.test(a.title)) - Number(RERUN.test(b.title)) || String(b.approval?.decidedAt).localeCompare(String(a.approval?.decidedAt)));
    return [{kind:'series', category:row.category, item:byApproval[0], runs, approvedAt:byApproval[0].approval?.decidedAt,
      title:seriesTitle(byApproval[0].title) || byApproval[0].title, cadence:cadence(runs,row.scheduleLabel)}];
  })}));
}

const plural = (n, one, many = one + 's') => n + ' ' + (n === 1 ? one : many);
/** "4 outcomes", or "2 outcomes · 1 series · 5 runs" when a series is listed. */
export function sectionCount(rows) {
  const series = rows.filter(r => r.kind === 'series');
  const singles = rows.length - series.length;
  if (!series.length) return plural(singles, 'outcome');
  return [singles ? plural(singles,'outcome') : '', plural(series.length,'series','series'),
    plural(series.reduce((n,r) => n + r.runs.length, 0),'run')].filter(Boolean).join(' · ');
}

/**
 * Renders the directory. `label` turns a key into display text, `link` returns the href
 * attribute string for an outcome, `taskTitle` gives the producing task's title.
 */
export function renderOutcomeDirectory(outcomes, {label, link, taskTitle = () => '', schedule, approver = () => undefined, timeZone = 'UTC'} = {}) {
  const directory = outcomeDirectory(outcomes, {schedule});
  const visible = item => item.visible !== false;
  const calendar = new Intl.DateTimeFormat('en-GB', {
    timeZone, year:'numeric', month:'numeric', day:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
  });
  const approvals = new Map();
  const approvalsPerDay = new Map();
  for (const {rows} of directory) {
    for (const row of rows) {
      const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(row.approvedAt ?? '');
      const stamp = Date.parse(row.approvedAt);
      if (!Number.isFinite(stamp)) continue;
      if (dateOnly) {
        approvals.set(row, {dayKey:row.approvedAt, label:displayDate(row.approvedAt).label});
        if (row.runs.some(visible)) approvalsPerDay.set(row.approvedAt, (approvalsPerDay.get(row.approvedAt) ?? 0)+1);
        continue;
      }
      const {day,month,year,hour,minute} = Object.fromEntries(calendar.formatToParts(stamp)
        .map(({type,value})=>[type,value]));
      const dayKey = year+'-'+month.padStart(2,'0')+'-'+day.padStart(2,'0');
      const time = /T\d{2}:\d{2}/i.test(row.approvedAt) ? hour+':'+minute : '';
      approvals.set(row, {dayKey, label:Number(day)+' '+months[Number(month)-1]+' '+year, time, stamp});
      if (row.runs.some(visible)) approvalsPerDay.set(dayKey, (approvalsPerDay.get(dayKey) ?? 0)+1);
    }
  }
  const cardApprovalTime = row => {
    const saved = approvals.get(row);
    if (!saved) return '';
    const showTime = saved.time && approvalsPerDay.get(saved.dayKey)>1;
    const datetime = showTime ? new Date(saved.stamp).toISOString() : saved.dayKey;
    return '<time datetime="'+datetime+'"'+(showTime ? ' title="'+escape(timeZone)+'"' : '')+'>'+
      escape(saved.label+(showTime ? ' · '+saved.time : ''))+'</time>';
  };
  const idOf = item => item.dir.at(-1);
  const short = title => {
    const text = title.replace(/^[^:–—]+\s+[–—]\s+approved\s+/i,'').replace(/\s*\((HTML|PDF|Markdown)\)$/i,'').trim() || title;
    return text.replace(/^./, c => c.toUpperCase());
  };
  const format = item => item.asset?.at(-1).toLowerCase().endsWith('.html') ? 'HTML' : item.pdf ? 'PDF' : '';
  const meta = (item, row) => {
    const {version, date} = versionLabel(item.revision.id, item.approval?.decidedAt);
    const approval = row ? cardApprovalTime(row) : date ?
      '<time datetime="' + date.datetime + '">' + escape(date.label) + '</time>' : '';
    return (version ? '<span class="ver">' + escape(version) + '</span>' + (approval ? ' · ' : '') : '') + approval;
  };
  const approvalAvatar = item => {
    const {name, badge} = approver(item.approval?.approverId) ?? {};
    if (!name || !badge) return '';
    return '<span class="outcome-approver" tabindex="0" aria-label="Approved by '+escape(name)+'">'+badge+
      '<span class="approver-tooltip" aria-hidden="true">'+escape(name)+'</span></span> ';
  };
  const tags = (row, item) =>
    (format(item) ? '<span class="tag">' + format(item) + '</span>' : '');
  const searchText = (fn, row) => [fn.replaceAll('-',' '), outcomeGroupLabel(row.category),
    ...row.runs.flatMap(r => [r.title, taskTitle(r)])].join(' ').toLowerCase();
  const controls = (ids, title) => '<button type="button" class="outcome-remove" data-list-output="' + escape(ids) +
    '" data-show="false" title="Remove from Outcomes" aria-label="Remove ' + escape(title) + ' from Outcomes">&minus;</button>' +
    '<button type="button" class="outcome-restore" data-list-output="' + escape(ids) + '" data-show="true" aria-label="Add ' +
    escape(title) + ' back to Outcomes">Add back</button>';
  const icon = (body) => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+body+'</svg>';
  const cardIcon = category => '<span class="outcome-glyph">'+icon(/onboard|guide|checklist/.test(category)
    ? '<path d="M12 6c-3-2-6-2-9-1v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1Zm0 0v14"/>'
    : /website|dashboard|design/.test(category) ? '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'
    : '<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>')+'</span>';
  const pin = title => '<button type="button" class="outcome-pin" aria-pressed="false" aria-label="Pin '+escape(title)+'" title="Pin '+escape(title)+'">'+
    icon('<path d="M16 3l5 5-3 1-3 5v3l-2 2-8-8 2-2h3l5-3zM9 15l-6 6"/>')+'</button>';
  let seriesIndex = 0;
  const rowMarkup = (fn, row) => {
    const common = ' data-approved="' + escape(row.approvedAt ?? '') + '" data-search="' + escape(searchText(fn,row)) + '"';
    if (row.kind === 'single') {
      const {item} = row;
      const title = short(item.title);
      return '<li class="outcome-row outcome-entry" data-title="' + escape(title.toLowerCase()) + '"' + common +
        ' data-entry="' + escape(idOf(item)) + '"' + (visible(item) ? '' : ' hidden') + '><div class="outcome-main"><a class="outcome-title" ' +
        link(item) + ' title="' + escape(item.title) + '">' + isolatedHtml(title, escape(title)) + '</a><div class="outcome-tags">' + tags(row,item) +
        '</div></div><div class="outcome-meta">' + approvalAvatar(item) + meta(item,row) + '</div>' + cardIcon(row.category) + pin(item.title) + controls(idOf(item), item.title) + '</li>';
    }
    const runsId = 'outcome-runs-' + (++seriesIndex);
    const ids = row.runs.map(idOf).join(' ');
    const latest = cardApprovalTime(row);
    const runs = row.runs.map(run => '<li class="outcome-entry" data-entry="' + escape(idOf(run)) + '"' + (visible(run) ? '' : ' hidden') +
      '><a ' + link(run) + '>' + isolatedHtml(run.title, escape(run.title)) + '</a><span>' + meta(run) + '</span></li>').join('');
    return '<li class="outcome-row outcome-series" data-series="' + escape(ids) + '" data-title="' + escape(row.title.toLowerCase()) + '"' + common +
      (row.runs.some(visible) ? '' : ' hidden') + '><div class="outcome-main"><a class="outcome-title" ' + link(row.item) + ' title="' +
      escape(row.item.title) + '">' + isolatedHtml(short(row.title), escape(short(row.title))) + '</a><div class="outcome-tags">' + tags(row,row.item) +
      '<span class="series-badge"><span aria-hidden="true">&#8635;</span> ' + escape(row.cadence) + ' · ' + plural(row.runs.length,'run') +
      '</span><button type="button" class="runs-toggle" aria-expanded="false" aria-controls="' + runsId + '">Earlier runs</button></div></div>' +
      '<div class="outcome-meta">' + approvalAvatar(row.item) + 'Latest' + (latest ? ' · ' + latest : '') + '</div>' +
      cardIcon(row.category) + pin(row.title) + controls(ids, row.title) + '<ul class="runs" id="' + runsId + '" aria-label="Runs of ' + escape(row.title) + '">' + runs + '</ul></li>';
  };
  const sections = directory.map(({fn, rows}) => {
    const shown = rows.filter(r => r.runs.some(visible));
    const categories = new Map();
    for (const row of rows) {
      if (!categories.has(row.category)) categories.set(row.category, []);
      categories.get(row.category).push(row);
    }
    const groups = [...categories].map(([group, items]) =>
      '<section class="outcome-category"><h4 dir="auto">' + escape(outcomeGroupLabel(group)) + '</h4>' +
      '<ul class="outcome-rows">' + items.map(row=>rowMarkup(fn,row)).join('') + '</ul></section>').join('');
    return '<details class="outcome-dept" open data-function="' + escape(fn) + '" data-label="' + label(fn) + '"' + (shown.length ? '' : ' hidden') +
      '><summary><h3>' + label(fn) + '</h3><span class="count">' + escape(sectionCount(shown)) + '</span><span class="caret" aria-hidden="true">&rsaquo;</span></summary>' +
      groups +
      '<button type="button" class="outcome-more" aria-expanded="false" hidden>Show all</button></details>';
  }).join('');
  const allRows = directory.flatMap(({fn,rows}) => rows.map(row => ({fn,row})));
  const total = allRows.filter(({row}) => row.runs.some(visible)).length;
  const filters = '<button type="button" class="chip" data-dept="" aria-pressed="true">All <span class="n">' + total + '</span></button>' +
    directory.map(({fn,rows}) => '<button type="button" class="chip" data-dept="' + escape(fn) + '" aria-pressed="false">' + label(fn) +
      ' <span class="n">' + rows.filter(r => r.runs.some(visible)).length + '</span></button>').join('');
  return {total, directory, html:
    '<div class="outcome-view" hidden><div class="outcome-modes" role="group" aria-label="Outcome views"><button type="button" data-outcome-mode="recent" aria-pressed="true">Recent</button><button type="button" data-outcome-mode="pinned" aria-pressed="false">Pinned</button></div>'+
    '<button type="button" class="outcome-search-toggle" aria-label="Advanced search" title="Advanced search" aria-expanded="false" aria-controls="outcome-advanced">'+
    icon('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>')+'</button></div>'+
    '<div class="outcome-toolbar" hidden id="outcome-advanced"><div class="outcome-search" role="search"><label class="sr" for="outcome-q">Search outcomes</label>' +
    '<svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>' +
    '<input id="outcome-q" type="search" placeholder="Search outcomes" autocomplete="off" aria-keyshortcuts="/"><kbd aria-hidden="true">/</kbd></div>' +
    '<label class="outcome-sort">Sort <select id="outcome-sort"><option value="newest">Newest approval</option><option value="title">Title A–Z</option></select></label>' +
    '<div class="outcome-filters" role="group" aria-label="Filter by department">' + filters + '</div></div>' +
    '<p class="outcome-status" aria-live="polite"></p>' +
    '<div class="outcome-directory">' + sections + '</div>' +
    '<p class="outcome-no-pins empty" hidden>No pinned outcomes yet.</p>' +
    '<div class="outcome-noresults" hidden><strong>No outcomes match</strong><p>Try another search or department.</p>' +
    '<button type="button" data-clear-search>Clear search</button> <button type="button" data-all-departments>Show all departments</button></div>'};
}
