// Where a panel over the page fits beside its button. The layouts of ubc-menu share it.

/** The space between the button and the panel. The focus ring of the button needs 6. */
const gap = 8
/** The space between the panel and the edge of the window. */
const edge = 8
type Side = 'below' | 'above' | 'beside'

/**
 * Below the button, or above, or beside, inside the window. It follows the button each frame until `stop`. `lost` is called
 * when the button is out of sight. Show the panel first, as a popover. `place` measures it again, after its content changed:
 * the panel stays on its side when it fits there. `data-side` on the panel says the side. `stop` takes the styles of the panel away.
 */
export function follow(button: Element, panel: HTMLElement, lost: () => void): { place(): void; stop(): void } {
  let side: Side | undefined
  let size = ''
  let [x, y] = [0, 0]
  let frame = 0
  const { style } = panel
  Object.assign(style, { position: 'absolute', inset: 'auto', margin: '0' })

  const measure = (at: DOMRect, wide: number, high: number) => {
    style.maxHeight = ''
    const { offsetWidth: w, offsetHeight: h } = panel
    const room: Record<Side, number> = {
      below: high - at.bottom - gap - edge,
      above: at.top - gap - edge,
      beside: Math.max(at.left, wide - at.right) >= w + gap + edge ? high - 2 * edge : 0,
    }
    const sides = Object.keys(room) as Side[]
    // When it fits nowhere, it goes where the most room is, and scrolls.
    side = [side, ...sides].find((each) => each && room[each] >= h) ?? sides.sort((a, b) => room[b] - room[a])[0]!
    const height = Math.min(h, room[side])
    style.maxHeight = `${room[side]}px`
    // From the start edge of the button, or to its end edge, in the direction of the page.
    const starts = [at.left, at.right - w]
    if (getComputedStyle(button).direction === 'rtl') starts.reverse()
    const inside = (from: number, room: number) => Math.max(edge, Math.min(from, room - edge))
    x = side === 'beside' ? (at.left >= w + gap + edge ? at.left - w - gap : at.right + gap)
      : starts.find((from) => from >= edge && from + w <= wide - edge) ?? inside(at.left, wide - w)
    y = side === 'below' ? at.bottom + gap : side === 'above' ? at.top - gap - height : inside(at.top, high - height)
    x -= at.left
    y -= at.top
    panel.dataset.side = side
  }
  const place = (isNew = true) => {
    const at = button.getBoundingClientRect()
    const { clientWidth, clientHeight } = document.documentElement
    const now = `${clientWidth} ${clientHeight}`
    if (now !== size) side = undefined
    if (isNew || now !== size) measure(at, clientWidth, clientHeight)
    size = now
    style.left = `${scrollX + at.left + x}px`
    style.top = `${scrollY + at.top + y}px`
  }
  const loop = () => {
    place(false)
    frame = requestAnimationFrame(loop)
  }
  loop()
  // It also sees a button that a table scrolled out of its box.
  const seen = new IntersectionObserver((all) => {
    if (all.at(-1)!.isIntersecting) return
    seen.disconnect()
    lost()
  })
  seen.observe(button)
  return {
    place: () => place(),
    stop() {
      cancelAnimationFrame(frame)
      seen.disconnect()
      panel.removeAttribute('style')
    },
  }
}
