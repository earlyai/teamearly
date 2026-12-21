// Text direction for user-written text on the dashboard (Hebrew only).
//
// The dashboard chrome stays English and left to right. Each block of
// user-written text (a name, a workflow description, a paragraph, a list item,
// a table cell) gets its own direction, decided here when the page is rendered:
//
// 1. Code spans, URLs, email addresses and paths are left out of the count:
//    they always read left to right.
// 2. Count Hebrew letters (U+05D0–U+05EA, U+05EF–U+05F2) and Latin letters.
// 3. The block is right to left when it has at least one Hebrew letter and
//    Hebrew letters >= Latin letters. Otherwise it is left to right.
//
// A Hebrew sentence that starts with an English word ("Early עוזרת…") is
// therefore right to left, where dir="auto" would choose left to right.
// Bidi isolate marks (U+2066–U+2069) are not letters, so text wrapped in
// RLI…PDI is counted like any other text.

// Pure function: also serialized into the offline dashboard's reader script.
export function textDirection(text) {
  const counted=String(text ?? '')
    .replace(/`[^`]*`/g,' ')
    .replace(/(?:https?:\/\/|mailto:|www\.)\S+/gi,' ')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g,' ')
    .replace(/[^\s֐-׿]*[\/\\][^\s֐-׿]*/g,' ');
  const hebrew=(counted.match(/[א-תׯ-ײ]/g) ?? []).length;
  if(!hebrew) return 'ltr';
  const latin=(counted.match(/[A-Za-zÀ-ÖØ-öø-ɏ]/g) ?? []).length;
  return hebrew>=latin ? 'rtl' : 'ltr';
}

// Pure function: also serialized. Text with no Hebrew letter keeps the page's
// left-to-right default, so English output needs no extra markup.
export function hasHebrew(text) {
  return /[א-תׯ-ײ]/.test(String(text ?? ''));
}

// Pure function: also serialized. The direction a list or table takes from its
// items or cells: right to left when at least half of the non-empty ones are.
export function majorityDirection(directions) {
  const known=directions.filter(Boolean);
  const rtl=known.filter(direction=>direction==='rtl').length;
  return rtl && rtl*2>=known.length ? 'rtl' : 'ltr';
}

/** HTML attributes for a server-rendered element holding user-written text (none without Hebrew). */
export function dirAttributes(text) {
  if (!hasHebrew(text)) return '';
  return textDirection(text)==='rtl' ? ' dir="rtl" lang="he"' : ' dir="ltr"';
}

/** Wrap already-escaped HTML for user-written text in a direction-isolating <bdi>. */
export function isolatedHtml(text, escapedHtml) {
  if (!hasHebrew(text)) return escapedHtml;
  return '<bdi' + dirAttributes(text) + '>' + escapedHtml + '</bdi>';
}
