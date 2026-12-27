// Puts the tree of markdown.ts in a page, as nodes. Words are text nodes, and never HTML.
import { Intake, sizeAgain, type Passed } from './budget.ts'
import { nothingYet, readBlocks, readEnd, specialFences, type ProseOptions, type Progress } from './markdown.ts'
import { ownOf, tidy, type Part } from './part.ts'
import { sourceParts } from './source-list.ts'

/** These read their source once, when they come into the page. So new words make a new element. */
const isWhole = (tag: string) => [...specialFences.values()].includes(tag)

/** The nodes of some parts. An element gets its attributes after its children, because some attributes make each child slow. */
function toNodes(parts: Part[]): DocumentFragment {
  const nodes = document.createDocumentFragment()
  for (const part of parts) {
    if (typeof part === 'string') nodes.append(part)
    else {
      const element = document.createElement(part.tag)
      element.append(toNodes(part.kids))
      for (const [name, value] of Object.entries(part.attrs ?? {})) element.setAttribute(name, value)
      nodes.append(element)
    }
  }
  return nodes
}

/** The nodes that a card shows for one mark: the source, and the place that the mark names. They have no ids.
 * An id or a place that no mark can have gives nothing. */
export const sourceNodes = (id: string, place: number, options: ProseOptions): DocumentFragment => {
  const nodes = document.createDocumentFragment()
  change(nodes, [], sourceParts(id, place, ownOf(options)))
  return nodes
}

/** Changes the children of `parent` from `before` to `after`, from the child at `from` on. It keeps each node that it can, so a selection stays.
 * Only what passed the gate becomes a node. */
export const change = (parent: Node, before: Passed[], after: Passed[], from = 0): void =>
  changeIn(parent, before, after, from)

function changeIn(parent: Node, before: Part[], after: Part[], from = 0): void {
  let node = parent.childNodes[from] ?? null
  let i = 0
  for (; node && i < after.length; i++) {
    const next: ChildNode | null = node.nextSibling
    if (!keep(node, before[i], after[i]!)) node.replaceWith(toNodes([after[i]!]))
    node = next
  }
  while (node) {
    const next: ChildNode | null = node.nextSibling
    node.remove()
    node = next
  }
  if (i < after.length) parent.appendChild(toNodes(after.slice(i)))
}

/** Everything of an element but its children, to compare. Of its direction, only that it has one: that can turn. */
const nameOf = ({ tag, attrs }: Exclude<Part, string>) => JSON.stringify([tag, { ...attrs, dir: !!attrs?.dir }])

/** Brings a node up to date. It returns false when the page needs a new one. */
function keep(node: ChildNode, before: Part | undefined, after: Part): boolean {
  if (typeof after === 'string') {
    if (node.nodeType !== 3) return false
    const text = node as Text
    if (!after.startsWith(text.data)) text.data = after
    else if (after.length > text.length) text.appendData(after.slice(text.length))
    return true
  }
  if (typeof before !== 'object' || node.nodeName.toLowerCase() !== after.tag || nameOf(before) !== nameOf(after))
    return false
  if (isWhole(after.tag)) return before.kids[0] === after.kids[0]
  changeIn(node, before.kids, after.kids)
  // The first letter that arrives can turn a block round.
  const { dir } = after.attrs ?? {}
  if (dir && dir !== before.attrs!.dir) (node as Element).setAttribute('dir', dir)
  return true
}

/** A text that grows in `into`, which must hold nothing else. It reads only the end again: a block is finished when the one after it has a whole line. */
export class GrowingProse {
  #into: Element
  #options: ProseOptions
  /** It counts what comes. */
  #intake = new Intake()
  /** The text from the first block that is not finished on, how much came before it, and the number of finished blocks. */
  #text = ''
  #before = nothingYet()
  #finished = 0
  /** What is in the page after the finished blocks. */
  #parts: Passed[] = []
  /** Our own words about the text, after the last drawing. They are never in `into`: put them outside the text. */
  notes: Passed[] = []

  constructor(into: Element, options: ProseOptions) {
    this.#into = into
    this.#options = options
  }

  add(words: string): void {
    this.#text = this.#intake.add(this.#text, words)
  }

  /** Brings the page up to date. With `open`, more words will come. */
  draw(open: boolean): void {
    const options = ownOf(this.#options)
    const progress: Progress = { marks: [...this.#before.marks], size: sizeAgain(this.#before.size) }
    const blocks = readBlocks(open ? this.#text : this.#text + tidy(this.#intake.half), options, open, progress)
    const { text, notes } = readEnd(progress, options, this.#intake, open)
    const parts = [...blocks.map(({ part }) => part), ...text]
    this.notes = notes
    change(this.#into, this.#parts, parts, this.#finished)
    // A complete text can still get more words, and then a line that shows as words can become a table. So only an open one is finished.
    const lines = this.#text.split('\n')
    const count = open && blocks[0] ? blocks.length - (blocks.at(-1)!.at < lines.length - 1 ? 1 : 2) : 0
    if (count > 0) {
      const { size } = blocks[count - 1]!
      this.#before = { marks: progress.marks.slice(0, size.marks), size }
      this.#text = lines.slice(blocks[count]!.at).join('\n')
      this.#finished += count
      parts.splice(0, count)
    }
    this.#parts = parts
  }
}
