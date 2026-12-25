// Reads the HTML of a question into what each look needs. The fields of the page hold the answer, and nothing here keeps a copy of it.
import type { Words } from '../language.ts'

export type Field = HTMLInputElement | HTMLSelectElement
export type Kind = 'order' | 'match' | 'blank' | 'number'
/** One answer that a person can choose. `words` gives new copies of the nodes to show, with a formula or a picture. */
export type Choice = { value: string; name: string; words(): Node[] }
/** One field, and what the page says about it. For `order` it is one line, and its value is its place, from "1". */
export type Part = {
  field: Field
  /** Words for errors, buttons and a screen reader. */
  name: string
  /** New copies of the nodes of its label. Empty for a blank and a number. */
  words(): Node[]
  /** Empty when a person types. */
  choices: Choice[]
  /** From the server, in a closed question. */
  mark?: HTMLElement
  answer?: HTMLElement
}
export type Question = {
  kind: Kind
  host: HTMLElement
  fieldset: HTMLElement
  /** The <ol>, <ul> or <p> that holds the fields. */
  source: HTMLElement
  parts: Part[]
  shared: boolean
  /** Sent, marked or too late. Nobody can answer, so the look calls `drawClosed`, or draws its own view. */
  isClosed: boolean
  /** The error shows now. */
  isAsked: boolean
  /** The words of the error, while it shows. A control that stands for a hidden field has its id in `aria-describedby`. */
  error: HTMLElement | undefined
  /** The parts with no answer. */
  left(): Part[]
  /** Writes values and sends `input` and `change` once for each field that changed. Then the look is drawn already. */
  set(values: ReadonlyMap<Part, string>): void
  /** The lines that have a place, in their order. Only for `order`. */
  placed(): Part[]
  say(words: () => Words): void
  /** Tells a stage that the size changed. */
  refit(): void
  /** Hides a part of the page, such as the source. It shows again when the look goes, and in a copy of the element. */
  hide(part: HTMLElement): void
  /** For each part that a look puts outside its face, in the source. It goes with the look, and from a copy of the element.
   * When it holds a field of the page, that field and what is around it stay. */
  own<T extends HTMLElement>(part: T): T
}
/** Makes the look once. `draw` brings it up to date and keeps the focus. `focus` goes to the control of a part that needs an answer. */
export type Look = (question: Question, face: HTMLElement) => { draw(): void; focus(part: Part): void }

/** The fields of the page. A field that a look makes must have `form=""`: then no form posts it, and it is not one of these. */
export const fieldsIn = (part: ParentNode): Field[] => [...part.querySelectorAll<Field>('input, select')]
  .filter((field) => /^(text|number|search|tel|select-one)$/.test(field.type) && !field.matches('[form=""], .ubc-face *'))

/** A copy with no id, because an id is for one element of a page. */
export function copyOf<T extends Element>(part: T): T {
  const copy = part.cloneNode(true) as T
  for (const each of [copy, ...copy.querySelectorAll('[id]')]) each.removeAttribute('id')
  return copy
}

/** New copies of the words in a part, with no field, mark or part of ours. */
function wordsIn(part: Element): Node[] {
  const copy = copyOf(part)
  copy.querySelectorAll('input, select, [data-mark], [data-answer], .ubc-own').forEach((each) => each.remove())
  return [...copy.childNodes]
}

/** The words as text, without these parts. */
function textIn(part: Element, without: string): string {
  const box = document.createElement('i')
  box.append(...wordsIn(part))
  box.querySelectorAll(without).forEach((each) => each.remove())
  return box.textContent!.replace(/\s+/g, ' ').trim()
}

/** Takes away all that a look made in this element, or that a copy of the element has from there. */
export function restore(host: HTMLElement): void {
  for (const each of host.querySelectorAll('.ubc-face')) each.remove()
  for (const each of host.querySelectorAll('.ubc-own')) {
    if (fieldsIn(each).length) each.replaceWith(...each.childNodes)
    else each.remove()
  }
  for (const each of host.querySelectorAll<HTMLElement>('.ubc-hid')) {
    each.hidden = false
    each.classList.remove('ubc-hid')
    if (!each.className) each.removeAttribute('class')
  }
}

/** The words for a number that is a thousand in English and one in French. They use what the person typed. */
export const askAgain = (typed: string): string => {
  const [whole, decimal] = ['$1$2', (_: string, before: string, after: string) => `${before}.${after}`.replace(/\.?0+$/, '')]
    .map((how) => typed.trim().replace(/(\d+),(\d+)/, how as string))
  return `Do you mean ${whole} or ${decimal}? Write it without a comma.`
}

/** What the element gives. */
type Its = Pick<Question, 'say' | 'refit'> & { warn(message: string): void; error(): HTMLElement | undefined }

/** Reads the question, or warns and gives nothing when the HTML has no fields to use. */
export function readQuestion(host: HTMLElement, kind: Kind, shared: boolean, its: Its): Question | undefined {
  const fields = fieldsIn(host)
  const isList = kind === 'order' || kind === 'match'
  const fieldset = host.querySelector('fieldset') ?? host
  const [first] = fields
  let source: HTMLElement | null | undefined = isList ? first?.closest<HTMLElement>('ol, ul') : first?.closest('p') ?? first?.parentElement
  while (source && !fields.every((field) => source!.contains(field))) source = source.parentElement
  if (!source || source === fieldset || !fieldset.contains(source)) {
    its.warn(`needs its fields in one ${isList ? 'list' : '<p>'} in a <fieldset>.`)
    return
  }
  const partners = kind === 'match' ? [...host.querySelectorAll<HTMLElement>('[data-partners] > [data-value]')] : []

  const parts = fields.map((field, i): Part => {
    const holder = isList && field.closest('li'), label = holder ? holder.querySelector('label') ?? holder : field.labels?.[0]
    const given = holder ? holder.dataset.name : field.getAttribute('aria-label')
    // A formula alone gives no name: its text, such as "x2", says little.
    const words = given || (label && textIn(label, 'svg, math') && textIn(label, 'svg'))
    if (holder && !words) its.warn('has a line with no words. Write its name: <li data-name="Graph A">.')
    const options = 'options' in field ? [...field.options] : []
    if (!field.matches(':disabled') && options.length && !options.some(({ value }) => !value))
      its.warn('has a <select> with an answer already. Write <option value="">Choose</option> first.')
    return {
      field,
      name: words || (isList ? `Line ${i + 1}` : kind === 'blank' ? `Blank ${i + 1} of ${fields.length}` : i ? 'Unit' : 'Your number'),
      words: () => holder ? wordsIn(label!) : [],
      choices: options.filter(({ value }) => value).map(({ value, text }) => {
        const drawing = partners.find((each) => each.dataset.value === value)
        return { value, name: text, words: () => drawing ? wordsIn(drawing) : [document.createTextNode(text)] }
      }),
    }
  })
  // A mark stands after its field. A hidden one was in a question that was still open, so nobody sees it.
  let part: Part | undefined
  for (const each of source.querySelectorAll<HTMLElement>('input, select, [data-mark]:not([hidden]), [data-answer]:not([hidden])')) {
    part = parts.find(({ field }) => field === each as Element) ?? part
    if (part && each.dataset.mark !== undefined) part.mark = each
    else if (part && each.dataset.answer !== undefined) part.answer = each
  }

  return {
    kind, host, fieldset, source, parts, shared,
    isClosed: fields.every((field) => field.matches(':disabled')),
    get isAsked() { return !!its.error() },
    get error() { return its.error() },
    left: () => parts.filter(({ field }) => !field.value.trim()),
    placed: () => parts.filter(({ field }) => field.value).sort((a, b) => +a.field.value - +b.field.value),
    set(values) {
      const changed = [...values].filter(([{ field }, value]) => field.value !== value)
      for (const [{ field }, value] of changed) field.value = value
      for (const [{ field }] of changed) for (const name of ['input', 'change']) field.dispatchEvent(new Event(name, { bubbles: true }))
    },
    say: its.say,
    refit: its.refit,
    hide(part) {
      part.hidden = true
      part.classList.add('ubc-hid')
    },
    own(part) {
      part.classList.add('ubc-own')
      return part
    },
  }
}
