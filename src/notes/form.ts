// The form of the app for a new note, with our parts in it. It is never copied and never emptied. When it closes, what the person wrote stays in it.
import { languageOf, setLanguage, setWords } from '../language.ts'
import type { Desk, Form } from './desk.ts'
import { fields, isTypedIn } from './fields.ts'
import { ours } from './find.ts'
import { allow, make, makeButton, makeOurs } from './make.ts'
import { wordsOf } from './split.ts'

/** The parts that the form talks to. */
type Needs = Pick<Desk, 'around' | 'writer'>

class FormOfApp implements Form {
  #desk: Needs
  #form: HTMLFormElement | undefined
  /** It keeps the place of the form in the HTML of the app. */
  #home = document.createComment('')
  #isHome = true

  #head = makeOurs('div', 'ubc-notes-write')
  #unfinished = make('p')
  #about = make('p')
  #quote = make('blockquote')
  #notThere = make('p')
  #later = makeButton(() => this.#desk.writer.shorten(1, 0))
  #earlier = makeButton(() => this.#desk.writer.shorten(0, 1))
  #again = makeButton(() => this.#desk.writer.choose())
  #cancel = makeButton(() => this.#desk.writer.close())

  constructor(desk: Needs) {
    this.#desk = desk
    this.#cancel.setAttribute(ours, '')
    const tools = make('div', this.#notThere, this.#later, this.#earlier, this.#again)
    this.#head.append(this.#unfinished, this.#about, this.#quote, tools)
    desk.around.element.addEventListener('reset', (event) => this.#onReset(event))
  }

  get part(): HTMLFormElement | undefined {
    return this.#form
  }

  isIn(part: EventTarget | null): boolean {
    return !!this.#form?.contains(part as Node)
  }

  isTyped(): boolean {
    return [...this.#form!.elements].some((part) => isTypedIn(part) && part !== this.#field('quote'))
  }

  first(): HTMLElement | undefined {
    const all = [...this.#form!.elements].filter(
      (part): part is HTMLElement => part.checkVisibility() && part.matches(':enabled'),
    )
    return all.find((part) => part.matches(fields)) ?? all[0]
  }

  find(): void {
    const { element } = this.#desk.around
    const form = this.#form
    const found = element.querySelector<HTMLFormElement>(':scope > form[slot="write"]')
    if (found && found !== form) this.#learn(found)
    else if (form && (this.#home.parentNode !== element || (this.#isHome && !element.contains(form))))
      this.#forget() // the app took it away
    else if (form && !element.contains(form)) this.#home.after(form) // the app wrote its text again, and a layout had put the form there
  }

  put(): void {
    const form = this.#form
    if (!form) return
    if (this.#head.parentNode !== form) form.prepend(this.#head)
    if (this.#cancel.parentNode !== form) form.append(this.#cancel)
  }

  drawWords(): void {
    const { around, writer } = this.#desk
    setWords(this.#later, [around.word('startLater')])
    setWords(this.#earlier, [around.word('endEarlier')])
    setWords(this.#again, [around.word('chooseAgain')])
    setWords(this.#cancel, [around.word('cancel')])
    setWords(this.#about, [around.word('about')])
    setWords(this.#unfinished, [around.word('unfinished')])
    this.#unfinished.hidden = !writer.isUnfinished
    setWords(this.#notThere, [around.word('notThere')])
  }

  fill(): void {
    const { anchor, place } = this.#desk.writer
    const input = this.#field('quote')
    for (const part of [input, ...(input.labels ?? [])]) part.hidden = true
    this.#fill('quote', anchor?.quote ?? '')
    for (const name of ['before', 'after', 'at'] as const)
      this.#fill(name, `${anchor?.[name] || (name === 'at' && place ? 0 : '')}`)
  }

  drawNote(): void {
    const { anchor, place, text } = this.#desk.writer
    const { quote } = anchor!
    if (this.#quote.textContent !== quote) this.#quote.textContent = quote
    setLanguage(this.#quote, languageOf(text))
    this.#notThere.hidden = this.#again.hidden = !!place
    this.#later.hidden = this.#earlier.hidden = !place
    const canBeShorter = !!place && wordsOf(quote, languageOf(text)).length > 1
    allow(this.#later, canBeShorter)
    allow(this.#earlier, canBeShorter)
  }

  putBack(): void {
    const form = this.#form
    if (!form) return
    form.style.top = ''
    if (this.#home.nextSibling !== form) this.#home.after(form)
  }

  learnHome(): void {
    this.#isHome = this.#form?.parentNode === this.#desk.around.element
  }

  /** A field of the app with this name, or a hidden one of ours. */
  #field(name: string): HTMLInputElement {
    let input = this.#form!.querySelector<HTMLInputElement>(`[name="${name}"]`)
    if (!input) {
      input = Object.assign(document.createElement('input'), { type: 'hidden', name })
      this.#form!.append(input)
    }
    return input
  }

  #fill(name: string, value: string): void {
    const input = this.#field(name)
    if (input.value === value) return
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true })) // an app can listen
  }

  #learn(found: HTMLFormElement): void {
    this.#forget()
    this.#form = found
    this.#desk.around.element.insertBefore(this.#home, found) // `form.before` can be the field with that name
    found.setAttribute(ours, '')
    // The server sends the form back when it refused the note. The browser can put words in it too, when a person loads the page again.
    const { value } = this.#field('quote')
    if (!value.trim()) return
    const [before, after] = ['before', 'after'].map(
      (name) => found.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value,
    )
    this.#desk.writer.restore({ quote: value, before, after, at: parseInt(this.#field('at').value) })
  }

  #forget(): void {
    this.#form?.remove()
    this.#home.remove()
    this.#form = undefined
    this.#desk.writer.forget()
  }

  /** An app that sends with a script empties its form when its server has the note. */
  #onReset(event: Event): void {
    const { around, writer } = this.#desk
    const form = this.#form
    if (!form || event.target !== form) return
    setTimeout(() => {
      if (event.defaultPrevented || form !== this.#form) return // the app can take the form away in that time
      writer.closeAfterReset(form.contains(around.focused()))
    })
  }
}

/** Makes the part that owns the form of one element. */
export const makeForm = (desk: Needs): Form => new FormOfApp(desk)
