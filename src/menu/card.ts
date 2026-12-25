// The layout "card" of ubc-menu: a small list beside the button, over the page, on every screen.
import type { Layout } from '../elements/menu.ts'
import { follow } from './place.ts'

// When the card is lower than its list, a bar with an arrow says that more follows, or is above. A cut line alone is no sign:
// it can look like the end. The bar takes no room, and it goes when the person is at that end.
export const styles = `
  .ubc-menu-panel[data-layout="card"] {
    inline-size: 17rem;
    box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.2);
    scroll-padding-block: 1.5rem; /* the focus is never behind a bar */
    &::before, &::after {
      position: sticky;
      inset-block: -0.375rem; /* over the padding of the card */
      display: block;
      block-size: 1.5rem;
      margin-inline: -0.375rem;
      background: var(--ubc-color-page);
      font-size: 0.75rem;
      line-height: 1.5rem;
      text-align: center;
      cursor: pointer;
    }
    &[data-more~="up"]::before { content: "▲" / ""; margin-block-end: -1.5rem }
    &[data-more~="down"]::after { content: "▼" / ""; margin-block-start: -1.5rem }
    .ubc-menu-ask { display: flex; flex-direction: column; box-sizing: border-box }
    .danger { margin-block-start: auto } /* the two buttons are at the end of the card */
    &[data-side="above"] { --ubc-menu-from: 4px }
    /* These win over the styles that place.ts writes, which still sees when the button goes out of sight. */
    &[data-middle] { position: fixed !important; inset: 0 !important; margin: auto !important; max-block-size: calc(100% - 1rem) !important }
    @media (prefers-reduced-motion: no-preference) { animation: ubc-menu-card 0.12s }
  }
  @keyframes ubc-menu-card { from { opacity: 0; translate: 0 var(--ubc-menu-from, -4px) } }
`

export const layout: Layout = ({ button, panel, close }) => {
  let following: ReturnType<typeof follow> | undefined
  /** How high the list is on the screen. */
  let high = 0
  const look = () => {
    const ask = panel.querySelector<HTMLElement>('.ubc-menu-ask')
    if (!ask) high = panel.clientHeight
    else if (!panel.hasAttribute('data-middle') && panel.scrollHeight > panel.clientHeight + 1) {
      // A person must see the whole question. With no room beside the button, the card goes to the middle of the window,
      // and may cover the button.
      ask.style.minHeight = ''
      panel.dataset.middle = ''
      panel.scrollTop = panel.scrollHeight // when the window is too low too, "Keep it" has the focus, and is in sight
    }
    const { scrollTop, scrollHeight, clientHeight } = panel
    panel.dataset.more = `${scrollTop > 1 ? 'up' : ''} ${scrollHeight - clientHeight - scrollTop > 1 ? 'down' : ''}`
  }
  const bar = () => parseFloat(getComputedStyle(panel).scrollPaddingTop)
  /** Scrolls the list until this line is between the bars. scrollIntoView could scroll the page too. */
  const show = (line: Element) => {
    const [at, box] = [line.getBoundingClientRect(), panel.getBoundingClientRect()]
    panel.scrollTop += Math.min(0, at.top - box.top - bar()) || Math.max(0, at.bottom - box.bottom + bar())
  }
  // The window can get lower while the card is open. A change of size in this call itself would be an error in Safari.
  const sized = new ResizeObserver(() => requestAnimationFrame(() => {
    look()
    const focused = panel.querySelector(':focus')
    if (focused) show(focused)
  }))
  panel.addEventListener('scroll', look)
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
      delete panel.dataset.middle
      panel.popover = 'manual'
      panel.showPopover()
      following = follow(button, panel, close)
      sized.observe(panel)
      look()
    },
    changed() {
      // The question is as high as the list was, so nothing jumps.
      panel.querySelector<HTMLElement>('.ubc-menu-ask')!.style.minHeight = `calc(${high}px - 0.75rem)`
      following?.place()
      look()
    },
    close() {
      sized.disconnect()
      following?.stop()
      panel.hidePopover()
    },
  }
}
