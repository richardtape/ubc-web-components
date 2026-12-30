// The turn of a number: the field of the page, large. A unit from a list is a row of choices.
import { writeNumber } from '../number.ts'
import { make } from './draw.ts'
import type { Part } from './model.ts'
import type { Turns } from './turns-go.ts'
import { picks, picksOf, say, turnOf } from './turns-parts.ts'

function chooseUnit(turns: Turns, unit: Part, value: string): void {
  const { question } = turns
  turns.set(new Map([[unit, value]]))
  question.say(() =>
    value
      ? [
          turns.theirs(
            `${question.parts[0]!.field.value} ${unit.choices.find((choice) => choice.value === value)!.name}`,
          ),
        ]
      : ['No unit.'],
  )
}

/** Draws how we read the number, and the choices of the unit. */
export function drawNumber(turns: Turns): HTMLElement[] {
  const { question, reading } = turns,
    { parts } = question
  const written = writeNumber(parts[0]!.field.value),
    unit = parts.find(({ choices }) => choices.length)
  say(reading, ...(written ? ['We read ', turns.theirs(written)] : []))
  if (!unit) return [reading]
  const choices = picksOf(question, unit, (value) => chooseUnit(turns, unit, value))
  return [reading, turnOf([say(make('span', ''), 'Which unit?')], picks(choices, 'ubc-short'))]
}
