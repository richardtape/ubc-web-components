// What a person with a screen reader hears of the conversation.
import { makeVoice } from '../announce.ts'
import { languageOf, type Words } from '../language.ts'
import { endings } from '../read-reply.ts'
import type { Turn } from '../turns.ts'
import type { Desk, Voices } from './desk.ts'
import type { Talk } from './merge.ts'
import { inOneLine, wordsOf } from './words.ts'

/** A reply with at most this many words is read out. */
const few = 40
/** The time between two sentences about the messages of others, in ms. */
const newsGap = 5000

/** How long the end of a reply waits for the script that draws its words, in ms. */
const longestWait = 5000

/** The parts that the voice talks to. */
type Needs = Pick<Desk, 'host' | 'draw'>

const byOf = ({ by }: Turn): Words => [by ? { theirs: by } : 'Assistant']
const main = (lang: string) => lang.split('-')[0]!.toLowerCase()
/** A number of things at the end of a sentence, or nothing when there are none. */
const many = (n: number, what: string) => (n ? `, ${n} ${what}${n === 1 ? '' : 's'}` : '')

class VoicesOfChat implements Voices {
  #chat: HTMLElement
  #desk: Needs
  #voice = makeVoice('status', 1000)
  /** Sentences that nobody heard yet. A new one takes the place of an old one of the same kind. */
  #waiting: { kind: string; words: () => Words }[] = []
  #news: Turn[] = []
  #newsTimer: ReturnType<typeof setTimeout> | undefined
  #newsNext = 0
  /** The end of this reply waits for its words. */
  #ending: Turn | undefined
  #endTimer: ReturnType<typeof setTimeout> | undefined

  constructor(chat: HTMLElement, desk: Needs) {
    this.#chat = chat
    this.#desk = desk
  }

  get region(): HTMLElement {
    return this.#voice.region
  }

  wait(words: string): void {
    this.#say('wait', () => [words])
  }

  sent(reply?: Turn): void {
    this.#forgetEnd()
    this.#say('sent', () => (reply ? ['Sent. ', ...byOf(reply), ' is writing.'] : ['Sent.']))
  }

  still(reply: Turn, text: () => string): void {
    this.#say('still', () => [
      ...byOf(reply),
      ' is still writing.',
      text().trim() ? ` ${this.#desk.host.countWords(text())} words so far.` : '',
    ])
  }

  dropStill(): void {
    this.#drop('still')
  }

  finished(reply: Turn): void {
    if (customElements.get('ubc-prose')) return this.#sayFinished(reply)
    // The first reply of a page can be over before prose.js is there. Its words are not in the page yet, and `text` has the signs of Markdown.
    this.#forgetEnd()
    this.#ending = reply
    const end = (say: () => void) => {
      if (this.#ending !== reply) return
      this.#forgetEnd()
      say()
    }
    void customElements.whenDefined('ubc-prose').then(() => end(() => this.#sayFinished(reply)))
    this.#endTimer = setTimeout(
      () => end(() => this.#say('end', () => [...byOf(reply), ' has finished.'])),
      longestWait,
    )
  }

  #forgetEnd(): void {
    clearTimeout(this.#endTimer)
    this.#ending = undefined
  }

  #sayFinished(reply: Turn): void {
    this.#say('end', () => {
      const turn = this.#desk.draw.turnOf(reply)
      const text = inOneLine(turn?.prose ? wordsOf(turn.prose) : reply.text)
      const count = this.#desk.host.countWords(text)
      if (count <= few && (!reply.lang || main(reply.lang) === main(languageOf(this.#chat))))
        return [...byOf(reply), ', AI: ', { theirs: text, lang: reply.lang }]
      const tables = turn?.prose?.querySelectorAll('table').length ?? 0
      const cited = turn?.querySelector('ubc-sources')?.shadowRoot?.querySelectorAll('ol > li').length ?? 0
      return [
        ...byOf(reply),
        ` has finished. ${count} word${count === 1 ? '' : 's'}${many(tables, 'table')}${many(cited, 'source')}.`,
      ]
    })
  }

  broke(talk: Talk, state: keyof typeof endings): void {
    this.#forgetEnd()
    this.#say('end', () => [
      talk.say && talk.isTaken ? { theirs: talk.say } : (talk.say ?? endings[state]),
      ' Try again is after the message.',
    ])
  }

  news(turns: Turn[]): void {
    this.#news.push(...turns)
    this.#newsTimer ??= setTimeout(
      () => {
        this.#newsTimer = undefined
        this.#newsNext = Date.now() + newsGap
        this.#sayNews(this.#news.splice(0))
      },
      Math.max(0, this.#newsNext - Date.now()),
    )
  }

  stop(): void {
    this.#voice.stop()
    this.#forgetEnd()
    clearTimeout(this.#newsTimer)
    this.#newsTimer = undefined
  }

  #sayNews(all: Turn[]): void {
    const [first] = all as [Turn]
    const text = inOneLine(first.text)
    this.#say('news', () =>
      all.length === 1 && this.#desk.host.countWords(text) <= few
        ? [
            ...(first.by ? [{ theirs: first.by }] : ['Somebody']),
            first.from === 'model' ? ', AI: ' : ': ',
            { theirs: text, lang: first.lang },
          ]
        : [`${all.length} new message${all.length === 1 ? '' : 's'}.`],
    )
  }

  #drop(kind: string): void {
    this.#waiting = this.#waiting.filter((each) => each.kind !== kind)
  }

  #say(kind: string, words: () => Words): void {
    this.#drop(kind)
    this.#waiting.push({ kind, words })
    this.#voice.say(() => this.#waiting.splice(0).flatMap((each, n) => [...(n ? [' '] : []), ...each.words()]))
  }
}

/** Makes the voice of one conversation. */
export const makeVoices = (chat: HTMLElement, desk: Needs): Voices => new VoicesOfChat(chat, desk)
