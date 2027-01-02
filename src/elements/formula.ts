import type { Setting } from '../base.ts'
import { UbcDrawing } from '../content/drawings/base.ts'
import { faultOfLook, lookOf, type Look } from '../content/settings.ts'
import { firstStyles } from '../content/styles.ts'

/**
 * Maths, written in LaTeX.
 * @element ubc-formula
 * @attr {boolean} block - The maths is on a line of its own.
 * @attr {string} describe - What the maths says, in words.
 * @attr {string} number - The number of the equation, such as 2.2. Write `block` too. A link to `#equation-2.2` finds it. Use each number once.
 * @attr {"lines"|"textbook"|"board"} look - Where it stands, and how large it is. Write `block` too. With no look, it has the one of `data-formulas` around it, or `lines`.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The browser made the drawing, or the message for a wrong source. A drawing of the server sends none.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The LaTeX as text, or what `formula()` made on the server.
 */
export class UbcFormula extends UbcDrawing {
  static tag = 'ubc-formula'
  protected static override kind = 'formula' as const
  static observedAttributes = ['block', 'describe', 'number', 'look']
  static switches = ['block']
  static styles = firstStyles()
  declare block: boolean | null | undefined
  declare describe: Setting
  declare number: Setting<number>
  declare look: Look | null | undefined
  #look: string | undefined

  /** A look is only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const written = this.getAttribute('look')
    const look = lookOf(written)
    const fault = written && faultOfLook(written, this.isOn('block'))
    if (fault) this.warn(fault)
    if (look && look !== written) this.setAttribute('look', look)
    super.render()
    if (this.#look !== undefined && this.#look !== look) this.send('ubc-refit', null)
    this.#look = look
  }
}
