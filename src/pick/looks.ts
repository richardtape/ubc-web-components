// The layouts of ubc-pick, and all its styles. scripts/styles.ts makes a string small when its name ends in `Styles`.
import type { Layout } from '../elements/pick.ts'
import { quietButton } from '../quiet.ts'
import * as field from './field.ts'
import * as list from './list.ts'
import { markStyles } from './mark.ts'
import * as sheet from './sheet.ts'

/** `styles` are for the shadow root, and `pageStyles` for the boxes, which stay in the page. */
export const layouts: Record<string, { layout: Layout; styles: string; pageStyles?: string }> = {
  sheet,
  list,
  field,
}
const all = [...new Set(Object.values(layouts))]

/** The styles for the shadow root, with those of each layout. */
export const pickStyles =
  `
    :host { display: block; position: relative }
    p { margin: 0 }
    .title { margin-block-end: 0.5rem; font-size: var(--ubc-text-l); font-weight: var(--ubc-subheading-weight, var(--ubc-heading-weight, 800)); letter-spacing: var(--ubc-subheading-letter-spacing, -0.01em); line-height: 1.25 }
    .limit { color: var(--ubc-color-muted) }
    .limit[data-state="full"] { color: var(--ubc-color-text); font-weight: 700 }
    .limit[data-state="over"] { color: var(--ubc-color-bad); font-weight: 700 }
    .chosen { max-inline-size: 40rem; margin-block: 0.5rem 1rem }
    .none { padding-block: 0.625rem; color: var(--ubc-color-muted) }
    ul { margin: 0; padding: 0; list-style: none }
    li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; min-block-size: 3.5rem; padding-block: 0.375rem; border-block-end: 1px solid var(--ubc-color-line); line-height: 1.35 }
    li > span { flex: 1 1 8rem; min-inline-size: 0; overflow-wrap: anywhere }
    .note { display: block; color: var(--ubc-color-muted); font-size: var(--ubc-text-s) }
    label { display: block; font-weight: 650 }
    input {
      display: block;
      inline-size: 100%;
      max-inline-size: 40rem;
      min-block-size: var(--ubc-control-height, 3rem);
      margin-block: var(--ubc-space-1) var(--ubc-space-3);
      padding: var(--ubc-space-2) 0.75rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: var(--ubc-control-background, var(--ubc-color-page));
      color: var(--ubc-color-text);
      font: inherit;
      appearance: none;
    }
    .nothing { margin-block-end: 1rem; overflow-wrap: anywhere }
    .nothing > p { margin-block-end: 0.75rem }
    ${quietButton}
    li > button { position: relative; flex: none; margin-inline-start: auto; min-block-size: max(44px, 2.75rem); padding: 0.25rem 0.75rem; font-size: 0.9375rem }
  ` + all.map(({ styles }) => styles).join('')

/** The styles for the boxes, which stay in the page. */
export const pageStyles =
  `
  /* The title in the shadow root has the same words. A screen reader still says the legend, for the group. */
  ubc-pick > fieldset { position: relative }
  ubc-pick > fieldset > legend { position: absolute; inline-size: 100%; block-size: 1px; overflow: hidden; clip-path: inset(50%) }
  ubc-pick label:has(> input[aria-disabled="true"]) { color: var(--ubc-color-muted); cursor: not-allowed }
  ubc-pick input[aria-disabled="true"] { border-style: dashed }
  .ubc-pick-out { display: none !important }
` +
  markStyles +
  all.map((each) => each.pageStyles ?? '').join('')
