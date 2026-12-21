const taskWidths=[180,520,150,190,140,150,150,180,110,180];
const meetingWidths=[175,540,160,210,80];

export function columnMenu(columns,companyKey,kind='task'){
  const label='Choose '+kind+' columns', defaults=kind==='task'?taskWidths:meetingWidths;
  const required=kind==='task'?'Task':'Meeting analysis';
  return '<details class="column-settings" data-company="'+companyKey+'" data-kind="'+kind+'"><summary aria-label="'+label+'" title="'+label+'"><svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16m6-16v16"/></svg></summary><div class="column-options"><div>'+columns.map((name,i)=>
    '<div class="column-option"><label><input type="checkbox" data-width="'+defaults[i]+'" value="'+name+'" '+(i<5?'checked ':'')+(name===required?'disabled':'')+'> '+name+'</label>'+['earlier','later'].map((dir,j)=>'<button type="button" data-move="'+(j?1:-1)+'" aria-label="Move '+name+' '+dir+'" title="Move '+dir+'">'+(j?'&#8595;':'&#8593;')+'</button>').join('')+'</div>'
  ).join('')+'</div><button type="button" data-reset-columns class="column-reset">Reset to default</button></div></details>';
}

export function initializeTaskColumns(menu=document.querySelector('#tasks .column-settings'),table=document.querySelector('.aligned-tasks'),resetSort){
  if(!menu || !table) return;
  const kind=menu.dataset.kind||'task';
  const key='early-teams:'+kind+'-columns:v1:'+menu.dataset.company;
  const controls=[...menu.querySelectorAll('input')], cells=Array.from(table.rows,row=>Array.from(row.cells));
  const options=controls.map(c=>c.closest('.column-option'));
  let saved;
  try { saved=JSON.parse(localStorage.getItem(key)); } catch { /* Storage is optional on local files. */ }
  const names=controls.map(c=>c.value);
  const oldOrder=Array.isArray(saved?.order)?saved.order:[];
  const previousNames={'Business workflow':'Playbook','Department':'Organization','Last updated (UTC)':'Last activity (UTC)'};
  const remembered=oldOrder.map(name=>names.find(current=>previousNames[current]===name)??name);
  const oldestTaskOrder=['Task','Worked by','Business workflow','Status','Last updated (UTC)','Department','Approved by','Completed (UTC)','Plan steps'];
  const oldestMeetingOrder=['Meeting analysis','Analyzed by','Call date & time (local)','Type'];
  const oldDefaults=kind==='task'?oldestTaskOrder:oldestMeetingOrder;
  const usedOldDefault=oldOrder.length===oldDefaults.length && remembered.every((name,i)=>name===oldDefaults[i]);
  const rememberedOrder=usedOldDefault ? [] : remembered.filter(name=>names.includes(name));
  const order=[...new Set([...rememberedOrder,...names])];
  function arrange(){
    const indices=order.map(name=>names.indexOf(name));
    for(const row of cells) row[0].parentElement.append(...indices.map(i=>row[i]));
    options[0].parentElement.append(...indices.map(i=>options[i]));
    indices.forEach((i,pos)=>{
      const buttons=options[i].querySelectorAll('button');
      buttons[0].disabled=pos===0;
      buttons[1].disabled=pos===indices.length-1;
    });
  }
  const sizes=controls.map(toggle=>{
    const oldName=previousNames[toggle.value];
    const pref=saved?.[toggle.value+' width'] ?? (oldName ? saved?.[oldName+' width'] : undefined);
    if(!toggle.disabled && typeof pref?.visible==='boolean') toggle.checked=pref.visible;
    return Number.isInteger(pref?.width) && pref.width>=80 && pref.width<=1000 ? pref.width : Number(toggle.dataset.width);
  });
  function apply(persist){
    let total=0;
    const prefs={order};
    controls.forEach((toggle,i)=>{
      const visible=toggle.disabled || toggle.checked, width=sizes[i], head=cells[0][i];
      for(const row of cells) row[i].hidden=!visible;
      head.style.width=width+'px';
      head.querySelector('.resize-column').setAttribute('aria-valuenow',width);
      if(visible) total+=width;
      prefs[toggle.value+' width']={visible,width};
    });
    table.style.width=total+'px';
    table.style.minWidth='0';
    if(persist) try { localStorage.setItem(key,JSON.stringify(prefs)); } catch { /* Keep session layout. */ }
  }
  controls.forEach((toggle,i)=>{
    const grip=cells[0][i].querySelector('.resize-column');
    for(const button of options[i].querySelectorAll('button')) button.addEventListener('click',()=>{
      const from=order.indexOf(toggle.value), to=from+Number(button.dataset.move);
      if(to<0 || to>=order.length)return;
      [order[from],order[to]]=[order[to],order[from]];
      arrange();apply(true);
      (button.disabled?options[i].querySelector('button:not(:disabled)'):button)?.focus();
    });
    let drag;
    const resize=(width,save)=>{sizes[i]=Math.max(80,Math.min(1000,Math.round(width)));apply(save);};
    grip.addEventListener('pointerdown',e=>{
      if(e.button!==0 || drag)return;
      grip.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,width:sizes[i]};
      e.preventDefault();
    });
    grip.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId) resize(drag.width+e.clientX-drag.x,false);});
    grip.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){resize(drag.width+e.clientX-drag.x,true);drag=null;}});
    grip.addEventListener('lostpointercapture',()=>{if(drag){resize(drag.width,false);drag=null;}});
    grip.addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      e.preventDefault();
      resize(e.key==='Home'?80:e.key==='End'?1000:sizes[i]+(e.key==='ArrowRight'?10:-10),true);
    });
    grip.addEventListener('dblclick',()=>resize(Number(toggle.dataset.width),true));
  });
  menu.addEventListener('input',()=>apply(true));
  menu.querySelector('[data-reset-columns]')?.addEventListener('click',()=>{
    order.splice(0,order.length,...names);
    controls.forEach((toggle,i)=>{
      toggle.checked=toggle.defaultChecked;
      sizes[i]=Number(toggle.dataset.width);
    });
    try { localStorage.removeItem(key); } catch { /* Keep session layout. */ }
    arrange();
    apply(false);
    resetSort?.();
    menu.open=false;
    menu.querySelector('summary').focus();
  });
  arrange();
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}});
  apply(false);
}

export function initializeTableSort(table) {
  if (!table) return;
  const heads=Array.from(table.querySelectorAll('th'));
  const body=table.tBodies[0], defaultRows=Array.from(body.rows);
  const defaultHead=heads.find(head=>head.getAttribute('aria-sort'));
  const defaultDirection=defaultHead?.getAttribute('aria-sort');
  const clearSort=()=>heads.forEach(head=>head.removeAttribute('aria-sort'));
  for (const head of heads) head.querySelector('button')?.addEventListener('click',()=>{
    const current=head.getAttribute('aria-sort');
    const descending=current==='ascending' || (current===null && head.dataset.sort==='number');
    clearSort();
    head.setAttribute('aria-sort',descending?'descending':'ascending');
    const value=row=>row.cells[head.cellIndex].dataset.value??row.cells[head.cellIndex].innerText.trim();
    const rows=Array.from(body.rows).sort((a,b)=>{
      const x=value(a), y=value(b);
      if (!x || !y) return Number(!x)-Number(!y);
      const comparison=head.dataset.sort==='number' ? Number(x)-Number(y) : x.localeCompare(y,undefined,{numeric:true,sensitivity:'base'});
      return descending ? -comparison : comparison;
    });
    body.append(...rows);
  });
  return ()=>{
    body.append(...defaultRows);
    clearSort();
    if(defaultHead) defaultHead.setAttribute('aria-sort',defaultDirection);
  };
}
