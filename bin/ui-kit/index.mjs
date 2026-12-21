// The TeamEarly UI kit: one import for the dashboard pages.
//
//   import { kitCss, card, table, tabs } from '../ui-kit/index.mjs';
//   const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${kitCss()}${VIEW_CSS}</style></head>
//     <body class="te-root">...</body></html>`;
//
// - Wrap the page in .te-root (the body is fine). It scopes the base styles and is the size container named te.
// - View CSS goes in css`` blocks (import css from here) and reads only var(--te-*).
//   `node scripts/check-literals.mjs` fails on a literal hex, px or ms outside the token block, with file and line.
// - Rules for every function: base.mjs, top of file. Page script hooks: components.mjs, top of file.
import { TOKENS_CSS, TOKEN_NAMES } from './tokens.mjs';
import { BASE_CSS } from './base.mjs';
import { COMPONENTS_CSS } from './components.mjs';

// Re-exports. Each name is documented where it is defined: tokens.mjs, base.mjs, icons.mjs, components.mjs.
export { TOKENS_CSS, TOKEN_NAMES } from './tokens.mjs';
export { BASE_CSS, attrs, css, cx, esc, formatDate, safeHref, safeId, safeImage, timeTag, userText } from './base.mjs';
export { ICONS, ICON_SIZES, icon, iconNames } from './icons.mjs';
export {
  BADGE_ICON, COMPONENTS_CSS, aiBadge, avatar, badge, button, card, count, drawer, emptyState, fnv1a, hashGround,
  linkButton, notice, personBadge, sectionTitle, subsection, table, tabs, toast,
} from './components.mjs';

let cached = null;

/**
 * The kit's CSS as one string: the token block, the base styles, then the components. Put it in the page's one
 * <style> element (the CSP allows inline styles, not stylesheet files).
 * @returns {string}
 */
export function kitCss() {
  cached ??= [TOKENS_CSS, BASE_CSS, COMPONENTS_CSS].map((part) => part.trim()).join('\n');
  return cached;
}

/** Token names the kit defines, for checks: a var(--te-*) that is not in this set is a typo. */
export const tokenSet = () => new Set(TOKEN_NAMES);
