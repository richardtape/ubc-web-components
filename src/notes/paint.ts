// Paints the words of the notes in the text. The highlights belong to the page, and all elements of the page share them.
import type { Shown } from '../elements/notes.ts'
import type { Note, Paint, Read } from './desk.ts'
import { ours, type Place } from './find.ts'

class PaintOfNotes implements Paint {
  /** The ranges of this element. Other elements of the page have their words in the same three highlights. */
  #painted: [Highlight, Range][] = []

  draw(notes: readonly Pick<Shown, 'range' | 'isOpen'>[], placed: readonly Note[], read: Read): void {
    if (!CSS.highlights) return // the numbers still show the places
    this.clear()
    for (const { range, isOpen } of notes) this.#paint(isOpen ? 'ubc-note-lit' : 'ubc-note', isOpen ? 2 : 0, range)
    for (const { start, end } of overlaps(placed)) this.#paint('ubc-note-over', 1, read.rangeOf(start, end))
  }

  clear(): void {
    for (const [highlight, range] of this.#painted) highlight.delete(range)
    this.#painted = []
  }

  #paint(name: string, priority: number, range: Range): void {
    let highlight = CSS.highlights.get(name)
    if (!highlight) CSS.highlights.set(name, (highlight = Object.assign(new Highlight(), { priority })))
    for (const each of pieces(range)) {
      highlight.add(each)
      this.#painted.push([highlight, each])
    }
  }
}

/** The places that two notes or more have. The notes are in the order of the text. */
function overlaps(notes: readonly Note[]): Place[] {
  const found: Place[] = []
  let last = 0
  for (const { place } of notes) {
    const { start, end } = place!
    if (start < last) found.push({ start, end: Math.min(end, last) })
    last = Math.max(last, end)
  }
  return found
}

/** A range for each piece of text in this one, without our own parts between them. Paint on a number would hide it. */
function pieces(range: Range): Range[] {
  const found: Range[] = []
  const walker = document.createTreeWalker(
    range.commonAncestorContainer,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    (node) =>
      node instanceof Element && node.hasAttribute(ours) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  )
  for (let node: Node | null = walker.currentNode; node; node = walker.nextNode()) {
    if (!(node instanceof Text) || !range.intersectsNode(node)) continue
    const piece = document.createRange()
    piece.setStart(node, node === range.startContainer ? range.startOffset : 0)
    piece.setEnd(node, node === range.endContainer ? range.endOffset : node.length)
    if (!piece.collapsed) found.push(piece)
  }
  return found
}

/** Makes the paint of one element. */
export const makePaint = (): Paint => new PaintOfNotes()
