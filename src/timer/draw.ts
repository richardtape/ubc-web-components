// Writes the figures, the words and the line of ubc-timer.
import { setText } from '../base.ts'
import { figures, inWords } from '../clock.ts'
import type { Desk, Drawing } from './desk.ts'
import { buttonOf, endOf, leadOf, saidOf } from './words.ts'

/** Makes what writes the words and figures of one timer. */
export function makeDrawing(desk: Pick<Desk, 'parts' | 'time' | 'news' | 'stage'>): Drawing {
  const { parts } = desk

  /** The words of the app for the end show at the end. Until then they stay only while a person is in them. */
  function showEnd(isUp: boolean): void {
    for (const part of parts.atEnd.assignedElements() as HTMLElement[])
      if (part.hidden === isUp && (isUp || !part.matches(':focus-within'))) part.hidden = !isUp // each write is a change for the stage
  }

  return {
    show(moment) {
      const { look, isOnStage, left, isUp, isHid } = moment
      const { total, whole } = desk.time
      const share = left / whole
      parts.figures.hidden = isUp || isHid
      setText(parts.figures, figures(left))
      parts.figures.ariaLabel = `${inWords(left)} left`
      parts.line.hidden = parts.figures.hidden || !total
      parts.line.style.inlineSize = `${share * 100}%`
      const said = saidOf(moment, desk.news.words)
      const isSentence = look === 'sentence'
      const hasFigures = !parts.figures.hidden
      setText(parts.lead, leadOf(said, isSentence, hasFigures))
      setText(parts.words, endOf(said, isSentence, hasFigures))
      setText(parts.digits, parts.figures.textContent)
      setText(parts.button, buttonOf(isHid))
      if (isOnStage) desk.stage.tellStyles(parts.line.hidden ? 0 : share)
      showEnd(isUp)
      parts.figures.classList.toggle('long', parts.figures.textContent.length > 5)
      return said
    },
  }
}
