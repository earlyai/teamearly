import { personaRepository, personaView } from './persona-config.mjs';
import { disk as fs } from './memory.mjs';
import path from 'node:path';
import { digest, json, key, requireThat } from './store.mjs';

export function organizationPaths(schemaVersion) {
  const prefix = schemaVersion >= 2 ? ['organization'] : [];
  return { orgPath: [...prefix, 'organization.json'], peoplePath: [...prefix, 'people'] };
}

export const departmentBriefPath = functionKey => ['knowledge','teams',key(functionKey,'department key'),'brief.md'];

/**
 * The internal ID of a new department's team, worked out from the department's key. Early doesn't keep it, so every
 * load of a company has to come to the same one: review tokens include it, and a hire names it.
 */
export const departmentTeamId = functionKey => 'team_' + digest('department:' + functionKey).slice(0, 32);

export function departments(org) {
  const groups = new Map();
  for (const team of org.teams) {
    if (!groups.has(team.functionKey)) groups.set(team.functionKey, []);
    groups.get(team.functionKey).push(team);
  }
  return [...groups].map(([functionKey,teams]) => {
    const saved = org.departments?.find(item => item.functionKey === functionKey);
    const label = functionKey.replaceAll('-', ' ').replace(/^./, character => character.toUpperCase());
    return {
      functionKey,
      name:saved?.name ?? (teams.length === 1 ? teams[0].name : label),
      purpose:saved ? saved.purpose : (teams.length === 1 ? teams[0].purpose ?? null : null),
      teamIds:teams.map(team => team.id),
      ...(saved?.recordMetadata ? {recordMetadata:saved.recordMetadata} : {})
    };
  });
}

// Position IDs, not occupant IDs, anchor the chart. Older workspaces get the
// same projection on every read; only a confirmed org edit persists it.
export function leadershipSeat(org, team) {
  const kind = team ? 'function-lead' : 'ceo';
  const teams = team ? org.teams.filter(t => t.functionKey === team.functionKey) : [];
  const belongs = p => teams.some(t => t.id === p.teamId);
  let seat = org.positions.find(p => p.kind === kind && (!team || belongs(p)));
  if (!seat) {
    const legacy = org.positions.filter(p => !p.kind && (team
      ? belongs(p) && p.roleId === team.functionKey + '/vp-' + team.functionKey
      : p.roleId === 'ceo'));
    if (legacy.length === 1) seat = legacy[0];
  }
  if (!seat) {
    const home = teams[0];
    seat = { id: home ? 'lead_' + home.id : 'position_ceo', teamId: home?.id ?? null };
    requireThat(!org.positions.some(p => p.id === seat.id), 'Reserved leadership position ID is already in use');
    org.positions.push(seat);
  }
  seat.kind = kind;
  seat.title ??= team ? 'Head of ' + (teams.length === 1 ? team.name : team.functionKey) : 'CEO';
  seat.reportsToPositionId = team ? leadershipSeat(org, null).id : null;
  return seat;
}

export function withHierarchy(org) {
  leadershipSeat(org, null);
  for (const team of org.teams) {
    const members = org.positions.filter(p => p.teamId === team.id && (!p.kind || p.kind === 'member'));
    if (members.some(p => p.hireId) || org.positions.some(p => p.teamId === team.id && p.kind === 'function-lead')) {
      const leader = leadershipSeat(org, team);
      for (const member of members) if (member !== leader) member.reportsToPositionId = leader.id;
    }
  }
  const seats = new Map(org.positions.map(p => [p.id, p]));
  const hires = new Map(org.hires.map(h => [h.id, h]));
  for (const p of seats.values()) {
    const occupant = hires.get(p.hireId);
    if (occupant) occupant.managerId = seats.get(p.reportsToPositionId)?.hireId ?? null;
  }
  const byTeam = new Map(org.teams.map(t => [t.id, t]));
  const leads = new Map(org.positions.filter(p => p.kind === 'function-lead').map(p => [byTeam.get(p.teamId)?.functionKey, p]));
  for (const t of org.teams) t.leadId = leads.get(t.functionKey)?.hireId ?? null;
  return org;
}

function fileInfo(file) {
  try { return fs.lstatSync(file); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

export function migrateOrganization(data, company) {
  requireThat(company.schemaVersion === 1, 'Organization layout is already current');
  const destination = path.join(data.root, 'organization');
  const source = path.join(data.root, 'organization.json');
  const people = path.join(data.root, 'people');
  requireThat(!fileInfo(destination), 'Organization folder already exists; resolve it before migrating');
  data.load(data.orgPath);
  const peopleInfo = fileInfo(people);
  requireThat(!peopleInfo || peopleInfo.isDirectory(), 'Expected a real people directory');
  fs.mkdirSync(destination, { mode: 0o700 });
  const moved = [];
  function move(from) {
    const to = path.join(destination, path.basename(from));
    fs.renameSync(from, to);
    moved.push([from, to]);
  }
  try {
    move(source);
    if (peopleInfo) move(people);
    data.write(['company.json'], json({ ...company, schemaVersion: 2 }));
  } catch (error) {
    try {
      for (const [from, to] of moved.reverse()) fs.renameSync(to, from);
      fs.rmdirSync(destination);
    } catch (rollbackError) {
      throw new Error('Migration interrupted; stop writes and inspect both layouts: ' + rollbackError.message);
    }
    throw error;
  }
  return { schemaVersion: 2, moved: moved.map(([, to]) => path.relative(data.root, to)) };
}

const marker = '<!-- Generated by Early Teams. Edit the organization record through the plugin. -->';
const md = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replace(/[\\`*_{}[\]()#+!|]/g, '\\$&');
/**
 * Whether a persona title says more than its role ID, so it replaces the role ID on the org chart
 * card and team page. The title comes from the persona profile, which falls back to the hire's role title.
 */
export const hasOwnTitle = (title, roleId) => Boolean(title) &&
  title.toLowerCase() !== roleId.split('/').at(-1).replaceAll('-', ' ').toLowerCase();
const roleLabel = (roleId) => md(roleId.split('/').at(-1).replaceAll('-', ' ')) +
  (roleId.startsWith('custom/') ? ' (custom role)' : '');

export function refreshTeamReadmes(data, company, org) {
  if (company.schemaVersion < 2) return;
  const used = new Set();
  const config = personaRepository(data);
  for (const team of org.teams) {
    const base = team.name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '').slice(0, 72) || 'team';
    let slug = base;
    for (let number = 2; used.has(slug); number++) slug = base + '-' + number;
    used.add(slug);
    const target = ['organization', 'teams', slug, 'README.md'];
    const existing = data.read(target, true);
    requireThat(existing === undefined || existing.startsWith(marker),
      'Team README is not generated by TeamEarly: ' + target.join('/'));
    const seat = org.positions.find(p => p.kind === 'function-lead' && p.teamId === team.id);
    const lead = org.hires.find(h => h.id === team.leadId);
    const hires = org.hires.filter((hire) => hire.teamId === team.id);
    const head = org.humans.find(h => h.id === seat?.humanId);
    const open = org.positions.filter((position) => position.teamId === team.id && !position.hireId && !position.humanId);
    const lines = [marker, '', '# ' + md(team.name), '', '**Lead:** ' + md(head?.name ?? lead?.name ?? (seat ? 'Open' : 'Not staffed')),
      '', md(team.purpose), '', '## People', ''];
    if (!hires.length) lines.push('No hires yet.');
    for (const hire of hires) {
      const hireId = key(hire.id, 'hire ID');
      const view = personaView(config, hire);
      const customised = view.state.revisions.some(entry => !entry.bookkeeping);
      const links = [
        ['Role', 'role.md', view.profile.role],
        ['Onboarding', 'onboarding.md'],
        ...view.workflowIds.map(id => {
          const {title, content} = view.getPlaybook(id);
          return [md(title), 'playbooks/'+id+'.md', content];
        }),
        ['Guidance', 'guidance.md', view.guidance()]
      ].filter(([, file, effective]) => {
        const saved = data.read([...data.peoplePath, hireId, ...file.split('/')], true);
        return saved !== undefined && (file === 'onboarding.md' || saved === effective);
      }).map(([label, file]) => `[${label}](../../people/${hireId}/${file})`);
      if (customised) links.push('[Persona configuration](../../../dashboard/index.html#teams)');
      const human = org.humans.find(p => p.id === hire.humanId);
      lines.push(`- **${human ? md(human.name) + ' (human) | ' : ''}${md(hire.name)}${human ? ' (AI)' : ''}**: ${human ? md(human.title) + ' (human) | ' + md(view.profile.title || human.title) + ' (AI role)' : hasOwnTitle(view.profile.title, hire.roleId) ? md(view.profile.title) : roleLabel(hire.roleId)}${links.length ? ' | ' + links.join(' · ') : ''}`);
    }
    lines.push('', '## Open positions', '');
    if (!open.length) lines.push('No open positions.');
    else for (const position of open) lines.push('- ' + (position.title ? md(position.title) : roleLabel(position.roleId)));
    const readme = lines.join('\n') + '\n';
    if (data.read(target, true) !== readme) data.write(target, readme);
  }
  // A renamed team gets a README under its new name; remove the generated one it left behind.
  for (const slug of data.dirs(['organization', 'teams'])) {
    const stale = ['organization', 'teams', slug, 'README.md'];
    if (!used.has(slug) && data.read(stale, true)?.startsWith(marker)) data.remove(stale);
  }
}
