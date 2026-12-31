// Gives a recording to the app, and waits for its words.
import type { Heard, Speak } from '../elements/speak.ts'
import type { Microphone } from '../microphone.ts'
import type { Answer, Ask, Desk, Given } from './desk.ts'
import { cut, listenTo } from './pieces.ts'

/** After the stop, a list can be silent for this long, in seconds. On Try again, the whole sound goes to the server first. */
const mostSilent = 15,
  mostSilentAgain = 60

const isList = (words: Given): words is AsyncIterable<Heard> => Symbol.asyncIterator in words

class AskOfSpeak implements Ask {
  #desk: Pick<Desk, 'host' | 'recording' | 'box'>
  #begun: Promise<void> | undefined

  constructor(desk: Desk) {
    this.#desk = desk
  }

  get begun(): Promise<void> | undefined {
    return this.#begun
  }

  isList(words: Given): boolean {
    return isList(words)
  }

  ask(sound: Speak['recording'], signal: AbortSignal, mic?: Microphone): Given | undefined {
    const { host } = this.#desk
    let words: Given | undefined
    let pieces: ReadableStream<ArrayBuffer> | undefined
    let isLate = false
    this.#begun = undefined // until the app reads the pieces
    const makePieces = () => {
      if (!mic) return cut(sound, signal)
      let begun = () => {}
      this.#begun = new Promise((done) => {
        begun = done
      })
      return listenTo(mic, signal, begun)
    }
    host.tellSpeak({
      recording: sound,
      signal,
      get pieces() {
        return (pieces ??= makePieces())
      }, // an app that does not read it pays nothing
      answer: (value) => {
        if (isLate)
          host.warn('answer was called too late, so the microphone is off. Call it in the listener, before any await.')
        else if (words) host.warn('answer was called two times. The first one counts.')
        else words = isList(Object(value)) ? value : Promise.resolve(value as Promise<Heard>) // it can be no promise at all
      },
    })
    isLate = true
    if (!words)
      host.warn(
        'sent ubc-speak, and no listener called answer, so the microphone is off. Call event.detail.answer(…) in the listener, with a promise of { text }.',
      )
    return words
  }

  async settle(words: Given, signal: AbortSignal, isAgain = false): Promise<Answer> {
    const { recording, box } = this.#desk
    const most = isAgain ? mostSilentAgain : mostSilent
    let timer: ReturnType<typeof setInterval> | undefined,
      quiet = 0
    try {
      if (!isList(words)) return { heard: await words }
      const list = words[Symbol.asyncIterator]()
      const silent = new Promise<never>((_, fail) => {
        timer = setInterval(() => {
          if (signal.aborted || (recording.state === 'working' && ++quiet > most))
            fail(new Error(`The list of your app was silent for ${most} seconds after the person stopped.`))
        }, 1000)
      })
      for (let heard: Heard = { text: '' }; ; ) {
        const next = await Promise.race([list.next(), silent])
        if (signal.aborted) return
        if (next.done) {
          if (recording.state === 'working') return { heard, isLive: true }
          throw new Error('The list of your app ended before the person stopped.')
        }
        quiet = 0
        heard = next.value
        if (typeof heard?.text === 'string') box.hear(heard.text)
      }
    } catch (error) {
      if (!signal.aborted)
        console.warn('<ubc-speak> got no words, because what your app gave to answer failed. See the error:', error)
    } finally {
      clearInterval(timer)
    }
    return
  }
}

/** Makes what one ubc-speak asks the app. */
export const makeAsk = (desk: Desk): Ask => new AskOfSpeak(desk)
