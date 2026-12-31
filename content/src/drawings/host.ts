// The face of an element for its parts. No part imports the base.
import type { Kind } from '../draw.ts'

/** What a part needs of its element. base.ts makes one for each element. */
export type Host = {
  readonly element: HTMLElement
  readonly kind: Kind
  /** It holds what the script drew, in the shadow root. A drawing of the server stands in the element itself. */
  readonly drawn: HTMLElement
  /** The text to draw. It is empty when the server made the drawing. */
  source(): string
  /** Tells the developer what is wrong, in the console. */
  warn(message: string): void
  /** Tells a stage that the drawing needs more or less space than before: `ubc-refit`. */
  refit(): void
  /** The size of the drawing, or the look around it, can be another one. */
  resized(): void
  /** Whether the list is open when no person touched it. */
  wantsOpen(list: Element): boolean
  /** Whether the server left it open. */
  leftOpen(list: Element): boolean
}
