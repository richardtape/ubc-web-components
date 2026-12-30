import { UbcElement, arrange, mainUnlessThePageHasOne, setText, type Setting } from '../base.ts'

const withoutLastSlash = (path: string) => path.replace(/\/$/, '')

/** The link to the page that the person is on. A link with a query must match the query too. A link with a hash is to a part of a page. */
function linkToThisPage(links: HTMLAnchorElement[]): HTMLAnchorElement | undefined {
  const here = links.filter(
    (link) =>
      link.origin === location.origin &&
      !link.hash &&
      withoutLastSlash(link.pathname) === withoutLastSlash(location.pathname),
  )
  return here.find((link) => link.search === location.search) ?? here.find((link) => !link.search)
}

/** Whether this is or has a part that changes the frame when it arrives or goes: the main landmark, or a band. A text has no such methods. */
const isOrHasWanted = (node: Node & { matches?: Element['matches']; querySelector?: ParentNode['querySelector'] }) =>
  node.matches?.('main, [role="main"], [data-ubc-band]') || node.querySelector?.('main, [role="main"], [data-ubc-band]')

const isInHeader = (node: Node) =>
  (node instanceof Element ? node : node.parentElement)?.closest('[slot="nav"], [slot="bar"]') != null

/** Whether a change in the page can move the mark, the links, the app's thing in the bar, the main landmark or a band. Most changes of the content cannot, so they cost little. */
const matters = ({ target, attributeName, addedNodes, removedNodes }: MutationRecord) =>
  ['role', 'data-ubc-band'].includes(attributeName!) ||
  isInHeader(target) ||
  [...addedNodes, ...removedNodes].some(isOrHasWanted)

/** Where the links are: along the top, in a column on the left, or behind the Menu button. */
type Place = 'bar' | 'column' | 'menu'
type Focus = { part: HTMLElement; canScroll: boolean }
const places: Place[] = ['bar', 'column', 'menu']

const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize)

/** Makes this part a landmark with a name, unless its slot is empty or the page put its own landmark of that kind there. */
function landmark(part: Element, kind: string, name: string | null, slotted: Element[]): void {
  const selector = `${part.localName}, [role="${kind}"]`
  const isNone = !slotted.length || slotted.some((each) => each.matches(selector) || each.querySelector(selector))
  part.role = isNone ? 'none' : null
  part.ariaLabel = isNone ? null : name // a name would cancel the role "none"
}

/**
 * The frame of an app: a header, a link that skips it, links to the main pages, and the content of the page.
 * When the links do not fit, they go behind a button with the word "Menu".
 * On a phone, the header is one line: the name, the app's own thing and Menu. The links and the person are in the menu.
 * @element ubc-app
 * @attr {string} name - The name of the app.
 * @attr {string} person - The name of the person who is signed in. Leave it out, or empty, when nobody is.
 * @attr {string} sign-in - The address of the page to sign in. The link shows when there is no `person`.
 * @attr {string} sign-out - The address to sign out. The link shows when there is a `person`.
 * @attr {"top" | "side"} layout - Where the links are. "side" puts them in a column on the left. The default is "top".
 * @attr {"name" | "person" | "end"} bar-place - Where the app's own thing is: beside the name, before the person, or last. On a phone it is always between the name and Menu. The default is "name".
 * @attr {"plain" | "filled" | "block"} bar-look - How the app's own thing looks: words after a thin line, a rounded shape, or a block as high as the bar. The default is "plain".
 * @attr {"over" | "push" | "full"} menu - How the menu opens on a phone. "over" opens it over the page, with the person last. "push" moves the page down, with the person first and the links in two columns. "full" fills the screen. The default is "over".
 * @attr {string} aside-name - The name of the aside, for a person who uses a screen reader. The default is "Details".
 * @slot - The content of the page.
 * @slot nav - Links to the main pages: `<a slot="nav" href="…">`. A group of links is one element that holds a heading and links: `<div slot="nav"><h2>…</h2><ul>…</ul></div>`. The link to this page gets `aria-current="page"`, unless the app sets `aria-current` on a link itself. A link with a hash, such as `/#grades`, never gets it: the app sets it.
 * @slot bar - One short thing of the app in the header: words, a link or a button, such as `<span slot="bar">87DDD381</span>`.
 * @slot aside - Things beside the content. They go below the content when there is little room. `class="join-code"` on a paragraph or on a `<code>` makes a large code to join with.
 * @slot footer - The footer. Nothing shows when the slot is empty.
 * @csspart header - The header.
 * @csspart content - The area around the content.
 */
export class UbcApp extends UbcElement {
  static tag = 'ubc-app'
  static observedAttributes = [
    'name',
    'person',
    'sign-in',
    'sign-out',
    'layout',
    'bar-place',
    'bar-look',
    'menu',
    'aside-name',
  ]
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare person: Setting
  declare signIn: Setting
  declare signOut: Setting
  declare layout: 'top' | 'side' | null | undefined
  declare barPlace: 'name' | 'person' | 'end' | null | undefined
  declare barLook: 'plain' | 'filled' | 'block' | null | undefined
  declare menu: 'over' | 'push' | 'full' | null | undefined
  declare asideName: Setting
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
  static styles = `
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
  #name = document.createElement('span')
  #nav = document.createElement('nav')
  #thing = document.createElement('div')
  #inBar = Object.assign(document.createElement('slot'), { name: 'bar' })
  #button = document.createElement('button')
  /** The part that opens. On a phone it holds the full name, the links and the person, in this order. */
  #list = document.createElement('div')
  #links = Object.assign(document.createElement('slot'), { name: 'nav' })
  #full = Object.assign(document.createElement('div'), { className: 'full' })
  /** The menu that fills the screen. It holds `#list` only when menu="full", on a phone. */
  #dialog = document.createElement('dialog')
  /** The first part of the dialog: the name and Close. */
  #top = document.createElement('div')
  #close = Object.assign(document.createElement('button'), { type: 'button', lang: 'en' })
  #count = Object.assign(document.createElement('span'), { className: 'count' })
  #person = document.createElement('span')
  #sign = document.createElement('a')
  #frame = document.createElement('div')
  #header = document.createElement('header')
  #who = document.createElement('div')
  #body = document.createElement('div')
  #content = document.createElement('div')
  #aside = document.createElement('aside')
  #beside = Object.assign(document.createElement('slot'), { name: 'aside' })
  #footer = document.createElement('footer')
  #below = Object.assign(document.createElement('slot'), { name: 'footer' })
  #room = document.createElement('div')
  #states = this.attachInternals().states
  /** It is there while the menu is open. It stops the listeners of the open menu. */
  #open: AbortController | undefined
  /** This element moves the focus now, and not a person. */
  #isMovingFocus = false
  /** The link that this element marked. */
  #marked: HTMLAnchorElement | undefined
  /** The address of the marked link that the column showed last. */
  #shown: string | undefined
  /** The width that a band has now. */
  #bandRoom: number | undefined
  #again = () => {
    this.#fitBands() // now, because a scrollbar that comes or goes changes the room, and the next frame is too late
    this.changed()
  }
  #sizes = new ResizeObserver(this.#again)

  constructor() {
    super()
    const skip = Object.assign(document.createElement('a'), {
      className: 'skip',
      lang: 'en',
      href: '#content',
      textContent: 'Skip to the content',
    })
    skip.addEventListener('click', (event) => {
      event.preventDefault() // an address cannot reach inside an element
      this.#content.focus()
    })
    const slot = document.createElement('slot')
    const lines = () => Object.assign(document.createElement('span'), { className: 'lines', ariaHidden: 'true' })
    const word = document.createElement('span')
    word.append('Menu', this.#count)
    this.#button.type = 'button'
    this.#button.lang = this.#sign.lang = 'en'
    this.#button.ariaExpanded = 'false'
    this.#button.append(lines(), word)
    this.#button.setAttribute('aria-controls', 'links')
    this.#button.addEventListener('click', () => this.#openMenu(!this.#open))
    this.#list.id = this.#list.className = 'links'
    this.#list.append(this.#full, this.#links)
    this.#list.addEventListener(
      'click',
      (event) => {
        if (event.composedPath().some((each) => each instanceof HTMLAnchorElement)) this.#closeAndFocusButton()
      },
      true,
    ) // before the app hears it, so the app can put the focus somewhere else
    this.#close.append(lines(), 'Close')
    this.#close.addEventListener('click', () => this.#closeAndFocusButton())
    this.#dialog.ariaLabel = 'Menu'
    this.#dialog.append(this.#top)
    this.#dialog.addEventListener('cancel', (event) => {
      // the Back button of a phone
      event.preventDefault()
      this.#closeAndFocusButton()
    })
    this.#nav.append(this.#button, this.#list)

    this.#name.className = 'name'
    this.#who.className = 'who'
    this.#person.className = 'person'
    this.#who.append(this.#person, this.#sign)
    this.#header.part.add('header')
    this.#thing.append(this.#inBar)
    this.#thing.addEventListener('click', () => this.#openMenu(false)) // it can be between the button and the list
    this.#header.append(this.#name, this.#thing, this.#nav, this.#who)

    const page = Object.assign(document.createElement('div'), { className: 'page' })
    page.part.add('content')
    this.#content.className = 'content'
    this.#content.tabIndex = -1
    this.#content.append(slot)
    this.#aside.append(this.#beside)
    this.#footer.append(this.#below)
    page.append(this.#content, this.#aside)
    const rest = Object.assign(document.createElement('div'), { className: 'rest' })
    rest.append(page, this.#footer)
    this.#body.className = 'body'
    this.#body.append(rest)

    this.#frame.className = 'frame'
    this.#frame.append(this.#header, this.#body)
    const probe = Object.assign(document.createElement('div'), { className: 'probe' })
    this.#room.className = 'room'
    probe.append(this.#room)
    this.shadowRoot.append(skip, this.#frame, probe)
    for (const each of [this.#links, this.#inBar, slot, this.#beside, this.#below])
      each.addEventListener('slotchange', this.#again)
    new MutationObserver((records) => {
      if (records.some(matters)) this.changed()
    }).observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['aria-current', 'hidden', 'href', 'role', 'data-ubc-band'],
    })
  }

  connectedCallback(): void {
    super.connectedCallback()
    window.navigation?.addEventListener('currententrychange', this.#again)
    addEventListener('popstate', this.#again) // for a browser without the Navigation API
    addEventListener('resize', this.#again) // it comes before the browser draws the new size
    for (const each of [this.#header, this.#room, this.#who]) this.#sizes.observe(each, { box: 'border-box' }) // for every other reason, such as larger text. In a wide window only the padding of the header changes
  }

  disconnectedCallback(): void {
    window.navigation?.removeEventListener('currententrychange', this.#again)
    removeEventListener('popstate', this.#again)
    removeEventListener('resize', this.#again)
    this.#sizes.disconnect()
    this.#openMenu(false)
  }

  protected render(): void {
    const person = this.getAttribute('person')?.trim() ?? ''
    const address = this.getAttribute(person ? 'sign-out' : 'sign-in')
    setText(this.#name, this.getAttribute('name') ?? '')
    setText(this.#person, person)
    setText(this.#sign, person ? 'Sign out' : 'Sign in')

    const inNav = this.#links.assignedElements()
    const linksOf = (each: Element) => (each instanceof HTMLAnchorElement ? [each] : [...each.querySelectorAll('a')])
    const links = inNav.flatMap(linksOf)
    if (inNav.some((each) => linksOf(each).length === 0))
      this.warn('takes links in its nav slot, or groups that hold links: write <a slot="nav" href="…">.')
    const seen = links.filter((link) => link.closest('[hidden], ubc-app') === this)
    const focus = this.#focusInHeader(links) // first, because a part that hides loses it
    this.#person.hidden = !person
    this.#sign.hidden = !address
    this.#sign.href = address ?? ''
    this.#links.hidden = seen.length === 0
    landmark(this.#nav, 'navigation', 'Main', seen.length ? inNav : [])
    this.#mark(links)

    const beside = this.#beside.assignedElements()
    this.#aside.hidden = beside.length === 0
    landmark(this.#aside, 'complementary', this.getAttribute('aside-name')?.trim() || 'Details', beside)
    const below = this.#below.assignedElements()
    this.#footer.hidden = below.length === 0
    landmark(this.#footer, 'contentinfo', null, below)
    mainUnlessThePageHasOne(this.#content)

    this.#thing.hidden = !this.#inBar
      .assignedElements()
      .some((each) => !each.matches('[hidden], :is(b, p, span, strong):empty'))
    const side = this.#choice('layout', 'top', 'side') === 'side'
    const at = this.#choice('bar-place', 'name', 'person', 'end')
    this.#choice('bar-look', 'plain', 'filled', 'block') // theme.css reads it
    const menu = this.#choice('menu', 'over', 'push', 'full')
    // While the element measures, the open menu is out of its place. The page keeps its height, so the browser does not scroll it.
    if (this.#open) {
      const frame = this.#frame.getBoundingClientRect()
      this.#header.style.minBlockSize = `${this.#header.offsetHeight}px` // or Firefox scrolls when "push" is out of its place
      this.#frame.style.minBlockSize = `${Math.max(frame.bottom, this.#list.getBoundingClientRect().bottom) - frame.top}px`
    }
    const scrolled = this.#dialog.scrollTop
    this.#thing.className = `thing at-${at}`
    // The last drawing must not change what this one measures. "full" hides the scrollbar of the page.
    this.#header.className = ''
    this.#states.delete('full')
    const [place, isPhone] = this.#choose(side, seen, Boolean(person), Boolean(address))
    this.#isMovingFocus = true
    this.#put(place, isPhone, at === 'end', seen, menu)
    this.#keepFocus(focus, seen)
    this.#isMovingFocus = false
    this.#dialog.scrollTop = scrolled
    this.#header.style.minBlockSize = ''
    this.#frame.style.minBlockSize = ''
    this.#fitBands()
    this.#showMarkInColumn(links)
  }

  /** Tells theme.css how wide a band can be: a part of the content knows only the width of its column. A page with no band pays
   * nothing. While this measures, bands of the old width cannot make a scrollbar. It clips only the sides, because an open menu can go below the frame. A tall picture in a band can need a scrollbar
   * only at the greater of two widths. Then the smaller one stays, so nothing scrolls sideways. */
  #fitBands(): void {
    const room = () => this.#content.parentElement!.getBoundingClientRect().width
    if (this.querySelector('[data-ubc-band]') && this.#bandRoom !== room()) {
      this.#bandRoom = Infinity
      for (this.#frame.style.overflowX of ['clip', ''])
        this.#content.style.setProperty('--ubc-band-room', `${(this.#bandRoom = Math.min(this.#bandRoom, room()))}px`)
    }
  }

  /** The value of a setting that has a few values. The first one is the default. */
  #choice(name: string, ...values: string[]): string {
    const value = this.getAttribute(name) ?? values[0]!
    if (values.includes(value)) return value
    this.warn(`${name} is ${values.map((each) => `"${each}"`).join(' or ')}.`)
    return values[0]!
  }

  // The three methods below decide by the room and the words only, never by where the parts are now. So the layout cannot
  // alternate, and it is the same for a new page and for a window that changed its size.
  // There is one exception, as in 0.1.0: from 48rem, the scrollbar that a long open menu makes on a short page takes room too.

  /** The place of the links, and whether the header is the phone's bar. The room is in rem, so large text counts: below 30rem
   * it is always the phone's bar, and from 48rem never. Between them it is, when the header needs more than one line. */
  #choose(side: boolean, links: HTMLAnchorElement[], isSignedIn: boolean, hasSign: boolean): [Place, boolean] {
    // A layout can be shorter than another, and then the scrollbar of the page can go and leave more room.
    // So this measures the room as if the page always has a scrollbar.
    const missing =
      innerWidth > document.documentElement.clientWidth ? 0 : this.#room.offsetWidth - this.#room.clientWidth
    const room = this.#header.clientWidth - missing
    const isSmall = room < 48 * rem()
    const hasLinks = links.length > 0
    this.#who.hidden = (isSmall || !this.#thing.hidden) && !isSignedIn && !hasSign
    if (side && hasLinks && room >= this.#room.offsetWidth) return ['column', false]
    if (this.#nav.parentElement !== this.#header) this.#name.after(this.#nav)
    if (!isSmall) {
      this.#putWho(this.#header)
      if (this.#list.parentElement !== this.#nav) this.#nav.append(this.#list)
    }
    if (side && hasLinks) return ['menu', isSmall]
    if (isSmall) {
      this.#frame.style.inlineSize = `${room}px`
      const isPhone = room < 30 * rem() || this.#linesAsBar(links) > 1
      this.#frame.style.inlineSize = ''
      return [isPhone && (hasLinks || isSignedIn) ? 'menu' : 'bar', isPhone]
    }
    // The links fit when they need at most two lines with the name. The line of the person does not count: a menu would keep it.
    return [hasLinks && this.#linesAsBar(links, true) > 2 ? 'menu' : 'bar', false]
  }

  /** Puts everything along the top for a moment, before the browser draws, and counts the lines: of the name and the links, or
   * whether all of it is on one line. The browser shows a scrollbar in that moment too, if the page needs one.
   * It moves no part: a slot that moves asks for a new drawing. So the person can be in the menu still, and counts there. */
  #linesAsBar(links: HTMLAnchorElement[], onlyLinks = false): number {
    this.#show('bar', false)
    this.#full.hidden = true
    this.#list.hidden = !links.length && this.#who.parentElement !== this.#list
    this.#nav.hidden = this.#list.hidden && !this.#nav.contains(this.#thing)
    // An open dialog is never in the line, so the nav has the width of its links.
    const isModal = this.#dialog.open
    this.#nav.style.inlineSize = isModal ? `${this.#list.getBoundingClientRect().width}px` : ''
    if (!onlyLinks) return [this.#thing, isModal ? this.#nav : this.#list, this.#who].some(this.#isBelowName) ? 2 : 1
    const line = Math.min(...links.map((link) => link.getBoundingClientRect().height).filter((height) => height > 0))
    return Math.round(this.#list.getBoundingClientRect().height / line) + Number(this.#isBelowName(this.#list))
  }

  #isBelowName = (part: HTMLElement) => part.offsetTop >= this.#name.offsetTop + this.#name.offsetHeight - 1 // a hidden part is at 0

  #show(place: Place, isPhone: boolean): void {
    for (const each of places) this.#states[each === place ? 'add' : 'delete'](each)
    this.#states[isPhone ? 'add' : 'delete']('phone')
  }

  #putWho(parent: Element): void {
    if (this.#who.parentElement !== parent) parent.append(this.#who)
  }

  /** Whether the focus is on the button, on a link or on Sign out, and whether the page can scroll to show where the focus goes
   * next. It cannot when a person has scrolled away from the focus. In a column the links stay in view while a person reads
   * further down, so there it cannot either. */
  #focusInHeader(links: HTMLAnchorElement[]): Focus | undefined {
    const part =
      [this.#button, this.#close, this.#sign].find((each) => each === this.shadowRoot.activeElement) ??
      links.find((each) => each === document.activeElement)
    if (!part) return undefined
    const { top, bottom } = part.getBoundingClientRect()
    return { part, canScroll: bottom > 0 && top < innerHeight && this.#nav.parentElement === this.#header }
  }

  /** The focus stays on its part. When that part does not show now, the focus goes to the button, or to the first link. */
  #keepFocus(focus: Focus | undefined, links: HTMLAnchorElement[]): void {
    if (!focus) return
    const next = focus.part.checkVisibility()
      ? focus.part
      : this.#dialog.open
        ? this.#close
        : this.#button.hidden
          ? (links[0] ?? this.#sign)
          : this.#button
    if (next === this.shadowRoot.activeElement || next === document.activeElement) return
    next.focus({ preventScroll: !focus.canScroll })
  }

  /** Puts the parts in their place. Their order is the order that a person sees, so the Tab key follows it. */
  #put(place: Place, isPhone: boolean, isAtEnd: boolean, links: HTMLAnchorElement[], menu: string): void {
    const isMenu = place === 'menu'
    if (!isMenu) this.#openMenu(false)
    this.#nav.hidden = false // the thing can be in it still
    this.#button.hidden = !isMenu
    const inPhone = isMenu && isPhone ? menu : '' // which of the phone's menus
    const isFull = inPhone === 'full'
    this.#list.className = `links is-${inPhone}`
    setText(this.#count, inPhone === 'push' && links.length ? ` (${links.length})` : '')
    this.#nav.style.inlineSize = ''
    this.#putWho(inPhone ? this.#list : this.#header)
    if (inPhone)
      arrange(
        this.#list,
        inPhone === 'push'
          ? [this.#full, this.#who, this.#links]
          : isFull
            ? [this.#links, this.#who]
            : [this.#full, this.#links, this.#who],
      )

    let isLast = isAtEnd
    if (isPhone) {
      this.#thing.className = 'thing'
      this.#show('menu', true) // the name is on one line, so it shows how much of it has room
      isLast = !this.#thing.hidden && this.#isNameCut() && this.#name.clientWidth < (isMenu ? 3 : 8) * rem()
      if (isLast) this.#header.className = 'two'
    }
    this.#full.hidden = !(isFull || (inPhone && this.#isNameCut()))
    setText(this.#full, this.#full.hidden ? '' : this.#name.textContent) // else a test of the app finds the name twice
    this.#show(place, isPhone)
    this.#nav.hidden = !isMenu && !links.length

    // The menu opens below the whole bar. So a thing after the button is between the button and the list.
    const [thing, nav, who] = [this.#thing, this.#nav, this.#who]
    const isInNav = isMenu && isLast && !isFull
    const rest = place === 'column' ? [who] : !isMenu ? [nav, who] : isPhone ? [nav] : [who, nav]
    if (!isInNav)
      rest.splice(isLast ? rest.length : thing.classList.contains('at-person') ? rest.indexOf(who) : 0, 0, thing)
    this.#full.ariaHidden = isFull ? null : 'true' // the name in the bar has all its words for a screen reader, but nobody reads the bar behind the dialog
    if (isFull) {
      arrange(this.#top, [this.#full, this.#close])
      arrange(this.#dialog, [this.#top, this.#list])
    }
    arrange(
      nav,
      isFull ? [this.#button, this.#dialog] : isInNav ? [this.#button, thing, this.#list] : [this.#button, this.#list],
    )
    arrange(this.#header, [this.#name, ...rest])
    if (place === 'column') arrange(this.#body, [nav, this.#body.lastElementChild!])
    this.#showList(isMenu)
    if (!isFull) this.#dialog.remove() // a page without it has one button in its header, as a test of the app expects
    if (thing.offsetHeight && this.#isBelowName(thing))
      this.warn(
        'has too little room for the thing in its bar slot, so the bar has a second line. Put something shorter there, or fewer links.',
      )
  }

  /** Shows or hides the list. A dialog that a move took out of the page is not modal any more, so it opens again. */
  #showList(isMenu = true): void {
    this.#list.hidden = isMenu && !this.#open
    const isModal = Boolean(this.#open) && this.#list.parentElement === this.#dialog
    this.#states[isModal ? 'add' : 'delete']('full')
    if (!isModal || !this.#dialog.matches(':modal')) {
      this.#dialog.close()
      if (isModal) this.#dialog.showModal()
    }
    // The browser scrolls a link that gets the focus to above the line of the person, with room for the ring.
    const line = this.#who.offsetHeight
    const isPinned = isModal && line * 4 < innerHeight - this.#top.offsetHeight
    this.#dialog.className = isPinned ? 'pin' : ''
    this.#dialog.style.scrollPaddingBlockEnd = isPinned ? `${line + 8}px` : ''
  }

  #isNameCut(): boolean {
    return this.#name.scrollWidth > this.#name.clientWidth
  }

  /** A tall column scrolls to the link to this page when the mark is new. Only the column scrolls, never the page. */
  #showMarkInColumn(links: HTMLAnchorElement[]): void {
    const link =
      this.#nav.parentElement === this.#body
        ? links.find((each) => each.ariaCurrent && each.ariaCurrent !== 'false')
        : undefined
    if (link?.href === this.#shown) return
    this.#shown = link?.href
    if (!link) return
    const [column, mark] = [this.#list.getBoundingClientRect(), link.getBoundingClientRect()]
    if (mark.top < column.top || mark.bottom > column.bottom)
      this.#list.scrollTop += (mark.top + mark.bottom - column.top - column.bottom) / 2
  }

  #openMenu(open: boolean): void {
    this.#button.ariaExpanded = String(open)
    if (open === Boolean(this.#open)) return
    this.#open?.abort()
    this.#open = open ? new AbortController() : undefined
    this.#showList()
    if (!this.#open) return
    const listening = { signal: this.#open.signal, capture: true }
    // The open menu covers the content, so it closes when the focus goes there. But "push" covers nothing, and the page moves when
    // it closes. So it waits until the press or the key has done its work: else a finger could press what moved under it.
    // A finger that scrolls the page sends no pointerup and no click, so the menu stays open then.
    const closeOutside = (event: Event) => {
      const isTab = (event as KeyboardEvent).key === 'Tab'
      const part = event.composedPath()[0] as Element
      if (event.type === 'keyup' && !isTab) return
      const isLate = isTab || event.type === 'click'
      if (
        !this.#isMovingFocus &&
        !this.#dialog.open &&
        isLate === this.#list.matches('.is-push') &&
        !event.composedPath().includes(this.#nav)
      ) {
        this.#openMenu(false)
        if (isTab) part.scrollIntoView({ block: 'nearest' }) // the page moved up
      }
      // Firefox does not scroll to a link that is only in part under the line of the person. A press must not move what it presses.
      if (event.type === 'focusin' && this.#dialog.open && part.matches(':focus-visible'))
        part.scrollIntoView({ block: 'nearest' })
    }
    for (const name of ['pointerup', 'click', 'keyup']) document.addEventListener(name, closeOutside, listening)
    // A move inside this element shows only at its root.
    for (const each of [document, this.shadowRoot]) each.addEventListener('focusin', closeOutside, listening)
    document.addEventListener(
      'keydown',
      (event) => {
        if (event.key === 'Escape' && !this.#dialog.open) this.#closeAndFocusButton()
      },
      listening,
    ) // the browser tells an open dialog itself, and only the top one
  }

  #closeAndFocusButton(): void {
    if (!this.#open) return
    this.#openMenu(false) // first, because nothing behind an open dialog takes the focus
    this.#button.focus()
  }

  #mark(links: HTMLAnchorElement[]): void {
    const markedByApp = links.some(
      (link) => link.hasAttribute('aria-current') && !(link === this.#marked && link.ariaCurrent === 'page'),
    )
    const here = markedByApp ? undefined : linkToThisPage(links)
    if (here === this.#marked) return
    if (this.#marked?.ariaCurrent === 'page') this.#marked.removeAttribute('aria-current')
    here?.setAttribute('aria-current', 'page')
    this.#marked = here
  }
}
