// What the kinds of the look "lines" share: a field of ours, the name of a line, and the tie to the error.
import { describe } from '../answer.ts'
import { languageOf } from '../language.ts'
import { make } from './draw.ts'
import type { Part, Question } from './model.ts'

/** A field of ours. No form posts it. `data-field` is the part for which it stands, so the focus finds it again in new HTML. */
export const makeInput = (type: string, part: Part): HTMLInputElement => {
  const input = make('input', '')
  input.type = type
  input.dataset.field = part.key
  input.setAttribute('form', '')
  return input
}
/** The name of a line, in the language of the page. */
export const nameOf = ({ field, name }: Part): { theirs: string; lang: string } => ({
  theirs: name,
  lang: languageOf(field),
})

/** Ties the error to controls that stand for hidden fields. `group` is what is wrong: a radio cannot say so. */
export type Tie = (group: Element, controls: Element[], isWrong: boolean) => void
/** One for each question, because it takes the last error away again. */
export function makeTie(question: Question): Tie {
  let last: HTMLElement | undefined
  return (group: Element, controls: Element[], isWrong: boolean) => {
    const { error } = question
    last = error ?? last
    isWrong &&= !!error
    if (last) for (const each of controls) describe(each, last, isWrong)
    if (isWrong) group.setAttribute('aria-invalid', 'true')
    else group.removeAttribute('aria-invalid')
  }
}
