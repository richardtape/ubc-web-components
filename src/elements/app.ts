import { UbcElement, mainUnlessThePageHasOne, setText, type Setting } from '../base.ts'
import type { Desk, Host, Wanted } from '../app/desk.ts'
import { makeBands } from '../app/bands.ts'
import { makeChoose } from '../app/choose.ts'
import { makeFocus } from '../app/focus.ts'
import { appStyles } from '../app/looks.ts'
import { makeMark } from '../app/mark.ts'
import { makeMenu } from '../app/menu.ts'
import { makeParts } from '../app/parts.ts'
import { makePlace } from '../app/place.ts'
import { landmark, linksOf, matters } from '../app/slots.ts'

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
  static styles = appStyles

  #states = this.attachInternals().states
  /** The parts. src/app/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  #again = () => {
    this.#desk.bands.fit() // now, because a scrollbar that comes or goes changes the room, and the next frame is too late
    this.changed()
  }
  #sizes = new ResizeObserver(this.#again)

  constructor() {
    super()
    const { parts, menu } = this.#desk
    menu.listen()
    this.shadowRoot.append(parts.skip, parts.frame, parts.probe)
    for (const each of [parts.links, parts.inBar, parts.main, parts.beside, parts.below])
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
    const { header, room, who } = this.#desk.parts
    for (const each of [header, room, who]) this.#sizes.observe(each, { box: 'border-box' }) // for every other reason, such as larger text. In a wide window only the padding of the header changes
  }

  disconnectedCallback(): void {
    window.navigation?.removeEventListener('currententrychange', this.#again)
    removeEventListener('popstate', this.#again)
    removeEventListener('resize', this.#again)
    this.#sizes.disconnect()
    this.#desk.menu.set(false)
  }

  protected render(): void {
    const { parts, choose, place, menu, focus, mark, bands } = this.#desk
    const person = this.getAttribute('person')?.trim() ?? ''
    const address = this.getAttribute(person ? 'sign-out' : 'sign-in')
    setText(parts.name, this.getAttribute('name') ?? '')
    setText(parts.person, person)
    setText(parts.sign, person ? 'Sign out' : 'Sign in')

    const inNav = parts.links.assignedElements()
    const links = inNav.flatMap(linksOf)
    if (inNav.some((each) => linksOf(each).length === 0))
      this.warn('takes links in its nav slot, or groups that hold links: write <a slot="nav" href="…">.')
    const seen = links.filter((link) => link.closest('[hidden], ubc-app') === this)
    const focused = focus.read(links) // first, because a part that hides loses it
    parts.person.hidden = !person
    parts.sign.hidden = !address
    parts.sign.href = address ?? ''
    parts.links.hidden = seen.length === 0
    landmark(parts.nav, 'navigation', 'Main', seen.length ? inNav : [])
    mark.put(links)
    this.#drawAround()

    const wanted: Wanted = {
      ...this.#readSettings(),
      links: seen,
      isSignedIn: Boolean(person),
      hasSign: Boolean(address),
    }
    const release = menu.hold()
    place.clear(wanted.at)
    const layout = choose.choose(wanted)
    focus.whileMoving(() => {
      place.put(layout, wanted)
      focus.keep(focused, seen)
    })
    release()
    bands.fit()
    mark.showInColumn(links)
  }

  /** The aside, the footer, the main landmark and the app's thing: which of them there are, and their names. */
  #drawAround(): void {
    const { aside, beside, footer, below, content, thing, inBar } = this.#desk.parts
    const inAside = beside.assignedElements()
    aside.hidden = inAside.length === 0
    landmark(aside, 'complementary', this.getAttribute('aside-name')?.trim() || 'Details', inAside)
    const inFooter = below.assignedElements()
    footer.hidden = inFooter.length === 0
    landmark(footer, 'contentinfo', null, inFooter)
    mainUnlessThePageHasOne(content)

    thing.hidden = !inBar.assignedElements().some((each) => !each.matches('[hidden], :is(b, p, span, strong):empty'))
  }

  #readSettings(): Pick<Wanted, 'isSide' | 'at' | 'menu'> {
    const isSide = this.#choice('layout', 'top', 'side') === 'side'
    const at = this.#choice('bar-place', 'name', 'person', 'end')
    this.#choice('bar-look', 'plain', 'filled', 'block') // theme.css reads it
    const menu = this.#choice('menu', 'over', 'push', 'full')
    return { isSide, at, menu }
  }

  /** The value of a setting that has a few values. The first one is the default. */
  #choice(name: string, ...values: string[]): string {
    const value = this.getAttribute(name) ?? values[0]!
    if (values.includes(value)) return value
    this.warn(`${name} is ${values.map((each) => `"${each}"`).join(' or ')}.`)
    return values[0]!
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then. Only `host` and `parts` must be there when the others are made.
    const desk = { host: this.#makeHost(), parts: makeParts() } as Desk
    desk.choose = makeChoose(desk)
    desk.place = makePlace(desk)
    desk.menu = makeMenu(desk)
    desk.focus = makeFocus(desk)
    desk.mark = makeMark(desk)
    desk.bands = makeBands(desk)
    return desk
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    return {
      root: this.shadowRoot,
      states: this.#states,
      warn: (text) => this.warn(text),
      hasBand: () => this.querySelector('[data-ubc-band]') !== null,
    }
  }
}
