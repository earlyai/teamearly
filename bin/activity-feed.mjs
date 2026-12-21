import {activityColumns} from './activity-columns.mjs';
import {taskSessionHistory,taskLaunchLinks} from './task-sessions.mjs';
import { normalizeWorkspaceTimeZone } from './dashboard-dates.mjs';
import { hasHebrew, textDirection } from './text-direction.mjs';

// Approvals use their recorded decision time. Step metadata is the save time,
// not a claim about when the person actually finished or whether they are online.
export function savedActivity(tasks, actors, teams, outcomeLink, outcomeActors=()=>[]) {
  const events=[];
  const add=(eventKey, stamp, actorIds, department, verb, title, taskId, href, reviewerId)=>{
    if(!/^\d{4}-\d{2}-\d{2}T/.test(stamp ?? '') || !Number.isFinite(Date.parse(stamp)))return;
    const people=[...new Set(actorIds)].filter(id=>actors.get(id)?.name);
    const names=people.map(id=>actors.get(id).name);
    const reviewer=reviewerId===undefined?undefined:actors.get(reviewerId)?.name ?? 'Not recorded';
    events.push({id:JSON.stringify([taskId,...eventKey]),stamp,names,actorIds:people,department,verb,title,taskId,href,reviewer});
  };
  for(const task of tasks){
    const work=(task.steps ?? []).filter(step=>step.kind!=='review');
    const departmentOf=ids=>{const departments=[...new Map(ids.map(id=>teams.get(actors.get(id)?.teamId)).filter(Boolean).map(team=>[team.functionKey,team])).values()];return departments.length===1?departments[0]:departments.length?{functionKey:'__cross',name:'Cross-department'}:undefined;};
    add(['plan'],task.planApprovedAt,[task.planApprovedBy],departmentOf([task.planApprovedBy]),
      task.planApproval==='request'?'Approved with the request':'Plan approved',task.title,task.id);
    for(const step of work){
      if(step.status!=='done' || step.recordMetadata?.dateSources?.updatedAt==='file-metadata' ||
          !step.actualContributorIds?.length)continue;
      add(['step',step.id],step.recordMetadata?.updatedAt,step.actualContributorIds,departmentOf(step.actualContributorIds),
        'Step marked done',step.title || task.title,task.id);
    }
    for(const approval of task.approvals ?? []){
      if(approval.decision!=='approved')continue;
      const contributors=outcomeActors(approval);
      add(['outcome',approval.outputId,approval.revisionId],approval.decidedAt,contributors,departmentOf(contributors),
        'Outcome approved',task.title,task.id,outcomeLink(approval),approval.approverId ?? null);
    }
  }
  return events.sort((a,b)=>Date.parse(b.stamp)-Date.parse(a.stamp));
}

// Derive a task view without changing task states or outcome records. Resolve only
// revisions named by this task; a later task must never replace its contribution.
export function activityTasks(tasks, actors, teams, aiIds, revisionIndex, events) {
  const byTask=new Map();
  for(const event of events){
    if(!byTask.has(event.taskId))byTask.set(event.taskId,[]);
    byTask.get(event.taskId).push(event);
  }
  const validDate=value=>typeof value==='string' && Number.isFinite(Date.parse(value))?value:null;
  const person=id=>actors.has(id)?{id,name:actors.get(id).name}:{name:''};
  return tasks.map(task=>{
    const history=byTask.get(task.id) || [];
    const work=(task.steps || []).filter(step=>step.kind!=='review');
    const contributors=[...new Set(work.flatMap(step=>step.actualContributorIds || []).filter(Boolean))];
    const departments=[...new Set(contributors
      .map(id=>teams.get(actors.get(id)?.teamId)?.functionKey).filter(Boolean))];
    if(departments.length>1)departments.push('__cross');
    const refs=new Map();
    for(const step of work)for(const ref of step.produced || []){
      if(!refs.has(ref.outputId))refs.set(ref.outputId,new Set());
      refs.get(ref.outputId).add(ref.revisionId);
    }
    const outcomes=[];
    for(const [outputId,ids] of refs){
      // Saved revision IDs are vN. Index order can mix drafts and approvals.
      const items=revisionIndex[outputId]?.items || [];
      const latest=[...ids].sort((a,b)=>b.localeCompare(a,undefined,{numeric:true}))[0];
      const item=items.find(item=>item.id===latest);
      if(!item)outcomes.push({title:'Unavailable outcome',revisionId:latest});
      else if(!item.working)outcomes.push({title:item.title,revisionId:item.id,
        href:'#outcome/'+encodeURIComponent(outputId)+'/'+encodeURIComponent(item.id)});
    }
    const stamps=[task.recordMetadata?.updatedAt,task.recordMetadata?.createdAt,task.planApprovedAt,
      ...(task.feedback || []).map(f=>f.recordedAt),...history.map(e=>e.stamp)]
      .filter(value=>typeof value==='string' && Number.isFinite(Date.parse(value)));
    const stamp=stamps.sort((a,b)=>Date.parse(b)-Date.parse(a))[0] || null;
    return {id:task.id,title:task.title,stamp,created:validDate(task.recordMetadata?.createdAt),completed:task.status==='completed'?validDate(task.completedAt):null,steps:{done:(task.steps||[]).filter(s=>s.status==='done').length,total:(task.steps||[]).length},approvedBy:[...new Set((task.approvals||[]).filter(a=>a.decision==='approved').map(a=>person(a.approverId).name).filter(Boolean))],departmentNames:[...new Set(contributors.map(id=>teams.get(actors.get(id)?.teamId)?.name).filter(Boolean))],workflows:[],status:task.status,owner:task.ownerId?person(task.ownerId):null,
      colleagues:contributors.filter(id=>aiIds.has(id)).map(person),departments,outcomes,sessions:taskSessionHistory(task),latest:history[0] || null};
  });
}

export function weeklyDepartments(events, timeZone, refreshedAt) {
  const calendar=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const ordinal=value=>{
    const parts=Object.fromEntries(calendar.formatToParts(new Date(value)).map(p=>[p.type,p.value]));
    return Date.UTC(Number(parts.year),Number(parts.month)-1,Number(parts.day))/86400000;
  };
  const end=ordinal(refreshedAt), counts=new Map();
  for(const event of events){
    const age=end-ordinal(event.stamp);
    if(age<0 || age>6)continue;
    const key=event.department?.functionKey || (event.department?.name==='Cross-department'?'__cross':'__unknown');
    if(!counts.has(key))counts.set(key,{key,name:event.department?.name || 'Not recorded',count:0});
    counts.get(key).count++;
  }
  return [...counts.values()].sort((a,b)=>b.count-a.count || a.name.localeCompare(b.name));
}

export function activityFeedMarkup(tabs) {
  return '<section class="band" id="activity"><h1>Activity</h1>'+tabs+
    '<div class="feed-toolbar"><div class="feed-filters"><details id="feed-department-picker"><summary id="feed-department-label">Departments</summary><div class="feed-department-menu"><input id="feed-department-search" type="search" placeholder="Find department" aria-label="Find department"><div class="feed-department-actions"><button id="feed-all" type="button">All</button><button id="feed-none" type="button">None</button><small>Events · past 7 days</small></div><div id="feed-departments"></div></div></details>'+
    '<input id="feed-search" type="search" placeholder="Search tasks" aria-label="Search tasks">'+
    '<span class="feed-stale-control"><label class="feed-idle-filter"><input type="checkbox" id="feed-idle"> Stale</label><span class="feed-stale-info" tabindex="0" role="img" aria-label="No activity for 3 days">ⓘ<span class="feed-stale-tip" aria-hidden="true">No activity for 3 days</span></span></span><span class="feed-status-select"><select id="feed-status" aria-label="Filter task status"><option value="all">All tasks</option><option value="in-progress">In progress</option><option value="completed">Completed</option></select><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path d="m4 6 4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></span></div></div>'+
    '<div class="feed-table-heading"><span class="feed-table-controls"><details id="feed-columns" class="column-settings"><summary aria-label="Choose Activity columns" title="Choose columns"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16"/></svg></summary><div class="column-options"></div></details><span id="feed-count" role="status"></span></span></div>'+
    '<div id="feed-items" role="region" aria-label="Task activity" tabindex="0"><table class="feed-table"><thead><tr>'+
    '<th scope="col" id="feed-date-heading" aria-sort="descending"><button type="button" id="feed-sort">Last activity <span id="feed-sort-arrow" aria-hidden="true">↓</span></button></th>'+
    '<th scope="col">Owner</th><th scope="col">AI colleagues</th><th scope="col">Task</th><th scope="col">Status</th><th scope="col">Outcomes</th>'+
    '</tr></thead><tbody id="feed-rows"></tbody></table></div><p id="feed-empty" class="empty" hidden>No matching tasks.</p>'+
    '<button type="button" id="feed-more" hidden>Show more tasks</button></section>';
}

export function activityFeedData(events, company, portraitKeys, tasks=[], refreshedAt=new Date().toISOString()){
  const timeZone=normalizeWorkspaceTimeZone(company.timeZone) || 'UTC';
  return {events,company:company.id,timeZone,portraitKeys,tasks};
}

function renderActivityFeed(textDirection, hasHebrew, weeklyDepartments, taskLaunchLinks, activityColumns){
  const data=document.getElementById('activity-feed-data');
  if(!data)return;
  const {tasks=[],events=[],timeZone,portraitKeys,company,departmentOptions=[]}=JSON.parse(data.textContent);
  const refreshedAt=new Date().toISOString(),departments=weeklyDepartments(events,timeZone,refreshedAt);
  const $=id=>document.getElementById(id);
  const list=$('feed-rows'), more=$('feed-more');
  const profiles=JSON.parse($('persona-index')?.dataset.profiles || '{}');
  const day=new Intl.DateTimeFormat('en-GB',{timeZone,day:'2-digit',month:'2-digit',year:'numeric'});
  const dateLabel=stamp=>{if(!Number.isFinite(Date.parse(stamp)))return '';const parts=Object.fromEntries(day.formatToParts(new Date(stamp)).map(p=>[p.type,p.value]));return parts.year+'-'+parts.month+'-'+parts.day+' '+time.format(new Date(stamp));};
  const time=new Intl.DateTimeFormat('en-GB',{timeZone,hour:'2-digit',minute:'2-digit',hour12:false});
  const choices=new Map(departmentOptions.map(d=>[d.key,{...d,count:0}]));
  for(const d of departments)choices.set(d.key,d);
  for(const task of tasks)for(const key of task.departments)if(!choices.has(key))choices.set(key,{key,name:key==='__cross'?'Cross-department':key,count:0});
  if(tasks.some(t=>!t.departments.length)&&!choices.has('__unknown'))choices.set('__unknown',{key:'__unknown',name:'Not recorded',count:0});
  const selected=new Set(choices.keys());
  let limit=25;
  const columns=activityColumns(document.querySelector('.feed-table'),$('feed-columns'),company,()=>{limit=25;render();});
  const element=(tag,text,className)=>{
    const node=document.createElement(tag);
    if(text)node.textContent=text;
    if(className)node.className=className;
    return node;
  };
  const userText=(tag,text,className)=>{
    const node=element(tag,'',className);
    if(hasHebrew(text)){
      const inner=element('bdi',text), rtl=textDirection(text)==='rtl';
      inner.setAttribute('dir',rtl?'rtl':'ltr');if(rtl)inner.setAttribute('lang','he');node.append(inner);
    }else node.textContent=text;
    return node;
  };
  const person=p=>{
    const node=element('span','','feed-person');
    if(!p){node.textContent='';return node;}
    const initials=p.name.replace(/^a\//i,'').trim().split(/\s+/).slice(0,2).map(part=>[...part][0]).join('').toUpperCase();
    const avatar=element('span',initials,'feed-avatar');avatar.setAttribute('aria-hidden','true');
    const image=profiles[portraitKeys?.[p.id]]?.avatar;
    if(image){const img=element('img');img.alt='';img.src=image;avatar.replaceChildren(img);}
    node.title=p.name;node.tabIndex=0;node.setAttribute('aria-label',p.name);node.append(avatar,userText('span',p.name,'feed-person-name'));return node;
  };
  const colleagueDetails=p=>{
    const row=element('tr'),user=element('td');user.append(person(p));
    row.append(user,userText('td',p.roleTitle || ''),userText('td',(p.workflows||[]).join(' · '),'feed-colleague-workflows'));
    return row;
  };
  function expand(title,items,renderItem){
    const dialog=element('dialog','','feed-details');
    const close=element('button','Close');close.type='button';close.addEventListener('click',()=>dialog.close());
    dialog.append(close,userText('h2',title));
    if(renderItem===colleagueDetails){
      const table=element('table','','feed-colleague-table'),head=element('thead'),labels=element('tr'),body=element('tbody');
      for(const text of ['User','Title','Workflow']){const cell=element('th',text);cell.scope='col';labels.append(cell);}
      head.append(labels);for(const item of items)body.append(renderItem(item));
      table.append(head,body);dialog.append(table);
    }else{
      const ul=element('ul');for(const item of items){const li=element('li');li.append(renderItem(item));ul.append(li);}
      dialog.append(ul);
    }
    let outside=false;
    const isOutside=event=>{const r=dialog.getBoundingClientRect();return event.target===dialog && (event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom);};
    dialog.addEventListener('pointerdown',event=>{outside=isOutside(event);});
    dialog.addEventListener('click',event=>{if(outside && isOutside(event))dialog.close();outside=false;});
    dialog.addEventListener('close',()=>dialog.remove());
    document.body.append(dialog);dialog.showModal();
  }
  const outcome=o=>{
    const link=element(o.href?'a':'span','','feed-outcome');if(o.href)link.href=o.href;link.title=o.title+' · '+o.revisionId;
    link.append(userText('span',o.title,'feed-outcome-name'),element('span',o.revisionId,'feed-version'));
    link.addEventListener('click',()=>{const dialog=link.closest('dialog');if(dialog)dialog.close();});
    return link;
  };
  const compact=(items,renderItem,title,renderDetails=renderItem)=>{
    const container=element('div','','feed-two-lines');
    items.slice(0,2).forEach(item=>container.append(renderItem(item)));
    if(items.length>2){
      const second=container.lastElementChild, line=element('div','','feed-overflow-line');
      second.replaceWith(line);line.append(second);
      const button=element('button','+'+(items.length-2),'feed-more-items');button.type='button';
      button.setAttribute('aria-label','Show all '+title.toLowerCase());
      button.addEventListener('click',()=>expand(title,items,renderDetails));line.append(button);
    }
    if(!items.length)container.textContent='';
    return container;
  };
  const idleDays=task=>task.status==='in-progress' && task.stamp ? Math.max(0,Math.floor((Date.parse(refreshedAt)-Date.parse(task.stamp))/86400000)) : 0;
  const latestText=task=>{
    const event=task.latest;if(!event)return '';
    if(event.verb==='Step marked done')return 'Step done · '+event.title;
    const actor=event.reviewer || event.names?.join(', ');
    return event.verb+(actor && actor!==task.owner?.name?' · '+actor:'');
  };
  function render(){
    const query=($('feed-search').value || '').trim().toLocaleLowerCase(),status=$('feed-status').value || 'all';
    const filtered=tasks.filter(task=>(task.departments.length?task.departments.some(key=>selected.has(key)):selected.has('__unknown')) && (status==='all'||task.status===status) && (!$('feed-idle').checked||idleDays(task)>=3) &&
      [task.title,task.owner?.name,...task.colleagues.map(p=>p.name),...task.outcomes.map(o=>o.title),...(task.searchOutputNames || []),...(task.sessions || []).flatMap(s=>[s.title,s.folder,s.project,s.id])].join(' ').toLocaleLowerCase().includes(query));
    filtered.sort(columns.compare);
    list.replaceChildren();
    for(const task of filtered.slice(0,limit)){
      const row=element('tr','','feed-row');row.dataset.taskId=task.id;
      const date=element('td');
      if(task.stamp){const when=element('time',dateLabel(task.stamp));when.dateTime=task.stamp;date.append(when);}else date.textContent='';
      const owner=element('td');owner.append(person(task.owner));
      const colleagues=element('td');colleagues.append(compact(task.colleagues,person,'AI colleagues',colleagueDetails));
      const subject=element('td');
      const title=userText(task.documentKey?'a':'span',task.title,'feed-task-title');title.title=task.title;
      if(task.documentKey){title.href='../work/'+encodeURIComponent(task.id)+'/brief.md';title.dataset.doc=task.documentKey;}
      const heading=element('div','','feed-task-heading');heading.append(taskLaunchLinks(company,task.id),title);
      subject.append(heading);
      const detail=latestText(task);if(detail){const activity=userText('span',detail,'feed-latest');activity.title=detail+(task.latest.names?.length?' · '+task.latest.names.join(', '):'');subject.append(activity);}
      const state=element('td');
      const stale=task.status==='in-progress' && idleDays(task)>=3;
      const statusLabel=task.status==='completed'?'Completed':stale?'Stale · In progress · No activity for '+idleDays(task)+' days':'In progress';
      const statusIcon=element('span','','feed-state '+(task.status==='completed'?'is-complete':stale?'is-stale':'is-progress'));
      statusIcon.tabIndex=0;statusIcon.setAttribute('role','img');statusIcon.setAttribute('aria-label',statusLabel);
      const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
      svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','24');svg.setAttribute('height','24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','2');svg.setAttribute('stroke-linecap','round');svg.setAttribute('aria-hidden','true');
      const circle=document.createElementNS(svg.namespaceURI,'circle');circle.setAttribute('cx','12');circle.setAttribute('cy','12');circle.setAttribute('r','9');
      if(!stale && task.status!=='completed')circle.setAttribute('stroke-dasharray','42 15');
      const mark=document.createElementNS(svg.namespaceURI,'path');mark.setAttribute('d',task.status==='completed'?'m8 12 3 3 5-6':stale?'M12 7v5l3 2':'M12 8v4');
      svg.append(circle);if(stale || task.status==='completed')svg.append(mark);
      const tooltip=element('span',task.status==='completed'?'Completed — all task steps finished':stale?'Stale — no saved activity for '+idleDays(task)+' days':'In progress — work is ongoing','feed-status-tooltip');tooltip.setAttribute('aria-hidden','true');statusIcon.append(svg,tooltip);state.append(statusIcon);
      const inlineStatus=statusIcon.cloneNode(true);inlineStatus.classList.add('feed-inline-status');heading.prepend(inlineStatus);
      const outcomes=element('td');outcomes.append(compact(task.outcomes,outcome,'Outcomes'));
      const values={stamp:date,owner,colleagues,title:subject,status:state,outcomes};
      for(const key of ['departmentNames','workflows','approvedBy','created','completed','steps']){
        const value=task[key];
        const text=key==='completed' && task.completedLabel?task.completedLabel:key==='steps'?value.done+'/'+value.total:key==='created'||key==='completed'?value?dateLabel(value):'':value?.join(', ')||'';
        const cell=element('td');const label=userText('span',text,'feed-extra-value');label.title=text;cell.append(label);values[key]=cell;
      }
      for(const [key,cell] of Object.entries(values)){cell.dataset.column=key;row.append(cell);}list.append(row);
    }
    columns.apply();
    more.hidden=filtered.length<=limit;$('feed-empty').hidden=filtered.length>0;
    $('feed-count').textContent='Showing '+Math.min(limit,filtered.length)+' of '+filtered.length+' tasks';
    $('feed-department-label').textContent='Departments · '+selected.size+'/'+choices.size;
    $('feed-department-label').title='Choose departments';
    for(const input of $('feed-departments').querySelectorAll('input'))input.checked=selected.has(input.value);
  }
  for(const item of [...choices.values()].sort((a,b)=>a.name.localeCompare(b.name))){
    const label=element('label','','feed-department'),input=element('input');input.type='checkbox';input.value=item.key;input.checked=selected.has(item.key);
    label.append(input,userText('span',item.name),element('small',String(item.count)));
    input.addEventListener('change',()=>{input.checked?selected.add(item.key):selected.delete(item.key);limit=25;render();});$('feed-departments').append(label);
  }
  $('feed-department-search').addEventListener('input',()=>{const q=$('feed-department-search').value.trim().toLocaleLowerCase();for(const label of $('feed-departments').children)label.hidden=!label.textContent.toLocaleLowerCase().includes(q);});
  $('feed-all').addEventListener('click',()=>{for(const key of choices.keys())selected.add(key);limit=25;render();});
  $('feed-none').addEventListener('click',()=>{selected.clear();limit=25;render();});
  document.addEventListener('click',event=>{if(!$('feed-department-picker').contains(event.target))$('feed-department-picker').open=false;});
  $('feed-department-picker').addEventListener('keydown',event=>{if(event.key==='Escape'){$('feed-department-picker').open=false;$('feed-department-label').focus();}});
  $('feed-idle').addEventListener('change',()=>{limit=25;render();});
  $('feed-search').addEventListener('input',()=>{limit=25;render();});
  $('feed-status').addEventListener('change',()=>{limit=25;render();});
  more.addEventListener('click',()=>{limit+=25;render();});
  render();
}

export const activityFeedScript='('+renderActivityFeed.toString()+')('+textDirection.toString()+','+hasHebrew.toString()+','+weeklyDepartments.toString()+','+taskLaunchLinks.toString()+','+activityColumns.toString()+');';
export const activityFeedStyle=`
.feed-table [hidden]{display:none!important}.feed-table th{position:relative}.feed-table:has(th[data-column="status"]:not([hidden])) .feed-inline-status{display:none}.feed-inline-status{flex:none}.feed-row td[data-column="title"]{overflow:visible}.feed-table th>button{padding-right:12px!important}.feed-table-heading{justify-content:flex-start}.feed-table-controls{display:flex;align-items:center;gap:12px}.feed-table-controls .column-settings{position:relative}.feed-table-controls .column-settings>summary{display:flex;align-items:center;justify-content:center;min-width:32px;min-height:32px;cursor:pointer}.feed-table-controls .column-options{left:0;right:auto;z-index:10;min-width:250px;max-width:calc(100vw - 32px)}.feed-table th[aria-sort="none"]>button{color:var(--muted)}.feed-extra-value{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.feed-table .resize-column{width:14px}.feed-table .resize-column::after{border-color:#a7afbd;right:5px;top:25%;bottom:25%}.feed-table th:hover .resize-column::after,.feed-table .resize-column:focus-visible::after{border-color:#a7afbd}#activity{display:none}body.activity-feed-view #activity{display:block!important;min-height:100vh}body.activity-feed-view main>section:not(#activity){display:none}
.feed-toolbar,.feed-table-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px}
.feed-table-heading{color:var(--muted);font-size:.8rem}.feed-filters{display:flex;gap:8px;flex-wrap:wrap}
.feed-stale-control{display:inline-flex;align-items:center;gap:5px}.feed-stale-info{position:relative;display:inline-flex;align-items:center;color:var(--muted);font-size:14px}.feed-stale-tip{display:none;position:absolute;right:0;top:calc(100% + 8px);z-index:5;white-space:nowrap;padding:6px 9px;border-radius:5px;background:var(--te-color-text);color:white;font-size:12px}.feed-stale-info:hover .feed-stale-tip,.feed-stale-info:focus .feed-stale-tip{display:block}.feed-stale-info:focus-visible{outline:2px solid var(--te-color-purple);outline-offset:3px}.feed-idle-filter{display:flex;align-items:center;gap:5px;font-size:.75rem;color:var(--muted)}.feed-idle-filter input{width:auto!important;flex:none!important}.feed-idle{display:inline!important;margin-left:7px;color:#986110;font-size:.65rem;font-weight:500}.feed-filters input,.feed-filters select{font:inherit;font-size:.85rem;padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:white;max-width:100%;min-width:0}
.feed-status-select{position:relative;display:inline-flex;align-items:center}.feed-status-select>svg{position:absolute;right:12px;pointer-events:none;color:var(--muted)}.feed-filters #feed-status{appearance:none;-webkit-appearance:none;background-image:none;width:132px;min-width:132px;padding:8px 36px 8px 12px;font-size:.8rem;border-radius:8px}.feed-summary h2{font-size:1rem;margin:0}.feed-summary p{margin:4px 0 0}
#feed-all,#feed-more,.feed-details button{background:#f4f0ff;color:#6846bd;border:1px solid #e5ddf6;border-radius:6px;padding:7px 10px;font:inherit;font-size:.8rem;cursor:pointer}
#feed-items{overflow:auto;border:1px solid var(--line);border-radius:9px;background:white}.feed-table{width:100%;min-width:1050px;table-layout:fixed;border-collapse:collapse;font-size:.8rem}.feed-table th{padding:12px 10px;text-align:start;font-size:.68rem;letter-spacing:.06em;text-transform:uppercase;background:#fafbfc;color:var(--muted)}
.feed-table th>button{border:0;padding:0;background:none;color:#6846bd;font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:pointer}
.feed-row{height:82px}.feed-row td[data-column="owner"],.feed-row td[data-column="colleagues"],.feed-row td[data-column="status"]{overflow:visible}.feed-row td[data-column="colleagues"] .feed-two-lines{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;overflow:visible}.feed-row td[data-column="colleagues"] .feed-person{height:24px;flex:none}.feed-row td[data-column="colleagues"] .feed-avatar{width:24px;height:24px}.feed-row td[data-column="colleagues"] .feed-overflow-line{flex:none;gap:4px}.feed-row td[data-column="colleagues"] .feed-overflow-line>:first-child{flex:none}.feed-row td{padding:11px 10px;border-top:1px solid var(--line);vertical-align:middle;overflow:hidden}.feed-row time{font-variant-numeric:tabular-nums;white-space:nowrap}.feed-row time span{display:block;line-height:24px}.feed-row time span+span{font-weight:600}.feed-person{position:relative;width:max-content;display:flex;align-items:center;gap:7px;min-width:0;height:27px}.feed-avatar{display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:50%;background:#eee8fc;color:#6846bd;font-size:.65rem;font-weight:600}.feed-avatar img{width:100%;height:100%;object-fit:cover;border-radius:inherit}.feed-person-name,.feed-task-title,.feed-latest,.feed-outcome-name{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}.feed-row .feed-person-name{display:none;position:absolute;z-index:3;top:100%;left:0;background:var(--ink,var(--te-color-text));color:white;padding:4px 8px;border-radius:4px;white-space:nowrap}.feed-row .feed-person:hover .feed-person-name,.feed-row .feed-person:focus .feed-person-name{display:block}.feed-person:focus-visible{outline:2px solid var(--te-color-purple);border-radius:50%}.feed-task-heading{display:flex;align-items:center;gap:8px;min-width:0}.feed-task-heading .feed-task-title{flex:1}.task-launch{flex:none;display:inline-flex;gap:4px}.task-session-card{display:grid;gap:6px;margin-bottom:14px}.task-session-card strong,.task-session-card p,.task-session-card code{overflow-wrap:anywhere}.task-session-card p{margin:0}.task-session-card small{color:var(--muted)}.task-session-card textarea{width:100%;font:inherit;font-size:.8rem;resize:vertical}.task-session-card button{justify-self:start;cursor:pointer}.feed-task-title{font-weight:650;color:inherit;text-decoration:none;line-height:25px}.feed-task-title:hover{text-decoration:underline}.feed-latest{font-size:.7rem;color:var(--muted);line-height:23px}.feed-state{position:relative;display:inline-grid;place-items:center;width:24px;height:24px;border-radius:50%;font-size:17px;color:#7650bf;white-space:nowrap}.feed-status-tooltip{display:none;position:absolute;z-index:5;top:calc(100% + 6px);right:0;background:var(--te-color-text);color:white;padding:6px 9px;border-radius:5px;font-size:12px;font-weight:400;white-space:nowrap}.feed-state:hover .feed-status-tooltip,.feed-state:focus .feed-status-tooltip{display:block}.feed-state:focus-visible{outline:2px solid var(--te-color-purple);outline-offset:3px}.feed-state.is-complete{color:#19734c;background:#e9f5ee}.feed-state.is-stale{color:#a65e00;background:#fff0cf}.feed-state.is-progress{color:#6846bd;background:#f1edff}.feed-two-lines{max-height:54px;overflow:hidden}.feed-outcome{display:flex;align-items:center;gap:7px;color:#6846bd;text-decoration:none;min-width:0;line-height:27px}.feed-outcome:hover{text-decoration:underline}.feed-version{flex:none;font-weight:600}.feed-overflow-line{display:flex;align-items:center;gap:5px;min-width:0}.feed-overflow-line>:first-child{flex:1;min-width:0}.feed-more-items{border:0;border-radius:4px;padding:2px 4px;background:#eee8fc;color:#6846bd;font-size:.7rem;cursor:pointer;flex:none}
#feed-more{margin-top:14px}#feed-more[hidden],#feed-empty[hidden]{display:none}.feed-details{max-width:600px;width:calc(100% - 40px);border:1px solid var(--line);border-radius:12px;padding:24px}.feed-details::backdrop{background:#18213255}.feed-details>button{float:right}.feed-details li{margin:8px 0}.feed-colleague-table{width:100%;border-collapse:collapse;table-layout:fixed;clear:both;font-size:.85rem}.feed-colleague-table th{text-align:start;color:var(--muted);font-size:.75rem;font-weight:600}.feed-colleague-table th,.feed-colleague-table td{padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:middle;overflow-wrap:anywhere}.feed-colleague-table .feed-person{max-width:100%;height:auto}.feed-colleague-table .feed-person-name{white-space:normal}.feed-colleague-table tr:last-child td{border-bottom:0}.feed-details .feed-outcome-name{white-space:normal}.feed-details h2{font-size:1.1rem}.feed-table button:focus-visible,.feed-department:focus-visible{outline:2px solid var(--te-color-purple);outline-offset:2px}
@media(max-width:700px){#feed-departments{grid-template-columns:1fr}.feed-filters{width:100%}.feed-filters input{flex:1;width:150px}.feed-table-heading{font-size:.7rem}}
#feed-department-picker{position:relative;font-size:.8rem}#feed-department-picker summary{list-style:none;cursor:pointer;white-space:nowrap;border:1px solid var(--line);border-radius:7px;background:white;padding:9px 12px}#feed-department-picker summary::-webkit-details-marker{display:none}#feed-department-picker summary::after{content:'⌄';margin-left:12px}.feed-department-menu{position:absolute;z-index:10;top:calc(100% + 6px);left:0;width:290px;max-width:85vw;padding:10px;background:white;border:1px solid var(--line);border-radius:9px;box-shadow:0 8px 24px #18213220}.feed-filters #feed-department-search{width:100%;box-sizing:border-box}.feed-department-actions{display:flex;align-items:center;gap:8px;padding:8px 0}.feed-department-actions small{margin-left:auto;color:var(--muted);font-size:.68rem}.feed-department-actions button{border:0;background:none;color:var(--accent);cursor:pointer;font:inherit}#feed-departments{max-height:250px;overflow-y:auto}.feed-department{display:flex;align-items:center;gap:8px;padding:7px 4px;cursor:pointer}.feed-department[hidden]{display:none}.feed-filters .feed-department input{width:auto;flex:none}.feed-department span{flex:1}.feed-department small{color:var(--muted)}.feed-department:hover{background:#f4f0ff}
`;
