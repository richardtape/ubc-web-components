// How ubc-app looks. The states `bar`, `column`, `menu`, `phone` and `full` of the element choose the rules. place.ts and menu.ts set them.
// The links in `nav` and the thing in `bar` belong to the page, so theme.css styles them.
// A comment inside the styles goes to every page, so the ones about the phone are here:
// - The list behind Menu opens over the page, so the page does not move. It has no scrollbar of its own: in a window of 320 px
//   with large text, that would leave two links in view. The page scrolls to the last one.
// - `.two`: the thing is on a second line, because the name had no room. Nothing is before it there, so theme.css leaves out
//   its thin line.
// - "push": the bar grows, and the page moves down. A link has a half of the line, or all of it when a word needs that.
// - "full" has the colours of the page. The name is beside Close, and goes below it when it would have less than 9rem. The
//   person stays at the bottom (`.pin`) while the links scroll, but not when that takes more than a quarter of the screen
//   below the name. The space at the bottom is a part of that line, because a browser keeps the padding of the dialog free.
/** The styles of ubc-app. */
export const appStyles = `
    :host { display: block }
    .frame { --page: var(--ubc-page-width, 64rem); display: flex; flex-direction: column }
    .frame:has(aside:not([hidden])) { --page: calc(var(--ubc-page-width, 64rem) + var(--ubc-aside-width, 18rem)) }
    .frame:has(footer:not([hidden])), :host(:state(column)) .frame { min-block-size: 100dvh }
    header, .page, footer { padding-inline: max(1.25rem, (100% - var(--page)) / 2) }
    header, .skip {
      background: var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface)));
      color: var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text)));
    }
    header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 2rem;
      min-block-size: var(--ubc-header-height, 4rem);
      padding-block: var(--ubc-space-2);
      line-height: 1.25;
    }
    header > *, header .links, .thing, .person { min-inline-size: 0; max-inline-size: 100%; overflow-wrap: anywhere }
    nav:has(.thing) { display: contents } /* so the thing is a part of the line */
    .name, .full { font-size: 1.25rem; font-weight: var(--ubc-heading-weight, 800); letter-spacing: var(--ubc-subheading-letter-spacing, -0.01em) }
    .links, .who { display: flex; flex-wrap: wrap; align-items: center; column-gap: 1.5rem }
    .who { margin-inline-start: auto }
    .thing { display: flex; align-items: center; align-self: stretch; gap: 0.5rem }
    .at-person, .who[hidden] ~ .at-end { margin-inline-start: auto }
    .at-person:not([hidden]) ~ .who { margin-inline-start: 0 }
    :host([bar-look="block"]) header { row-gap: var(--ubc-space-2) } /* the block covers the space above and below its line */
    a { display: inline-flex; align-items: center; min-block-size: 2.75rem; color: inherit; text-underline-offset: 0.3em }
    a:hover { text-decoration-thickness: 2px }
    header :focus-visible, .skip { outline-color: currentColor }

    .skip { position: absolute; z-index: 1; inset-block-start: 0.5rem; inset-inline-start: 0.5rem; padding-inline: 1rem; font-weight: 700 }
    .skip:not(:focus) { inline-size: 1px; block-size: 1px; min-block-size: 0; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap }

    .body { flex: 1; display: flex }
    .rest { flex: 1; min-inline-size: 0; display: flex; flex-direction: column }
    .page { flex: 1; display: flex; flex-wrap: wrap; align-content: start; gap: var(--ubc-space-5) var(--ubc-space-6); padding-block: var(--ubc-space-5) var(--ubc-space-6) }
    /* The aside goes below the content when the content would be narrower than 36rem. */
    .content { flex: 999 1 36rem; min-inline-size: 0 }
    aside { flex: 1 1 var(--ubc-aside-width, 18rem); min-inline-size: 0 }
    .content:focus { outline: none } /* The skip link puts the focus here. It is not a control, so it has no ring. */

    footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      column-gap: 1.5rem;
      padding-block: var(--ubc-space-3);
      border-block-start: 1px solid var(--ubc-footer-edge, var(--ubc-color-line));
      background: var(--ubc-footer-background, var(--ubc-color-page));
      color: var(--ubc-footer-text, var(--ubc-color-muted));
      font-size: var(--ubc-text-s);
    }

    /* Along the top. While the element measures, the links can be last in the header. The order shows them where they would be. */
    :host(:state(bar)) :is(.name, .thing) { order: -2 }
    :host(:state(bar)) :is(nav, .links) { order: -1 }
    :host(:state(bar)) .at-person { order: 0 }
    :host(:state(bar)) .at-end { order: 1 }
    :host(:state(bar)) button { position: absolute }
    :host(:state(bar)) .links:has(slot:not([hidden])) .who { margin-inline: 0.5rem 0 } /* 2rem in all, as when it is not in the menu */
    /* The dialog can hold the links while the element measures. Then they are in the line, as if there is no dialog. */
    :host(:state(bar)) dialog:has(.links) { display: contents; inline-size: max-content; max-inline-size: none }
    :host(:state(bar)) dialog > :not(.links) { display: none }

    /* In a column on the left. The words of the name, of the links and of the headings start at the same place. */
    :host(:state(column)) header { padding-inline: 1.5rem }
    :host(:state(column)) nav {
      flex: none;
      inline-size: var(--ubc-side-width, 16rem);
      max-inline-size: none;
      border-inline-end: 1px solid var(--ubc-side-edge, transparent);
      background: var(--ubc-side-background, var(--ubc-color-surface));
      color: var(--ubc-side-text, var(--ubc-color-text));
    }
    :host(:state(column)) .links {
      display: block;
      position: sticky;
      inset-block-start: 0;
      max-block-size: calc(100dvh - var(--ubc-header-height, 4rem)); /* less the header, so a short page does not scroll */
      overflow-y: auto;
      scroll-padding-block: 0.5rem;
      padding: var(--ubc-space-4) 0.75rem;
    }
    :host(:state(column)) .page { justify-content: start; padding-inline: clamp(1.25rem, 4%, 3rem) }
    :host(:state(column)) .content { max-inline-size: var(--ubc-page-width, 64rem) }
    :host(:state(column)) footer { padding-inline: clamp(1.25rem, 4%, 3rem) }

    /* Behind the button. */
    :host(:state(menu)) header { position: relative }
    :host(:state(menu)) .links {
      display: block;
      position: absolute;
      z-index: 10;
      inset-block-start: 100%;
      inset-inline-end: 0;
      inline-size: 20rem;
      max-inline-size: 100%;
      padding: var(--ubc-space-2) 1.25rem var(--ubc-space-4);
      border: 1px solid var(--ubc-color-line);
      border-block-start-width: 0;
      background: inherit;
    }
    :host(:state(menu)) nav { background: inherit }
    button {
      flex: none;
      display: flex;
      align-items: center;
      gap: 0.625rem;
      min-block-size: 2.75rem;
      padding: 0;
      border: 0;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
    }
    button:hover { text-decoration: underline; text-underline-offset: 0.3em }
    .lines { flex: none; position: relative; inline-size: 1.25rem; block-size: 0.875rem }
    .lines::before, .lines::after { content: ""; position: absolute; inset-inline: 0; border-block-start: 2px solid }
    .lines::before { inset-block: 0; border-block-end: 2px solid }
    .lines::after { inset-block-start: calc(50% - 1px) }
    :is([aria-expanded="true"], dialog) .lines::before { inset-block: calc(50% - 1px) auto; border-block-end: 0; rotate: 45deg }
    :is([aria-expanded="true"], dialog) .lines::after { rotate: -45deg }

    /* The phone's bar: one line, with the name, the thing and the button. The name gives way first. */
    :host(:state(phone)) header { display: grid; grid-template: minmax(calc(var(--ubc-header-height, 3.5rem) - 0.75rem), auto) / minmax(0, max-content) max-content 1fr; column-gap: 0; min-block-size: 0; padding-block: 0.375rem }
    :host(:state(phone)) nav { display: contents }
    :host(:state(phone)) .name { font-size: 1.125rem }
    :host(:state(phone)) :is(.thing, header > .who, nav > button) { margin-inline-start: 1rem }
    :host(:state(phone)) :is(header > .who, nav > button) { grid-area: 1 / 3; justify-self: end; min-inline-size: auto; white-space: nowrap }
    :host(:state(phone)) .thing { grid-area: 1 / 2 }
    :host(:state(phone):state(menu)) .name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
    :host(:state(phone)) .two .thing { --ubc-bar-line: 0; grid-area: 2 / 1 / auto / -1; margin: 0 }

    /* The phone's menus. Each holds the full name, the links and the person. */
    :host(:state(phone)) .links { inline-size: 100%; border: solid color-mix(in srgb, currentColor 35%, transparent); border-width: 1px 0; box-shadow: 0 1rem 1rem #0004 }
    .full { padding-block: 0.75rem 0.5rem }
    .links .who { justify-content: space-between; border: 0 solid color-mix(in srgb, currentColor 35%, transparent) }
    :host(:state(phone)) slot:not([hidden]) + .who { margin-block-start: 0.5rem; padding-block-start: 0.5rem; border-block-start-width: 1px }
    .count { font-weight: 400 }
    button span { pointer-events: none }
    :host(:state(phone)) .is-push { grid-column: 1 / -1; position: static; border: 0; padding: 0; box-shadow: none }
    :host(:state(phone)) .is-push slot { display: flex; flex-wrap: wrap; column-gap: 1.25rem; overflow-wrap: break-word }
    :host(:state(phone)) .is-push .who { margin-block-end: 0.5rem; padding-block-end: 0.25rem; border-block-end-width: 1px }
    dialog { box-sizing: border-box; inline-size: 100%; max-inline-size: 100%; block-size: 100%; max-block-size: 100%; margin: 0; padding: 0.375rem 1.25rem 0; border: 0; scroll-padding: 0.5rem; background: var(--ubc-color-page); color: var(--ubc-color-text) }
    dialog[open] { display: flex; flex-direction: column }
    dialog > :first-child { display: flex; flex-wrap: wrap-reverse; align-items: flex-end; column-gap: 1rem }
    dialog button { margin-inline-start: auto }
    :host(:state(phone)) dialog .links { flex: 1 0 auto; display: flex; flex-flow: column; align-items: stretch; position: static; border: 0; padding: 0; background: none; box-shadow: none }
    dialog .full { flex: 1 9rem; padding-block: 0.25rem 0.5rem; font-size: 1.75rem }
    :host(:state(phone)) dialog .links > .who { inset-block-end: 0; margin: auto 0 0; padding-block-end: 1rem; background: var(--ubc-color-page) }
    :host(:state(phone)) dialog slot { display: flex; flex-direction: column; padding-block-end: 0.5rem } /* room for the ring of the last link */
    .pin .who { position: sticky }

    /* Paper leaves out the background, and light words would be a pale grey. */
    @media print { header { border-block-end: 1px solid var(--ubc-color-line); background: none; color: var(--ubc-color-text) } }

    /* Its width is the least room for a column and its content. Its scrollbar shows how much room a scrollbar takes. */
    .probe { position: absolute; inline-size: 0; block-size: 0; overflow: clip; visibility: hidden }
    .room { inline-size: calc(var(--ubc-side-width, 16rem) + 40rem); block-size: 0; overflow-y: scroll }
`
