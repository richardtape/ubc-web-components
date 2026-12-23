// Puts the tree of markdown.ts in a page, as nodes. Words are text nodes, and never HTML.
import { readBlocks, sourceList, specialFences, tidy, type Mark, type Part, type ProseOptions } from './markdown.ts'

/** These read their source once, when they come into the page. So new words make a new element. */
const isWhole = (tag: string) => [...specialFences.values()].includes(tag)

function toNode(part: Part): Node {
  if (typeof part === 'string') return document.createTextNode(part)
  const element = document.createElement(part.tag)
  for (const [name, value] of Object.entries(part.attrs ?? {})) element.setAttribute(name, value)
  for (const kid of part.kids) element.append(toNode(kid))
  return element
}

/** Changes the children of `parent` from `before` to `after`, from the child at `from` on. It keeps each node that it can, so a selection stays. */
function change(parent: Node, before: Part[], after: Part[], from = 0): void {
  after.forEach((part, i) => {
    const node = parent.childNodes[from + i]
    if (!node) parent.appendChild(toNode(part))
    else if (!keep(node, before[i], part)) parent.replaceChild(toNode(part), node)
  })
  while (parent.childNodes.length > from + after.length) parent.lastChild!.remove()
}

/** Brings a node up to date. It returns false when the page needs a new one. */
function keep(node: ChildNode, before: Part | undefined, after: Part): boolean {
  if (typeof after === 'string') {
    if (node.nodeType !== 3) return false
    const text = node as Text
    if (after.startsWith(text.data)) {
      if (after.length > text.length) text.appendData(after.slice(text.length))
    } else {
      let same = 0
      while (text.data[same] === after[same]) same++
      text.replaceData(same, text.length - same, after.slice(same))
    }
    return true
  }
  if (typeof before !== 'object' || before.tag !== after.tag || node.nodeName.toLowerCase() !== after.tag) return false
  if (JSON.stringify(before.attrs) !== JSON.stringify(after.attrs)) return false
  if (isWhole(after.tag)) return before.kids[0] === after.kids[0]
  change(node, before.kids, after.kids)
  return true
}

/** A text that grows in `into`, which must hold nothing else. It reads only the end again: a block is finished when the one after it has a whole line. */
export class GrowingProse {
  #into: Element
  #options: ProseOptions
  /** The text from the first block that is not finished, the marks before it, and the number of finished blocks. */
  #text = ''
  #marks: Mark[] = []
  #finished = 0
  /** Half of a two-part character, or of the end of a line. */
  #half = ''
  /** What is in the page after the finished blocks. */
  #parts: Part[] = []

  constructor(into: Element, options: ProseOptions) {
    this.#into = into
    this.#options = options
  }

  add(words: string): void {
    const all = this.#half + words
    const size = all.length - (/[\r\ud800-\udbff]$/.test(all) ? 1 : 0)
    this.#text += tidy(all.slice(0, size))
    this.#half = all.slice(size)
  }

  /** Brings the page up to date. With `open`, more words will come. */
  draw(open: boolean): void {
    const marks = [...this.#marks]
    const blocks = readBlocks(open ? this.#text : this.#text + tidy(this.#half), this.#options, open, marks)
    const parts = blocks.map(({ part }) => part)
    if (!open) parts.push(...sourceList(marks, this.#options))
    change(this.#into, this.#parts, parts, this.#finished)
    // A complete text can still get more words, and then a line that shows as words can become a table. So only an open one is finished.
    const count = open && blocks.length ? blocks.length - (this.#text.includes('\n', blocks.at(-1)!.at) ? 1 : 2) : 0
    if (count > 0) {
      this.#marks = marks.slice(0, blocks[count - 1]!.marks)
      this.#text = this.#text.slice(blocks[count]!.at)
      this.#finished += count
      parts.splice(0, count)
    }
    this.#parts = parts
  }
}
