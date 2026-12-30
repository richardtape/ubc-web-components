// The turns of a match. The lines stay in their order, and the one that is open has its partners.
import type { Words } from '../language.ts'
import { make, makeList } from './draw.ts'
import type { Part } from './model.ts'
import { isLocked, lineKey, type Turns } from './turns-go.ts'
import { count, picks, picksOf, rowOf, say, shown, turnOf } from './turns-parts.ts'

/** The words of a line, for its row and for its turn. */
const wordsOf = (part: Part) => shown(part.name, part.words(), 'ubc-words')

/** What a press on a row does, or why the row waits. */
function verbOf(mine: boolean, isAsked: boolean): string {
  if (mine) return 'Change'
  return isAsked ? 'Not answered yet' : 'Choose'
}

/** A line that is not open: its words, and its answer. */
function lineOf(turns: Turns, part: Part): HTMLElement {
  const mine = part.choices.find(({ value }) => value === part.field.value)
  return make(
    'li',
    '',
    rowOf(
      turns,
      `ubc-row${mine ? '' : ' ubc-later'}`,
      part,
      wordsOf(part),
      ' ',
      ...(mine ? [shown(mine.name, mine.words(), 'ubc-given'), ' '] : []),
      ...(isLocked(part) ? [] : [say(make('span', 'ubc-verb'), verbOf(!!mine, turns.question.isAsked))]),
    ),
  )
}

/** The line that is open, with its partners. A partner that another line uses says so, and a press takes it from there. */
function openLineOf(turns: Turns, part: Part, i: number): HTMLElement {
  const { question } = turns
  const userOf = (value: string) =>
    question.shared || !value ? undefined : question.parts.find((each) => each !== part && each.field.value === value)
  const press = (value: string) => {
    const user = userOf(value)
    turns.finish(
      i,
      new Map([...(user ? [[user, ''] as const] : []), [part, value]]),
      user && [' ', turns.theirs(user.name), ' has no answer now.'],
    )
  }
  const note = (value: string): Words => {
    const user = userOf(value)
    if (!user) return []
    // A person does not see the name of a picture, and a long line has no room.
    return user.name.length < 25 && make('i', '', ...user.words()).textContent.trim() === user.name
      ? ['Used for ', turns.theirs(user.name)]
      : ['Used already']
  }
  const isShut = (value: string) => {
    const user = userOf(value)
    return !!user && isLocked(user) // that line keeps its partner
  }
  const line = turnOf(
    [wordsOf(part), ' ', count(question, i + 1)],
    picks(picksOf(question, part, press, note, isShut)),
    make('li', 'ubc-turn'),
  )
  line.dataset.key = lineKey(part)
  return line
}

/** Draws all lines in one list. */
export function drawMatch(turns: Turns): HTMLElement[] {
  const turn = turns.now()
  const lines = turns.question.parts.map((part, i) => (i === turn ? openLineOf(turns, part, i) : lineOf(turns, part)))
  return [makeList('ul', 'ubc-list', ...lines)]
}
