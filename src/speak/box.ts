// The box of ubc-writing: finds it, closes it while the words are on their way, and puts the words in.
import { describe } from '../answer.ts'
import type { Box, Desk } from './desk.ts'
import { findAgain, withWords, type Place } from './place.ts'
import { shut } from './words.ts'

/** What `readonly` says while this element locks the box. When the app closes the box in that time, it says something else, and it stays. */
const ourLock = 'ubc-speak'
const isShut = (box: HTMLTextAreaElement) =>
  box.matches(':disabled') || (box.readOnly && box.getAttribute('readonly') !== ourLock)

/** Changes only what is new, so nothing flickers, and the place of the scroll stays. */
function put(box: HTMLTextAreaElement, text: string): void {
  const old = box.value,
    most = Math.min(old.length, text.length)
  let start = 0,
    end = 0
  while (start < most && old[start] === text[start]) start++
  while (end < most - start && old[old.length - 1 - end] === text[text.length - 1 - end]) end++
  if (old !== text) box.setRangeText(text.slice(start, text.length - end), start, old.length - end)
}

/** Scrolls the box, so that the end of the new words is in view. */
function scrollToCaret(box: HTMLTextAreaElement, full: string, caret: number): void {
  if (caret === full.length) box.scrollTop = box.scrollHeight
  else if (box.scrollHeight > box.clientHeight) {
    // how high is the text until the caret?
    const { height } = box.style
    box.style.height = `${box.offsetHeight}px`
    put(box, full.slice(0, caret))
    const top = box.scrollHeight - box.clientHeight
    put(box, full)
    box.style.height = height
    box.scrollTop = top
  }
}

class BoxOfSpeak implements Box {
  #speak: HTMLElement
  #desk: Desk
  #writing: Element | null = null
  #box: HTMLTextAreaElement | null = null
  /** The person pressed or wrote in this box, so its caret says where the words go. */
  #known: EventTarget | null = null
  #place: Place = { text: '', start: 0, end: 0, words: '', told: '' }

  constructor(speak: HTMLElement, desk: Desk) {
    this.#speak = speak
    this.#desk = desk
  }

  get writing(): Element | null {
    return this.#writing
  }
  get textarea(): HTMLTextAreaElement | null {
    return this.#box
  }
  get place(): Place {
    return this.#place
  }
  get isShut(): boolean {
    return isShut(this.#box!)
  }

  enter(writing: Element | null): void {
    this.#writing = writing
  }

  know(target: EventTarget | null): void {
    this.#known = target
  }

  open(): boolean {
    const { host, draw, recording } = this.#desk
    const box = (this.#box = this.#writing?.querySelector('textarea') ?? null)
    if (!box) {
      host.warn('has no <textarea> beside it in its <ubc-writing>.')
      return false
    }
    if (!draw.hasFocus) draw.focus({ preventScroll: true }) // Safari gives a pressed button no focus
    if (isShut(box)) {
      recording.leave(`${shut}.`)
      return false
    }
    const { value: text, selectionStart: start, selectionEnd: end } = box
    this.#place = { text, start, end, words: '', told: text }
    if (this.#known !== box && !end) this.#place.start = this.#place.end = text.length
    return true
  }

  find(): HTMLTextAreaElement | null {
    const { recording, send } = this.#desk
    const next = recording.isOn && !this.#box?.isConnected && this.#writing?.querySelector('textarea')
    if (next) {
      const { words } = this.#place
      this.#box = next
      if (send.isHeld && !next.readOnly) next.setAttribute('readonly', ourLock)
      this.describe(send.isHeld)
      this.lift()
      this.#place.words = words
      this.#show()
    }
    return this.#box
  }

  lock(isOn: boolean): void {
    const box = this.#box
    if (isOn && !box!.readOnly) box!.setAttribute('readonly', ourLock)
    else if (!isOn && box?.getAttribute('readonly') === ourLock) box.readOnly = false
  }

  describe(isOn: boolean): void {
    if (this.#box) describe(this.#box, this.#desk.below.note, isOn)
  }

  hear(text: string): void {
    const { recording, draw } = this.#desk
    const words = text.replace(/\r\n?/g, '\n').trim()
    const box = this.find()!
    if (!words || recording.state === 'asking' || isShut(box)) return
    this.lift()
    this.#place.words = words
    this.#show()
    if (recording.state === 'listening') draw.draw()
  }

  lift(): void {
    this.#place = findAgain(this.#place, this.#box!)
  }

  replaceAt(place: Place): void {
    this.#place = { ...place, told: this.#box!.value }
    this.lift()
  }

  putBack(place: Place): void {
    this.#place = place
  }

  keepLonger(before: string): void {
    const { words } = this.#place
    if (words && before.length > words.length) this.#place.words = before // the new ones are only a part
  }

  takeAway(): void {
    this.lift()
    this.#place.words = ''
    this.#show()
    this.#box!.setSelectionRange(this.#place.start, this.#place.end) // the next words go there
  }

  tell(): string {
    const { told } = this.#place,
      { full, caret } = withWords(this.#place)
    if (told !== full) this.change(full, caret)
    else if (this.#box!.value !== full) this.#show() // the app knows these words already
    return full
  }

  /** Draws the words in the box. The app hears of it only at the end, so its count does not run. The newest words, Stop and the line below stay in view. */
  #show(): void {
    const { below } = this.#desk
    const box = this.#box!,
      { full, caret } = withWords(this.#place)
    const wasSeen = below.isSeen
    put(box, full)
    this.#writing!.dispatchEvent(new Event('fit'))
    if (!box.clientHeight) return // in "line", nobody sees the box now
    scrollToCaret(box, full, caret)
    if (wasSeen && !below.isSeen) below.scrollTo()
  }

  change(text: string, start: number, end = start): void {
    const box = this.#box!
    const active = (this.#speak.getRootNode() as Document | ShadowRoot).activeElement ?? document.activeElement
    put(box, this.#place.told)
    box.dispatchEvent(new InputEvent('beforeinput', { bubbles: true })) // ubc-writing looks at the draft before a change
    put(box, text)
    this.#place.told = text
    box.setSelectionRange(start, end)
    box.dispatchEvent(new Event('input', { bubbles: true }))
    // The person can be in another field by now. Then the next keys must not come into this box. After a press on a button, Safari
    // has the focus on a part around it, or on the body.
    if (
      !active ||
      active === document.body ||
      active.contains(box) ||
      active.shadowRoot?.contains(box) ||
      this.#writing!.contains(active)
    )
      box.focus()
  }
}

/** Makes the hold of one ubc-speak on its textarea. */
export const makeBox = (speak: HTMLElement, desk: Desk): Box => new BoxOfSpeak(speak, desk)
