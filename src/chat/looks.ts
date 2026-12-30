// The styles of ubc-chat. scripts/styles.ts makes a string small when its name ends in `Styles`.
// The look of the forms and of the heading is in theme.css, because they belong to the page.
import { quietButton } from '../quiet.ts'

/** The conversation, its bar, and what each layout changes. */
export const chatStyles = `
    :host { display: block; container-type: inline-size; max-inline-size: var(--ubc-chat-width, var(--_chat-width, 60rem)); margin-inline: auto; overflow-anchor: none }
    :host([layout="round"]) { --_chat-width: 46rem }
    :host([layout="facing"]) { --_chat-width: 64rem }
    .chat { display: flex; flex-direction: column }
    .chat.live { min-block-size: var(--ubc-chat-height, calc(100dvh - 6.5rem)) }
    .turns, .starters { margin-block-end: var(--ubc-space-4) }
    .bar {
      position: sticky;
      inset-block-end: 0;
      z-index: 1;
      margin-block-start: auto;
      padding-block: 0.25rem 0.625rem;
      background: var(--ubc-chat-bar-background, var(--ubc-color-page));
      /* The bar and its line go to both edges of the window. theme.css says when there is room for that. */
      border-image: conic-gradient(var(--ubc-chat-bar-background, var(--ubc-color-page)) 0 0) fill 0 / 0 / 0 var(--_chat-bleed, 0px) 2px;
    }
    .bar::before { content: ""; position: absolute; inset: 0 0 auto; block-size: 1px; border-image: conic-gradient(var(--ubc-color-line) 0 0) fill 0 / 0 / 0 var(--_chat-bleed, 0px) }
    .row { display: flex; flex-wrap: wrap; justify-content: end; align-items: start; gap: 0 var(--ubc-space-2) }
    .row > slot { display: contents }
    ${quietButton}
    .stop { margin-block-start: var(--_chat-box, 2.75rem) }
    .link { min-block-size: 2.75rem; padding: 0; border: 0; color: var(--ubc-color-action); font-size: 0.9375em; text-align: start; text-decoration: underline; text-underline-offset: 0.2em }
    .history { margin-block-end: var(--ubc-space-3) }
    .latest { position: absolute; z-index: 1; inset-block-start: 0.25rem; inset-inline-end: 0 }
    @container (width < 21rem) { .latest { position: static; display: block; margin-inline-start: auto } }
    @container (width < 20rem) { .stop { margin-block-start: var(--ubc-space-2) } }
    @container (width < 12rem) { .stop { inline-size: 100% } }
    .chat.high .bar { position: static }
    .wait { margin: var(--ubc-space-1) 0 0; font-weight: 650 }
    /* Our words are English, so they go from left to right in each page. */
    .note [lang] { unicode-bidi: isolate; direction: ltr }
    .wait { direction: ltr; text-align: left; &:dir(rtl) { text-align: right } }
    .note { margin: 0.375rem 0 0; color: var(--ubc-color-muted); font-size: 0.875em; line-height: 1.35 }
    @media (pointer: coarse) { .hint { display: none } }
    @container (width < 27.5rem) { .hint { display: none } }

    .study .turns { margin-block-start: var(--ubc-space-2) }
    @container (width >= 45rem) {
      .transcript .bar { padding-block-start: 0.75rem }
      .transcript .note, .transcript .wait { padding-inline-start: 12.75rem }
      /* The link stands beside the note, below the box. */
      .transcript .latest { inset-block: auto 0.375rem }
      .transcript .note { min-block-size: 2.75rem }
      .transcript .latest:not([hidden]) ~ .note { padding-inline-end: 14rem }
      .transcript .starters { padding-inline-start: 12.75rem }
    }
    .round .turns { display: flex; flex-direction: column; align-items: start; gap: 0.625rem }
    .round ::slotted(ubc-turn) { max-inline-size: min(85%, 32rem) }
    .round ::slotted(ubc-turn[from="me"]) { align-self: end }
    .round ::slotted(ubc-turn[from="model"]) { align-self: stretch; max-inline-size: none }
    .facing .turns { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--ubc-space-4) }
    @container (width >= 52rem) {
      .facing .turns { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); column-gap: 2.5rem }
      .facing.fold .turns { margin-block: auto }
      .facing ::slotted(ubc-turn) { grid-column: 2 }
      .facing ::slotted(ubc-turn[from="me"]) { grid-column: 1 }
    }
    @media (height < 30rem) { .bar { position: static } }
    @media print { .bar, .starters, .history { display: none } .chat.live { min-block-size: 0 } }
  `
