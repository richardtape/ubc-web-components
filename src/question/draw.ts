// What the looks and the closed view share to make parts, and to move them.
import { copyOf } from './model.ts'

export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  ...inside: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  part.className = className
  part.append(...inside)
  return part
}

/** A list with no bullets. Without the role, Safari forgets that it is a list. */
export function makeList(tag: 'ol' | 'ul', className: string, ...lines: HTMLElement[]): HTMLElement {
  const list = make(tag, className, ...lines)
  list.role = 'list'
  return list
}

/** A copy of the sentence that holds the fields, with no marks and no answers. */
export function sentenceOf(source: HTMLElement): HTMLElement {
  const sentence = copyOf(source)
  sentence.hidden = false
  for (const each of sentence.querySelectorAll('[data-mark], [data-answer]')) {
    const before = each.previousSibling // the space between the field and its mark goes too, or it stands before a full stop
    if (before?.nodeType === 3 && !before.textContent!.trim()) before.remove()
    each.remove()
  }
  return sentence
}

/** Brings a part into the window, and moves the page no more than that needs. */
export const show = (part: Element | null | undefined): void =>
  part?.scrollIntoView({ block: 'nearest', behavior: 'instant' })

/** A part that is at its new place already comes there from its old one. `x` and `y` say how far away that is, in px. */
export function glide(part: Element, x: number, y: number, duration: number): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  part.animate({ translate: [`${x}px ${y}px`, '0 0'] }, { duration, easing: 'ease-out' })
}
