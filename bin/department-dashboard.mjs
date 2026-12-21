import {outcomeInventory} from './task-outcome-report.mjs';
import {basename,dirname,isAbsolute,relative,sep} from 'node:path';
import {outcomeStorageDisplayRoot,outcomeStorageSettings} from './outcome-storage.mjs';
import { departments, departmentBriefPath } from './organization.mjs';
import { departmentStorage } from './department-knowledge.mjs';
import { departmentTopicStatus,companyKnowledgeTopics } from './onboarding.mjs';
import { departmentTopicGroup,departmentTopicInventory } from './department-topics.mjs';
import { isolatedHtml } from './text-direction.mjs';
import { icon } from './ui-kit/icons.mjs';

const escape = value => String(value).replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character]));

const metricIcons = {
  ai: 'bot',
  humans: 'people_team',
  tasks: 'checkmark_circle',
  outcomes: 'layer',
  knowledge: 'book_open',
};
const metricIcon = kind => '<span class="company-metric-icon metric-'+kind+'" aria-hidden="true">'+icon(metricIcons[kind])+'</span>';

// CloudStorage mounts can share a relative folder layout across Macs. Store only that layout,
// never the generating user's absolute path. For other mounts the shared label is the fallback.
function portableOutcomeFolder(workspace, folder) {
  if(!workspace || !folder || !isAbsolute(workspace) || !isAbsolute(folder)) return '';
  let cloud=dirname(workspace);
  while(basename(cloud)!=='CloudStorage' && cloud!==dirname(cloud)) cloud=dirname(cloud);
  if(basename(cloud)!=='CloudStorage') return '';
  const fromCloud=relative(cloud,folder);
  if(!fromCloud || fromCloud==='..' || fromCloud.startsWith('..'+sep) || isAbsolute(fromCloud)) return '';
  return '../'+relative(workspace,folder).split(sep).map(encodeURIComponent).join('/')+'/';
}

export function departmentConfiguration(data, company, org, tasks, outcomes, docLink, companySettings='', {knowledgeActions=''}={}) {
  // Portable labels only; no absolute path or private content is embedded.
  const locationLabel=(root,label='')=>{
    if(!root) return escape(label || 'Company folder');
    const parts=String(root).split(/[\\/]+/).filter(Boolean);
    const cloud=parts.some(part=>/^OneDrive(?:$|[- ])/i.test(part));
    const icon=cloud ? '<svg class="storage-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true" focusable="false"><path d="M7 18a5 5 0 1 1 .6-10A6 6 0 0 1 19 10a4 4 0 0 1 0 8Z"/></svg>' : '';
    return icon+escape(cloud?'OneDrive':'Local folder')+(label ? ' · '+isolatedHtml(label,escape(label)) : '');
  };
  const entries = [{isCompany:true,functionKey:'@company',name:company.name ?? 'Company',teamIds:[]},
    ...departments(org).filter(department=>department.functionKey !== 'leadership')
      .sort((a,b)=>Number(b.functionKey==='marketing')-Number(a.functionKey==='marketing'))];
  const outcomeLocations = new Map(entries.filter(entry=>!entry.isCompany).map(({functionKey})=>[functionKey,outcomeStorageSettings(data,functionKey)]));
  const departmentFolders = entries.filter(entry=>!entry.isCompany).flatMap(({functionKey,name})=>
    outcomeLocations.get(functionKey).locations.map(({id,label})=>{
      const root=outcomeStorageDisplayRoot(company.id,id);
      return {id,name,label,root,folder:portableOutcomeFolder(data.root,root)};
    }));
  const folderLink = folder => folder ? '<a class="company-local-folder" data-company-local-folder="'+escape(folder)+'" hidden>Open local folder</a>' : '<small class="company-folder-unavailable">Folder link unavailable.</small>';
  const storageDisclosure = (title,location,folder) =>
    '<details class="department-storage"><summary><strong>'+isolatedHtml(title,escape(title))+'</strong><span class="storage-location">'+
    location+'</span></summary><div class="storage-path">'+folderLink(folder)+'</div></details>';
  const workspaceFolder = data.root ? '../' : '';
  const folderForRoot = root => root === data.root ? workspaceFolder : portableOutcomeFolder(data.root,root);
  const pathSettings = storageDisclosure('Workspace folder',locationLabel(data.root),workspaceFolder)+
    departmentFolders.map(({name,label,root,folder})=>{
      const title=name+' outcomes';
      return storageDisclosure(title,locationLabel(root,label.toLowerCase()===title.toLowerCase() ? '' : label),folder);
    }).join('');
  const panels = entries.map((department,index) => {
    const {functionKey,name,teamIds} = department;
    const isCompany=department.isCompany===true;
    const outcomeStorage=outcomeLocations.get(functionKey);
    const outcomeLocation=outcomeStorage?.locations.find(v=>v.id===outcomeStorage.defaultStorageId);
    const outcomeFolder=departmentFolders.find(folder=>folder.id===outcomeLocation?.id);
    const contextParts=isCompany ? ['knowledge','context.md'] : departmentBriefPath(functionKey);
    const storage = isCompany ? {root:null,defaultRoot:null} : departmentStorage(data,company.id,functionKey);
    const knowledgeRoot=storage.defaultRoot ?? data.root;
    const existingContextRoot=storage.root ?? data.root;
    const local = storage.root ? '' : data.read(contextParts,true) ?? '';
    const sharedCatalog=storage.config?.catalog ?? [];
    const topics = isCompany ? companyKnowledgeTopics(local) : storage.root ? departmentTopicInventory(sharedCatalog,functionKey).map(topic=>({
      ...topic,status:sharedCatalog.some(saved=>saved.title===topic.title) ? topic.status : 'Not indexed'
    })) : departmentTopicStatus(local,functionKey);
    const ready = topics.filter(topic=>['Ready','Needs confirmation'].includes(topic.status));
    const hires = org.hires.filter(hire=>(isCompany || teamIds.includes(hire.teamId)) && !hire.retiredAt);
    const humanIds = new Set(isCompany ? (org.humans ?? []).map(human=>human.id) : org.positions.filter(seat=>teamIds.includes(seat.teamId)).map(seat=>seat.humanId).filter(Boolean));
    hires.forEach(hire=>{if(hire.humanId)humanIds.add(hire.humanId);});
    const hireIds = new Set(hires.map(hire=>hire.id));
    const taskCount = isCompany ? tasks.length : tasks.filter(task=>task.steps.some(step=>hireIds.has(step.contributorId))).length;
    const outcomeCount = outcomeInventory(outcomes.filter(outcome=>isCompany || outcome.dir?.[1]===functionKey)).length;
    const page = isCompany ? '#overview' : '#org/'+encodeURIComponent(functionKey);
    const metric = (kind,label,value)=>'<a href="'+(isCompany ? {'AI personas':'#overview',Humans:'#overview',Tasks:'#tasks',Outcomes:'#reports-work'}[label] : page)+'">'+metricIcon(kind)+'<strong>'+value+'</strong><span>'+label+'</span></a>';
    const contextLink = storage.root ? 'href="'+escape(storage.url)+'"' : docLink(...contextParts);
    const contextKey=contextParts.join('/');
    const selectionAttrs='data-knowledge-doc="'+escape(contextKey)+'"'+(storage.root ? ' data-knowledge-external="true"' : '');
    const firstTopic=topics.find(topic=>['Ready','Needs confirmation'].includes(topic.status)) ?? topics[0];
    const statusLabel=status=>({'Ready':'Has content','Needs confirmation':'Needs review','Empty':'Empty','Not indexed':'Not indexed'}[status] ?? status);
    const statusMark=status=>status==='Ready'?'●':status==='Needs confirmation'?'◐':status==='Empty'?'○':'?';
    const catalog = (isCompany ? [['company','Categories']] : [['shared','Shared'],['specific','Department-specific'],['custom','Custom']]).map(([group,label])=>{
      const items=isCompany ? topics : topics.filter(topic=>departmentTopicGroup(topic.title,functionKey)===group);
      return items.length ? '<section class="department-category-group" data-category-group="'+group+'">'+(isCompany?'':'<h4>'+label+
        ' <small>'+items.length+'</small></h4>')+'<ul class="department-catalog">'+items.map(topic=>
          '<li><button type="button" class="knowledge-category" '+selectionAttrs+' data-knowledge-topic="'+escape(topic.title)+
          '"'+(topic.overview?' data-knowledge-overview="true"':'')+' data-knowledge-status="'+escape(statusLabel(topic.status))+'" aria-pressed="false"'+
          (topic===firstTopic?' data-knowledge-default':'')+' aria-label="'+escape(topic.title+' — '+statusLabel(topic.status)+'. Open category')+'">'+
          '<span class="knowledge-status '+(topic.status==='Ready'?'has-content':topic.status==='Needs confirmation'?'needs-review':'')+'" aria-hidden="true">'+statusMark(topic.status)+
          '</span><span class="knowledge-category-title">'+isolatedHtml(topic.title,escape(topic.title))+'</span><span aria-hidden="true">›</span></button></li>').join('')+'</ul></section>' : '';
    }).join('');
    const storageRows = isCompany ? pathSettings :
      storageDisclosure('Knowledge storage',locationLabel(knowledgeRoot),folderForRoot(knowledgeRoot))+
      (storage.root !== storage.defaultRoot ? storageDisclosure('Existing context',locationLabel(existingContextRoot),folderForRoot(existingContextRoot)) : '')+
      storageDisclosure('Outcomes storage',
        outcomeLocation ? locationLabel(outcomeFolder?.root,outcomeLocation.label) : locationLabel(data.root),
        outcomeLocation ? outcomeFolder?.folder : workspaceFolder);
    const settingsCommands = isCompany ?
      '<h4>Onboard or update knowledge</h4><code>/teamearly:company-onboard</code>' :
      '<h4>Update knowledge or storage</h4><p>Run as this department’s head or the CEO persona.</p>'+
      '<p>Change storage</p><code>/teamearly:department storage set '+escape(name)+'</code>'+
      '<p>Change outcome storage</p><code>/teamearly:department outcome-storage '+escape(name)+'</code>'+
      '<p>Onboard or update knowledge</p><code>/teamearly:department onboard '+escape(name)+'</code>';
    return '<section data-department-config-panel="'+escape(functionKey)+'" '+(index ? 'hidden' : '')+'>'+
      '<div class="heading"><h3>'+isolatedHtml(name,escape(name))+'</h3><a href="'+page+'">'+(isCompany?'Organization':'Open department')+' →</a></div>'+
      '<div class="department-counts">'+metric('ai','AI personas',hires.length)+metric('humans','Humans',humanIds.size)+metric('tasks','Tasks',taskCount)+metric('outcomes','Outcomes',outcomeCount)+
      '<button type="button" class="knowledge-metric" '+selectionAttrs+'>'+metricIcon('knowledge')+'<strong>'+(storage.root && !sharedCatalog.length ? '—' : ready.length)+
      '</strong><span>'+(storage.root ? 'Indexed sections' : 'Knowledge sections')+'</span></button></div>'+
      '<details class="department-knowledge" open><summary>Knowledge</summary><div class="knowledge-toolbar">'+
      '<span>'+(storage.root ? 'Content stays in department storage' : ready.length+' of '+topics.length+' sections have content')+'</span>'+
      '<button type="button" class="knowledge-view-all" '+selectionAttrs+' aria-pressed="false">View all</button></div>'+
      '<div class="knowledge-workspace"><div class="department-category-groups">'+catalog+
      '<div class="knowledge-legend"><span>● Has content</span><span>◐ Needs review</span><span>○ Empty</span></div></div>'+
      '<section class="knowledge-detail" aria-labelledby="knowledge-heading-'+escape(functionKey)+'">'+
      '<h4 id="knowledge-heading-'+escape(functionKey)+'" data-knowledge-title>Select a category</h4><small data-knowledge-state></small>'+
      '<div class="md" data-knowledge-body></div>'+
      (storage.root ? '<a href="'+escape(storage.url)+'">Open storage index ↗</a>' : '')+'</section></div>'+(isCompany?knowledgeActions:'')+'</details>'+
      '<details class="department-setup '+(isCompany ? 'company-settings' : 'department-settings')+'"><summary>'+
      (isCompany ? 'Company settings' : 'Department settings')+'</summary><div class="settings-panel">'+
      (isCompany ? companySettings : '')+'<section class="settings-group"><h4>Storage</h4>'+storageRows+'</section>'+
      '<section class="settings-group">'+settingsCommands+'</section></div></details></section>';
  });
  return '<div class="department-configuration"><div class="department-tabs" role="group" aria-label="Company and departments">'+entries.map((department,index)=>
      '<button type="button" data-department-config="'+escape(department.functionKey)+'" aria-pressed="'+(index===0)+'">'+escape(department.isCompany?'Company':department.name)+'</button>').join('')+'</div>'+panels.join('')+'</div>';
}

export const departmentConfigurationStyle = `
.department-configuration{margin-top:24px}.department-configuration>summary{font-size:1.2rem;font-weight:550;cursor:pointer}
.department-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}.department-tabs button{padding:7px 12px;border:1px solid var(--line);background:var(--panel);border-radius:6px;color:inherit;cursor:pointer}.department-tabs button[aria-pressed=true]{background:var(--lime);border-color:transparent}
[data-department-config-panel][hidden]{display:none}.department-counts{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px;margin:16px 0}.department-counts a,.knowledge-metric{display:grid;gap:2px;color:inherit;text-decoration:none}.knowledge-metric{background:transparent;border:0;padding:0;text-align:left;font:inherit;cursor:pointer}.department-counts strong{font-size:1.5rem}.department-counts span{color:var(--muted)}
.storage-icon{display:inline-block;vertical-align:middle;margin-right:6px;color:var(--te-color-external);flex-shrink:0}.department-storage{overflow-wrap:anywhere;margin:12px 0}.department-configuration details{margin:12px 0}.department-configuration details summary{cursor:pointer}.department-setup code{display:block;margin:6px 0 12px;overflow-wrap:anywhere;user-select:all}.department-catalog li{display:flex;justify-content:space-between;gap:12px;padding:5px 0}.department-catalog small{color:var(--muted)}
.department-category-groups{display:grid;align-content:start;gap:20px}.department-category-group h4{margin:0 0 8px}.department-category-group h4 small{color:var(--muted);font-weight:400}.department-catalog{list-style:none;padding:0;margin:0}
.knowledge-workspace{display:grid;grid-template-columns:minmax(220px,1fr) minmax(0,1.5fr);gap:24px;margin-top:16px;align-items:start}.knowledge-toolbar{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-top:12px;color:var(--muted);flex-wrap:wrap}.knowledge-view-all{background:transparent;color:var(--purple);border:1px solid var(--line);border-radius:7px;padding:7px 12px;cursor:pointer}.knowledge-category{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;border-radius:7px;padding:10px;background:transparent;color:inherit;cursor:pointer;font:inherit}.knowledge-category:hover{background:var(--rail)}.knowledge-category[aria-pressed=true]{background:var(--lime);color:var(--te-color-text)}.knowledge-category-title{flex:1;overflow-wrap:anywhere}.department-catalog li{padding:2px 0}.knowledge-status{color:var(--muted)}.knowledge-status.has-content{color:#246b42}.knowledge-status.needs-review{color:#995000}.knowledge-legend{display:flex;gap:12px;flex-wrap:wrap;color:var(--muted);font-size:.8rem}.knowledge-detail{padding:18px;border:1px solid var(--line);border-radius:10px;background:var(--panel);min-width:0}.knowledge-detail h4{margin:0 0 5px}.knowledge-detail>small{display:block;color:var(--muted);margin-bottom:16px}.knowledge-detail .md{overflow-wrap:anywhere}.knowledge-detail .md pre{white-space:pre-wrap}.knowledge-detail .md table{display:block;max-width:100%;overflow:auto}.knowledge-detail .md img{max-width:100%}.knowledge-detail [data-knowledge-body]:empty::before{content:'Choose a category to read its saved content.';color:var(--muted)}
.department-counts a,.department-counts .knowledge-metric{grid-template-columns:auto minmax(0,1fr);align-items:center;column-gap:10px;padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--panel)}
.department-counts :is(a,button):hover{border-color:var(--purple)}.department-counts .company-metric-icon{display:grid;place-items:center;grid-row:1 / span 2;width:var(--te-size-control-md);height:var(--te-size-control-md);border-radius:var(--te-radius-md);background:var(--te-color-purple-tint);color:var(--te-color-purple-ink)}.company-metric-icon svg{width:var(--te-size-icon-sm);height:var(--te-size-icon-sm)}
.department-counts .metric-humans{background:var(--te-color-panel-sunken);color:var(--te-color-dept-engineering)}.department-counts .metric-tasks{background:var(--te-color-teal-tint);color:var(--te-color-teal-ink)}.department-counts .metric-outcomes{background:var(--te-color-lime-tint);color:var(--te-color-lime-ink)}.department-counts .metric-knowledge{background:var(--te-color-orange-tint);color:var(--te-color-orange-ink)}
#company .department-configuration summary{list-style:none;display:flex;align-items:center;gap:8px}#company .department-configuration summary::-webkit-details-marker{display:none}#company .department-configuration summary::before{content:'';width:6px;height:6px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg);margin-inline:3px 5px}#company .department-configuration details[open]>summary::before{transform:rotate(45deg)}
.department-storage summary{flex-wrap:wrap}
.department-storage .storage-location{color:var(--muted);overflow-wrap:anywhere}
.storage-path{padding:var(--te-space-1) 0 0 var(--te-space-5)}
.company-local-folder{display:block;overflow-wrap:anywhere;font:inherit}
.company-local-folder[hidden]{display:none}
.company-folder-unavailable{display:block;color:var(--muted)}
.settings-panel{margin-top:var(--te-space-2);padding:var(--te-space-4);background:var(--te-color-panel);border:var(--te-border-width-hairline) solid var(--te-color-line);border-radius:var(--te-radius-lg)}
.settings-panel .company-status{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr));gap:var(--te-space-3);margin:0}
.settings-panel .company-status dd{overflow-wrap:anywhere}
.settings-group:first-child{margin-top:0;padding-top:0;border-top:0}
.settings-group{margin-top:var(--te-space-4);padding-top:var(--te-space-4);border-top:var(--te-border-width-hairline) solid var(--te-color-line)}
.settings-group h4{margin:0 0 var(--te-space-2);font-size:var(--te-font-size-md);font-weight:var(--te-font-weight-strong)}
.settings-group .department-storage{margin:0}
.settings-group .department-storage+.department-storage{border-top:var(--te-border-width-hairline) solid var(--te-color-line)}
.settings-group .department-storage summary{padding:var(--te-space-2) 0}
.settings-group .department-storage strong{font-weight:var(--te-font-weight-medium)}
.settings-group .storage-path{padding-bottom:var(--te-space-3)}
.settings-group code{width:fit-content;max-width:100%;margin:0;padding:var(--te-space-2) var(--te-space-3);border-radius:var(--te-radius-md);background:var(--te-color-panel-subtle)}
#company .workflow-index-heading{flex-wrap:wrap;gap:var(--te-space-2);margin-block-end:var(--te-space-3)}
#company [data-company-workflow-layout] .te-segments{justify-self:start}
#company [data-company-workflow-layout] .te-tabpanel{min-inline-size:0}
.company-workflow-group{margin-block:var(--te-space-4)}
.company-workflow-group>p{color:var(--muted);margin-block:var(--te-space-1) var(--te-space-2)}
.company-workflow-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,var(--te-size-sidebar)),1fr));gap:var(--te-space-3);margin-block-start:var(--te-space-2)}
.company-workflow-cards .te-card-meta{display:grid}
.workflow-card-owner{display:flex;align-items:center;gap:var(--te-space-2);overflow-wrap:anywhere}
.workflow-owner-role{display:block}
.company-workflow-group [data-workflow-summary]{font-weight:var(--te-font-weight-regular)}
.company-workflow-group .te-table-wrap{margin-block-start:var(--te-space-2)}
@media(max-width:760px){.knowledge-workspace{grid-template-columns:1fr}.knowledge-category,.knowledge-view-all{min-height:44px}}
`;

export function departmentConfigurationNavigation() {
  const tabs=[...document.querySelectorAll('[data-department-config]')];
  const panels=[...document.querySelectorAll('[data-department-config-panel]')];
  const groups=[...document.querySelectorAll('#company [data-workflow-department]')];
  const emptyWorkflowLists=[...document.querySelectorAll('#company [data-empty-department-workflows]')];
  const layouts=[...document.querySelectorAll('#company [data-company-workflow-layout] [role="tab"]')];
  function showLayout(selected) {
    for (const option of layouts) {
      const active=option===selected;
      option.setAttribute('aria-selected',String(active));
      option.tabIndex=active ? 0 : -1;
      document.getElementById(option.getAttribute('aria-controls')).hidden=!active;
    }
  }
  layouts.forEach((button,index)=>{
    button.addEventListener('click',()=>showLayout(button));
    button.addEventListener('keydown',event=>{
      const next={ArrowLeft:1-index,ArrowRight:1-index,Home:0,End:layouts.length-1}[event.key];
      if (next===undefined) return;
      event.preventDefault();
      showLayout(layouts[next]);
      layouts[next].focus();
    });
  });
  if(window.location.protocol==='file:'){
    for(const link of document.querySelectorAll('[data-company-local-folder]')){
      const url=new URL(link.dataset.companyLocalFolder,window.location.href);
      link.href=url.href;
      link.textContent=decodeURIComponent(url.pathname).replace(/\/$/,'');
      link.hidden=false;
    }
  }
  function select(key) {
    if(!tabs.some(tab=>tab.dataset.departmentConfig===key)) key='@company';
    tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.departmentConfig===key)));
    panels.forEach(panel=>{panel.hidden=panel.dataset.departmentConfigPanel!==key;});
    groups.forEach(group=>{group.hidden=key!=='@company' && group.dataset.workflowDepartment!==key;});
    const hasWorkflows=groups.some(group=>!group.hidden);
    emptyWorkflowLists.forEach(empty=>{empty.hidden=hasWorkflows;});
  }
  function restore() {
    // A local file cannot change its query string through history. Keep its selection in history
    // state; web pages use the shareable query parameter. A local URL can still carry an initial key.
    const url=new URL(window.location.href);
    const localKey=url.protocol==='file:' ? window.history.state?.companyDepartment : null;
    select(localKey || url.searchParams.get('department') || '@company');
  }
  tabs.forEach(tab=>tab.addEventListener('click',()=>{
    const key=tab.dataset.departmentConfig;
    const url=new URL(window.location.href);
    url.hash='company';
    select(key);
    try {
      if(url.protocol==='file:') window.history.pushState({companyDepartment:key},'',url.href);
      else {
        if(key==='@company') url.searchParams.delete('department');else url.searchParams.set('department',key);
        window.history.pushState(null,'',url.href);
      }
    } catch { return; }
    window.dispatchEvent(new Event('hashchange'));
  }));
  window.addEventListener('popstate',restore);
  window.addEventListener('hashchange',restore);
  restore();
}
export function departmentConfigurationScript() {
  return '('+departmentConfigurationNavigation.toString()+')();';
}
