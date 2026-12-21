import {createMarkdownRenderer} from './markdown-renderer.mjs';
import {sessionCard,taskLaunchLinks} from './task-sessions.mjs';
import { buildOutcomePdf, outcomeExports } from './outcome-exports.mjs';
import { formatDashboardDate } from './dashboard-dates.mjs';
import { selectDepartmentSections } from './knowledge-selection.mjs';
import { hasHebrew, majorityDirection, textDirection } from './text-direction.mjs';

// In-page Markdown reader for the generated dashboard.
//
// Browsers show local .md files as plain text and block a file:// page from
// fetching them, so the dashboard embeds the linked documents as inert JSON
// and renders them here. Rendering builds DOM nodes and assigns text with
// textContent only: document content can never become markup or script.
// Links keep their raw .md href, so the files still open without JavaScript.

/** Serialize documents for a <script type="application/json"> data block. */
// "<" (so no "</script>" or "<!--") and the two JS line separators become JSON escapes.
const unsafeInScript = new RegExp('[<' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');
export const embedDocuments = (docs) => JSON.stringify(docs)
  .replace(unsafeInScript, (char) => '\\' + 'u' + char.charCodeAt(0).toString(16).padStart(4, '0'));

export const readerMarkup = `<dialog id="reader" class="reader" aria-labelledby="reader-title">
<div class="reader-bar"><img id="reader-avatar" alt="" hidden><div class="reader-heading"><h2 id="reader-title"></h2><small id="reader-subtitle" hidden></small><small id="reader-location" dir="ltr" hidden></small></div>
<span id="reader-downloads"></span><span id="reader-exports" role="group" aria-label="Open revision formats" hidden></span>
<a id="reader-raw" href="#">Open raw .md</a><span id="reader-actions"></span><button type="button" id="reader-close" aria-label="Close">&times;</button>
<small id="reader-export-status" role="status"></small></div>
<div class="reader-context"><nav id="reader-revisions" aria-label="Revisions" hidden></nav><details id="reader-details"><summary>Details</summary><small id="reader-path"></small><div id="reader-attribution" hidden></div></details></div><div class="reader-scroll"><dl id="reader-meta" class="reader-meta"></dl><article id="reader-body" class="md"></article></div></dialog>`;

export const readerStyle = `
#reader-location:not([hidden]){display:block;color:var(--muted);overflow-wrap:anywhere}
.reader-context{display:flex;flex-wrap:wrap;align-items:center;border-bottom:1px solid var(--line)}
.reader-context #reader-revisions{flex:1;border-bottom:0}
#reader-details{margin:0 16px 0 auto;font-size:12px;color:var(--muted)}
#reader-details>summary{padding:8px 0;cursor:pointer;color:var(--accent);width:max-content;margin-left:auto}
#reader-details[open]{flex-basis:100%;margin:0 16px 10px}
#reader-details #reader-path{display:block;overflow-wrap:anywhere;font-size:12px;max-height:180px;overflow:auto}
#reader-path .reader-file-path{display:flex;align-items:baseline;gap:8px;margin:6px 0}
#reader-path .reader-file-path code{flex:1;min-width:0;overflow-wrap:anywhere;user-select:all}
#reader-path button{font:inherit;color:var(--accent);border:1px solid var(--line);border-radius:4px;background:var(--panel);cursor:pointer}
#reader-details #reader-attribution{padding:8px 0 0;border:0;flex-wrap:wrap;white-space:normal}
#reader-attribution{display:flex;align-items:center;gap:16px;padding:10px 18px;border-bottom:1px solid var(--line);font-size:12px;white-space:nowrap;overflow-x:auto;flex-shrink:0}#reader-attribution[hidden]{display:none}.reader-team-group{display:inline-flex;align-items:center;gap:6px;flex:none}.reader-team-label{color:var(--muted)}.task-reader-person{display:inline-flex;align-items:center;gap:5px}.task-reader-person img{width:20px;height:20px;border-radius:50%;object-fit:cover}#reader-attribution .task-launch a{width:26px;height:26px;font-size:13px;border-radius:7px} .reader-session-name{max-width:260px;overflow:hidden;text-overflow:ellipsis;display:inline-block;vertical-align:middle}

.profile-onboarding{padding:10px 14px;margin:8px 0;border:1px solid var(--accent);border-radius:12px;background:var(--rail)}
.profile-onboarding .onboarding-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px}
.profile-onboarding .onboarding-tag{font-size:.75rem;color:var(--accent);border:1px solid var(--accent);border-radius:6px;padding:1px 7px}
.reader .profile-onboarding h4{margin:0;font-size:1rem}
.profile-onboarding .onboarding-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:8px}
.profile-onboarding .onboarding-actions a,.profile-onboarding .onboarding-actions button{padding:6px 12px;border:1px solid var(--accent);border-radius:8px;background:transparent;color:var(--accent);cursor:pointer;font:inherit;font-size:.85rem;text-decoration:none}
.profile-onboarding .onboarding-actions a.open-claude,.profile-onboarding .onboarding-actions a.open-codex{border:0;color:white}
.profile-onboarding .onboarding-actions a.open-claude{background:var(--te-color-claude)}.profile-onboarding .onboarding-actions a.open-codex{background:var(--te-color-codex)}
.profile-onboarding [role=status]{margin:0;font-size:.8rem;color:var(--muted)}
.profile-onboarding .onboarding-more{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:6px;font-size:.85rem}
.profile-onboarding .onboarding-more>details{flex:1 1 100%}.profile-onboarding .onboarding-more summary{cursor:pointer;color:var(--muted)}
.profile-onboarding textarea{box-sizing:border-box;width:100%;margin-top:6px;padding:8px;font:inherit;font-size:.8rem;resize:vertical}
.workflow-run{display:flex;gap:4px;flex:none}
.persona summary:has(.workflow-run){flex-wrap:wrap;row-gap:6px}
@media(max-width:640px){.persona summary:has(.workflow-run) .workflow-run{order:3;flex-basis:100%;padding-left:28px}}
.workflow-run a{width:22px;height:22px;border-radius:6px;font-size:.7rem}
.start-button{display:inline-flex;align-items:center;gap:5px;padding:3px 11px;border:1px solid #93c13a;border-radius:6px;background:var(--te-color-lime);color:var(--te-color-text);font:inherit;font-size:.8rem;font-weight:600;cursor:pointer;box-shadow:0 1px 2px #0002}.start-button:hover{background:#bdf25f}.start-button:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.start-guide{border:0;border-radius:12px;padding:0;width:min(560px,calc(100% - 32px))}.start-guide::backdrop{background:#0007}.start-guide .profile-onboarding{margin:0;border:0}.start-guide-close{position:absolute;top:8px;right:10px;border:0;background:none;font-size:20px;line-height:1;cursor:pointer;color:var(--muted)}
a.open-claude,a.open-codex{display:inline-flex;align-items:center;justify-content:center;border:0;color:white;text-decoration:none;white-space:nowrap;font-weight:600}
.profile-onboarding .onboarding-actions a.open-claude,.profile-onboarding .onboarding-actions a.open-codex{width:28px;height:28px;padding:0;border-radius:7px}
.workflow-company{display:block;font-size:.75rem;font-weight:400;color:var(--muted);letter-spacing:.02em}
.workflow-summary-open{margin:0 0 .5rem;color:var(--muted)}
.profile-onboarding .onboarding-description{margin:6px 0 0;font-size:.85rem;color:var(--muted)}
.profile-onboarding .onboarding-label{margin:8px 0 0;font-size:.8rem;color:var(--muted)}
a.open-claude{background:var(--te-color-claude)}a.open-codex{background:var(--te-color-codex)}
a.open-claude:hover{background:var(--te-color-claude-hover)}a.open-codex:hover{background:var(--te-color-codex-hover)}

.profile-onboarding a:focus-visible,.profile-onboarding button:focus-visible{outline:2px solid var(--accent);outline-offset:3px}

.reader .md .brief-category-group{margin:24px 0 8px;padding-bottom:8px;border-bottom:2px solid var(--line);font-size:1rem}
.reader.persona .md .profile-fold{margin:12px 0 0;border-bottom:0}.reader.persona .md .profile-fold>summary{padding:10px 12px;border-top:2px solid var(--te-color-line);background:var(--rail);color:var(--te-color-text);font-weight:600;justify-content:space-between}.reader.persona .md .profile-fold>summary .profile-hire-date{margin-left:auto;font-weight:400;color:var(--muted)}.reader.persona .md .onboard-open{margin:0 0 14px}.reader.persona .md .onboard-title.hire-title{background:#fff;border-color:#a1a8b4}.persona .reader-bar.not-hired::before{background:#e2e5ea;color:#5b6370;outline:1px dashed #a1a8b4}.onboard-title{display:inline-block;margin:0 0 6px;padding:2px 8px;border-radius:5px;background:#C9F27A;border:1px solid #93c13a;font-size:12px;font-weight:600}.reader.persona .md .onboard-rows{display:grid;padding:3px;border:1px solid var(--line);border-radius:8px}.reader.persona .md .onboard-rows .hire-menu-row{padding:6px 8px}#reader-actions{order:1;margin-left:auto;position:relative}.persona #reader-actions .hire-menu{border-bottom:0}.persona #reader-actions .hire-menu>summary{padding:6px 10px;gap:4px;font-size:13px;line-height:1.2}.persona #reader-actions .hire-menu>summary::after{content:none}.persona #reader-actions .hire-menu>.hire-menu-items{padding:4px}.persona .profile-starter-workflows>div{padding:0}.persona #reader-close{order:2}.persona .profile-fold.profile-about{display:block}#reader-actions:empty{display:none}.persona .reader-bar.new-hire::before,.reader-bar.new-hire #reader-avatar:not([hidden]){outline:2px solid #7cc33f;outline-offset:2px}
.reader.persona .md .profile-group{margin:22px 0 6px;padding:10px 12px;border-top:2px solid var(--te-color-line);background:var(--rail);color:var(--te-color-text)}
.reader{width:min(860px,100vw);max-width:100vw;height:100vh;max-height:100vh;margin:0 0 0 auto;padding:0;border:0;border-left:1px solid var(--line);background:var(--te-color-panel);color:var(--te-color-text)}
.reader::backdrop{background:rgb(5 8 9/.62)}.reader[open]{display:flex;flex-direction:column}
.reader-bar{display:flex;align-items:center;gap:14px;padding:14px 18px;border-bottom:1px solid var(--line);background:var(--rail)}
.reader-heading{flex:1;min-width:0}.reader-heading h2{font-size:1.05rem;text-align:left}.reader-heading small{display:block;color:var(--te-color-text-2);font-size:.9rem;font-weight:600;text-align:left;overflow-wrap:anywhere}.reader-heading small[hidden]{display:none}
#reader-raw{font-size:.85rem;white-space:nowrap}
#reader-downloads{display:flex;gap:12px;font-size:.85rem}#reader-downloads:empty{display:none}
.reader #reader-downloads[hidden],#reader-exports[hidden],#reader-export-status:empty{display:none}
#reader-exports{display:flex;align-items:center;flex-wrap:wrap;gap:6px}
#reader-exports :is(button,a){font:inherit;font-size:.85rem;padding:6px 8px;color:var(--accent);background:var(--panel);border:1px solid var(--line);border-radius:6px;white-space:nowrap;cursor:pointer;text-decoration:none}
#reader-exports :is(button,a):focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.reader:has(#reader-exports:not([hidden])) .reader-bar{flex-wrap:wrap}
/* A status line takes its own row, even with no format actions, so the title keeps its width. */
.reader-bar:has(#reader-export-status:not(:empty)){flex-wrap:wrap}
#reader-export-status{flex-basis:100%;color:var(--muted);order:3}
@media(max-width:640px){.reader:has(#reader-exports:not([hidden])) .reader-heading{flex-basis:calc(100% - 56px)}#reader-exports{order:2;flex-basis:100%}.reader:has(#reader-exports:not([hidden])) #reader-close{order:1}}
.reader:has(.asset-frame) .reader-bar{flex-wrap:wrap}.reader:not(.outcome-reader):has(.asset-frame) #reader-path{display:none}
@media(max-width:640px){.reader:has(.asset-frame) .reader-heading{flex-basis:calc(100% - 56px)}.reader:has(.asset-frame) #reader-close{order:1}.reader:has(.asset-frame) #reader-downloads,.reader:has(.asset-frame) #reader-raw{order:2}}
.draft-report{display:grid;gap:3px;background:var(--panel);padding:12px 16px;border:1px solid var(--line);border-radius:8px;color:inherit;text-decoration:none;overflow-wrap:break-word}.draft-report small{color:var(--muted)}
#reader-close{display:grid;place-items:center;width:36px;height:36px;border:1px solid var(--line);border-radius:6px;background:var(--panel);color:var(--te-color-text);font-size:1.3rem;line-height:1;cursor:pointer}
#reader-close:hover{border-color:var(--accent)}#reader-close:focus-visible{outline:2px solid var(--te-color-purple);outline-offset:2px}
.reader-scroll{flex:1;overflow:auto;padding:24px 32px 48px}
.brief-topic{border-bottom:1px solid var(--line);padding:4px 0}.brief-topic summary{font-weight:600;cursor:pointer;padding:9px 0}.brief-topic>div{padding:6px 0 12px}.brief-topic-label{display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:0 10px}.brief-topic-status,.brief-topic-summary{color:var(--muted);font-weight:400;overflow-wrap:anywhere}.brief-topic-summary{flex-basis:100%}.brief-topic-empty{margin:0;padding:9px 0}.brief-pager{display:inline-block;margin-bottom:14px;font-weight:600}
#reader-avatar:not([hidden]){width:38px;height:38px;object-fit:cover;border-radius:50%}.persona .reader-bar:has(#reader-avatar:not([hidden]))::before{display:none}.reader.persona{width:min(820px,100vw)}.persona #reader-raw{display:none}.persona .reader-bar::before{content:attr(data-initial);border-radius:50%;background:var(--te-color-lime);color:var(--te-color-text);padding:10px 14px;font-weight:700}.persona .reader-scroll{padding:16px clamp(16px,3vw,32px)}.persona .md{max-width:none}.persona details{border-bottom:1px solid var(--line)}.persona summary{display:flex;align-items:center;gap:10px;padding:10px 3px;cursor:pointer;font-weight:600}.persona summary::after{content:'›';margin-left:auto}.persona details[open]>summary::after{transform:rotate(90deg)}.persona .profile-symbol{width:22px;text-align:center;color:var(--accent)}.profile-schedule{display:inline-flex;align-items:center;gap:2px;margin-inline-start:8px;padding:1px 7px;border-radius:999px;background:#f0ecff;color:var(--te-color-purple-ink);font-size:.78rem;font-weight:500;white-space:nowrap}.persona .profile-section{margin:12px 0 4px}.persona .profile-subgroup{margin:14px 0 2px;font-size:.85rem;font-weight:600;color:var(--muted,#5b6170)}.persona details>div{padding:8px}.persona details:not([open])>div{display:none}
.persona .profile-about{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:2px 12px}
.persona .profile-about h3{margin:0}
.profile-hire-date{color:var(--muted);font-size:.85rem}
.workflow-index-heading{display:flex;flex-wrap:nowrap;align-items:baseline;justify-content:flex-start;gap:8px}
.persona .workflow-index-heading{margin:12px 0 4px}
.persona .workflow-index-heading h3{margin:0}
[data-toggle-workflow-summaries]{padding:3px 0;border:0;background:transparent;color:var(--muted);font:inherit;font-size:.8rem;line-height:1.2;white-space:nowrap;cursor:pointer}
[data-toggle-workflow-summaries]:hover,[data-toggle-workflow-summaries]:focus-visible{color:var(--accent);text-decoration:underline}
[data-toggle-workflow-summaries]:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
[data-toggle-workflow-summaries][data-icon]{font-size:1rem;text-decoration:none}
.persona .profile-starter-workflows>summary.workflow-index-heading{margin:12px 0 4px;padding:0;cursor:pointer}
.persona .profile-starter-workflows>summary.workflow-index-heading h3{margin:0;display:inline}
[data-workflow-summary]{margin:.25rem 0 .55rem;color:var(--muted);text-align:start}
.workflow-index ul{margin:0;padding-inline-start:1.3rem}
.workflow-index li{padding:.25rem 0}
.workflow-index small{color:var(--muted)}
.profile-playbook-label{display:flex;flex:1;min-width:0;gap:2px 12px;flex-wrap:wrap;align-items:baseline;justify-content:space-between}
.persona .profile-playbook>div{margin-inline-start:clamp(12px,3vw,29px);padding:0 0 8px 12px;border-inline-start:2px solid var(--line)}
.persona .profile-playbook-part>summary{padding:8px 6px;border-radius:4px}
.persona .profile-playbook-part>summary:hover{background:var(--rail)}
.persona .profile-playbook-part>summary:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
.persona .profile-playbook>.profile-playbook-content>.profile-playbook-part:last-child{border-bottom:0}
.persona .profile-playbook-setup{margin:0;padding:8px 6px;color:var(--muted);font-size:.85rem}
.profile-playbook-credit{color:var(--muted);font-size:.78rem}
.profile-playbook-name{min-width:0;overflow-wrap:anywhere}.profile-playbook-revision{color:var(--muted);font-size:.78rem;font-weight:400;white-space:nowrap}
.reader:has(.asset-frame){width:min(1120px,100vw)}.reader-scroll:has(.asset-frame){padding:0;display:flex;flex-direction:column}.reader-scroll:has(.asset-frame)>.reader-meta{flex:none;margin:12px 16px}.md:has(.asset-frame){display:flex;flex:1;max-width:none}.asset-frame{width:100%;border:none;background:white}
#reader-revisions:not([hidden]){display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:8px 16px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}.reader-pill{font-size:.82rem;font-weight:600;border-radius:12px;padding:3px 10px;white-space:nowrap}.reader-pill.ok{background:#e6f6ea;color:#1f7a3d}.reader-pill.draft{background:#fff3d6;color:var(--te-color-warning-ink)}.reader-when{color:var(--muted);font-size:.85rem}.reader-versions{position:relative;font-size:.85rem}.reader-versions summary{cursor:pointer;color:var(--accent)}.reader-versions ul{position:absolute;z-index:3;list-style:none;margin:4px 0 0;padding:4px;background:var(--te-color-panel);border:1px solid var(--line);border-radius:6px;min-width:220px}.reader-versions li a{display:block;padding:5px 8px;white-space:nowrap}.reader-versions a[aria-current]{font-weight:600}.reader-notice{flex-basis:100%;margin:0;font-size:.85rem;color:var(--muted)}
.reader-meta{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px}.reader-meta:empty{display:none}
.reader-meta div{display:flex;gap:6px;padding:4px 9px;border:1px solid var(--line);border-radius:999px;background:var(--panel);font-size:.8rem}
.reader-meta dt{color:var(--muted)}.reader-meta dd{margin:0;overflow-wrap:anywhere}
.md{max-width:72ch;line-height:1.6}.md>:first-child{margin-top:0}
.md h1,.md h2,.md h3,.md h4,.md h5,.md h6{margin:1.6em 0 .5em;line-height:1.3}.md h1{font-size:1.7rem}.md h2{font-size:1.3rem;padding-bottom:6px;border-bottom:1px solid var(--line)}.md h3{font-size:1.08rem}.md h4,.md h5,.md h6{font-size:1rem;color:var(--te-color-text-2)}
.md p,.md ul,.md ol,.md pre,.md blockquote,.md table{margin:0 0 1em}.md ul,.md ol{padding-inline-start:1.5em}.md ul[dir],.md ol[dir]{padding-inline:1.5em}.md ul{list-style:disc}.md ol{list-style:decimal}.md li{margin:.25em 0}.md li>ul,.md li>ol{margin:.25em 0 0}
.md img{max-width:100%;height:auto}
.md code{padding:1px 5px;border-radius:4px;background:#f0ecff;font:.88em/1.4 ui-monospace,SFMono-Regular,Consolas,monospace}
.md pre{padding:12px 14px;border:1px solid var(--line);border-radius:6px;background:var(--te-color-canvas);overflow:auto}.md pre code{padding:0;background:none}
.md blockquote{margin-inline-start:0;padding-block:2px;padding-inline:14px 0;border-inline-start:3px solid var(--te-color-purple);color:var(--te-color-text-muted)}
.md hr{border:0;border-top:1px solid var(--line);margin:1.6em 0}.md strong{color:var(--te-color-text)}
.md .table{overflow-x:auto;margin:0 0 1em}.md table{border-collapse:collapse;font-size:.9rem}.md th,.md td{padding:6px 10px;border:1px solid var(--line);text-align:start;vertical-align:top}.md th{background:var(--panel)}
@media(max-width:640px){.reader{width:100vw;border-left:0}.reader-bar{padding:10px 12px;gap:10px}.reader-scroll{padding:18px 16px 40px}}
`;

/* eslint-disable no-undef -- runs in the browser */
export function playbookDisplayName(title, content, fallback) {
  const name=title || content.match(/^#\s+(.+)$/m)?.[1] || fallback;
  return name==='Default work mode' && /^1\. Run customer discovery\b/im.test(content) ? 'Customer discovery' : name;
}

export function orderedPersonaWorkflows(profile, titleFor) {
  const groups = ['company','starter','leadership','assistant'];
  const rank = path => groups.indexOf(profile.playbookCategories?.[path] ?? profile.workflowTypes?.[path]);
  const byTitle = new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
  return [...profile.playbooks].sort((a,b)=>rank(a)-rank(b) ||
    (profile.playbookCategories ? 0 : byTitle.compare(titleFor(a),titleFor(b))) || a.localeCompare(b));
}

function reader(setupExports, makePdf, formatDate, displayPlaybookName, selectSections, textDirection, majorityDirection, hasHebrew, sessionCard, taskLaunchLinks, createMarkdownRenderer, orderWorkflows) {
  const source = document.getElementById('dashboard-docs');
  const dialog = document.getElementById('reader');
  if (!source || !dialog || typeof dialog.showModal !== 'function') return;
  let docs;
  try { docs = JSON.parse(source.textContent); } catch { return; }
  const $ = (id) => document.getElementById(id);
  const externalDocs=new Set(JSON.parse($('persona-index')?.dataset.externalDocs || '[]'));
  const profiles = JSON.parse($('persona-index')?.dataset.profiles || '{}');
  const documentDates=JSON.parse($('dashboard-document-dates')?.textContent || '{}');
  const revisions=JSON.parse($('outcome-revisions')?.textContent || '{}');
  const revisionNumber=v=>Number(String(v?.id||'').replace(/\D/g,''))||0;
  const newestRevision=(a,b)=>{
    const left=Date.parse(a?.createdAt),right=Date.parse(b?.createdAt);
    return (Number.isFinite(left)&&Number.isFinite(right)?right-left:0)||revisionNumber(b)-revisionNumber(a);
  };
  const revisionState=(item,group)=>{
    const current=[...group.items].sort(newestRevision).find(v=>v.approved);
    return item.working?'Task result':item===current?'Approved':item.approved?'Replaced':'Draft';
  };
  const byDoc=new Map(Object.entries(revisions).flatMap(([id,group])=>group.items.map(item=>[item.key,{id,group,item}])));
  function outcomeAt(hash){
    const match=hash?.match(/^#outcome\/([^/]+)(?:\/([^/]+))?$/);
    if(!match) return;
    try {
      const id=decodeURIComponent(match[1]);
      if(!Object.hasOwn(revisions,id)) return;
      const group=revisions[id];
      // A link without a version opens the approved version, even while a newer draft waits.
      const rev=match[2] ? decodeURIComponent(match[2]) : [...group.items].sort(newestRevision).find(item=>item.approved)?.id ?? group.latest;
      return group.items.find(item=>item.id===rev);
    } catch { return undefined; }
  }
  const launchCompany=JSON.parse($('activity-feed-data')?.textContent || '{}').company;
  for(const anchor of (document.querySelectorAll?.('.outcome-title, .runs a[href^="#outcome/"]') || [])){
    const hash=anchor.getAttribute?.('href');
    const item=outcomeAt(hash);
    if(!item?.taskId)continue;
    const outputId=decodeURIComponent(hash.split('/')[1]);
    const heading=document.createElement('span');heading.className='feed-task-heading';
    anchor.before(heading);heading.append(taskLaunchLinks(launchCompany,item.taskId,outputId,item.id),anchor);
  }
  const body = $('reader-body'), meta = $('reader-meta'), title = $('reader-title'), subtitle = $('reader-subtitle'), where = $('reader-path'), raw = $('reader-raw');
  let rawDownloadUrl;
  const releaseRawDownload=()=>{
    if(rawDownloadUrl) URL.revokeObjectURL(rawDownloadUrl);
    rawDownloadUrl=undefined;
  };
  dialog.addEventListener('close',releaseRawDownload);

  const el = (tag, children, attrs) => {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) node.setAttribute(key, value);
    for (const child of [].concat(children ?? [])) node.append(child);
    return node;
  };
  // User-written text: each block keeps its own direction (Hebrew right to left).
  // Text without Hebrew keeps the page's left-to-right default unless `explicit`
  // (an item or cell in a list or table that also holds Hebrew).
  const dirOf = (text, explicit) => !explicit && !hasHebrew(text) ? {} :
    textDirection(text)==='rtl' ? {dir:'rtl',lang:'he'} : {dir:'ltr'};
  const setDir = (node, text, explicit) => {
    const attrs = dirOf(text, explicit);
    if (attrs.dir) node.setAttribute('dir', attrs.dir); else node.removeAttribute('dir');
    if (attrs.lang) node.setAttribute('lang', attrs.lang); else node.removeAttribute('lang');
    return node;
  };
  const userText = text => hasHebrew(text) ? el('bdi', text, dirOf(text)) : text;

  const dateNode = (value,calendarDay) => {
    const date = formatDate(value,calendarDay);
    return date ? el('time',date.label,{datetime:date.datetime}) : null;
  };
  const dateField = (label,value) => {
    const time = dateNode(value);
    return time ? el('div',[el('dt',label),el('dd',time)]) : null;
  };
  const configurationDates = metadata => {
    const created = dateField('Created',metadata?.createdAt);
    return created ? el('dl',created,{class:'reader-meta'}) : null;
  };

  // Resolve a link written inside a document against that document's folder.
  const resolve = (from, target) => {
    const parts = from.split('/').slice(0, -1);
    for (const part of target.split('#')[0].split('/')) {
      if (part === '..') parts.pop(); else if (part && part !== '.') parts.push(part);
    }
    return parts.join('/');
  };
  const link = (key, text, target) => {
    if (/^(https?:|mailto:)/i.test(target)) {
      return el('a', text, { href: target, target: '_blank', rel: 'noopener noreferrer' });
    }
    if (/^#/.test(target) || /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/')) return el('span', text);
    // In Markdown fallback, an author-designated rendition may be a mutable alias.
    const revision=byDoc.get(key);
    if (revision?.group.renditionPaths?.includes(resolve(key,target.split('?')[0]))) return el('span',text);
    const path = resolve(key, target);
    const attrs = { href: '../' + path.split('/').map(encodeURIComponent).join('/') };
    if (Object.hasOwn(docs, path)) attrs['data-doc'] = path;
    return el('a', text, attrs);
  };

  const {render,inline}=createMarkdownRenderer({el,link,dirOf,setDir,hasHebrew,textDirection,majorityDirection});

  function routeLink(text, href) {
    const anchor = el('a',text,{href});
    anchor.addEventListener('click',event => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      if (location.hash === href) {
        event.preventDefault();
        close();
      } else {
        depth = 0;
        dialog.close();
      }
    });
    return anchor;
  }

  // Department selection reuses the same inert Markdown renderer as the reader.
  // External catalogs never contain documents; selecting one explains access only.
  function showKnowledge(button) {
    const panel=button.closest('[data-department-config-panel]');
    if(!panel) return;
    const key=button.dataset.knowledgeDoc, topic=button.dataset.knowledgeTopic;
    panel.querySelectorAll('[data-knowledge-doc]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
    const knowledgeTitle=panel.querySelector('[data-knowledge-title]');
    setDir(knowledgeTitle, knowledgeTitle.textContent=topic ?? (key==='knowledge/context.md'?'All company knowledge':'All department knowledge'));
    panel.querySelector('[data-knowledge-state]').textContent=button.dataset.knowledgeExternal ? 'Separate storage' : button.dataset.knowledgeStatus ?? 'Saved content';
    const target=panel.querySelector('[data-knowledge-body]');
    if(button.dataset.knowledgeExternal) {
      target.replaceChildren(el('p','This content is not included in the shared dashboard. Read it in a session with access to department storage.'));
      return;
    }
    const text=docs[key];
    if(text===undefined || JSON.parse($('persona-index')?.dataset.unsavedDocs || '[]').includes(key)) {
      target.replaceChildren(el('p','No saved content yet. Add it through '+(key==='knowledge/context.md'?'company':'department')+' onboarding.'));
      return;
    }
    const clean=text.replace(/<!-- early-teams:department-contents -->[\s\S]*?<!-- \/early-teams:department-contents -->\s*/,'');
    if(!topic) { target.replaceChildren(...render(key,clean)); return; }
    const selected=selectSections(clean,button.dataset.knowledgeOverview ? null : topic);
    const content=[];
    for(const [index,section] of selected.entries()) {
      if(selected.length>1) content.push(el('h4',inline(key,section.parent ?? topic+' ('+(index+1)+')')));
      content.push(...render(key,section.content));
    }
    target.replaceChildren(...(content.length ? content : [el('p','No saved content yet. Add it through '+(key==='knowledge/context.md'?'company':'department')+' onboarding.')]));
  }
  document.querySelectorAll?.('[data-knowledge-default]').forEach(showKnowledge);

  const showExports=setupExports({
    controls:$('reader-exports'),status:$('reader-export-status'),renderMarkdown:render,makePdf,
    openWindow:()=>window.open('about:blank','_blank')
  });

  const show = (key, label) => {
    releaseRawDownload();
    const revision=byDoc.get(key);
    const primaryKey=key;
    const taskData=JSON.parse($('activity-feed-data')?.textContent || '{}');
    const launchCompany=taskData.company;
    const launchTask=revision?.item.taskId || key.match(/^work\/([^/]+)\/brief\.md$/)?.[1];
    const attribution=$('reader-attribution'),taskRecord=taskData.tasks?.find(task=>task.id===launchTask);
    if(attribution){
      attribution.replaceChildren();attribution.hidden=!launchTask;
      if(launchTask){
        const person=p=>{
          const avatar=profiles[taskData.portraitKeys?.[p.id]]?.avatar;
          return el('span',[...(avatar?[el('img',[],{src:avatar,alt:''})]:[]),el('bdi',p.name,{dir:'auto'})],{class:'task-reader-person'});
        };
        const group=(label,contents)=>el('span',[el('span',label,{class:'reader-team-label'}),...contents],{class:'reader-team-group'});
        const stamp=revision?revision.item.createdAt:taskRecord?.stamp;
        if(stamp && Number.isFinite(Date.parse(stamp))){
          const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:taskData.timeZone||'UTC',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));
          attribution.append(el('time',parts.year+'-'+parts.month+'-'+parts.day+' '+parts.hour+':'+parts.minute,{datetime:stamp,title:revision?'Revision created':'Last activity'}));
        }
        const colleagues=revision?revision.item.colleagues:taskRecord?.colleagues;
        attribution.append(group('Owner:',[taskRecord?.owner?person(taskRecord.owner):'']),group('AI:',colleagues?.length?colleagues.map(person):['']));
        const session=taskRecord?.sessions?.at(-1);
        const launch=taskLaunchLinks(launchCompany,launchTask,revision?.id,revision?.item.id);
        launch.id='reader-task-launch';
        const sessionHost=/codex/i.test(session?.host||'')?'Codex':/claude/i.test(session?.host||'')?'Claude':null;
        for(const link of launch.querySelectorAll('a')){
          const host=link.classList.contains('open-codex')?'Codex':'Claude';
          const hint=sessionHost===host?'Find this session in '+host+': '+session.title:'Continue this task in '+host;
          link.title=hint;link.setAttribute('aria-label',hint);
        }
        const sessionLink=sessionHost && launch.querySelector('.open-'+sessionHost.toLowerCase());
        const sessionName=session?el(sessionLink?'a':'span',session.title,{class:'reader-session-name',title:sessionLink?sessionLink.title:session.title,dir:'auto',...(sessionLink?{href:sessionLink.getAttribute('href')}: {})}):'';
        attribution.append(group('Session:',[sessionName,launch]));
      }
    }
    dialog.classList.toggle('outcome-reader',Boolean(revision));
    const shownPath=revision ? (revision.item.external ? (revision.item.access?.files[0]?.path || primaryKey) : primaryKey.replace(/\/revisions\/[^/]+$/,'/')) : key;
    function showPath(){
      $('reader-details').open=false;
      // An employee drawer hides Details and adds the card's button; every other document resets both.
      $('reader-details').hidden=false; $('reader-actions')?.replaceChildren?.();
      dialog.querySelector('.reader-bar')?.classList?.remove?.('new-hire');
      // Every document opens through here, so the persona subtitle is cleared here; a persona sets it again.
      subtitle.hidden=true; subtitle.textContent='';
      where.setAttribute("dir","ltr"); where.removeAttribute("lang");
      if(revision && shownPath.endsWith('/')) where.replaceChildren(el('a',shownPath,{
        href:'../'+shownPath.split('/').map(encodeURIComponent).join('/'),target:'_blank',rel:'noopener noreferrer'
      }));
      else where.textContent=shownPath;
      if(revision?.item.access){
        const access=revision.item.access;
        where.replaceChildren();
        const details=el('div',[el('strong',access.label)]);
        if(!revision.item.external && shownPath.endsWith('/'))details.append(el('a','Open folder',{href:'../'+shownPath.split('/').map(encodeURIComponent).join('/'),target:'_blank',rel:'noopener noreferrer',style:'margin-left:8px'}));
        for(const file of access.files){
          const copy=el('button','Copy',{type:'button',title:'Copy storage-relative path'});
          copy.onclick=async()=>{try{await navigator.clipboard.writeText(file.path);copy.textContent='Copied';}catch{copy.textContent='Select path to copy';}};
          details.append(el('div',[el('code',file.path),' ',copy,...(file.unavailable?[' · Unavailable: '+file.unavailable]:[])],{class:'reader-file-path'}));
        }
        where.append(details);
      }
    }
    const report=revision?.item.verifiedHtml ? revision.item.asset : revision?.item.originalHtml || revision?.item.asset;
    if(report && Object.hasOwn(docs,report)) key=report;
    let text = docs[key];
    const verifiedHtml=revision?.item.verifiedHtml && key!==primaryKey ? text : undefined;
    const savedHtml=key===revision?.item.originalHtml ? text : undefined;
    showExports(revision?.item?.external || revision?.item?.historical || revision?.item?.access?.files[0]?.unavailable ? null : revision?.item,docs[primaryKey],verifiedHtml ?? savedHtml);
    const access=revision?.item.access;
    const folder=revision?.item.placement?.path;
    const locationLine=$('reader-location');
    locationLine.hidden=!folder;
    locationLine.replaceChildren();
    if(folder){
      locationLine.append((access?.label?.replace(/^Outcomes · /,'') || 'Storage')+' · '+folder);
      const file=access?.files.find(file=>file.href);
      if(location.protocol==='file:' && file) {
        const ref=file.href.slice(0,file.href.lastIndexOf('/')+1);
        if(ref) locationLine.append(' · ',el('a','Open folder',{href:ref,target:'_blank',rel:'noopener noreferrer'}));
      }
    }
    if(access){
      const controls=$('reader-exports');
      const local=location.protocol==='file:';
      if(local){
        const formats=new Set(access.files.filter(f=>f.href).map(f=>f.format));
        for(const action of [...controls.children]){
          const format=/PDF/.test(action.textContent)?'pdf':/HTML/.test(action.textContent)?'html':/\.md/.test(action.textContent)?'md':null;
          if(formats.has(format))action.remove();
        }
      }
      for(const file of access.files.filter(f=>f.href)){
        if(!local)continue;
        // The saved label ("Open full framework") tells files of one format apart; else the format.
        const label=file.label?file.label.replace(/^Open\s+/i,''):file.format==='md'?'MD':file.format==='html'?'HTML':'PDF';
        controls.append(el('a',label,{href:file.href,target:'_blank',rel:'noopener noreferrer','data-storage-file':file.path,title:'Open '+(file.label?label:'original '+file.format.toUpperCase())+' · '+file.path,'aria-label':'Open '+(file.label?label:'original '+file.format.toUpperCase())}));
      }
      controls.hidden=!controls.childNodes.length;
      const unavailable=access.files.filter(f=>f.unavailable);
      if(unavailable.length)$('reader-export-status').textContent='Unavailable: '+[...new Set(unavailable.map(f=>f.format.toUpperCase()))].join(', ')+'. '+unavailable[0].unavailable+'. See Details for file paths.';
      if(!local && revision.item.external)$('reader-export-status').textContent='Open the local dashboard to access department files.';
      if(revision.item.placement?.status)$('reader-export-status').textContent=revision.item.placement.status;
      if(revision.item.external || revision.item.historical)text=access.files.some(f=>f.href)?'Open a saved file using the format links above.':'Content unavailable. See Details for file paths.';
    }
    // A revision's status, date and history live in the version bar, not in date chips.
    const dates = revision || launchTask ? [] : [dateField('Created',documentDates[primaryKey])].filter(Boolean);
    const versions=$('reader-revisions');
    versions.hidden=!revision;
    versions.replaceChildren();
    if(revision){
      const {id,group,item}=revision;
      const taskKey=item.taskId && 'work/'+item.taskId+'/brief.md';
      if(taskKey && Object.hasOwn(docs,taskKey))versions.append(el('a','← Back to task',{
        href:'#activity','data-doc':taskKey,'aria-label':'Back to task',class:'reader-back-task'
      }));
      const link=v=>'#outcome/'+encodeURIComponent(id)+'/'+encodeURIComponent(v.id);
      // Newest first, whatever order the index stores: by creation time, then by version number.
      const ordered=[...group.items].sort(newestRevision);
      const current=ordered.find(v=>v.approved);
      const state=v=>revisionState(v,group);
      versions.append(el('span',state(item)+' · '+item.id,{class:'reader-pill '+(state(item)==='Draft'?'draft':'ok'),title:item.status||state(item)}));
      const when=dateNode(item.approvedAt||item.createdAt);
      if(when && !launchTask) versions.append(el('span',when,{class:'reader-when'}));
      const list=el('ul',[]);
      for(const v of ordered){
        const time=dateNode(v.createdAt);
        const entry=el('a',[v.id+' · '+state(v)].concat(time?[' · ',time]:[]),{href:link(v)});
        if(v===item) entry.setAttribute('aria-current','page');
        list.append(el('li',entry));
      }
      versions.append(el('details',[el('summary','Versions'),list],{class:'reader-versions'}));
      if(savedHtml!==undefined) versions.append(el('span','Saved HTML',{class:'reader-when',title:'Saved alongside this revision; not registered as an approved rendition'}));
      const latest=group.items.find(v=>v.id===group.latest);
      if(current && item!==current) versions.append(el('p',[(item.approved?'This approval was replaced.':'This is a draft.')+' The approved version is '+current.id+'. ',el('a','View approved',{href:link(current)})],{class:'reader-notice'}));
      else if(item===current && latest && latest!==item) versions.append(el('p',['A newer draft, '+latest.id+', is waiting for review. ',el('a','View draft',{href:link(latest)})],{class:'reader-notice'}));
    }
    const profile = profiles[key];
    dialog.classList.toggle('persona', Boolean(profile));
    const avatar = $('reader-avatar');
    avatar.hidden = !profile?.avatar;
    if (profile?.avatar) avatar.src = profile.avatar;
    else avatar.removeAttribute('src');
    const html = /\.html$/i.test(key);
    const downloads = $('reader-downloads');
    downloads.replaceChildren();
    downloads.hidden=Boolean(revision) || externalDocs.has(key);
    raw.hidden=Boolean(revision) || externalDocs.has(key) || JSON.parse($('persona-index')?.dataset.unsavedDocs || '[]').includes(key);
    raw.onclick=null;
    raw.removeAttribute('download');
    raw.textContent = html && !revision ? 'Open original' : 'Open raw .md';
    const filename=format=>revision ? revision.id+'-'+revision.item.id+'.'+format.toLowerCase() :
      key.split('/').at(-1).replace(/\.html$/i,'.'+format.toLowerCase());
    const download=(format,url)=>el('a','Download '+format,{href:url,download:filename(format)});
    if(revision?.item.pdf) downloads.append(download('PDF','data:application/pdf;base64,'+revision.item.pdf));
    if (html) {
      // The dashboard handles links. Do not grant scripts, forms, popups or top navigation.
      const frame = el('iframe', [], { class: 'asset-frame', title: label || key,
        sandbox: 'allow-same-origin', referrerpolicy: 'no-referrer' });
      frame.addEventListener('load', () => {
        const page = frame.contentDocument;
        page?.addEventListener('click', event => {
          const anchor = event.target.closest?.('a[href]');
          if (!anchor) return;
          event.preventDefault();
          if (anchor.hasAttribute('download')) {
            const filename = anchor.getAttribute('download') || anchor.getAttribute('href');
            const approvedLink = Array.from(downloads.querySelectorAll('a[download]'))
              .find(link => link.download === filename || (revision && ['HTML','PDF'].some(format =>
                link.textContent==='Download '+format && filename===key.split('/').at(-1).replace(/\.html$/i,'.'+format.toLowerCase()))));
            if (event.isTrusted && approvedLink) approvedLink.click();
            return;
          }
          const target = anchor.getAttribute('href');
          if (target.startsWith('#')) {
            page.getElementById(target.slice(1))?.scrollIntoView();
          } else if (!/^(?:[a-z][a-z0-9+.-]*:|\/|\\)/i.test(target)) {
            const next = resolve(key, target);
            if (Object.hasOwn(docs, next)) open(next, anchor.textContent.trim());
            else if (next === 'dashboard/index.html') close();
          }
        });
      });
      frame.srcdoc = text;
      setDir(title, title.textContent = label || key);
      showPath();
      raw.setAttribute('href', '../' + primaryKey.split('/').map(encodeURIComponent).join('/'));
      meta.replaceChildren(...dates);

      const htmlDownload = download('HTML','#');
      htmlDownload.addEventListener('click',() => {
        const url = URL.createObjectURL(new Blob([text],{type:'text/html'}));
        htmlDownload.href = url;
        setTimeout(() => URL.revokeObjectURL(url),3000);
      });
      if (!revision || verifiedHtml!==undefined) downloads.append(htmlDownload);
      const pdf = JSON.parse($('persona-index').dataset.pdfs || '{}')[key];
      if (pdf && !revision) downloads.append(download('PDF','data:application/pdf;base64,' + pdf));
      body.replaceChildren(frame);
      if (!dialog.open) dialog.showModal();
      $('reader-close').focus();
      return;
    }
    const fields = [];
    const front = text.match(/^---\r?\n([\s\S]*?)\r?\n---\s*(?:\r?\n|$)/);
    if (front) {
      text = text.slice(front[0].length);
      for (const row of front[1].split(/\r?\n/)) {
        const pair = row.match(/^([\w.-]+):\s*(.*)$/);
        if (pair && pair[2] && !/^[|>]$/.test(pair[2])) fields.push(el('div', [el('dt', pair[1]), el('dd', pair[2].replace(/^(["'])(.*)\1$/, '$2'))]));
      }
    }
    const heading = text.match(/^#\s+(.+)$/m);
    setDir(title, title.textContent = revision ? revision.item.title : heading ? heading[1].replace(/[*_`]/g, '') : label || key.split('/').at(-1));
    showPath();
    raw.setAttribute('href', '../' + key.split('/').map(encodeURIComponent).join('/'));
    if (!raw.hidden && (key === 'knowledge/context.md' || /^knowledge\/teams\/[^/]+\/brief\.md$/.test(key))) {
      raw.textContent='Download .md';
      raw.setAttribute('href','#');
      raw.onclick=()=>{
        rawDownloadUrl ??= URL.createObjectURL(new Blob([docs[key]],{type:'text/markdown;charset=utf-8'}));
        raw.setAttribute('href',rawDownloadUrl);
        raw.setAttribute('download',key.split('/').at(-1));
      };
    }
    meta.replaceChildren(...dates,...fields);
    if(revision) text=text.replace(/^<!-- early-teams-rendition:.*-->[^\S\n]*$/gm,'');
    if (/^knowledge\/teams\/[^/]+\/brief\.md$/.test(key)) {
      text = text.replace(/<!-- early-teams:department-contents -->[\s\S]*?<!-- \/early-teams:department-contents -->\s*/, '');
    }
    // Readability for legacy one-line prose only. Saved Markdown and raw downloads stay unchanged.
    if(/^work\/[^/]+\/brief\.md$/.test(key) && text.length>400 && !/[\n\r`#*|<>]/.test(text) && !/\[[^\]]*\]\(/.test(text) && !/^\s*(?:(?:[-+]|\d+[.)])\s|~{3})/.test(text) && typeof Intl.Segmenter==='function'){
      const sentences=[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(text)].map(part=>part.segment);
      const paragraphs=[];
      for(let i=0;i<sentences.length;i+=2)paragraphs.push(sentences.slice(i,i+2).join('').trim());
      text=paragraphs.join('\n\n');
    }
    const blocks = render(key, text);
    if (key === 'knowledge/context.md' || /^knowledge\/teams\/[^/]+\/brief\.md$/.test(key)) {
      const topics = JSON.parse($('persona-index')?.dataset.departmentTopics || '{}')[key];
      const categorized = new Map(topics?.map(({title})=>[title.toLowerCase(),el('div')]));
      const sections = blocks.splice(0);
      const pager = $('persona-index')?.dataset.messagingPager;
      if (key === 'knowledge/context.md' && pager) blocks.push(el('a','Messaging one-pager', {class:'brief-pager',
        href:'../' + pager.split('/').map(encodeURIComponent).join('/'),
        ...(Object.hasOwn(docs,pager) ? {'data-doc':pager} : {})}));
      let topic;
      for (const [index,node] of sections.entries()) {
        if (index === 0 && node.tagName === 'H1') continue;
        if (node.tagName === 'H2') {
          const name = node.textContent;
          topic = categorized.get(name.trim().toLowerCase());
          if (!topic) {
            topic = el('div');
            blocks.push(el('details',[el('summary',name),topic],{class:'brief-topic'}));
          }
        } else if (topics && node.tagName === 'H1') {
          topic = undefined;
          blocks.push(node);
        } else if (topic) topic.append(node);
        else blocks.push(node);
      }
      const topicBlocks = topics?.map(({title,status,summary})=>{
        const label = el('span',[title,el('small',status==='Ready'?'Has content':status==='Needs confirmation'?'Needs review':status,{class:'brief-topic-status'}),
          ...(summary ? [el('small',summary,{class:'brief-topic-summary',...dirOf(summary)})] : [])],{class:'brief-topic-label'});
        const content = categorized.get(title.toLowerCase());
        return content.hasChildNodes() ? el('details',[el('summary',label),content],{class:'brief-topic'}) :
          el('div',label,{class:'brief-topic brief-topic-empty'});
      });
      if(topics) {
        if(key !== 'knowledge/context.md') {
          const grouped=[];
          for(const [group,label] of [['shared','Shared'],['specific','Department-specific'],['custom','Custom']]) {
            const members=topicBlocks.filter((_,index)=>(topics[index].group ?? 'custom')===group);
            if(members.length) grouped.push(el('h3',label,{class:'brief-category-group'}),...members);
          }
          blocks.unshift(...grouped);
        } else blocks.unshift(...topicBlocks);
      }
    }
    if (profile) {
      setDir(title, title.textContent = profile.name);
      // A new hire shows a green ring on the avatar (as on the card), no badge.
      const newHire = !profile.notHired && !Array.isArray(profile.humanAssignments) && (profile.onboard || profile.isNew);
      const bar = dialog.querySelector('.reader-bar');
      bar?.classList?.toggle?.('new-hire',newHire);
      if (newHire) bar.title = 'New hire: no completed task yet.';
      else bar?.removeAttribute?.('title');
      $('reader-details').hidden = true;
      // The card's button (Onboard or Ask), with the same rows.
      const actionRow = ([text,instruction]) => el('div',[el('a',el('span',text),{class:'hire-menu-label',href:'claude://code/new?q='+encodeURIComponent(instruction)}),
        el('a','✳',{class:'hire-menu-icon claude',href:'claude://code/new?q='+encodeURIComponent(instruction),'aria-label':text+' in Claude','data-tip':'Open in Claude'}),
        el('a','>_',{class:'hire-menu-icon codex',href:'codex://new?prompt='+encodeURIComponent(instruction),'aria-label':text+' in Codex','data-tip':'Open in Codex'})],{class:'hire-menu-row'});
      if (profile.actions && !profile.actions.onboarding) $('reader-actions')?.replaceChildren?.(el('details',[el('summary',profile.actions.label,{'aria-label':profile.actions.ariaLabel}),
        el('div',profile.actions.rows.map(actionRow),{class:'hire-menu-items'})],{class:'hire-menu leader-menu'+(profile.actions.onboarding?' onboarding':'')}));
      // A role not hired yet has no workflows to count.
      if (!profile.notHired) {
        const n = profile.playbooks.filter(path=>profile.workflowTypes?.[path]==='company').length;
        title.append(' ',el('span','▤ '+n,{class:'count-badge',title:n+' company business workflow'+(n===1?'':'s')}));
      }
      // The job title stays under the name; only file paths go in Details.
      setDir(subtitle, subtitle.textContent = profile.subtitle || '');
      subtitle.hidden = !profile.subtitle;
      dialog.querySelector('.reader-bar')?.classList?.toggle?.('not-hired',Boolean(profile.notHired));
      dialog.querySelector('.reader-bar').dataset.initial = profile.name.replace(/^a\//i,'').slice(0,1);
      meta.replaceChildren();
      const section = (symbol, name, content, playbook = false, schedule = null, actions = []) => el('details', [
        el('summary',[el('span',symbol,{class:'profile-symbol','aria-hidden':'true'}),...actions,name,
          ...(schedule ? [el('span',[el('span','⏱',{'aria-hidden':'true'}),' ',schedule.label],
            {class:'profile-schedule',title:'Scheduled: '+schedule.label+(schedule.scheduledTaskId ? ' ('+schedule.scheduledTaskId+')' : '')})] : [])]),
        el('div',content,playbook ? {class:'profile-playbook-content'} : {})],
        playbook ? {class:'profile-playbook'} : {});
      const addConfigurationMetadata = (content,revision,recordMetadata) => {
        if (revision?.approvedBy) content.unshift(el('p','Approved by '+revision.approvedBy,{class:'profile-playbook-credit'}));
        const dates = configurationDates(recordMetadata);
        if (dates) content.unshift(dates);
        const version = Math.max(recordMetadata?.revision ?? 0,revision?.version ?? 0);
        const update = dateNode(recordMetadata?.updatedAt ?? revision?.savedAt);
        const summary = version ? ['v'+version] : [];
        if (update) {
          if (summary.length) summary.push(' · ');
          summary.push(update);
        }
        return summary.length ? el('span',summary,{class:'profile-playbook-revision'}) : null;
      };
      const playbookPart = (name, content, revision, recordMetadata) => {
        const label = [el('span',name,{class:'profile-playbook-name',...dirOf(name)})];
        const summary = addConfigurationMetadata(content,revision,recordMetadata);
        if (summary) label.push(summary);
        return el('details',[
          el('summary',el('span',label,{class:'profile-playbook-label'})),
          el('div',content)
        ],{class:'profile-playbook-part'});
      };
      const role = blocks.splice(0);
      const generalGuidance = () => playbookPart('General guidance',render(key,profile.generalGuidance),null,profile.generalGuidanceMetadata);
      const prefix = key.slice(0, -'role.md'.length) + 'playbooks/';
      const workflowTitle = path => displayPlaybookName(profile.workflowTitles?.[path] ?? profile.playbookRevisions?.[path]?.title,
        docs[path] ?? '',path.slice(prefix.length,-3).replaceAll('-',' '));
      const modes = orderWorkflows(profile,workflowTitle);
      // Prefilled new sessions; nothing is sent until the user presses Enter. No local path: the dashboard is shared.
      // A workflow not set up yet opens its set-up session instead of a run.
      const openLinks = (instruction, verb = 'Open') => [
        el('a',el('span','✳',{'aria-hidden':'true'}),{class:'open-claude','data-tip':verb+' in Claude','aria-label':verb+' in Claude',href:'claude://code/new?q='+encodeURIComponent(instruction)}),
        el('a',el('span','>_',{'aria-hidden':'true'}),{class:'open-codex','data-tip':verb+' in Codex','aria-label':verb+' in Codex',href:'codex://new?prompt='+encodeURIComponent(instruction)})];
      const playbook = (path,guide = null) => {
        const source = docs[path];
        const revision = profile.playbookRevisions?.[path];
        const name = displayPlaybookName(profile.workflowTitles?.[path] ?? revision?.title,source,path.slice(prefix.length,-3).replaceAll('-',' '));
        const content = render(path,source.replace(/^# [^\n]*\n/,''));
        const version = addConfigurationMetadata(content,revision,revision?.recordMetadata);
        if (version) content.unshift(version);
        const guidance = profile.playbookGuidance?.[path];
        if (guidance) content.push(playbookPart('Workflow guidance',render(guidance.key,guidance.content),guidance.revision,guidance.recordMetadata));
        const summary = profile.workflowSummaries?.[path];
        if (summary) content.unshift(el('p',summary,{class:'workflow-summary-open',...dirOf(summary)}));
        // The first-task workflow shows one Start button; it opens the guide instead of session links.
        const start = guide && startGuide(guide);
        const run = start ? [el('span',[start.button],{class:'workflow-run'})] :
          profile.runInstructions?.[path] ? [el('span',openLinks(profile.runInstructions[path],profile.setupWorkflows?.includes(path) ? 'Set up' : 'Open'),{class:'workflow-run'})] : [];
        return el('div',[
          // Hovering a workflow's name shows its one-line summary.
          section('▤',summary ? el('span',name,{title:summary}) : name,
            content,true,profile.playbookSchedules?.[path],run),
          ...(summary ? [el('p',summary,{'data-workflow-summary':'',hidden:'',...dirOf(summary)})] : []),
          ...(start ? [start.dialog] : [])
        ]);
      };
      // A paired assistant's Leadership and Assistant workflows keep their own groups.
      const categoryOf = path => profile.playbookCategories?.[path];
      const companyModes = modes.filter(path => !categoryOf(path) && profile.workflowTypes?.[path] === 'company');
      const starters = modes.filter(path => !categoryOf(path) && profile.workflowTypes?.[path] === 'starter');
      const workflowHeading = [el('h3',['Business workflows · '+companyModes.length])];
      // ≡ shows or hides the one-line summaries of its own group.
      const summariesToggle = () => el('button','≡', {type:'button','data-toggle-workflow-summaries':'','data-icon':'',
        'aria-expanded':'false','aria-label':'Show summaries','data-tip':'Show summaries'});
      if (modes.length) workflowHeading.push(summariesToggle());
      const paired = Array.isArray(profile.humanAssignments);
      const onboarding = (profile.isNew || profile.onboard) && !paired && profile.onboarding && (!profile.onboarding.key || companyModes.includes(profile.onboarding.key)) ? profile.onboarding : null;
      const onboardingCard = (onboarding,expanded = false) => {
        const status = el('p','',{role:'status'});
        const content = onboarding.key ? render(onboarding.key,(docs[onboarding.key] || '').replace(/^# [^\n]*\n/,'')) : [];
        const revision = onboarding.key && profile.playbookRevisions?.[onboarding.key];
        const version = revision && addConfigurationMetadata(content,revision,revision?.recordMetadata);
        if (version) content.unshift(version);
        const prompt = el('textarea',onboarding.instruction,{'aria-label':'Onboarding instruction',readonly:'',rows:'5'});
        const disclosure = el('details',[el('summary','Details'),el('div',content),el('p','Instruction',{class:'onboarding-label'}),prompt]);
        disclosure.open = expanded; // The Start guide shows its details open.
        const description = (onboarding.key && profile.workflowSummaries?.[onboarding.key]) || onboarding.description ||
          'Train this employee on their first task: run a real task together and save what they learned.';
        const copy = el('button','Copy',{type:'button',title:'Copy the instruction'});
        copy.addEventListener('click',async () => {
          try {
            await navigator.clipboard.writeText(onboarding.instruction);
            status.textContent = 'Copied. Paste into Claude or Codex.';
          } catch {
            disclosure.open = true;
            prompt.focus();
            if (prompt.select) prompt.select();
            status.textContent = 'Select and copy the instruction below.';
          }
        });
        const actionLabel = profile.notHired ? 'Hire '+profile.name : profile.onboard ? 'Onboard '+profile.name : onboarding.state === 'review' ? 'Review what we learned' : onboarding.state === 'resume' ? 'Continue onboarding' :
          paired ? 'Start with '+profile.name : 'Onboard your new hire';
        const hint = profile.notHired ? 'You approve the hire before it is saved.' : onboarding.state === 'review' ? 'Approve the learned method to finish onboarding.' : 'You approve the plan before work starts.';
        status.textContent = hint;
        return el('section',[
          el('div',[el('span',actionLabel,{class:'onboarding-tag'}),el('h4',onboarding.key ? workflowTitle(onboarding.key) : onboarding.title)],{class:'onboarding-head'}),
          el('div',[...openLinks(onboarding.instruction),copy,status],{class:'onboarding-actions'}),
          el('p',description,{class:'onboarding-description',...dirOf(description)}),
          el('div',[disclosure],{class:'onboarding-more'})
        ],{class:'profile-onboarding','data-onboarding-state':onboarding.state});
      };
      // Start opens a short guide (the onboarding card) in a dialog; clicking it never toggles the row.
      const startGuide = guide => {
        const close = el('button','×',{type:'button',class:'start-guide-close','aria-label':'Close'});
        const dialog = el('dialog',[close,onboardingCard(guide,true)],{class:'start-guide','aria-label':'Start '+profile.name});
        const button = el('button',[el('span','▶',{'aria-hidden':'true'}),' Start'],{type:'button',class:'start-button'});
        button.addEventListener('click',event => { event.preventDefault(); event.stopPropagation(); dialog.showModal(); });
        close.addEventListener('click',() => dialog.close());
        // A click outside the guide (on the backdrop) closes it.
        dialog.addEventListener('click',event => { if (event.target === dialog) dialog.close(); });
        return {button,dialog};
      };
      // A new hire's first action is one lime bar on top: the first row of the card's Onboard menu.
      const first = profile.actions?.onboarding ? profile.actions.rows[0] : null;
      // A new hire's Onboard rows show open at the top, under a green Onboard title; no extra button.
      if (first) blocks.push(el('div',[el('span',profile.actions.title || 'Onboard',{class:'onboard-title'+(profile.notHired?' hire-title':'')}),
        el('div',profile.actions.rows.map(actionRow),{class:'onboard-rows'})],{class:'onboard-open'}));
      // A role not hired yet has no business workflows: no heading, only the ones to set up after hiring.
      const workflowList = [...(profile.notHired ? [] : [el('div',workflowHeading,{class:'workflow-index-heading'})]),
        // Hired before onboarding existed: no workflow row to carry Start, so the card stays on top.
        ...(onboarding && !onboarding.key && !first ? [onboardingCard(onboarding)] : []),
        // Starting the first task does not replace access to the saved workflow.
        ...(companyModes.length ? companyModes.map(path=>playbook(path,path===onboarding?.key && !first ? onboarding : null)) : onboarding ? [] : [el('p',profile.isNew && !paired ? 'Complete the first task and save what this employee learned.' : 'No company business workflows yet.',{class:'empty'})])];
      // Styled as a group heading like Business workflows, still foldable.
      const starterGroup = el('details',[
        el('summary',[el('h3',(profile.notHired ? 'Workflows to set up after hiring · ' : 'Suggested workflows · ')+starters.length),summariesToggle()],
          {class:'workflow-index-heading'}),
        ...starters.map(path=>playbook(path))
      ],{class:'profile-starter-workflows','data-summary-scope':''});
      // Keep the available starting points visible when there are no company workflows.
      starterGroup.open = Boolean(profile.isNew) || companyModes.length === 0;
      const categoryGroups = [['leadership','Leadership'],['assistant','Assistant']].flatMap(([category,label]) => {
        const selected = modes.filter(path => categoryOf(path) === category);
        // A paired person who has not started yet: Start sits on their first Leadership workflow.
        const guide = path => category === 'leadership' && path === selected[0] && profile.isNew && profile.runInstructions?.[path] ?
          {key:path,title:workflowTitle(path),state:'start',instruction:profile.runInstructions[path]} : null;
        return selected.length ? [el('h4',label+' · '+selected.length,{class:'profile-subgroup'}),...selected.map(path => playbook(path,guide(path)))] : [];
      });
      // An empty onboarding or starter group is hidden.
      if (starters.length) workflowList.push(starterGroup);
      workflowList.push(...categoryGroups);
      blocks.push(el('section',workflowList,{'data-workflow-index':''}));
      const recordLink = a => a.href ? el('a',a.title,{href:a.href}) : el('a',a.title,{href:'../' + a.key.split('/').map(encodeURIComponent).join('/'),
        ...(Object.hasOwn(docs,a.key) ? {'data-doc':a.key} : {})});
      const workDate = (label,value) => {
        const time = dateNode(value);
        return time ? [' · '+label+' ',time] : [];
      };
      const assignmentList = list => list.length ? el('ul',list.map(a =>
        el('li',[recordLink(a),' · ' + a.status.replaceAll('-',' '),...workDate('Created',a.createdAt)]))) : 'No saved assignments.';
      const workCount = new Set([...(profile.humanAssignments || []),...profile.assignments]
        .map(a=>a.key || a.href)).size + profile.assets.length;
      const about = [el('span',profile.notHired ? 'About the role' : 'About my role')];
      const hireDate = dateNode(profile.hireDate,profile.hireDateCalendarDay);
      if (hireDate) about.push(el('span',['Hired ',hireDate],{class:'profile-hire-date'}));
      const joinedDate = dateNode(profile.humanJoinedDate);
      if (joinedDate) about.push(el('span',[profile.humanName+' joined ',joinedDate],{class:'profile-hire-date'}));
      blocks.push(...(profile.notHired ? [] : [el('details',[el('summary','My work · '+workCount),
        ...(paired ? [section('☑',profile.humanName + "'s assignments · " + profile.humanAssignments.length,assignmentList(profile.humanAssignments)),
          section('☑',profile.name + "'s assignments · " + profile.assignments.length,assignmentList(profile.assignments))] :
          [section('☑','My assignments · '+profile.assignments.length,assignmentList(profile.assignments))]),
        section('◇','Deliverables · '+profile.assets.length,profile.assets.length ? el('ul',profile.assets.map(a => el('li',[recordLink(a),' · '+a.status,...workDate('Saved',a.savedAt)]))) :
          'No deliverables credited yet.')],{class:'profile-fold'})]));
      // "About my role" is one row; it opens to the role and department.
      const aboutParts = [section('◎','Role & responsibilities',profile.responsibilities ? [...role, el('h4','Responsibilities'), ...render(key,profile.responsibilities)] : role)];
      if (profile.department) {
        const {name,href} = profile.department;
        aboutParts.push(section('⌂','Department',el('p',routeLink(name,href))));
      }
      blocks.push(el('details',[el('summary',about),...aboutParts],{class:'profile-fold profile-about'}));
      if (profile.generalGuidance) blocks.push(generalGuidance());
    }
    const taskId = key.match(/^work\/([^/]+)\/brief\.md$/)?.[1];
    if (taskId) {
      const taskData=JSON.parse($('activity-feed-data')?.textContent || '{}');

      const taskRecord=taskData.tasks?.find(task=>task.id===taskId);
      const sessions=taskRecord?.sessions || [];
      if(sessions.length)blocks.push(el('details',[el('summary','Session details'),...sessions.map((session,i)=>sessionCard(session,session.isOrigin?'Original session':i===0?'First recorded session':'')).reverse()]));
      const results = JSON.parse($('task-results')?.textContent || '{}')[taskId] ?? [];
      const approved = new Map(JSON.parse($('outcome-config')?.dataset.entries || '[]')
        .filter(entry => entry.task === taskId)
        .map(entry => ['#outcome/'+encodeURIComponent(entry.id)+'/'+encodeURIComponent(entry.revision), entry]));
      const items = results.map(({title,revisionId,href}) => {
        const entry = approved.get(href);
        approved.delete(href);
        return {label:title+' · '+revisionId,href,entry};
      });
      for (const [href,entry] of approved) items.push({label:entry.title,href,entry});
      items.sort((a,b)=>newestRevision(outcomeAt(a.href),outcomeAt(b.href)));
      // One result per output, retaining only revisions actually linked to this task.
      // Full revision history remains available in the result's Versions control.
      const seenOutputs=new Set();
      const rows=items.filter(({href})=>{
        const output=href.split('/').slice(0,2).join('/');
        if(seenOutputs.has(output))return false;
        seenOutputs.add(output);return true;
      }).map(({label,href,entry})=>{
        const revision=outcomeAt(href);
        const group=revision && byDoc.get(revision.key)?.group;
        const status=group ? (revision.working?'Working notes':revisionState(revision,group)) : '';
        return resultRow(label+' · '+status,href,entry);
      });
      if (rows.length) blocks.unshift(el('h2', 'Results'), el('ul', rows));

      function resultRow(label, href, entry) {
        const contents = [outcomeAt(href) ? el('a',userText(label),{href}) : el('strong',userText(label))];
        if (entry) {
          const input=el('button','+',{type:'button',class:'outcome-add','data-list-output':entry.id,'data-show':'true',
            title:'Add to Outcomes','aria-label':'Add '+entry.title+' to Outcomes'});
          input.hidden=!Array.from(document.querySelectorAll('[data-entry]')).find(node=>node.dataset.entry===entry.id)?.hidden;
          contents.push(input);
        }
        return el('li',contents);
      }

      const meetings = JSON.parse($('meeting-data')?.textContent || '{}').records || [];
      const linked = meetings.filter(m => m.taskId === taskId || m.history?.some(h => h.taskId === taskId));
      if (linked.length) {
        const links = linked.map(m => {
          const href = '#meeting-analysis/meeting/' + encodeURIComponent(m.id);
          return el('li',routeLink(m.metadata?.title || 'Meeting analysis',href));
        });
        blocks.push(el('h2', 'Meeting analysis'), el('ul', links));
      }
    }
    const previewFiles=access?.files.filter(file=>file.href) || [];
    const htmlFiles=previewFiles.filter(file=>file.format==='html');
    const markdown=previewFiles.find(file=>file.format==='md');
    const preview=htmlFiles.length===1 ? htmlFiles[0] : markdown?.previewHref ? {...markdown,href:markdown.previewHref} : undefined;
    if(revision && (revision.item.external || revision.item.historical) && location.protocol==='file:' && preview){
      // Read in the browser from the original location, never embed private bytes.
      // No scripts, forms, top navigation, or same-origin access from authored HTML.
      const frame=el('iframe',[],{class:'asset-frame',title:revision.item.title+' · '+revision.item.id,
        src:preview.href,sandbox:'',referrerpolicy:'no-referrer','data-storage-preview':preview.path});
      body.replaceChildren(frame);
    } else body.replaceChildren(...blocks);
    if(access?.files.some(file=>file.previewUnavailable) && htmlFiles.length!==1)$('reader-export-status').textContent='Readable preview unavailable. Open MD to read the source.';
    dialog.querySelector('.reader-scroll').scrollTop = 0;
    if (!dialog.open) dialog.showModal();
    $('reader-close').focus();
  };

  // Keep the underlying view on in-page opens; the URL for an outcome pins the displayed revision.
  let depth = 0;
  const open = (key, label) => {
    const revision=byDoc.get(key);
    const hash=revision && '#outcome/'+encodeURIComponent(revision.id)+'/'+encodeURIComponent(revision.item.id);
    try { history.pushState({ doc: key, label, depth: depth + 1 }, '', hash || location.href); depth++; } catch { depth = 0; }
    show(key, label);
  };
  const close = () => {
    if (depth > 0 && history.state?.doc) history.go(-depth);
    else {
      dialog.close();
      // A directly opened outcome closes onto the Outcomes page; hashchange selects it.
      if(outcomeAt(location.hash)){ history.replaceState(null,'','#outcomes'); dispatchEvent(new Event('hashchange')); }
    }
  };
  addEventListener('popstate', (event) => {
    if (event.state?.doc && Object.hasOwn(docs, event.state.doc)) {
      depth = event.state.depth || 1;
      show(event.state.doc, event.state.label);
      return;
    }
    depth = 0;
    const pinned=outcomeAt(location.hash);
    if(pinned && Object.hasOwn(docs,pinned.key)) show(pinned.key,pinned.title);
    else if (dialog.open) dialog.close();
  });
  // A role name cut with an ellipsis shows the full name on hover; a name that fits shows no tip.
  document.addEventListener('mouseover', (event) => {
    const open = event.target.closest?.('.pool-role-open');
    const name = open?.querySelector('strong');
    if (name) open.title = name.scrollWidth > name.clientWidth ? name.textContent : '';
  });
  document.addEventListener('click', (event) => {
    const workflowToggle = event.target.closest?.('button[data-toggle-workflow-summaries]');
    if (workflowToggle) {
      const expanded = workflowToggle.getAttribute('aria-expanded') === 'true';
      workflowToggle.setAttribute('aria-expanded', String(!expanded));
      const label = expanded ? 'Show summaries' : 'Hide summaries';
      if (workflowToggle.hasAttribute('data-icon')) {
        // Inside a group's fold-open heading: toggle summaries only, not the group.
        event.preventDefault();
        workflowToggle.setAttribute('aria-label', label);
        workflowToggle.setAttribute('data-tip', label);
      } else workflowToggle.textContent = label;
      const scope = workflowToggle.closest('[data-summary-scope]');
      for (const summary of workflowToggle.closest('[data-workflow-index]').querySelectorAll('[data-workflow-summary]')) {
        if ((summary.closest('[data-summary-scope]') ?? null) === scope) summary.hidden = expanded;
      }
      return;
    }
    const knowledge=event.target.closest?.('button[data-knowledge-doc]');
    if(knowledge) { showKnowledge(knowledge); return; }
    // A click outside an open Hire, Onboard or Ask menu closes it; opening one closes the others.
    const menu=event.target.closest?.('details.hire-menu');
    for(const open of document.querySelectorAll?.('details.hire-menu[open]') ?? []) if(open!==menu) open.open=false;
    // A New hire or Start badge opens the employee with the Start guide already open.
    const startGuide = () => body.querySelector('.start-button')?.click();
    const badge = event.target.closest?.('[data-start-guide]');
    if (badge && !badge.closest('a') && event.button === 0) { startGuide(); return; }
    const anchor = event.target.closest?.('a[data-doc], a[href^="#outcome/"]');
    if (badge && anchor && event.button === 0 && Object.hasOwn(docs, anchor.dataset.doc)) {
      event.preventDefault();
      open(anchor.dataset.doc, (anchor.querySelector('strong') ?? anchor).textContent.trim());
      startGuide();
      return;
    }
    if (!anchor || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const revision=outcomeAt(anchor.getAttribute('href'));
    if(revision && Object.hasOwn(docs,revision.key)){
      event.preventDefault();
      open(revision.key,revision.title);
      return;
    }
    if (!Object.hasOwn(docs, anchor.dataset.doc)) return;
    event.preventDefault();
    open(anchor.dataset.doc, (anchor.querySelector('strong') ?? anchor).textContent.trim());
  });
  const deepLink=()=>{
    const saved=history.state;
    const item=outcomeAt(location.hash);
    if(saved?.doc && Object.hasOwn(docs,saved.doc)){
      depth=saved.depth || 1;
      show(saved.doc,saved.label);
    } else if(item && Object.hasOwn(docs,item.key)) {
      show(item.key,item.title);
    }
  };
  addEventListener('hashchange',deepLink);
  deepLink();
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
  $('reader-close').addEventListener('click', close);
}
/* eslint-enable no-undef */

export const readerScript = `(${reader})(${outcomeExports},${buildOutcomePdf},${formatDashboardDate},${playbookDisplayName},${selectDepartmentSections},${textDirection},${majorityDirection},${hasHebrew},${sessionCard},${taskLaunchLinks},${createMarkdownRenderer},${orderedPersonaWorkflows});`;
