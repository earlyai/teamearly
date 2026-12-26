export function taskOutputSearch(){
  const input=document.getElementById('task-output-search');
  if(!input) return;
  const results=document.getElementById('task-output-results');
  const table=input.parentElement.querySelector('.task-scroll');
  const filter=()=>{
    const query=input.value.trim().toLowerCase();
    results.hidden=!query;
    table.hidden=Boolean(query);
    let count=0;
    for(const row of results.querySelectorAll('[data-output-name]')){
      row.hidden=!row.dataset.outputName.toLowerCase().includes(query);
      if(!row.hidden) count++;
    }
    results.querySelector('p').hidden=count!==0;
  };
  input.addEventListener('input',filter);
  filter();
}

// Runs inside the generated file:// dashboard. Only a per-output preference is writable.
export function outcomeControls(){
  const config=document.getElementById('outcome-config');
  if(!config) return;
  const entries=JSON.parse(config.dataset.entries);
  let root;
  const key='early-teams:outcome-view:'+config.dataset.company;
  const manage=document.getElementById('manage-outcomes');
  manage?.addEventListener('click',()=>{
    const editing=document.getElementById('outcomes').classList.toggle('editing');
    manage.setAttribute('aria-pressed',String(editing));
    manage.title=editing?'Finish editing':'Edit Outcomes';
    manage.setAttribute('aria-label',manage.title);
  });
  // A series row or its button names every run's output ID, separated by spaces.
  const listed=ids=>ids.split(' ').map(id=>entries.find(e=>e.id===id)).filter(Boolean);
  const layout=()=> {
    for(const card of document.querySelectorAll('[data-entry]')){
      const e=entries.find(e=>e.id===card.dataset.entry);
      if(e) card.hidden=!e.visible;
    }
    for(const row of document.querySelectorAll('[data-series]')) row.hidden=!listed(row.dataset.series).some(e=>e.visible);
    for(const input of document.querySelectorAll('[data-list-output]')){
      const found=listed(input.dataset.listOutput);
      if(found.length && input.dataset.show==='true') input.hidden=found.some(e=>e.visible);
    }
    const count=document.querySelector('.metrics a[href="#outcomes"] strong');
    // A series counts once; without rendered rows, count outputs.
    const rows=document.querySelectorAll('#outcomes .outcome-row');
    const total=rows.length ? [...rows].filter(row=>!row.hidden).length : entries.filter(e=>e.visible).length;
    if(count) count.textContent=total;
    if(manage){
      manage.hidden=!total;
      if(!total){
        document.getElementById('outcomes').classList.remove('editing');
        manage.setAttribute('aria-pressed','false');
        manage.title='Edit Outcomes';
        manage.setAttribute('aria-label',manage.title);
      }
    }
    for(const warning of document.querySelectorAll('[data-visibility-warning]')){
      if(entries.some(e=>e.id===warning.dataset.visibilityWarning && e.visible)) warning.remove();
    }
    document.dispatchEvent(new Event('early-teams:outcomes-changed'));
  };
  // Cache only confirmed writes for this exact snapshot; the next generation reads disk.
  let cache={};
  try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.snapshot===config.dataset.snapshot) {
      cache=saved.values || {};
      for(const e of entries) if(typeof cache[e.id]==='boolean') e.visible=cache[e.id];
    }
  } catch { /* Storage may be unavailable. */ }
  layout();
  const read=async(dir,name)=>JSON.parse(await (await (await dir.getFileHandle(name)).getFile()).text());
  document.addEventListener('click',async event=>{
    const input=event.target.closest('button[data-list-output]');
    if(!input) return;
    const visible=input.dataset.show==='true';
    // Hiding or adding back a series changes every run of it.
    const changes=listed(input.dataset.listOutput).filter(v=>v.visible!==visible);
    if(!changes.length) return;
    input.disabled=true;
    let saved=0;
    try {
      if(!window.showDirectoryPicker) throw Error('Open the local dashboard in Chrome or Edge to save this change.');
      root ??= await window.showDirectoryPicker({mode:'readwrite',id:'early-teams-workspace'});
      if((await read(root,'company.json')).id!==config.dataset.company) {
        root=undefined;throw Error('Choose this company’s workspace folder, the one containing company.json.');
      }
      // Check every run before writing any, so a stale series changes nothing.
      const dirs=[];
      for(const e of changes){
        let dir=root;
        for(const part of e.dir) dir=await dir.getDirectoryHandle(part);
        const record=await read(dir,'output.json');
        if(record.id!==e.id || record.currentApprovedRevisionId!==e.revision ||
          !record.revisions.some(r=>r.id===e.revision && r.approval && r.producedBy?.taskId===e.task))
          throw Error('This output changed. Refresh the dashboard before changing its visibility.');
        dirs.push(dir);
      }
      for(const [i,e] of changes.entries()){
        const file=await dirs[i].getFileHandle('outcome-visibility.json',{create:true});
        const writer=await file.createWritable();
        await writer.write(JSON.stringify({visible})+'\n');
        await writer.close();
        saved++;
        e.visible=visible;
        cache[e.id]=visible;
        try {localStorage.setItem(key,JSON.stringify({snapshot:config.dataset.snapshot,values:cache}));} catch {}
      }
    } catch(error) {
      root=undefined;
      // In-memory state only changes after each write, so the list still matches disk.
      if(error.name!=='AbortError') window.alert((saved ? 'Visibility was saved for '+saved+' of '+changes.length+' runs. ' :
        'Visibility was not saved. ')+error.message);
    } finally {input.disabled=false;layout();}
  });
}

// Runs inside the generated dashboard: search, department filter, sort, page size and series runs
// for the Approved outcomes list. Without JavaScript every section stays open and complete.
export function outcomeFinder(){
  const band=document.getElementById('outcomes');
  const toolbar=band?.querySelector('.outcome-toolbar');
  if(!toolbar) return;
  const PAGE=5, sortKey='early-teams:outcome-sort';
  const views=band.querySelector('.outcome-view'), toggle=views.querySelector('.outcome-search-toggle');
  const modes=[...views.querySelectorAll('[data-outcome-mode]')], noPins=band.querySelector('.outcome-no-pins');
  const company=document.getElementById('outcome-config')?.dataset.company;
  const pinKey=company && 'early-teams:outcome-pins:'+company;
  const pins=new Set();
  try {
    const saved=pinKey && JSON.parse(localStorage.getItem(pinKey));
    if(Array.isArray(saved)) for(const id of saved) if(typeof id==='string') pins.add(id);
  } catch { /* In-memory pins still work. */ }
  const input=document.getElementById('outcome-q'), sort=document.getElementById('outcome-sort');
  const status=band.querySelector('.outcome-status'), noResults=band.querySelector('.outcome-noresults');
  const note=band.querySelector('.outcome-hidden-note');
  const sections=[...band.querySelectorAll('.outcome-dept')], chips=[...band.querySelectorAll('.chip')];
  const rows=[...band.querySelectorAll('.outcome-row')];
  // Rows move between the department's latest list and their own folder group.
  const home=new Map(rows.map(row=>[row,row.parentElement]));
  const rowsOf=new Map(sections.map(section=>[section,[...section.querySelectorAll('.outcome-row')]]));
  const expanded=new Set();
  let department='', mode='recent', showHidden=false, timer;
  // A pin on a recurring series follows it when a new run is approved.
  const ids=row=>(row.dataset.series || row.dataset.entry).split(' ');
  const isPinned=row=>ids(row).some(id=>pins.has(id));
  const plural=(n,one,many=one+'s')=>n+' '+(n===1?one:many);
  for(const row of rows){
    const title=row.querySelector('.outcome-title');
    title.dataset.text=title.textContent;
  }
  for(const toggle of band.querySelectorAll('.runs-toggle')){
    const list=document.getElementById(toggle.getAttribute('aria-controls'));
    list.hidden=true;
    toggle.addEventListener('click',()=>{
      const open=toggle.getAttribute('aria-expanded')!=='true';
      toggle.setAttribute('aria-expanded',String(open));
      list.hidden=!open;
    });
  }
  try { if(localStorage.getItem(sortKey)==='title') sort.value='title'; } catch { /* Storage may be unavailable. */ }
  const mark=(link,query)=>{
    const text=link.dataset.text;
    link.textContent='';
    if(!query){ link.textContent=text; return; }
    const lower=text.toLowerCase();
    for(let at=0;;){
      const found=lower.indexOf(query,at);
      if(found<0){ link.append(text.slice(at)); break; }
      const match=document.createElement('mark');
      match.textContent=text.slice(found,found+query.length);
      link.append(text.slice(at,found),match);
      at=found+query.length;
    }
  };
  const describe=list=>{
    const series=list.filter(row=>row.dataset.series);
    const singles=list.length-series.length;
    if(!series.length) return plural(singles,'outcome');
    const runs=series.reduce((n,row)=>n+row.dataset.series.split(' ').length,0);
    return [singles?plural(singles,'outcome'):'',plural(series.length,'series','series'),plural(runs,'run')].filter(Boolean).join(' · ');
  };
  const compare=(a,b)=>!toolbar.hidden && sort.value==='title' ?
    a.dataset.title.localeCompare(b.dataset.title) : b.dataset.approved.localeCompare(a.dataset.approved);
  const apply=()=>{
    const raw=input.value.trim(), query=raw.toLowerCase();
    const shown=row=>showHidden || !row.hidden;
    const counts=new Map();
    // matched counts listed outcomes for the status line; onScreen also counts hidden rows shown by "Show".
    let matched=0, onScreen=0;
    const recent=!query && mode==='recent';
    for(const section of sections){
      const key=section.dataset.function, inScope=!department || department===key;
      const sectionRows=rowsOf.get(section);
      const hits=sectionRows.filter(row=>query ? query.split(/\s+/).every(word=>row.dataset.search.includes(word)) : mode!=='pinned' || isPinned(row));
      for(const row of sectionRows){
        const hit=hits.includes(row);
        row.classList.toggle('is-filtered',!hit || !inScope);
        mark(row.querySelector('.outcome-title'),hit?query:'');
        const pin=row.querySelector('.outcome-pin'), pinned=isPinned(row);
        const label=(pinned?'Unpin ':'Pin ')+row.querySelector('.outcome-title').dataset.text;
        pin.setAttribute('aria-label',label);
        pin.setAttribute('aria-pressed',String(pinned));
        pin.title=label;
      }
      const listed=hits.filter(row=>!row.hidden);
      counts.set(key,listed.length);
      if(inScope) matched+=listed.length;
      const visible=hits.filter(shown);
      if(inScope) onScreen+=visible.length;
      // Recent shows the first five of the department, whatever their folder group. Pins do not change it.
      const collapsed=recent && !expanded.has(key);
      const first=collapsed ? [...visible].sort(compare).slice(0,PAGE) : [];
      for(const row of [...sectionRows].sort(compare)){
        row.classList.toggle('is-over-limit',collapsed && visible.includes(row) && !first.includes(row));
        home.get(row).append(row);
      }
      const latest=section.querySelector('.outcome-latest');
      latest.append(...first);
      latest.hidden=!first.length;
      for(const group of section.querySelectorAll('.outcome-category')){
        const listing=[...group.querySelectorAll('.outcome-row')].filter(row=>
          shown(row) && !row.classList.contains('is-filtered') && !row.classList.contains('is-over-limit'));
        group.hidden=!listing.length;
        group.querySelector('.outcome-group-count').textContent=listing.length;
      }
      const more=section.querySelector('.outcome-more');
      more.hidden=!recent || visible.length<=PAGE;
      more.textContent=expanded.has(key) ? 'Show fewer' : 'Show all '+visible.length;
      more.setAttribute('aria-expanded',String(expanded.has(key)));
      section.querySelector('.count').textContent=describe(listed);
      section.hidden=!inScope || !visible.length;
      if(!section.hidden && (query || mode==='pinned')) section.open=true;
    }
    const total=rows.filter(row=>!row.hidden).length;
    for(const chip of chips){
      const key=chip.dataset.dept;
      chip.querySelector('.n').textContent=key ? counts.get(key) ?? 0 : [...counts.values()].reduce((a,b)=>a+b,0);
      chip.setAttribute('aria-pressed',String(key===department));
    }
    const heading=band.querySelector('.outcome-total');
    if(heading) heading.textContent=plural(total,'outcome');
    // Shown whenever something could be on screen but the search or filter leaves nothing.
    noResults.hidden=!rows.some(shown) || onScreen>0 || (!query && mode==='pinned');
    noPins.hidden=Boolean(query) || mode!=='pinned' || onScreen>0;
    for(const button of modes) button.setAttribute('aria-pressed',String(!query && mode===button.dataset.outcomeMode));
    const label=sections.find(section=>section.dataset.function===department)?.dataset.label;
    status.textContent=total && (query || department) ? 'Showing '+matched+' of '+plural(total,'outcome')+(label ? ' in '+label : '')+
      (raw ? ' matching ‘'+raw+'’' : '') : '';
    const hidden=rows.filter(row=>row.hidden).length;
    if(note){
      note.hidden=!hidden || !total;
      note.querySelector('span').textContent=plural(hidden,'outcome');
    }
    for(const button of band.querySelectorAll('.outcome-show-hidden')){
      const inNote=Boolean(button.closest('.outcome-hidden-note'));
      if(!inNote) button.hidden=!hidden;
      button.setAttribute('aria-pressed',String(showHidden));
      button.textContent=showHidden ? 'Hide again' : inNote ? 'Show' : 'Show hidden';
    }
    band.classList.toggle('show-hidden',showHidden && hidden>0);
    for(const alert of band.querySelectorAll('.outcome-alert')) if(!alert.querySelector('li')) alert.remove();
  };
  const openSearch=open=>{
    toolbar.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(open) input.focus();
    else { input.value=''; department=''; }
    apply();
  };
  views.hidden=false;
  toggle.addEventListener('click',()=>openSearch(toolbar.hidden));
  for(const button of modes) button.addEventListener('click',()=>{
    mode=button.dataset.outcomeMode;
    openSearch(false);
  });
  input.addEventListener('input',()=>{ clearTimeout(timer); timer=setTimeout(apply,150); });
  input.addEventListener('keydown',event=>{ if(event.key==='Escape' && input.value){ event.preventDefault(); input.value=''; apply(); } });
  document.addEventListener('keydown',event=>{
    if(event.key!=='/' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if(window.location.hash!=='#outcomes') return;
    event.preventDefault();
    openSearch(true);
  });
  sort.addEventListener('change',()=>{ try { localStorage.setItem(sortKey,sort.value); } catch { /* Storage may be unavailable. */ } apply(); });
  for(const chip of chips) chip.addEventListener('click',()=>{ department=chip.dataset.dept; apply(); });
  for(const section of sections) section.querySelector('.outcome-more').addEventListener('click',()=>{
    const key=section.dataset.function;
    if(!expanded.delete(key)) expanded.add(key);
    apply();
  });
  band.addEventListener('click',event=>{
    const pin=event.target.closest('.outcome-pin');
    if(pin){
      const row=pin.closest('.outcome-row'), rowIds=ids(row);
      if(isPinned(row)) for(const id of rowIds) pins.delete(id);
      else pins.add(rowIds[0]);
      if(pinKey) try {localStorage.setItem(pinKey,JSON.stringify([...pins]));} catch { /* Storage is optional. */ }
      apply();
      if(!row.classList.contains('is-filtered') && !row.classList.contains('is-over-limit')) pin.focus({preventScroll:true});
      else modes.find(button=>button.dataset.outcomeMode===mode)?.focus();
    }
    if(event.target.closest('[data-clear-search]')){ input.value=''; apply(); input.focus(); }
    if(event.target.closest('[data-all-departments]')){ department=''; apply(); }
    if(event.target.closest('.outcome-show-hidden')){ showHidden=!showHidden; apply(); }
  });
  document.addEventListener('early-teams:outcomes-changed',apply);
  apply();
}
