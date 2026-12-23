import { UbcElement, mainUnlessThePageHasOne, setText } from '../base.ts'

const withoutLastSlash = (path: string) => path.replace(/\/$/, '')

/** The link to the page that the person is on. A link with a query must match the query too. A link with a hash is to a part of a page. */
function linkToThisPage(links: HTMLAnchorElement[]): HTMLAnchorElement | undefined {
  const here = links.filter((link) => link.origin === location.origin && !link.hash && withoutLastSlash(link.pathname) === withoutLastSlash(location.pathname))
  return here.find((link) => link.search === location.search) ?? here.find((link) => !link.search)
}

const isOrHasMain = (node: Node) => node instanceof Element && (node.matches('main, [role="main"]') || node.querySelector('main, [role="main"]') !== null)

/** Whether a change in the page can move the mark or the main landmark. Most changes of the content cannot, so they cost little. */
const matters = ({ type, target, attributeName, addedNodes, removedNodes }: MutationRecord) =>
  type === 'childList' ? [...addedNodes, ...removedNodes].some(isOrHasMain)
  : attributeName === 'role' || (target as Element).slot === 'nav'

/**
 * The frame of an app: a header, a link that skips it, and the content of the page.
 * @element ubc-app
 * @attr {string} name - The name of the app.
 * @attr {string} person - The name of the person who is signed in. Leave it out, or empty, when nobody is.
 * @attr {string} sign-in - The address of the page to sign in. The link shows when there is no `person`.
 * @attr {string} sign-out - The address to sign out. The link shows when there is a `person`.
 * @slot - The content of the page.
 * @slot nav - Links to the main pages: `<a slot="nav" href="…">`. The link to this page gets `aria-current="page"`, unless the app sets `aria-current` on a link itself. A link with a hash, such as `/#grades`, never gets it: the app sets it.
 * @csspart header - The header.
 * @csspart content - The area around the content.
 */
export class UbcApp extends UbcElement {
  static tag = 'ubc-app'
  static observedAttributes = ['name', 'person', 'sign-in', 'sign-out']
  // The links in `nav` belong to the page, so theme.css styles them.
  static styles = `
    :host { display: block }
    header, .content { padding-inline: max(1.25rem, (100% - var(--ubc-page-width, 64rem)) / 2) }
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
    nav, .who { display: flex; flex-wrap: wrap; align-items: center; column-gap: 1.5rem }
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

    .content { padding-block: var(--ubc-space-5) var(--ubc-space-6) }
    .content:focus { outline: none } /* The skip link puts the focus here. It is not a control, so it has no ring. */
  `
  #name = document.createElement('span')
  #nav = document.createElement('nav')
  #links = Object.assign(document.createElement('slot'), { name: 'nav' })
  #person = document.createElement('span')
  #sign = document.createElement('a')
  #content = document.createElement('div')
  /** The link that this element marked. */
  #marked: HTMLAnchorElement | undefined
  #again = () => this.changed()

  constructor() {
    super()
    const skip = Object.assign(document.createElement('a'), { className: 'skip', href: '#content', textContent: 'Skip to the content' })
    skip.addEventListener('click', (event) => {
      event.preventDefault() // an address cannot reach inside an element
      this.#content.focus()
    })
    const header = document.createElement('header')
    const who = document.createElement('div')
    const slot = document.createElement('slot')
    header.part.add('header')
    this.#name.className = 'name'
    this.#nav.ariaLabel = 'Main'
    this.#nav.append(this.#links)
    who.className = 'who'
    this.#person.className = 'person'
    who.append(this.#person, this.#sign)
    header.append(this.#name, this.#nav, who)
    this.#content.className = 'content'
    this.#content.part.add('content')
    this.#content.tabIndex = -1
    this.#content.append(slot)
    this.shadowRoot.append(skip, header, this.#content)
    for (const each of [this.#links, slot]) each.addEventListener('slotchange', this.#again)
    new MutationObserver((records) => { if (records.some(matters)) this.changed() })
      .observe(this, { subtree: true, childList: true, attributeFilter: ['aria-current', 'href', 'role'] })
  }

  connectedCallback(): void {
    super.connectedCallback()
    window.navigation?.addEventListener('currententrychange', this.#again)
    addEventListener('popstate', this.#again) // for a browser without the Navigation API
  }

  disconnectedCallback(): void {
    window.navigation?.removeEventListener('currententrychange', this.#again)
    removeEventListener('popstate', this.#again)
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
    this.#nav.hidden = inNav.length === 0
    const links = inNav.filter((each) => each instanceof HTMLAnchorElement)
    if (links.length < inNav.length) this.warn('takes only links in its nav slot: write <a slot="nav" href="…">.')
    this.#mark(links)
    mainUnlessThePageHasOne(this.#content)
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
