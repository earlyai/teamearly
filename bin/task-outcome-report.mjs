import { creationUsesCalendarDay, normalizeWorkspaceTimeZone } from './dashboard-dates.mjs';
import { growthChart, growthControls, reportRangeText, reportTabs } from './team-growth.mjs';

const dayMs=86_400_000;

// Output IDs identify deliverables; revisions, visibility and approval do not create new work.
export function outcomeInventory(entries) {
  const records=new Map();
  for(const entry of entries) {
    if(entry.working) continue;
    const id=entry.dir.at(-1);
    if(!records.has(id)) records.set(id,[]);
    records.get(id).push(entry);
  }
  return [...records.values()];
}


export function taskOutcomeHistory(tasks,outcomes,{
  now=new Date(),timeZone,actors=new Map(),documentKey=()=>undefined,
}={}){
  const zone=normalizeWorkspaceTimeZone(timeZone) ?? 'UTC';
  const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const civilDay=value=>Date.parse(value)/dayMs;
  const localDay=value=>{
    const time=typeof value==='string'?Date.parse(value):NaN;
    return Number.isFinite(time)?civilDay(calendar.format(time)):NaN;
  };
  const creationDay=metadata=>creationUsesCalendarDay(metadata)
    ? civilDay(metadata.createdAt.slice(0,10)) : localDay(metadata?.createdAt);
  const asOf=localDay(now.toISOString());
  const tasksById=new Map(tasks.map(task=>[task.id,task]));
  const taskKey=taskId=>taskId?documentKey(['work',taskId,'brief.md']):undefined;
  const createdTasks=[];
  let undatedTasks=0,undatedOutcomes=0;
  for(const task of tasksById.values()){
    const historical=task.repair?.facts?.processedDate;
    const created=[creationDay(task.recordMetadata),localDay(task.planApprovedAt)].find(Number.isFinite);
    const day=Number.isFinite(created)?created:/^\d{4}-\d{2}-\d{2}$/.test(historical)?civilDay(historical):NaN;
    if(!Number.isFinite(day)){undatedTasks++;continue;}
    if(day>asOf) continue;
    const ids=task.steps?.flatMap(step=>step.actualContributorIds?.length?step.actualContributorIds:[step.contributorId]) ?? [];
    const names=[...new Set(ids.map(id=>actors.get(id)?.name).filter(Boolean))];
    const people=names.join(', ') || actors.get(task.ownerId)?.name;
    createdTasks.push({day,title:task.title,people,key:taskKey(task.id)});
  }

  const approvals=new Map();
  for(const entry of outcomes){
    if(entry.working || entry.approval?.decision!=='approved') continue;
    const outputId=entry.dir.at(-1);
    const stamp=Date.parse(entry.approval.decidedAt);
    const existing=approvals.get(outputId);
    if(!existing || Number.isFinite(stamp) && (!Number.isFinite(existing.stamp) || stamp<existing.stamp)){
      approvals.set(outputId,{entry,stamp});
    }
  }
  const approved=[];
  for(const {entry} of approvals.values()){
    const day=localDay(entry.approval.decidedAt);
    if(!Number.isFinite(day)){undatedOutcomes++;continue;}
    if(day>asOf) continue;
    const origin=tasksById.get(entry.revision.producedBy?.taskId ?? entry.revision.approval?.taskId);
    approved.push({day,title:entry.title,key:entry.documentAvailable===false?undefined:documentKey([...entry.dir,'revisions',entry.revision.id+'.md']),
      taskTitle:origin?.title,taskKey:taskKey(origin?.id)});
  }
  const produced=[], savedRevisions=[];
  let undatedRevisions=0;
  let undatedProduced=0;
  for(const revisions of outcomeInventory(outcomes)) {
    const ordered=[...revisions].sort((a,b)=>Number(a.revision.id.replace(/^v/,''))-Number(b.revision.id.replace(/^v/,'')));
    const first=ordered[0],entry=ordered.at(-1);
    for(const item of ordered.filter(item=>Number(item.revision.id.replace(/^v/,''))>1)) {
      const day=creationDay(item.revision.recordMetadata);
      if(!Number.isFinite(day)){undatedRevisions++;continue;}
      if(day>asOf) continue;
      const origin=tasksById.get(item.revision.producedBy?.taskId);
      savedRevisions.push({day,title:item.title+' · '+item.revision.id,
        key:item.documentAvailable===false?undefined:documentKey([...item.dir,'revisions',item.revision.id+'.md']),
        taskTitle:origin?.title,taskKey:taskKey(origin?.id)});
    }
    const created=creationDay(first.recordMetadata);
    const revisionDays=ordered.map(item=>creationDay(item.revision.recordMetadata)).filter(Number.isFinite);
    const day=Number.isFinite(created)?created:revisionDays.length?Math.min(...revisionDays):NaN;
    if(!Number.isFinite(day)){undatedProduced++;continue;}
    if(day>asOf) continue;
    const origin=tasksById.get(first.revision.producedBy?.taskId);
    produced.push({day,title:entry.title,key:entry.documentAvailable===false?undefined:documentKey([...entry.dir,'revisions',entry.revision.id+'.md']),
      taskTitle:origin?.title,taskKey:taskKey(origin?.id)});
  }
  const byDate=(a,b)=>a.day-b.day || a.title.localeCompare(b.title);
  createdTasks.sort(byDate); produced.sort(byDate); approved.sort(byDate); savedRevisions.sort(byDate);
  const firstDay=Math.min(createdTasks[0]?.day ?? asOf,produced[0]?.day ?? asOf,savedRevisions[0]?.day ?? asOf);
  return {asOf,firstDay,timeZone:zone,tasks:createdTasks,outcomes:produced,approvals:approved,revisions:savedRevisions,undatedRevisions,
    undatedTasks,undatedOutcomes:undatedProduced,undatedApprovals:undatedOutcomes};
}

export function taskOutcomeMarkup(history,escape){
  const range=reportRangeText(history.firstDay,history.asOf);
  const coverage=[
    history.undatedTasks?[history.undatedTasks,'task']:null,
    history.undatedRevisions?[history.undatedRevisions,'revision']:null,
    history.undatedOutcomes?[history.undatedOutcomes,'deliverable']:null,
  ].filter(Boolean).map(([count,noun])=>count+' '+noun+(count===1?'':'s')).join(' and ');
  const approvalHistory={...history,firstDay:history.approvals[0]?.day ?? history.asOf,outcomes:history.approvals};
  const approvalChart='<div id="reports-work-approvals" data-history="'+escape(JSON.stringify(approvalHistory))+'">'+
    '<div class="heading"><div><h2>Outcomes approved</h2><p class="growth-note" data-growth-range-label>'+
    escape(reportRangeText(approvalHistory.firstDay,history.asOf))+'</p><strong data-growth-count="outcomes">'+history.approvals.length+'</strong></div>'+
    growthControls(approvalHistory,approvalHistory.firstDay,'approvals',escape)+'</div>'+
    growthChart('Approved outcomes','Approvals per week','Cumulative approved outcomes and approvals per period')+
    (history.undatedApprovals?'<p class="growth-note">Date unavailable for '+history.undatedApprovals+' approved outcomes.</p>':'')+'</div>';
  return '<section class="band" id="reports-work" aria-labelledby="work-report-title" data-history="'+escape(JSON.stringify(history))+'">'+
    reportTabs('work')+'<div class="heading"><div><h1 id="work-report-title">Tasks &amp; outcomes</h1>'+
    '<p class="growth-note" data-growth-range-label>'+escape(range)+'</p><div class="growth-work-totals">'+
    '<span><strong data-growth-count="tasks">'+history.tasks.length+'</strong> Tasks created</span>'+
    '<span><strong data-growth-count="outcomes">'+history.outcomes.length+'</strong> Deliverables created</span>'+
    '<span><strong data-growth-count="revisions">'+history.revisions.length+'</strong> Revisions saved</span></div></div>'+
    growthControls(history,history.firstDay,'tasks and outcomes',escape)+'</div>'+
    growthChart('','','Cumulative totals and weekly counts for tasks created, deliverables created and revisions saved',true)+
    (coverage?'<p class="growth-note">Date unavailable for '+coverage+'.</p>':'')+approvalChart+'</section>';
}
