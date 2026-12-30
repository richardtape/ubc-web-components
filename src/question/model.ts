// Reads the HTML of a question into what each look needs. The fields of the page hold the answer, and nothing here keeps a copy of it.
import type { Words } from '../language.ts'

export type Field = HTMLInputElement | HTMLSelectElement
export type Kind = 'order' | 'match' | 'blank' | 'number'
/** One answer that a person can choose. `words` gives new copies of the nodes to show, with a formula or a picture. */
export type Choice = { value: string; name: string; words(): Node[] }
/** One field, and what the page says about it. For `order` it is one line, and its value is its place, from "1". */
export type Part = {
  field: Field
  /** Tells this field from the others, also when the app gives a new one in its place. It is the name of the field. For a name that
   * comes again, as `a[]` can, it is `a[] 2`, then `a[] 3`. A control that stands for the field has it in `data-field`. */
  key: string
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
  /** In the order of the page. Only in a number, the field for the number is first, also when its unit stands before it. */
  parts: Part[]
  shared: boolean
  /** Sent, marked or too late. Nobody can answer, so the look calls `drawClosed`, or draws its own view. */
  isClosed: boolean
  /** The error shows now. */
  isAsked: boolean
  /** The words of the error, while it shows. A control that stands for a hidden field has its id in `aria-describedby`. */
  error: HTMLElement | undefined
  /** The parts with no answer. In an open question, a disabled field does not count. */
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
/** Makes the look once. `draw` brings it up to date and keeps the focus. `focus` goes to the control of a part that needs an answer.
 *
 * After new HTML, `focus` also gets the part that had the focus, and that can have an answer. So a control in a face, or a part around it,
 * has `data-field` with the `key` of the part for which it stands: a field to type in, a choice, and a button such as *Change*. */
export type Look = (question: Question, face: HTMLElement) => { draw(): void; focus(part: Part): void }

/** The page can disable one field. It keeps what it has. */
export const isLocked = ({ field }: Part): boolean => field.matches(':disabled')

/** The fields of the page. A field that a look makes must have `form=""`: then no form posts it, and it is not one of these. */
export const fieldsIn = (part: ParentNode): Field[] =>
  [...part.querySelectorAll<Field>('input, select')].filter(
    (field) => /^(text|number|search|tel|select-one)$/.test(field.type) && !field.matches('[form=""], .ubc-face *'),
  )

let copies = 0
/** A copy with new ids, because an id is for one element of a page. What points to them in the copy, such as `fill="url(#sky)"`, points to the new ones. */
export function copyOf<T extends Element>(part: T): T {
  const copy = part.cloneNode(true) as T,
    all = [copy, ...copy.querySelectorAll('*')]
  const ids = new Map(all.filter(({ id }) => id).map(({ id }) => [id, `${id}-ubc-${++copies}`]))
  // A picture can have a style of its own, with `fill: url(#sky)` or `#sky { … }`.
  if (ids.size)
    for (const each of all)
      if (each.localName === 'style')
        each.textContent = each.textContent.replace(/#([\w-]+)/g, (all, id: string) =>
          ids.has(id) ? `#${ids.get(id)}` : all,
        )
  if (ids.size)
    for (const each of all)
      for (const { name, value } of [...each.attributes]) {
        const now =
          /^(id|for|headers|aria-(labelledby|describedby|details|controls|owns|flowto|activedescendant|errormessage))$/.test(
            name,
          )
            ? value.replace(/\S+/g, (id) => ids.get(id) ?? id)
            : value.replace(/^#(.+)$|(url\(["']?#)([^"')]+)/g, (all, link: string, url: string, id: string) =>
                ids.has(link ?? id) ? `${url ?? '#'}${ids.get(link ?? id)}` : all,
              )
        if (now === value) continue
        if (name === 'style')
          (each as HTMLElement).style.cssText = now // a strict policy stops setAttribute here
        else each.setAttribute(name, now)
      }
  return copy
}

/** Our face is outside the source. So nodes from there need the language that the page gave to a part around them. */
export function inLanguage(nodes: Node[], from: Element): Node[] {
  const holder = from.closest<HTMLElement>('[lang]')
  if (!holder || holder.querySelector('fieldset')) return nodes
  const box = document.createElement('span')
  box.lang = holder.lang
  box.append(...nodes)
  return [box]
}

/** New copies of the words in a part, with no field, mark or part of ours. */
function wordsIn(part: Element): Node[] {
  const copy = copyOf(part)
  copy.querySelectorAll('input, select, [data-mark], [data-answer], .ubc-own').forEach((each) => each.remove())
  return inLanguage([...copy.childNodes], part)
}

/** The words as text, without these parts. */
function textIn(part: Element, without: string): string {
  const box = document.createElement('i')
  box.append(...wordsIn(part))
  box.querySelectorAll(without).forEach((each) => each.remove())
  return box.textContent.replace(/\s+/g, ' ').trim()
}

/** Turns off the styles of the drawings that are hidden, or turns them on. A `<style>` in an SVG is for the whole page. So the one of a
 * hidden drawing can win over the one of its copy, and it points to a gradient that is hidden too. Nothing in the HTML changes. */
export function setStyles(host: HTMLElement, isOff: boolean): void {
  for (const { sheet } of host.querySelectorAll<HTMLStyleElement>('.ubc-hid style')) if (sheet) sheet.disabled = isOff
}

/** Takes away all that a look made in this element, or that a copy of the element has from there. */
export function restore(host: HTMLElement): void {
  for (const each of host.querySelectorAll('.ubc-face')) each.remove()
  for (const each of host.querySelectorAll('.ubc-own')) {
    if (fieldsIn(each).length) each.replaceWith(...each.childNodes)
    else each.remove()
  }
  setStyles(host, false)
  for (const each of host.querySelectorAll<HTMLElement>('.ubc-hid')) {
    each.hidden = false
    each.classList.remove('ubc-hid')
    if (!each.className) each.removeAttribute('class')
  }
}

/** The words for a number that is a thousand in English and one in French. They use what the person typed. */
export const askAgain = (typed: string): string => {
  const [whole, decimal] = [
    '$1$2',
    (_: string, before: string, after: string) => `${before}.${after}`.replace(/\.?0+$/, ''),
  ].map((how) => typed.trim().replace(/(\d+),(\d+)/, how as string))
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
  let source: HTMLElement | null | undefined = isList
    ? first?.closest<HTMLElement>('ol, ul')
    : (first?.closest('p') ?? first?.parentElement)
  while (source && !fields.every((field) => source!.contains(field))) source = source.parentElement
  if (!source || source === fieldset || !fieldset.contains(source)) {
    its.warn(`needs its fields in one ${isList ? 'list' : '<p>'} in a <fieldset>.`)
    return
  }
  const number = kind === 'number' && fields.find((field) => field.localName === 'input')
  if (number) fields.sort((a, b) => +(b === number) - +(a === number))
  const partners = kind === 'match' ? [...host.querySelectorAll<HTMLElement>('[data-partners] > [data-value]')] : []

  const names = new Set(fields.map(({ name }) => name)),
    keys = new Set<string>()
  const parts = fields.map((field, i): Part => {
    // A field with no name has its place.
    const own = field.name || `field ${i + 1}`
    let key = own
    // A field that has such a name itself keeps it.
    for (let n = 2; keys.has(key) || (key !== field.name && names.has(key)); n++) key = `${own} ${n}`
    keys.add(key)
    const holder = isList && field.closest('li'),
      label = holder ? (holder.querySelector('label') ?? holder) : field.labels?.[0]
    const given = holder ? holder.dataset.name : field.getAttribute('aria-label')
    // A formula alone gives no name: its text, such as "x2", says little.
    const words = given || (label && textIn(label, 'svg, math') && textIn(label, 'svg'))
    if (holder && !words) its.warn('has a line with no words. Write its name: <li data-name="Graph A">.')
    if (holder && fieldsIn(holder).length > 1) its.warn('has a line with two fields. Write one <select> in each <li>.')
    const options = 'options' in field ? [...field.options] : []
    if (!field.matches(':disabled') && options.length && !options.some(({ value }) => !value))
      its.warn('has a <select> with an answer already. Write <option value="">Choose</option> first.')
    return {
      field,
      key,
      name:
        words ||
        (isList
          ? `Line ${i + 1}`
          : kind === 'blank'
            ? `Blank ${i + 1} of ${fields.length}`
            : i
              ? 'Unit'
              : 'Your number'),
      words: () => (holder ? wordsIn(label!) : []),
      choices: options
        .filter(({ value }) => value)
        .map(({ value, text }) => {
          const drawing = partners.find((each) => each.dataset.value === value)
          return {
            value,
            name: text,
            words: () => (drawing ? wordsIn(drawing) : inLanguage([document.createTextNode(text)], field)),
          }
        }),
    }
  })
  // The line says to which field a mark belongs. In a sentence, it stands after its field. A hidden one was in a question that was still open, so nobody sees it.
  let part = parts[0]!
  for (const each of source.querySelectorAll<HTMLElement>(
    'input, select, [data-mark]:not([hidden]), [data-answer]:not([hidden])',
  )) {
    const line = isList && each.closest('li')
    part = parts.find(({ field }) => (line ? line.contains(field) : field === (each as Element))) ?? part
    if (each.dataset.mark !== undefined) part.mark = each
    else if (each.dataset.answer !== undefined) part.answer = each
  }

  const isClosed = fields.every((field) => field.matches(':disabled'))
  return {
    kind,
    host,
    fieldset,
    source,
    parts,
    shared,
    isClosed,
    get isAsked() {
      return !!its.error()
    },
    get error() {
      return its.error()
    },
    left: () => parts.filter(({ field }) => !field.value.trim() && (isClosed || !field.matches(':disabled'))),
    placed: () => parts.filter(({ field }) => field.value).sort((a, b) => +a.field.value - +b.field.value),
    set(values) {
      const changed = [...values].filter(([{ field }, value]) => field.value !== value)
      for (const [{ field }, value] of changed) field.value = value
      for (const [{ field }] of changed)
        for (const name of ['input', 'change']) field.dispatchEvent(new Event(name, { bubbles: true }))
    },
    say: its.say,
    refit: its.refit,
    hide(part) {
      if (part.matches('.ubc-hid[hidden]')) return // the same again is news for the observers
      part.hidden = true
      part.classList.add('ubc-hid')
      setStyles(host, true)
    },
    own(part) {
      part.classList.add('ubc-own')
      return part
    },
  }
}
