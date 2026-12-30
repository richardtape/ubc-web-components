// The boxes that the element makes in the form of the app, from an answer of the app.
import type { FoundChoice } from '../elements/pick.ts'
import type { Desk, Made } from './desk.ts'
import { make } from './make.ts'
import { lineOf, tidy } from './read.ts'

type Needs = Pick<Desk, 'host' | 'choices'>

/** The groups that an element made from an answer of the app. */
const ours = new WeakSet<Element>()

class MadeOfPick implements Made {
  #pick: HTMLElement
  #desk: Needs
  /** The boxes that the element made from an answer. */
  #made = new Set<HTMLInputElement>()

  constructor(pick: HTMLElement, desk: Needs) {
    this.#pick = pick
    this.#desk = desk
  }

  has(input: HTMLInputElement): boolean {
    return this.#made.has(input)
  }

  add(list: readonly FoundChoice[], isChosen = false): Set<string> {
    const { choices } = this.#desk
    const name = this.#pick.getAttribute('name') || choices.boxes[0]?.name || ''
    const type = choices.isOne ? 'radio' : 'checkbox'
    const place = this.#pick.querySelector(':scope > fieldset') ?? this.#pick
    const groups = new Map(
      [...place.querySelectorAll('fieldset')].map((group) => [
        tidy(group.querySelector(':scope > legend')?.textContent ?? ''),
        group,
      ]),
    )
    const there = new Set(choices.boxes.map((input) => input.value))
    const values = new Set<string>()
    for (const choice of list) {
      const { label, group, note, lang } = choice,
        value = String(choice.value)
      values.add(value)
      if (there.has(value)) continue
      // The browser gives ticks back by the order of the boxes. Ours are not there then, so another person would get the tick.
      const input = Object.assign(make('input', ''), {
        type,
        name,
        value,
        autocomplete: 'off',
        checked: isChosen,
      })
      there.add(value)
      const line = make('label', '', input, new Text(` ${label}`))
      if (note) line.append(' ', Object.assign(make('small', ''), { textContent: note }))
      if (lang) line.lang = lang
      const home = group ? this.#homeOf(group, groups, place) : place
      home.append(line)
      this.#made.add(input)
    }
    choices.forget()
    return values
  }

  /** The group with these words. When the page has none, this makes it. */
  #homeOf(group: string, groups: Map<string, HTMLFieldSetElement>, place: Element): Element {
    const key = tidy(group)
    const old = groups.get(key)
    if (old) return old
    const home = make('fieldset', '', Object.assign(make('legend', ''), { textContent: group }))
    ours.add(home)
    groups.set(key, home)
    place.append(home)
    return home
  }

  clear(): void {
    for (const input of this.#made) {
      if (input.checked || input === this.#desk.host.focused) continue // when the answer does not have it, `Finding.show` moves the focus
      const group = input.closest('fieldset')
      lineOf(input).remove()
      this.#made.delete(input)
      if (group && ours.has(group) && !group.querySelector('input')) group.remove()
    }
    this.#desk.choices.forget()
  }

  // Chrome knows a form by the names of its first two fields, and our boxes are not there when the page comes back. Then the whole
  // form would come back empty. It does not count a box with this attribute.
  bind(): void {
    const form = this.#pick.closest('form')
    for (const input of this.#made) {
      const id = form?.getAttribute('id') || `ubc-form-${Math.random().toString(36).slice(2)}`
      if (!form || (input.form === form && input.getAttribute('form') === id)) continue
      form.setAttribute('id', id)
      input.setAttribute('form', id)
      if (input.form !== form) input.removeAttribute('form') // another part of the page has the same id
    }
  }
}

/** Makes the keeper of our own boxes in one element. */
export const makeMade = (pick: HTMLElement, desk: Needs): Made => new MadeOfPick(pick, desk)
