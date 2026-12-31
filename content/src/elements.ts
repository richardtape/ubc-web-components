// The script of a page, built as content.js. It defines the three elements. What they share is in drawings/. It takes only types from draw.ts
// and safe.ts: they are a file of their own, which loads with the first source. A page with only drawings of the server never asks for it.
import { define } from '../../src/base.ts'
import type { Options } from './draw.ts'
import { UbcDrawing } from './drawings/base.ts'
import { holderOf } from './drawings/holder.ts'
import {
  diagramChoiceOf,
  faultOfDiagram,
  faultOfLook,
  faultOfMoleculeLook,
  isOn,
  lookOf,
  moleculeLookOf,
  writtenSwitch,
} from './settings.ts'
import { blocks, firstStyles } from './styles.ts'

/**
 * Maths, written in LaTeX.
 * @element ubc-formula
 * @attr {boolean} block - The maths is on a line of its own.
 * @attr {string} describe - What the maths says, in words.
 * @attr {string} number - The number of the equation, such as 2.2. Write `block` too. A link to `#equation-2.2` finds it. Use each number once.
 * @attr {string} look - Write `lines`, `textbook` or `board`. Write `block` too. With no look, it has the one of `data-formulas` around it, or `lines`.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The LaTeX as text, or what `formula()` made on the server.
 */
export class UbcFormula extends UbcDrawing {
  static tag = 'ubc-formula'
  static kind = 'formula' as const
  static observedAttributes = ['block', 'describe', 'number', 'look']
  static switches = ['block']
  static styles = firstStyles()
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

/**
 * A molecule, written in SMILES.
 * @element ubc-molecule
 * @attr {string} name - What a person calls it. Every molecule needs one.
 * @attr {string} describe - What the drawing means, in words. A screen reader always says it, also when `caption` leaves it out. So do not write the answer of a question in it.
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector.
 * @attr {string} look - Write `figure`, `board` or `beside`. With no look, it has the one of `data-molecules` around it, or `figure`. When only `data-molecules` changes, the list in words opens or closes at once.
 * @attr {string} mark - The atoms with a band around them, such as `2-4 7`. The numbers are those of the list in words.
 * @attr {boolean} hydrogens - It draws every hydrogen.
 * @attr {boolean} stereo - It writes (R), (S), (E) and (Z), on the drawing and in the words. They can be the answer to a question.
 * @attr {boolean} colors - Oxygen, nitrogen and other elements have a colour. The letters stay.
 * @attr {string} caption - What people see beside the drawing: any of `name formula describe`, or `none`. It is all three, and `none` with `brief`.
 * @attr {string} open - The list in words starts open. Write `open="false"` to keep it closed in `beside`.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The SMILES as text, or what `molecule()` made on the server.
 */
export class UbcMolecule extends UbcDrawing {
  static tag = 'ubc-molecule'
  static kind = 'molecule' as const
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

/** Writes an attribute that says on, off, or nothing. The property of a switch cannot say "off": it removes the attribute. */
function write(element: Element, name: string, value: unknown): void {
  if (value == null) return element.removeAttribute(name)
  const words = value === true ? '' : String(value)
  if (element.getAttribute(name) !== words) element.setAttribute(name, words)
}
/** The words of a projector are never smaller, in px. A half is for rounding. */
const leastOnStage = 23.5
/** The words of a drawing that shows. The small signs on a box do not count. */
const wordsOfBoxes = 'svg text:not(.ubc-dia-number *, .ubc-dia-here *, .ubc-dia-alert *, .ubc-dia-sequenceNumber)'

/**
 * A diagram, written in Mermaid.
 * @element ubc-diagram
 * @attr {string} name - What a person calls it. Every diagram needs one. People see it as the caption.
 * @attr {string} describe - What the drawing means, in words.
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector.
 * @attr {string} look - Write `figure`, `key` or `board`. With no look, it has the one of `data-diagrams` around it, or `figure`. `key` opens the list in words.
 * @attr {string} current - The box where the reader is, by its id in the source.
 * @attr {string} direction - The way a flowchart runs, in place of what the source says: `down`, `up`, `right` or `left`.
 * @attr {string} fit - Write `turn` or `scroll`. With `turn`, the default, a flowchart that is too wide runs down the page. With `scroll`, it keeps its form and scrolls.
 * @attr {boolean} open - The list in words starts open. `open="false"` keeps it closed in the look `key`.
 * @attr {boolean} words-first - The words come before the drawing.
 * @attr {boolean} caption - `caption="false"` hides the name that people see. With `brief`, `caption` shows it.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The drawing is there, or the message for a wrong source.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The Mermaid text, or what `diagram()` made on the server. That drawing is finished: later, only `look`, `fit` and `open` change it.
 */
export class UbcDiagram extends UbcDrawing {
  static tag = 'ubc-diagram'
  static kind = 'diagram' as const
  static observedAttributes = [
    'name',
    'describe',
    'brief',
    'look',
    'current',
    'direction',
    'fit',
    'open',
    'words-first',
    'caption',
  ]
  static switches = ['brief', 'words-first']
  static styles = firstStyles(blocks.diagram)
  /** The look and the fit of the last time. */
  #style: string | undefined
  #soon: ReturnType<typeof setTimeout> | undefined

  /** They are not in `switches`, because "off" is not the same as "not written". */
  get open(): boolean | null {
    return writtenSwitch(this.getAttribute('open')) ?? null
  }
  set open(value: boolean | null | undefined) {
    write(this, 'open', value)
  }
  get caption(): boolean | null {
    return writtenSwitch(this.getAttribute('caption')) ?? null
  }
  set caption(value: boolean | null | undefined) {
    write(this, 'caption', value)
  }

  protected override settings(): Options {
    return {
      // `draw` warns for a wrong direction, so it gets what is written.
      direction: (this.getAttribute('direction') ?? '') as NonNullable<Options['direction']>,
      current: this.getAttribute('current') ?? '',
      wordsFirst: this.isOn('words-first'),
      open: this.open!,
      caption: this.caption!, // `draw` reads null as not written
    }
  }

  protected override wantsOpen(list: Element): boolean {
    return this.open ?? getComputedStyle(list).getPropertyValue('--_dia-open').trim() === '1'
  }
  protected override leftOpen(): boolean {
    return this.open ?? diagramChoiceOf('look', this.getAttribute('look')) === 'key'
  }

  /** The look and the fit are only for the styles, so a new one draws nothing again. */
  protected override render(): void {
    const style = (['look', 'fit'] as const)
      .map((name) => {
        const written = this.getAttribute(name)
        const choice = diagramChoiceOf(name, written)
        const fault = faultOfDiagram(name, written)
        if (fault) this.warn(fault)
        if (choice && choice !== written) this.setAttribute(name, choice)
        return choice
      })
      .join()
    super.render()
    if (this.#style !== undefined && this.#style !== style) this.send('ubc-refit', null)
    this.#style = style
  }

  /** On a projector, words that are too small tell the author. It waits, because the stage and the other drawings on it can still change their size. */
  protected override fitted(): void {
    clearTimeout(this.#soon)
    if (holderOf(this, 'ubc-stage')) this.#soon = setTimeout(() => this.#checkWords(), 300)
  }

  #checkWords(): void {
    const view = this.ownerDocument.defaultView
    // In a small window a stage is an ordinary page, with smaller words. The numbers are those of src/elements/stage.ts.
    if (
      !this.isConnected ||
      !view ||
      !holderOf(this, 'ubc-stage')?.matches(':defined') ||
      view.matchMedia('(width < 48rem) or (height < 30rem)').matches
    )
      return
    for (const text of (this.source ? this.shadowRoot : this).querySelectorAll<SVGTextElement>(wordsOfBoxes)) {
      if (!text.getClientRects().length) continue // it is in a drawing for another width
      const { a = 0, b = 0 } = text.getScreenCTM() ?? {}
      if (parseFloat(getComputedStyle(text).fontSize) * Math.hypot(a, b) < leastOnStage)
        return this.warn('has too many boxes for a projector.')
    }
  }
}

define(UbcFormula, UbcMolecule, UbcDiagram)
