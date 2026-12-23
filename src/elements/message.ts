import { UbcElement } from '../base.ts'
import { makeVoice, voiceStyles } from '../announce.ts'

/** A shape for each kind, 24 by 24, so that the colour is never the only sign: a tick, an octagon with a mark, and an i. */
const shapes = {
  saved: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM5.9 12.6l1.8-1.8 2.9 2.9 5.7-5.8 1.8 1.8-7.5 7.6z',
  failed: 'M7.4 1h9.2L23 7.4v9.2L16.6 23H7.4L1 16.6V7.4zM10.6 5.5v8h2.8v-8zM10.6 15.7v2.8h2.8v-2.8z',
  info: 'M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22zM10.7 10.2h2.6v8h-2.6zM10.7 5.8h2.6v2.6h-2.6z',
  empty: '',
}
type Kind = keyof typeof shapes

/** What a person can press or type in. An element of another library can hold one inside it, so it counts too. */
const controls = 'a, button, input, select, textarea, summary, iframe, [tabindex], [contenteditable], [controls]'
const hasControl = (element: Element) => [...element.querySelectorAll('*')].some((each) => each.matches(controls) || each.localName.includes('-'))

const time = 6000
const onIt = ':hover, :focus-within'
const svg = <K extends keyof SVGElementTagNameMap>(name: K) => document.createElementNS('http://www.w3.org/2000/svg', name)

/**
 * What the page says to a person: it is saved, it failed, or there is nothing here yet.
 *
 * To say something new, change the words. The same words again count as new: `message.textContent = 'Saved.'`.
 * Or write the words in the page once, with `hidden`, and set `message.hidden = false` each time something is saved.
 * @element ubc-message
 * @attr {"empty"|"saved"|"failed"|"info"} kind - The default is "info".
 *   "saved" goes after 6 s, unless it holds a link, a button or another control. The time stops while the pointer or the focus is on it.
 *   It then sets its own `hidden`. New words, or `hidden = false`, show it again.
 *   "failed" stays until the page changes it, and a screen reader says it at once.
 *   "empty" is for a place with nothing in it. Put a heading first, then one sentence, then the button that starts.
 * @slot - The words. With no words, the message does not show.
 * @csspart box - The box around the words.
 */
export class UbcMessage extends UbcElement {
  static tag = 'ubc-message'
  static observedAttributes = ['kind']
  // The settings, as properties. `define` makes them from the attributes.
  declare kind: Kind | null | undefined
  // The words belong to the page, so theme.css styles them, and gives the space below the message.
  static styles = `
    ${voiceStyles}
    :host { display: block; position: relative }
    :host(:state(gone)) { display: none }
    .box {
      display: flex;
      align-items: flex-start;
      inline-size: fit-content;
      min-inline-size: min(100%, 30rem); /* as wide as a field */
      max-inline-size: 100%;
      gap: 0.75em;
      padding: var(--ubc-message-padding, var(--ubc-space-3));
      border: 2px solid transparent;
      border-radius: var(--ubc-surface-radius, var(--ubc-radius));
      background: var(--ubc-message-background, var(--ubc-color-surface));
      color: var(--ubc-color-text);
    }
    .failed { border-color: var(--ubc-color-bad); background: var(--ubc-color-page) }
    .empty { padding: var(--ubc-space-4) 0; border: 0; background: none; color: var(--ubc-color-muted) }
    .words { flex: 1; min-inline-size: 0; max-inline-size: 68ch; overflow-wrap: anywhere }
    svg { flex: none; inline-size: 1.25em; block-size: 1.25em; margin-block-start: 0.125em; fill: var(--ubc-color-text); fill-rule: evenodd }
    .saved svg { fill: var(--ubc-color-good) }
    .failed svg { fill: var(--ubc-color-bad) }
    .empty svg { display: none }
    @media (forced-colors: active) { svg, .saved svg, .failed svg { fill: CanvasText } }
  `
  #box = document.createElement('div')
  #svg = svg('svg')
  #shape = svg('path')
  #polite = makeVoice('status')
  #urgent = makeVoice('alert')
  #state = this.attachInternals().states
  /** The page changed the words or the kind, or showed the message. So it is a new message. */
  #isNew = true
  #isInOpeningPage = false
  /** The time of a saved message was over, so it set its own `hidden`. The app did not. */
  #hidItself = false
  /** The ms that a saved message still has, and when its clock last started. A message with no clock has undefined. It can be below zero when a timer is late. */
  #left: number | undefined
  #started = 0
  #timer: ReturnType<typeof setTimeout> | undefined
  /** This finds a message that shows or hides with the part of the page around it. */
  #sizes = new ResizeObserver(() => this.changed())
  #changes = new MutationObserver((records) => {
    const isToggled = records.some(({ target, attributeName }) => target === this && attributeName === 'hidden')
    const hasNews = records.some(({ attributeName }) => attributeName !== 'hidden')
    if (isToggled) this.#hidItself = false // the app decides now
    else if (hasNews) this.#comeBack()
    if (hasNews) this.#isNew = true
    if (isToggled) this.#startAgain()
    this.changed()
  })
  #hold = () => this.#runClock()
  #turn = () => {
    this.#runClock()
    this.changed()
  }

  constructor() {
    super()
    const words = document.createElement('div')
    words.className = 'words'
    words.append(document.createElement('slot'))
    this.#box.part.add('box')
    this.#svg.setAttribute('viewBox', '0 0 24 24')
    this.#svg.append(this.#shape)
    this.#box.append(this.#svg, words)
    this.shadowRoot.append(this.#box, this.#polite.region, this.#urgent.region)
    this.#changes.observe(this, { subtree: true, childList: true, characterData: true, attributeFilter: ['kind', 'hidden'] })
    for (const name of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) this.addEventListener(name, this.#hold)
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#isNew = true
    this.#comeBack()
    this.#isInOpeningPage = document.readyState !== 'complete'
    this.#sizes.observe(this)
    document.addEventListener('visibilitychange', this.#turn)
  }

  disconnectedCallback(): void {
    this.#sizes.disconnect()
    document.removeEventListener('visibilitychange', this.#turn)
  }

  /**
   * Whether the message is hidden. A "saved" message sets this when its 6 s are over.
   * Set it to `false` each time something is saved. A message that went shows again, and a screen reader says it.
   * A "saved" message that still shows has all of its 6 s again, and is not said again.
   * Do not set it in a function that draws the page again and again.
   */
  get hidden(): boolean | 'until-found' { return super.hidden }
  set hidden(value: boolean | 'until-found') {
    super.hidden = value
    this.#startAgain() // a message that shows has no attribute to remove, so the observer sees nothing
  }

  /** The app said `hidden = false`. A clock that runs has all of its time again. It is silent, because an app can draw its page each second. */
  #startAgain(): void {
    if (this.hidden || this.#left === undefined) return
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.#left = time
    this.#runClock()
  }

  /** Takes away the `hidden` of this element, and never the one of the app. */
  #comeBack(): void {
    if (this.#hidItself) super.hidden = false
    this.#hidItself = false
  }

  protected render(): void {
    const kind = this.#kind()
    this.#box.className = `box ${kind}`
    this.#shape.setAttribute('d', shapes[kind])
    this.#name(kind === 'failed' ? 'Problem' : '')

    const hasWords = this.textContent!.trim() !== ''
    this.#state[hasWords ? 'delete' : 'add']('gone')
    if (document.hidden && this.#isNew) return // it is news when a person comes back to the tab
    const isInOpeningPage = this.#isInOpeningPage
    this.#isInOpeningPage = false
    if (this.getClientRects().length === 0) {
      // It is hidden now. When it shows again, it is a new message.
      this.#isNew = true
      this.#stop()
      return
    }
    if (!this.#isNew) return
    this.#isNew = false
    this.#stop()
    if (!isInOpeningPage || kind === 'saved' || kind === 'failed') this.#say(kind)
    if (kind === 'saved' && !hasControl(this)) {
      this.#left = time
      this.#runClock()
    }
  }

  #kind(): Kind {
    const kind = this.getAttribute('kind') ?? 'info'
    if (Object.hasOwn(shapes, kind)) return kind as Kind
    this.warn('has a kind that it does not know: kind is "empty", "saved", "failed" or "info".')
    return 'info'
  }

  /** The words of a problem do not always say that it is one, so its shape has a name. The other shapes are only for the eye. */
  #name(name: string): void {
    for (const [attribute, value] of [['role', name && 'img'], ['aria-label', name], ['aria-hidden', name ? '' : 'true']] as const)
      if (value) this.#svg.setAttribute(attribute, value)
      else this.#svg.removeAttribute(attribute)
  }

  #say(kind: Kind): void {
    const words = this.innerText.replace(/\s+/g, ' ').trim()
    if (kind === 'failed') this.#urgent.say(() => `Problem: ${words}`)
    else this.#polite.say(() => words)
  }

  /** Runs the clock of a saved message, or stops it while the pointer or the focus is on the message, or the tab is in the background. */
  #runClock(): void {
    if (this.#left === undefined) return
    if (this.#timer !== undefined) this.#left -= Date.now() - this.#started
    clearTimeout(this.#timer)
    this.#timer = undefined
    if (document.hidden || this.matches(onIt)) return
    this.#started = Date.now()
    this.#timer = setTimeout(() => {
      this.#timer = undefined
      // A message can come to a pointer that does not move, and then there was no event.
      if (this.matches(onIt)) this.#left = time
      else {
        this.#left = undefined
        if (this.hidden) return // the app was first
        super.hidden = true
        this.#hidItself = true
        this.#isNew = true // when it shows again
        this.#changes.takeRecords() // its own change is not news from the app
      }
    }, Math.max(0, this.#left))
  }

  #stop(): void {
    clearTimeout(this.#timer)
    this.#timer = undefined
    this.#left = undefined
    this.#polite.stop()
    this.#urgent.stop()
  }
}
