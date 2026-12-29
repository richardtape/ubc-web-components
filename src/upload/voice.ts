// What a person with a screen reader hears from ubc-upload, and when. It needs no other part.
import { makeVoice, type Voice } from '../announce.ts'
import type { Theirs, Words } from '../language.ts'
import type { Row } from './rows.ts'
import { shortName, type Sentences } from './words.ts'

/** The voices of one upload. News waits until the screen reader is silent. What is wrong interrupts. */
export type Voices = {
  /** What goes in the shadow root. */
  readonly regions: HTMLElement[]
  /** A person added files. A refused file interrupts, and the others are news. */
  added(fresh: readonly Row[]): void
  /** "Sending 3 files." Progress is silent for 10 s after it. */
  started(count: number): void
  /** While a file is sent: how far it is, at most once in 10 s. */
  progress(row: Row): void
  /** A file is not stored. */
  failed(row: Row): void
  /** The server did not say that a file is removed. The note of the file says which words. */
  kept(row: Row): void
  /** All files are stored. */
  allStored(count: number): void
  /** A place needs a file first. */
  missing(): void
  /** Files were dropped where no place takes them. */
  missed(): void
  /** No file is on its way, so no progress waits to be said. */
  stopProgress(): void
  /** The element is out of the page: it says nothing more. */
  stop(): void
}

/** Progress is said at most once in this time, and not sooner after "Sending 3 files.", in ms. */
const progressGap = 10_000

type Needs = {
  sentences: Sentences
  /** All files of the upload, as they are when the words are said. */
  rows(): readonly Row[]
  /** The element is in the page. Outside it, nothing is wrong for anybody. */
  isConnected(): boolean
}

class VoicesOfUpload implements Voices {
  /** At most one line in 10 s while files are sent, what is new, and what is wrong. */
  #progress = makeVoice('status', progressGap)
  #news = makeVoice('status')
  #alert = makeVoice('alert')
  /** What is wrong, and was not said yet. Two failures can come at almost the same time. */
  #unsaid: (string | Theirs)[] = []
  /** The time from which progress is spoken. The first line, "Sending 3 files.", comes before. */
  #progressFrom = 0
  #needs: Needs

  constructor(needs: Needs) {
    this.#needs = needs
  }

  get regions(): HTMLElement[] {
    return [this.#progress.region, this.#news.region, this.#alert.region]
  }

  added(fresh: readonly Row[]): void {
    const { state, why } = this.#needs.sentences
    const say = (rows: Row[]): Words =>
      rows.flatMap((row) => [
        shortName(row),
        ', ',
        ...[state(row), why(row)].flatMap((words) => (words.length ? [...words, ' '] : [])),
      ])
    const [bad, good] = [fresh.filter((row) => row.state === 'refused'), fresh.filter((row) => row.state === 'ready')]
    if (bad.length) this.#sayWrong(say(bad))
    if (good.length) this.#say(this.#news, () => say(good))
  }

  started(count: number): void {
    this.#say(this.#news, () => [this.#needs.sentences.word('start', { count }, count === 1)])
    this.#progressFrom = Date.now() + progressGap
  }

  progress(row: Row): void {
    const { sentences, rows } = this.#needs
    if (Date.now() >= this.#progressFrom) this.#progress.say(() => sentences.progress(row, rows()))
  }

  failed(row: Row): void {
    const { state, why } = this.#needs.sentences
    this.#sayWrong([shortName(row), '. ', ...state(row), ' ', ...why(row), ' '])
  }

  kept(row: Row): void {
    if (row.note) this.#sayWrong([shortName(row), '. ', this.#needs.sentences.word(row.note), ' '])
  }

  allStored(count: number): void {
    this.#say(this.#news, () => [this.#needs.sentences.word('allStored', { count }, count === 1), '.'])
  }

  missing(): void {
    this.#sayWrong([this.#needs.sentences.word('missing'), ' '])
  }

  missed(): void {
    this.#sayWrong([this.#needs.sentences.word('missed'), ' '])
  }

  stopProgress(): void {
    this.#progress.stop()
  }

  stop(): void {
    this.#unsaid = []
    for (const voice of [this.#progress, this.#news, this.#alert]) voice.stop()
  }

  /** A voice says nothing when its words are there already, as after a second failure like the first. So it is emptied before. */
  #say(voice: Voice, words: () => Words): void {
    voice.region.textContent = ''
    voice.say(words)
  }

  #sayWrong(words: Words): void {
    if (!this.#needs.isConnected()) return
    this.#unsaid.push(...words)
    this.#say(this.#alert, () => this.#unsaid.splice(0))
  }
}

/** Makes the voices of one upload. */
export const makeVoices = (needs: Needs): Voices => new VoicesOfUpload(needs)
