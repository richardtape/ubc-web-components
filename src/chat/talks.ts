// The talks of one conversation: each message that this person sends, until the list of the app has it.
import type { Send } from '../elements/chat.ts'
import type { Turn } from '../turns.ts'
import type { Desk, Sent, Talks } from './desk.ts'
import { isStillOurs, questionOf, type Talk } from './merge.ts'
import { readTalk } from './reading.ts'
import { inOneLine } from './words.ts'

/** The parts that the talks talk to. */
type Needs = Pick<Desk, 'host' | 'list' | 'talks' | 'voice' | 'bar' | 'draw' | 'scroll'>

/** The answer that the app gave, or nothing. */
type Answer = Response | Promise<Response> | undefined

class TalksOfChat implements Talks {
  #desk: Needs
  #talks: Talk[] = []
  #now: Talk | undefined
  /** The key of the element of a message, when the id changed since. */
  #keys = new Map<string, string>()

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get all(): readonly Talk[] {
    return this.#talks
  }

  get now(): Talk | undefined {
    return this.#now
  }

  keyOf({ id }: Turn): string {
    return this.#keys.get(id) ?? id
  }

  newId(): string {
    return `message-${Date.now().toString(36)}-${this.#desk.list.nextNumber()}`
  }

  rename(turn: Turn, id: string): void {
    if (turn.id === id) return
    if (/\s/.test(id) || !id) return this.#desk.host.warn('got an id with a space, or an empty one, from the server.')
    this.#keys.set(id, this.keyOf(turn))
    turn.id = id
  }

  stop(): void {
    this.#now?.stop.abort()
  }

  stopByPerson(): void {
    if (this.#now) this.#now.isStopped = true
    this.stop()
  }

  end(talk: Talk): void {
    talk.isOver = true
    talk.isSending = false
    if (this.#now === talk) this.#now = undefined
  }

  compare(list: readonly Turn[], known: ReadonlySet<string>): void {
    this.#matchSent(list, known)
    const has = new Set(list.map(({ id }) => id))
    this.#talks = this.#talks.filter((talk) => isStillOurs(talk, has, known))
  }

  /** A server that gives no ids still has the message in its list. The new message of this person with the same words is that one. */
  #matchSent(list: readonly Turn[], known: ReadonlySet<string>): void {
    const taken = new Set(this.#talks.map(({ sent }) => sent.id))
    const mine = list.filter(({ id, from }) => from === 'me' && !known.has(id) && !taken.has(id))
    const match = (isIt: (turn: Turn, talk: Talk) => boolean) => {
      for (const talk of this.#talks) {
        if (talk.hasIds || talk.isListed) continue
        const at = mine.findIndex((turn) => isIt(turn, talk))
        if (at < 0) continue
        talk.isListed = true
        this.rename(talk.sent, mine.splice(at, 1)[0]!.id) // one message of the list is one message of ours
      }
    }
    const isSame = ({ text }: Turn, { sent }: Talk) => inOneLine(text) === inOneLine(sent.text)
    match((turn, talk) => talk.isTaken && isSame(turn, talk)) // before one with the same words that failed
    match(isSame)
    // A server can change the words a little. So when it has the message, a new one of this person that is no other one is that one.
    match((_, { isTaken }) => isTaken)
  }

  send(text: string, data: FormData, begin: () => (() => void) | undefined): Sent {
    const talk: Talk = {
      sent: { id: this.newId(), from: 'me', text },
      stop: new AbortController(),
      isTaken: false,
      hasIds: false,
      isKnown: false,
      isOver: false,
    }
    return this.#ask(talk, data, false, begin)
  }

  sendAgain(id: string): void {
    const { host, list, bar } = this.#desk
    if (this.#now) return bar.askToWait()
    const all = list.all()
    const at = all.findIndex((turn) => turn.id === id)
    if (at < 0) return
    const isMine = all[at]!.from === 'me'
    const sent = questionOf(all, at)
    if (!sent)
      return host.warn('has no message of this person just before the reply, so there is nothing to send again.')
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
    const data = new FormData(bar.form ?? undefined)
    data.set('message', sent.text)
    if (isKnown) data.set('again', sent.id)
    const isSeen = !!host.focused()?.matches(':focus-visible')
    const how = this.#ask(talk, data, before, () => {
      if (isMine) delete sent.state
      if (isSeen) bar.focusBox()
      return talk.forget
    })
    if (how === 'nobody') host.warn('sent ubc-send after "Try again", and no listener called answer.')
  }

  /** Gives the message to the app. `begin` runs when the app takes it, and returns what to do when the server has it. */
  #ask(talk: Talk, data: FormData, before: Talk | undefined | false, begin: () => (() => void) | undefined): Sent {
    const { host, draw, scroll } = this.#desk
    const again = before !== false
    let finish = () => {}
    const done = new Promise<void>((resolve) => {
      finish = resolve
    })
    const { response, isAllowed } = this.#offer(talk, data, again, done)
    if (!isAllowed && !response) return 'refused' // the app stopped it, and the words stay in the box
    if (!response) return 'nobody'
    talk.forget = begin()
    // A message that the server has keeps its place. One that never arrived is sent now, so it is the last one.
    const at = before ? this.#talks.indexOf(before) : -1
    if (at >= 0) this.#talks.splice(at, 1)
    if (at >= 0 && talk.isKnown) this.#talks.splice(at, 0, talk)
    else this.#talks.push(talk)
    this.#now = talk
    scroll.forgetNews()
    draw.fold()
    if (!again) scroll.goTo(talk.sent)
    host.changed()
    void readTalk(this.#desk, talk, response).finally(finish)
    return 'sent'
  }

  /** Sends `ubc-send`, and gives back what a listener put in `answer`. `done` ends when the reply does. */
  #offer(talk: Talk, data: FormData, again: boolean, done: Promise<void>): { response: Answer; isAllowed: boolean } {
    const { host } = this.#desk
    const body = new URLSearchParams()
    for (const [name, value] of data)
      if (typeof value === 'string') body.append(name, name === 'message' ? talk.sent.text : value)
    let response: Answer
    let isLate = false
    const detail: Send = {
      text: talk.sent.text,
      again,
      request: { method: 'POST', body, signal: talk.stop.signal, headers: { accept: 'application/x-ndjson' } },
      answer: (value) => {
        if (isLate)
          host.warn(
            'answer was called too late, so the form posted by itself. Call it in the listener, before any await.',
          )
        else if (response) host.warn('answer was called two times. The first one counts.')
        else response = value
        return response ? done : Promise.resolve()
      },
    }
    const isAllowed = host.tellSend(detail)
    isLate = true
    return { response, isAllowed }
  }
}

/** Makes the talks of one conversation. */
export const makeTalks = (desk: Needs): Talks => new TalksOfChat(desk)
