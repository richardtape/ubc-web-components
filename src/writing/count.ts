// The count of `max`: how many characters are left, and the problem of a box that has too many.
import { describe, makeNote, setProblem } from '../answer.ts'
import { setText } from '../base.ts'
import type { UbcWriting } from '../elements/writing.ts'
import type { Count, Desk } from './desk.ts'
import { maxOf, textareaOf } from './page.ts'

class CountOfWriting implements Count {
  #writing: UbcWriting
  #desk: Pick<Desk, 'host'>
  readonly part = document.createElement('p')
  #limit = makeNote('span')

  constructor(writing: UbcWriting, desk: Desk) {
    this.#writing = writing
    this.#desk = desk
    this.part.className = 'count'
    this.part.lang = this.#limit.lang = 'en'
    this.#limit.hidden = true // a description can be hidden, and a screen reader still says it
  }

  get isNear(): boolean {
    const max = maxOf(this.#writing)
    return max !== undefined && max - (textareaOf(this.#writing)?.value.length ?? 0) <= Math.max(20, max / 10)
  }

  prepare(textarea: HTMLTextAreaElement): void {
    const writing = this.#writing
    const max = maxOf(writing)
    if (max === undefined) {
      if (writing.hasAttribute('max'))
        this.#desk.host.warn(`has max="${writing.getAttribute('max')}". Write a whole number, such as max="500".`)
      this.#limit.remove()
    } else {
      textarea.removeAttribute('maxlength')
      setText(this.#limit, `At most ${max.toLocaleString('en')} characters.`)
      if (!writing.contains(this.#limit)) writing.append(this.#limit)
    }
    describe(textarea, this.#limit, max !== undefined)
  }

  write(textarea: HTMLTextAreaElement, max: number | undefined): void {
    if (max === undefined) return setProblem(textarea, '')
    const left = max - textarea.value.length
    const characters = Math.abs(left) === 1 ? 'character' : 'characters'
    setText(this.part, `${Math.abs(left).toLocaleString('en')} ${characters} ${left < 0 ? 'too many' : 'left'}`)
    const near = this.isNear ? 'near' : ''
    this.part.className = `count ${left < 0 ? 'over' : near}`
    setProblem(textarea, left < 0 ? `Shorten this to ${max.toLocaleString('en')} characters or fewer.` : '')
  }
}

/** Makes the count of one ubc-writing. */
export const makeCount = (writing: UbcWriting, desk: Desk): Count => new CountOfWriting(writing, desk)
