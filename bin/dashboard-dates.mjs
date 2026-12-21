// This function also runs inside the static dashboard's bundled script.
export function formatDashboardDate(value, calendarDay = false) {
  if (typeof value !== 'string' || !value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return null;
  const dateOnly = calendarDay || /^\d{4}-\d{2}-\d{2}$/.test(value);
  return {
    label: date.toLocaleDateString('en-US',{dateStyle:'medium',...(dateOnly ? {timeZone:'UTC'} : {})}),
    datetime: dateOnly ? date.toISOString().slice(0,10) : date.toISOString()
  };
}

export function creationUsesCalendarDay(metadata) {
  const value = metadata?.createdAt;
  return typeof value==='string' && (/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Boolean(metadata.dateSources?.createdAt && /T00:00:00(?:\.000)?Z$/.test(value)));
}

export const hireUsesCalendarDay = creationUsesCalendarDay;

export function normalizeWorkspaceTimeZone(value) {
  if (typeof value !== 'string' || !/^[A-Za-z]/.test(value)) return undefined;
  try { return new Intl.DateTimeFormat('en',{timeZone:value}).resolvedOptions().timeZone; }
  catch { return undefined; }
}
