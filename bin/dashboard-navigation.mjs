import { formatDashboardDate } from './dashboard-dates.mjs';

// Included in the generated page's CSP-hashed script, with no network or storage access.
export function dashboardNavigation(formatDate = formatDashboardDate) {
  document.querySelectorAll('.record-created time').forEach(time => {
    const date = formatDate(time.dateTime);
    if (date) time.textContent = date.label;
  });
  document.querySelectorAll('time.refresh-time').forEach(time => {
    const stamp = new Date(time.dateTime);
    if (!Number.isNaN(stamp.getTime())) time.textContent = stamp.toLocaleString(undefined, {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZoneName:'short'});
  });
  document.querySelectorAll('.replay-activity').forEach(button => button.addEventListener('click', () => {
    const stage = button.closest('.activity-stage');
    stage.classList.remove('is-replaying');
    void stage.offsetWidth;
    stage.classList.add('is-replaying');
  }));
  const chartExpand = document.getElementById('chart-expand');
  chartExpand?.addEventListener('click', () => {
    const chart = document.getElementById('company-chart');
    const expanded = chart.classList.toggle('is-expanded');
    chartExpand.setAttribute('aria-expanded', String(expanded));
    chartExpand.textContent = expanded ? 'Show less' : 'Show all';
  });
  const shell = document.querySelector('.shell');
  const toggle = document.getElementById('sidebar-toggle');
  const links = [...document.querySelectorAll('.sidebar nav a[href^="#"]')];
  const home = document.querySelector('.workspace-name[href^="#"]');
  const toTop=()=>window.scrollTo({top:0,left:0,behavior:'instant'});
  let sidebarDestination;
  for (const link of home ? [home,...links] : links) {
    link.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const destination=link.getAttribute('href');
      sidebarDestination=destination;
      if (window.location.hash===destination) {
        event.preventDefault();
        sidebarDestination=undefined;
        toTop();
      }
    });
  }
  function update() {
    if(window.location.hash==='#tasks'){window.location.replace('#activity');return;}
    const hash = window.location.hash || document.body?.dataset.start || '#overview';
    document.body?.classList.toggle('activity-feed-view',hash==='#activity');
    const primary = hash === '#company' ? '.nav-company' :
      hash === '#activity' || hash === '#tasks' || hash.startsWith('#meeting-analysis') ? '.nav-tasks' :
      hash === '#outcomes' ? '.nav-outcomes' : ['#reports','#reports-playbooks','#reports-work'].includes(hash) ? '.nav-reports' : '.nav-org';
    for (const link of links) {
      const selected = link.matches(primary) || link.classList.contains('org-link') && link.getAttribute('href') === hash;
      if (selected) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    for(const link of document.querySelectorAll('.activity-tabs a')){
      const selected=link.hash===(hash.startsWith('#meeting-analysis')?'#meeting-analysis':hash);
      if(selected)link.setAttribute('aria-current','page');
      else link.removeAttribute('aria-current');
    }
  }
  toggle?.addEventListener('click', () => {
    const collapsed = shell.classList.toggle('is-collapsed');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('title', label);
    toggle.querySelector('.nav-text').textContent = label;
  });
  window.addEventListener('hashchange', () => {
    update();
    const destination=sidebarDestination;
    if (!destination || window.location.hash!==destination) return;
    sidebarDestination=undefined;
    // Native hash navigation keeps fragment targets and browser history intact.
    window.requestAnimationFrame(()=>{
      if (!sidebarDestination && window.location.hash===destination) toTop();
    });
  });
  update();
}
export const navigationScript = `(${dashboardNavigation})(${formatDashboardDate});`;
