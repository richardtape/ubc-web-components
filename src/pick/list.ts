// The layout `list` of ubc-pick: the list is always in the page, in a box that scrolls. What is chosen is beside it, or above it in a narrow place.
import { coverOf } from '../answer.ts'
import type { Choice, Layout } from '../elements/pick.ts'
import { setWords } from '../language.ts'

export const styles = `
  .open { container-type: inline-size; contain-intrinsic-inline-size: min(16rem, 80vw) }
  .open .halves { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem 2.5rem; align-items: start; margin-block-start: 1rem }
  .open input { max-inline-size: none; margin-block-end: 0.75rem }
  .open .head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; padding-block-end: 0.25rem } /* a margin would join the one below */
  .open .head button { min-block-size: max(44px, 2.75rem); padding: 0.25rem 0.75rem; font-size: 0.9375rem }
  .open .search { scroll-margin-block-start: 0.75rem }
  .open .count { font-size: 1.125rem; font-weight: 700 }
  .open .chosen { margin-block: 0 } /* the script writes the first one */
  .open .listbox {
    position: relative;
    max-block-size: min(20rem, 60svh); /* a finger beside it, above it or below it scrolls the page */
    overflow: auto;
    overflow-anchor: none; /* another search starts at the top */
    padding: 0.75rem 1rem;
    scroll-padding-block: 1rem;
    border: 2px solid var(--ubc-color-line);
    border-radius: var(--ubc-radius);
  }
  .open .lines { display: flow-root }
  @container (width >= 40rem) {
    .open .head button { display: none }
    .open .halves { grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr) }
    .open .listbox { max-block-size: min(24rem, 60svh) }
  }
`

const make = (name: string, ...inside: Node[]) => {
  const part = document.createElement('div')
  part.className = name
  part.append(...inside)
  return part
}

export const layout: Layout = ({ host, root, title, error, chosen, search, input, nothing, slot, limit }) => {
  const count = document.createElement('p')
  count.className = 'count'
  const lines = make('lines', nothing, slot)
  const region = make('listbox', lines)
  region.role = 'region'
  region.tabIndex = 0 // Safari gives a box that scrolls no place in the order of the Tab key
  // A long list of what is chosen puts the search far down, so a button above it goes there. It has the words of the label.
  const go = document.createElement('button')
  go.type = 'button'
  go.addEventListener('click', () => {
    region.scrollTop = 0
    input.focus({ preventScroll: true })
    search.scrollIntoView({ behavior: 'instant' })
    const cover = coverOf(search)
    if (cover <= 0) return
    // At the end of the page the search can be lower than its margin, so this counts from where it is.
    search.style.scrollMarginBlockStart = `${search.getBoundingClientRect().top + cover + 12}px`
    search.scrollIntoView({ behavior: 'instant' })
    search.style.scrollMarginBlockStart = ''
  })
  const mine = make('mine', make('head', count, go), chosen)
  const find = make('find', search, region)
  const halves = make('halves', mine, find)
  root.append(make('open', title, limit(), error, halves))

  // The styles say whether there are two columns. The order in the page is then what a person sees, for the Tab key and a screen reader.
  const place = () => {
    const isWide = getComputedStyle(halves).gridTemplateColumns.includes(' ')
    if ((halves.firstChild === find) === isWide) return
    find.style.marginBlockStart = ''
    // A part that moves loses the focus, so the other one moves.
    if (mine.contains(root.activeElement) === isWide) halves.prepend(isWide ? find : mine)
    else halves.append(isWide ? mine : find)
  }

  let shown: Choice[] = []
  /** Ends the box in the middle of a line, so a person sees that there is more. A phone shows no scroll bar. */
  const fit = () => {
    const most = parseFloat(getComputedStyle(region).maxBlockSize) // in px
    const start = region.getBoundingClientRect().top - region.scrollTop
    const { top, bottom } = lines.getBoundingClientRect()
    let size = ''
    if (bottom - start + top - start > most) for (const { input } of shown) { // the room above the lines is below them too
      const box = input.getBoundingClientRect()
      const end = (box.top + box.bottom) / 2 - start + region.clientTop
      if (end > most) break
      if (box.height && end > most / 2) size = `${end}px` // at the first line, large words would leave too little
    }
    if (region.style.blockSize !== size) region.style.blockSize = size
  }
  // The title has the width of the element, and no part that this changes is in the title or in the lines.
  const watcher = new ResizeObserver(() => { place(); fit() })
  watcher.observe(title)
  watcher.observe(lines)

  // What is chosen, the limit and an error are above the list, and they grow and shrink. So what a person presses keeps its place.
  // The first event of a press is this one, before the element draws.
  let held: { part: Element; top: number } | undefined
  const hold = (event: Event) => {
    if (held) return // Remove presses the box too, inside its own press
    const [target] = event.composedPath() as [Element]
    const part = target instanceof HTMLInputElement && host.contains(target) ? target : chosen.contains(target) ? chosen : undefined
    if (!part) return
    held = { part, top: part.getBoundingClientRect().top }
    requestAnimationFrame(() => { held = undefined }) // later, the person can scroll
  }
  addEventListener('click', hold, true)

  /** Scrolls the page until the part is where it was. It returns how far it still is from there. */
  const back = (part: Element, top: number) => {
    const moved = () => part.getBoundingClientRect().top - top
    for (let each: Element | null = host; each; each = each.parentElement) each.scrollBy({ top: Math.round(moved()), behavior: 'instant' }) // Safari scrolls by whole pixels
    return moved()
  }

  let last = ''
  return {
    control: input,
    changed() {
      const { length } = host.chosen()
      setWords(count, [`Chosen: ${length}`])
      go.hidden = length < 6
      region.ariaLabel = `List of ${host.getAttribute('unit') || 'choices'}`
      if (!held) return
      const { part, top } = held
      find.style.marginBlockStart = chosen.style.marginBlockStart = ''
      const moved = back(part, top)
      // At the top of the page there is no room to scroll back, and at its end a shorter page has no room for what is chosen.
      // So the list gets the room, or what is chosen, until the next press or the next search.
      if (part === chosen ? Math.abs(moved) <= 1 : moved >= -1) return
      ;(part === chosen && moved < 0 ? chosen : find).style.marginBlockStart = `${Math.abs(moved)}px`
      back(part, top)
    },
    searched(found, typed) {
      shown = found
      const label = input.labels![0]! // its words are new now
      if (go.textContent !== label.textContent) go.replaceChildren(...label.cloneNode(true).childNodes)
      go.lang = label.lang
      if (typed === last) return
      last = typed
      region.scrollTop = 0
      fit()
      if (!find.style.marginBlockStart) return
      const { top } = input.getBoundingClientRect()
      find.style.marginBlockStart = ''
      back(input, top)
    },
    stop() {
      watcher.disconnect()
      removeEventListener('click', hold, true)
    },
  }
}
