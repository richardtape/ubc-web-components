// What the browser keeps of ubc-pick for Back and for a reload.
import type { Choice, FoundChoice } from '../elements/pick.ts'
import { languageOf } from '../language.ts'
import type { Desk, Kept } from './desk.ts'

type Needs = Pick<Desk, 'host' | 'choices' | 'made' | 'asking'>

/** A box that is not as the HTML says: the person chose it, or took it away. `again`: the element makes it again when the page comes back without it. */
type Changed = FoundChoice & { on: boolean; again: boolean }

class KeptOfPick implements Kept {
  #desk: Needs
  /** The browser keeps this text for Back and for a reload, as it does for a field: what the person chose, and what they took away. It never posts. */
  #internals: ElementInternals
  #kept = ''

  constructor(pick: HTMLElement, desk: Needs) {
    this.#internals = pick.attachInternals()
    this.#desk = desk
  }

  save(choices: readonly Choice[]): void {
    const { asking, made } = this.#desk
    const { isLong } = asking
    const kept = JSON.stringify(
      choices
        .filter(({ input }) => input.checked !== input.defaultChecked)
        .map(
          ({ input, label, group, note }): Changed => ({
            value: input.value,
            label,
            group,
            note,
            lang: languageOf(input),
            on: input.checked,
            again: isLong || made.has(input),
          }),
        ),
    )
    if (kept !== this.#kept) this.#internals.setFormValue(null, (this.#kept = kept))
  }

  /** The browser gave the ticks back already, by the order of the boxes, and the server can write other
   * boxes now. So this sets each box again, by its value. A box that the app closed is as the app wrote it. */
  restore(kept: unknown): void {
    const { host, choices, made } = this.#desk
    const list = JSON.parse(String(kept)) as Changed[]
    const isTaken = choices.isOne && list.some(({ on }) => on)
    for (const input of choices.boxes) {
      const was = input.matches(':disabled') ? undefined : list.find(({ value }) => value === input.value)
      input.checked = was?.on ?? (input.defaultChecked && !isTaken)
    }
    made.add(
      list.filter(({ on, again }) => on && again),
      true,
    ) // the app took the others off its list
    host.changed()
  }
}

/** Makes the memory of one element. */
export const makeKept = (pick: HTMLElement, desk: Needs): Kept => new KeptOfPick(pick, desk)
