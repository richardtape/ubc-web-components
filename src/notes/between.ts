import type { Layout } from '../elements/notes.ts'
import { setWords } from '../language.ts'
import { ours } from './find.ts'

const words = {
  open: 'Open all notes',
  close: 'Close all notes',
  count: (all: number) => (all ? `${all} note${all > 1 ? 's' : ''}` : 'No notes yet'),
}

/** A list can stand in these. In others, such as a paragraph or a heading, the HTML is wrong with a list in it. */
const holders = 'article, blockquote, dd, details, div, dt, figcaption, li, section'
/** With these a new line starts, so the words before them end there. */
const blocks = 'blockquote, details, div, dl, figure, form, h1, h2, h3, h4, h5, h6, ol, p, pre, section, table, ul'

/** The last part of the paragraph that these words are in. A note goes after it. */
function endOf(words: Node, text: HTMLElement): ChildNode {
  let at = words as ChildNode
  for (let up = at.parentElement!; at.parentElement !== text; up = up.parentElement!) {
    const table = up.closest('table')
    if (table && text.contains(table)) at = up = table
    else if (up.matches(holders)) break
    else at = up
  }
  // An <li> can have words with no paragraph around them. The note does not cut them in two.
  const isBlock = (part: Node) => part instanceof Element && part.matches(blocks)
  if (!isBlock(at)) while (at.nextSibling && !isBlock(at.nextSibling)) at = at.nextSibling
  return at
}

/** An open note stands below the paragraph of its words. Several can be open. */
export const between: Layout = {
  styles: `
    ubc-notes[data-ubc-layout="between"] {
      > ol, > ul { display: none } /* it is empty: each note is in the text */
      > div[${ours}] { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0 0 1.25rem; color: var(--ubc-color-muted) }
      /* As wide as a paragraph: a “ch” has the size of the words of the text. */
      ul[${ours}] { max-inline-size: var(--ubc-prose-width, 68ch); margin: 0.5rem 0 1.5rem; padding: 0 }
      p + ul[${ours}] { margin-block-start: -0.25rem }
      ul > [data-ubc-number] { margin-block-end: 0.75rem; scroll-margin-block: 0.5rem; font-size: 1rem; line-height: 1.5 }
    }
    @media (min-width: 24rem) {
      ubc-notes[data-ubc-layout="between"] [data-ubc-open] {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        column-gap: 0.75rem;
        &::before { inset-block-start: 0.625rem }
        > * { grid-column: 1 }
        > .ubc-notes-close { grid-area: 1 / 2 / span 9; align-self: start; margin: 0 }
      }
    }
    @media print {
      ubc-notes[data-ubc-layout="between"] {
        ul[${ours}], [data-ubc-number] { display: block !important; break-inside: avoid }
        > div > button, .ubc-notes-close { display: none }
      }
    }
  `,
  many: true,
  start({ element, text, open, close }) {
    const bar = document.createElement('div')
    const button = document.createElement('button')
    const count = document.createElement('span')
    const lists = new Set<HTMLElement>()
    bar.setAttribute(ours, '')
    button.type = 'button'
    button.className = 'quiet'
    let isAll = false
    button.onclick = () => (isAll ? close() : open())
    bar.append(button, count)
    text.before(bar)
    /** The note that a person opened, until it is drawn. “Open all notes” sends no event, so the page stays where it is. */
    let opened: string | undefined
    const learn = (event: Event) => { opened = (event as CustomEvent<{ id: string }>).detail.id }
    element.addEventListener('ubc-note-open', learn)
    return {
      draw(shown) {
        const notes = shown.filter(({ number }) => number)
        isAll = notes.every(({ isOpen }) => isOpen)
        button.hidden = !notes.length
        setWords(button, [isAll ? words.close : words.open])
        // A note whose words are gone counts too. The element shows it at the end.
        setWords(count, [words.count(notes.length + element.querySelectorAll(`:scope > [${ours}] > ul > li`).length)])

        // A closed note has its place in the text too, so it is there on paper.
        const used = new Map<ChildNode, HTMLElement[]>()
        for (const { item, number, range, isOpen } of shown) {
          const end = endOf(range.endContainer, text)
          item.hidden = !isOpen
          if (number) used.set(end, [...used.get(end) ?? [], item])
          else if (end.nextSibling !== item) end.after(item) // a form, and not an <li>
        }
        const old = new Set(lists)
        for (const [end, items] of used) {
          let list = end.nextSibling as HTMLElement
          if (!lists.has(list)) {
            list = document.createElement('ul')
            list.role = 'list' // Safari forgets it, because the list has no marks
            list.setAttribute(ours, '')
            end.after(list)
            lists.add(list)
          }
          old.delete(list)
          list.hidden = items.every((item) => item.hidden)
          if (items.some((item, i) => list.children[i] !== item)) list.append(...items)
        }
        for (const list of old) {
          list.remove()
          lists.delete(list)
        }
        // The note can be below the window. The page moves only as much as is needed, so the number stays in sight when both fit.
        shown.find(({ id }) => id === opened)?.item.scrollIntoView({ block: 'nearest' })
        opened = undefined
      },
      stop() {
        element.removeEventListener('ubc-note-open', learn)
        bar.remove()
        for (const list of lists) list.remove()
      },
    }
  },
}
