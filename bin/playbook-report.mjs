import { creationUsesCalendarDay, normalizeWorkspaceTimeZone } from './dashboard-dates.mjs';
import { growthChart, growthControls, reportRangeText, reportTabs } from './team-growth.mjs';
import { playbookDisplayName } from './reader.mjs';

const dayMs=86_400_000;

export function playbookHistory(personas,{now=new Date(),timeZone}={}) {
  const zone=normalizeWorkspaceTimeZone(timeZone) ?? 'UTC';
  const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const asOf=Date.parse(calendar.format(now))/dayMs;
  const dayFor=(value,calendarDay=false)=>{
    const timestamp=typeof value==='string'?Date.parse(value):NaN;
    if(!Number.isFinite(timestamp)) return undefined;
    const day=Date.parse(calendarDay?value.slice(0,10):calendar.format(timestamp))/dayMs;
    return day<=asOf?day:undefined;
  };
  const added=[], revised=[];
  let unavailable=0, unavailableRevisions=0;
  const seen=new Set();
  for(const {hire,view} of personas){
    if(seen.has(hire.id)) continue;
    seen.add(hire.id);
    const revisions=new Map();
    for(const entry of view.state.revisions){
      // Bookkeeping (workflow-cleanup) is not training and keeps the version.
      if(entry.target.kind!=='playbook' || entry.bookkeeping) continue;
      const id=entry.target.playbookId;
      if(!revisions.has(id)) revisions.set(id,[]);
      revisions.get(id).push(entry);
    }
    for(const playbookId of view.ids){
      if(playbookId===view.roleOnlyPlaybookId) continue;
      const playbook=view.getPlaybook(playbookId);
      if(playbook?.source!=='workspace') continue;
      const entries=revisions.get(playbookId) ?? [];
      const creation=entries.find(entry=>entry.action==='add');
      const creationDay=metadata=>dayFor(metadata?.createdAt,creationUsesCalendarDay(metadata));
      const metadata=entries.find(entry=>entry.recordMetadata?.createdAt)?.recordMetadata;
      const created=creationDay(hire.initialPlaybookMetadata?.[playbookId]) ??
        dayFor(creation?.savedAt) ?? creationDay(metadata);
      const name=view.profile.name;
      const title=playbookDisplayName(playbook.title,playbook.content,playbookId);
      // An existing baseline counts as version one, including older records
      // whose first saved edit did not carry a revision number.
      let sequence=entries[0]?.before?1:0;
      const current=view.recordMetadata({kind:'playbook',playbookId});
      const currentVersion=Math.max(1,sequence+entries.length,current?.revision ?? 0);
      if(created===undefined) unavailable++;
      else added.push({day:created,name,title,version:currentVersion});

      for(const entry of entries){
        sequence++;
        if(entry.action!=='edit') continue;
        const day=dayFor(entry.savedAt);
        if(day===undefined){
          unavailableRevisions++;
          continue;
        }
        revised.push({day,name,title,
          version:Math.max(sequence,entry.recordMetadata?.revision ?? 0)});
      }
    }
  }
  const byDay=(a,b)=>a.day-b.day || a.name.localeCompare(b.name) || a.title.localeCompare(b.title) || a.version-b.version;
  added.sort(byDay);
  revised.sort(byDay);
  const firstDay=Math.min(added[0]?.day ?? Infinity,revised[0]?.day ?? Infinity);
  return {asOf,firstDay:Number.isFinite(firstDay)?firstDay:undefined,added,revised,unavailable,unavailableRevisions,timeZone:zone};
}

export function playbookReportMarkup(history,escape) {
  const open='<section class="band" id="reports-playbooks" aria-labelledby="playbook-report-title" data-history="'+
    escape(JSON.stringify(history))+'">'+reportTabs('playbooks')+
    '<div class="heading"><h1 id="playbook-report-title">Business Workflows</h1>';
  const coverage=(history.unavailable?'<p class="growth-note">Creation date unavailable for '+history.unavailable+
    (history.unavailable===1?' workflow.':' workflows.')+'</p>':'')+
    (history.unavailableRevisions?'<p class="growth-note">Save date unavailable for '+history.unavailableRevisions+
    (history.unavailableRevisions===1?' revision.':' revisions.')+'</p>':'');
  if(history.firstDay===undefined) return open+'</div><p class="empty">No dated workflow activity yet.</p>'+coverage+'</section>';
  return open+'<div class="growth-work-totals">'+
    '<span><strong data-growth-count="added">'+history.added.length+'</strong> Workflows created</span>'+
    '<span><strong data-growth-count="revised">'+history.revised.length+'</strong> Revisions saved (training)</span></div>'+
    growthControls(history,history.firstDay,'workflow activity',escape)+'</div>'+
    '<p class="growth-note" data-growth-range-label>'+escape(reportRangeText(history.firstDay,history.asOf))+'</p>'+
    growthChart('','','Cumulative workflows created and training revisions, with counts per period','playbooks')+
    coverage+'</section>';
}
