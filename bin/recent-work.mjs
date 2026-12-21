import { normalizeWorkspaceTimeZone } from './dashboard-dates.mjs';
import { isolatedHtml } from './text-direction.mjs';

function assignee(task, actors) {
  const steps=(task.steps ?? []).filter(step=>step.kind!=='review');
  const latestDone=[...steps].reverse().find(step=>step.status==='done');
  const step=task.status==='completed' ? latestDone : steps.find(step=>step.status!=='done' &&
    (step.dependsOn ?? []).every(id=>steps.some(prior=>prior.id===id && prior.status==='done'))) ?? latestDone ??
    steps.find(step=>step.status!=='done');
  const ids=step?.status==='done' ? [...(step.actualContributorIds ?? []),step.contributorId] : [step?.contributorId];
  return ids.map(id=>actors.get(id)).find(Boolean);
}

export function recentWorkMarkup(records,{timeZone,actors,departmentNames,portrait,status,taskLink,escape}) {
  const zone=normalizeWorkspaceTimeZone(timeZone) || 'UTC';
  const selected=records.slice(0,10);
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:zone,day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  const rows=selected.map(({task,recent})=>{
    const person=assignee(task,actors);
    const name=person?.name || 'Unassigned';
    const department=departmentNames.get(person?.teamId);
    const image=person ? portrait(person.id) : undefined;
    const initial=[...(person?.name?.replace(/^a\//i,'').trim() || '?')][0].toUpperCase();
    const avatar=image ? '<img src="'+escape(image)+'" alt="" class="recent-work-avatar">' :
      '<span class="recent-work-avatar" aria-hidden="true">'+escape(initial)+'</span>';
    const state=status(task);
    const icon=state==='Completed'?'&#10003;':'&#9684;';
    const when=Number.isFinite(recent)?'<time datetime="'+new Date(recent).toISOString()+
      '" title="'+escape(zone)+'">'+escape(clock.format(recent))+'</time>':'<span>Date not recorded</span>';
    return '<li>'+avatar+'<a class="recent-work-title" title="'+escape(task.title)+'" '+taskLink(task.id)+'>'+isolatedHtml(task.title,escape(task.title))+'</a>'+
      '<span class="recent-work-state" data-state="'+escape(state)+'" role="img" aria-label="'+escape(state)+'" title="'+escape(state)+'">'+icon+'</span>'+
      '<div class="recent-work-meta"><span>'+escape([department,name].filter(Boolean).join(' · '))+'</span>'+when+'</div></li>';
  }).join('');
  return '<aside class="recent-work" aria-labelledby="recent-work-heading">'+
    '<div class="recent-work-head"><h2 id="recent-work-heading">What’s happening</h2><div class="recent-work-tools">'+
    (selected.length>2?'<button id="recent-work-motion" type="button" aria-controls="recent-work-rows" aria-label="Pause task slider" title="Pause task slider">Ⅱ</button>':'')+
    '<a href="#tasks" aria-label="All tasks" title="All tasks">↗</a></div></div>'+
    '<div id="recent-work-rows" tabindex="0" role="region" aria-label="Recent saved tasks">'+
    (rows?'<ol>'+rows+'</ol>':'<p class="recent-work-empty">No saved tasks yet.</p>')+'</div></aside>';
}

function setupRecentWork() {
  const widget=document.querySelector('.recent-work');
  if(!widget)return;
  const list=widget.querySelector('#recent-work-rows'), control=widget.querySelector('#recent-work-motion');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let paused=false, touching=false, frame=0, last=0, credit=0, rest=1400, manualUntil=0;
  function tick(now){
    frame=0;
    if(document.hidden || paused || reduced.matches || !widget.getClientRects().length)return;
    const limit=list.scrollHeight-list.clientHeight;
    if(limit<=1)return;
    const elapsed=last?Math.min(now-last,50):0;
    last=now;
    if(!touching && now>=manualUntil && !list.matches(':hover, :focus-within')){
      rest-=elapsed;
      if(rest<=0){
        if(list.scrollTop>=limit-1){list.scrollTop=0;credit=0;rest=1400;}
        else {
          credit+=elapsed*.024;
          const pixels=Math.floor(credit);
          if(pixels){
            list.scrollTop+=pixels;credit-=pixels;
            if(list.scrollTop>=limit-1)rest=1500;
          }
        }
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function restart(){
    cancelAnimationFrame(frame);
    last=0;
    if(control && !document.hidden && !paused && !reduced.matches)frame=requestAnimationFrame(tick);
  }
  control?.addEventListener('click',()=>{
    paused=!paused;
    const label=paused?'Resume task slider':'Pause task slider';
    control.textContent=paused?'▸':'Ⅱ';
    control.setAttribute('aria-label',label);
    control.title=label;
    restart();
  });
  const letRead=()=>{manualUntil=performance.now()+2200;};
  list.addEventListener('wheel',letRead,{passive:true});
  list.addEventListener('touchstart',()=>{touching=true;},{passive:true});
  for(const type of ['touchend','touchcancel'])list.addEventListener(type,event=>{
    touching=event.touches.length>0;
    letRead();
  },{passive:true});
  for(const event of ['hashchange','resize'])addEventListener(event,restart);
  document.addEventListener('visibilitychange',restart);
  reduced.addEventListener('change',restart);
  restart();
}

export const recentWorkScript='('+setupRecentWork.toString()+')();';
export const recentWorkStyle=`
body:not(.activity-tasks-view) #overview.with-recent-work ~ #tasks:not(:target){display:none}
.overview.with-recent-work{display:grid;grid-template-columns:minmax(0,1fr) 352px;gap:24px;align-items:start;margin-bottom:12px}
#teams{padding-top:0}.chart-toolbar{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;margin-bottom:12px}.chart-toolbar .chart-legend{margin-bottom:0}
.recent-work{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:4px 10px;min-width:0}
.recent-work-head,.recent-work-meta{display:flex;align-items:center;justify-content:space-between;gap:8px}
.recent-work-head{min-height:26px;border-bottom:1px solid var(--line)}.recent-work-head h2{font-size:13px;margin:0}
.recent-work-tools{display:flex;align-items:center;gap:4px}.recent-work-tools :is(a,button){display:grid;place-items:center;width:24px;height:24px;border:0;border-radius:4px;background:var(--panel);color:var(--accent);font:inherit;line-height:1;text-decoration:none;cursor:pointer;padding:0}
.recent-work-tools :is(a,button):hover{background:#f0ecff}.recent-work [hidden]{display:none}
#recent-work-rows{height:76px;overflow-y:auto;overscroll-behavior-y:contain;scrollbar-width:thin}
#recent-work-rows ol{margin:0;padding:0;list-style:none}
#recent-work-rows li{display:grid;grid-template-columns:24px minmax(0,1fr) auto;align-content:center;align-items:center;gap:0 7px;box-sizing:border-box;height:38px;padding:2px 4px 2px 0;border-bottom:1px solid var(--line)}
.recent-work-avatar{grid-column:1;grid-row:1/3;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;object-fit:cover;background:#e9e6f5;color:#4d3a86;font-size:10px;font-weight:650}
.recent-work-title,.recent-work-meta span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.recent-work-meta{grid-column:2/-1;font-size:11px;line-height:13px;color:var(--muted)}.recent-work-meta time{white-space:nowrap}
.recent-work-title{font-size:12px;font-weight:650;line-height:16px;color:inherit;text-decoration:none}.recent-work-title:hover{text-decoration:underline}
.recent-work-state{width:13px;text-align:center;font-size:12px;line-height:14px;color:var(--accent)}.recent-work-state[data-state="Completed"]{color:#52772e}
.recent-work-empty{margin:8px 0;color:var(--muted);font-size:12px}
@media(max-width:960px){.overview.with-recent-work{grid-template-columns:minmax(0,1fr) minmax(265px,36%);gap:14px}}
@media(max-width:760px){.overview.with-recent-work{grid-template-columns:minmax(0,1fr)}}
@media(prefers-reduced-motion:reduce){#recent-work-motion{display:none}}
`;
