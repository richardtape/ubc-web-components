// The question before a dangerous action. What the person said yes to is what the form sends, or the menu asks again.
import { setWords } from '../language.ts'
import type { Ask, Desk } from './desk.ts'
import { make } from './make.ts'
import { listsIn, theirs, wordsOf } from './read.ts'
import { addressOf, dataOf, isGone, sendIt } from './send.ts'

/** Makes the question about this action, with its two buttons. With `again`, it has a place to say why it asks again. */
function makeQuestion(line: HTMLButtonElement, again: boolean) {
  const { asks, note, yes } = line.dataset
  const words = wordsOf(line)
  const [question, more, why, sure, keep] = [
    make('p', ''),
    make('p', ''),
    make('p', 'why'),
    make('button', ''),
    make('button', ''),
  ]
  // Only one menu asks at a time, so one id is enough.
  question.id = 'ubc-menu-asks'
  question.textContent = asks || `${words}?`
  more.id = 'ubc-menu-note'
  more.textContent = note ?? ''
  more.hidden = !note
  why.id = 'ubc-menu-why'
  why.hidden = !again
  sure.type = keep.type = 'button'
  sure.className = 'danger'
  sure.textContent = yes || words
  keep.className = 'quiet'
  // The focus goes to this new button, so a screen reader says all of it, once.
  keep.setAttribute(
    'aria-describedby',
    [why, question, more]
      .filter((part) => !part.hidden)
      .map((part) => part.id)
      .join(' '),
  )
  return { question, more, why, sure, keep }
}

class AskOfMenu implements Ask {
  #menu: HTMLElement
  #desk: Desk
  #ask: HTMLElement | undefined

  constructor(menu: HTMLElement, desk: Desk) {
    this.#menu = menu
    this.#desk = desk
  }

  get isAsking(): boolean {
    return !!this.#ask
  }

  choose(line: HTMLButtonElement): void {
    const { host, parts, opening } = this.#desk
    host.draw() // it can be new
    if (!parts.button) return
    if (!line.form) host.warn('has no form around it, so a yes sends nothing.')
    const action = (line: HTMLButtonElement) =>
      JSON.stringify([this.#menu.getAttribute('about'), line.value, addressOf(line)])
    const before = action(line)
    let isSent = false
    /** The app asked, so the fields can be new: a reason, for example. */
    const go = () => {
      opening.shut()
      if (isSent) return
      const now = this.#lineNow(line)
      if (!now || action(now) !== before) return this.#sentNothing()
      isSent = true
      sendIt(now, host.warn)
    }
    // A dialog of the app gives the focus back to what had it. The line is hidden then, and the button is not.
    if (opening.isOpen) parts.button.focus({ preventScroll: true })
    if (!host.tellAsk({ action: line.value, about: this.#menu.getAttribute('about') ?? '', go })) return opening.shut()
    if (isSent) return
    if (!opening.isOpen) {
      // Enter in a field of the form can press Delete, and the menu can be far away. Below the top edge, a bar of the app can cover it.
      const { top, bottom } = parts.button.getBoundingClientRect()
      parts.button.scrollIntoView({
        block: top < 0 || bottom > innerHeight ? 'center' : 'nearest',
        behavior: 'instant',
      })
      opening.show()
    }
    this.#question(line)
  }

  /** This action, as it is in the page now. An app can write the same list again, so what counts is what a line says and sends, and not which node it is. */
  #lineNow(line: HTMLButtonElement): HTMLButtonElement | undefined {
    if (!isGone(line)) return line
    if (line.isConnected) return // it is there, and nobody can send it
    const nameOf = ({ name, value, formAction }: HTMLButtonElement) => JSON.stringify([name, value, name || formAction])
    return [...this.#desk.parts.panel.querySelectorAll<HTMLButtonElement>('[data-asks]:not(a)')].find(
      (each) => !isGone(each) && nameOf(each) === nameOf(line),
    )
  }

  /** All that the person read, and all that the form sends. An app can use the same parts for another thing while the question shows. */
  #thing = (line: HTMLButtonElement) =>
    JSON.stringify([
      this.#menu.getAttribute('about'),
      wordsOf(line),
      addressOf(line),
      dataOf(line),
      ...['name', 'value', 'data-asks', 'data-note', 'data-yes'].map((name) => line.getAttribute(name)),
    ])

  /** Puts the question in the place of the list. When the thing changed before the yes, it asks `again`, about the thing of now. */
  #question(line: HTMLButtonElement, again = false): void {
    const { parts, opening, slips } = this.#desk
    const { no } = line.dataset
    const [before, form] = [this.#thing(line), line.form]
    const { question, more, why, sure, keep } = makeQuestion(line, again)
    sure.addEventListener('click', () => this.#onYes(line, form, before))
    keep.addEventListener('click', () => opening.shut())
    this.#ask?.remove()
    this.#ask = make('div', 'ask', question, more, why, sure, keep)
    slips.guard(sure)
    for (const list of listsIn(this.#menu, parts.panel)) list.hidden = true
    parts.panel.append(this.#ask)
    setWords(keep, [no ? theirs(this.#menu, no) : 'Keep it'])
    const reason = this.#menu.getAttribute('again')
    if (again) setWords(why, [reason ? theirs(this.#menu, reason) : 'Something changed. Look again before you answer.'])
    keep.focus({ preventScroll: true })
    parts.layout.changed()
  }

  /** The person said yes to `before`, in this form. It looks twice: before the menu closes, and after it. */
  #onYes(line: HTMLButtonElement, form: HTMLFormElement | null, before: string): void {
    const { host, opening } = this.#desk
    const now = this.#lineNow(line)
    if (!now) {
      opening.shut()
      return this.#sentNothing()
    }
    const isSame = () => now.form === form && this.#thing(now) === before
    if (!isSame()) return this.#question(now, true)
    opening.shut()
    if (!isGone(now) && isSame()) return sendIt(now, host.warn)
    // The focus came back to the button, and a script of the app that heard it changed something.
    opening.show()
    this.#question(now, true)
  }

  #sentNothing = () => this.#desk.host.warn('sent nothing, because the action went away or changed after the question.')

  forget(): void {
    this.#ask?.remove()
    this.#ask = undefined
    this.#desk.slips.forget()
    for (const list of listsIn(this.#menu, this.#desk.parts.panel)) list.hidden = false
  }
}

/** Makes what asks for one ubc-menu. */
export const makeAsk = (menu: HTMLElement, desk: Desk): Ask => new AskOfMenu(menu, desk)
