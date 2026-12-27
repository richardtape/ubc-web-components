import { UbcElement, type Setting } from '../base.ts'
import { languageOf, setWords, type Words } from '../language.ts'
import { quietButton } from '../quiet.ts'
import { endings } from '../read-reply.ts'
import type { UbcProse } from './prose.ts'

/** How ubc-chat shows a message: its layout and its place in the conversation. A page does not set these. */
export type Look = {
  layout: 'transcript' | 'study' | 'round' | 'facing'
  /** The number of the message, from 1. */
  number: number
  /** The sources show, and do not fold. */
  isOpen: boolean
  /** An AI answers this message of a person. */
  isQuestion: boolean
  isLast: boolean
  /** The words of the server about a reply that failed. */
  say?: string | undefined
  /** Those words are of the server, in the language of the page. */
  isTheirs?: boolean
  /** The person can send the message again. */
  canTry?: boolean
  /** The message is on its way for a long time. */
  isSending?: boolean | undefined
}

const alone: Look = { layout: 'transcript', number: 0, isOpen: false, isQuestion: false, isLast: false }

let wordsIn: Intl.Segmenter | undefined
/** How many words a text has. It also counts the words of a language that writes no spaces. */
export function countWords(text: string): number {
  let count = 0
  for (const { isWordLike } of (wordsIn ??= new Intl.Segmenter(undefined, { granularity: 'word' })).segment(text))
    if (isWordLike) count++
  return count
}

const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  properties = {},
): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className }, properties)

/** For ubc-chat: how a message shows, and its heading, which can get the focus. */
export let placeTurn: (turn: UbcTurn, look: Look) => void
export let headingOf: (turn: UbcTurn) => HTMLElement

/**
 * One message of a conversation, with the name of its writer. Put it in `ubc-chat`.
 *
 * On your server, `turnsToHtml` writes it. In a browser, `ubc-chat` makes it from its data. So you seldom write this tag.
 *
 * The writer is always in words. After the name of an AI stands “AI”, and no setting takes it away. The words of an AI are inside a line.
 * What your app says stands outside that line: the sources, or that a reply is not complete.
 *
 * | `state` | What the message says |
 * |---|---|
 * | `writing` | Climate tutor is writing. |
 * | `stopped` | This reply was stopped. It is not complete. |
 * | `cut` | This reply was cut off. It is not complete. |
 * | `failed` | We could not get a reply. Your message is still here. |
 *
 * The last three also have the button “Try again”, when the `ubc-chat` has a box and the person wrote the message before the reply.
 *
 * @element ubc-turn
 * @attr {"me" | "person" | "model"} from - Who wrote it: the person who looks at the page, another person, or an AI.
 * @attr {string} by - The name of the writer. A message from "me" says “You”.
 * @attr {"done" | "writing" | "stopped" | "cut" | "failed"} state - Whether the message is complete. The default is "done".
 * @attr {number} heading - The level of the heading with the name, from 1 to 5. The default is 2.
 * @fires {CustomEvent<{ id: string }>} ubc-again - A person pressed “Try again”. `ubc-chat` listens, and sends the message again.
 * @slot - The words. For an AI, a `ubc-prose`. For a person, a paragraph.
 * @slot sources - The `ubc-sources` of the message. The element puts it there by itself.
 * @slot actions - Buttons of your app for this message, such as “Report this answer”.
 * @csspart number - The number of the message, in the layout "transcript".
 * @csspart name - The heading with the name of the writer.
 * @csspart words - The box around the words.
 * @csspart state - The sentence that says that a reply is not complete.
 * @csspart again - The button “Try again”.
 */
export class UbcTurn extends UbcElement {
  static tag = 'ubc-turn'
  static observedAttributes = ['from', 'by', 'state', 'heading']
  // A container query here asks the width of ubc-chat. Alone, a message has no container, and then it looks as on a phone.
  static styles = `
    :host { display: block; min-inline-size: 0; scroll-margin-block-start: 1rem }
    article { --pad: 0.75rem 1rem; --edge: var(--ubc-color-control) }
    .number { display: none; color: var(--ubc-color-muted); font-variant-numeric: tabular-nums }
    .who { margin: 0 0 var(--ubc-space-1); font-weight: 700; line-height: 1.4; overflow-wrap: anywhere }
    .words, .ours { overflow-wrap: anywhere }
    .model .words { padding: var(--pad); border: 1px solid var(--edge); border-radius: var(--ubc-radius) }
    .model .ours { padding: var(--pad); border: 1px solid var(--edge); border-radius: var(--ubc-radius); background: var(--ubc-color-surface); font-size: 0.9375em }
    .model .words:has(+ .ours:not([hidden])) { border-end-start-radius: 0; border-end-end-radius: 0 }
    .model .words:not([hidden]) + .ours { border-block-start: 0; border-start-start-radius: 0; border-start-end-radius: 0 }
    .ours > :not([hidden]) ~ :not([hidden]) { margin-block-start: var(--ubc-space-2) }
    :not(.model) > .frame > .ours { margin-block-start: var(--ubc-space-2) }
    .state { margin: 0; font-weight: 650 }
    /* Our words are English, so they go from left to right in each page. */
    .state { direction: ltr; text-align: left; &:dir(rtl) { text-align: right } }
    summary { min-block-size: 2.75rem; margin-block: calc(-1 * var(--ubc-space-2)); padding-block: 0.6875rem; font-weight: 650; cursor: pointer }
    .open summary { display: none } /* the list has its own heading */
    ::slotted(ubc-sources) { --ubc-space-4: 0.5rem; margin-inline: -1rem }
    ::slotted([slot="actions"]) { margin: 0 !important }
    ${quietButton}

    /* Study page: the question is the heading, and the sources stand beside the answer. */
    .study { --pad: 1.25rem; padding-block-end: var(--ubc-space-4) }
    .study .ours { padding-block: 0.875rem }
    .study .words { max-inline-size: 40rem; font-size: 1.125em; line-height: 1.6 }
    .study.model .words { font-size: 1.0625em; line-height: 1.65 }
    .study.model .words, .study.model .ours { max-inline-size: 41rem }
    .study.question { padding-block: var(--ubc-space-3) var(--ubc-space-3) }
    .study.question .who { color: var(--ubc-color-muted) }
    .study.question.short .words { max-inline-size: 26ch; font-size: clamp(1.625rem, 1.3rem + 1.6vw, 2.5rem); font-weight: 800; letter-spacing: -0.02em; line-height: 1.12; text-wrap: balance }
    @container (width >= 56rem) {
      .study.model .words { padding: 1.5rem 1.75rem }
      .study.beside .frame { display: grid; grid-template-columns: minmax(0, 1fr) 19rem }
      .study.beside .words { max-inline-size: none; border-start-end-radius: 0; border-end-start-radius: var(--ubc-radius) !important }
      .study.beside .words:not([hidden]) + .ours { border-block-start: 1px solid var(--edge); border-inline-start: 0; border-start-end-radius: var(--ubc-radius); border-end-start-radius: 0 }
      .study.beside details { position: sticky; inset-block-start: 1rem }
    }

    /* Transcript: a number, a name in the margin, the words. */
    .transcript { --pad: 0.5rem 0.875rem; position: relative; padding-block: 0.5rem }
    .transcript .number:not(:empty) { display: block; float: inline-start; min-inline-size: 1.75rem; line-height: 1.4 }
    .transcript.me { margin-inline: -0.75rem; padding-inline: 0.75rem; background: var(--ubc-turn-me-background, var(--_turn-me, var(--ubc-color-surface))) }
    .transcript .who { margin: 0 }
    .transcript:not(.model) .frame { padding-inline-start: 1.75rem }
    .transcript.model .frame { margin-block-start: 0.25rem }
    .transcript.model .words { line-height: 1.45 }
    @container (width >= 45rem) {
      .transcript { display: grid; grid-template-columns: 2.25rem 10.5rem minmax(0, 1fr); align-items: baseline; margin-inline: 0; padding-block: 0.375rem; padding-inline: 0 }
      .transcript.me { margin-inline: 0; padding-inline: 0 }
      .transcript .number { float: none; padding-block-start: 0.5rem; padding-inline-start: 0.75rem }
      .transcript .number, .transcript .who { grid-row: 1 }
      .transcript .who { grid-column: 2; padding-block-start: 0.5rem; padding-inline-end: 0.75rem; line-height: 1.5 }
      .transcript .frame { grid-column: 3; grid-row: 1; margin: 0 }
      .transcript:not(.model) .frame { padding: 0.5rem 0.875rem }
    }

    /* Round table: people have soft shapes, and the AI has a sheet across the table. */
    .round .who { margin: 0; font-size: 0.875em }
    .round.model { margin-block: 0.75rem }
    .round.model .who { margin-block-end: var(--ubc-space-1); font-size: 1em }
    .round:not(.model) { padding: 0.5rem 1rem 0.625rem; border: 1px solid transparent; border-radius: 1.125rem; border-end-start-radius: 0.25rem; background: var(--ubc-color-surface); line-height: 1.4 }
    .round.me { border-end-start-radius: 1.125rem; border-end-end-radius: 0.25rem; --_turn-me: color-mix(in oklab, var(--ubc-color-action) 22%, var(--ubc-color-page)); background: var(--ubc-turn-me-background, var(--_turn-me, var(--ubc-color-surface))) }

    /* Face to face: what the other one says is large. */
    .facing { --pad: 1rem 1.125rem; position: sticky; inset-block-start: 1rem }
    .facing.model { position: static }
    .facing .ours { padding-block: 0.75rem }
    .facing.me .words { padding: 0.875rem 1rem; border: 1px solid transparent; border-radius: var(--ubc-radius); background: var(--ubc-turn-me-background, var(--_turn-me, var(--ubc-color-surface))); font-size: 1.0625em }
    .facing.person .words { font-size: 1.125em }
    .facing.last.short:not(.me) .words { font-size: clamp(1.5rem, 1.1rem + 1.6vw, 2.25rem); font-weight: 500; line-height: 1.3; letter-spacing: -0.012em }
    @container (width >= 52rem) { .facing { --pad: 1.375rem 1.625rem } }

    @media (forced-colors: active) { .transcript.me, .round:not(.model), .facing.me .words { border: 1px solid } }
    @media print {
      .transcript.me, .round:not(.model), .facing.me .words { border: 1px solid var(--ubc-color-line) }
      .again { display: none }
      details::details-content { content-visibility: visible; block-size: auto }
    }
  `

  declare from: 'me' | 'person' | 'model' | null | undefined
  declare by: Setting
  declare state: 'done' | 'writing' | 'stopped' | 'cut' | 'failed' | null | undefined
  declare heading: Setting<number>

  #look = alone
  #all = make('article')
  #number = make('span', 'number', { part: 'number' })
  #who = make('div', 'who', { part: 'name', role: 'heading', id: 'who', tabIndex: -1 })
  #words = make('div', 'words', { part: 'words' })
  #ours = make('div', 'ours')
  #state = make('p', 'state', { part: 'state' })
  #again = make('button', 'again', { type: 'button', part: 'again', lang: 'en', textContent: 'Try again' })
  #details = make('details')
  #summary = make('summary')
  #actions = make('slot', '', { name: 'actions' })
  /** What `details` was told last. After that a person opens and closes it. */
  #wasOpen: boolean | undefined
  /** Another element fills the text and its sources, so this sees when there is something in them. */
  #watcher = new MutationObserver(() => this.changed())

  static {
    placeTurn = (turn, look) => {
      if (JSON.stringify(turn.#look) === JSON.stringify(look)) return
      turn.#look = look
      turn.changed()
    }
    headingOf = (turn) => turn.#who
  }

  constructor() {
    super()
    this.#all.setAttribute('aria-labelledby', 'who')
    this.#again.addEventListener('click', () => this.send<{ id: string }>('ubc-again', { id: this.id }))
    this.#actions.addEventListener('slotchange', () => this.changed())
    this.#details.append(this.#summary, make('slot', '', { name: 'sources' }))
    this.#words.append(make('slot'))
    this.#ours.append(this.#state, this.#again, this.#details, this.#actions)
    const frame = make('div', 'frame')
    frame.append(this.#words, this.#ours)
    this.#all.append(this.#number, this.#who, frame)
    this.#ours.hidden = true // until the first drawing says what is in it, or a new message is too high for a moment
    this.shadowRoot.append(this.#all)
  }

  override connectedCallback(): void {
    super.connectedCallback()
    // While the page still arrives, the ubc-sources of the server can be on its way.
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', () => this.changed(), { once: true })
    void customElements.whenDefined('ubc-sources').then(() => this.changed())
  }

  disconnectedCallback(): void {
    this.#watcher.disconnect()
  }

  /** The `ubc-prose` with the words of an AI, or `null`. */
  get prose(): UbcProse | null {
    return this.querySelector(':scope > ubc-prose')
  }

  protected render(): void {
    const { layout, number, isOpen, isQuestion, isLast, say, isTheirs, canTry, isSending } = this.#look
    const from = this.getAttribute('from')
    const heading = Math.min(5, Math.max(1, Math.trunc(Number(this.getAttribute('heading'))) || 2))
    const name = this.#nameOf(from)
    const prose = this.prose
    const sources = this.#sources(prose)
    this.#watch(prose, sources)

    this.#number.textContent = number ? String(number) : ''
    this.#who.ariaLevel = String(heading)
    setWords(this.#who, name)
    if (prose && !prose.hasAttribute('heading')) prose.setAttribute('heading', String(heading + 1))

    const state = this.#stateOf()
    const isPart = state === 'stopped' || state === 'cut' || state === 'failed'
    const plainName = name.slice(0, from === 'model' ? 1 : undefined)
    const words: Words =
      state === 'writing'
        ? [...plainName, ' is writing.']
        : say && isPart
          ? [isTheirs ? { theirs: say } : say]
          : isPart
            ? [endings[state]]
            : isSending
              ? ['Sending.']
              : []
    setWords(this.#state, words)
    this.#state.hidden = !words.length
    this.#again.hidden = !isPart || !canTry

    const list = this.#countSources(sources)
    // A sentence that says that the text was cut is never behind a press.
    const shows = isOpen || (!!list && !list.all) || !!list?.hasSentence
    this.#details.hidden = !list
    if (list && list.all) setWords(this.#summary, [list.words])
    this.#details.className = shows ? 'open' : ''
    if (this.#wasOpen !== shows) this.#details.open = this.#wasOpen = shows

    const text = from === 'model' ? (prose?.textContent ?? '') : this.textContent!.trim()
    this.#words.hidden = from === 'model' ? !prose?.firstChild : !text
    this.#ours.hidden = !words.length && !isPart && !list && !this.#actions.assignedNodes().length
    const isShort =
      layout === 'study'
        ? isQuestion && text.length <= 200
        : layout === 'facing' && isLast && text.length <= 600 && countWords(text) <= 40
    this.#all.className = [
      layout,
      from === 'me' || from === 'model' ? from : 'person',
      isQuestion && 'question',
      isLast && 'last',
      isShort && 'short',
      isOpen && list && !words.length && 'beside',
    ]
      .filter(Boolean)
      .join(' ')
  }

  /** Our words are English. The name has the language around the message, and not the one of the message. */
  #nameOf(from: string | null): Words {
    const by = this.getAttribute('by')?.trim()
    const name = {
      theirs: by || 'Assistant',
      lang: by ? (this.parentElement ? languageOf(this.parentElement) : '') : 'en',
    }
    if (from === 'model') return [name, ', AI']
    if (from === 'me') return ['You']
    if (from === 'person' && by) {
      if (/\bAI\b/.test(by)) this.warn(`has from="person" and by="${by}". If an AI wrote it, write from="model".`)
      return [name]
    }
    this.warn('does not say who wrote it. Write from="me", from="model" with by="…", or from="person" with by="…".')
    return ['We do not know who wrote this']
  }

  #stateOf() {
    const state = this.getAttribute('state') || 'done'
    if (state === 'done' || state === 'writing' || state === 'stopped' || state === 'cut' || state === 'failed')
      return state
    this.warn('has a state that it does not know: state is "done", "writing", "stopped", "cut" or "failed".')
    return 'done'
  }

  /** The words of the app about the text. Each text has a place for them. */
  #sources(prose: Element | null): Element | null {
    let sources = this.querySelector(':scope > ubc-sources')
    if (!sources && prose && document.readyState !== 'loading')
      this.append((sources = document.createElement('ubc-sources')))
    if (sources && !sources.slot) sources.slot = 'sources'
    return sources
  }

  #watch(prose: Element | null, sources: Element | null): void {
    this.#watcher.disconnect()
    this.#watcher.observe(this, { childList: true })
    if (prose)
      this.#watcher.observe(prose, {
        childList: true,
        subtree: this.#look.layout === 'facing',
        characterData: this.#look.layout === 'facing',
      })
    if (sources) this.#watcher.observe(sources.shadowRoot ?? sources, { childList: true, subtree: true })
  }

  /** What the line of the folded sources says. It counts in ubc-sources, where no text can write. */
  #countSources(sources: Element | null): { all: number; words: string; hasSentence: boolean } | undefined {
    const section = (sources?.shadowRoot ?? sources)?.querySelector('.ubc-notes')
    if (!section) return undefined
    // Each part of a page with a name of its own is a stop for a screen reader. Fifty answers would give fifty with one name.
    section.setAttribute('role', 'group')
    const items = [...section.querySelectorAll(':scope > ol > li')]
    const all = items.length
    const open = items.filter((item) =>
      [...item.querySelectorAll('.ubc-trust')].some(
        (trust) => !trust.textContent!.startsWith('This quotation is in the source.'),
      ),
    ).length
    return {
      all,
      hasSentence: !!section.querySelector(':scope > p'),
      words: `${all} source${all === 1 ? '' : 's'}, ${!open ? `with ${all === 1 ? 'its quotation' : 'their quotations'} found` : open === all ? 'not checked' : `${open} of them not checked`}`,
    }
  }
}
