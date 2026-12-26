// The layout "card" of ubc-menu: a small list beside the button, over the page, on every screen.
import type { Layout } from '../elements/menu.ts'
import { follow, inSight } from './place.ts'

// When the card is lower than its list, it has a bar at each end. An arrow in it says that more follows, or is above: a cut line
// alone is no sign, because it can look like the end. At its end the bar stays with no arrow. So when a person presses at one
// spot again and again, the last press does not run a line.
export const styles = `
  .ubc-menu-panel[data-layout="card"] {
    inline-size: 17rem;
    box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.2);
    scroll-padding-block: 1.5rem; /* the focus is never behind a bar */
    &[data-more]::before, &[data-more]::after {
      content: "";
      position: sticky;
      inset-block: -0.375rem; /* over the padding of the card */
      display: block;
      block-size: 1.5rem;
      margin: -0.375rem -0.375rem 0;
      background: var(--ubc-color-page);
      font-size: 0.75rem;
      line-height: 1.5rem;
      text-align: center;
      cursor: pointer;
    }
    &[data-more]::after { margin-block: 0 -0.375rem }
    &[data-more~="up"]::before { content: "▲" / "" }
    &[data-more~="down"]::after { content: "▼" / "" }
    .ubc-menu-ask { display: flex; flex-direction: column; box-sizing: border-box }
    .danger { margin-block-start: auto } /* the two buttons are at the end of the card */
    &[data-side="above"] { --ubc-menu-from: 4px }
    /* These win over the styles that place.ts writes, which still sees when the button goes out of sight. */
    &[data-middle] { position: fixed !important; inset: var(--ubc-menu-inset) !important; margin: auto !important; max-block-size: var(--ubc-menu-high) !important }
    @media (prefers-reduced-motion: no-preference) { animation: ubc-menu-card 0.12s }
  }
  @keyframes ubc-menu-card { from { opacity: 0; translate: 0 var(--ubc-menu-from, -4px) } }
`

export const layout: Layout = ({ host, button, panel, close }) => {
  const { dataset, style } = panel
  let following: ReturnType<typeof follow> | undefined
  let stop: (() => void) | undefined
  /** How high the list is on the screen. */
  let high = 0
  /** The size of the window, and of the part that a person sees. */
  let [size, seen] = ['', '']
  let known = ''

  const isOver = () => panel.scrollHeight > panel.clientHeight + 1
  const arrows = () => {
    const { scrollTop, scrollHeight, clientHeight } = panel
    if (dataset.more !== undefined) dataset.more = `${scrollTop > 1 ? 'up' : ''} ${scrollHeight - clientHeight - scrollTop > 1 ? 'down' : ''}`
  }
  const bar = () => parseFloat(getComputedStyle(panel).scrollPaddingTop)
  /** Scrolls the list until this line is between the bars. scrollIntoView could scroll the page too. */
  const show = (line: Element) => {
    const [at, box] = [line.getBoundingClientRect(), panel.getBoundingClientRect()]
    panel.scrollTop += Math.min(0, at.top - box.top - bar()) || Math.max(0, at.bottom - box.bottom + bar())
  }
  const question = () => panel.querySelector<HTMLElement>('.ubc-menu-ask')
  /** Finds the place again, for new content or a new size. */
  const fit = () => {
    if (!following) return
    const { scrollTop } = panel
    const ask = question()
    known = size + (ask ? seen : '')
    delete dataset.more
    delete dataset.middle
    if (ask) ask.style.minHeight = ''
    following.place()
    if (!ask) high = panel.clientHeight
    else if (isOver()) dataset.middle = '' // a person must see the whole question, so there it may cover the button
    else if (style.maxHeight) {
      // As high as the list was, so nothing jumps. But never higher than the room, or it would go to another side.
      ask.style.minHeight = `calc(min(${high}px, ${style.maxHeight} - 2px) - 0.75rem)`
      following.place()
    }
    if (isOver()) dataset.more = ''
    panel.scrollTop = ask ? panel.scrollHeight : scrollTop // the end of a question has its two buttons
    const focused = panel.querySelector('li > :focus')
    if (focused) show(focused)
    arrows()
  }
  // This comes before place.ts looks at the new size, in the same frame. So only the words of a question choose the side.
  const resized = () => {
    question()?.style.removeProperty('min-height')
    requestAnimationFrame(fit)
  }
  panel.addEventListener('scroll', arrows)
  // Firefox leaves the focus behind a bar. After a press, a line must not move before the click.
  panel.addEventListener('focusin', ({ target }) => { if ((target as Element).matches('li > :focus-visible')) show(target as Element) })
  // A press on a bar is a press on the panel itself. It scrolls by what shows between the bars,
  // less about one line, so each line is whole at some time.
  panel.addEventListener('click', ({ target, clientY }) => {
    if (target !== panel) return
    const { top, height } = panel.getBoundingClientRect()
    const page = Math.max(bar(), panel.clientHeight - 4 * bar())
    panel.scrollTop += clientY < top + height / 2 ? -page : page
  })
  return {
    open() {
      panel.popover = 'manual'
      panel.showPopover()
      following = follow(button, panel, close)
      known = ''
      addEventListener('resize', resized)
      stop = inSight(({ left, top, right, bottom }) => {
        const { clientWidth, clientHeight } = document.documentElement
        style.setProperty('--ubc-menu-inset', `${top}px ${clientWidth - right}px ${clientHeight - bottom}px ${left}px`)
        style.setProperty('--ubc-menu-high', `calc(${bottom - top}px - 1rem)`)
        size = `${clientWidth} ${clientHeight}`
        seen = ` ${right - left} ${bottom - top}`
        // In a frame, a scroll of the outer page comes here too. It moves no list to another side.
        if (known !== size + (question() ? seen : '')) fit()
      }, host)
    },
    changed: fit,
    close() {
      removeEventListener('resize', resized)
      stop?.()
      following?.stop()
      following = undefined
      delete dataset.more
      delete dataset.middle
      panel.hidePopover()
    },
  }
}
