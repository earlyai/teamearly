import { approvedOutcomes, groupSegments } from './outcomes-folder.mjs';
import { looksFor } from './memory.mjs';
import { key } from './store.mjs';

export function outcomeGroup(entry, onInvalid) {
  const group = entry.record.location?.group;
  if (group !== undefined) {
    try {
      groupSegments(group);
      return group;
    } catch (error) {
      onInvalid?.(error);
    }
  }
  return entry.dir[2];
}

// Names that are not written like ordinary words.
const spelled = {gtm:'GTM', soc2:'SOC 2'};
export function outcomeGroupLabel(group) {
  return group.split('/').map(part => part.replace(/[-_]+/g, ' ')
    .replace(/^./u, char => char.toUpperCase())
    .replace(/\b(?:gtm|soc2)\b/gi, word => spelled[word.toLowerCase()])).join(' / ');
}

export function outcomeGroups(data, fn) {
  key(fn, 'department key');
  const counts = new Map();
  for (const entry of looksFor([{ kind: 'output', where: { department: fn } }], () => approvedOutcomes(data))) {
    if (entry.dir[1] !== fn) continue;
    const group = outcomeGroup(entry);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b))
    .map(([group, count]) => ({group, label:outcomeGroupLabel(group), count}));
}
