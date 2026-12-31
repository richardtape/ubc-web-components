// The layouts of ubc-menu, and the styles that a menu puts in the page. scripts/styles.ts makes a string small when its name ends in `Styles`.
import type { Layout } from '../elements/menu.ts'
import * as card from './card.ts'
import * as sheet from './sheet.ts'
import * as strip from './strip.ts'

/** The layouts by their names. */
export const layouts: Record<string, { layout: Layout; styles: string }> = { sheet, card, strip }

/** The links and buttons stay in the page, so these styles go there too. A layout adds its own after them. */
const sharedStyles = `
  .ubc-menu-button {
    /* The size of the <summary> in theme.css, so the page does not jump when the script comes. In a table, its place is there too. */
    position: relative; /* for the words that only a screen reader finds */
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5em;
    inline-size: fit-content;
    min-inline-size: max(44px, 2.75rem);
    min-block-size: max(44px, 2.75rem);
    margin: 0;
    padding: 0.25rem 0.75rem;
    overflow-wrap: normal;
    border-color: transparent;
    color: var(--ubc-color-action);
  }
  .ubc-menu-button::after { content: ""; flex: none; inline-size: 0.6em; block-size: 0.4em; background: currentColor; clip-path: polygon(0 0, 100% 0, 50% 100%); forced-color-adjust: none }
  .ubc-menu-button[aria-expanded="true"] { border-color: var(--ubc-color-action); background: var(--ubc-color-action); color: var(--ubc-color-on-action) }
  .ubc-menu-button[aria-expanded="true"]::after { rotate: 180deg }
  @media (forced-colors: active) { .ubc-menu-button::after { background: ButtonText } }
  .ubc-menu-button > .voice, ubc-menu[button="dots"] .ubc-menu-word { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
  ubc-menu[button="dots"] > .ubc-menu-button { padding: 0 }
  ubc-menu[button="dots"] > .ubc-menu-button::after { inline-size: 1.25rem; block-size: 0.25rem; clip-path: none; mask: radial-gradient(circle, #000 0.11rem, #0000 0.13rem) 0 / 33.34% 100% }
  .ubc-menu-panel {
    box-sizing: border-box;
    inline-size: 20rem;
    max-inline-size: calc(100% - 1rem);
    padding: 0.375rem;
    border: 1px solid var(--ubc-control-edge, var(--ubc-color-control));
    border-radius: var(--ubc-surface-radius, var(--ubc-radius));
    background: var(--ubc-color-page);
    color: var(--ubc-color-text);
    font-size: var(--ubc-text-m);
    font-weight: 400;
    text-align: start;
    white-space: normal; /* a cell of a table can have its own */
    overflow-wrap: anywhere;
    overflow: auto;
    overscroll-behavior: contain;
  }
  .ubc-menu-panel::backdrop { background: none }
  .ubc-menu-panel [hidden] { display: none } /* also in the shadow root of an app, with no theme.css */
  .ubc-menu-panel ul { margin: 0; padding: 0; list-style: none }
  .ubc-menu-panel li { max-inline-size: none; margin: 0 }
  .ubc-menu-panel li > :is(a, button) {
    display: block;
    box-sizing: border-box;
    inline-size: 100%;
    min-block-size: max(44px, 2.75rem);
    margin: 0;
    padding: 0.625rem 0.75rem;
    border: 0;
    background: none;
    color: inherit;
    font-weight: 600;
    line-height: 1.4;
    text-align: start;
    text-decoration: none;
  }
  .ubc-menu-panel li > :is(a, button):not([aria-disabled="true"]):hover { background: var(--ubc-color-surface) }
  .ubc-menu-panel li > :focus-visible { outline-offset: -3px }
  .ubc-menu-panel li > [aria-disabled="true"] { color: var(--ubc-color-muted); font-weight: 400; cursor: default }
  .ubc-menu-panel small { display: block; font-size: var(--ubc-text-s); font-weight: 400 }
  .ubc-menu-panel li > [data-asks] { color: var(--ubc-color-bad) }
  .ubc-menu-panel li:not(:has(> [data-asks])) + li:has(> [data-asks]) { margin-block-start: 0.375rem; padding-block-start: 0.375rem; border-block-start: 1px solid var(--ubc-color-line) }
  .ubc-menu-ask { display: flex; gap: 0.625rem; padding: 0.625rem }
  .ubc-menu-ask > * { margin: 0 }
  .ubc-menu-ask > :is(p:first-child, .ubc-menu-why) { font-weight: 650 }
  .ubc-menu-ask > [data-waits] { background: none; color: var(--ubc-color-bad) }
  @media (forced-colors: active) { .ubc-menu-ask > [data-waits] { border-style: dashed } }
`
/** The styles of all menus, with those of each layout. */
export const pageStyles =
  sharedStyles +
  Object.values(layouts)
    .map(({ styles }) => styles)
    .join('')
