// Where a panel over the page fits beside its button. The layouts of ubc-menu share it.

/** The space between the button and the panel. The focus ring of the button needs 6. */
const gap = 8
/** The space between the panel and the edge of the window. */
const edge = 8
type Side = 'below' | 'above' | 'beside'
/** A part of the window, with the numbers of getBoundingClientRect. */
export type Part = { left: number; top: number; right: number; bottom: number }

/** How long to wait for the answer about a frame, in ms, and in drawings of the screen. A busy page draws late, and its answer is late too. */
const patience = 250
const drawings = 10

/**
 * Tells which part of the window a person sees, and again each time that it changes, until the function that it returns is called.
 * It is the window, or the part that shows when a person zooms with two fingers. An app can also stand in a frame that is higher
 * than the screen, in a page of another site. Then only the browser knows which part shows, and it says so a moment later.
 * In a page with no frame, the first call of `tell` comes before this function returns. `host` is the menu.
 */
export function inSight(tell: (part: Part) => void, host: Element): () => void {
  const root = document.documentElement
  const until = performance.now() + patience
  let drawn = 0
  let ended = false
  let answer: Part | undefined
  let told = ''
  let frame = 0
  let seen: IntersectionObserver | undefined
  // An invisible part, as large as the frame. The page itself can be shorter than its frame, so it cannot say what shows below it.
  // In the top layer, no part around the menu can move it or cut it.
  const probe = document.createElement('div')
  if (window !== window.parent) {
    Object.assign(probe.style, {
      position: 'fixed',
      inset: '0',
      width: 'auto',
      height: 'auto',
      margin: '0',
      border: '0',
      padding: '0',
      visibility: 'hidden',
    })
    probe.popover = 'manual'
    host.shadowRoot!.append(probe)
    probe.showPopover()
    // It answers only when the part crosses a threshold, and a scroll of the outer page often crosses none. But each new question has an answer.
    seen = new IntersectionObserver((all, seen) => {
      if (ended) return // an answer can still be in the line, and would start it again
      const { intersectionRect, isIntersecting } = all.at(-1)!
      if (isIntersecting) answer = intersectionRect
      seen.unobserve(probe)
      seen.observe(probe)
    })
    seen.observe(probe)
  }
  const look = () => {
    frame = requestAnimationFrame(look)
    if (seen && !answer && (drawn++ < drawings || performance.now() < until)) return
    const { offsetLeft = 0, offsetTop = 0, width = Infinity, height = Infinity } = window.visualViewport ?? {}
    const part = {
      left: Math.max(offsetLeft, answer?.left ?? 0),
      top: Math.max(offsetTop, answer?.top ?? 0),
      right: Math.min(root.clientWidth, Math.ceil(offsetLeft + width), answer?.right ?? Infinity),
      bottom: Math.min(root.clientHeight, Math.ceil(offsetTop + height), answer?.bottom ?? Infinity),
    }
    const now = Object.values(part).join()
    if (now === told) return
    told = now
    tell(part)
  }
  look()
  return () => {
    ended = true
    cancelAnimationFrame(frame)
    seen?.disconnect()
    probe.remove()
  }
}

/** Scrolls the panel until this part of it is in sight, with this much space above and below. scrollIntoView could scroll the page too. */
export function reach(panel: Element, part: Element, space: number): void {
  const [at, box] = [part.getBoundingClientRect(), panel.getBoundingClientRect()]
  panel.scrollTop += Math.min(0, at.top - box.top - space) || Math.max(0, at.bottom - box.bottom + space)
}

/**
 * Below the button, or above, or beside, inside the part of the window that a person sees. It follows the button each frame until `stop`. `lost` is called
 * when the button is out of sight. Show the panel first, as a popover. `place` measures it again, after its content changed:
 * the panel stays on its side when it fits there. In a frame, nobody sees the panel until the browser said which part shows. `data-side` on the panel says the side. `stop` takes the styles of the panel away.
 */
export function follow(button: Element, panel: HTMLElement, lost: () => void): { place(): void; stop(): void } {
  let side: Side | undefined
  let size = ''
  let outer = `${outerWidth} ${outerHeight}`
  let again = 0
  let [x, y] = [0, 0]
  let frame = 0
  let sight: Part | undefined
  const { style } = panel
  Object.assign(style, { position: 'absolute', inset: 'auto', margin: '0' })

  const measure = (at: DOMRect, { left, top, right, bottom }: Part) => {
    style.maxHeight = ''
    const { offsetWidth: w, offsetHeight: h } = panel
    const room: Record<Side, number> = {
      below: bottom - at.bottom - gap - edge,
      above: at.top - top - gap - edge,
      beside: Math.max(at.left - left, right - at.right) >= w + gap + edge ? bottom - top - 2 * edge : 0,
    }
    const sides = Object.keys(room) as Side[]
    // When it fits nowhere, it goes where the most room is, and scrolls.
    side = [side, ...sides].find((each) => each && room[each] >= h) ?? sides.sort((a, b) => room[b] - room[a])[0]!
    const height = Math.min(h, room[side])
    style.maxHeight = `${room[side]}px`
    // From the start edge of the button, or to its end edge, in the direction of the page.
    const starts = [at.left, at.right - w]
    if (getComputedStyle(button).direction === 'rtl') starts.reverse()
    const inside = (from: number, first: number, last: number) => Math.max(first + edge, Math.min(from, last - edge))
    x =
      side === 'beside'
        ? at.left - left >= w + gap + edge
          ? at.left - w - gap
          : at.right + gap
        : (starts.find((from) => from >= left + edge && from + w <= right - edge) ?? inside(at.left, left, right - w))
    y =
      side === 'below'
        ? at.bottom + gap
        : side === 'above'
          ? at.top - gap - height
          : inside(at.top, top, bottom - height)
    x -= at.left
    y -= at.top
    panel.dataset.side = side
  }
  const place = (isNew = true) => {
    if (!sight) return
    const at = button.getBoundingClientRect()
    const { clientWidth, clientHeight } = document.documentElement
    const now = `${clientWidth} ${clientHeight}`
    if (now !== size) side = undefined
    if (isNew || now !== size) measure(at, sight)
    size = now
    style.left = `${scrollX + at.left + x}px`
    style.top = `${scrollY + at.top + y}px`
  }
  const loop = () => {
    // A frame does not change with the window around it. The new part in sight comes some drawings later, so it measures until then.
    const now = `${outerWidth} ${outerHeight}`
    if (window !== window.parent && now !== outer) again = drawings
    outer = now
    place(again-- > 0)
    frame = requestAnimationFrame(loop)
  }
  // While the menu is open, only a new size of the window or new content chooses the side again. So a scroll does not make it jump.
  const stop = inSight((part) => {
    sight = part
    style.opacity = ''
  }, button.parentElement!)
  // Not `visibility`: the focus can be in the panel already.
  if (!sight) style.opacity = '0'
  loop()
  // It also sees a button that a table scrolled out of its box, and one that the page around a frame scrolled out of the window.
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
      stop()
      seen.disconnect()
      panel.removeAttribute('style')
    },
  }
}
