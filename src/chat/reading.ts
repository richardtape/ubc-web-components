// One reply while it arrives. It puts each piece in its talk, and says how the reply ended.
import { endings, readReply, type ReplyEnd, type ReplyParts } from '../read-reply.ts'
import type { Source } from '../source.ts'
import type { Turn } from '../turns.ts'
import type { Desk } from './desk.ts'
import type { Talk } from './merge.ts'

/** The parts that a reply talks to. */
type Needs = Pick<Desk, 'host' | 'talks' | 'voice'>

/** After this time, the message says that it is on its way, in ms. */
const slowAfter = 1000
/** When a person hears for the first time that the reply still arrives, in ms. */
const firstStill = 10_000
/** The time between two of those sentences, in ms. */
const nextStill = 20_000

class Reading {
  #desk: Needs
  #talk: Talk
  // After Try again, the old words stay until the first new one.
  #text = ''
  #sources: Source[] = []
  #isAgain: boolean
  /** 204: the server took the message, and no AI answers it. */
  #isForPeople = false
  #slow: ReturnType<typeof setTimeout> | undefined
  #still: ReturnType<typeof setTimeout> | undefined

  constructor(desk: Needs, talk: Talk) {
    this.#desk = desk
    this.#talk = talk
    this.#isAgain = talk.reply !== undefined
  }

  async read(response: Response | Promise<Response>): Promise<void> {
    const { host, talks } = this.#desk
    const talk = this.#talk
    void Promise.resolve(response).then(
      (answer) => {
        this.#isForPeople = answer?.status === 204
      },
      () => {},
    )
    this.#slow = setTimeout(() => {
      talk.isSending = true
      host.changed()
    }, slowAfter)
    const end = await readReply(response, talk.stop, this.#parts())
    clearTimeout(this.#slow)
    clearTimeout(this.#still)
    talks.end(talk)
    this.#showEnd(end)
    this.#sayEnd(end)
    if (end.state === 'stopped' && talk.isStopped) host.tellStop({ id: (talk.reply ?? talk.sent).id, text: this.#text })
    host.changed()
  }

  /** What each piece of the reply does. */
  #parts(): ReplyParts {
    const { host, talks } = this.#desk
    const talk = this.#talk
    return {
      accepted: () => this.#accept(),
      ids: (ids) => {
        talk.hasIds = true
        talks.rename(talk.sent, ids.sent)
        if (talk.reply) talks.rename(talk.reply, ids.reply)
        if (talk.old === ids.reply) delete talk.old
        host.changed()
      },
      lang: (lang) => {
        this.#change({ lang })
      },
      source: (source) => {
        this.#sources = [...this.#sources, source]
        if (this.#text || !this.#isAgain) this.#change({ sources: this.#sources })
      },
      words: (words) => {
        this.#text += words
        this.#change({ text: this.#text, sources: this.#sources })
      },
      warn: (message) => host.warn(message),
    }
  }

  /** The server has the message, so the browser forgets its words. */
  #accept(): void {
    const { host, talks, voice } = this.#desk
    const talk = this.#talk
    clearTimeout(this.#slow)
    talk.isTaken = true
    talk.forget?.()
    talk.forget = undefined
    if (this.#isForPeople) return
    talk.reply ??= { id: talks.newId(), from: 'model', by: host.setting('by') ?? 'Assistant', text: '' }
    delete talk.reply.lang
    this.#change({ state: 'writing' })
    voice.sent(talk.reply)
    this.#sayStill(firstStill)
  }

  #change(reply: Partial<Turn>): void {
    Object.assign(this.#talk.reply!, reply)
    this.#desk.host.changed()
  }

  #sayStill(after: number): void {
    this.#still = setTimeout(() => {
      this.#desk.voice.still(this.#talk.reply!, () => this.#text)
      this.#sayStill(nextStill)
    }, after)
  }

  #showEnd(end: ReplyEnd): void {
    const talk = this.#talk
    if (end.state === 'none') this.#desk.voice.sent()
    else if (end.state === 'done') this.#change({ state: 'done' })
    else if ('say' in end) {
      talk.say = sayOf(end, talk.reply !== undefined)
      const target = talk.reply ?? talk.sent
      target.state = talk.reply ? end.state : 'failed'
    }
  }

  #sayEnd({ state }: ReplyEnd): void {
    const { voice } = this.#desk
    voice.dropStill()
    if (state === 'done') voice.finished(this.#talk.reply!)
    else if (state !== 'none') voice.broke(this.#talk, state)
  }
}

/** The words about a reply that is not complete. It is undefined when the usual words of `endings` are right. */
function sayOf(end: Extract<ReplyEnd, { say: string }>, hasReply: boolean): string | undefined {
  if (!hasReply && end.state === 'stopped') return 'You stopped this message. It may not have arrived.'
  return end.say === endings[end.state] ? undefined : end.say
}

/** Reads the answer of the app to its end, into the talk. */
export const readTalk = (desk: Needs, talk: Talk, response: Response | Promise<Response>): Promise<void> =>
  new Reading(desk, talk).read(response)
