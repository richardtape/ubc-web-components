import { UbcElement, type Setting } from '../base.ts'
import { makeBar } from '../chat/bar.ts'
import type { Desk, Host, View } from '../chat/desk.ts'
import { makeDrawing } from '../chat/draw.ts'
import { makeList } from '../chat/list.ts'
import { chatStyles } from '../chat/looks.ts'
import { makeScroll } from '../chat/scroll.ts'
import { makeTalks } from '../chat/talks.ts'
import { makeVoices } from '../chat/voice.ts'
import type { Turn } from '../turns.ts'
import { countWords, headingOf, placeTurn } from './turn.ts'

/** What `ubc-send` gives to the app. */
export type Send = {
  text: string
  again: boolean
  request: RequestInit
  answer: (response: Response | Promise<Response>) => Promise<void>
}

const layouts = ['transcript', 'study', 'round', 'facing'] as const

/** The thing that has the focus, also inside our elements. */
function focused(): Element | null {
  let found = document.activeElement
  while (found?.shadowRoot?.activeElement) found = found.shadowRoot.activeElement
  return found
}

/**
 * A conversation: with an AI, between people, or both. The messages, the box to write in, and the reply that arrives.
 *
 * The page works before the script. Your server writes the messages with `turnsToHtml`, and the forms post. With the script, a press on Send
 * gives your app the event `ubc-send`. Call `detail.answer(fetch('/chat', detail.request))` in its listener at once. When nobody
 * calls `answer`, the form posts as usual. The box must have the name `message`.
 *
 * **The layouts.** The HTML is the same in each one, so you can change the layout at any time.
 *
 * | `layout` | What it looks like | Use it for |
 * |---|---|---|
 * | `transcript` | A number, a name in the margin, the words | Most conversations, and a talk that the class discusses later |
 * | `study` | The question is a large heading, and the sources stand beside the answer | A tutor with long answers |
 * | `round` | Each person has a soft shape, and the AI has a sheet across the page | A seminar with many people |
 * | `facing` | One exchange at a time, in large words | A role-play, and a projector |
 *
 * **What stays in its place.** After Send, the message goes to the top of the window and the reply grows below it. Then nothing moves by
 * itself. When something above the reader changes its height, the words that the reader looks at stay where they are.
 *
 * **What a screen reader hears.** The reply is in no live region. A person hears that the message is sent, that the reply is still coming, and
 * how it ended. A reply of 40 words or fewer is read out. For a longer one, the person hears its length.
 *
 * @element ubc-chat
 * @attr {string} name - What the conversation is about. A screen reader says it.
 * @attr {"transcript" | "study" | "round" | "facing"} layout - How it looks. The default is "transcript".
 * @attr {string} by - The name of the AI that answers. The default is "Assistant".
 * @attr {string} links - The addresses that a link in a reply can start with, as in `ubc-prose`. The default is none.
 * @attr {number} heading - The level of the heading of each message, from 1 to 5. The default is 2.
 * @attr {"send" | "line"} enter - What Enter does in the box. With "send", Shift and Enter makes a new line. On a phone, Enter always makes a new line. The default is "send".
 * @attr {"open" | "folded"} sources - Whether the sources of a reply show. A folded line says how many are not checked. The default is "open" in the layout "study", and "folded" in the others.
 * @attr {"all" | "last"} history - With "last", only the last exchange shows, and one button shows the others. The default is "last" in the layout "facing", and "all" in the others.
 * @attr {number} start - The number of the first message, when a link leads to older ones. The default is 1.
 * @fires {CustomEvent<Send>} ubc-send - A person sends a message. `text` is the message. `again` is true after “Try again”. Give `request` to `fetch`, and give the result to `answer`.
 * @fires {CustomEvent<{ id: string, text: string }>} ubc-stop - A person stopped a reply. `text` has the words that came.
 * @slot - The messages, each a `ubc-turn` with an `id`.
 * @slot top - The heading of the page and a sentence, in line with the messages.
 * @slot earlier - A link to older messages.
 * @slot starters - A form with first questions, each a button with the name `message`. It goes when there is a message.
 * @slot box - The form to write in. Without it, the conversation is only for reading.
 * @slot note - Your words below the box, such as who can read the conversation. They replace “AI can be wrong. Check what matters.”
 * @csspart bar - The part at the bottom of the window, with the box.
 * @csspart note - The line below the box.
 * @csspart stop - The button “Stop”.
 * @csspart latest - The button that goes to the newest message.
 * @csspart history - The button that shows or hides the earlier messages.
 */
export class UbcChat extends UbcElement {
  static tag = 'ubc-chat'
  static observedAttributes = ['name', 'layout', 'by', 'links', 'heading', 'enter', 'sources', 'history', 'start']
  static styles = chatStyles

  declare name: Setting
  declare layout: 'transcript' | 'study' | 'round' | 'facing' | null | undefined
  declare by: Setting
  declare links: Setting
  declare heading: Setting<number>
  declare enter: 'send' | 'line' | null | undefined
  declare sources: 'open' | 'folded' | null | undefined
  declare history: 'all' | 'last' | null | undefined
  declare start: Setting<number>

  /** The parts. src/chat/desk.ts says what each one owns. */
  #desk = this.#makeDesk()
  #life: AbortController | undefined

  constructor() {
    super()
    const { talks, voice, bar, draw, scroll } = this.#desk
    bar.part.prepend(scroll.latest)
    draw.part.append(bar.part)
    this.shadowRoot.append(draw.part, voice.region)
    for (const name of ['box', 'starters', 'note'])
      this.shadowRoot.querySelector(`slot[name="${name}"]`)!.addEventListener('slotchange', () => this.changed())
    this.addEventListener('submit', (event) => bar.onSubmit(event))
    this.addEventListener('keydown', (event) => bar.onKey(event))
    this.addEventListener('ubc-again', (event) => talks.sendAgain((event as CustomEvent<{ id: string }>).detail.id))
    scroll.watch([], [bar.part])
  }

  override connectedCallback(): void {
    super.connectedCallback()
    const { scroll } = this.#desk
    this.#life = new AbortController()
    const { signal } = this.#life
    addEventListener('scroll', () => scroll.onScroll(), { signal, passive: true })
    addEventListener('resize', () => scroll.onResize(), { signal })
    // A move of the focus inside one of our elements sends no event to the page. So the key tells it too.
    for (const name of ['focusin', 'keydown'])
      this.addEventListener(
        name,
        (event) => {
          if (name === 'focusin' || (event as KeyboardEvent).key === 'Tab')
            requestAnimationFrame(() => scroll.uncover())
        },
        { signal },
      )
  }

  disconnectedCallback(): void {
    this.#life?.abort()
    this.#desk.voice.stop()
    // A page can move the element. Then it is in the page again before this runs.
    queueMicrotask(() => {
      if (!this.isConnected) this.stop()
    })
  }

  /**
   * All messages, in order. Set the whole list again when something changes, such as after a live update. Only what is new is drawn, and
   * the reader keeps the place. A message that is not in the list goes. A message on its way, and a reply that arrives, stay.
   */
  get turns(): Turn[] {
    return this.#desk.list.read()
  }
  set turns(value: Turn[]) {
    this.#desk.list.set(value)
  }

  /** Stops the reply that arrives, or the message that is on its way. The words that came stay. */
  stop(): void {
    this.#desk.talks.stop()
  }

  protected render(): void {
    const { list, talks, draw, scroll } = this.#desk
    const isFirst = !list.hasPage
    if (isFirst) draw.takePage()
    else scroll.hold()
    const view = this.#readView()
    const wasFirst = draw.turns[0]
    const wasAtEnd = !talks.now && scroll.isEndSeen()
    draw.draw(list.all(), view)
    scroll.settle({ isFirst, wasFirst, wasAtEnd, isLastOnly: view.isLastOnly })
  }

  /** The settings of the look, with their defaults. */
  #readView(): View {
    const layout = this.#oneOf('layout', layouts) ?? 'transcript'
    const sources = this.#oneOf('sources', ['open', 'folded']) ?? (layout === 'study' ? 'open' : 'folded')
    const history = this.#oneOf('history', ['all', 'last']) ?? (layout === 'facing' ? 'last' : 'all')
    if (!this.getAttribute('name')?.trim())
      this.warn('needs a name. A screen reader says it: name="Questions about climate".')
    return { layout, isOpen: sources === 'open', isLastOnly: history === 'last' }
  }

  #oneOf<T extends string>(name: string, values: readonly T[]): T | undefined {
    const value = this.getAttribute(name)
    if (value === null || value === '') return undefined
    if (values.includes(value as T)) return value as T
    this.warn(`has ${name}="${value}". It can be ${values.map((each) => `"${each}"`).join(' or ')}.`)
    return undefined
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost() } as Desk
    desk.list = makeList(desk)
    desk.talks = makeTalks(desk)
    desk.voice = makeVoices(this, desk)
    desk.bar = makeBar(this, desk)
    desk.draw = makeDrawing(this, desk)
    desk.scroll = makeScroll(this, desk)
    return desk
  }

  /** What the parts need of the element. Both events of the element go from here. */
  #makeHost(): Host {
    return {
      setting: (name) => this.getAttribute(name),
      oneOf: (name, values) => this.#oneOf(name, values),
      warn: (text) => this.warn(text),
      changed: () => this.changed(),
      tellSend: (detail) => this.send<Send>('ubc-send', detail),
      tellStop: (detail) => void this.send<{ id: string; text: string }>('ubc-stop', detail),
      focused,
      placeTurn: (turn, look) => placeTurn(turn, look),
      headingOf: (turn) => headingOf(turn),
      countWords,
    }
  }
}
