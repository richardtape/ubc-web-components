// The messages in the page: an element for each one, and the button that shows the earlier ones.
import { adopt, arrange, childrenFor, setText } from '../base.ts'
import type { Look, UbcTurn } from '../elements/turn.ts'
import type { Turn } from '../turns.ts'
import type { Desk, Drawing, View } from './desk.ts'
import { make } from './make.ts'
import { questionOf, type Talk } from './merge.ts'
import { bare, wordsOf } from './words.ts'

/** The parts that the drawing talks to. */
type Needs = Pick<Desk, 'host' | 'list' | 'talks' | 'bar' | 'scroll'>

/** What an element shows. For one that the server wrote, only its state is known, and `page` has its words. */
type Shown = { text?: string; state: string; sources?: string; page?: string; isPage?: boolean }

/** Writes an attribute only when it is new. */
function setAttribute(turn: UbcTurn, name: string, value: string | undefined | null): void {
  if (value == null) turn.removeAttribute(name)
  else if (turn.getAttribute(name) !== value) turn.setAttribute(name, value)
}

class DrawingOfChat implements Drawing {
  #chat: HTMLElement
  #desk: Needs
  #turns: UbcTurn[] = []
  #shown = new WeakMap<UbcTurn, Shown>()
  /** The person asked for the earlier messages. */
  #isUnfolded = false
  readonly part = make('div', 'chat', { role: 'region' })
  readonly box = make('div', 'turns')
  #starters = make('div', 'starters')
  #history = make('button', 'link history', { type: 'button', part: 'history', lang: 'en' })

  constructor(chat: HTMLElement, desk: Needs) {
    this.#chat = chat
    this.#desk = desk
    this.#history.append(make('span'))
    this.box.append(make('slot'))
    this.#starters.append(make('slot', '', { name: 'starters' }))
    const [top, earlier] = [make('slot', '', { name: 'top' }), make('slot', '', { name: 'earlier' })]
    this.part.append(top, earlier, this.#history, this.box, this.#starters)
    this.#history.addEventListener('click', () => {
      this.#isUnfolded = !this.#isUnfolded
      this.#desk.scroll.forgetPlace() // the messages come below the button that the person looks at
      this.#desk.host.changed()
    })
  }

  get turns(): readonly UbcTurn[] {
    return this.#turns
  }

  turnOf({ id }: Turn): UbcTurn | undefined {
    return this.#turns.find((turn) => turn.id === id)
  }

  fold(): void {
    this.#isUnfolded = false
  }

  markHigh(isHigh: boolean): void {
    this.part.classList.toggle('high', isHigh)
  }

  takePage(): void {
    const { host, list } = this.#desk
    const found = [...this.#chat.querySelectorAll<UbcTurn>(':scope > ubc-turn')]
    const turns = found.map((turn): Turn => {
      if (!turn.id) {
        turn.id = `message-${list.nextNumber()}`
        host.warn('has a <ubc-turn> with no id. Give each message its own id.')
      }
      const get = (name: string) => turn.getAttribute(name) ?? undefined
      const state = get('state') as Turn['state']
      const from = get('from') as Turn['from']
      const words = from === 'model' ? turn.querySelector(':scope > ubc-prose') : turn.querySelector(':scope > p')
      const text = words?.textContent ?? ''
      this.#shown.set(turn, { state: state ?? 'done', page: text, isPage: true })
      return { id: turn.id, from, by: get('by'), text, lang: get('lang'), state }
    })
    adopt(this.#chat, new Map(found.map((turn) => [turn.id, turn])))
    list.takePage(turns)
    // A link to a message that is folded shows it.
    if (found.some((turn) => turn.matches(':target'))) this.#isUnfolded = true
  }

  draw(all: Turn[], view: View): void {
    const { talks, bar, scroll } = this.#desk
    const turns = childrenFor(
      this.#chat,
      all,
      (turn) => talks.keyOf(turn),
      () => document.createElement('ubc-turn'),
      (turn, data) => this.#fill(turn, data),
    )
    arrange(this.#chat, turns, this.#afterTurns())
    const lastOfMe = all.findLastIndex(({ from }) => from === 'me')
    const isFolded = view.isLastOnly && !this.#isUnfolded && lastOfMe > 0
    this.#place(turns, all, view)
    turns.forEach((turn, n) => {
      turn.hidden = isFolded && n < lastOfMe
    })
    scroll.watch(this.#turns, turns)
    this.#turns = turns

    this.#history.hidden = !view.isLastOnly || lastOfMe <= 0
    this.#history.ariaExpanded = String(!isFolded)
    setText(
      this.#history,
      isFolded ? `Show ${lastOfMe} earlier message${lastOfMe === 1 ? '' : 's'}` : 'Hide the earlier messages',
    )
    this.#starters.hidden = all.length > 0
    bar.draw(all)
    this.part.className = ['chat', view.layout, isFolded && 'fold', bar.form && 'live', bar.isHigh && 'high']
      .filter(Boolean)
      .join(' ')
    this.part.ariaLabel = this.#desk.host.setting('name')
  }

  /** Tells each message its layout and its place in the conversation. */
  #place(turns: UbcTurn[], all: Turn[], { layout, isOpen }: View): void {
    const { host, talks, bar } = this.#desk
    const start = Math.trunc(Number(host.setting('start'))) || 1
    const form = bar.form
    turns.forEach((turn, n) => {
      const data = all[n]!
      const talk = talks.all.find(({ sent, reply }) => sent.id === data.id || reply?.id === data.id)
      const look: Look = {
        layout,
        number: layout === 'transcript' ? n + start : 0,
        isOpen,
        isLast: n === all.length - 1,
        isQuestion: this.#isQuestion(all, n, talk),
        // The words of the server come only after it took the message. Before that, they are ours.
        ...(talk && (talk.reply ?? talk.sent).id === data.id && { say: talk.say, isTheirs: talk.isTaken }),
        canTry: !!form && !!questionOf(all, n),
        isSending: talk === talks.now && data.id === talk?.sent.id && !talk.isTaken && talk.isSending,
      }
      host.placeTurn(turn, look)
    })
  }

  /** An AI answers this message, or it will: this person is alone with it, and waits for the answer. */
  #isQuestion(all: Turn[], n: number, talk: Talk | undefined): boolean {
    if (all[n]!.from !== 'me') return false
    const next = all[n + 1]
    if (next) return next.from === 'model'
    return talk !== undefined && talk === this.#desk.talks.now && all.every(({ from }) => from !== 'person')
  }

  #fill(turn: UbcTurn, data: Turn): void {
    const { host, list, talks } = this.#desk
    const before = this.#shown.get(turn)
    const state = data.state ?? 'done'
    const sources = JSON.stringify(data.sources ?? [])
    if (before?.isPage && !list.isGiven && !talks.all.some(({ reply, sent }) => reply === data || sent === data)) return
    const heading = host.setting('heading')
    turn.id = data.id
    setAttribute(turn, 'from', data.from)
    setAttribute(turn, 'by', data.by ?? (data.from === 'model' ? host.setting('by') : null))
    setAttribute(turn, 'lang', data.lang)
    setAttribute(turn, 'state', state === 'done' ? null : state)
    setAttribute(turn, 'heading', heading)
    this.#shown.set(turn, { text: data.text, state, sources })
    if (data.from !== 'model') {
      let words = turn.querySelector(':scope > p')
      if (!words) turn.prepend((words = document.createElement('p')))
      return setText(words, data.text)
    }
    if (before?.isPage && isSame(turn, before, data.text)) {
      this.#shown.set(turn, { ...before, state, sources })
      return
    }
    this.#fillProse(turn, data, before)
  }

  /** The words of an AI. */
  #fillProse(turn: UbcTurn, data: Turn, before: Shown | undefined): void {
    const { host } = this.#desk
    let { prose } = turn
    if (!prose) turn.prepend((prose = document.createElement('ubc-prose')))
    prose.links = host.setting('links')
    prose.heading = (Number(host.setting('heading')) || 2) + 1
    // First what it cites. These are properties, so they wait when prose.js is not there yet.
    if (before?.sources !== JSON.stringify(data.sources ?? [])) prose.sources = data.sources ?? []
    if (before?.text !== data.text && (data.text || before?.text)) prose.text = data.text
    prose.toggleAttribute('writing', data.state === 'writing')
  }

  /** The forms and the note come after the messages in the page too, so the page reads well when a person copies it. */
  #afterTurns(): Element | null {
    const last = this.#turns.findLast((turn) => turn.parentElement === this.#chat)
    let next = last ? last.nextElementSibling : this.#chat.firstElementChild
    while (next && (next.localName === 'ubc-turn' || next.slot === 'top' || next.slot === 'earlier'))
      next = next.nextElementSibling
    return next
  }
}

/** Whether the server wrote this text in the page already. It made that HTML from the same Markdown. To draw it again would take away a
 * selection. After Try again, it stays until new words come. */
const isSame = (turn: UbcTurn, { page }: Shown, text: string): boolean =>
  page === text || bare(text.replace(/\[\^[^\]]*\]|^\s*\d+[.)]/gm, '')) === bare(wordsOf(turn.prose ?? turn))

/** Makes the messages of one conversation. */
export const makeDrawing = (chat: HTMLElement, desk: Needs): Drawing => new DrawingOfChat(chat, desk)
