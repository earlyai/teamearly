// Design tokens for the TeamEarly UI kit, light only, from the TeamEarly design system (the design handoff).
// Some tokens describe the current dashboard's layout (sidebar, reader, charts, seats) for the page redesigns.
// This block is the one place in bin/ui-kit/ where literal values (hex, px, ms) may appear.
// Everything else reads var(--te-*): scripts/check-literals.mjs fails the build otherwise.
//
// Groups: surfaces, lines, text, purple (interactive and AI), lime (approved, the primary button), status tints and
// inks, charcoal (a seat held by a person), teal, department categories, focus, type, spacing, radius, elevation,
// motion, size, avatar (ring per size and kind, five identity grounds), state.
// Under prefers-reduced-motion the durations go to zero, so every transition and entrance animation stops.
import { css } from './base.mjs';

/** The token block: one :root rule with every --te-* custom property, plus the reduced-motion override. */
export const TOKENS_CSS = css`
:root{
  color-scheme:light;
  /* @group Surfaces */
  --te-color-canvas:#f6f7f9;
  --te-color-panel:#ffffff;
  --te-color-panel-subtle:#f0f2f7;
  --te-color-panel-sunken:#e7e9ed;
  /* @group Lines */
  --te-color-line:#e0e5f1;
  --te-color-line-strong:#ccd3e2;
  --te-color-line-ui:#7b8294;
  --te-color-line-deco:#a8aeb9;
  /* @group Text */
  --te-color-text:#272a2f;
  --te-color-text-2:#52565f;
  --te-color-text-muted:#626775;
  /* @group Purple */
  --te-color-purple:#7457e7;
  --te-color-link:#6547c8;
  --te-color-purple-ink:#5b40be;
  --te-color-purple-tint:#e9e3ff;
  --te-color-purple-tint-2:#dfd4fd;
  --te-color-purple-wash:#faf8ff;
  --te-color-purple-line:#b4a5e8;
  --te-color-purple-line-strong:#8066c8;
  /* @group Lime */
  --te-color-lime:#ccff79;
  --te-color-lime-tint:#ddf0bc;
  /* The classic Reports highlight of the chosen period (bin/team-growth.mjs), lighter than the tint. */
  --te-color-lime-wash:#f0ffd2;
  --te-color-lime-ink:#42602b;
  /* @group Status */
  --te-color-orange-tint:#ffe2d2;
  --te-color-orange-ink:#a44622;
  --te-color-warning-tint:#ffe7ab;
  --te-color-warning-ink:#7a5000;
  --te-color-danger-tint:#ffe3e3;
  --te-color-danger-line:#f1c2c2;
  --te-color-danger-ink:#a02d29;
  /* @group Charcoal */
  --te-color-charcoal:#343942;
  --te-color-charcoal-hover:#3d4350;
  --te-color-charcoal-raised:#535a66;
  --te-color-on-dark:#ffffff;
  --te-color-on-dark-2:#cbd0d9;
  --te-color-on-dark-accent:#e0d8fa;
  /* @group Teal */
  --te-color-teal-tint:#edf3f0;
  --te-color-teal-line:#bfcec8;
  --te-color-teal:#377e69;
  --te-color-teal-ink:#223f38;
  /* @group Categories */
  --te-color-dept-default:#536d7f;
  --te-color-dept-marketing:#9d395b;
  --te-color-dept-product:#416b50;
  --te-color-dept-services:#795819;
  --te-color-dept-engineering:#3d669d;
  --te-color-dept-compliance:#6e4b95;
  --te-color-external:#0078d4;
  /* The classic dashboard's launch links: Open in Claude and Open in Codex keep their makers' colours (bin/dashboard-style.mjs). */
  --te-color-claude:#d97757;
  --te-color-claude-hover:#c4613f;
  --te-color-codex:#111111;
  --te-color-codex-hover:#333333;
  --te-color-scrim:rgb(5 8 9 / .62);
  /* @group Focus */
  --te-focus-ring-color:var(--te-color-purple);
  --te-focus-ring-width:2px;
  --te-focus-ring-offset:3px;
  /* @group Type */
  --te-font-family-sans:system-ui, sans-serif;
  --te-font-family-mono:ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  --te-font-size-xs:12px;
  --te-font-size-sm:13px;
  --te-font-size-md:14px;
  --te-font-size-lg:16px;
  /* Productive scale, ratio about 1.25 from the 16 px step (Carbon and Material 3 productive type, critique 2026-12-04):
     body 14, meta 13, eyebrows and badges 12, headings 16, 20, 24, 30. */
  --te-font-size-xl:20px;
  --te-font-size-2xl:24px;
  --te-font-size-3xl:30px;
  --te-font-weight-regular:400;
  --te-font-weight-medium:550;
  --te-font-weight-strong:650;
  --te-line-height-none:1;
  --te-line-height-tight:1.2;
  /* Headings that may wrap: 1.2 crowds a second line. */
  --te-line-height-heading:1.3;
  --te-line-height-body:1.45;
  --te-line-height-relaxed:1.6;
  --te-line-height-caption:16px;
  --te-letter-spacing-tight:-0.02em;
  /* The classic sidebar's uppercase group label ("Departments"): 1px at 12px. */
  --te-letter-spacing-caps:.08em;
  /* @group Spacing */
  --te-space-1:4px;
  --te-space-2:8px;
  --te-space-3:12px;
  --te-space-4:16px;
  --te-space-5:20px;
  --te-space-6:24px;
  --te-space-7:32px;
  --te-space-8:40px;
  /* @group Radius */
  --te-radius-sm:4px;
  --te-radius-md:8px;
  --te-radius-lg:12px;
  --te-radius-full:999px;
  /* @group Elevation */
  --te-shadow-hover:0 3px 12px #272a2f09;
  --te-shadow-overlay:0 4px 16px #00000022;
  --te-border-width-hairline:1px;
  --te-border-width-strong:2px;
  --te-border-width-accent:3px;
  /* @group Motion */
  --te-duration-fast:120ms;
  --te-duration-base:200ms;
  --te-easing-standard:cubic-bezier(.25, .1, .25, 1);
  /* @group Size */
  --te-size-control-sm:30px;
  --te-size-control-md:36px;
  --te-size-touch:44px;
  --te-size-avatar-sm:24px;
  --te-size-avatar-md:28px;
  --te-size-avatar-lg:36px;
  --te-size-avatar-xl:64px;
  --te-size-icon-xs:16px;
  --te-size-icon-sm:20px;
  --te-size-icon-md:24px;
  --te-size-seat:64px;
  --te-size-viewport-block:100dvh;
  --te-size-viewport-inline:100vw;
  --te-size-drawer:440px;
  /* The classic dashboard's sidebar (bin/dashboard-style.mjs): open, collapsed, and its workspace mark. */
  --te-size-sidebar:216px;
  --te-size-sidebar-collapsed:68px;
  --te-size-workspace-mark:32px;
  /* The classic dashboard's main column at most (bin/dashboard-style.mjs main max-width). */
  --te-size-main-max:1640px;
  /* The classic reader (bin/dashboard.mjs): one drawer for every document, person and outcome, wider for an HTML or
     PDF asset, and the Start guide dialog. A document reads at 72 characters, the classic measure. A document's drawer
     is as wide as that column with its padding (720: about 74 characters of body text), so no empty band stands
     beside the text; a person keeps 860, where the rows fill the width. */
  --te-size-reader-document:720px;
  --te-size-reader:860px;
  --te-size-reader-wide:1120px;
  --te-size-dialog:560px;
  /* A dropdown panel under a toolbar button (the What's happening list): wide enough for a task title and its line. */
  --te-size-popover:384px;
  /* An icon-only button that closes or acts on an overlay: a 16 px drawing in a 32 px target (Primer, Atlassian, Fluent). */
  --te-size-icon-button:32px;
  --te-size-measure-document:72ch;
  /* The classic Reports charts (bin/team-growth.mjs): the plot height and the dashes of the second series. */
  --te-size-chart:252px;
  --te-chart-dash-short:2 4;
  --te-chart-dash-long:6 4;
  /* The classic bars are the series colour, dimmed until their period is chosen. */
  --te-chart-bar-opacity:.66;
  /* The plot area inside a chart card, where the click target of each period sits over the drawing (team-growth.mjs
     draws the plot with these margins: top, right, bottom, left). */
  --te-chart-plot-inset:12px 10px 18px 34px;
  /* A ch is the width of the 0, wider than average text: 56ch holds about 72 characters of running text. */
  --te-size-measure:56ch;
  /* @group Avatar */
  --te-avatar-ring-sm:var(--te-border-width-hairline);
  --te-avatar-ring-md:var(--te-border-width-strong);
  --te-avatar-ring-lg:var(--te-border-width-accent);
  --te-avatar-ring-ai:var(--te-color-purple-line);
  --te-avatar-ring-person:var(--te-color-line-deco);
  --te-avatar-gap-color:transparent;
  --te-avatar-ground-1:#c6dbff;
  --te-avatar-ink-1:#1d4f91;
  --te-avatar-ground-2:#b5e0f1;
  --te-avatar-ink-2:#155a75;
  --te-avatar-ground-3:#b5e3d8;
  --te-avatar-ink-3:#1b5b4f;
  --te-avatar-ground-4:#d4dae6;
  --te-avatar-ink-4:#3a4354;
  --te-avatar-ground-5:#dfd9d1;
  --te-avatar-ink-5:#4f4639;
  /* @group State */
  --te-opacity-disabled:.4;
  --te-state-pressed-brightness:.94;
}
@media (prefers-reduced-motion:reduce){
  :root{--te-duration-fast:0ms;--te-duration-base:0ms}
}
`;

/** Every token name defined in TOKENS_CSS, in order. */
export const TOKEN_NAMES = Object.freeze([...new Set(TOKENS_CSS.match(/--te-[a-z0-9-]+(?=\s*:)/g))]);
