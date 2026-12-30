// The number of the look "lines". The field and its unit are one control, and below it we show how we read a number with a power of ten.
import { describe, makeNote } from '../answer.ts'
import { languageOf } from '../language.ts'
import { writeNumber } from '../number.ts'
import { make } from './draw.ts'
import type { Field, Look, Question } from './model.ts'

/** Puts the words around a field in a part, so they can be a box beside it. That part stays in the page: it holds only words of the page. */
function boxUnits({ parts, source }: Question): void {
  let unit: HTMLElement | undefined
  for (const node of [...source.childNodes] as HTMLElement[]) {
    if (parts.some(({ field }) => node.contains(field))) unit = undefined
    else if (node.className === 'ubc-unit') unit = node
    else if (unit) unit.append(node)
    else if (node.nodeType !== 8 && node.textContent.trim()) {
      node.before((unit = make('span', 'ubc-unit')))
      unit.append(node)
    }
  }
}

/** The notes of each field: its unit, and how we read its number. A new look uses them again, so a field never keeps the id of an old one. */
const notes = new WeakMap<Field, [unit: HTMLElement, reads: HTMLElement]>()

/** The field and its unit are one control, and below it we show how we read a number with a power of ten. */
export const number: Look = (question, face) => {
  const { field, name } = question.parts[0]!
  boxUnits(question)
  const [unit, reads] = notes.get(field) ?? [makeNote('span'), makeNote('p', 'ubc-note')]
  notes.set(field, [unit, reads])
  // A screen reader hears the unit with its field, if the label of the app does not have it.
  unit.hidden = true
  unit.lang = languageOf(question.source)
  unit.textContent = [...question.source.querySelectorAll('.ubc-unit')].map((each) => each.textContent.trim()).join(' ')
  describe(field, unit, !!unit.textContent && !name.includes(unit.textContent))
  reads.lang = 'en'
  face.append(unit, reads)
  let said: string | undefined, waiting: ReturnType<typeof setTimeout> | undefined
  return {
    draw() {
      const written = writeNumber(field.value),
        words = written ? `We read this as ${written}.` : ''
      reads.hidden = !words
      reads.textContent = words
      describe(field, reads, !!words)
      // Not at each key: only when the person stops. An answer that was there already is no news.
      clearTimeout(waiting)
      if (said !== undefined && words && words !== said)
        waiting = setTimeout(() => {
          said = words
          if (reads.closest('.ubc-face') === face && face.isConnected) question.say(() => [words])
        }, 1000)
      said ??= words
    },
    focus(part) {
      part.field.focus()
    },
  }
}
