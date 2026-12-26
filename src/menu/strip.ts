// The layout "strip" of ubc-menu: the actions unfold in the page, below the row or the thing. Nothing floats.
import type { Layout } from '../elements/menu.ts'

export const styles = `
  .ubc-menu-panel[data-layout="strip"] {
    inline-size: auto;
    max-inline-size: none;
    padding: 0;
    border: 0;
    background: none;
    overflow: visible;
    @media (prefers-reduced-motion: no-preference) { animation: ubc-menu-strip 140ms }
    /* In a table that scrolls sideways, they stay in the part in sight. The script gives them its width. */
    > :not([hidden]) {
      container-type: inline-size;
      position: sticky;
      inset-inline-start: 0;
      box-sizing: border-box;
      inline-size: var(--sight);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0 0.5rem;
      max-inline-size: 100%;
      min-block-size: 4rem;
    }
    > .ubc-menu-ask { gap: 0.5rem 0.75rem; padding: 0.5rem 0 }
    li { color: var(--ubc-color-action) }
    li > :is(a, button) { inline-size: auto }
    li > :is(a, button):not([aria-disabled="true"]):hover { background: none; text-decoration: underline 2px; text-underline-offset: 0.25em }
    small { display: inline; margin-inline-start: 0.5em }
    li + li:has(> [data-asks]) { margin: 0; margin-inline-start: 1.5rem; padding: 0; border: 0 }
    /* At the end of the row, over the space that the row makes for it. It is above the names that stay in place. */
    &[data-row] {
      position: absolute;
      inset: auto var(--right, 0) 0 var(--left, 0);
      > * { justify-content: flex-end; padding-inline: max(6px, var(--ubc-table-inset, min(0.75em, 2vw))) }
    }
    tr &:not([data-row]) { /* it cannot leave its cell, so it is an ordinary part of it */
      min-inline-size: 6rem;
      margin-block-start: min(0.625rem, var(--ubc-table-cell-padding, 0.75rem)); /* the button comes out of its line by this much */
      > * { inline-size: auto }
    }
    @container (inline-size < 34rem) {
      li, .ubc-menu-ask > * { flex: 1 0 100% }
      li, li + li:has(> [data-asks]) { margin: 0; border-block-start: 1px solid var(--ubc-color-line) }
      li + li:has(> [data-asks]) { padding-block-start: 0.75rem }
      li > :is(a, button) { inline-size: 100%; padding-inline: 0 }
    }
  }
  /* The thing and its strip are between two lines. */
  ubc-menu[layout="strip"] {
    &::after { position: absolute; inset: -0.5rem 0 0; border-block: 2px solid var(--ubc-color-text); pointer-events: none }
    &:has(> [aria-expanded="true"])::after { content: "" }
    tr &::after { inset: 0 var(--right, 0) 0 var(--left, 0) }
    [data-ubc-stays] & { &::after, > .ubc-menu-panel { z-index: 2 } }
  }
  @keyframes ubc-menu-strip { from { opacity: 0 } }
`

/** The space that stays free at the edge of the window. */
const edge = 16
const isPage = (box: Element) => box === document.scrollingElement
const placeOf = (part: Element) => part.getBoundingClientRect()

/** A part and all that is around it, from the inside. The box of ubc-table is in its shadow root. */
function partsAround(part: Element): Element[] {
  const found: Element[] = []
  for (let each: Element | undefined = part; each; each = each.assignedSlot ?? each.parentElement ?? (each.getRootNode() as ShadowRoot).host) found.push(each)
  return found
}
/** What can scroll around a part, from the nearest to the page. */
function boxesAround(part: Element): Element[] {
  const found: Element[] = []
  for (const each of partsAround(part)) {
    const { overflow, position } = getComputedStyle(each)
    if (isPage(each) || /auto|scroll/.test(overflow)) found.push(each)
    if (position === 'fixed') break // such as a modal dialog: the page behind it does not move it
  }
  return found
}

/** Changes the page. A browser can scroll by itself then, to keep a part below in place, and the pressed button would move. */
function change(near: Element, act: () => void): void {
  const styles = boxesAround(near).map((each) => (each as HTMLElement).style)
  const before = styles.map(({ overflowAnchor }) => overflowAnchor)
  for (const style of styles) style.overflowAnchor = 'none'
  act()
  placeOf(near) // the browser puts all in its place now
  styles.forEach((style, i) => { style.overflowAnchor = before[i]! })
}

/** What the menu writes on a part around it, while it is open. The last one comes back last, or the others would move slowly. */
const names = ['position', 'height', 'paddingBlockEnd', 'transition'] as const
type Kept = { before: string[]; height: number; padding: number }
/** The mark of a part that the menu wrote on. It holds the styles from before, for a copy that the app makes. */
const mark = 'data-ubc-strip'
/** The parts that have a mark now. A part with a mark that is not here is a copy. */
const live = new WeakSet<Element>()

/** No empty style stays. To read it first is needed: Chrome writes it late, and then it would come back. */
const tidy = (part: Element) => { if (part.getAttribute('style') === '') part.removeAttribute('style') }

/** The cells that reach into a row from an earlier one, or go on below it. */
const mergedAt = (row: HTMLTableRowElement) => [...row.parentElement!.querySelectorAll<HTMLTableCellElement>(':scope > tr > [rowspan]')].filter((cell) => {
  const from = (cell.parentElement as HTMLTableRowElement).rowIndex
  return from <= row.rowIndex && lastOf(cell) >= row.rowIndex
})
/** The index of the last row of a cell. 0 in `rowspan` is to the end. */
const lastOf = (cell: HTMLTableCellElement) => {
  const row = cell.parentElement as HTMLTableRowElement
  const end = (row.parentElement!.lastElementChild as HTMLTableRowElement).rowIndex
  return cell.rowSpan ? Math.min(end, row.rowIndex + cell.rowSpan - 1) : end
}

export const layout: Layout = ({ host, button, panel }) => {
  const thingOf = () => host.closest<HTMLElement>('tr, article') ?? host
  // The app copied a thing while its strip was open. The copy is closed, so it gets the styles from before.
  for (const copy of (thingOf().parentNode as ParentNode).querySelectorAll<HTMLElement>(`[${mark}]`)) {
    if (live.has(copy)) continue
    copy.style.cssText = copy.getAttribute(mark)!
    tidy(copy)
    copy.removeAttribute(mark)
  }
  const forget = () => {
    for (const name of ['--sight', '--left', '--right']) host.style.removeProperty(name)
    tidy(host)
  }
  forget()

  let thing: HTMLElement
  let box: Element
  let kept = new Map<HTMLElement, Kept>()
  let isStatic = false
  /** How far the button comes out of its row, when the app has cells with little padding. */
  let out = 0
  /** What the person pressed last, or what had the focus when they pressed a key. */
  let last: EventTarget | undefined
  const hear = (event: Event) => { last = event.composedPath()[0] }
  // In the next frame, because the room changes the size of the box, and the browser then reports a loop.
  const sizes = new ResizeObserver(() => requestAnimationFrame(fit))
  // The app can write new cells, or other styles.
  const changes = new MutationObserver(() => fit())

  function keep(part: HTMLElement): Kept {
    let was = kept.get(part)
    if (!was) {
      const { style } = part
      was = { before: names.map((name) => style[name]), height: placeOf(part).height, padding: parseFloat(getComputedStyle(part).paddingBlockEnd) }
      kept.set(part, was)
      live.add(part)
      part.setAttribute(mark, style.cssText)
    }
    part.style.transition = 'none' // the menu measures at once
    return was
  }

  /** Whether the strip can be as wide as the row, and at its end. If not, it is in the flow of its cell. */
  function isFree(): boolean {
    if (!thing.matches('tr') || (host.closest('td, th') as HTMLTableCellElement).rowSpan !== 1) return false
    // The app can give a position to a part between the row and the strip.
    for (let part = panel.offsetParent; part !== thing; part = panel.offsetParent) {
      if (!(part instanceof HTMLElement) || !thing.contains(part) || part.style.position === 'static' || getComputedStyle(part).position !== 'relative') return false
      keep(part)
      part.style.position = 'static'
    }
    return true
  }

  /** The strip gets the width in sight, and the row gets the height of the strip. */
  const fit = () => change(host, () => {
    if (panel.hidden) return // it closed
    if (isStatic) {
      keep(thing)
      thing.style.position = 'relative'
    }
    host.style.setProperty('--sight', `${box.clientWidth}px`)
    panel.toggleAttribute('data-row', true)
    const isRow = isFree()
    panel.toggleAttribute('data-row', isRow)
    if (isRow) {
      // On a phone, ubc-table shows the row as a block. Then the row itself makes the room.
      const row = getComputedStyle(thing).display === 'table-row' && thing as HTMLTableRowElement
      const parts = new Set<HTMLElement>(row ? row.cells : [thing])
      let [left, right] = [0, 0]
      if (row) {
        const [all, own] = [placeOf(row), placeOf(host.closest('td, th')!)]
        for (const cell of mergedAt(row)) {
          if (lastOf(cell) === row.rowIndex) {
            parts.add(cell)
            continue
          }
          // Its words can be anywhere in it, so the strip is beside it.
          parts.delete(cell)
          const at = placeOf(cell)
          if (at.left < own.left) left = Math.max(left, at.right - all.left)
          else right = Math.max(right, all.right - at.left)
        }
      }
      host.style.setProperty('--left', `${left}px`)
      host.style.setProperty('--right', `${right}px`)
      paint(row)
      const all = row ? [thing, ...parts] : [thing]
      const was = all.map(keep) // all are measured before the first one changes
      const room = panel.offsetHeight + out
      all.forEach((part, i) => {
        if (row && part === row) part.style.height = `${was[i]!.height + room}px` // an app can have rows that are higher than their words
        else part.style.paddingBlockEnd = `${was[i]!.padding + room}px`
      })
    }
    changes.takeRecords() // these changes are ours
  })

  /** A line between two cells would go through the words of the strip, and also the line beside names that stay in place.
   * Then the strip covers it, with the colour that the row shows. */
  function paint(row: HTMLTableRowElement | false) {
    const hasLines = row && (row.closest('[data-ubc-stays]') || [...row.cells].some((cell) => {
      const { borderLeftWidth, borderRightWidth } = getComputedStyle(cell)
      return parseFloat(borderLeftWidth) || parseFloat(borderRightWidth)
    }))
    panel.style.background = hasLines ? `${partsAround(row).map((part) => `linear-gradient(${getComputedStyle(part).backgroundColor} 0 0)`)}, Canvas` : ''
  }

  /** Scrolls just enough to show the strip. The button stays in sight, and for the question its words and the focus. */
  const show = (asks: boolean) => {
    for (const each of boxesAround(panel)) {
      const view = isPage(each) ? { top: 0, bottom: innerHeight } : placeOf(each)
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(each)
      const start = view.top + (parseFloat(scrollPaddingTop) || 0) + edge
      const under = placeOf(panel).bottom - view.bottom + (parseFloat(scrollPaddingBottom) || 0) + edge
      each.scrollBy({
        top: asks ? Math.max(under, Math.min(0, placeOf(panel).top - start)) : Math.max(0, Math.min(under, placeOf(button).top - start)),
        // Only the page moves softly, because the next box must know where the strip is now.
        behavior: isPage(each) && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
      })
    }
  }

  return {
    open() {
      thing = thingOf()
      panel.toggleAttribute('data-row', thing.matches('tr')) // out of the flow, before anything is measured
      box = boxesAround(host)[0] ?? document.documentElement
      isStatic = getComputedStyle(thing).position === 'static'
      out = Math.max(0, placeOf(button).bottom - placeOf(thing).bottom)
      last = undefined
      for (const type of ['click', 'keydown']) addEventListener(type, hear, true)
      fit()
      sizes.observe(panel)
      sizes.observe(box)
      if (thing.matches('tr')) changes.observe(thing.parentElement!, { childList: true, subtree: true })
      changes.observe(thing, { attributeFilter: ['style'], subtree: true })
      show(false)
    },
    changed() {
      fit()
      show(true)
    },
    close() {
      sizes.disconnect()
      changes.disconnect()
      for (const type of ['click', 'keydown']) removeEventListener(type, hear, true)
      // What the person pressed stays under the finger. It can be below the strip, as the button of another menu.
      const still = last instanceof Element && !host.contains(last) ? last : button
      const before = placeOf(still).top
      change(host, () => {
        panel.hidden = true
        for (const name of names) {
          for (const [{ style }, was] of kept) style[name] = was.before[names.indexOf(name)]!
          placeOf(host) // the browser sees each change now, before the transitions of the app are back
        }
      })
      for (const [part] of kept) {
        tidy(part)
        part.removeAttribute(mark)
        live.delete(part)
      }
      kept = new Map()
      forget()
      for (const each of boxesAround(still)) each.scrollBy({ top: placeOf(still).top - before, behavior: 'instant' })
    },
  }
}
