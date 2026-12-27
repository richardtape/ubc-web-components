import { makeVoice } from '../announce.ts'
import { describe, makeNote } from '../answer.ts'
import { UbcElement, adopt, arrange, childrenFor, setText, type Setting } from '../base.ts'
import { languageOf, setWords, type Words } from '../language.ts'
import { quietButton } from '../quiet.ts'
import { endings, readReply } from '../read-reply.ts'
import type { Source } from '../source.ts'
import type { Turn } from '../turns.ts'
import { countWords, headingOf, placeTurn, type Look, type UbcTurn } from './turn.ts'

/** What `ubc-send` gives to the app. */
export type Send = {
  text: string
  again: boolean
  request: RequestInit
  answer: (response: Response | Promise<Response>) => Promise<void>
}

/** A message of this person that is on its way or that has an answer which the list of the app does not have yet. */
type Talk = {
  sent: Turn
  reply?: Turn
  /** The id of the reply that this one replaces. */
  old?: string
  stop: AbortController
  /** The server has the message. */
  isTaken: boolean
  /** The server gave ids, so its list can have these messages. */
  hasIds: boolean
  /** The server had the message before this try. So it must not save a second one. */
  isKnown: boolean
  /** Without ids: the list of the app has the message now. */
  isListed?: boolean
  /** What to call when the server has the words, so that the browser forgets them. */
  forget?: (() => void) | undefined
  isOver: boolean
  /** It is on its way for more than a second. */
  isSending?: boolean
  say?: string
  /** The person pressed Stop. */
  isStopped?: boolean
}

const layouts = ['transcript', 'study', 'round', 'facing'] as const
const states = ['done', 'writing', 'stopped', 'cut', 'failed'] as const
/** A reply with at most this many words is read out. */
const few = 40
/** The space above a message that goes to the top of the window, in px. */
const air = 16

const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  properties = {},
): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className }, properties)

/** The words of a text without the numbers of its sources. Two blocks have a space between them. */
const wordsOf = (node: Node): string =>
  node.nodeType === 3
    ? node.textContent!
    : node.nodeName === 'UBC-CITE'
      ? ''
      : [...node.childNodes].map(wordsOf).join('') +
        (/^(P|LI|H\d|T[DHR]|PRE|BR|BLOCKQUOTE)$/.test(node.nodeName) ? ' ' : '')
/** Only letters and digits, to compare Markdown with what it became. */
const bare = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '')
const inOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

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
  // The look of the forms and of the heading is in theme.css, because they belong to the page.
  static styles = `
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

  declare name: Setting
  declare layout: 'transcript' | 'study' | 'round' | 'facing' | null | undefined
  declare by: Setting
  declare links: Setting
  declare heading: Setting<number>
  declare enter: 'send' | 'line' | null | undefined
  declare sources: 'open' | 'folded' | null | undefined
  declare history: 'all' | 'last' | null | undefined
  declare start: Setting<number>

  /** What the app says, or what the server wrote in the page. */
  #list: Turn[] = []
  #talks: Talk[] = []
  /** The talk that waits for its answer. */
  #now: Talk | undefined
  /** The key of the element of a message, when the id changed since. */
  #keys = new Map<string, string>()
  /** The app knows these ids: they were in its list, or it read them from us. So when its next list has not, they go. */
  #known = new Set<string>()
  /** What each element shows. For one that the server wrote, only its state is known. */
  #shown = new WeakMap<UbcTurn, { text?: string; state: string; sources?: string; page?: string; isPage?: boolean }>()
  #turns: UbcTurn[] = []
  #count = 0
  #hasPage = false

  #all = make('div', 'chat', { role: 'region' })
  #box = make('div', 'turns')
  #starters = make('div', 'starters')
  #history = make('button', 'link history', { type: 'button', part: 'history', lang: 'en' })
  #bar = make('div', 'bar', { part: 'bar' })
  #latest = make('button', 'link latest', { type: 'button', part: 'latest', lang: 'en' })
  #stop = make('button', 'stop', { type: 'button', part: 'stop', lang: 'en', textContent: 'Stop' })
  #wait = make('p', 'wait', { lang: 'en', hidden: true })
  #note = make('p', 'note', { part: 'note' })
  #ourNote = make('span', '', { lang: 'en', textContent: 'AI can be wrong. Check what matters.' })
  #hint = make('span', 'hint', { lang: 'en', textContent: ' Enter sends. Shift and Enter makes a new line.' })
  /** The same hint in the page, because a box there cannot point into our shadow root. */
  #hintNote = makeNote('span')
  #slots = new Map(
    ['earlier', 'starters', 'box', 'note', 'top', ''].map((name) => [name, make('slot', '', name && { name })]),
  )
  #voice = makeVoice('status', 1000)

  /** The person asked for the earlier messages. */
  #isUnfolded = false
  /** New messages of others that the person did not see. */
  #fresh: string[] = []
  /** This message goes to the top of the window after the next drawing. */
  #goTo: Turn | undefined
  /** A part near the top of the window, and its place in the page. */
  #anchor: { part: Element; top: number; scrolled: number; height: number } | undefined
  #sizes = new ResizeObserver(() => {
    this.#hold()
    // The bar can change its size here, and it is measured itself. So that comes in the next frame.
    requestAnimationFrame(() => {
      this.#fitBar()
      this.#showLatest()
    })
  })
  #life: AbortController | undefined

  constructor() {
    super()
    const slot = (name: string) => this.#slots.get(name)!
    this.#history.append(make('span'))
    this.#box.append(slot(''))
    this.#starters.append(slot('starters'))
    slot('note').append(this.#ourNote)
    this.#note.append(slot('note'), this.#hint)
    const row = make('div', 'row')
    row.append(slot('box'), this.#stop)
    this.#bar.append(this.#latest, row, this.#wait, this.#note)
    this.#all.append(slot('top'), slot('earlier'), this.#history, this.#box, this.#starters, this.#bar)
    this.shadowRoot.append(this.#all, this.#voice.region)
    this.#latest.hidden = this.#stop.hidden = this.#hintNote.hidden = true
    this.#hintNote.lang = 'en'
    this.#hintNote.textContent = 'Enter sends. Shift and Enter makes a new line.'

    for (const name of ['box', 'starters', 'note']) slot(name).addEventListener('slotchange', () => this.changed())
    this.#stop.addEventListener('click', () => {
      if (this.#now) this.#now.isStopped = true
      this.stop()
    })
    this.#latest.addEventListener('click', () => this.#goToLatest())
    this.#latest.addEventListener('blur', () => this.#showLatest())
    this.#history.addEventListener('click', () => {
      this.#isUnfolded = !this.#isUnfolded
      this.#anchor = undefined // the messages come below the button that the person looks at
      this.changed()
    })
    this.addEventListener('submit', (event) => this.#onSubmit(event as SubmitEvent))
    this.addEventListener('keydown', (event) => this.#onKey(event))
    this.addEventListener('ubc-again', (event) => this.#sendAgain((event as CustomEvent<{ id: string }>).detail.id))
    this.#sizes.observe(this.#bar)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    this.#life = new AbortController()
    const { signal } = this.#life
    addEventListener(
      'scroll',
      () => {
        this.#hold()
        this.#showLatest()
      },
      { signal, passive: true },
    )
    addEventListener(
      'resize',
      () => {
        this.#fitBar()
        this.#showLatest()
      },
      { signal },
    )
    // A move of the focus inside one of our elements sends no event to the page. So the key tells it too.
    for (const name of ['focusin', 'keydown'])
      this.addEventListener(
        name,
        (event) => {
          if (name === 'focusin' || (event as KeyboardEvent).key === 'Tab') requestAnimationFrame(() => this.#uncover())
        },
        { signal },
      )
  }

  disconnectedCallback(): void {
    this.#life?.abort()
    this.#voice.stop()
    clearTimeout(this.#newsTimer)
    this.#newsTimer = undefined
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
    const all = this.#hasPage ? this.#merged() : this.#list
    for (const { id } of all) this.#known.add(id)
    return all.map((turn) => ({ ...turn }))
  }
  set turns(value: Turn[]) {
    const problem = this.#problemOf(value)
    if (problem) {
      this.warn(`turns is wrong, so the old messages stay: ${problem}`)
      return
    }
    const list = value.map(
      ({ id, from, by, text, lang, state, sources }): Turn => ({
        id: String(id),
        from,
        text: text ?? '',
        ...(by != null && { by }),
        ...(lang && { lang }),
        ...(state && state !== 'done' && { state }),
        ...(sources && { sources }),
      }),
    )
    if (this.#hasPage) this.#findNews(list)
    this.#matchSent(list)
    const has = new Set(list.map(({ id }) => id))
    this.#talks = this.#talks.filter(({ sent, reply, old, isOver, isTaken, isKnown, hasIds, isListed }) => {
      const isGone = (id = '') => this.#known.has(id) && !has.has(id)
      if (!isOver) return true
      // A message that did not arrive stays. But a new try of an old message goes when the app takes that one away.
      if (!isTaken) return !(isKnown && (isGone(sent.id) || isGone(old)))
      if (!hasIds) return !isListed // a list from before the message must not take it away
      if (has.has(sent.id) && (!reply || has.has(reply.id))) return false
      return !isGone(sent.id) && !isGone(reply?.id)
    })
    for (const id of has) this.#known.add(id)
    this.#list = list
    this.#isGiven = true
    this.changed()
  }
  /** The app gave a list, so the messages in the page are not the list any more. */
  #isGiven = false

  /** A server that gives no ids still has the message in its list. The new message of this person with the same words is that one. */
  #matchSent(list: Turn[]): void {
    const taken = new Set(this.#talks.map(({ sent }) => sent.id))
    const mine = list.filter(({ id, from }) => from === 'me' && !this.#known.has(id) && !taken.has(id))
    const match = (isIt: (turn: Turn, talk: Talk) => boolean) => {
      for (const talk of this.#talks) {
        if (talk.hasIds || talk.isListed) continue
        const at = mine.findIndex((turn) => isIt(turn, talk))
        if (at < 0) continue
        talk.isListed = true
        this.#rename(talk.sent, mine.splice(at, 1)[0]!.id) // one message of the list is one message of ours
      }
    }
    const isSame = ({ text }: Turn, { sent }: Talk) => inOneLine(text) === inOneLine(sent.text)
    match((turn, talk) => talk.isTaken && isSame(turn, talk)) // before one with the same words that failed
    match(isSame)
    // A server can change the words a little. So when it has the message, a new one of this person that is no other one is that one.
    match((_, { isTaken }) => isTaken)
  }

  /** Stops the reply that arrives, or the message that is on its way. The words that came stay. */
  stop(): void {
    this.#now?.stop.abort()
  }

  #problemOf(value: unknown): string | undefined {
    if (!Array.isArray(value)) return 'it must be a list of { id, from, text }.'
    const ids = new Set<string>()
    for (const turn of value as Partial<Turn>[]) {
      const id = String(turn?.id ?? '') // a database can give a number
      if (!id || /\s/.test(id)) return 'each message needs an id, as text with no spaces.'
      if (ids.has(id)) return `two messages have the id "${id}".`
      ids.add(id)
      if (turn.from !== 'me' && turn.from !== 'person' && turn.from !== 'model')
        return `"${turn.id}" needs from: "me", "person" or "model".`
      if (turn.text != null && typeof turn.text !== 'string') return `the text of "${turn.id}" must be text.`
      if (turn.state != null && !states.includes(turn.state))
        return `"${turn.id}" has a state that ubc-chat does not know.`
      if (turn.sources != null && !Array.isArray(turn.sources)) return `the sources of "${turn.id}" must be a list.`
    }
    return undefined
  }

  // ---- The messages

  /** The list of the app, with the talks that it does not have yet, each reply after its message. */
  #merged(): Turn[] {
    const all: Turn[] = []
    const has = new Set(this.#list.map(({ id }) => id))
    const left = new Set(this.#talks)
    const add = (talk: Talk) => {
      left.delete(talk)
      if (talk.reply && !has.has(talk.reply.id) && !(talk.old && has.has(talk.old))) all.push(talk.reply)
    }
    for (const turn of this.#list) {
      const talk = this.#talks.find(({ reply, old }) => reply && (reply.id === turn.id || old === turn.id))
      if (!talk) all.push(turn)
      // While a reply arrives, we have more of it than the list has. After its end, the list is right.
      else if (turn.id === talk.reply!.id)
        all.push(talk.isOver && !talk.old && turn.state !== 'writing' ? turn : talk.reply!)
      else if (!has.has(talk.reply!.id)) all.push(talk.reply!)
      for (const each of left) if (each.sent.id === turn.id) add(each)
    }
    for (const talk of left) {
      if (!has.has(talk.sent.id)) all.push(talk.sent)
      add(talk)
    }
    return all
  }

  /** The messages that the server wrote in the page. Their elements stay. */
  #takePage(): void {
    this.#hasPage = true
    const found = [...this.querySelectorAll<UbcTurn>(':scope > ubc-turn')]
    const list = found.map((turn): Turn => {
      if (!turn.id) {
        turn.id = `message-${++this.#count}`
        this.warn('has a <ubc-turn> with no id. Give each message its own id.')
      }
      const get = (name: string) => turn.getAttribute(name) ?? undefined
      const state = get('state') as Turn['state']
      const from = get('from') as Turn['from']
      const words = from === 'model' ? turn.querySelector(':scope > ubc-prose') : turn.querySelector(':scope > p')
      const text = words?.textContent ?? ''
      this.#shown.set(turn, { state: state ?? 'done', page: text, isPage: true })
      return { id: turn.id, from, by: get('by'), text, lang: get('lang'), state } as Turn
    })
    adopt(this, new Map(found.map((turn) => [turn.id, turn])))
    for (const { id } of list) this.#known.add(id)
    if (!this.#isGiven) this.#list = list
    // A link to a message that is folded shows it.
    if (found.some((turn) => turn.matches(':target'))) this.#isUnfolded = true
  }

  #fill(turn: UbcTurn, data: Turn): void {
    const before = this.#shown.get(turn)
    const state = data.state ?? 'done'
    const sources = JSON.stringify(data.sources ?? [])
    const isOfPage = before?.isPage
    if (isOfPage && !this.#isGiven && !this.#talks.some(({ reply, sent }) => reply === data || sent === data)) return
    const set = (name: string, value: string | undefined | null) =>
      value == null ? turn.removeAttribute(name) : turn.getAttribute(name) !== value && turn.setAttribute(name, value)
    turn.id = data.id
    set('from', data.from)
    set('by', data.by ?? (data.from === 'model' ? this.getAttribute('by') : null))
    set('lang', data.lang)
    set('state', state === 'done' ? null : state)
    const heading = this.getAttribute('heading')
    set('heading', heading)
    this.#shown.set(turn, { text: data.text, state, sources })
    if (data.from !== 'model') {
      let words = turn.querySelector(':scope > p')
      if (!words) turn.prepend((words = document.createElement('p')))
      return setText(words, data.text)
    }
    // The server made this HTML from the same Markdown. To draw it again would take away a selection. After Try again, it stays until new words come.
    if (
      isOfPage &&
      (before.page === data.text ||
        bare(data.text.replace(/\[\^[^\]]*\]|^\s*\d+[.)]/gm, '')) === bare(wordsOf(turn.prose ?? turn)))
    ) {
      this.#shown.set(turn, { ...before, state, sources })
      return
    }
    let { prose } = turn
    if (!prose) turn.prepend((prose = document.createElement('ubc-prose')))
    prose.links = this.getAttribute('links')
    prose.heading = (Number(heading) || 2) + 1
    // First what it cites. These are properties, so they wait when prose.js is not there yet.
    if (before?.sources !== sources) prose.sources = data.sources ?? []
    if (before?.text !== data.text && (data.text || before?.text)) prose.text = data.text
    prose.toggleAttribute('writing', state === 'writing')
  }

  protected render(): void {
    const isFirst = !this.#hasPage
    if (isFirst) this.#takePage()
    else this.#hold()
    const layout = this.#oneOf('layout', layouts) ?? 'transcript'
    const isOpen = (this.#oneOf('sources', ['open', 'folded']) ?? (layout === 'study' ? 'open' : 'folded')) === 'open'
    const isLastOnly = (this.#oneOf('history', ['all', 'last']) ?? (layout === 'facing' ? 'last' : 'all')) === 'last'
    if (!this.getAttribute('name')?.trim())
      this.warn('needs a name. A screen reader says it: name="Questions about climate".')

    const all = this.#merged()
    const wasFirst = this.#turns[0]
    const wasAtEnd = !this.#now && this.#isEndSeen()
    const turns = childrenFor(
      this,
      all,
      ({ id }) => this.#keys.get(id) ?? id,
      () => document.createElement('ubc-turn'),
      (turn, data) => this.#fill(turn, data),
    )
    arrange(this, turns, this.#afterTurns())
    const start = Math.trunc(Number(this.getAttribute('start'))) || 1
    const lastOfMe = all.findLastIndex(({ from }) => from === 'me')
    const form = this.#boxForm
    const isFolded = isLastOnly && !this.#isUnfolded && lastOfMe > 0
    turns.forEach((turn, n) => {
      const data = all[n]!
      const talk = this.#talks.find(({ sent, reply }) => sent.id === data.id || reply?.id === data.id)
      const next = all[n + 1]
      const look: Look = {
        layout,
        number: layout === 'transcript' ? n + start : 0,
        isOpen,
        isLast: n === all.length - 1,
        isQuestion:
          data.from === 'me' &&
          (next
            ? next.from === 'model'
            : talk !== undefined && talk === this.#now && all.every(({ from }) => from !== 'person')),
        // The words of the server come only after it took the message. Before that, they are ours.
        ...(talk && (talk.reply ?? talk.sent).id === data.id && { say: talk.say, isTheirs: talk.isTaken }),
        canTry: !!form && !!this.#questionOf(all, n),
        isSending: talk === this.#now && data.id === talk?.sent.id && !talk.isTaken && talk.isSending,
      }
      placeTurn(turn, look)
      turn.hidden = isFolded && n < lastOfMe
    })
    for (const turn of this.#turns) if (!turns.includes(turn)) this.#sizes.unobserve(turn)
    for (const turn of turns) if (!this.#turns.includes(turn)) this.#sizes.observe(turn)
    this.#turns = turns

    this.#history.hidden = !isLastOnly || lastOfMe <= 0
    this.#history.ariaExpanded = String(!isFolded)
    setText(
      this.#history,
      isFolded ? `Show ${lastOfMe} earlier message${lastOfMe === 1 ? '' : 's'}` : 'Hide the earlier messages',
    )
    this.#drawBar(all)
    this.#all.className = ['chat', layout, isFolded && 'fold', this.#boxForm && 'live', this.#isHigh && 'high']
      .filter(Boolean)
      .join(' ')
    this.#all.ariaLabel = this.getAttribute('name')

    if (this.#goTo) this.#scrollTo(this.#goTo, isLastOnly)
    else if (!isFirst) {
      // Older messages can come in above, also when the person is at the very top.
      this.#hold(!!wasFirst && this.#turns[0] !== wasFirst && this.#turns.includes(wasFirst))
      if (wasAtEnd && this.#fresh.length) this.#showNews()
    }
    this.#goTo = undefined
    this.#mark()
    this.#fitBar()
    this.#showLatest()
  }

  /** The forms and the note come after the messages in the page too, so the page reads well when a person copies it. */
  #afterTurns(): Element | null {
    const last = this.#turns.findLast((turn) => turn.parentElement === this)
    let next = last ? last.nextElementSibling : this.firstElementChild
    while (next && (next.localName === 'ubc-turn' || next.slot === 'top' || next.slot === 'earlier'))
      next = next.nextElementSibling
    return next
  }

  #oneOf<T extends string>(name: string, values: readonly T[]): T | undefined {
    const value = this.getAttribute(name)
    if (value === null || value === '') return undefined
    if (values.includes(value as T)) return value as T
    this.warn(`has ${name}="${value}". It can be ${values.map((each) => `"${each}"`).join(' or ')}.`)
    return undefined
  }

  // ---- The bar

  get #boxForm(): HTMLFormElement | null {
    return this.querySelector<HTMLFormElement>(':scope > form[slot="box"]')
  }
  get #field(): HTMLTextAreaElement | HTMLInputElement | null {
    return this.#boxForm?.querySelector<HTMLTextAreaElement>('textarea[name="message"], input[name="message"]') ?? null
  }
  /** The bar is in view already. When it does not stay at the bottom, the page goes to the box. */
  #focusBox(): void {
    this.#field?.focus({ preventScroll: this.#cover() > 0 })
  }

  #drawBar(all: Turn[]): void {
    const form = this.#boxForm
    const field = this.#field
    if (form && !field)
      this.warn(
        'has a box with no field that is called "message". Write name="message" on the textarea, and on ubc-writing.',
      )
    this.#bar.hidden = !form
    this.#starters.hidden = all.length > 0
    // The reply can end while a person with a keyboard is on Stop.
    if (!this.#now && !this.#stop.hidden && this.#stop.matches(':focus-visible')) this.#focusBox()
    this.#stop.hidden = !this.#now
    if (!this.#now) this.#wait.hidden = true
    for (const button of form?.querySelectorAll<HTMLButtonElement>('button:not([type="button"], [type="reset"])') ??
      []) {
      if (this.#now) button.setAttribute('aria-disabled', 'true')
      else button.removeAttribute('aria-disabled')
    }
    const sends =
      field?.localName === 'textarea' &&
      this.#oneOf('enter', ['send', 'line']) !== 'line' &&
      !matchMedia('(pointer: coarse)').matches
    this.#hint.hidden = !sends
    if (field && form) {
      if (!form.contains(this.#hintNote)) form.append(this.#hintNote)
      describe(field, this.#hintNote, sends)
    }
    // Only an AI needs our note. With no message yet, the name of the one that answers tells it.
    const hasNote = this.#slots.get('note')!.assignedNodes().length > 0
    this.#ourNote.hidden = !(all.length ? all.some(({ from }) => from === 'model') : this.hasAttribute('by'))
    this.#note.hidden = !hasNote && this.#ourNote.hidden && !sends
  }

  #onKey(event: KeyboardEvent): void {
    // The Enter that accepts a word in Japanese, Chinese or Korean does not send. Safari gives it the code 229.
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229 || event.defaultPrevented)
      return
    if (event.target !== this.#field || this.#hint.hidden || this.#field?.localName !== 'textarea') return
    event.preventDefault()
    if (!event.repeat)
      this.#boxForm!.requestSubmit(
        this.#boxForm!.querySelector<HTMLButtonElement>('button:not([type="button"], [type="reset"])'),
      )
  }

  #askToWait(): void {
    setText(this.#wait, 'Wait for the reply, or stop it.')
    this.#wait.hidden = false
    this.#say('wait', () => ['Wait for the reply, or stop it.'])
  }

  // ---- Sending

  #onSubmit(event: SubmitEvent): void {
    const form = event.target as HTMLFormElement
    if (form.parentElement !== this || (form.slot !== 'box' && form.slot !== 'starters') || event.defaultPrevented)
      return
    if (this.#now) {
      event.preventDefault()
      return this.#askToWait()
    }
    const data = new FormData(form, event.submitter)
    const text = String(data.get('message') ?? '')
      .replace(/\r\n?/g, '\n')
      .trim()
    if (!data.has('message')) return this.warn('sent a form with no "message", so the form posts by itself.')
    if (!text) return event.preventDefault()
    const isSeen = !!event.submitter?.matches(':focus-visible')
    const talk: Talk = {
      sent: { id: this.#newId(), from: 'me', text },
      stop: new AbortController(),
      isTaken: false,
      hasIds: false,
      isKnown: false,
      isOver: false,
    }
    const how = this.#ask(talk, data, false, () => {
      if (form.slot === 'starters') {
        if (isSeen) this.#focusBox()
        return
      }
      const writing = form.querySelector('ubc-writing')
      if (writing && 'take' in writing) return writing.take()
      const field = this.#field!
      field.value = ''
      field.dispatchEvent(new Event('input', { bubbles: true }))
      return
    })
    if (how !== 'nobody') event.preventDefault()
  }

  #sendAgain(id: string): void {
    if (this.#now) return this.#askToWait()
    const all = this.#merged()
    const at = all.findIndex((turn) => turn.id === id)
    if (at < 0) return
    const isMine = all[at]!.from === 'me'
    const sent = this.#questionOf(all, at)
    if (!sent)
      return this.warn('has no message of this person just before the reply, so there is nothing to send again.')
    const before = this.#talks.find((talk) => talk.sent.id === sent.id)
    // A message that never reached the server has an id that the server does not know.
    const isKnown = before ? before.isKnown || (before.isTaken && before.hasIds) : true
    const talk: Talk = {
      sent,
      stop: new AbortController(),
      isTaken: false,
      hasIds: isKnown,
      isKnown,
      isOver: false,
      forget: before?.forget,
      ...(!isMine && { reply: { ...all[at]! }, old: id }),
    }
    const data = new FormData(this.#boxForm ?? undefined)
    data.set('message', sent.text)
    if (isKnown) data.set('again', sent.id)
    const isSeen = !!focused()?.matches(':focus-visible')
    const how = this.#ask(talk, data, before, () => {
      if (isMine) delete sent.state
      if (isSeen) this.#focusBox()
      return talk.forget
    })
    if (how === 'nobody') this.warn('sent ubc-send after "Try again", and no listener called answer.')
  }

  /** The message that a reply answers: the nearest one that no AI wrote. When another person wrote that one, there is nothing to send again. */
  #questionOf(all: Turn[], at: number): Turn | undefined {
    const question = all[at]!.from === 'me' ? all[at] : all.slice(0, at).findLast(({ from }) => from !== 'model')
    return question?.from === 'me' ? question : undefined
  }
  #newId = (): string => `message-${Date.now().toString(36)}-${++this.#count}`

  /** Gives the message to the app. `begin` runs when the app takes it, and returns what to do when the server has it. */
  #ask(
    talk: Talk,
    data: FormData,
    before: Talk | undefined | false,
    begin: () => (() => void) | undefined,
  ): 'sent' | 'nobody' | 'refused' {
    const again = before !== false
    const body = new URLSearchParams()
    for (const [name, value] of data)
      if (typeof value === 'string') body.append(name, name === 'message' ? talk.sent.text : value)
    let response: Response | Promise<Response> | undefined
    let isLate = false
    let finish = () => {}
    const done = new Promise<void>((resolve) => {
      finish = resolve
    })
    const detail: Send = {
      text: talk.sent.text,
      again,
      request: { method: 'POST', body, signal: talk.stop.signal, headers: { accept: 'application/x-ndjson' } },
      answer: (value) => {
        if (isLate)
          this.warn(
            'answer was called too late, so the form posted by itself. Call it in the listener, before any await.',
          )
        else if (response) this.warn('answer was called two times. The first one counts.')
        else response = value
        return response ? done : Promise.resolve()
      },
    }
    const isAllowed = this.send<Send>('ubc-send', detail)
    isLate = true
    if (!isAllowed && !response) return 'refused' // the app stopped it, and the words stay in the box
    if (!response) return 'nobody'
    talk.forget = begin()
    // A message that the server has keeps its place. One that never arrived is sent now, so it is the last one.
    const at = before ? this.#talks.indexOf(before) : -1
    if (at >= 0) this.#talks.splice(at, 1)
    if (at >= 0 && talk.isKnown) this.#talks.splice(at, 0, talk)
    else this.#talks.push(talk)
    this.#now = talk
    this.#fresh = []
    this.#isUnfolded = false
    if (!again) this.#goTo = talk.sent
    this.changed()
    void this.#read(talk, response).finally(finish)
    return 'sent'
  }

  async #read(talk: Talk, response: Response | Promise<Response>): Promise<void> {
    const { sent } = talk
    let isForPeople = false // 204: the server took the message, and no AI answers it
    void Promise.resolve(response).then(
      (answer) => {
        isForPeople = answer?.status === 204
      },
      () => {},
    )
    // After Try again, the old words stay until the first new one.
    let text = ''
    let sources: Source[] = []
    const isAgain = talk.reply !== undefined
    const slow = setTimeout(() => {
      talk.isSending = true
      this.changed()
    }, 1000)
    let still: ReturnType<typeof setTimeout> | undefined
    const sayStill = (after: number) => {
      still = setTimeout(() => {
        this.#say('still', () => [
          ...this.#byOf(talk.reply!),
          ' is still writing.',
          text.trim() ? ` ${countWords(text)} words so far.` : '',
        ])
        sayStill(20_000)
      }, after)
    }
    const change = (reply: Partial<Turn>) => {
      Object.assign(talk.reply!, reply)
      this.changed()
    }
    const end = await readReply(response, talk.stop, {
      accepted: () => {
        clearTimeout(slow)
        talk.isTaken = true
        talk.forget?.()
        talk.forget = undefined
        if (isForPeople) return
        talk.reply ??= { id: this.#newId(), from: 'model', by: this.getAttribute('by') ?? 'Assistant', text: '' }
        delete talk.reply.lang
        change({ state: 'writing' })
        this.#say('sent', () => ['Sent. ', ...this.#byOf(talk.reply!), ' is writing.'])
        sayStill(10_000)
      },
      ids: (ids) => {
        talk.hasIds = true
        this.#rename(sent, ids.sent)
        if (talk.reply) this.#rename(talk.reply, ids.reply)
        if (talk.old === ids.reply) delete talk.old
        this.changed()
      },
      lang: (lang) => {
        change({ lang })
      },
      source: (source) => {
        sources = [...sources, source]
        if (text || !isAgain) change({ sources })
      },
      words: (words) => {
        text += words
        change({ text, sources })
      },
      warn: (message) => this.warn(message),
    })
    clearTimeout(slow)
    clearTimeout(still)
    talk.isOver = true
    talk.isSending = false
    if (this.#now === talk) this.#now = undefined
    const { state } = end
    const target = talk.reply ?? sent
    if (end.state === 'none') this.#say('sent', () => ['Sent.'])
    else if (end.state === 'done') change({ state: 'done' })
    else if ('say' in end) {
      talk.say =
        !talk.reply && end.state === 'stopped'
          ? 'You stopped this message. It may not have arrived.'
          : end.say === endings[end.state]
            ? undefined
            : end.say
      target.state = talk.reply ? end.state : 'failed'
    }
    this.#drop('still')
    if (state === 'done') this.#sayReply(talk.reply!)
    else if (state !== 'none')
      this.#say('end', () => [
        talk.say && talk.isTaken ? { theirs: talk.say } : (talk.say ?? endings[state]),
        ' Try again is after the message.',
      ])
    if (state === 'stopped' && talk.isStopped)
      this.send<{ id: string; text: string }>('ubc-stop', { id: target.id, text })
    this.changed()
  }

  /** A message gets the id that the server gave it. Its element stays. */
  #rename(turn: Turn, id: string): void {
    if (turn.id === id) return
    if (/\s/.test(id) || !id) return this.warn('got an id with a space, or an empty one, from the server.')
    this.#keys.set(id, this.#keys.get(turn.id) ?? turn.id)
    turn.id = id
  }

  // ---- What a screen reader says

  /** Sentences that nobody heard yet. A new one takes the place of an old one of the same kind. */
  #waiting: { kind: string; words: () => Words }[] = []

  #drop(kind: string): void {
    this.#waiting = this.#waiting.filter((each) => each.kind !== kind)
  }
  #say(kind: string, words: () => Words): void {
    this.#drop(kind)
    this.#waiting.push({ kind, words })
    this.#voice.say(() => this.#waiting.splice(0).flatMap((each, n) => [...(n ? [' '] : []), ...each.words()]))
  }

  #byOf = ({ by }: Turn): Words => [by ? { theirs: by } : 'Assistant']

  #sayReply(reply: Turn): void {
    this.#say('end', () => {
      const turn = this.#turnOf(reply)
      const text = inOneLine(turn?.prose ? wordsOf(turn.prose) : reply.text)
      const count = countWords(text)
      const main = (lang: string) => lang.split('-')[0]!.toLowerCase()
      if (count <= few && (!reply.lang || main(reply.lang) === main(languageOf(this))))
        return [...this.#byOf(reply), ', AI: ', { theirs: text, lang: reply.lang }]
      const tables = turn?.prose?.querySelectorAll('table').length ?? 0
      const cited = turn?.querySelector('ubc-sources')?.shadowRoot?.querySelectorAll('ol > li').length ?? 0
      const many = (n: number, what: string) => (n ? `, ${n} ${what}${n === 1 ? '' : 's'}` : '')
      return [
        ...this.#byOf(reply),
        ` has finished. ${count} word${count === 1 ? '' : 's'}${many(tables, 'table')}${many(cited, 'source')}.`,
      ]
    })
  }

  // ---- The messages of others

  #news: Turn[] = []
  #newsTimer: ReturnType<typeof setTimeout> | undefined
  #newsNext = 0

  #findNews(list: Turn[]): void {
    const now = new Set(this.#merged().map(({ id }) => id))
    const lastOld = list.findLastIndex(({ id }) => now.has(id))
    // Only what comes at the end is new. What comes above is older.
    const news = list.slice(lastOld + 1).filter(({ id, from }) => from !== 'me' && !this.#known.has(id))
    this.#fresh = [...this.#fresh, ...news.map(({ id }) => id)].filter((id) => list.some((turn) => turn.id === id))
    if (!news.length) return
    this.#news.push(...news)
    this.#newsTimer ??= setTimeout(
      () => {
        this.#newsTimer = undefined
        this.#newsNext = Date.now() + 5000
        const all = this.#news.splice(0)
        const [first] = all as [Turn]
        const text = inOneLine(first.text)
        this.#say('news', () =>
          all.length === 1 && countWords(text) <= few
            ? [
                ...(first.by ? [{ theirs: first.by }] : ['Somebody']),
                first.from === 'model' ? ', AI: ' : ': ',
                { theirs: text, lang: first.lang },
              ]
            : [`${all.length} new message${all.length === 1 ? '' : 's'}.`],
        )
      },
      Math.max(0, this.#newsNext - Date.now()),
    )
  }

  // ---- The place of the reader

  #turnOf = ({ id }: Turn): UbcTurn | undefined => this.#turns.find((turn) => turn.id === id)
  /** How much of the bottom of the window the bar covers. */
  #cover(): number {
    return this.#bar.hidden || getComputedStyle(this.#bar).position !== 'sticky' ? 0 : this.#bar.offsetHeight
  }
  #isEndSeen(): boolean {
    const box = this.#turns.at(-1)?.getBoundingClientRect()
    return !box || (box.bottom > 0 && box.bottom <= innerHeight - this.#cover() + air)
  }

  /** The first block that starts in the window. When none does, it is the one that fills the window. */
  #mark(): void {
    const turns = this.#turns.filter((turn) => !turn.hidden)
    let [from, to] = [0, turns.length]
    while (from < to) {
      // each message is below the one before it
      const middle = (from + to) >> 1
      if (turns[middle]!.getBoundingClientRect().bottom <= 0) from = middle + 1
      else to = middle
    }
    this.#anchor = undefined
    let part: Element | undefined
    look: for (const turn of turns.slice(from, from + 2))
      for (const each of [turn, ...(turn.prose?.children ?? [])]) {
        const { top } = each.getBoundingClientRect()
        if (part && top > innerHeight) break look
        part = each
        if (top >= 0) break look
      }
    if (part)
      this.#anchor = {
        part,
        top: part.getBoundingClientRect().top,
        scrolled: scrollY,
        height: document.documentElement.scrollHeight,
      }
  }

  /** When something above the reader changed its height, the page scrolls by the difference. Then the words stay in their place. */
  #hold(isAlsoAtTop = false): void {
    const anchor = this.#anchor
    if (anchor?.part.isConnected && anchor.part.getClientRects().length && (scrollY > 0 || isAlsoAtTop)) {
      // The person scrolled since then, so the part may be somewhere else. But when the page got shorter, the browser itself cut the scroll
      // position at the new end, and that is nobody's wish.
      const { scrollHeight } = document.documentElement
      const isCut =
        scrollHeight < anchor.height && scrollY < anchor.scrolled && scrollY >= scrollHeight - innerHeight - 1
      const moved = anchor.part.getBoundingClientRect().top - anchor.top + (isCut ? 0 : scrollY - anchor.scrolled)
      if (Math.abs(moved) >= 1) scrollBy({ top: moved, behavior: 'instant' })
    }
    this.#mark()
  }

  /** The message goes to the top of the window. When it is long, its last lines do. The reply grows below it, in room that is there already. */
  #scrollTo(turn: Turn, isFoldable: boolean): void {
    const element = this.#turnOf(turn)
    if (!element) return
    this.#box.style.minBlockSize = ''
    this.#latest.hidden = true // it can take a row of the bar, and it goes when the page is at the end
    const [box, list] = [element.getBoundingClientRect(), this.#box.getBoundingClientRect()]
    const top = box.height > innerHeight / 3 ? box.bottom - innerHeight / 3 : box.top - air
    if (isFoldable) {
      if (box.top < 0 || box.bottom > innerHeight - this.#cover()) scrollBy({ top, behavior: 'instant' })
      return
    }
    // One row of the bar more, because Stop goes at the end of the reply. Then the page does not get shorter below the reader.
    this.#box.style.minBlockSize = `${Math.max(0, top - list.top + innerHeight - this.#cover() + 64)}px`
    scrollBy({ top, behavior: 'instant' })
  }

  /** The buttons stand in line with the box, also below a long label. A bar that fills half of the window, as with very large text, does not
   * stay at the bottom: nobody could read above it. */
  #fitBar(): void {
    const [form, field] = [this.#boxForm, this.#field]
    const box = field?.assignedSlot?.parentElement ?? field // the frame of ubc-writing, when it has tools
    if (form && box)
      this.style.setProperty(
        '--_chat-box',
        `${Math.max(0, Math.round(box.getBoundingClientRect().top - form.getBoundingClientRect().top) + (box === field ? 0 : 4))}px`,
      ) // 4: Stop is less high than the first row of a frame
    // Not with the row of the link: that shows only when the bar stays at the bottom, so the two would change each other for ever.
    const row = getComputedStyle(this.#latest).position === 'static' ? this.#latest.offsetHeight : 0
    this.#isHigh = this.#bar.offsetHeight - row > innerHeight / 2
    this.#all.classList.toggle('high', this.#isHigh)
  }
  #isHigh = false

  /** The person was at the end, so the new messages come into view. The first of them never goes out at the top. */
  #showNews(): void {
    const first = this.#turns.find((turn) => turn.id === this.#fresh[0])
    const last = this.#turns.at(-1)
    if (!first || !last) return
    const by = Math.min(
      last.getBoundingClientRect().bottom + air - innerHeight + this.#cover(),
      first.getBoundingClientRect().top - air,
    )
    if (by > 0) scrollBy({ top: by, behavior: 'instant' })
  }

  #showLatest(): void {
    const last = this.#turns.at(-1)
    const box = last?.getBoundingClientRect()
    const isSeen = !box || (box.bottom > 0 && box.top < innerHeight - this.#cover() - air)
    if (isSeen) this.#fresh = []
    this.#latest.hidden = !this.#cover() || (isSeen && this.shadowRoot.activeElement !== this.#latest)
    setText(
      this.#latest,
      this.#fresh.length
        ? `${this.#fresh.length} new message${this.#fresh.length === 1 ? '' : 's'}`
        : 'Go to the newest message',
    )
    // The label of the box stands in the same line.
    this.style.setProperty('--_chat-latest', this.#latest.hidden ? '0px' : `${this.#latest.offsetWidth + 8}px`)
  }

  #goToLatest(): void {
    const turn = this.#turns.find((each) => each.id === this.#fresh[0]) ?? this.#turns.at(-1)
    if (!turn) return
    scrollBy({ top: turn.getBoundingClientRect().top - air, behavior: 'instant' })
    headingOf(turn).focus({ preventScroll: true })
    this.#fresh = []
    this.#showLatest()
  }

  /** What has the focus is never behind the bar. */
  #uncover(): void {
    const part = focused()
    if (
      !part ||
      (!this.contains(part) &&
        !this.#turns.some((turn) => turn.shadowRoot.contains(part) || turn.contains(document.activeElement)))
    )
      return
    if (this.#boxForm?.contains(part)) return
    const { top, bottom } = part.getBoundingClientRect()
    const by = Math.min(bottom + 8 - innerHeight + this.#cover(), top - 8)
    if (by > 0 && this.#cover()) scrollBy({ top: by, behavior: 'instant' })
  }
}
