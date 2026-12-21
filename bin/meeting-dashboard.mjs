import { departments } from './organization.mjs';
import { meetingSourceCounts, unconfiguredMeetingWorkflow } from './meetings.mjs';
import { formatDashboardDate } from './dashboard-dates.mjs';
import { hasHebrew as sharedHasHebrew, textDirection as sharedTextDirection } from './text-direction.mjs';

export function meetingTabs(mode){
  const label=mode==='tracking'?'Meeting analysis':'Meetings';
  if(mode==='disabled')return '';
  return '<nav class="activity-tabs" aria-label="Activity views"><a href="#activity">Activity</a>'+
    (mode==='disabled'?'':'<a href="#meeting-analysis">'+label+'</a>')+'</nav>';
}
export function meetingMarkup(mode){
  if(mode==='disabled')return '';
  const subnav=mode==='tracking'
    ? '<nav class="meeting-tabs" aria-label="Meeting analysis views"><a href="#meeting-analysis">Insights</a><a href="#meeting-analysis/meetings">Meetings</a></nav>'
    : '';
  return '<section id="meeting-analysis" class="band"><h1>Activity</h1>'+meetingTabs(mode)+subnav+
    '<div id="meeting-content" aria-live="polite"></div></section>';
}
export function meetingTypeLabel({metadata,sourceKey}){
  const type=metadata?.type;
  if(['video','phone','f2f','other'].includes(type)) return {video:'Video',phone:'Phone',f2f:'F2F',other:'Other'}[type];
  const lines=String(metadata?.transcript??'').split(/\r?\n/,7);
  const marker=lines.findIndex((line,i)=>i<6 && /view recording/i.test(line));
  const header=marker<0?'':lines.slice(marker,marker+2).join('\n');
  for(const candidate of [metadata?.sourceUrl,sourceKey,...(header?.match(/https?:\/\/[^\s)<>]+/gi)??[])]){
    try {
      const u=new URL(candidate);
      if(u.protocol==='https:' && !u.username && !u.password && /^(?:www\.)?fathom\.video$/.test(u.hostname) && /^\/(share|calls)\/[^/]+/.test(u.pathname)) return 'Video';
    } catch { /* Not a recording URL. */ }
  }
  return 'Other';
}
export function meetingData(records,org,taskBriefs={},workflow=unconfiguredMeetingWorkflow(records)) {
  const categories=Object.fromEntries(workflow.categories.map(({id,label})=>[id,label]));
  return JSON.stringify({records:records.map(m=>({...m,typeLabel:meetingTypeLabel(m)})),taskBriefs,
    mode:workflow.mode,categories,people:[...org.humans,...org.hires,...(org.retiredHires??[])].map(p=>({id:p.id,name:p.name})),
    teams:departments(org).map(d=>({key:d.functionKey,name:d.name}))}).replace(/[<>&]/g,c=>({'<':'\\u003c','>':'\\u003e','&':'\\u0026'}[c]));
}
export const meetingColumns = ['Created (local)','Meeting analysis','Analyzed by','Call date &amp; time (local)','Type'];

export function meetingDashboard(setupColumns, orgEvidence=meetingSourceCounts, formatDate=formatDashboardDate, columns=meetingColumns,
  textDirection=sharedTextDirection, hasHebrew=sharedHasHebrew) {
  const dataNode=document.getElementById('meeting-data');
  const root=document.getElementById('meeting-content');
  if(!dataNode || !root) return;
  const {records,categories,people,teams,taskBriefs={},mode='tracking'}=JSON.parse(dataNode.textContent);
  const tracking=mode==='tracking';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // User-written text keeps its own direction (Hebrew right to left); English output is unchanged.
  const dirAttr=v=>!hasHebrew(v)?'':textDirection(v)==='rtl'?' dir="rtl" lang="he"':' dir="ltr"';
  const iso=v=>hasHebrew(v)?'<bdi'+dirAttr(v)+'>'+esc(v)+'</bdi>':esc(v);
  const validUrl=url=>{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password;}catch{return false;}};
  const link=(url,label)=>validUrl(url)?'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>':'';
  const route=(kind,id='')=>'#meeting-analysis/'+kind+(id?'/'+encodeURIComponent(id):'');
  const title=m=>m.metadata?.title || 'CRM meeting · '+m.crm.activityId;
  const customer=m=>m.metadata?.customer || (m.crm?.customerId?'CRM customer '+m.crm.customerId:'Unknown customer');
  const customerKey=m=>m.crm?.customerId?'crm-'+m.crm.provider+'-'+m.crm.customerId:m.metadata?.customerKey || 'meeting-'+m.id;
  const label=v=>({now:'Now',next:'Next',watch:'Watch'}[v] || v);
  const priority={now:0,next:1,watch:2};
  let organization='', showWatch=true;
  function selectedItems({functionKey=organization, proposedOnly=false}={}) {
    const items=[];
    for(const m of records) for(const f of m.analysis.findings) {
      if(functionKey && f.functionKey!==functionKey)continue;
      if(proposedOnly ? f.disposition!=='proposed' || !f.proposedAction : !showWatch && f.priority==='watch')continue;
      const groupKey=f.aggregationKey
        ? (proposedOnly ? 'need:' : f.category+':need:')+f.aggregationKey
        : 'finding:'+m.id+':'+f.id;
      let group=items.find(g=>g.key===groupKey);
      if(!group){group={key:groupKey,category:f.category,title:f.title,priority:f.priority,entries:[]};items.push(group);}
      if(priority[f.priority]<priority[group.priority])group.priority=f.priority;
      group.entries.push({m,f});
    }
    if(proposedOnly){
      for(const group of items){
        const named=group.entries.find(({f})=>f.aggregationKey && f.aggregationTitle);
        if(named)group.title=named.f.aggregationTitle;
        group.evidence=orgEvidence(group.entries);
      }
    }
    return items.sort((a,b)=>priority[a.priority]-priority[b.priority] ||
      (proposedOnly ? b.evidence.companies-a.evidence.companies || b.evidence.calls-a.evidence.calls : 0) ||
      a.title.localeCompare(b.title));
  }
  function action(g, {orgAction=false}={}) {
    const functions = new Map();
    const companies = new Map();
    if(orgAction){
      for(const {m,f} of g.entries){
        const tag = f.customerFunction;
        if(tag && !functions.has(tag.toLowerCase())) functions.set(tag.toLowerCase(),tag);
        const company = m.metadata?.customer?.trim();
        if(company && !companies.has(company.toLowerCase())) companies.set(company.toLowerCase(), company);
      }
    }
    const evidence = orgAction ? orgEvidence(g.entries) : null;
    const counts = evidence
      ? '<small class="action-source">'+evidence.companies+(evidence.companies===1?' company':' companies')+' · '+
        evidence.calls+(evidence.calls===1?' call':' calls')+'</small>'
      : '';
    const review = evidence?.recurrence
      ? '<small class="action-priority-review">Review priority · '+evidence.recurrence+'</small>'
      : '';
    const source = companies.size
      ? '<small class="action-source">Source: '+iso([...companies.values()].join(' · '))+'</small>'
      : '';
    const functionLabel = functions.size
      ? '<small class="action-customer-function">Customer function: '+iso([...functions.values()].join(' · '))+'</small>'
      : '';
    const target=f=>{const t=f.target?.crm || f.target;return [t?.person,t?.company].filter(Boolean).join(' · ') || 'Target unknown';};
    const followUp=f=>f.disposition==='proposed' && (f.humanFollowUp ?? (f.target!=null));
    const proposed=g.entries.filter(({f})=>followUp(f));
    const targets=proposed.map(({f})=>'<small class="follow-target">'+
      (g.entries.length>1?iso(f.title)+' · ':'')+iso(target(f))+
      (f.target?.intermediary?' · via '+iso(f.target.intermediary):'')+
      (g.entries.length>1?' · '+label(f.priority):'')+'</small>').join('');
    return '<details class="meeting-action"><summary><span class="meeting-action-title">'+iso(g.title)+counts+source+functionLabel+review+targets+'</span><span class="meeting-priority '+g.priority+'">'+label(g.priority)+'</span></summary><div class="meeting-evidence">'+g.entries.map(({m,f})=>{
      const owner=people.find(p=>p.id===f.ownerId)?.name || 'Owner not assigned';
      const entryFunction=orgAction && g.entries.length>1 && f.customerFunction
        ? '<p><strong>Customer function:</strong> '+iso(f.customerFunction)+'</p>' : '';
      return entryFunction+(followUp(f)?'<p><strong>Target:</strong> '+iso(target(f))+(f.target?.intermediary?' · Ask '+iso(f.target.intermediary):'')+' '+link(f.target?.crm?.url,'Verified CRM target')+'</p>':'')+'<p'+dirAttr(f.title)+'><strong>'+esc(f.title)+'</strong></p><p><strong>'+esc(f.origin.replaceAll('-',' '))+'</strong> · '+esc(f.disposition==='proposed'?'Proposed':f.disposition==='learning'?'Retained learning':'No action')+' · '+iso(owner)+'</p><p'+dirAttr(f.summary)+'>'+esc(f.summary)+'</p><p'+dirAttr(f.implication)+'>'+esc(f.implication)+'</p>'+(f.proposedAction?'<p><strong>Proposed action:</strong> '+iso(f.proposedAction)+'</p>':'')+'<p><strong>Priority:</strong> '+label(f.priority)+' · '+iso(f.priorityReason)+'</p>'+(f.noActionReason?'<p'+dirAttr(f.noActionReason)+'>'+esc(f.noActionReason)+'</p>':'')+f.evidence.map(e=>'<blockquote'+dirAttr(e.text)+'>'+esc(e.text)+'<br><small>'+iso(e.locator)+' · '+iso(e.attribution)+' · '+esc(e.strength)+' · '+(e.verbatim?'Quote':'Paraphrase')+'</small></blockquote>').join('')+'<p><a href="'+route('meeting',m.id)+'">'+iso(title(m))+'</a> · <a href="'+route('customer',customerKey(m))+'">'+iso(customer(m))+'</a></p>'+(f.destination?'<p>'+link(f.destination.url,f.destination.label)+' · Status owned by destination</p>':'');
    }).join('')+'</div></details>';
  }
  function controls(){return '<div class="meeting-controls"><label>Department <select data-meeting-filter="organization"><option value="">All departments</option>'+teams.map(t=>'<option value="'+esc(t.key)+'"'+(organization===t.key?' selected':'')+'>'+esc(t.name)+'</option>').join('')+'</select></label><label><input type="checkbox" data-meeting-filter="watch"'+(showWatch?' checked':'')+'> Include Watch</label></div>';}
  function formatIcon(label){
    const type=['Video','Phone','F2F'].includes(label)?label:'Other';
    return '<span class="meeting-type-icon" role="img" title="'+type+'" aria-label="Meeting type: '+type+'"><svg aria-hidden="true" viewBox="0 0 24 24"><use href="#format-'+type+'"/></svg></span>';
  }
  const createdAt = meeting => meeting.recordMetadata?.createdAt ??
    (meeting.revision===1 ? meeting.updatedAt : meeting.history?.find(item=>item.revision===1)?.updatedAt);
  function meetingTable(list){
    const rows=list.map(m=>{
      const value=createdAt(m);
      return {m,created:formatDate(value),stamp:Date.parse(value)};
    });
    rows.sort((a,b)=>(Number.isFinite(b.stamp)?b.stamp:-Infinity)-(Number.isFinite(a.stamp)?a.stamp:-Infinity) ||
      (b.m.metadata?.date||'').localeCompare(a.m.metadata?.date||'') ||
      (b.m.metadata?.startTime||'').localeCompare(a.m.metadata?.startTime||'') ||
      a.m.id.localeCompare(b.m.id));
    const headers=columns.map((name,i)=>'<th scope="col"'+(i===0?' aria-sort="descending" data-sort="number"':'')+
      '><button type="button">'+name+'</button></th>').join('');
    return '<div class="analysis-scroll"><table class="aligned-meetings" aria-label="Meeting analyses"><thead><tr>'+headers+
      '</tr></thead><tbody>'+rows.map(({m,created,stamp})=>{
      const analyst=people.find(p=>p.id===m.contributorId)?.name || 'Not recorded';
      const company=m.metadata?.customer, name=title(m)+(company && !title(m).toLowerCase().includes(company.toLowerCase())?' · '+company:'');
      const callDate=[m.metadata?.date,m.metadata?.startTime].filter(Boolean).join(' ');
      const createdCell=created?'<time datetime="'+created.datetime+'">'+esc(created.label)+'</time>':'&mdash;';
      return '<tr><td data-value="'+(Number.isFinite(stamp)?stamp:'')+'">'+createdCell+
        '</td><td><a title="'+esc(name)+'" href="'+route('meeting',m.id)+'">'+iso(name)+'</a></td><td title="'+esc(analyst)+'">'+iso(analyst)+
        '</td><td data-value="'+esc(m.metadata?.date?callDate:'')+'">'+esc([m.metadata?.date||m.metadata?.dateText||'Unknown',m.metadata?.startTime].filter(Boolean).join(' '))+
        '</td><td data-value="'+esc(m.typeLabel)+'">'+formatIcon(m.typeLabel)+'</td></tr>';
    }).join('')+'</tbody></table></div>';
  }
  function detail(m){
    const meta=m.metadata;
    const logged=formatDate(createdAt(m));
    const loggedField=logged ? '<div><dt>Logged</dt><dd><time datetime="'+logged.datetime+'">'+esc(logged.label)+'</time></dd></div>' : '';
    const briefLink=m.taskId && Object.hasOwn(taskBriefs,m.taskId)
      ? '<a href="../work/'+encodeURIComponent(m.taskId)+'/brief.md" data-doc="'+esc(taskBriefs[m.taskId])+'">Open task brief</a>'
      : 'Task brief unavailable';
    const attendees=arr=>arr?.length?arr.map(a=>iso(a.name)+(a.role?' · '+iso(a.role):'')).join('<br>'):'Unknown';
    return '<a href="'+route('meetings')+'">← Meetings</a><h2'+dirAttr(title(m))+'>'+esc(title(m))+'</h2><a href="'+route('customer',customerKey(m))+'">'+iso(customer(m))+'</a><dl class="meeting-meta"><div><dt>Date</dt><dd>'+esc(meta?.date||meta?.dateText||'Unknown')+'</dd></div><div><dt>Time</dt><dd>'+esc(meta?.startTime?meta.startTime+' '+meta.timezone:'Unknown')+'</dd></div>'+loggedField+'<div><dt>Type / duration</dt><dd>'+formatIcon(m.typeLabel)+' · '+esc(meta?.durationMinutes?meta.durationMinutes+' minutes':'Unknown duration')+'</dd></div><div><dt>Record source</dt><dd>'+esc(m.authority==='local'?'Local':m.fetchedAt?'CRM snapshot · '+m.fetchedAt:'CRM unavailable; follow original link')+'</dd></div><div><dt>Customer attendees</dt><dd>'+attendees(meta?.customerAttendees)+'</dd></div><div><dt>Early attendees</dt><dd>'+attendees(meta?.earlyAttendees)+'</dd></div></dl><div class="meeting-controls">'+link(meta?.sourceUrl,'Recording / source')+' '+link(m.crm?.activityUrl,'Open CRM activity')+'</div>'+(meta?.notes?'<h3>Call log</h3><p class="meeting-pre"'+dirAttr(meta.notes)+'>'+esc(meta.notes)+'</p>':'<p class="empty">No local meeting notes'+(m.authority==='crm'?'; CRM owns this record':'')+'.</p>')+(meta?.transcript?'<details><summary>Transcript</summary><p class="meeting-pre"'+dirAttr(meta.transcript)+'>'+esc(meta.transcript)+'</p></details>':'')+'<h3>Analysis</h3><p'+dirAttr(m.analysis.summary)+'>'+esc(m.analysis.summary)+'</p>'+(tracking && m.analysis.coverageChecked
      ? '<div class="meeting-grid">'+Object.entries(categories).map(([key,name])=>{
        const findings=m.analysis.findings.filter(f=>f.category===key);
        const note=Object.hasOwn(m.analysis.categoryNotes,key) ? m.analysis.categoryNotes[key] : null;
        if(!findings.length && !note)return '';
        return '<section class="meeting-card"><h3>'+iso(name)+'</h3>'+
          findings.map(f=>action({title:f.title,priority:f.priority,entries:[{m,f}]})).join('')+
          (note?'<p class="empty"'+dirAttr(note)+'>'+esc(note)+'</p>':'')+'</section>';
      }).join('')+'</div><details><summary>Coverage check</summary><p'+dirAttr(m.analysis.coverageNotes)+'>'+esc(m.analysis.coverageNotes)+'</p></details>'
      : '')+(m.taskId?'<p>Analysis task: '+briefLink+' · <a href="#tasks">Tasks</a></p>':'');
  }
  function render(navigation=false){
    const hash=location.hash;
    const active=hash.startsWith('#meeting-analysis');
    document.body.classList.toggle('meeting-view',active);
    document.body.classList.toggle('activity-tasks-view',false);
    if(!active)return;
    let parts;try{parts=hash.split('/').slice(1).map(decodeURIComponent);}catch{root.textContent='Invalid meeting link';return;}
    const [kind,id]=parts;
    document.querySelectorAll('.meeting-tabs a').forEach(a=>a.setAttribute('aria-current',((!kind||kind==='category'||kind==='organization')?a.hash==='#meeting-analysis':a.hash.endsWith('/meetings'))?'page':'false'));
    if(navigation && kind==='organization') organization=teams.some(t=>t.key===id)?id:'';
    if(kind==='meeting') {const m=records.find(m=>m.id===id);root.innerHTML=m?detail(m):'<p>Meeting not found.</p>';return;}
    if(kind==='customer') {const list=records.filter(m=>customerKey(m)===id);root.innerHTML=list.length?'<a href="'+route('meetings')+'">← Meetings</a><h2'+dirAttr(customer(list[0]))+'>'+esc(customer(list[0]))+'</h2>'+link(list[0].crm?.customerUrl,'Open customer in CRM')+'<p class="empty">'+(list[0].authority==='local'?'Local meeting history; not a separate CRM profile.':'Customer details are owned by CRM.')+'</p>'+meetingTable(list):'<p>Customer not found.</p>';setupColumns?.();return;}
    if(kind==='meetings' || !tracking){root.innerHTML='<h2>Meetings</h2>'+(records.length?meetingTable(records):'<p class="empty">No meetings saved yet.</p>');setupColumns?.();return;}
    if(kind==='category') {if(!Object.hasOwn(categories,id)){root.textContent='Category not found.';return;}const list=selectedItems().filter(g=>g.category===id);root.innerHTML='<a href="#meeting-analysis">← All categories</a><h2'+dirAttr(categories[id])+'>'+esc(categories[id])+'</h2>'+controls()+(list.length?list.map(item=>action(item)).join(''):'<p class="empty">No matching findings.</p>');return;}
    root.innerHTML='<div class="heading"><h2>Insights</h2><small>'+records.length+' meetings · proposed priorities</small></div>'+controls()+'<div class="meeting-grid">'+Object.entries(categories).map(([key,name])=>{const list=selectedItems().filter(g=>g.category===key);return '<section class="meeting-card"><h3>'+iso(name)+'</h3>'+list.slice(0,3).map(item=>action(item)).join('')+(list.length?'<a class="meeting-all" href="'+route('category',key)+'">View all ('+list.length+') →</a>':'<p class="empty">No findings yet.</p>')+'</section>';}).join('')+'</div>';
  }
  root.addEventListener('change',e=>{if(e.target.dataset.meetingFilter==='organization')organization=e.target.value;else if(e.target.dataset.meetingFilter==='watch')showWatch=e.target.checked;else return;render();});
  // Tab navigation changes content in place; native fragment scrolling would move the header.
  document.querySelectorAll('.activity-tabs a, .meeting-tabs a').forEach(a=>a.addEventListener('click',e=>{
    if(e.button!==0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)return;
    e.preventDefault();
    if(location.hash===a.hash)return;
    const top=a.closest('nav').getBoundingClientRect().top;
    const secondary=a.closest('nav').classList.contains('meeting-tabs');
    const oldURL=location.href;
    history.pushState(null,'',a.hash);
    window.dispatchEvent(new HashChangeEvent('hashchange',{oldURL,newURL:location.href}));
    const section=['#activity','#tasks'].includes(a.hash)?a.hash:'#meeting-analysis';
    const target=document.querySelector(section+(secondary?' .meeting-tabs':' .activity-tabs'));
    target.querySelector('a[aria-current="page"]')?.focus({preventScroll:true});
    window.scrollBy({top:target.getBoundingClientRect().top-top,behavior:'instant'});
  }));
  for(const panel of tracking ? document.querySelectorAll('[data-org-actions]') : []){
    const options={functionKey:panel.dataset.orgActions, proposedOnly:true};
    const items=selectedItems(options);
    if(!items.length)continue;
    const functions=new Map();
    for(const item of items) for(const {f} of item.entries){
      const tag=f.customerFunction;
      if(tag && !functions.has(tag.toLowerCase())) functions.set(tag.toLowerCase(),tag);
    }
    function orgRows(groups){
      const rows=groups.map(item=>action(item,{orgAction:true}));
      const remaining=rows.slice(3).join('');
      return rows.slice(0,3).join('')+(remaining
        ? '<details class="team-actions-more"><summary>View all ('+groups.length+')</summary>'+remaining+'</details>'
        : '');
    }
    const hasRecurring=items.some(item=>orgEvidence(item.entries).recurrence);
    if(!functions.size && !hasRecurring){
      panel.innerHTML=orgRows(items);
      continue;
    }
    const choices=[...functions].sort(([,a],[,b])=>a.localeCompare(b));
    const functionFilter=functions.size ? '<label>Customer function <select data-customer-function-filter>'+
      '<option value="">All</option>'+choices.map(([key,name])=>'<option value="'+esc(key)+'">'+esc(name)+'</option>').join('')+
      '</select></label>' : '';
    const reviewFilter=hasRecurring ? '<label><input type="checkbox" data-priority-review-filter> Review priority</label>' : '';
    panel.innerHTML='<div class="meeting-controls org-action-filter">'+functionFilter+reviewFilter+
      '</div><div data-org-action-rows></div>';
    const results=panel.querySelector('[data-org-action-rows]');
    const functionControl=panel.querySelector('[data-customer-function-filter]');
    const reviewControl=panel.querySelector('[data-priority-review-filter]');
    function renderOrgRows(){
      const tag=functionControl?.value;
      const groups=items.flatMap(item=>{
        const entries=tag ? item.entries.filter(({f})=>f.customerFunction?.toLowerCase()===tag) : item.entries;
        if(!entries.length || (reviewControl?.checked && !orgEvidence(entries).recurrence))return [];
        return [{...item,entries}];
      });
      results.innerHTML=orgRows(groups) || '<p class="empty">No matching action items.</p>';
    }
    functionControl?.addEventListener('change',renderOrgRows);
    reviewControl?.addEventListener('change',renderOrgRows);
    renderOrgRows();
  }
  window.addEventListener('hashchange',()=>render(true));render(true);
}
function setupMeetingColumns(){
  const root=document.getElementById('meeting-content'), table=root.querySelector('.aligned-meetings');
  if(!table)return;
  const menu=document.getElementById('meeting-column-picker').content.firstElementChild.cloneNode(true);
  const heading=root.querySelector('h2');
  const bar=document.createElement('div');bar.className='meeting-table-heading';heading.before(bar);bar.append(menu,heading);
  for(const th of table.rows[0].cells){
    const grip=document.createElement('span');
    grip.className='resize-column';grip.tabIndex=0;grip.setAttribute('role','separator');
    grip.setAttribute('aria-label','Resize '+th.textContent);grip.setAttribute('aria-orientation','vertical');
    grip.setAttribute('aria-valuemin','80');grip.setAttribute('aria-valuemax','1000');
    grip.title='Drag to resize; double-click to reset';th.append(grip);
  }
  initializeColumns(menu,table,initializeSort(table));
}
export const meetingScript=`(${meetingDashboard})(${setupMeetingColumns},${meetingSourceCounts},${formatDashboardDate},${JSON.stringify(meetingColumns)},${sharedTextDirection},${sharedHasHebrew});`;
export const meetingStyle=`
.meeting-type-icon{display:inline-flex;flex:none;color:var(--muted)}.meeting-type-icon svg{width:17px;height:17px}.aligned-meetings th:last-child{width:4.3rem}.activity-ledger{display:none}body.activity-tasks-view #tasks .activity-ledger,body:has(#tasks:target) #tasks .activity-ledger{display:block}
body.activity-tasks-view #tasks .activity-stage,body:has(#tasks:target) #tasks .activity-stage{display:none}
.task-toolbar{display:flex;align-items:center;justify-content:flex-start;gap:8px}.task-toolbar .activity-source{margin:0}.task-toolbar .column-settings{display:none;position:relative}.activity-tasks-view .task-toolbar .column-settings,body:has(#tasks:target) .task-toolbar .column-settings{display:block}
.column-settings summary{display:grid;place-items:center;width:32px;height:32px;cursor:pointer;border-radius:4px;color:var(--muted);list-style:none}.column-settings summary::-webkit-details-marker{display:none}.column-settings summary:hover,.column-settings[open] summary{background:#edf0f4}.column-options{position:absolute;left:0;top:100%;z-index:5;min-width:11rem;padding:6px;background:white;border:1px solid var(--line);border-radius:6px;box-shadow:0 4px 16px #0002}.column-options label{display:flex;gap:8px;align-items:center;padding:5px;white-space:nowrap;cursor:pointer}
.meeting-table-heading{display:flex;align-items:center;gap:8px}.meeting-table-heading .column-settings{position:relative;font:normal .9rem system-ui}.column-option{display:flex;align-items:center}.column-option label{flex:1}.column-option button{border:0;background:none;color:inherit;padding:5px;cursor:pointer}.column-option button:disabled{opacity:.25;cursor:default}.column-reset{display:block;width:100%;border:0;border-top:1px solid var(--line);margin-top:4px;padding:7px 5px;background:none;color:var(--accent);text-align:left;cursor:pointer}.column-reset:hover{text-decoration:underline}.aligned-meetings [hidden],.aligned-tasks [hidden]{display:none!important}.aligned-meetings th,.aligned-tasks th{position:relative}.resize-column{position:absolute;inset:0 0 0 auto;width:12px;cursor:col-resize;touch-action:none;user-select:none}.resize-column::after{content:"";position:absolute;right:3px;top:22%;bottom:22%;border-right:2px solid #a7afbd}.resize-column:hover::after,.resize-column:focus-visible::after{border-color:var(--te-color-link)}
.activity-ledger,.analysis-scroll{max-width:none}.analysis-scroll,.activity-ledger .task-scroll{overflow-x:auto}
.activity-ledger .aligned-tasks,.aligned-meetings{width:100%;min-width:32rem;table-layout:fixed;border-collapse:collapse;background:white}
.aligned-meetings :is(th,td),.activity-ledger .aligned-tasks :is(th,td){text-align:left;vertical-align:middle;padding:8px 10px;border-bottom:1px solid var(--line);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.aligned-meetings th{font-weight:550;color:var(--muted);background:var(--te-color-panel-subtle)}.aligned-meetings th:first-child{width:55%}.aligned-meetings th:nth-child(2){width:23%}
.aligned-meetings td:first-child a,.row-title>a{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}



.activity-ledger .aligned-tasks th button{padding-left:0}.row-title>.primary{min-width:0}.task-playbook{display:flex;align-items:center;gap:6px}.task-playbook-label{min-width:0;overflow:hidden;text-overflow:ellipsis}

@media(max-width:550px){#meeting-analysis .aligned-meetings{min-width:34rem}.aligned-meetings th:first-child{width:45%}.aligned-meetings th:nth-child(2){width:24%}.aligned-meetings :is(th,td),.activity-ledger .aligned-tasks :is(th,td){padding:8px 4px}.aligned-tasks th:first-child{width:39%}.aligned-tasks th:nth-child(2){width:23%}}
.activity-entry{min-width:0}.task-meeting-link{display:block;font-size:12px;margin:6px 12px}#meeting-analysis{display:none}.meeting-view main>section{display:none!important}.meeting-view main>#meeting-analysis{display:block!important}
.activity-tasks-view #tasks,.meeting-view #meeting-analysis{min-height:100vh}
.activity-tasks-view main>section{display:none!important}.activity-tasks-view main>#tasks{display:block!important}body.activity-tasks-view #tasks .task-scroll,body.activity-tasks-view #tasks .task-empty{display:block}body.activity-tasks-view #tasks .all-activity{display:none}
.activity-tabs{display:flex;gap:24px;border-bottom:1px solid var(--line);margin:16px 0 24px}.activity-tabs a{padding:10px 2px;min-height:44px;border-radius:0;border-bottom:3px solid transparent;color:var(--muted);font-size:1rem;text-decoration:none;background:transparent}.activity-tabs a:hover{background:transparent;color:var(--te-color-text)}.activity-tabs a[aria-current=page]{background:transparent;color:var(--te-color-text);border-bottom-color:var(--purple);font-weight:600}
.meeting-tabs{display:flex;gap:4px;width:fit-content;padding:4px;border:1px solid var(--line);border-radius:9px;background:#eceef3;margin:0 0 24px}.meeting-tabs a{justify-content:center;padding:6px 16px;min-height:36px;border-radius:6px;font-size:.9rem;color:var(--muted);text-decoration:none}.meeting-tabs a[aria-current=page]{background:var(--te-color-panel);color:var(--te-color-purple-ink);box-shadow:0 1px 3px #272a2f1a;font-weight:600}.meeting-tabs a:hover{background:#ffffff99}.activity-tabs a:focus-visible,.meeting-tabs a:focus-visible{outline:2px solid var(--purple);outline-offset:3px}
#tasks>.activity-tabs,#tasks>.activity-title{display:none}#tasks:target>.activity-tabs,body.activity-tasks-view #tasks>.activity-tabs{display:flex}#tasks:target>.activity-title,body.activity-tasks-view #tasks>.activity-title{display:block}
.meeting-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start;margin:16px 0}.meeting-card{padding:16px;background:var(--te-color-panel);border:1px solid var(--line);border-radius:10px}.meeting-card h3{font-size:.86rem;color:var(--muted)}
.meeting-action{padding:12px 0;border-bottom:1px solid var(--line)}.meeting-action summary{display:flex;gap:10px;align-items:start;cursor:pointer;list-style:none}.meeting-action summary::-webkit-details-marker{display:none}.meeting-action summary:after{content:'+';color:var(--accent)}.meeting-action[open] summary:after{content:'−'}.meeting-action-title{display:block;flex:1;min-width:0;font-size:14px;font-weight:550;color:var(--te-color-text);overflow-wrap:anywhere}.meeting-priority{padding:2px 6px;border-radius:4px;background:var(--te-color-panel-subtle);font-size:11px;white-space:nowrap}.meeting-priority.now{background:#fff0e8;color:#84391b}.meeting-priority.watch{background:#f0ecff;color:var(--te-color-link)}.meeting-evidence{font-size:13px;padding-top:8px;overflow-wrap:anywhere}.meeting-evidence p{margin:8px 0}.meeting-evidence blockquote{margin:12px 0;padding-inline-start:12px;border-inline-start:2px solid var(--line)}.meeting-all{display:inline-block;margin-top:12px;font-size:12px}
.org-action-filter.meeting-controls{margin:0 0 6px}.action-priority-review,.action-customer-function,.action-source,.follow-target{display:block;color:var(--muted);font-weight:400;margin-top:3px}.action-priority-review{color:var(--accent)}.meeting-controls{display:flex;align-items:center;gap:16px;flex-wrap:wrap;margin:16px 0;font-size:13px}.meeting-controls select{font:inherit;padding:6px;border:1px solid var(--line);border-radius:5px;background:var(--te-color-panel)}.meeting-list-row{display:flex;justify-content:space-between;align-items:start;gap:16px;padding:18px;background:var(--te-color-panel);border:1px solid var(--line);border-radius:10px;margin-top:12px}.meeting-list-row p,.meeting-list-row small{font-size:12px;color:var(--muted);margin-top:5px}.meeting-title{font-weight:550}.meeting-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:20px 0}.meeting-meta dt{font-size:12px;color:var(--muted)}.meeting-meta dd{margin:4px 0}.meeting-pre{white-space:pre-wrap;overflow-wrap:anywhere}#meeting-content>h2{margin:18px 0 10px}#meeting-content>h3{margin:20px 0 10px}@media(max-width:700px){.meeting-grid,.meeting-meta{grid-template-columns:1fr}.meeting-list-row{flex-direction:column}}
`;
