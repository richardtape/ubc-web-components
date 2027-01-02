import type { Setting } from '../base.ts'
import type { Options } from '../content/draw.ts'
import { UbcDrawing } from '../content/drawings/base.ts'
import { faultOfMoleculeLook, isOn, moleculeLookOf, type MoleculeLook } from '../content/settings.ts'
import { blocks, firstStyles } from '../content/styles.ts'

/**
 * A molecule, written in SMILES.
 * @element ubc-molecule
 * @attr {string} name - What a person calls it. Every molecule needs one. Without it, a screen reader says the formula.
 * @attr {string} describe - What the drawing means, in words. A screen reader always says it, also when `caption` leaves it out. So do not write the answer of a question in it.
 * @attr {boolean} brief - It has no list to open, and no caption: for a label, a button or a projector. Write `describe` too. Without it, a screen reader gets the whole list.
 * @attr {"figure"|"board"|"beside"} look - The lines, the size, and where the words stand. With no look, it has the one of `data-molecules` around it, or `figure`. When only `data-molecules` changes, the list in words opens or closes at once.
 * @attr {string} mark - The atoms with a band around them, such as `2-4 7`. The numbers are those of the list in words.
 * @attr {boolean} hydrogens - It draws every hydrogen, when there is room for them.
 * @attr {boolean} stereo - It writes (R), (S), (E) and (Z), on the drawing and in the words. They can be the answer to a question.
 * @attr {boolean} colors - Oxygen, nitrogen and other elements have a colour. The letters stay.
 * @attr {string} caption - What people see beside the drawing: any of `name formula describe`, or `none`. It is all three, and `none` with `brief`.
 * @attr {string} open - The list in words starts open. Write `open="false"` to keep it closed in `beside`.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The browser made the drawing, or the message for a wrong source. A drawing of the server sends none.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The SMILES as text, or what `molecule()` made on the server.
 */
export class UbcMolecule extends UbcDrawing {
  static tag = 'ubc-molecule'
  protected static override kind = 'molecule' as const
  static observedAttributes = [
    'name',
    'describe',
    'brief',
    'look',
    'mark',
    'hydrogens',
    'stereo',
    'colors',
    'caption',
    'open',
  ]
  static switches = ['brief', 'hydrogens', 'stereo', 'colors']
  static styles = firstStyles(blocks.molecule)
  declare name: Setting
  declare describe: Setting
  declare brief: boolean | null | undefined
  declare look: MoleculeLook | null | undefined
  declare mark: Setting
  declare hydrogens: boolean | null | undefined
  declare stereo: boolean | null | undefined
  declare colors: boolean | null | undefined
  declare caption: Setting
  #look: string | undefined

  /** `false` is not the same as nothing: it keeps the list closed in `beside`. So this property writes it. */
  get open(): boolean | null {
    const value = this.getAttribute('open')
    return value === null ? null : isOn(value)
  }
  set open(value: unknown) {
    if (value == null) this.removeAttribute('open')
    else if (this.open !== isOn(value)) this.setAttribute('open', isOn(value) ? '' : 'false')
  }

  protected override settings(): Options {
    return {
      mark: this.getAttribute('mark') ?? '',
      caption: this.getAttribute('caption') ?? '',
      hydrogens: this.isOn('hydrogens'),
      stereo: this.isOn('stereo'),
      colors: this.isOn('colors'),
      ...(this.open !== null && { open: this.open }),
    }
  }

  /** The look opens only a short list. */
  protected override wantsOpen(list: Element): boolean {
    return (
      this.open ??
      (list.matches('.ubc-short') && getComputedStyle(list).getPropertyValue('--_ubc-mol-open').trim() === '1')
    )
  }
  protected override leftOpen(list: Element): boolean {
    return this.open ?? (list.matches('.ubc-short') && moleculeLookOf(this.getAttribute('look')) === 'beside')
  }

  /** A look is only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const written = this.getAttribute('look')
    const look = moleculeLookOf(written)
    const fault = faultOfMoleculeLook(written)
    if (fault) this.warn(fault)
    if (look && look !== written) this.setAttribute('look', look)
    super.render()
    if (this.#look !== undefined && this.#look !== look) this.send('ubc-refit', null)
    this.#look = look
  }
}
