// The layout "strip" of ubc-menu: the actions unfold in the page, below the row or the thing. Nothing floats.
import type { Layout } from '../elements/menu.ts'

export const styles = `
  .ubc-menu-panel[data-layout="strip"] {
    inline-size: auto;
    max-inline-size: none;
    padding: 0;
    border: 0;
    border-radius: 0;
    background: none;
    overflow: visible;
    @media (prefers-reduced-motion: no-preference) { animation: ubc-menu-strip 140ms }
    /* In a table that scrolls sideways, they stay in the part in sight. The script gives them its width. */
    > :not([hidden]) {
      container-type: inline-size;
      contain-intrinsic-inline-size: 20rem;
      position: sticky;
      inset-inline-start: 0;
      box-sizing: border-box;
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
      inset: auto 0 0;
      > * { justify-content: flex-end; padding-inline: max(6px, var(--ubc-table-inset, min(0.75em, 2vw))) }
    }
    @container (inline-size < 34rem) {
      li, .ubc-menu-ask > * { flex: 1 0 100% }
      li, li + li:has(> [data-asks]) { margin: 0; border-block-start: 1px solid var(--ubc-color-line) }
      li + li:has(> [data-asks]) { padding-block-start: 1.5rem } /* so "Keep it" comes where Delete was, after two other lines */
      li > :is(a, button) { inline-size: 100%; padding-inline: 0 }
    }
  }
  [data-ubc-stays] ubc-menu[layout="strip"] { &::after, > .ubc-menu-panel { z-index: 2 } > .ubc-menu-panel { background: var(--ubc-color-page) } }
  /* The thing and its strip are between two lines. */
  ubc-menu[layout="strip"]:has(> [aria-expanded="true"])::after { content: ""; position: absolute; inset: -0.5rem 0 0; border-block: 2px solid var(--ubc-color-text); pointer-events: none }
  tr ubc-menu[layout="strip"]:has(> [aria-expanded="true"])::after { inset-block-start: 0 }
  @keyframes ubc-menu-strip { from { opacity: 0 } }
`

/** The space that stays free at the edge of the window. */
const edge = 16
const isPage = (box: Element) => box === document.scrollingElement
const placeOf = (part: Element) => part.getBoundingClientRect()

/** What can scroll around a part, from the nearest to the page. The box of ubc-table is in its shadow root. */
function boxesAround(part: Element): Element[] {
  const found: Element[] = []
  for (let each: Element | undefined = part; each; each = each.assignedSlot ?? each.parentElement ?? (each.getRootNode() as ShadowRoot).host)
    if (isPage(each) || /auto|scroll/.test(getComputedStyle(each).overflow)) found.push(each)
  return found
}

export const layout: Layout = ({ host, button, panel }) => {
  /** What grows with the strip, and how large it was. */
  let growing: { style: CSSStyleDeclaration; name: 'height' | 'paddingBlockEnd'; size: number }[] = []
  /** They give the page back what it had. */
  let undo: (() => void)[] = []
  let box: Element
  /** Where the pressed Delete was. */
  let spot: DOMRect | undefined
  panel.addEventListener('pointerdown', (event) => {
    const line = (event.target as Element).closest('[data-asks]')
    spot = line ? placeOf(line) : undefined
  })
  // In the next frame, because the room changes the size of the box, and the browser then reports a loop.
  const sizes = new ResizeObserver(() => requestAnimationFrame(fit))

  /** The strip gets the width in sight, and the row gets the height of the strip. */
  function fit() {
    if (!undo.length) return // it closed
    for (const part of panel.children) (part as HTMLElement).style.width = `${box.clientWidth}px`
    const { offsetHeight } = panel
    for (const { style, name, size } of growing) style[name] = `${size + offsetHeight}px`
  }
  /** Scrolls just enough to show the strip. The button stays in sight, and for the question its words and the focus. */
  const show = (asks: boolean) => {
    for (const each of boxesAround(panel)) {
      if (each.scrollHeight <= each.clientHeight + 1) continue
      const view = isPage(each) ? { top: 0, bottom: innerHeight } : placeOf(each)
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(each)
      const start = view.top + (parseFloat(scrollPaddingTop) || 0) + edge
      const under = placeOf(panel).bottom - view.bottom + (parseFloat(scrollPaddingBottom) || 0) + edge
      each.scrollBy({
        top: asks ? Math.max(under, Math.min(0, placeOf(panel).top - start)) : Math.max(0, Math.min(under, placeOf(button).top - start)),
        // Only the page moves softly, because the next box must know where the strip is now. The question must know it too.
        behavior: asks || !isPage(each) || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }

  return {
    open() {
      const thing = host.closest<HTMLElement>('tr, article') ?? host
      const isRow = thing.matches('tr')
      const grow = (part: HTMLElement, name: 'height' | 'paddingBlockEnd', size: number) => {
        const { style } = part
        const before = style[name]
        growing.push({ style, name, size })
        undo.push(() => { style[name] = before })
      }
      panel.toggleAttribute('data-row', isRow)
      box = boxesAround(host)[0]!
      if (isRow) {
        // On a phone, ubc-table shows the row as a block. Then the row itself makes the room.
        const isTable = getComputedStyle(thing).display === 'table-row'
        for (const part of isTable ? (thing as HTMLTableRowElement).cells : [thing]) grow(part, 'paddingBlockEnd', parseFloat(getComputedStyle(part).paddingBlockEnd))
        if (isTable) grow(thing, 'height', thing.offsetHeight) // an app can have rows that are higher than their words
      }
      const { position } = thing.style
      undo.push(() => { thing.style.position = position })
      if (getComputedStyle(thing).position === 'static') thing.style.position = 'relative'
      fit()
      sizes.observe(panel)
      sizes.observe(box)
      show(false)
    },
    changed() {
      const yes = panel.querySelector<HTMLElement>('.danger')!
      // Yes is never where Delete was, or a second tap could say it. It goes to the side, and then below.
      for (const isLast of [false, true, true]) {
        fit()
        show(true)
        const at = placeOf(yes)
        if (!spot || at.top >= spot.bottom || at.bottom <= spot.top || at.left >= spot.right || at.right <= spot.left) break
        const isLeft = panel.matches('[data-row]') !== (getComputedStyle(panel).direction === 'rtl')
        if (isLast || at.width > box.clientWidth / 2) yes.style.marginTop = `${parseFloat(yes.style.marginTop || '0') + spot.bottom - at.top}px`
        else if (isLeft) yes.style.marginRight = `${at.right - spot.left}px`
        else yes.style.marginLeft = `${spot.right - at.left}px`
      }
      spot = undefined
    },
    close() {
      sizes.disconnect()
      // What the person pressed stays under the finger. It can be below the strip, as the button of another menu.
      const pressed = window.event?.type === 'click' ? window.event.composedPath()[0] : undefined
      const still = pressed instanceof Element && !host.contains(pressed) ? pressed : button
      const before = placeOf(still).top
      panel.hidden = true
      for (const each of undo) each()
      for (const part of panel.children) part.removeAttribute('style')
      growing = []
      undo = []
      for (const each of boxesAround(still)) each.scrollBy({ top: placeOf(still).top - before, behavior: 'instant' })
    },
  }
}
