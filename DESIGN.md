# Design system

`Namaz Verified`. WCAG 2.2 AA. Five locales including RTL. Both colour schemes.

## What is not negotiable, and why

Three properties are not style preferences, because the build checks them:

1. **Contrast in both schemes.** `npm run verify` reads the built bundle, resolves the
   tokens for light and dark, and computes WCAG ratios for `--fg` on `--bg` and `--muted`
   on `--bg`. It fails below **4.5:1**, and it fails if the page declares `light dark` and
   only one scheme is defined. Currently **16.4:1 light, 15.5:1 dark** body; **6.0:1** and
   **8.25:1** muted. `--muted` differs between schemes on purpose: `#5b6470` on a dark
   background is about 2.6:1.
2. **Nothing widens the page.** A wide table goes in a `.table-scroll` region, never bare.
   Four `1fr` footer columns widened a 390px phone to 899px once.
3. **A scoped override must be inside the scoped block.** A global rule at equal simplicity
   loses to `[data-astro-cid-…]`. This has been measured, not assumed.

## Contract token names

These five are read by `verify-site.mjs`. Renaming them breaks a gate, so they are stable.

| token | role |
|---|---|
| `--fg` | body text |
| `--bg` | canvas |
| `--muted` | secondary text, captions, evidence |
| `--line` | hairlines, rules, table separators |
| `--accent` | links, focus ring, active states |

Light and dark are both declared. `color-scheme: light dark` on `:root`, and both schemes
must define all five.

## Structure tokens

| group | tokens |
|---|---|
| spacing | `--space-1` … `--space-12` on a 2px base (2,3,4,6,8,10,11,12,16,20,24,32) |
| radius | `--radius-xs` 3 · `--radius-sm` 4 · `--radius-md` 6 · `--radius-lg` 7 · `--radius-xl` 8 · `--radius-2xl` 10 |
| shadow | `--shadow-1` 1px inset ring · `--shadow-2` ring + 2px/4px · `--shadow-3` ring + 2px/4px + 20px/40px ambient |
| type scale | `--size-xs` 10 · `--size-sm` 11 · `--size-md` 12 · `--size-lg` 13 · `--size-xl` 14 · `--size-2xl` 15 · `--size-3xl` 16 · `--size-4xl` 17 |
| surface | `--surface-raised` accent · `--surface-strong` raised card |
| measure | `--max` 46rem |

**No one-off spacing, radius, shadow or type sizes.** Use the scale.

## Accent surface

`--surface-raised` is a light mint in light mode and a dark green in dark. It is a **surface**,
never a text colour, and it carries no contrast requirement, because contrast is measured only
for `--fg` and `--muted`. Used sparingly.

## Shadows

Ring shadow, not a border, so nothing shifts on hover. The ambient tint is dark green
(`rgba(6,60,46,…)`), not black. Dark mode inverts it to a light inset ring.

## Blocks

Reusable, in `global.css`. Every block must be usable at every width, in RTL, in both schemes,
and with long unbroken content.

| class | what it is |
|---|---|
| `.block` | raised card, ring shadow, `--radius-lg`, `--space-9` padding |
| `.block-raised` | `.block` on `--surface-raised`, `--shadow-2` |
| `.block-elevated` | `.block` with `--shadow-3` |
| `.block-callout` | accent surface + 3px inline-start rule. **Never colour-only meaning** |
| `.block-kv` | dense key/value grid. The densest readable way to show facts |
| `.block-stat` | key number; `.stat-value` tabular figures, `.stat-label` |
| `.block-stats` | wrapping row of stats |
| `.block-table` | table wrapper with ring and padding |
| `.block-mark` | inline emphasis, not colour alone |
| `.table-scroll` | horizontal scroll region; **`tabindex="0"` + `role="region"` + translated label**, required |
| `.grid` / `.card` | responsive grid |
| `.evidence` | `<dl>` of what is verified |
| `.answer` | the one-line claim above the table |
| `.aside` | secondary lists |

## Accessibility

- **WCAG 2.2 AA.** Contrast 4.5:1 for text, verified in both schemes by the build.
- `:focus-visible` everywhere, 2px `--accent`, 2px offset. No hidden focus indicators.
- Keyboard-first. A scrollable region is focusable.
- `prefers-reduced-motion` honoured.
- RTL for `ar`; `border-inline-*`, not `border-left`.
- `role="region"` with a translated accessible name on scrollable tables.
- Never convey meaning by colour alone.
- Long content and empty states handled; nothing widens a 390px viewport.

## Typography

`system-ui, -apple-system, "Segoe UI", sans-serif`, base 16px with 1.55 line-height; scale
`--size-*`. `font-variant-numeric: tabular-nums` on **every** time cell and stat value,
because prayer times are compared down a column. `rem`, not `px`, for text.

## RTL

`[dir=rtl]`. Logical properties. Tables right-align. The prayer columns reverse naturally;
nothing is manually mirrored.

## Provenance rule for design decisions

Every rule above that says "verified" or "measured" is true because `npm run verify` checks it
and would fail otherwise. Everything else is a convention, and says so. A design rule that is
present, correct and inert is worse than an absent one, and this project has measured that.

## What was adapted, and what was not taken

The **structure** of a token-driven system: spacing scale, radius scale, shadow composition,
type scale, reusable blocks, stated accessibility targets. 

**Not taken:** any brand name, any product name, any reference file, any palette from another
project, or the claim that a system is complete without stating what is not covered. The five
contract names and the verified values are this project's own and are checked by its own
build. **No reference assets are copied into this repository.**