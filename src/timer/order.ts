// Puts the parts of ubc-timer in their places, for each look. The row always ends with "Hide the time", and it is always the first part of the strip.
import type { Desk, Order } from './desk.ts'
import { controls } from './parts.ts'

/** The end of a sentence, also inside quotation marks or brackets. */
const endMark = /[.!?:…][”’"')\]]*$/

/** Puts these parts in a place, in this order and before the last one of it. What is there already does not move, so it keeps the focus. */
function fill(place: Element, parts: Element[], before: Element | null = null): void {
  let next = before
  for (const part of parts.toReversed()) {
    if (part.parentElement !== place || part.nextElementSibling !== next) place.insertBefore(part, next)
    next = part
  }
}

/** Makes what puts the parts of one timer in their places. */
export function makeOrder(timer: HTMLElement, desk: Pick<Desk, 'host' | 'parts'>): Order {
  const { host, parts } = desk
  /** The strip would be too high with the buttons of the app, so they are below it. */
  let isCompact = false

  /** The parts of a clock and of a line. In a large clock on a page, all of them are in the row. Else the words of the app are below the strip.
   * Its buttons are too, until the button for more time matters: then they are in the strip. They do not leave it under a person who is on
   * one. On a stage they always stay below. */
  function putParts(isOnStage: boolean, isFace: boolean): void {
    const isInStrip =
      !isOnStage &&
      !isFace &&
      !isCompact &&
      timer.querySelector('[data-ubc-more]') !== null &&
      (host.isOn('last') ||
        host.isOn('up') ||
        (parts.controls.parentElement === parts.inStrip && timer.querySelector(':focus') !== null))
    // In a column, the words for the end are in the box of the time, which has room. At a large end they are below it.
    const isInTime = isFace || (host.isOn('tall') && !host.isOn('large'))
    const own = isInStrip ? [parts.texts] : [parts.texts, parts.controls]
    fill(isInTime ? parts.timeLeft : parts.inStrip, isInStrip ? [parts.atEnd, parts.controls] : [parts.atEnd])
    fill(parts.row, isFace ? [parts.timeLeft, ...own] : [parts.timeLeft], parts.button)
    if (!isFace) fill(parts.below, own)
    parts.sentence.remove()
  }

  /** The words of the app are the start of the sentence, or our words stand in place of them. */
  function putSentence(isUsual: boolean): void {
    const { texts, usual, timeLeft, ghost, sentence, atEnd } = parts
    fill(usual, [texts, isUsual ? timeLeft : ghost])
    if (isUsual) ghost.remove()
    else fill(sentence, [usual, timeLeft])
    fill(parts.row, isCompact ? [sentence, atEnd] : [sentence, atEnd, parts.controls], parts.button)
    if (isCompact) fill(parts.below, [parts.controls])
    const last = (texts.assignedElements() as HTMLElement[]).findLast((part) => !part.hidden)
    usual.classList.toggle('apart', last !== undefined && !endMark.test(last.textContent.trim()))
  }

  return {
    /** theme.css hides the parts that are only words while other words stand in the timer. */
    sort() {
      for (const part of timer.children) {
        if (part.slot && part.slot !== 'words') continue
        const isText = !part.matches(controls) && !part.querySelector(controls)
        if (isText === (part.slot === 'words')) continue
        if (isText) part.slot = 'words'
        else part.removeAttribute('slot')
      }
    },
    put({ look, isOnStage, isFace, isUsual }) {
      if (look === 'sentence') putSentence(isUsual)
      else putParts(isOnStage, isFace)
    },
    setCompact(isNow) {
      isCompact = isNow
      parts.strip.classList.toggle('compact', isNow)
    },
  }
}
