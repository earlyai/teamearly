// Serialized into the local dashboard. Preferences are local to this browser/company.
export function activityColumns(table, menu, company, changed) {
  const definitions=[['stamp','Last activity',160],['owner','Owner',64],['colleagues','AI colleagues',100],['title','Task',480],['outcomes','Outcomes',300],['status','Status',66],['departmentNames','Department',160],['workflows','Business Workflow',200],['approvedBy','Approved by',160],['created','Created',160],['completed','Completed',160],['steps','Plan steps',100]];
  const defaults=()=>({order:definitions.map(d=>d[0]),visible:definitions.slice(0,5).map(d=>d[0]),widths:{},sort:'stamp',descending:true});
  const key='early-teams:activity-columns:v2:'+company;
  let prefs=defaults();
  try {
    let saved=JSON.parse(localStorage.getItem(key));
    if(saved){
      const keys=new Set(definitions.map(d=>d[0]));
      prefs.order=[...new Set([...(Array.isArray(saved.order)?saved.order:[]).filter(k=>keys.has(k)),...prefs.order])];
      prefs.visible=Array.isArray(saved.visible)?[...new Set(['title',...saved.visible.filter(k=>keys.has(k))])]:prefs.visible;
      prefs.widths=Object.fromEntries(Object.entries(saved.widths||{}).filter(([k,v])=>keys.has(k)&&Number.isFinite(v)&&v>=48&&v<=1000));
      if(keys.has(saved.sort))prefs.sort=saved.sort;
      prefs.descending=typeof saved.descending==='boolean'?saved.descending:true;
    }
  }catch{/* Local storage can be unavailable for file URLs. */}
  const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
  const head=table.tHead.rows[0];head.replaceChildren();
  const heads=new Map();
  function save(){try{localStorage.setItem(key,JSON.stringify(prefs));}catch{}}
  function apply(){
    const custom=Object.keys(prefs.widths).length || prefs.visible.length!==5;
    let total=0;
    for(const [key,label,width] of definitions){
      const h=heads.get(key),visible=prefs.visible.includes(key),size=prefs.widths[key]||width;
      h.hidden=!visible;h.style.width=custom?size+'px':key==='title'?'auto':key==='outcomes'?'28%':size+'px';
      h.setAttribute('aria-sort',key===prefs.sort?(prefs.descending?'descending':'ascending'):'none');
      h.querySelector('.feed-column-arrow').textContent=key===prefs.sort?(prefs.descending?'↓':'↑'):'';
      h.querySelector('.resize-column').setAttribute('aria-valuenow',Math.round(h.getBoundingClientRect().width));
      if(visible)total+=size;
    }
    for(const row of table.rows){
      const cells=new Map([...row.cells].map(c=>[c.dataset.column,c]));
      const ordered=prefs.order.map(key=>cells.get(key)).filter(Boolean);
      for(const c of ordered)c.hidden=!prefs.visible.includes(c.dataset.column);
      // Moving a captured header disconnects its resize grip and cancels the drag.
      // Only reorder DOM nodes when the user actually changes column order.
      if(ordered.some((cell,index)=>row.cells[index]!==cell))row.append(...ordered);
    }
    table.style.width=custom?total+'px':'100%';
    table.style.minWidth=custom?'0':'1050px';
  }
  for(const [key,label,width] of definitions){
    const h=el('th');h.scope='col';h.dataset.column=key;
    if(key==='stamp')h.id='feed-date-heading';
    const button=el('button',label+' '),arrow=el('span');arrow.className='feed-column-arrow';arrow.setAttribute('aria-hidden','true');
    if(key==='stamp'){button.id='feed-sort';arrow.id='feed-sort-arrow';}
    button.append(arrow);button.onclick=()=>{prefs.descending=prefs.sort===key?!prefs.descending:['stamp','created','completed','steps'].includes(key);prefs.sort=key;save();changed();};
    const grip=el('span');grip.className='resize-column';grip.tabIndex=0;grip.setAttribute('role','separator');grip.setAttribute('aria-orientation','vertical');grip.setAttribute('aria-label','Resize '+label);grip.setAttribute('aria-valuemin','48');grip.setAttribute('aria-valuemax','1000');grip.title='Drag to resize; double-click to reset';
    const resize=size=>{prefs.widths[key]=Math.max(48,Math.min(1000,Math.round(size)));apply();};
    let drag;
    grip.onpointerdown=e=>{
      if(e.button!==0)return;
      // Preserve the rendered widths of every visible column when leaving fluid layout.
      for(const [column,heading] of heads)if(!heading.hidden)prefs.widths[column]=heading.getBoundingClientRect().width;
      drag={x:e.clientX,width:h.getBoundingClientRect().width};
      grip.setPointerCapture(e.pointerId);e.preventDefault();
    };
    grip.onpointermove=e=>{if(drag)resize(drag.width+e.clientX-drag.x);};
    grip.onpointerup=()=>{if(drag){drag=null;save();}};
    grip.onlostpointercapture=()=>{if(drag){drag=null;save();}};
    grip.ondblclick=()=>{delete prefs.widths[key];save();apply();};
    grip.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();resize(e.key==='Home'?48:e.key==='End'?1000:h.getBoundingClientRect().width+(e.key==='ArrowRight'?10:-10));save();};
    h.append(button,grip);head.append(h);heads.set(key,h);
  }
  const options=menu.querySelector('.column-options');
  function renderMenu(){
    options.replaceChildren();
    prefs.order.forEach((key,index)=>{
      const label=definitions.find(d=>d[0]===key)[1],row=el('div');row.className='column-option';
      const lab=el('label'),input=el('input');input.type='checkbox';input.value=key;input.checked=prefs.visible.includes(key);input.disabled=key==='title';
      input.onchange=()=>{prefs.visible=input.checked?[...prefs.visible,key]:prefs.visible.filter(k=>k!==key);save();changed();};
      lab.append(input,document.createTextNode(' '+label));row.append(lab);
      for(const delta of [-1,1]){const b=el('button',delta<0?'↑':'↓');b.type='button';b.setAttribute('aria-label','Move '+label+(delta<0?' earlier':' later'));b.disabled=index+delta<0||index+delta>=prefs.order.length;b.onclick=()=>{[prefs.order[index],prefs.order[index+delta]]=[prefs.order[index+delta],prefs.order[index]];save();apply();renderMenu();};row.append(b);}
      options.append(row);
    });
    const reset=el('button','Reset to default');reset.type='button';reset.className='column-reset';reset.onclick=()=>{prefs=defaults();save();renderMenu();changed();menu.open=false;menu.querySelector('summary').focus();};options.append(reset);
  }
  menu.onkeydown=e=>{if(e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus();}};
  const value=task=>{
    const v=task[prefs.sort];
    if(['stamp','created','completed'].includes(prefs.sort))return v?Date.parse(v):null;
    if(prefs.sort==='owner')return v?.name||null;
    if(prefs.sort==='colleagues')return v?.map(p=>p.name).join(', ')||null;
    if(prefs.sort==='outcomes')return v?.map(o=>o.title).join(', ')||null;
    if(prefs.sort==='steps')return v?.total?v.done/v.total:0;
    return Array.isArray(v)?v.join(', ')||null:v;
  };
  renderMenu();
  return {apply,compare:(a,b)=>{const x=value(a),y=value(b);if(x==null||x==='')return y==null||y===''?a.id.localeCompare(b.id):1;if(y==null||y==='')return -1;const result=typeof x==='number'?x-y:String(x).localeCompare(String(y),undefined,{numeric:true,sensitivity:'base'});return (prefs.descending?-1:1)*result||a.id.localeCompare(b.id);}};
}
