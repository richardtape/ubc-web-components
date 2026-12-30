// The turns of the blanks. The sentence stays, and shows which blank is open. Below it are the choices, or one large field.
import { describe } from '../answer.ts'
import { make, sentenceOf } from './draw.ts'
import { copyOf, fieldsIn, isLocked, type Part } from './model.ts'
import { type Turns } from './turns-go.ts'
import { button, picks, picksOf, rowOf, say, turnOf } from './turns-parts.ts'

/** The class of a short field, such as one for a number in a formula. */
const smallClass = ({ field, choices }: Part) => (!choices.length && field.size < 4 ? ' ubc-small' : '')

/** What stands in the sentence for a blank. A press opens its turn. */
function blankOf(turns: Turns, part: Part, i: number): HTMLElement {
  const value = part.field.value.trim(),
    choice = part.choices.find((each) => each.value === value),
    number = turns.question.parts.length > 1 ? `${i + 1}` : '\u00a0'
  const blank = rowOf(
    turns,
    `ubc-blank${smallClass(part)}${value ? '' : ' ubc-empty'}`,
    part,
    value ? make('span', 'ubc-given', ...(choice?.words() ?? [value])) : number,
  )
  if (isLocked(part)) blank.append(make('span', 'ubc-hear', ', ', part.name))
  else if (value) blank.append(make('span', 'ubc-hear', ', ', part.name, ', ', say(make('span', ''), 'change')))
  else blank.ariaLabel = `${part.name}, empty`
  return blank
}

/** A copy of the sentence, with a blank for each field. */
function drawSentence(turns: Turns, turn: number): HTMLElement {
  const { source, parts } = turns.question,
    sentence = sentenceOf(source)
  sentence.classList.add('ubc-sentence')
  fieldsIn(sentence).forEach((field, i) => {
    const blank = blankOf(turns, parts[i]!, i)
    if (i === turn) blank.setAttribute('aria-current', 'true')
    // A full stop stays with its blank.
    const after = field.nextSibling,
      stop = after?.nodeType === 3 && /^[^\s\w]{1,2}(?=\s|$)/.exec(after.textContent!)?.[0]
    if (stop) after.textContent = after.textContent!.slice(stop.length)
    field.replaceWith(stop ? make('span', 'ubc-glue', blank, stop) : blank)
  })
  return sentence
}

/** The large field of a turn. What a person types goes to the field of the page at each letter. */
function makeWriting(turns: Turns, turn: number): NonNullable<Turns['writing']> {
  const { question } = turns,
    part = question.parts[turn]!
  const input = copyOf(part.field) as HTMLInputElement,
    isLast = question.left().every((each) => each === part)
  for (const name of ['name', 'required', 'aria-label']) input.removeAttribute(name)
  input.setAttribute('form', '') // no form posts it, and Enter sends nothing
  input.className = smallClass(part)
  input.dataset.key = 'write'
  input.dataset.field = part.key // new HTML can come while a person types, and this finds the part again
  input.enterKeyHint = isLast ? 'done' : 'next'
  input.oninput = () => {
    turns.stay(turn) // or the first letter would open the next blank
    question.set(new Map([[part, input.value]]))
  }
  const next = say(
    button('', 'next', part, () => turns.finish(turn)),
    isLast ? 'Done' : 'Next',
  )
  return { i: turn, input, turn: turnOf([part.name], make('div', 'ubc-write', input, next), undefined, input) }
}

/** Draws the sentence, and the turn of the blank that is open. */
export function drawBlank(turns: Turns): HTMLElement[] {
  const { question, face } = turns,
    { parts } = question
  const turn = turns.now(),
    sentence = drawSentence(turns, turn)
  if (turn < 0)
    return [sentence, say(make('p', 'ubc-tip'), `Press ${parts.length > 1 ? 'a' : 'the'} word to change it.`)]
  const part = parts[turn]!
  if (part.choices.length) {
    const choices = picksOf(question, part, (value) => turns.finish(turn, new Map([[part, value]])))
    return [sentence, turnOf([part.name], picks(choices, 'ubc-short'))]
  }
  if (turns.writing?.i !== turn || !face.contains(turns.writing.turn)) turns.writing = makeWriting(turns, turn)
  const { input, turn: drawn } = turns.writing
  if (input.value !== part.field.value) input.value = part.field.value
  if (question.error) describe(input, question.error, true)
  else input.removeAttribute('aria-describedby')
  return [sentence, drawn]
}
