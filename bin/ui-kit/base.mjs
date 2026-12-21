// Base of the TeamEarly UI kit: escaping, user-text isolation, safe attributes, dates, and the base CSS.
//
// The rules every kit function follows:
// 1. It returns an HTML string. Every value that reaches the HTML goes through `esc`, once.
// 2. User-written text (names, titles, department names, lessons, instructions) goes through `userText`, which escapes
//    it and isolates it in a <bdi> when it holds right-to-left letters, so a Hebrew or Arabic name keeps its order
//    inside the English chrome. Attribute values cannot hold markup, so they only get `esc`.
// 3. A parameter holds markup only when its name ends in `Html` (bodyHtml, actionsHtml, metaHtml...). Pass the output
//    of kit functions there, never raw data. Every other parameter is text and is escaped.
// 4. Pages run under a strict CSP: default-src 'none', img-src data:, style-src 'unsafe-inline', script-src by hash.
//    So no URL is ever emitted (links are in-page fragments or relative files, images are data: URIs), no inline
//    event handler, no <script>, no style attribute. Behaviour lives in the page script, reached by data-* hooks.
// 5. CSS lives in css`` blocks and reads only var(--te-*) tokens. scripts/check-literals.mjs holds this.
import { isolatedHtml } from '../text-direction.mjs';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/**
 * Escapes a value for HTML text or a quoted attribute. null and undefined become an empty string.
 * @param {unknown} value
 * @returns {string}
 */
export const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

/**
 * Tag for CSS blocks in the kit and the views: `css\`...\``. Interpolation is refused, so every value stays
 * visible to the literal lint (scripts/check-literals.mjs reads these blocks with their line numbers).
 * @returns {string}
 */
export function css(strings, ...values) {
  if (values.length) throw new Error('css`` blocks take no interpolation: write the value as a token');
  return strings.raw.join('');
}

// Right-to-left letters other than Hebrew: Arabic and its supplements, Syriac, Thaana, NKo. isolatedHtml in
// text-direction.mjs decides Hebrew only, so text in these scripts gets a bare <bdi>, which isolates it and takes its
// direction from its first strong letter.
const OTHER_RTL = /[؀-ۿ܀-ݏݐ-ݿހ-޿߀-߿ࡠ-࡯ࢠ-ࣿﭐ-﷿ﹰ-﻿]/;

/**
 * Escapes user-written text and isolates it when it holds right-to-left letters: Hebrew through the plugin's
 * isolatedHtml (dir and lang set by the majority rule), Arabic and other right-to-left scripts in a bare <bdi>.
 * English text comes back escaped and unwrapped.
 * @param {unknown} value
 * @returns {string} HTML
 */
export function userText(value) {
  const text = String(value ?? '');
  const escaped = esc(text);
  const isolated = isolatedHtml(text, escaped);
  if (isolated !== escaped) return isolated;
  return OTHER_RTL.test(text) ? `<bdi>${escaped}</bdi>` : escaped;
}

/**
 * A stable, safe id from any value: letters, digits, _ and - only, starting with te-. Idempotent: an id that already
 * starts with te- is not prefixed again, so a kit id can be passed back in.
 * @param {...unknown} parts joined with -
 * @returns {string}
 */
export function safeId(...parts) {
  const raw = parts.map((p) => String(p ?? '')).join('-').replace(/[^A-Za-z0-9_-]/g, '-');
  return raw.startsWith('te-') ? raw : 'te-' + raw;
}

/**
 * Keeps an href only when it is an in-page fragment or a relative file path. Anything with a scheme (http, https,
 * javascript, data, mailto), a protocol-relative // or a backslash returns null, and the caller renders no href.
 * @param {unknown} href
 * @returns {string|null}
 */
export function safeHref(href) {
  const value = String(href ?? '').trim();
  if (!value) return null;
  if (value.startsWith('#')) return value;
  if (/^[a-z][a-z0-9+.-]*:/i.test(value) || value.startsWith('//') || value.includes('\\')) return null;
  return /^[\w./#?=&%~-]+$/.test(value) ? value : null;
}

/**
 * Keeps an image only when it is a base64 raster data: URI (png, jpeg, webp, gif, avif). SVG is refused because it
 * can carry links. Returns null otherwise, and the avatar falls back to initials.
 * @param {unknown} src
 * @returns {string|null}
 */
export function safeImage(src) {
  const value = String(src ?? '');
  return /^data:image\/(?:png|jpeg|jpg|webp|gif|avif);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : null;
}

const ATTR_NAME = /^(?:[a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/;
const REFUSED_ATTR = /^(?:on|style$|srcdoc$|formaction$)/;

/**
 * Builds an attribute string from an object: ` name="value"` pairs, escaped. true writes a bare attribute, false,
 * null and undefined are left out. Refuses event handlers (on*), style, srcdoc and formaction. href and src pass
 * through safeHref and safeImage. Objects (for data-serve) are written as JSON.
 * @param {Record<string, unknown>} [attrs]
 * @returns {string}
 */
export function attrs(attrs = {}) {
  let out = '';
  for (const [name, value] of Object.entries(attrs || {})) {
    if (!ATTR_NAME.test(name) || REFUSED_ATTR.test(name)) throw new Error('Attribute not allowed in the kit: ' + name);
    if (value === false || value === null || value === undefined) continue;
    if (value === true) { out += ' ' + name; continue; }
    let v = typeof value === 'object' ? JSON.stringify(value) : String(value);
    if (name === 'href') { v = safeHref(v); if (v === null) continue; }
    if (name === 'src') { v = safeImage(v); if (v === null) continue; }
    out += ` ${name}="${esc(v)}"`;
  }
  return out;
}

/** Joins class names, skipping empty ones. */
export const cx = (...names) => [...new Set(names.flat().filter(Boolean).join(' ').split(/\s+/).filter(Boolean))].join(' ');

/**
 * Splits caller attributes into the extra class and the rest, so a component can merge `class` into its own.
 * @param {Record<string, unknown>} [extra]
 * @returns {{cls: string, rest: Record<string, unknown>}}
 */
export function splitClass(extra = {}) {
  const { class: cls = '', ...rest } = extra || {};
  return { cls: String(cls || ''), rest };
}

const DATE_FORMATS = new Map();

/**
 * Formats an ISO time as a short English date in the company time zone: "Dec 4", or "Dec 4, 2026" with year.
 * Returns '' for a missing or invalid time.
 * @param {string|null|undefined} iso
 * @param {{timeZone?: string|null, year?: boolean}} [opts] timeZone defaults to UTC
 * @returns {string}
 */
export function formatDate(iso, { timeZone = null, year = false } = {}) {
  const ms = Date.parse(String(iso ?? ''));
  if (!Number.isFinite(ms)) return '';
  const key = `${timeZone || 'UTC'}|${year}`;
  if (!DATE_FORMATS.has(key)) {
    let format;
    try {
      format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: timeZone || 'UTC' });
    } catch {
      format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' });
    }
    DATE_FORMATS.set(key, format);
  }
  return DATE_FORMATS.get(key).format(new Date(ms));
}

/**
 * A <time> element for an ISO time, with the short date as its text.
 * @param {string|null|undefined} iso
 * @param {{timeZone?: string|null, year?: boolean}} [opts]
 * @returns {string} HTML, or '' when the time is missing
 */
export function timeTag(iso, opts = {}) {
  const text = formatDate(iso, opts);
  return text ? `<time datetime="${esc(iso)}">${esc(text)}</time>` : '';
}

/** Base styles: the te-root scope, the size container named te, type roles, focus ring, links, icons, utilities. */
export const BASE_CSS = css`
/* @component base */
html:has(> body.te-root){background:var(--te-color-canvas)}
body.te-root{margin:0}
/* te-root is the scope and the size container named te: the components' @container te rules read its width */
.te-root{container:te / inline-size;font-family:var(--te-font-family-sans);font-size:var(--te-font-size-md);line-height:var(--te-line-height-body);color:var(--te-color-text);overflow-wrap:break-word}
.te-root *,.te-root *::before,.te-root *::after{box-sizing:border-box}
.te-root :is(h1,h2,h3,h4,p,ul,ol,dl,dd,figure,fieldset,blockquote){margin:0}
.te-root :is(ul,ol){padding:0;list-style:none}
/* No stragglers: headings balance their lines, running text avoids a last word alone. */
.te-root :is(h1,h2,h3,h4){text-wrap:balance}
.te-root :is(p,li,dd,figcaption,blockquote){text-wrap:pretty}
.te-root fieldset{border:0;padding:0;min-inline-size:0}
.te-root legend{padding:0}
.te-root button{font:inherit}
/* hidden means hidden, also on an element whose component sets a display */
.te-root [hidden]{display:none !important}
/* user-written text sets its own direction (bdi from userText): align it to where it starts */
.te-root [dir]{text-align:start}
.te-root bdi{unicode-bidi:isolate}
.te-root :focus-visible{outline:var(--te-focus-ring-width) solid var(--te-focus-ring-color);outline-offset:var(--te-focus-ring-offset)}
.te-root a{color:var(--te-color-link);text-underline-offset:var(--te-space-1)}
.te-root a:hover{color:var(--te-color-purple-ink)}
.te-root a:active{color:var(--te-color-text)}
.te-root :is(code,kbd,.te-mono){font-family:var(--te-font-family-mono);font-size:var(--te-font-size-sm)}
.te-sr{position:absolute;inline-size:var(--te-border-width-hairline);block-size:var(--te-border-width-hairline);overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.te-icon{inline-size:var(--te-size-icon-sm);block-size:var(--te-size-icon-sm);flex:none}
.te-icon-2xs{inline-size:var(--te-space-3);block-size:var(--te-space-3)}
.te-icon-xs{inline-size:var(--te-size-icon-xs);block-size:var(--te-size-icon-xs)}
.te-icon-md{inline-size:var(--te-size-icon-md);block-size:var(--te-size-icon-md)}
.te-h1{font-size:var(--te-font-size-3xl);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-heading);letter-spacing:var(--te-letter-spacing-tight)}
.te-h2{font-size:var(--te-font-size-xl);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-heading)}
.te-h3{font-size:var(--te-font-size-lg);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-heading)}
.te-eyebrow{font-size:var(--te-font-size-xs);font-weight:var(--te-font-weight-medium);line-height:var(--te-line-height-caption);letter-spacing:normal;color:var(--te-color-text-muted)}
.te-sub{font-size:var(--te-font-size-sm);color:var(--te-color-text-muted)}
.te-lead{font-size:var(--te-font-size-lg);line-height:var(--te-line-height-body);color:var(--te-color-text-2);max-inline-size:var(--te-size-measure)}
.te-actions{display:flex;flex-wrap:wrap;align-items:center;gap:var(--te-space-2)}
.te-panel{min-inline-size:0;padding:var(--te-space-4) var(--te-space-5);background:var(--te-color-panel);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-lg)}
.te-tag{display:inline-flex;align-items:center;padding:0 var(--te-space-2);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-sm);background:var(--te-color-panel);color:var(--te-color-text-muted);font-size:var(--te-font-size-xs);line-height:var(--te-line-height-body);white-space:nowrap}
.te-stack{display:grid;gap:var(--te-space-3);min-inline-size:0}
.te-row{display:flex;flex-wrap:wrap;align-items:center;gap:var(--te-space-3)}
.te-grid-auto{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,calc(var(--te-space-8) * 6)),1fr));gap:var(--te-space-3)}
.te-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,calc(var(--te-space-8) * 7)),1fr));gap:var(--te-space-4)}
.te-prose{display:grid;gap:var(--te-space-3);max-inline-size:var(--te-size-measure)}
.te-root .te-prose :is(ul,ol){display:grid;gap:var(--te-space-2);padding-inline-start:var(--te-space-5)}
.te-root .te-prose ul{list-style:disc}
.te-root .te-prose ol{list-style:decimal}
.te-root .te-prose li::marker{color:var(--te-color-text-muted)}
.te-code{margin:0;padding:var(--te-space-3) var(--te-space-4);overflow-x:auto;background:var(--te-color-canvas);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-md);font-family:var(--te-font-family-mono);font-size:var(--te-font-size-sm);line-height:var(--te-line-height-relaxed);white-space:pre;color:var(--te-color-text)}
.te-callout{display:grid;gap:var(--te-space-2);padding:var(--te-space-4);background:var(--te-color-panel);border:var(--te-border-width-hairline) solid var(--te-color-line-strong);border-radius:var(--te-radius-md)}
.te-divider{margin:0;border:0;border-block-start:var(--te-border-width-hairline) solid var(--te-color-line)}
/* @end */
`;
