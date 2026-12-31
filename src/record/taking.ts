// One recording from the press to its end: it asks for the microphone, watches while a person speaks, and lets it go.
import { openMicrophone, type Microphone, type MicProblem, type Recording } from '../microphone.ts'
import type { Parts, Taking } from './parts.ts'
import type { WordName } from './words.ts'

/** What can be known before a person presses. */
function earlyProblem(): MicProblem | undefined {
  if (!isSecureContext) return 'insecure'
  return window.MediaRecorder && navigator.mediaDevices ? undefined : 'cannot'
}

/** What a person reads when a recording ends, and is kept. */
const endings: Record<Awaited<Microphone['ended']>, WordName> = {
  stopped: 'stopped',
  dropped: 'stopped',
  limit: 'full',
  lost: 'lost',
}

class TakingOfRecord implements Taking {
  #record: HTMLElement
  #parts: Parts
  #problem = earlyProblem()
  /** It waits for the browser and the person. */
  #asking: AbortController | undefined
  #mic: Microphone | undefined
  /** When the last recording ended. */
  #ended = -500
  /** The recording that goes on now. It is true when it is kept. */
  #run: Promise<boolean> | undefined

  constructor(record: HTMLElement, parts: Parts) {
    this.#record = record
    this.#parts = parts
  }

  get isOn(): boolean {
    return Boolean(this.#mic)
  }
  get isAsking(): boolean {
    return Boolean(this.#asking)
  }
  get problem(): MicProblem | undefined {
    return this.#problem
  }

  press(isMain: boolean): void {
    // A second press on Stop, or one just after the limit, must not record again. `disabled` would lose the focus.
    if (isMain && performance.now() - this.#ended < 500) return
    if (this.#mic) void this.#mic.stop()
    else if (!this.#asking) this.#run = this.#start()
  }

  letGo(): void {
    this.#asking?.abort()
    void this.#mic?.stop()
  }

  drop(): void {
    this.#asking?.abort()
    this.#mic?.drop()
  }

  finish(): Promise<boolean> | undefined {
    void this.#mic?.stop()
    return this.#run
  }

  forgetProblem(): void {
    this.#problem = undefined
  }

  async #start(): Promise<boolean> {
    const { host, sound, form, note } = this.#parts
    sound.takeOver()
    note.say([])
    const asking = (this.#asking = new AbortController())
    const mic = await openMicrophone({
      maxSeconds: host.max,
      name: form.input?.name || 'recording',
      signal: asking.signal,
    }).catch(() => undefined)
    // The words below are empty for a moment. So a screen reader hears the same problem again.
    if (typeof mic === 'string') await new Promise((done) => setTimeout(done, 100))
    this.#asking = undefined
    if (!mic) {
      // the person left, or something else let go
      host.changed()
      return false
    }
    this.#problem = typeof mic === 'string' ? mic : undefined
    host.changed()
    return typeof mic === 'string' ? false : this.#listen(mic)
  }

  /** The person speaks now, until something ends it. */
  async #listen(mic: Microphone): Promise<boolean> {
    const { host, layout, note } = this.#parts
    this.#mic = mic
    layout.showTime(0)
    note.say(['start'], host.max)
    const watch = setInterval(this.#watch(mic), 100)
    const why = await mic.ended
    const take = await mic.stop()
    clearInterval(watch)
    this.#mic = undefined
    this.#ended = performance.now()
    return this.#keep(take, why)
  }

  /** The recording goes in the form, when it is long enough. */
  #keep(take: Recording, why: Awaited<Microphone['ended']>): boolean {
    const { host, form, layout, note } = this.#parts
    const isGood = take.seconds >= 1 && take.file.size > 0
    if (isGood) {
      form.use(layout.keep(take))
      note.say([endings[why]], take.seconds)
      host.tellRecorded(take)
    } else if (why === 'dropped') note.say([])
    else note.say(form.take ? ['short', 'kept'] : ['short'])
    return isGood
  }

  /** What changes while it records: the time, the bars, and what the person must know. */
  #watch(mic: Microphone): () => void {
    const { host, layout, note } = this.#parts
    let heard = 0
    let isLate = host.max <= 10
    return () => {
      if (!this.#record.checkVisibility({ visibilityProperty: true })) return void mic.stop() // a closed dialog must not go on listening
      const seconds = mic.seconds()
      const level = mic.level()
      layout.showLevel(level)
      layout.showTime(seconds)
      const isBack = level > 0.005
      if (isBack) heard = seconds
      if (!isLate && host.max - seconds <= 10) {
        isLate = true
        note.say(['left'], 10)
      } else if (isBack && note.said[0] === 'silent') note.say(['back'])
      else if (seconds - heard >= 4 && !['silent', 'left'].includes(note.said[0]!)) note.say(['silent']) // the end is worth more
    }
  }
}

/** Makes the part of one ubc-record that records. */
export const makeTaking = (record: HTMLElement, parts: Parts): Taking => new TakingOfRecord(record, parts)
