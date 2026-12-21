import { hireUsesCalendarDay, normalizeWorkspaceTimeZone } from './dashboard-dates.mjs';

const dayMs=86_400_000;

export function teamGrowthHistory(org, {
  now=new Date(), timeZone, profileFor=()=>undefined
}={}) {
  const zone=normalizeWorkspaceTimeZone(timeZone) ?? 'UTC';
  const calendar=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
  const asOf=Date.parse(calendar.format(now))/dayMs;
  const hires=[];
  let unavailable=0;
  const unique=new Map();
  for(const hire of org.hires) {
    if(!unique.has(hire.id)) unique.set(hire.id,hire);
  }
  for(const hire of unique.values()) {
    const metadata=hire.recordMetadata;
    const value=metadata?.createdAt;
    const timestamp=typeof value==='string'?Date.parse(value):NaN;
    if(!Number.isFinite(timestamp)){
      unavailable++;
      continue;
    }
    const date=hireUsesCalendarDay(metadata) ? value.slice(0,10) : calendar.format(timestamp);
    const day=Date.parse(date)/dayMs;
    if(!Number.isInteger(day) || day>asOf){
      unavailable++;
      continue;
    }
    const profile=profileFor(hire);
    hires.push({day,name:hire.name,title:profile?.title ?? hire.roleTitle,profile:profile?.link});
  }
  hires.sort((a,b)=>a.day-b.day || a.name.localeCompare(b.name));
  return {asOf,hires,unavailable,timeZone:zone};
}

export function teamGrowthBuckets(history,period) {
  return activityBuckets(history.hires,history.asOf,period).map(({items,...bucket})=>({...bucket,hires:items}));
}

function activityBuckets(events,asOf,period,firstDay=events[0]?.day) {
  if(firstDay===undefined) return [];
  const week=period==='week', month=period==='month';
  const dayMs=86_400_000;
  // Civil days are counted from Thursday 1970-01-01. Weeks start on Sunday.
  const weekStart=day=>day-(((day+4)%7+7)%7);
  const monthStart=(day,offset=0)=>{
    const date=new Date(day*dayMs);
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth()+offset);
    return date.getTime()/dayMs;
  };
  const advance=day=>month?monthStart(day,1):day+(week?7:1);
  const first=month?monthStart(firstDay):week?weekStart(firstDay):firstDay;
  let next=0;
  const buckets=[];
  for(let day=first;day<=asOf;day=advance(day)){
    const end=advance(day)-1, startIndex=next;
    while(next<events.length && events[next].day<=end) next++;
    buckets.push({day,end,items:events.slice(startIndex,next),total:next,partial:end>asOf});
  }
  return buckets;
}

export function reportRange(preset,firstDay,asOf) {
  if(preset==='last7') return [asOf-6,asOf];
  if(preset==='last30') return [asOf-29,asOf];
  if(preset==='last3months'){
    const dayMs=86_400_000;
    const date=new Date(asOf*dayMs);
    const day=date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth()-3);
    const monthEnd=new Date(date);
    monthEnd.setUTCMonth(monthEnd.getUTCMonth()+1,0);
    date.setUTCDate(Math.min(day,monthEnd.getUTCDate()));
    return [date.getTime()/dayMs,asOf];
  }
  return [firstDay,asOf];
}

export function reportRangeText(start,end) {
  const dayMs=86_400_000;
  const dates=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  return dates.formatRange(new Date(start*dayMs),new Date(end*dayMs));
}

export function teamGrowthMarkup(history,escape) {
  const heading='<section class="band" id="reports" aria-labelledby="growth-title" data-history="'+
    escape(JSON.stringify(history))+'">'+reportTabs('hiring')+'<div class="heading"><div><h1 id="growth-title">Team growth</h1>';
  const coverage=history.unavailable?'<p class="growth-note">Hire date unavailable for '+history.unavailable+
    (history.unavailable===1?' record.':' records.')+'</p>':'';
  if(!history.hires.length) return heading+'</div></div><p class="empty">No active AI hires with dates yet.</p>'+coverage+'</section>';
  const firstDay=history.hires[0].day;
  const count=history.hires.length;
  const outcome='<p class="growth-outcome"><strong data-growth-count="hires">'+count+(count===1?' hire':' hires')+
    '</strong> <span class="growth-outcome-range" data-growth-range-label>'+escape(reportRangeText(firstDay,history.asOf))+'</span></p>';
  return heading+outcome+'</div>'+growthControls(history,firstDay,'hires',escape)+'</div>'+
    growthChart('Cumulative active hires','Hires per week','Cumulative AI hires and hires per period')+coverage+'</section>';
}

export function reportTabs(active) {
  return '<nav class="report-tabs" aria-label="Reports">'+
    '<a href="#reports"'+(active==='hiring'?' aria-current="page"':'')+'>Hiring</a>'+
    '<a href="#reports-playbooks"'+(active==='playbooks'?' aria-current="page"':'')+'>Business Workflows</a>'+
    '<a href="#reports-work"'+(active==='work'?' aria-current="page"':'')+'>Tasks &amp; outcomes</a></nav>';
}

export function growthControls(history,firstDay,subject,escape) {
  const dateValue=day=>new Date(day*dayMs).toISOString().slice(0,10);
  const [quarterStart]=reportRange('last3months',firstDay,history.asOf);
  const bounds=' min="'+dateValue(Math.min(firstDay,quarterStart))+'" max="'+dateValue(history.asOf)+'" required';
  const options=[['all','All time'],['last7','Last 7 days'],['last30','Last 30 days'],
    ['last3months','Last 3 months'],['custom','Custom range']];
  return '<div class="growth-controls"><div class="growth-filter-row"><label class="growth-range">Date range'+
    '<span class="growth-range-control"><select data-growth-range>'+
    options.map(([value,label])=>'<option value="'+value+'"'+(value==='all'?' selected':'')+'>'+label+'</option>').join('')+
    '</select></span></label><div class="growth-toggle" role="group" aria-label="Group '+subject+' by">'+
    '<button type="button" data-growth-period="day" aria-pressed="false">Daily</button>'+
    '<button type="button" data-growth-period="week" aria-pressed="true" title="'+escape('Weeks start Sunday · '+history.timeZone)+
    '">Weekly</button><button type="button" data-growth-period="month" aria-pressed="false">Monthly</button></div>'+
    '</div><form class="growth-custom-range" data-growth-custom hidden>'+
    '<label class="growth-range">From <input type="date" data-growth-from'+bounds+' value="'+dateValue(firstDay)+'"></label>'+
    '<label class="growth-range">To <input type="date" data-growth-to'+bounds+' value="'+dateValue(history.asOf)+'"></label>'+
    '<button type="submit">Apply</button><span class="growth-range-error" data-growth-range-error role="status"></span></form></div>';
}

export function growthChart(totalLabel,periodLabel,description,work=false) {
  return '<div class="growth-card"><div class="growth-legend">'+
    (work?(work==='playbooks'?['added','revised']:['tasks','outcomes','revisions']).map((key,index)=>'<label class="growth-series-'+key+'"><input type="checkbox" data-work-series="'+key+'" checked> '+(work==='playbooks'?['Workflows created','Revisions saved (training)']:['Tasks created','Deliverables created','Revisions saved'])[index]+'</label>').join(''):
      '<span class="growth-legend-total">'+totalLabel+'</span><span class="growth-legend-period">'+periodLabel+'</span>')+'</div>'+
    '<div class="growth-plot"><svg role="img" aria-label="'+description+'"></svg>'+
    '<div class="growth-periods" role="group" aria-label="Select a period"></div></div></div>'+
    '<div class="growth-card growth-selection" aria-live="polite"></div>';
}

function createReportFilters() {
  let state={period:'week',preset:'all'};
  let earliest=Infinity;
  const listeners=[];
  return {
    subscribe(firstDay,listener){
      earliest=Math.min(earliest,firstDay);
      listeners.push(listener);
      listener(state);
    },
    update(changes){
      state={...state,...changes};
      for(const listener of listeners) listener(state);
    },
    earliest:()=>earliest,
  };
}

function growthReport(bucketsFor,presetRange,rangeText,filters,reportId='reports') {
  const playbooks=reportId==='reports-playbooks', approvals=reportId==='reports-work-approvals', work=reportId==='reports-work' || approvals;
  const multiple=playbooks || work && !approvals;
  const report=document.getElementById(reportId);
  const plot=report?.querySelector('.growth-plot');
  if(!plot) return;
  const history=JSON.parse(report.dataset.history);
  const svg=plot.querySelector('svg'), controls=plot.querySelector('.growth-periods');
  const details=report.querySelector('.growth-selection');
  const periodButtons=[...report.querySelectorAll(':scope > .heading [data-growth-period]')];
  const label=multiple?null:report.querySelector('.growth-legend-period');
  const firstDay=history.firstDay ?? history.hires[0].day;
  let metric=playbooks?'added':approvals?'outcomes':work?'tasks':'hires';
  const series={
    hires:{singular:'hire',plural:'hires',label:'Hires',trend:'Cumulative active hires'},
    added:{singular:'workflow added',plural:'workflows added',label:'Additions',trend:'Total added'},
    revised:{singular:'revision saved',plural:'revisions saved',label:'Revisions',trend:'Total revisions'},
  };
  const countLabel=count=>count+' '+series[metric][count===1?'singular':'plural'];
  const totalText=total=>playbooks?countLabel(total)+' to date':total+' hired to date';
  const rangePicker=report.querySelector('[data-growth-range]');
  const custom=report.querySelector('[data-growth-custom]');
  const from=report.querySelector('[data-growth-from]'), to=report.querySelector('[data-growth-to]');
  const rangeError=report.querySelector('[data-growth-range-error]');
  const rangeLabel=report.querySelector('[data-growth-range-label]');
  const countLabels=[...report.querySelectorAll(':scope > .heading [data-growth-count]')];
  const compactDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
  const fullDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
  const shortMonth=new Intl.DateTimeFormat('en-US',{month:'short',year:'numeric',timeZone:'UTC'});
  const fullMonth=new Intl.DateTimeFormat('en-US',{month:'long',year:'numeric',timeZone:'UTC'});
  const dayMs=86_400_000;
  const dateName=(day,format=compactDate)=>format.format(day*dayMs);
  let period='week', buckets=[], selected=0, selectedDay=history.asOf;
  let hovered=-1, focused=-1;
  const inputDate=day=>new Date(day*dayMs).toISOString().slice(0,10);
  const keys=approvals?['outcomes']:work?['tasks','outcomes','revisions']:playbooks?['added','revised']:['hires'];
  const enabled=new Set(keys);
  const workBuckets={};
  const workNames={tasks:'Tasks created',outcomes:'Deliverables created',revisions:'Revisions saved',added:'Workflows created',revised:'Revisions saved (training)'};
  for(const checkbox of (multiple?report.querySelectorAll('[data-work-series]'):[])) checkbox.addEventListener('change',()=>{
    if(checkbox.checked) enabled.add(checkbox.dataset.workSeries); else enabled.delete(checkbox.dataset.workSeries);
    plotChart(); renderDetails(buckets[selected]);
  });
  const earliest=Math.min(firstDay,presetRange('last3months',firstDay,history.asOf)[0]);
  let rangeStart,rangeEnd,visible,appliedPreset,appliedCustomRange;
  const partialPeriod=bucket=>bucket.partial && rangeEnd===history.asOf;

  function rangeName(bucket,format=compactDate) {
    if(period==='month') return dateName(bucket.day,format===fullDate?fullMonth:shortMonth);
    const start=Math.max(bucket.day,rangeStart), end=Math.min(bucket.end,rangeEnd);
    return dateName(start,format)+(end===start?'':' – '+dateName(end,format));
  }

  function shape(tag,attrs,value) {
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [key,attribute] of Object.entries(attrs)) node.setAttribute(key,attribute);
    if(value!==undefined) node.textContent=value;
    return node;
  }

  function plotChart() {
    const width=plot.clientWidth;
    if(!width) return;
    const left=34, right=width-10, axisWidth=Math.max(1,right-left), height=252;
    const top=work || playbooks?30:18, totalBase=142, barsTop=182, barsBase=222;
    const activeKeys=multiple?keys.filter(key=>enabled.has(key)):[metric];
    const seriesBuckets=multiple?activeKeys.map(key=>workBuckets[key]):[buckets];
    const actualMax=Math.max(0,...seriesBuckets.map(series=>series.at(-1).total));
    const interval=Math.max(1,Math.ceil(actualMax/4));
    const highest=interval*4;
    const maxCount=seriesBuckets.reduce((peak,series)=>series.reduce((max,bucket)=>Math.max(max,bucket.items.length),peak),1);
    const column=axisWidth/buckets.length, barWidth=Math.min(multiple?30:62,column*(multiple ? .25 : .56));
    const x=index=>left+(index+.5)*column;
    const y=value=>totalBase-(totalBase-top)*value/highest;
    const barY=count=>barsBase-(barsBase-barsTop)*count/maxCount;
    const line=(x1,y1,x2,y2,className)=>shape('line',{x1,y1,x2,y2,class:className});
    const text=(x,y,value,anchor='middle',className='')=>shape('text',{x,y,'text-anchor':anchor,class:className},value);
    const grid=Array.from({length:5},(_,index)=>{
      const value=index*interval, level=y(value);
      return [line(left,level,right,level,'growth-gridline'),text(left-7,level+4,value,'end')];
    }).flat();
    const marks=[];
    const lines=[];
    const endpoints=[];
    if(work || playbooks){
      marks.push(text(left,11,'Cumulative totals','start','growth-chart-heading'));
      marks.push(text(left,161,'Counts per '+period,'start','growth-chart-heading'));
    }
    const labelGap=period==='week'?108:period==='month'?82:54;
    const ticks=Math.max(1,Math.ceil(labelGap/column));
    for(const [index,bucket] of buckets.entries()){
      const first=index===0, last=index===buckets.length-1;
      if(first || last || (index%ticks===0 && index<=buckets.length-1-ticks)){
        const date=period==='week'&&column<125?dateName(Math.max(bucket.day,rangeStart)):rangeName(bucket);
        const axisLabel=date+(partialPeriod(bucket)?' · so far':'');
        const position=first&&!last?left:last&&!first?right:x(index);
        marks.push(text(position,height-9,axisLabel,first&&!last?'start':last&&!first?'end':'middle'));
      }
    }
    for(const [seriesIndex,series] of seriesBuckets.entries()){
      const seriesKey=activeKeys[seriesIndex];
      const style=multiple?(seriesKey==='outcomes'?' growth-approved':['revisions','revised'].includes(seriesKey)?' growth-revisions':''):'';
      const points=[[left,y(0)],...series.map((bucket,index)=>[x(index),y(bucket.total)])];
      let path='M '+points[0].join(' ');
      for(let index=1;index<points.length;index++){
        const [lastX,lastY]=points[index-1], [nextX,nextY]=points[index];
        const middle=(lastX+nextX)/2;
        path+=' C '+[middle,lastY,middle,nextY,nextX,nextY].join(' ');
      }
      lines.push(shape('path',{d:path+' H '+right,class:'growth-line'+style}));
      const total=series.at(-1).total;
      const label=playbooks?total+(seriesKey==='added'?' workflow':' revision')+(total===1?'':'s'):work?total+' '+(approvals?'outcomes':seriesKey==='outcomes'?'deliverables':seriesKey):countLabel(total);
      endpoints.push({y:y(total)-8,label,style});
      for(const [index,bucket] of series.entries()){
        const count=bucket.items.length;
        const center=x(index)+(multiple?(seriesIndex-(seriesBuckets.length-1)/2)*barWidth*1.16:0), barTop=barY(count);
        const active=index===selected || index===hovered || index===focused;
        if(count) marks.push(shape('rect',{x:center-barWidth/2,y:barTop,width:barWidth,height:barsBase-barTop,rx:2,
          class:'growth-bar'+style+(active?' growth-bar-active':'')}));
        if(active && (!multiple || column>=32)) marks.push(text(center,barTop-5,count,'middle','growth-value'));
        if(column>=26 || active || index===series.length-1){
          lines.push(shape('circle',{cx:x(index),cy:y(bucket.total),r:active?4:2.7,class:'growth-dot'+style}));
        }
      }
    }
    endpoints.sort((a,b)=>a.y-b.y);
    for(let index=1;index<endpoints.length;index++) if(endpoints[index].y-endpoints[index-1].y<16) endpoints[index].y=endpoints[index-1].y+16;
    for(const endpoint of endpoints){
      marks.push(text(right-2,endpoint.y,endpoint.label,'end','growth-end-label'+endpoint.style));
    }
    svg.setAttribute('viewBox','0 0 '+width+' '+height);
    svg.setAttribute('aria-label',approvals?visible.outcomes.length+' outcomes approved. Bars show counts per '+period+'.':multiple?activeKeys.map(key=>visible[key].length+' '+workNames[key].toLowerCase()).join(', ')+'. Bars show counts per '+period+'.':playbooks?countLabel(actualMax)+'. Bars show '+series[metric].label.toLowerCase()+
      ' per '+period+'.':actualMax+' active AI hires. Bars show hires per '+period+'.');
    const highlight=shape('rect',{x:left+selected*column,y:top-3,width:column,height:barsBase-top+4,
      rx:Math.min(5,column/3),class:'growth-period-highlight'});
    svg.replaceChildren(highlight,...grid,line(left,barsBase,right,barsBase,'growth-gridline'),...lines,...marks);
  }

  function element(tag,value) {
    const node=document.createElement(tag);
    node.textContent=value;
    return node;
  }

  function workLink(title,key) {
    const link=element(key?'a':'span',title);
    if(key){
      link.href='../'+key.split('/').map(encodeURIComponent).join('/');
      link.dataset.doc=key;
    }
    return link;
  }

  function workList(title,events,isOutcome) {
    const section=element('section','');
    const heading=element('h3',title+' · '+events.length);
    section.append(heading);
    if(!events.length){
      section.append(element('p',isOutcome?(approvals?'No outcomes approved.':'No items created in this period.'):'No tasks created.'));
      return section;
    }
    const rows=items=>{
      const list=element('ul','');
      for(const item of items){
        const row=element('li','');
        const meta=element('p',dateName(item.day));
        if(isOutcome && item.taskTitle) meta.append(' · From task ',workLink(item.taskTitle,item.taskKey));
        else if(item.people) meta.append(' · '+item.people);
        row.append(workLink(item.title,item.key),meta);
        list.append(row);
      }
      return list;
    };
    const latest=[...events].reverse();
    section.append(rows(latest.slice(0,3)));
    if(latest.length>3){
      const more=element('details','');
      more.append(element('summary','Show all '+latest.length),rows(latest.slice(3)));
      section.append(more);
    }
    return section;
  }

  function renderDetails(bucket) {
    if(work || playbooks){
      const heading=element('h2',rangeText(Math.max(rangeStart,bucket.day),Math.min(rangeEnd,bucket.end))+
        (partialPeriod(bucket)?' · so far':''));
      const lists=element('div','');
      lists.className='growth-work-lists';
      if(playbooks) for(const key of keys.filter(key=>enabled.has(key))) lists.append(playbookList(key,workBuckets[key][selected].items));
      else if(approvals) lists.append(workList('Approved outcomes',bucket.items,true));
      else for(const key of keys.filter(key=>enabled.has(key))) lists.append(workList(workNames[key],workBuckets[key][selected].items,key!=='tasks'));
      details.replaceChildren(heading,lists);
      return;
    }
    const count=bucket.items.length;
    const title=rangeName(bucket,fullDate)+(partialPeriod(bucket)?' · so far':'');
    const heading=element('h2',title);
    const summary=element('p',playbooks?countLabel(count):countLabel(count)+' · '+totalText(bucket.total));
    details.replaceChildren(heading,summary);
    if(!count) return;
    details.append(activityList(bucket.items));
  }

  function playbookList(key,events) {
    const section=element('section','');
    section.append(element('h3',workNames[key]+' · '+events.length));
    if(!events.length){section.append(element('p','No activity in this period.'));return section;}
    const columns=element('div','');
    columns.className='growth-playbook-row growth-playbook-columns';
    columns.append(element('span','Persona'),element('span','Workflow'),element('span',key==='added'?'Current version':'Saved version'));
    const items=[...events].reverse();
    section.append(columns,activityList(items.slice(0,3)));
    if(items.length>3){
      const more=element('details','');
      more.className='growth-playbook-more';
      more.append(element('summary','Show '+(items.length-3)+' more'),activityList(items.slice(3)));
      section.append(more);
    }
    return section;
  }

  function activityList(items) {
    const list=element('ul','');
    list.className='growth-roster';
    const groups=new Map();
    for(const item of items){
      if(!groups.has(item.day)) groups.set(item.day,[]);
      groups.get(item.day).push(item);
    }
    for(const [day,hires] of groups){
      const group=element('li','');
      if(period!=='day') group.append(element('h3',dateName(day)));
      const rows=element('ul','');
      for(const item of hires){
        const row=element('li','');
        row.className=playbooks?'growth-playbook-row':'growth-hire-row';
        const name=element(item.profile?'a':'span',item.name);
        if(item.profile){
          name.href='../'+item.profile.split('/').map(encodeURIComponent).join('/');
          name.dataset.doc=item.profile;
        }
        row.append(name);
        if(item.title){
          const title=element('span',item.title);
          if(!playbooks) title.className='growth-hire-title';
          row.append(title);
        }
        if(playbooks) row.append(element('span','v'+item.version));
        rows.append(row);
      }
      group.append(rows);
      list.append(group);
    }
    return list;
  }

  function select(index,{day,focus=false}={}) {
    selected=index;
    selectedDay=day??Math.min(buckets[index].end,rangeEnd);
    const buttons=controls.children;
    for(let i=0;i<buttons.length;i++){
      buttons[i].tabIndex=i===index?0:-1;
      buttons[i].setAttribute('aria-pressed',String(i===index));
    }
    plotChart();
    renderDetails(buckets[index]);
    if(focus) buttons[index].focus({preventScroll:true});
  }

  function selectDay(day) {
    const index=buckets.findIndex(bucket=>bucket.day<=day && bucket.end>=day);
    if(index>=0) select(index,{day});
  }

  function setPeriod(nextPeriod) {
    period=nextPeriod;
    hovered=focused=-1;
    buckets=bucketsFor(visible[metric],rangeEnd,period,rangeStart);
    if(multiple) for(const key of keys) workBuckets[key]=bucketsFor(visible[key],rangeEnd,period,rangeStart);
    for(const button of periodButtons) button.setAttribute('aria-pressed',String(button.dataset.growthPeriod===period));
    if(label) label.textContent=approvals?'Approvals per '+period:series[metric].label+' per '+period;
    controls.style.setProperty('--growth-columns',buckets.length);
    controls.replaceChildren(...buckets.map((bucket,index)=>{
      const button=element('button','');
      button.type='button';
      button.dataset.bucket=String(index);
      button.setAttribute('aria-label',rangeName(bucket,fullDate)+(partialPeriod(bucket)?' so far':'')+
        (approvals?', '+bucket.items.length+' outcomes approved':multiple?', '+keys.map(key=>workBuckets[key][index].items.length+' '+workNames[key].toLowerCase()).join(', '):
          ', '+countLabel(bucket.items.length)+', '+totalText(bucket.total)));
      button.title=button.getAttribute('aria-label');
      return button;
    }));
    selectDay(selectedDay);
  }

  function applyRange(start,end,nextPeriod){
    rangeStart=start;
    rangeEnd=end;
    visible=Object.fromEntries(keys.map(key=>[key,(history[key] ?? []).filter(event=>event.day>=start && event.day<=end)]));
    if(selectedDay<start || selectedDay>end) selectedDay=end;
    if(rangeLabel) rangeLabel.textContent=rangeText(start,end);
    for(const label of countLabels){
      const key=label.dataset.growthCount, count=visible[key].length;
      label.textContent=key==='hires'?countLabel(count):count;
    }
    setPeriod(nextPeriod);
  }

  function showCustomRange(start,end) {
    custom.hidden=false;
    from.min=to.min=inputDate(filters.earliest());
    from.value=inputDate(start);
    to.value=inputDate(end);
    rangeError.textContent='';
  }

  function syncFilters({period:nextPeriod,preset,customRange}) {
    if(appliedPreset===preset && appliedCustomRange===customRange){
      if(period!==nextPeriod) setPeriod(nextPeriod);
      return;
    }
    appliedPreset=preset;
    appliedCustomRange=customRange;
    if(rangePicker) rangePicker.value=preset;
    if(custom){
      custom.hidden=preset!=='custom';
      if(!custom.hidden) showCustomRange(...customRange);
    }
    const dates=preset==='custom'?customRange:presetRange(preset,firstDay,history.asOf);
    applyRange(...dates,nextPeriod);
  }

  controls.addEventListener('click',event=>{
    const button=event.target.closest('[data-bucket]');
    if(button) select(Number(button.dataset.bucket));
  });
  const hoveredBucket=event=>Number(event.target.closest('[data-bucket]')?.dataset.bucket ?? -1);
  controls.addEventListener('pointerover',event=>{
    if(event.pointerType==='touch') return;
    const index=hoveredBucket(event);
    if(index===hovered) return;
    hovered=index;
    plotChart();
  });
  controls.addEventListener('pointerleave',()=>{
    hovered=-1;
    plotChart();
  });
  controls.addEventListener('focusin',event=>{
    focused=hoveredBucket(event);
    plotChart();
  });
  controls.addEventListener('focusout',()=>{
    focused=-1;
    plotChart();
  });
  controls.addEventListener('keydown',event=>{
    const steps={ArrowLeft:selected-1,ArrowRight:selected+1,Home:0,End:buckets.length-1};
    if(!Object.hasOwn(steps,event.key)) return;
    event.preventDefault();
    select(Math.min(buckets.length-1,Math.max(0,steps[event.key])),{focus:true});
  });
  rangePicker?.addEventListener('change',()=>{
    if(rangePicker.value==='custom'){
      showCustomRange(rangeStart,rangeEnd);
      from.focus();
    } else {
      custom.hidden=true;
      rangeError.textContent='';
      filters.update({preset:rangePicker.value,customRange:undefined});
    }
  });
  custom?.addEventListener('submit',event=>{
    event.preventDefault();
    const start=Date.parse(from.value)/dayMs, end=Date.parse(to.value)/dayMs;
    if(!Number.isInteger(start) || !Number.isInteger(end) || start>end || start<filters.earliest() || end>history.asOf){
      rangeError.textContent='Choose a valid start and end date.';
      return;
    }
    rangeError.textContent='';
    filters.update({preset:'custom',customRange:[start,end]});
  });
  for(const button of periodButtons) button.addEventListener('click',()=>filters.update({period:button.dataset.growthPeriod}));
  filters.subscribe(earliest,syncFilters);
  window.addEventListener('hashchange',plotChart);
  if(typeof ResizeObserver==='function') new ResizeObserver(plotChart).observe(plot);
  else window.addEventListener('resize',plotChart);
}

const growthArgs='reportActivityBuckets,reportPresetRange,reportDateRangeText,sharedReportFilters';
export const teamGrowthScript='const initializeGrowthReport=('+growthReport.toString()+'); const reportActivityBuckets=('+
  activityBuckets.toString()+'); const reportPresetRange=('+reportRange.toString()+'); const reportDateRangeText=('+
  reportRangeText.toString()+'); const sharedReportFilters=('+createReportFilters.toString()+')(); initializeGrowthReport('+growthArgs+');';
export const playbookGrowthScript="initializeGrowthReport("+growthArgs+",'reports-playbooks');";
export const workGrowthScript="initializeGrowthReport("+growthArgs+",'reports-work');initializeGrowthReport("+growthArgs+",'reports-work-approvals');";

export const teamGrowthStyle=`
:is(#reports,#reports-playbooks,#reports-work):not(:target){display:none}
body:has(:is(#reports,#reports-playbooks,#reports-work):target) main>section:not(:is(#reports,#reports-playbooks,#reports-work):target){display:none}
:is(#reports,#reports-playbooks,#reports-work):target{min-height:85vh}
.report-tabs{display:flex;flex-wrap:wrap;width:fit-content;max-width:100%;gap:3px;padding:4px;background:var(--panel);border:1px solid var(--line);border-radius:11px;margin-bottom:18px}
.report-tabs a{padding:7px 13px;color:#4f5562;border-radius:7px;font-weight:550}
.report-tabs a:hover{background:#f0ecff;color:var(--accent)}
.report-tabs a[aria-current="page"]{background:var(--te-color-text);color:var(--te-color-on-dark);font-weight:650}
@media(max-width:540px){.report-tabs a{padding-inline:8px}}
.playbook-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:10px}
.playbook-metrics button{display:flex;flex-wrap:wrap;align-items:baseline;gap:3px 7px;padding:8px 12px;text-align:start;background:var(--panel);border:1px solid var(--line);border-radius:8px;color:inherit;cursor:pointer}
.playbook-metrics button[aria-pressed="true"]{border-color:var(--purple);background:#f0ecff}
.playbook-metrics strong{font-size:1.45rem;font-variant-numeric:tabular-nums}
.growth-playbook-row{display:grid;grid-template-columns:clamp(5rem,24%,10rem) minmax(0,1fr) clamp(4.3rem,22%,7rem);gap:8px;padding:5px 0;overflow-wrap:anywhere}
.growth-playbook-row+.growth-playbook-row{border-top:1px solid var(--line)}
.growth-playbook-row span:last-child{text-align:end}
.growth-playbook-columns{color:var(--muted);font-size:.85rem;margin-top:6px;border-bottom:1px solid var(--line)}
.growth-playbook-columns span:last-child{max-width:7.5rem}
.growth-playbook-more{margin-top:5px}
.growth-playbook-more summary{width:fit-content;color:var(--purple);cursor:pointer}
.growth-controls{display:grid;gap:8px}
.growth-filter-row,.growth-custom-range{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px}
.growth-custom-range[hidden]{display:none}
.growth-range{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:.85rem}
.growth-range-control{position:relative;display:inline-flex}
.growth-range-control::after{content:'';position:absolute;inset-inline-end:12px;top:50%;width:6px;height:6px;border:solid currentColor;border-width:0 1.5px 1.5px 0;transform:translateY(-70%) rotate(45deg);pointer-events:none}
.growth-range-control select{appearance:none;min-height:36px;padding:0 30px 0 11px;background:var(--panel);border:1px solid var(--te-color-line-strong);border-radius:8px;color:var(--te-color-text);font:inherit;font-weight:550;cursor:pointer}
.growth-range-control select:hover{border-color:#9a85d5;background:var(--te-color-purple-wash)}
.growth-range-control select:focus-visible{border-color:var(--purple);outline:2px solid var(--purple);outline-offset:2px}
@media(forced-colors:active){.growth-range-control::after{display:none}.growth-range-control select{appearance:auto;padding-inline-end:11px}}
.growth-range input,.growth-custom-range button{font:inherit;color:var(--te-color-text);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:6px 8px}
.growth-custom-range button{cursor:pointer}
.growth-range-error{color:var(--te-color-danger-ink);font-size:.85rem}
.growth-toggle{display:flex;gap:2px;padding:2px;border:1px solid var(--line);border-radius:7px;background:var(--panel)}
.growth-toggle button{padding:6px 10px;border:0;border-radius:5px;background:transparent;color:inherit;cursor:pointer}
.growth-toggle button[aria-pressed="true"]{background:#eee8ff;color:#3e297f}
.growth-card{background:var(--panel);border:1px solid var(--line);border-radius:9px;padding:14px;min-width:0}
.growth-legend{display:flex;flex-wrap:wrap;align-items:center;gap:5px 14px;margin-bottom:5px}
.growth-outcome{margin-top:3px;color:var(--muted);font-size:1.05rem}
.growth-outcome strong{color:var(--te-color-text);font-size:clamp(1.4rem,3vw,1.85rem);font-weight:650;font-variant-numeric:tabular-nums}
.growth-outcome-range{margin-inline-start:6px;font-size:.85rem;white-space:nowrap}
.growth-legend span{display:inline-flex;align-items:center;gap:5px;color:var(--muted);font-size:.85rem}
.growth-legend span::before{content:'';display:inline-block;width:12px;height:3px;border-radius:2px;background:var(--purple)}
.growth-legend .growth-legend-period::before{width:9px;height:9px;background:var(--purple);opacity:.68}
.growth-legend .growth-legend-outcomes::before{height:0;border-top:2px dashed #535b6d;background:none;border-radius:0}
.growth-plot{height:252px;position:relative;min-width:0}
.growth-plot svg{display:block;width:100%;height:100%}
.growth-plot text{fill:var(--muted);font-size:11px}
.growth-plot .growth-value{fill:currentColor;font-weight:600}
.growth-gridline{stroke:var(--line);stroke-width:1}
.growth-period-highlight{fill:var(--te-color-lime-wash)}
.growth-line{fill:none;stroke:var(--purple);stroke-width:2.5;stroke-linecap:round}
.growth-line.growth-revisions{stroke:#16836b;stroke-dasharray:2 4}
.growth-dot.growth-revisions{stroke:#16836b}
.growth-bar.growth-revisions{fill:#16836b}
.growth-plot .growth-end-label.growth-revisions{fill:#16836b}
.growth-legend label{display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-size:.85rem}
.growth-legend input{accent-color:var(--purple)}
.growth-legend .growth-series-outcomes input{accent-color:#535b6d}
.growth-legend .growth-series-revisions input,.growth-legend .growth-series-revised input{accent-color:#16836b}
.growth-line.growth-approved{stroke:#535b6d;stroke-dasharray:6 4}
.growth-dot{fill:var(--panel);stroke:var(--purple);stroke-width:1.7}
.growth-dot.growth-approved{stroke:#535b6d}
.growth-bar{fill:var(--purple);opacity:.66}
.growth-bar.growth-approved{fill:#535b6d}
.growth-bar-active{opacity:1}
.growth-plot .growth-end-label{fill:var(--accent);font-weight:650;stroke:var(--panel);stroke-width:3px;stroke-linejoin:round;paint-order:stroke}
.growth-plot .growth-end-label.growth-approved{fill:#535b6d}
.growth-plot .growth-chart-heading{font-weight:550}
.growth-work-totals{display:flex;flex-wrap:wrap;gap:5px 18px;margin-top:5px}
.growth-work-totals strong{font-size:1.45rem;font-variant-numeric:tabular-nums}
.growth-work-lists{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin-top:8px}
.growth-work-lists li{padding:6px 0;border-top:1px solid var(--line);overflow-wrap:anywhere}
.growth-work-lists h3{margin-bottom:4px}
.growth-work-lists summary{width:fit-content;color:var(--purple);cursor:pointer}
@media(max-width:540px){.growth-work-lists{grid-template-columns:minmax(0,1fr)}}
.growth-periods{position:absolute;inset:12px 10px 18px 34px;display:grid;grid-template-columns:repeat(var(--growth-columns),minmax(0,1fr))}
.growth-periods button{padding:0;min-width:0;border:0;background:none;cursor:pointer}
.growth-selection{margin-top:12px}
.growth-selection h2{font-size:1rem;margin:0 0 2px}
.growth-selection p,.growth-note{color:var(--muted);font-size:.85rem}
.growth-roster,.growth-roster ul{list-style:none;padding:0;margin:0}
.growth-roster{display:grid;gap:10px;margin-top:9px}
.growth-roster h3{color:var(--muted);font-size:.85rem;margin:0 0 2px}
.growth-hire-row{display:grid;grid-template-columns:clamp(6.5rem,26%,10rem) minmax(0,1fr);gap:8px;padding:5px 0;overflow-wrap:anywhere}
.growth-hire-row+.growth-hire-row{border-top:1px solid var(--line)}
.growth-hire-title{color:var(--muted)}
.growth-note{margin-top:8px}
`;
