// Components of the TeamEarly UI kit. Server-side templates: every function returns an HTML string.
//
// From the TeamEarly design system (the design handoff, branch design/needs-you-two-layouts): its component CSS and
// template functions, trimmed to what the dashboard pages use.
//
// Read the rules at the top of base.mjs first: text parameters are escaped, user text is isolated, only parameters
// named *Html take markup, no URLs, no inline handlers, behaviour through data-* hooks for the page script.
//
// Page script hooks (the kit renders them, the page script acts on them):
//   [data-act=dismiss]  dismiss a notice or toast.
//   dialog.te-drawer    open with showModal(). Its close button sits in a <form method="dialog">, so it closes
//                       without script.
//
// Kept for the first dashboard pages. The inbox, approval cards, lessons, seat cards, fields and copy instruction stay
// in the design handoff (branch design/needs-you-two-layouts) until a page needs them.
import { attrs, css, cx, esc, safeHref, safeId, safeImage, splitClass, userText } from './base.mjs';
import { icon } from './icons.mjs';

/** The component CSS: only var(--te-*) below this line. */
export const COMPONENTS_CSS = css`
/* @component avatar: a circle in a round frame. The size is the outer diameter: a ring, a gap of the same width, then
   the face. Ring and gap 1 px at 20, 24 and 28, 2 px at 36, 3 px at 64. The ring is a frame, not the AI or person cue.
   The face takes one of five identity grounds from data-ground, stored on the record at hire */
.te-avatar{display:inline-grid;flex:none;inline-size:var(--te-size-avatar-md);block-size:var(--te-size-avatar-md);padding:var(--te-avatar-ring-sm);border:var(--te-avatar-ring-sm) solid var(--te-avatar-ring-person);border-radius:var(--te-radius-full);background:var(--te-avatar-gap-color);font-size:var(--te-font-size-xs);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-none)}
.te-avatar-face{display:grid;place-items:center;inline-size:100%;block-size:100%;overflow:hidden;border-radius:var(--te-radius-full);background:var(--te-avatar-ground-1);color:var(--te-avatar-ink-1)}
.te-avatar-img{display:block;inline-size:100%;block-size:100%;object-fit:cover;object-position:center bottom}
.te-avatar-xs{inline-size:var(--te-size-icon-sm);block-size:var(--te-size-icon-sm)}
.te-avatar-sm{inline-size:var(--te-size-avatar-sm);block-size:var(--te-size-avatar-sm)}
.te-avatar-md{inline-size:var(--te-size-avatar-md);block-size:var(--te-size-avatar-md)}
.te-avatar-lg{inline-size:var(--te-size-avatar-lg);block-size:var(--te-size-avatar-lg);padding:var(--te-avatar-ring-md);border-width:var(--te-avatar-ring-md)}
.te-avatar-xl{inline-size:var(--te-size-avatar-xl);block-size:var(--te-size-avatar-xl);padding:var(--te-avatar-ring-lg);border-width:var(--te-avatar-ring-lg);font-size:var(--te-font-size-xl)}
.te-avatar-ai{border-color:var(--te-avatar-ring-ai)}
.te-avatar[data-ground="1"] .te-avatar-face{background:var(--te-avatar-ground-1);color:var(--te-avatar-ink-1)}
.te-avatar[data-ground="2"] .te-avatar-face{background:var(--te-avatar-ground-2);color:var(--te-avatar-ink-2)}
.te-avatar[data-ground="3"] .te-avatar-face{background:var(--te-avatar-ground-3);color:var(--te-avatar-ink-3)}
.te-avatar[data-ground="4"] .te-avatar-face{background:var(--te-avatar-ground-4);color:var(--te-avatar-ink-4)}
.te-avatar[data-ground="5"] .te-avatar-face{background:var(--te-avatar-ground-5);color:var(--te-avatar-ink-5)}
/* @end */

/* @component button */
.te-btn{display:inline-flex;align-items:center;justify-content:center;gap:var(--te-space-2);min-block-size:var(--te-size-control-md);padding:0 var(--te-space-4);border:var(--te-border-width-hairline) solid var(--te-color-line-ui);border-radius:var(--te-radius-md);background:var(--te-color-panel);color:var(--te-color-link);font:inherit;font-size:var(--te-font-size-md);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-tight);text-decoration:none;white-space:nowrap;cursor:pointer;transition:background-color var(--te-duration-fast) var(--te-easing-standard),border-color var(--te-duration-fast) var(--te-easing-standard),color var(--te-duration-fast) var(--te-easing-standard)}
.te-btn .te-icon{inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs)}
.te-btn:not(:disabled,[aria-disabled=true]):hover{border-color:var(--te-color-link);background:var(--te-color-purple-tint);color:var(--te-color-link)}
.te-btn:not(:disabled,[aria-disabled=true]):active{filter:brightness(var(--te-state-pressed-brightness))}
.te-btn-primary{background:var(--te-color-lime);border-color:var(--te-color-lime-ink);color:var(--te-color-text)}
.te-btn-primary:not(:disabled,[aria-disabled=true]):hover{background:var(--te-color-lime);border-color:var(--te-color-text);color:var(--te-color-text)}
.te-btn-ghost{border-color:transparent;background:transparent;padding-inline:var(--te-space-2)}
.te-btn-ghost:not(:disabled,[aria-disabled=true]):hover{border-color:transparent;background:var(--te-color-purple-tint)}
.te-btn-danger{color:var(--te-color-danger-ink)}
.te-btn-danger:not(:disabled,[aria-disabled=true]):hover{border-color:var(--te-color-danger-ink);background:var(--te-color-danger-tint);color:var(--te-color-danger-ink)}
.te-btn-sm{min-block-size:var(--te-size-control-sm);padding:0 var(--te-space-3);font-size:var(--te-font-size-sm)}
.te-btn-ghost.te-btn-sm{padding-inline:var(--te-space-2)}
.te-btn:disabled,.te-btn[aria-disabled=true]{opacity:var(--te-opacity-disabled);cursor:not-allowed}
.te-btn[aria-busy=true]{cursor:progress}
/* a link drawn as a button keeps the button ink, not the link ink */
.te-root a.te-btn,.te-root a.te-btn:active{color:var(--te-color-link)}
.te-root a.te-btn-primary,.te-root a.te-btn-primary:active{color:var(--te-color-text)}
.te-root a.te-btn-danger,.te-root a.te-btn-danger:active{color:var(--te-color-danger-ink)}
.te-spinner{display:inline-block;flex:none;inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs);border:var(--te-border-width-strong) solid currentColor;border-inline-end-color:transparent;border-radius:var(--te-radius-full);animation:te-spin calc(var(--te-duration-base) * 4) linear infinite}
@keyframes te-spin{to{transform:rotate(360deg)}}
@media (pointer:coarse){.te-btn{min-block-size:var(--te-size-touch)}}
@media (prefers-reduced-motion:reduce){.te-spinner{animation:none}}
/* @end */


/* @component badge: a count never brings its own colour. Inside a badge it takes the badge ink, on its own it is
   neutral, and only Needs you above zero is bold */
.te-badge{display:inline-flex;align-items:center;gap:var(--te-space-1);padding:calc(var(--te-space-1) / 2) var(--te-space-2);border-radius:var(--te-radius-full);background:var(--te-color-panel-subtle);color:var(--te-color-text-2);font-size:var(--te-font-size-xs);font-weight:var(--te-font-weight-strong);line-height:var(--te-line-height-body);white-space:nowrap}
.te-badge .te-icon{inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs);margin-inline-start:calc(var(--te-space-1) / -2)}
.te-badge-accent{background:var(--te-color-purple-tint);color:var(--te-color-purple-ink)}
.te-badge-success{background:var(--te-color-lime-tint);color:var(--te-color-lime-ink)}
.te-badge-warning{background:var(--te-color-warning-tint);color:var(--te-color-warning-ink)}
.te-badge-danger{background:var(--te-color-danger-tint);color:var(--te-color-danger-ink)}
.te-badge-ai{background:var(--te-color-purple-tint-2);color:var(--te-color-purple-ink);box-shadow:inset 0 0 0 var(--te-border-width-hairline) var(--te-color-purple-line)}
.te-badge-attention{background:var(--te-color-orange-tint);color:var(--te-color-orange-ink)}
.te-badge-count,.te-count{display:inline-grid;place-items:center;min-inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs);padding-inline:var(--te-space-1);border-radius:var(--te-radius-full);font-size:var(--te-font-size-xs);font-weight:var(--te-font-weight-strong);line-height:var(--te-line-height-none);font-variant-numeric:tabular-nums}
.te-badge-count{margin-inline-end:calc(var(--te-space-1) * -1);background:var(--te-color-panel);color:inherit}
.te-count{background:var(--te-color-panel-sunken);color:var(--te-color-text-2)}
.te-count-strong{background:var(--te-color-orange-ink);color:var(--te-color-on-dark)}
/* @end */

/* @component tabs */
.te-tabs{display:flex;gap:var(--te-space-5);overflow-x:auto;border-block-end:var(--te-border-width-hairline) solid var(--te-color-line)}
@container te (width < 30rem){.te-tabs{flex-wrap:wrap;column-gap:var(--te-space-4);overflow-x:visible}}
.te-tab{display:inline-flex;align-items:center;gap:var(--te-space-2);min-block-size:var(--te-size-control-md);padding:0 var(--te-space-1);margin-block-end:calc(var(--te-border-width-hairline) * -1);border:0;border-block-end:var(--te-border-width-accent) solid transparent;background:none;color:var(--te-color-text-2);font-size:var(--te-font-size-md);font-weight:var(--te-font-weight-medium);white-space:nowrap;cursor:pointer;transition:color var(--te-duration-fast) var(--te-easing-standard),border-color var(--te-duration-fast) var(--te-easing-standard)}
.te-tab:hover{color:var(--te-color-text);border-block-end-color:var(--te-color-line-strong)}
.te-tab:active{color:var(--te-color-purple-ink)}
.te-tab[aria-selected=true]{color:var(--te-color-text);border-block-end-color:var(--te-color-purple)}
.te-tab[aria-selected=true]:hover{color:var(--te-color-purple-ink)}
.te-root .te-tab:focus-visible{outline:var(--te-focus-ring-width) solid var(--te-focus-ring-color);outline-offset:calc(var(--te-focus-ring-width) * -1)}
.te-tabpanel{padding-block:var(--te-space-4);color:var(--te-color-text-2)}
.te-segments{display:inline-flex;flex-wrap:wrap;gap:var(--te-space-1);padding:var(--te-space-1);border-radius:var(--te-radius-md);background:var(--te-color-panel-sunken)}
.te-segment{display:inline-flex;align-items:center;gap:var(--te-space-2);min-block-size:var(--te-size-control-sm);padding:0 var(--te-space-3);border:var(--te-border-width-hairline) solid transparent;border-radius:var(--te-radius-sm);background:transparent;color:var(--te-color-text-2);font-size:var(--te-font-size-sm);font-weight:var(--te-font-weight-medium);white-space:nowrap;cursor:pointer;transition:background-color var(--te-duration-fast) var(--te-easing-standard)}
.te-segment:hover{color:var(--te-color-text);background:var(--te-color-panel-subtle)}
.te-segment:active{filter:brightness(var(--te-state-pressed-brightness))}
.te-segment[aria-selected=true]{background:var(--te-color-panel);border-color:var(--te-color-line-ui);color:var(--te-color-text)}
.te-segment[aria-selected=true]:hover{border-color:var(--te-color-text-2)}
/* @end */

/* @component card */
.te-card{display:grid;align-content:start;gap:var(--te-space-2);min-inline-size:0;padding:var(--te-space-4);background:var(--te-color-panel);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-lg);color:var(--te-color-text);text-decoration:none;transition:border-color var(--te-duration-fast) var(--te-easing-standard),box-shadow var(--te-duration-fast) var(--te-easing-standard)}
.te-root a.te-card{color:var(--te-color-text)}
.te-root a.te-card:hover{border-color:var(--te-color-purple-line);box-shadow:var(--te-shadow-hover);color:var(--te-color-text)}
.te-root a.te-card:active{filter:brightness(var(--te-state-pressed-brightness))}
.te-card.is-selected{border-color:var(--te-color-purple);background:var(--te-color-purple-wash)}
.te-card-title{font-size:var(--te-font-size-lg);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-heading)}
.te-card-body{font-size:var(--te-font-size-sm);color:var(--te-color-text-2)}
.te-card-meta{display:flex;flex-wrap:wrap;align-items:center;gap:var(--te-space-2);font-size:var(--te-font-size-sm);color:var(--te-color-text-muted)}
/* @end */







/* @component table */
.te-table-wrap:focus-visible{outline:var(--te-focus-ring-width) solid var(--te-focus-ring-color);outline-offset:var(--te-focus-ring-offset)}
.te-table-wrap{position:relative;overflow-x:auto;background:var(--te-color-panel);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-lg)}
.te-table{inline-size:100%;border-collapse:collapse;font-size:var(--te-font-size-sm)}
.te-table caption{padding:var(--te-space-3);text-align:start;color:var(--te-color-text-muted);font-size:var(--te-font-size-sm)}
.te-table :is(th,td){padding:var(--te-space-2) var(--te-space-3);border-block-end:var(--te-border-width-hairline) solid var(--te-color-line);text-align:start;vertical-align:middle}
.te-table thead th{background:var(--te-color-panel-subtle);color:var(--te-color-text-2);font-weight:var(--te-font-weight-medium);white-space:nowrap}
.te-table tbody th{font-weight:var(--te-font-weight-medium)}
.te-table .te-num{font-variant-numeric:tabular-nums;text-align:end}
.te-table tbody tr:last-child :is(th,td){border-block-end:0}
.te-table tbody tr:hover{background:var(--te-color-panel-subtle)}
.te-sort{display:inline-flex;align-items:center;gap:var(--te-space-1);padding:calc(var(--te-space-1) / 2) var(--te-space-1);margin-inline:calc(var(--te-space-1) * -1);border:0;border-radius:var(--te-radius-sm);background:none;color:var(--te-color-text-2);font-weight:var(--te-font-weight-medium);cursor:pointer}
.te-sort:hover{background:var(--te-color-panel-sunken);color:var(--te-color-text)}
.te-sort:active{filter:brightness(var(--te-state-pressed-brightness))}
.te-sort .te-icon{inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs);color:var(--te-color-text-muted)}
.te-table th[aria-sort] .te-sort{color:var(--te-color-text)}
.te-table th[aria-sort] .te-sort .te-icon{color:var(--te-color-link)}
.te-table td.te-table-empty{padding:var(--te-space-7) var(--te-space-4);text-align:center;color:var(--te-color-text-muted)}
/* @end */

/* @component drawer: a dialog element opened with showModal, so it traps focus, makes the page inert and closes on
   Escape. It slides in from the end edge over a scrim */
.te-drawer{position:fixed;inset-block:0;inset-inline:auto 0;display:none;flex-direction:column;inline-size:min(var(--te-size-drawer),100%);max-inline-size:100%;block-size:100%;max-block-size:100%;margin:0;padding:0;overflow:hidden;border:0;border-inline-start:var(--te-border-width-hairline) solid var(--te-color-line-strong);background:var(--te-color-panel);color:var(--te-color-text)}
.te-drawer[open]{display:flex;animation:te-drawer-in var(--te-duration-base) var(--te-easing-standard)}
.te-drawer::backdrop{background:var(--te-color-scrim)}
@keyframes te-drawer-in{from{opacity:0;transform:translateX(var(--te-space-6))}}
.te-drawer-bar{display:flex;align-items:center;gap:var(--te-space-3);padding:var(--te-space-3) var(--te-space-4);border-block-end:var(--te-border-width-hairline) solid var(--te-color-line);background:var(--te-color-canvas)}
.te-drawer-heading{flex:1;min-inline-size:0}
.te-drawer-heading small{display:block;font-size:var(--te-font-size-sm);color:var(--te-color-text-muted)}
.te-drawer-heading .te-row{gap:var(--te-space-2)}
.te-drawer-close{display:contents}
.te-close{display:grid;place-items:center;flex:none;inline-size:var(--te-size-control-md);block-size:var(--te-size-control-md);padding:0;border:var(--te-border-width-hairline) solid var(--te-color-line-ui);border-radius:var(--te-radius-md);background:var(--te-color-panel);color:var(--te-color-text);cursor:pointer}
.te-close:hover{border-color:var(--te-color-link);background:var(--te-color-purple-tint)}
.te-close:active{filter:brightness(var(--te-state-pressed-brightness))}
.te-drawer-body{container:te / inline-size;display:grid;align-content:start;gap:var(--te-space-6);flex:1;overflow:auto;padding:var(--te-space-4) var(--te-space-5)}
/* a section title is a real heading, grouped with its content by space: 24 px above, 8 px below. No rule, no fill */
.te-subsection{display:grid;gap:var(--te-space-2);min-inline-size:0}
.te-subsection-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:var(--te-space-1) var(--te-space-2)}
.te-subsection-title{display:inline-flex;align-items:center;gap:var(--te-space-2);margin:0;font-size:var(--te-font-size-md);font-weight:var(--te-font-weight-strong);line-height:var(--te-line-height-heading);color:var(--te-color-text)}
/* One step per level, so a heading is never smaller than the one it sits under. */
h2.te-subsection-title{font-size:var(--te-font-size-xl);font-weight:var(--te-font-weight-medium)}
h3.te-subsection-title{font-size:var(--te-font-size-lg);font-weight:var(--te-font-weight-medium)}
.te-subsection-head .te-sub{font-size:var(--te-font-size-sm)}
@media (prefers-reduced-motion:reduce){.te-drawer[open]{animation:none}}
/* @end */

/* @component notice and toast */
.te-notice{display:flex;align-items:flex-start;gap:var(--te-space-3);padding:var(--te-space-3) var(--te-space-4);border:var(--te-border-width-hairline) solid transparent;border-radius:var(--te-radius-md);background:var(--te-color-purple-tint);color:var(--te-color-purple-ink);font-size:var(--te-font-size-md)}
.te-notice>.te-icon{inline-size:var(--te-size-icon-sm);block-size:var(--te-size-icon-sm)}
.te-notice-success{background:var(--te-color-lime-tint);color:var(--te-color-lime-ink)}
.te-notice-warning{background:var(--te-color-warning-tint);color:var(--te-color-warning-ink)}
.te-notice-danger{background:var(--te-color-danger-tint);border-color:var(--te-color-danger-line);color:var(--te-color-danger-ink)}
.te-notice-body{display:grid;gap:calc(var(--te-space-1) / 2);flex:1;min-inline-size:0}
.te-notice strong,.te-toast strong{font-weight:var(--te-font-weight-strong)}
.te-dismiss{display:grid;place-items:center;flex:none;inline-size:var(--te-size-control-sm);block-size:var(--te-size-control-sm);margin-block:calc(var(--te-space-1) * -1);margin-inline-end:calc(var(--te-space-2) * -1);padding:0;border:0;border-radius:var(--te-radius-md);background:transparent;color:inherit;cursor:pointer}
.te-dismiss:hover{background:var(--te-color-panel)}
.te-dismiss:active{filter:brightness(var(--te-state-pressed-brightness))}
.te-dismiss .te-icon{inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs)}
.te-toast{display:flex;align-items:flex-start;gap:var(--te-space-3);inline-size:min(calc(var(--te-space-8) * 9),100%);padding:var(--te-space-3) var(--te-space-4);background:var(--te-color-panel);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-md);box-shadow:var(--te-shadow-overlay);color:var(--te-color-text);font-size:var(--te-font-size-md);animation:te-toast-in var(--te-duration-base) var(--te-easing-standard)}
.te-toast>.te-icon{color:var(--te-color-purple-ink)}
.te-toast-success>.te-icon{color:var(--te-color-lime-ink)}
.te-toast-warning>.te-icon{color:var(--te-color-warning-ink)}
.te-toast-danger>.te-icon{color:var(--te-color-danger-ink)}
.te-toast .te-notice-body span{color:var(--te-color-text-2)}
@keyframes te-toast-in{from{opacity:0;transform:translateY(var(--te-space-2))}}
@media (prefers-reduced-motion:reduce){.te-toast{animation:none}}
/* @end */

/* @component empty */
.te-empty{display:grid;justify-items:center;gap:var(--te-space-2);padding:var(--te-space-7) var(--te-space-5);background:var(--te-color-panel);border:var(--te-border-width-hairline) dashed var(--te-color-line-strong);border-radius:var(--te-radius-lg);text-align:center}
.te-empty-icon{display:grid;place-items:center;inline-size:var(--te-space-8);block-size:var(--te-space-8);margin-block-end:var(--te-space-1);border-radius:var(--te-radius-full);background:var(--te-color-panel-subtle);color:var(--te-color-text-2)}
.te-empty-title{font-size:var(--te-font-size-lg);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-heading)}
.te-empty p{max-inline-size:var(--te-size-measure);font-size:var(--te-font-size-sm);color:var(--te-color-text-muted)}
.te-empty .te-btn{margin-block-start:var(--te-space-2)}
/* @end */


`;

// ------------------------------------------------------------------------------------------------ shared helpers

const AVATAR_SIZES = ['xs', 'sm', 'md', 'lg', 'xl'];
const SMALL_AVATARS = new Set(['xs', 'sm']);

/** FNV-1a 32-bit over the UTF-8 bytes of a string: the tie break of the identity ground rule. */
export function fnv1a(text) {
  let h = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(String(text))) h = Math.imul(h ^ byte, 0x01000193) >>> 0;
  return h;
}

/**
 * The identity ground (1 to 5) for an id with no stored ground: FNV-1a of the id, modulo five. The stored value on
 * the record always wins (computed once at hire and kept, so a palette change moves nobody).
 * @param {string} id
 * @returns {1|2|3|4|5}
 */
export const hashGround = (id) => (fnv1a(String(id ?? '')) % 5) + 1;


const countText = (n) => (Number(n) > 99 ? '99+' : String(Math.max(0, Math.floor(Number(n) || 0))));
const level = (n, fallback) => (Number.isInteger(n) && n >= 1 && n <= 6 ? n : fallback);

function initialsOf(person, size) {
  const stored = String(person.avatar?.initials ?? '').trim();
  let letters = stored;
  if (!letters) {
    const words = String(person.name ?? '').replace(/^a\//, '').split(/\s+/).filter(Boolean);
    letters = words.slice(0, 2).map((w) => Array.from(w)[0]).join('');
  }
  const chars = Array.from(letters.toLocaleUpperCase('en-US'));
  // first letter at 20 and 24 px, two letters from 28 px
  return userText(chars.slice(0, SMALL_AVATARS.has(size) ? 1 : 2).join(''));
}

// ------------------------------------------------------------------------------------------------ primitives

/**
 * Avatar: a circle in a round frame. AI employees show their picture when one is passed as a data: image, else
 * initials. People always show initials. The ring colour says the kind (purple-line for AI, line-deco for people),
 * the ring and gap width follow the size. aria-hidden: the name beside it says who it is.
 * @param {{id:string, kind:'ai'|'person', name:string, avatar?:{initials?:string, ground?:number, image?:string|null}}|null} person contract Person
 * @param {'xs'|'sm'|'md'|'lg'|'xl'} [size='md'] xs 20, sm 24, md 28, lg 36, xl 64
 * @returns {string} HTML, or '' without a person
 */
export function avatar(person, size = 'md') {
  if (!person) return '';
  const z = AVATAR_SIZES.includes(size) ? size : 'md';
  const kind = person.kind === 'ai' ? 'ai' : 'person';
  const stored = Number(person.avatar?.ground);
  const ground = stored >= 1 && stored <= 5 && Number.isInteger(stored) ? stored : hashGround(person.id ?? person.name);
  const image = kind === 'ai' ? safeImage(person.avatar?.image) : null;
  const face = image ? `<img class="te-avatar-img" src="${esc(image)}" alt="">` : initialsOf(person, z);
  return `<span class="te-avatar te-avatar-${kind} te-avatar-${z}" data-ground="${ground}" aria-hidden="true"><span class="te-avatar-face">${face}</span></span>`;
}

const BADGE_VARIANTS = ['neutral', 'accent', 'success', 'warning', 'danger', 'ai', 'attention'];
/** The default icon per badge variant, one Fluent Regular name per meaning. */
export const BADGE_ICON = Object.freeze({ neutral: 'person', accent: 'flow', success: 'checkmark_circle', warning: 'document_edit', danger: 'dismiss_circle', ai: 'bot', attention: 'flag' });

/**
 * Badge: a pill with an optional 16 px icon and an optional count in the badge ink. A count of zero is not shown.
 * @param {'neutral'|'accent'|'success'|'warning'|'danger'|'ai'|'attention'} variant
 * @param {string} label text
 * @param {{icon?: string|boolean, count?: number}} [opts] icon: a name, or true for the variant's default icon
 * @returns {string} HTML
 */
export function badge(variant, label, { icon: name = null, count: n = 0 } = {}) {
  const v = BADGE_VARIANTS.includes(variant) ? variant : 'neutral';
  const ic = name === true ? BADGE_ICON[v] : name;
  const c = Number(n) || 0;
  return `<span class="te-badge${v === 'neutral' ? '' : ' te-badge-' + v}">${ic ? icon(ic, 16) : ''}${userText(label)}${c > 0 ? `<span class="te-badge-count">${countText(c)}</span>` : ''}</span>`;
}

/**
 * Count on its own: neutral. strong is for the Needs you count, and applies only above zero. 99+ after two digits.
 * @param {number} n
 * @param {{strong?: boolean}} [opts]
 * @returns {string} HTML
 */
export function count(n, { strong = false } = {}) {
  return `<span class="te-count${strong && Number(n) > 0 ? ' te-count-strong' : ''}">${countText(n)}</span>`;
}

/** The AI employee badge: "AI employee" with the bot icon, where who acts matters. */
export const aiBadge = () => badge('ai', 'AI employee', { icon: 'bot' });
/** The person badge: "Person" with the person icon, neutral. */
export const personBadge = () => badge('neutral', 'Person', { icon: 'person' });

const BUTTON_VARIANTS = { primary: 'te-btn-primary', secondary: '', ghost: 'te-btn-ghost', danger: 'te-btn-danger' };
const sizeClass = (size) => (size === 'sm' || size === 's' ? 'te-btn-sm' : '');

/**
 * Button: a real <button>, type="button" unless type says otherwise. Behaviour goes in attrs as data-* hooks.
 * @param {{label:string, variant?:'primary'|'secondary'|'ghost'|'danger', size?:'sm'|'md', icon?:string|null,
 *   attrs?:Record<string,unknown>, type?:'button'|'submit'|'reset', disabled?:boolean, busy?:boolean, srText?:string}} opts
 *   srText is added for screen readers only, after the label. attrs.class is merged.
 * @returns {string} HTML
 */
export function button({ label = '', variant = 'secondary', size = 'md', icon: ic = null, attrs: extra = {}, type = 'button', disabled = false, busy = false, srText = '' } = {}) {
  const { cls, rest } = splitClass(extra);
  const classes = cx('te-btn', BUTTON_VARIANTS[variant] ?? '', sizeClass(size), cls);
  const lead = busy ? '<span class="te-spinner" aria-hidden="true"></span>' : ic ? icon(ic, 16) : '';
  const t = ['button', 'submit', 'reset'].includes(type) ? type : 'button';
  return `<button${attrs({ type: t, class: classes, disabled, 'aria-busy': busy ? 'true' : null, ...rest })}>${lead}${userText(label)}${srText ? `<span class="te-sr">${esc(srText)}</span>` : ''}</button>`;
}

/**
 * A link drawn as a button. href must be an in-page fragment or a relative file: anything else is dropped and the
 * link renders aria-disabled with no href.
 * @param {{label:string, href:string, variant?:'primary'|'secondary'|'ghost'|'danger', size?:'sm'|'md', icon?:string|null, attrs?:Record<string,unknown>}} opts
 * @returns {string} HTML
 */
export function linkButton({ label = '', href = '', variant = 'secondary', size = 'md', icon: ic = null, attrs: extra = {} } = {}) {
  const { cls, rest } = splitClass(extra);
  const target = safeHref(href);
  const classes = cx('te-btn', BUTTON_VARIANTS[variant] ?? '', sizeClass(size), cls);
  return `<a${attrs({ class: classes, href: target, 'aria-disabled': target ? null : 'true', ...rest })}>${ic ? icon(ic, 16) : ''}${userText(label)}</a>`;
}

/**
 * Card: a link card when href is given (the whole card is one link, so actionsHtml is ignored), else an <article>
 * with a real heading and optional actions. For an article, titleHtml can hold a trusted heading link.
 * @param {{title:string, href?:string, eyebrow?:string, body?:string, titleHtml?:string, metaHtml?:string, actionsHtml?:string,
 *   selected?:boolean, headingLevel?:number, attrs?:Record<string,unknown>}} opts
 * @returns {string} HTML
 */
export function card({ title = '', href = null, eyebrow = '', body = '', titleHtml = '', metaHtml = '', actionsHtml = '', selected = false, headingLevel = 3, attrs: extra = {} } = {}) {
  const { cls, rest } = splitClass(extra);
  const top = eyebrow ? `<span class="te-eyebrow">${userText(eyebrow)}</span>` : '';
  const text = body ? `<span class="te-card-body">${userText(body)}</span>` : '';
  const target = href === null || href === undefined ? null : safeHref(href);
  const metaTag = target ? 'span' : 'div';
  const meta = metaHtml ? `<${metaTag} class="te-card-meta">${metaHtml}</${metaTag}>` : '';
  if (target) return `<a${attrs({ class: cx('te-card', cls), href: target, ...rest })}>${top}<span class="te-card-title">${userText(title)}</span>${text}${meta}</a>`;
  const h = level(headingLevel, 3);
  return `<article${attrs({ class: cx('te-card', selected && 'is-selected', cls), ...rest })}>${top}<h${h} class="te-card-title">${titleHtml || userText(title)}</h${h}>${text}${meta}${actionsHtml ? `<div class="te-actions">${actionsHtml}</div>` : ''}</article>`;
}


// ------------------------------------------------------------------------------------------------ containers and feedback

/**
 * Table with a visible caption. Each column reads row[key] as text, or column.render(row) as trusted markup.
 * rowHeader: the key whose cell is the row header (<th scope="row">). sortable columns get a sort button
 * (data-sort, the page script sorts), and sort marks the sorted column with aria-sort.
 * @param {{caption: string, columns: {key:string, label:string, render?:(row:object)=>string, numeric?:boolean, sortable?:boolean}[],
 *   rows: object[], rowHeader?: string, empty?: string, sort?: {key:string, dir:'ascending'|'descending'}}} opts
 * @returns {string} HTML
 */
export function table({ caption = '', columns = [], rows = [], rowHeader = null, empty = 'Nothing to show yet.', sort = null } = {}) {
  const head = columns.map((c) => {
    const sorted = sort && sort.key === c.key;
    const aria = sorted ? ` aria-sort="${sort.dir === 'descending' ? 'descending' : 'ascending'}"` : '';
    const label = c.sortable
      ? `<button type="button" class="te-sort" data-sort="${esc(c.key)}">${esc(c.label)}${icon(sorted ? (sort.dir === 'descending' ? 'arrow_down' : 'arrow_up') : 'arrow_sort', 16)}</button>`
      : esc(c.label);
    return `<th scope="col"${aria}${c.numeric ? ' class="te-num"' : ''}>${label}</th>`;
  }).join('');
  const body = rows.length
    ? rows.map((row) => `<tr>${columns.map((c) => {
      const content = typeof c.render === 'function' ? String(c.render(row) ?? '') : userText(row?.[c.key]);
      const cls = c.numeric ? ' class="te-num"' : '';
      return c.key === rowHeader ? `<th scope="row"${cls}>${content}</th>` : `<td${cls}>${content}</td>`;
    }).join('')}</tr>`).join('')
    : `<tr><td class="te-table-empty" colspan="${Math.max(1, columns.length)}">${userText(empty)}</td></tr>`;
  // The wrapper scrolls sideways on narrow screens, so keyboard users can focus it and scroll it.
  return `<div class="te-table-wrap" tabindex="0" role="region"${caption ? ` aria-label="${esc(String(caption))}"` : ' aria-label="Table"'}><table class="te-table">${caption ? `<caption>${userText(caption)}</caption>` : ''}<thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/**
 * Drawer: a <dialog> shell for a profile or a document, opened by the page script with showModal(). The close button
 * sits in a <form method="dialog">, so it closes without script. Markup goes in bodyHtml (the name says so).
 * @param {{id: string, title: string, subtitle?: string, leadHtml?: string, badgeHtml?: string, bodyHtml?: string,
 *   headingLevel?: number}} opts leadHtml: an xl avatar or an icon, badgeHtml: for example aiBadge()
 * @returns {string} HTML
 */
export function drawer(opts = {}) {
  if (Object.hasOwn(opts, 'body')) throw new TypeError('drawer: pass markup as bodyHtml, not body');
  const { id = 'drawer', title = '', subtitle = '', leadHtml = '', badgeHtml = '', bodyHtml = '', headingLevel = 2 } = opts;
  const did = safeId(id);
  const h = level(headingLevel, 2);
  const bar = `<div class="te-drawer-bar">${leadHtml}<div class="te-drawer-heading"><div class="te-row"><h${h} class="te-h3" id="${did}-title">${userText(title)}</h${h}>${badgeHtml}</div>${subtitle ? `<small>${userText(subtitle)}</small>` : ''}</div><form method="dialog" class="te-drawer-close"><button type="submit" class="te-close" aria-label="Close">${icon('dismiss', 20)}</button></form></div>`;
  return `<dialog class="te-drawer" id="${did}" aria-labelledby="${did}-title">${bar}<div class="te-drawer-body">${bodyHtml}</div></dialog>`;
}

const NOTICE_ICONS = { info: 'info', success: 'checkmark_circle', warning: 'warning', danger: 'error_circle' };

function feedback(base, variant, title, body, { dismissible = false, live = false, bodyHtml = '' } = {}) {
  const v = Object.hasOwn(NOTICE_ICONS, variant) ? variant : 'info';
  const role = live ? ` role="${v === 'danger' ? 'alert' : 'status'}"` : '';
  const text = bodyHtml || (body ? `<span>${userText(body)}</span>` : '');
  const dismiss = dismissible ? `<button type="button" class="te-dismiss" data-act="dismiss" aria-label="Dismiss">${icon('dismiss', 16)}</button>` : '';
  return `<div class="${base}${v === 'info' ? '' : ` ${base}-${v}`}"${role}>${icon(NOTICE_ICONS[v], 20)}<div class="te-notice-body">${title ? `<strong>${userText(title)}</strong>` : ''}${text}</div>${dismiss}</div>`;
}

/**
 * Notice: an inline message with a 3 px edge. info (purple), success (lime), warning (amber), danger (red).
 * @param {'info'|'success'|'warning'|'danger'} variant
 * @param {string} title text, bold
 * @param {string} [body] text
 * @param {{dismissible?: boolean, live?: boolean, bodyHtml?: string}} [opts] live: role status, or alert for danger
 * @returns {string} HTML
 */
export const notice = (variant, title, body = '', opts = {}) => feedback('te-notice', variant, title, body, opts);

/**
 * Toast: the same message on a panel with a shadow, for a moment after an action. The page places it.
 * @param {'info'|'success'|'warning'|'danger'} variant
 * @param {string} title
 * @param {string} [body]
 * @param {{dismissible?: boolean, live?: boolean, bodyHtml?: string}} [opts] live defaults to true
 * @returns {string} HTML
 */
export const toast = (variant, title, body = '', opts = {}) => feedback('te-toast', variant, title, body, { live: true, ...opts });

/**
 * Empty state: an icon, a heading, one line, and an optional action.
 * @param {{title: string, body?: string, icon?: string, actionHtml?: string, headingLevel?: number}} opts
 * @returns {string} HTML
 */
export function emptyState({ title = '', body = '', icon: ic = 'mail_inbox', actionHtml = '', headingLevel = 3 } = {}) {
  const h = level(headingLevel, 3);
  return `<div class="te-empty"><span class="te-empty-icon">${icon(ic, 20)}</span><h${h} class="te-empty-title">${userText(title)}</h${h}>${body ? `<p>${userText(body)}</p>` : ''}${actionHtml}</div>`;
}

/**
 * Tabs: a tablist of real buttons and one tabpanel per tab, the unselected ones hidden. The page script switches
 * them (arrow keys, aria-selected, tabindex, hidden). variant segmented draws the segmented control.
 * @param {{label: string, tabs: {id?:string, label:string, count?:number, strong?:boolean, panelHtml?:string, selected?:boolean}[],
 *   variant?: 'underline'|'segmented', idPrefix?: string}} opts
 * @returns {string} HTML
 */
export function tabs({ label = '', tabs: list = [], variant = 'underline', idPrefix = 'tabs' } = {}) {
  const chosen = Math.max(0, list.findIndex((t) => t.selected));
  const tabCls = variant === 'segmented' ? 'te-segment' : 'te-tab';
  const ids = list.map((t, i) => safeId(idPrefix, t.id ?? i));
  const buttons = list.map((t, i) => {
    const on = i === chosen;
    const n = t.count === undefined || t.count === null ? '' : count(t.count, { strong: Boolean(t.strong) });
    return `<button type="button" role="tab" class="${tabCls}" id="${ids[i]}-tab" aria-selected="${on}" aria-controls="${ids[i]}-panel" tabindex="${on ? 0 : -1}">${userText(t.label)}${n}</button>`;
  }).join('');
  const panels = list.map((t, i) => `<div class="te-tabpanel" role="tabpanel" id="${ids[i]}-panel" aria-labelledby="${ids[i]}-tab" tabindex="0"${i === chosen ? '' : ' hidden'}>${t.panelHtml || ''}</div>`).join('');
  return `<div class="te-stack"><div class="${variant === 'segmented' ? 'te-segments' : 'te-tabs'}" role="tablist" aria-label="${esc(label)}">${buttons}</div>${panels}</div>`;
}


/**
 * Section title: a real heading with its meta beside it, outside the heading so the heading name stays short.
 * Grouped with its content by space (8 px below, 24 px above in a drawer body). No rule and no fill.
 * @param {string} title text
 * @param {string} [meta] text, for example "3 workflows, all in Marketing"
 * @param {{id?: string, level?: number, count?: number}} [opts] count: a neutral count inside the heading
 * @returns {string} HTML
 */
export function sectionTitle(title, meta = '', { id = null, level: lv = 3, count: n = null } = {}) {
  const h = level(lv, 3);
  const idAttr = id ? ` id="${safeId(id)}"` : '';
  return `<div class="te-subsection-head"><h${h} class="te-subsection-title"${idAttr}>${userText(title)}${n === null || n === undefined ? '' : ' ' + count(n)}</h${h}>${meta ? `<span class="te-sub">${userText(meta)}</span>` : ''}</div>`;
}

/**
 * A section with a section title and its content, labelled by the heading.
 * @param {{id: string, title: string, meta?: string, count?: number, bodyHtml?: string, level?: number}} opts
 * @returns {string} HTML
 */
export function subsection({ id = 'section', title = '', meta = '', count: n = null, bodyHtml = '', level: lv = 3 } = {}) {
  const sid = safeId(id);
  return `<section class="te-subsection" aria-labelledby="${sid}-title">${sectionTitle(title, meta, { id: `${id}-title`, level: lv, count: n })}${bodyHtml}</section>`;
}

