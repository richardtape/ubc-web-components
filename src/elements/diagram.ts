import type { Setting } from '../base.ts'
import type { Options } from '../content/draw.ts'
import { UbcDrawing } from '../content/drawings/base.ts'
import { holderOf } from '../content/drawings/holder.ts'
import {
  diagramChoiceOf,
  faultOfDiagram,
  writtenSwitch,
  type DiagramFit,
  type DiagramLook,
  type Direction,
} from '../content/settings.ts'
import { blocks, firstStyles } from '../content/styles.ts'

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
 * @attr {boolean} brief - It has no list to open: for a label, a button or a projector. Write `describe` too. Without it, a screen reader gets the whole list.
 * @attr {"figure"|"key"|"board"} look - How it is painted. With no look, it has the one of `data-diagrams` around it, or `figure`. `key` opens the list in words.
 * @attr {string} current - The box where the reader is, by its id in the source.
 * @attr {"down"|"up"|"right"|"left"} direction - The way a flowchart runs, in place of what the source says.
 * @attr {"turn"|"scroll"} fit - What a wide flowchart does in a narrow place. With `turn`, the default, a flowchart that is too wide runs down the page. With `scroll`, it keeps its form and scrolls.
 * @attr {boolean} open - The list in words starts open. `open="false"` keeps it closed in the look `key`.
 * @attr {boolean} words-first - The words come before the drawing.
 * @attr {boolean} caption - `caption="false"` hides the name that people see. With `brief`, `caption` shows it.
 * @fires {CustomEvent<{ ok: boolean, message?: string }>} ubc-drawn - The browser made the drawing, or the message for a wrong source. A drawing of the server sends none.
 * @fires {CustomEvent<null>} ubc-refit - It needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The Mermaid text, or what `diagram()` made on the server. That drawing is finished: later, only `look`, `fit` and `open` change it.
 */
export class UbcDiagram extends UbcDrawing {
  static tag = 'ubc-diagram'
  protected static override kind = 'diagram' as const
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
  declare name: Setting
  declare describe: Setting
  declare brief: boolean | null | undefined
  declare look: DiagramLook | null | undefined
  declare current: Setting
  declare direction: Direction | null | undefined
  declare fit: DiagramFit | null | undefined
  declare wordsFirst: boolean | null | undefined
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
