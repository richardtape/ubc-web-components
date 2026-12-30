// The turns of an order. The chosen lines have the number that is sent. The turn stands at its place, and the other lines are its choices.
import type { Words } from '../language.ts'
import { make, makeList } from './draw.ts'
import { isLocked, type Part, type Question } from './model.ts'
import { lineKey, type Turns } from './turns-go.ts'
import { canClear, count, pick, pickNone, picks, rowOf, say, shown, turnOf } from './turns-parts.ts'

const nth = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

const placeOf = ({ field }: Part) => +field.value
const freeOf = ({ parts }: Question, taken: number[]) =>
  parts.map((_, i) => i + 1).filter((each) => !taken.includes(each))

/** The order as the fields have it, and the place that the turn asks for. */
type Asked = {
  /** The lines that have a place, in their order. */
  list: Part[]
  /** The lines with no place. */
  left: Part[]
  /** The line that a person changes. */
  opened: Part | undefined
  place: number
  /** How many rows stand above the turn. */
  next: number
}

function askedOf(turns: Turns): Asked {
  const { question } = turns
  const list = question.placed(),
    left = question.left(),
    opened = turns.valueOf(turns.at) ? question.parts[turns.at] : undefined
  // A form with no script, or a draft, can leave a gap. Then that place is asked for first.
  const place = opened ? placeOf(opened) : (freeOf(question, list.map(placeOf))[0] ?? question.parts.length)
  const next = opened ? list.indexOf(opened) : list.filter((part) => placeOf(part) < place).length
  return { list, left, opened, place, next }
}

/** The rows of these lines, or nothing when there are none. */
function rowsOf(turns: Turns, some: Part[]): HTMLElement[] {
  const rows = makeList(
    'ol',
    'ubc-list',
    ...some.map((part) =>
      make(
        'li',
        '',
        rowOf(
          turns,
          'ubc-row',
          part,
          make('b', 'ubc-number', part.field.value),
          ' ',
          shown(part.name, part.words(), 'ubc-words'),
          ...(isLocked(part) ? [] : [' ', say(make('span', 'ubc-verb'), 'Change')]),
        ),
      ),
    ),
  )
  return some.length ? [rows] : []
}

/** Gives a line the place that the turn asks for. The others make room, and we say what else changed. */
function choose(turns: Turns, { list, left, opened, place, next }: Asked, part: Part): void {
  const { question } = turns,
    { parts } = question,
    total = parts.length
  const values = new Map([[part, `${place}`]]),
    others = list.filter((each) => each !== part),
    rest = left.filter((each) => each !== part)
  const more: Words[number][] = []
  // In a whole order, or its first places, the lines from this place on make room. The choices show them in that order.
  const moved = others.toSpliced(next, 0, part)
  if (!opened) {
    const free = freeOf(question, [...list.map(placeOf), place])
    if (rest.length === 1 && free.length === 1) {
      // only one place is left for it
      values.set(rest[0]!, `${free[0]}`)
      more.push(' ', turns.theirs(rest[0]!.name), free[0] === total ? ' is last.' : `, now ${free[0]}.`)
    }
  } else if (
    list.every((each, i) => placeOf(each) === i + 1) &&
    !moved.some((each, i) => isLocked(each) && placeOf(each) !== i + 1)
  ) {
    moved.forEach((each, i) => values.set(each, `${i + 1}`))
    if (part !== opened) more.push(' Other lines moved.')
  } else
    for (const each of others)
      if (placeOf(each) === place && !isLocked(each)) {
        // Else only a line with this place loses it.
        values.set(each, '')
        more.push(' ', turns.theirs(each.name), ' has no place now.')
      }
  turns.go(() => -1, parts.indexOf(part), values, !!opened)
  question.say(() => [turns.theirs(part.name), `, now ${place} of ${total}.`, ...more])
}

function choicesOf(turns: Turns, asked: Asked): HTMLElement[] {
  const { question } = turns,
    { parts } = question,
    { list, left, opened, next } = asked
  const choices = (opened ? [...list.slice(next).filter((part) => !isLocked(part)), ...left] : left).map((part) =>
    pick(
      question,
      lineKey(part),
      part,
      shown(part.name, part.words(), ''),
      () => choose(turns, asked, part),
      opened && part === opened,
      false,
      ...(opened && part !== opened && part.field.value ? [`Now ${part.field.value}`] : []),
    ),
  )
  // A half order cannot be sent, so all places go together.
  if (opened && parts.every((part) => !part.field.value || isLocked(part) || canClear(question, part)))
    choices.push(
      pickNone(question, opened, () => {
        turns.go(() => -1, -1, new Map(parts.map((part) => [part, ''])))
        question.say(() => ['No line has a place now.'])
      }),
    )
  return choices
}

/** Draws the order: the rows, and the turn between them. */
export function drawOrder(turns: Turns): HTMLElement[] {
  const asked = askedOf(turns),
    { list, opened, place, next } = asked
  if (turns.isOver()) return rowsOf(turns, list)
  const choices = choicesOf(turns, asked),
    isNext = !opened && place > 1 && next === list.length
  return [
    ...rowsOf(turns, list.slice(0, next)),
    turnOf(
      [
        say(make('span', ''), `Which comes ${isNext ? 'next' : (nth[place - 1] ?? `in place ${place}`)}?`),
        ' ',
        count(turns.question, place),
      ],
      picks(choices),
    ),
    ...(opened ? [] : rowsOf(turns, list.slice(next))),
  ]
}
