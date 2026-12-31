// One recording from its start to its end: it opens the microphone and lets it go, keeps the sound when the words fail, and tries again.
import { openMicrophone, type MicProblem, type Microphone, type Recording } from '../microphone.ts'
import type { Answer, Desk, Given, Recordings, State } from './desk.ts'
import type { Place } from './place.ts'
import { checkWords, ends, goesOn, listens, listensLive, maxMinutes, problems, shut, waits } from './words.ts'

/** A promise of the sound for the app, and what gives the sound to it. It rejects when the signal aborts. */
function promiseSound(signal: AbortSignal): { recording: Promise<Recording>; give: (recording: Recording) => void } {
  let give: (recording: Recording) => void
  const recording = new Promise<Recording>((done, fail) => {
    give = done
    signal.addEventListener('abort', () => fail(signal.reason))
  })
  recording.catch(() => {}) // the app can leave it alone
  return { recording, give: give! }
}

/** What a person reads when the app failed, and the sound is kept. */
function whyKept(isAway: boolean, words: string): string {
  if (isAway) return 'You left before your words came.'
  return words ? 'We could not write all of it down.' : 'We could not write it down.'
}

class RecordingsOfSpeak implements Recordings {
  #speak: HTMLElement
  #desk: Desk
  #state: State = 'ready'
  /** From the press until the words are there. An abort lets the microphone go, also while the browser still asks. */
  #life: AbortController | undefined
  #mic: Microphone | undefined
  #ticks: ReturnType<typeof setInterval> | undefined
  /** The text with the spoken words, while the person can take them out. */
  #spoken: string | undefined
  /** The sound that nothing could write down. It is only here, in memory. */
  #kept: Recording | undefined

  constructor(speak: HTMLElement, desk: Desk) {
    this.#speak = speak
    this.#desk = desk
  }

  get state(): State {
    return this.#state
  }
  get isOn(): boolean {
    return !!this.#life
  }
  get hasRest(): boolean {
    return !!this.#kept || this.#spoken !== undefined
  }

  press(): void {
    if (this.#state === 'ready') void this.#start()
    else if (this.#state === 'listening') void this.#mic!.stop() // `ended` does the rest
  }

  /** Goes to another state at once, and not in the next frame: a page that closes gets no frame. What the last recording left goes. */
  #go(state: State, words = ''): void {
    const { host, box, send, below, draw } = this.#desk
    this.#spoken = this.#kept = undefined
    const giveFocusBack = draw.holdFocus()
    this.#state = state
    const isLocked = state === 'listening' || state === 'working'
    if (isLocked) host.setState('locked', true) // ubc-writing reads it, so its offer of a draft stays
    box.lock(isLocked)
    if (!isLocked) host.setState('locked', false)
    host.setState('listening', state === 'listening')
    send.hold(isLocked)
    draw.draw()
    below.write(words)
    box.describe(isLocked)
    giveFocusBack()
  }

  onShut(): void {
    if (!this.#kept) return this.leave(`${shut}.`)
    this.#keep(this.#kept, `${shut}.`)
    this.#desk.draw.focus({ preventScroll: true }) // the pressed button was out of the page for a moment
  }

  onLeave(): void {
    if (this.isOn || this.hasRest) this.leave()
  }

  /** This recording ends as with Stop, or the words for that box come into this one too. */
  onOther(): void {
    if (this.#state === 'listening') void this.#mic!.stop()
    else if (this.#state === 'asking') this.leave()
  }

  onInput(): void {
    if (this.#spoken === undefined) return
    if (!this.#kept) return this.leave() // the words are the person's now
    this.#spoken = undefined
    this.#desk.below.offerDrop() // the sound stays, for Try again
  }

  dropIt(): void {
    const { box, below, draw } = this.#desk
    const { told } = box.place,
      wasOn = this.isOn
    this.leave()
    const { text, start, end } = box.place
    if (wasOn && told !== text) box.change(text, start, end) // Try again was on, and the app knows the words from before
    draw.focus()
    below.say(['Dropped. Nothing was added.'])
  }

  leave(words = ''): void {
    const { box } = this.#desk
    clearInterval(this.#ticks)
    if (this.#life && box.place.words) box.takeAway()
    this.#life?.abort()
    this.#life = undefined
    this.#go('ready', words)
  }

  async #start(): Promise<void> {
    const { host, ask, box, below } = this.#desk
    const kept = this.#kept,
      { place } = box
    if (!box.open()) return
    host.tellOthers()
    const { signal } = (this.#life = new AbortController())
    this.#go('asking')
    // The browser asks only the first time. After that, the microphone comes at once.
    const slow = setTimeout(() => below.write('Allow the microphone, and then speak.'), 500)
    const mic = await openMicrophone({ maxSeconds: maxMinutes * 60, name: 'speech', signal }).catch(
      (): MicProblem => 'cannot',
    )
    clearTimeout(slow)
    if (signal.aborted) return
    if (typeof mic === 'string') return this.#refuse(problems[mic], kept, place)

    const { recording, give } = promiseSound(signal)
    const words = ask.ask(recording, signal, mic)
    if (!words) return this.leave('Nothing can write your words down now. You can still type.')
    const answered = ask.settle(words, signal) // it can fail while the person still speaks, so it has its listeners at once
    // The first words of the person must be in the pieces. With a slow network, that takes a moment.
    if (ask.begun) await Promise.race([ask.begun, new Promise((done) => setTimeout(done, 2000))])
    if (signal.aborted) return

    this.#listen(mic, words, answered, signal)
    const why = await mic.ended
    if (signal.aborted || why === 'dropped') return
    clearInterval(this.#ticks)
    this.#go('working', ends[why])
    box.hear(box.place.words) // in "line", the box is there again
    const got = await mic.stop()
    if (signal.aborted) return
    if (!got.file.size && !box.place.words) return this.leave('We heard nothing. Press Speak to try again, or type.')
    give(got)
    this.#finish(await answered, got, signal)
  }

  /** The microphone did not come. */
  #refuse(problem: string, kept: Recording | undefined, place: Place): void {
    this.leave(problem)
    if (!kept) return
    // there is no new sound, so the old one stays
    this.#desk.box.putBack(place)
    this.#keep(kept, problem)
  }

  /** The person speaks now. */
  #listen(mic: Microphone, words: Given, answered: Promise<Answer>, signal: AbortSignal): void {
    const { ask, below } = this.#desk
    this.#mic = mic
    this.#go('listening', ask.isList(words) ? listensLive : listens)
    void answered.then((answer) => {
      if (!answer && !signal.aborted && this.#state === 'listening') below.write(goesOn)
    })
    this.#ticks = setInterval(() => this.#tick(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 1000 : 100)
    this.#tick() // after the timer, because it can end all of it
  }

  #tick(): void {
    const { box, draw } = this.#desk
    // The app can hide the box or close its dialog. A microphone that nobody sees must not stay on.
    if (!this.#speak.checkVisibility() || !box.find()?.isConnected) return this.leave()
    draw.tick(this.#mic!)
  }

  async again(): Promise<void> {
    const { ask, box } = this.#desk
    const got = this.#kept,
      { place } = box
    if (!got || !box.open()) return
    if (place.words) box.replaceAt(place)
    const { signal } = (this.#life = new AbortController())
    this.#go('working', waits)
    const words = ask.ask(Promise.resolve(got), signal)
    this.#finish(words && (await ask.settle(words, signal, true)), got, signal, place.words)
  }

  #keep(got: Recording, words: string): void {
    this.#kept = got
    this.#desk.below.write(words, 'tryAgain', this.#spoken === undefined ? 'forget' : 'takeOut')
  }

  /** `before` has the words that came before Try again. */
  #finish(answer: Answer, got: Recording, signal: AbortSignal, before = ''): void {
    if (signal.aborted) return // the person dropped it or left, so these words are too late
    const { box } = this.#desk
    box.find()
    if (box.isShut) return this.#finishShut(got, before)
    const isAway = !this.#speak.checkVisibility() // such as a closed dialog: nobody can check the words
    if (isAway) answer = undefined
    this.#putIn(answer)
    if (!answer) {
      box.keepLonger(before)
      this.#life!.abort() // the app can close its line now
    }
    this.#life = undefined
    this.#go('ready')
    const { words } = box.place
    const full = box.tell()
    if (words) this.#spoken = full
    if (answer) this.#askToCheck(answer, got, words, full)
    else this.#keep(got, whyKept(isAway, words))
  }

  /** The app closed the box while the words were on their way. The app can open it again, so the sound stays, and so do the words from before Try again. */
  #finishShut(got: Recording, before: string): void {
    const { box } = this.#desk
    const says = `${shut}, so your words did not go in.`
    box.lift()
    const isThere = !!box.place.words && box.textarea!.value !== box.place.text // the person or the app can have taken them away
    this.leave(says)
    if (before && isThere) {
      box.putBack({ ...box.place, words: before })
      this.#spoken = box.tell()
    }
    this.#keep(got, says)
  }

  /** The last words of the app go in the box. */
  #putIn(answer: Answer): void {
    const { host, box } = this.#desk
    const text = answer?.heard?.text
    if (typeof text === 'string') box.hear(text)
    else if (answer)
      host.warn(
        'got an answer that is not { text }, so its words did not go in. Give answer a promise of { text: "…" }, or a list of them.',
      )
    box.lift()
  }

  /** The app answered, so the person checks the words. With no words, the person hears that. */
  #askToCheck({ heard, isLive }: NonNullable<Answer>, got: Recording, words: string, full: string): void {
    const { box, below } = this.#desk
    if (!words)
      return isLive
        ? this.#keep(got, 'We heard no words.') // the pieces can fail, and the sound is there
        : below.write('We heard no words. Press Speak to try again, or type.')
    const says = checkWords(heard?.unsure)
    below.write(says, 'takeOut')
    const over = full.length - Number(box.writing!.getAttribute('max') || NaN)
    if (over > 0) below.say([...says, ` Characters too many: ${over}.`])
  }

  undo(): void {
    const { box, below } = this.#desk
    const { text, start, end } = box.place
    if (box.textarea!.value !== this.#spoken) return this.leave() // an app changed them, and sent no event
    if (box.isShut) return this.onShut()
    this.leave()
    box.change(text, start, end)
    below.say(['Taken out.'])
  }
}

/** Makes the recordings of one ubc-speak. */
export const makeRecordings = (speak: HTMLElement, desk: Desk): Recordings => new RecordingsOfSpeak(speak, desk)
