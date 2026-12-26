import type { Layout } from '../elements/notes.ts'
import { setWords } from '../language.ts'
import { panel, panelStyles } from './panel.ts'

const words = {
  count: (number: number, all: number) => `Note ${number} of ${all}`,
  before: 'Before',
  next: 'Next note',
  finish: 'Finish',
}

/** One note at a time, in a panel at the bottom of the window. Before and Next go through all of them. */
export const one: Layout = {
  // The list is not in sight, but all of it is on paper. Close is beside the count.
  styles: `${panelStyles}
    @media screen {
      ubc-notes[data-ubc-layout="one"] {
        [data-ubc-number]:not([data-ubc-open]) { display: none }
        .ubc-notes-panel {
          [data-ubc-number] { position: static }
          p:first-child:not(li *) { margin: 0; padding-block: 0.5rem 0.75rem; padding-inline-end: 5rem; font-weight: 700 }
          .ubc-notes-close { position: absolute; inset: 0.75rem var(--_side) auto auto; margin: 0; padding-inline: 0.75rem }
          > div { container-type: inline-size; scroll-padding-block-end: 6rem }
          > div > div { position: sticky; inset-block-end: -1.25rem; display: flex; gap: 0.625rem; margin-block-end: -1.25rem; padding-block: 0.75rem 1.25rem; background: inherit }
          [aria-disabled="true"] { opacity: 0.55; cursor: not-allowed }
          /* Very large text on a phone: the note needs the room, so Close is below it. */
          @container (width < 14rem) {
            p:first-child:not(li *) { padding: 0 }
            .ubc-notes-close { position: static }
            button { padding-inline: 0.5rem; overflow-wrap: normal }
          }
        }
      }
    }
    @media print { ubc-notes[data-ubc-layout="one"] .ubc-notes-panel > div > :not(ul) { display: none } }
  `,
  many: false,
  start(host) {
    const { show, stop } = panel(host)
    const count = document.createElement('p')
    const steps = document.createElement('div')
    let ids: string[] = []
    let at = -1
    const button = (by: number) => {
      const part = document.createElement('button')
      part.type = 'button'
      part.addEventListener('click', () => {
        part.focus() // Safari gives a button no focus when a person clicks it
        const id = ids[at + by]
        if (id !== undefined) {
          host.open(id)
          host.say([words.count(at + by + 1, ids.length)])
        } else if (by > 0) host.close(ids[at])
      })
      steps.append(part)
      return part
    }
    const before = button(-1)
    const next = button(1)
    before.className = 'quiet'
    setWords(before, [words.before])

    return {
      draw(shown) {
        const now = shown.find(({ isOpen }) => isOpen)
        const notes = shown.filter(({ number }) => number)
        ids = notes.map(({ id }) => id)
        at = now ? ids.indexOf(now.id) : -1
        if (at < 0) show(now) // none, or the form
        else {
          setWords(count, [words.count(at + 1, ids.length)])
          setWords(next, [ids[at + 1] === undefined ? words.finish : words.next])
          before.ariaDisabled = at ? null : 'true' // and not `disabled`, which loses the focus
          show(now, count, steps)
        }
        // In the order of the text, for paper.
        const rest = notes.flatMap(({ isOpen, item }) => (isOpen ? [] : item))
        if (rest.some((item, i) => item !== host.list.children[i])) host.list.append(...rest)
      },
      stop,
    }
  },
}
