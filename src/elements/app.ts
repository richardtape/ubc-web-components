import { UbcElement, mainUnlessThePageHasOne, setText, type Setting } from '../base.ts'

const withoutLastSlash = (path: string) => path.replace(/\/$/, '')

/** The link to the page that the person is on. A link with a query must match the query too. A link with a hash is to a part of a page. */
function linkToThisPage(links: HTMLAnchorElement[]): HTMLAnchorElement | undefined {
  const here = links.filter((link) => link.origin === location.origin && !link.hash && withoutLastSlash(link.pathname) === withoutLastSlash(location.pathname))
  return here.find((link) => link.search === location.search) ?? here.find((link) => !link.search)
}

/** Whether this is or has a part that changes the frame when it arrives or goes: the main landmark, or a band. A text has no such methods. */
const isOrHasWanted = (node: Node & { matches?: Element['matches']; querySelector?: ParentNode['querySelector'] }) => node.matches?.('main, [role="main"], [data-ubc-band]') || node.querySelector?.('main, [role="main"], [data-ubc-band]')

const isInNav = (node: Node) => (node instanceof Element ? node : node.parentElement)?.closest('[slot="nav"]') != null

/** Whether a change in the page can move the mark, the links, the main landmark or a band. Most changes of the content cannot, so they cost little. */
const matters = ({ target, attributeName, addedNodes, removedNodes }: MutationRecord) =>
  ['role', 'data-ubc-band'].includes(attributeName!) || isInNav(target) || [...addedNodes, ...removedNodes].some(isOrHasWanted)

/** Where the links are: along the top, in a column on the left, or behind the Menu button. */
type Place = 'bar' | 'column' | 'menu'
type Focus = { part: 'button' | 'link'; canScroll: boolean }
const places: Place[] = ['bar', 'column', 'menu']

/** Makes this part a landmark with a name, unless the page put its own landmark of that kind in the slot. */
function landmark(part: Element, kind: string, name: string | null, slotted: Element[]): void {
  const selector = `${part.localName}, [role="${kind}"]`
  const pageHasOne = slotted.some((each) => each.matches(selector) || each.querySelector(selector))
  part.role = pageHasOne ? 'none' : null
  part.ariaLabel = pageHasOne ? null : name // a name would cancel the role "none"
}

/**
 * The frame of an app: a header, a link that skips it, links to the main pages, and the content of the page.
 * When the links do not fit, they go behind a button with the word "Menu".
 * @element ubc-app
 * @attr {string} name - The name of the app.
 * @attr {string} person - The name of the person who is signed in. Leave it out, or empty, when nobody is.
 * @attr {string} sign-in - The address of the page to sign in. The link shows when there is no `person`.
 * @attr {string} sign-out - The address to sign out. The link shows when there is a `person`.
 * @attr {"top" | "side"} layout - Where the links are. "side" puts them in a column on the left. The default is "top".
 * @attr {string} aside-name - The name of the aside, for a person who uses a screen reader. The default is "Details".
 * @slot - The content of the page.
 * @slot nav - Links to the main pages: `<a slot="nav" href="…">`. A group of links is one element that holds a heading and links: `<div slot="nav"><h2>…</h2><ul>…</ul></div>`. The link to this page gets `aria-current="page"`, unless the app sets `aria-current` on a link itself. A link with a hash, such as `/#grades`, never gets it: the app sets it.
 * @slot aside - Things beside the content. They go below the content when there is little room. `class="join-code"` on a paragraph or on a `<code>` makes a large code to join with.
 * @slot footer - The footer. Nothing shows when the slot is empty.
 * @csspart header - The header.
 * @csspart content - The area around the content.
 */
export class UbcApp extends UbcElement {
  static tag = 'ubc-app'
  static observedAttributes = ['name', 'person', 'sign-in', 'sign-out', 'layout', 'aside-name']
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare person: Setting
  declare signIn: Setting
  declare signOut: Setting
  declare layout: 'top' | 'side' | null | undefined
  declare asideName: Setting
  // The links in `nav` belong to the page, so theme.css styles them.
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
      min-block-size: 4rem;
      padding-block: var(--ubc-space-2);
      line-height: 1.25;
    }
    header > *, .person { min-inline-size: 0; max-inline-size: 100%; overflow-wrap: anywhere }
    .name { font-size: 1.25rem; font-weight: var(--ubc-heading-weight, 800); letter-spacing: var(--ubc-subheading-letter-spacing, -0.01em) }
    .links, .who { display: flex; flex-wrap: wrap; align-items: center; column-gap: 1.5rem }
    .who { margin-inline-start: auto }
    @media (width < 30rem) {
      .name { padding-block: 0.375rem }
      .who:has(.person:not([hidden])) { margin-inline-start: 0 } /* it is on a line of its own */
    }
    a { display: inline-flex; align-items: center; min-block-size: 2.75rem; color: inherit; text-underline-offset: 0.3em }
    a:hover { text-decoration-thickness: 2px }
    header :focus-visible, .skip { outline-color: var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text))) }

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
    :host(:state(bar)) .name { order: -2 }
    :host(:state(bar)) nav { order: -1 }
    :host(:state(bar)) button { position: absolute }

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
      max-block-size: calc(100dvh - 4rem); /* 4rem is the header, so a short page does not scroll */
      overflow-y: auto;
      scroll-padding-block: 0.5rem;
      padding: var(--ubc-space-4) 0.75rem;
    }
    :host(:state(column)) .page { justify-content: start; padding-inline: clamp(1.25rem, 4%, 3rem) }
    :host(:state(column)) .content { max-inline-size: var(--ubc-page-width, 64rem) }
    :host(:state(column)) footer { padding-inline: clamp(1.25rem, 4%, 3rem) }

    /* Behind the button. The links open over the page, so the page does not move. They have no scrollbar of their own:
       in a window of 320 px with large text, that would leave two links in view. The page scrolls to the last one. */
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
    .lines { position: relative; inline-size: 1.25rem; block-size: 0.875rem }
    .lines::before, .lines::after { content: ""; position: absolute; inset-inline: 0; border-block-start: 2px solid }
    .lines::before { inset-block: 0; border-block-end: 2px solid }
    .lines::after { inset-block-start: calc(50% - 1px) }
    [aria-expanded="true"] .lines::before { inset-block: calc(50% - 1px) auto; border-block-end: 0; rotate: 45deg }
    [aria-expanded="true"] .lines::after { rotate: -45deg }
    @media (width < 30rem) {
      :host(:state(menu)) .links { inline-size: 100%; border-inline-width: 0 }
      :host(:state(menu)) header:has(.who > :not([hidden])) .name { flex-basis: 100% } /* so the button is not alone on its line */
      :host(:state(menu)) .who { margin-inline-end: auto }
    }

    /* Paper leaves out the background, and light words would be a pale grey. */
    @media print { header { border-block-end: 1px solid var(--ubc-color-line); background: none; color: var(--ubc-color-text) } }

    /* Its width is the least room for a column and its content. Its scrollbar shows how much room a scrollbar takes. */
    .probe { position: absolute; inline-size: 0; block-size: 0; overflow: clip; visibility: hidden }
    .room { inline-size: calc(var(--ubc-side-width, 16rem) + 40rem); block-size: 0; overflow-y: scroll }
  `
  #name = document.createElement('span')
  #nav = document.createElement('nav')
  #button = document.createElement('button')
  /** The part that opens. */
  #list = document.createElement('div')
  #links = Object.assign(document.createElement('slot'), { name: 'nav' })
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
    const skip = Object.assign(document.createElement('a'), { className: 'skip', lang: 'en', href: '#content', textContent: 'Skip to the content' })
    skip.addEventListener('click', (event) => {
      event.preventDefault() // an address cannot reach inside an element
      this.#content.focus()
    })
    const slot = document.createElement('slot')
    const lines = Object.assign(document.createElement('span'), { className: 'lines', ariaHidden: 'true' })
    this.#button.type = 'button'
    this.#button.lang = this.#sign.lang = 'en'
    this.#button.ariaExpanded = 'false'
    this.#button.append(lines, 'Menu')
    this.#button.setAttribute('aria-controls', 'links')
    this.#button.addEventListener('click', () => this.#openMenu(!this.#open))
    this.#list.id = this.#list.className = 'links'
    this.#list.append(this.#links)
    this.#list.addEventListener('click', (event) => {
      if (event.composedPath().some((each) => each instanceof HTMLAnchorElement)) this.#closeAndFocusButton()
    })
    this.#nav.append(this.#button, this.#list)

    this.#name.className = 'name'
    this.#who.className = 'who'
    this.#person.className = 'person'
    this.#who.append(this.#person, this.#sign)
    this.#header.part.add('header')
    this.#header.append(this.#name, this.#nav, this.#who)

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
    for (const each of [this.#links, slot, this.#beside, this.#below]) each.addEventListener('slotchange', this.#again)
    new MutationObserver((records) => { if (records.some(matters)) this.changed() })
      .observe(this, { subtree: true, childList: true, characterData: true, attributeFilter: ['aria-current', 'hidden', 'href', 'role', 'data-ubc-band'] })
  }

  connectedCallback(): void {
    super.connectedCallback()
    window.navigation?.addEventListener('currententrychange', this.#again)
    addEventListener('popstate', this.#again) // for a browser without the Navigation API
    addEventListener('resize', this.#again) // it comes before the browser draws the new size
    for (const each of [this.#header, this.#room]) this.#sizes.observe(each, { box: 'border-box' }) // for every other reason, such as larger text. In a wide window only the padding of the header changes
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
    this.#person.hidden = !person
    this.#sign.hidden = !address
    this.#sign.href = address ?? ''

    const inNav = this.#links.assignedElements()
    const linksOf = (each: Element) => (each instanceof HTMLAnchorElement ? [each] : [...each.querySelectorAll('a')])
    const links = inNav.flatMap(linksOf)
    if (inNav.some((each) => linksOf(each).length === 0)) this.warn('takes links in its nav slot, or groups that hold links: write <a slot="nav" href="…">.')
    const seen = links.filter((link) => link.closest('[hidden], ubc-app') === this)
    this.#nav.hidden = seen.length === 0
    landmark(this.#nav, 'navigation', 'Main', inNav)
    this.#mark(links)

    const beside = this.#beside.assignedElements()
    this.#aside.hidden = beside.length === 0
    landmark(this.#aside, 'complementary', this.getAttribute('aside-name')?.trim() || 'Details', beside)
    const below = this.#below.assignedElements()
    this.#footer.hidden = below.length === 0
    landmark(this.#footer, 'contentinfo', null, below)
    mainUnlessThePageHasOne(this.#content)

    const layout = this.getAttribute('layout') ?? 'top'
    if (layout !== 'top' && layout !== 'side') this.warn('layout is "top" or "side".')
    const focus = this.#focusInLinks(links)
    // While the element measures, the open menu is out of its place. The page keeps its height, so the browser does not scroll it.
    if (this.#open) {
      const frame = this.#frame.getBoundingClientRect()
      this.#frame.style.minBlockSize = `${Math.max(frame.bottom, this.#list.getBoundingClientRect().bottom) - frame.top}px`
    }
    this.#put(seen.length === 0 ? 'bar' : layout === 'side' ? this.#sideOrMenu() : this.#barOrMenu(seen), seen, focus)
    this.#frame.style.minBlockSize = ''
    this.#fitBands()
    this.#showMarkInColumn(links)
  }

  /** Tells theme.css how wide a band can be: a part of the content knows only the width of its column. A page with no band pays
   * nothing. While this measures, bands of the old width cannot make a scrollbar. A tall picture in a band can need a scrollbar
   * only at the greater of two widths. Then the smaller one stays, so nothing scrolls sideways. */
  #fitBands(): void {
    const room = () => this.#content.parentElement!.getBoundingClientRect().width
    if (this.querySelector('[data-ubc-band]') && this.#bandRoom !== room()) {
      this.#bandRoom = Infinity
      for (this.#frame.style.overflow of ['hidden', '']) this.#content.style.setProperty('--ubc-band-room', `${this.#bandRoom = Math.min(this.#bandRoom, room())}px`)
    }
  }

  // The two methods below decide by the room and the words only, never by where the links are now. So the layout cannot
  // alternate, and it is the same for a new page and for a window that changed its size.

  /** The content is shorter without a column beside it, and then the scrollbar of the page can go and leave more room.
   * So this measures the room as if the page always has a scrollbar. */
  #sideOrMenu(): Place {
    const missing = innerWidth > document.documentElement.clientWidth ? 0 : this.#room.offsetWidth - this.#room.clientWidth
    return this.#header.clientWidth - missing >= this.#room.offsetWidth ? 'column' : 'menu'
  }

  /** Puts the links along the top for a moment, before the browser draws, and looks. The browser shows a scrollbar in that
   * moment too, if the page needs one. The links fit when they need at most two lines with the name. The line of the person
   * does not count: a menu would keep it. */
  #barOrMenu(links: HTMLAnchorElement[]): Place {
    if (this.#nav.parentElement !== this.#header) this.#name.after(this.#nav)
    const wasHidden = this.#list.hidden
    this.#show('bar')
    this.#list.hidden = false
    const nav = this.#list.getBoundingClientRect()
    const line = Math.min(...links.map((link) => link.getBoundingClientRect().height).filter((height) => height > 0))
    const isBelowName = nav.top >= this.#name.getBoundingClientRect().bottom - 1
    this.#list.hidden = wasHidden
    return Math.round(nav.height / line) + Number(isBelowName) > 2 ? 'menu' : 'bar'
  }

  #show(place: Place): void {
    for (const each of places) this.#states[each === place ? 'add' : 'delete'](each)
  }

  /** Whether the focus is on the button or on a link, and whether the page can scroll to show where the focus goes next.
   * It cannot when a person has scrolled away from the focus. In a column the links stay in view while a person reads
   * further down, so there it cannot either. */
  #focusInLinks(links: HTMLAnchorElement[]): Focus | undefined {
    const link = links.find((each) => each === document.activeElement)
    const part = this.shadowRoot.activeElement === this.#button ? this.#button : link
    if (!part) return undefined
    const { top, bottom } = part.getBoundingClientRect()
    return { part: link ? 'link' : 'button', canScroll: bottom > 0 && top < innerHeight && this.#nav.parentElement === this.#header }
  }

  /** Puts the links in their place. The order of the parts is the order that a person sees, so the Tab key follows it. */
  #put(place: Place, links: HTMLAnchorElement[], focus: Focus | undefined): void {
    if (place === 'bar' && this.#name.nextSibling !== this.#nav) this.#name.after(this.#nav)
    if (place === 'menu' && this.#header.lastChild !== this.#nav) this.#header.append(this.#nav)
    if (place === 'column' && this.#body.firstChild !== this.#nav) this.#body.prepend(this.#nav)
    this.#show(place)
    if (place !== 'menu') this.#openMenu(false)
    this.#button.hidden = place !== 'menu'
    this.#list.hidden = place === 'menu' && !this.#open
    // The focus never stays on a part that does not show now.
    const how = { preventScroll: !focus?.canScroll }
    if (focus?.part === 'button' && place !== 'menu') links[0]?.focus(how)
    if (focus?.part === 'link' && this.#list.hidden) this.#button.focus(how)
  }

  /** A tall column scrolls to the link to this page when the mark is new. Only the column scrolls, never the page. */
  #showMarkInColumn(links: HTMLAnchorElement[]): void {
    const link = this.#nav.parentElement === this.#body ? links.find((each) => each.ariaCurrent && each.ariaCurrent !== 'false') : undefined
    if (link?.href === this.#shown) return
    this.#shown = link?.href
    if (!link) return
    const [column, mark] = [this.#list.getBoundingClientRect(), link.getBoundingClientRect()]
    if (mark.top < column.top || mark.bottom > column.bottom) this.#list.scrollTop += (mark.top + mark.bottom - column.top - column.bottom) / 2
  }

  #openMenu(open: boolean): void {
    this.#button.ariaExpanded = String(open)
    if (open === Boolean(this.#open)) return
    this.#list.hidden = !open
    this.#open?.abort()
    this.#open = open ? new AbortController() : undefined
    if (!this.#open) return
    const listening = { signal: this.#open.signal, capture: true }
    const closeOutside = (event: Event) => { if (!event.composedPath().includes(this.#nav)) this.#openMenu(false) }
    // A finger that scrolls the page sends no pointerup, so the menu stays open then.
    document.addEventListener('pointerup', closeOutside, listening)
    // The open menu covers the content, so it closes when the focus goes there. A move inside this element shows only at its root.
    for (const each of [document, this.shadowRoot]) each.addEventListener('focusin', closeOutside, listening)
    document.addEventListener('keydown', (event) => { if (event.key === 'Escape') this.#closeAndFocusButton() }, listening)
  }

  #closeAndFocusButton(): void {
    if (!this.#open) return
    this.#button.focus() // first, so the focus is never on a hidden link
    this.#openMenu(false)
  }

  #mark(links: HTMLAnchorElement[]): void {
    const markedByApp = links.some((link) => link.hasAttribute('aria-current') && !(link === this.#marked && link.ariaCurrent === 'page'))
    const here = markedByApp ? undefined : linkToThisPage(links)
    if (here === this.#marked) return
    if (this.#marked?.ariaCurrent === 'page') this.#marked.removeAttribute('aria-current')
    here?.setAttribute('aria-current', 'page')
    this.#marked = here
  }
}
