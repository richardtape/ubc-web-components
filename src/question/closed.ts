// A question that is closed: sent, marked or too late. It shows what the person answered, and only what the server sent about it.
import { make, makeList, sentenceOf } from './draw.ts'
import { copyOf, fieldsIn, inLanguage, type Part, type Question } from './model.ts'

/** They are there for each look, and what all looks use is here too. */
export const closedStyles = `
  ubc-question .ubc-rows { display: grid; margin-block: 0 var(--ubc-space-3); padding: 0; list-style: none }
  ubc-question .ubc-rows > li { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--ubc-space-1) var(--ubc-space-3); margin: 0; overflow-wrap: anywhere }
  ubc-question .ubc-rows > li > * { min-inline-size: 0 }
  ubc-question .ubc-face [data-mark]:is(.ubc-given, .ubc-none) { margin-inline: 0.125em; padding-inline: 0.375em; border-block-end: 2px solid }
  ubc-question .ubc-none:not([data-mark]) { color: var(--ubc-color-muted) }
  ubc-question .ubc-none { font-style: italic }
  /* A box with an answer has the colour of its mark. */
  ubc-question .ubc-face :is(.ubc-result, .ubc-place):has(> [data-mark="right"]) { border-color: var(--ubc-color-good) }
  ubc-question .ubc-face :is(.ubc-result, .ubc-place):has(> [data-mark="partly"]) { border-color: var(--ubc-color-warn) }
  ubc-question .ubc-face :is(.ubc-result, .ubc-place):has(> [data-mark="wrong"]) { border-color: var(--ubc-color-bad) }
  /* Only for a screen reader. */
  ubc-question .ubc-hear { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%) }
`

/** What the person answered, or our words when they did not. */
function givenOf({ field, choices }: Part): HTMLElement {
  const value = field.value.trim(), choice = choices.find((each) => each.value === value)
  if (value) return make('b', 'ubc-given', ...choice?.words() ?? [value])
  const none = make('span', 'ubc-none', 'No answer')
  none.lang = 'en'
  return none
}

const notesOf = ({ mark, answer }: Part) => [mark, answer].flatMap((each) => each ? [' ', ...inLanguage([copyOf(each)], each)] : [])

/** Draws a row for each line, with the answer of the person, its mark and its `data-answer`. A blank and a number show their sentence first. */
export function drawClosed(question: Question, face: HTMLElement): void {
  const { kind, source, parts } = question
  question.hide(source)
  const inside: HTMLElement[] = []
  let rows: HTMLElement[]
  if (kind === 'order') rows = [...question.placed(), ...question.left()].map((part) =>
    make('li', '', part.field.value ? make('b', 'ubc-number', part.field.value) : givenOf(part), ' ', make('span', '', ...part.words()), ...notesOf(part)))
  else if (kind === 'match') rows = parts.map((part) => make('li', '', make('span', '', ...part.words()), ' ', givenOf(part), ...notesOf(part)))
  else {
    const sentence = sentenceOf(source), fields = fieldsIn(source), blanks = fieldsIn(sentence)
    blanks.forEach((field, i) => {
      const part = parts.find((each) => each.field === fields[i])!, given = givenOf(part)
      // The theme gives the shape and the colour. The words of the mark are only in the rows, so a person hears them once.
      if (kind === 'blank' && part.mark) given.dataset.mark = part.mark.dataset.mark
      field.replaceWith(given)
    })
    inside.push(sentence)
    rows = parts.filter(({ mark, answer }) => mark || answer).map((part) => make('li', '', ...parts.length > 1 ? [make('span', '', `${part.name}:`)] : [], ...notesOf(part)))
  }
  if (rows.length) inside.push(makeList(kind === 'order' ? 'ol' : 'ul', 'ubc-rows', ...rows))
  face.replaceChildren(...inside)
}
