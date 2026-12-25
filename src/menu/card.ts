// The layout "card" of ubc-menu: a small list beside the button, over the page, on every screen.
import type { Layout } from '../elements/menu.ts'
import { follow } from './place.ts'

// When the card is lower than its list, a bar with an arrow says that more follows, or is above. A cut line alone is no sign:
// it can look like the end. The bar takes no room, and it goes when the person is at that end.
export const styles = `
  .ubc-menu-panel[data-layout="card"] {
    inline-size: 17rem;
    max-block-size: calc(100% - 1rem);
    box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.2);
    scroll-padding-block: 1.5rem; /* the focus is never behind a bar */
    &::before, &::after {
      position: sticky;
      z-index: 1;
      inset-block: -0.375rem; /* over the padding of the card */
      display: block;
      block-size: 1.5rem;
      margin-inline: -0.375rem;
      background: var(--ubc-color-page);
      font-size: 0.75rem;
      line-height: 1.5rem;
      text-align: center;
      pointer-events: none;
    }
    &[data-more~="up"]::before { content: "▲" / ""; margin-block-end: -1.5rem }
    &[data-more~="down"]::after { content: "▼" / ""; margin-block-start: -1.5rem }
    .ubc-menu-ask { display: flex; flex-direction: column; box-sizing: border-box }
    .danger { margin-block-start: auto } /* the two buttons are at the end of the card */
    &[data-side="above"] { --ubc-menu-from: 4px }
    @media (prefers-reduced-motion: no-preference) { animation: ubc-menu-card 0.12s }
  }
  @keyframes ubc-menu-card { from { opacity: 0; translate: 0 var(--ubc-menu-from, -4px) } }
`

export const layout: Layout = ({ button, panel, close }) => {
  let following: ReturnType<typeof follow> | undefined
  /** How high the list is on the screen. */
  let high = 0
  /** The line that a finger or a mouse pressed. */
  let pressed: DOMRect | undefined
  const part = (name: string) => panel.querySelector<HTMLElement>(name)!
  const meets = () => {
    const yes = part('.danger').getBoundingClientRect()
    return pressed && yes.left < pressed.right && yes.right > pressed.left && yes.top < pressed.bottom && yes.bottom > pressed.top
      ? { down: pressed.bottom - yes.top, up: yes.bottom - pressed.top } : undefined
  }
  /** Moves the yes away from that line, so a second press at the same spot does not meet it. In a card that stays at its
   * bottom, more space below the yes moves it up. In another one, more space above the yes moves it down. */
  const move = (to: 'up' | 'down') => {
    const away = meets()
    if (!away) return
    const below = part(to === 'up' ? '.quiet' : '.danger')
    below.style.marginTop = `${parseFloat(getComputedStyle(below).marginTop) + away[to]}px`
  }
  const look = () => {
    const ask = part('.ubc-menu-ask')
    if (!ask) high = panel.clientHeight
    else if (following && panel.scrollHeight > panel.clientHeight + 1) {
      // A person must see the whole question. With no room beside the button, the card goes to the middle of the window,
      // or to its top or bottom, and may cover the button.
      following.stop()
      following = undefined
      for (const each of [ask, ...ask.children]) each.removeAttribute('style')
      for (const margin of ['auto', '0.5rem auto auto', 'auto auto 0.5rem']) {
        panel.style.margin = margin
        if (!meets()) break
      }
      move('up')
      panel.scrollTop = panel.scrollHeight // when the window is too low too, "Keep it" has the focus, and is in sight
    }
    const { scrollTop, scrollHeight, clientHeight } = panel
    panel.dataset.more = `${scrollTop > 1 ? 'up' : ''} ${scrollHeight - clientHeight - scrollTop > 1 ? 'down' : ''}`
  }
  const sized = new ResizeObserver(look) // the window can get lower while the card is open
  panel.tabIndex = -1 // Safari gives a pressed button no focus, but its nearest part that can have it. That must be in the menu.
  panel.addEventListener('scroll', look)
  // Firefox leaves the focus behind a bar. After a press, a line must not move before the click.
  panel.addEventListener('focusin', ({ target }) => { if ((target as Element).matches(':focus-visible')) (target as Element).scrollIntoView({ block: 'nearest' }) })
  panel.addEventListener('pointerdown', ({ target }) => { pressed = (target as Element).closest('li')?.getBoundingClientRect() })
  return {
    open() {
      pressed = undefined
      panel.popover = 'manual'
      panel.showPopover()
      following = follow(button, panel, close)
      sized.observe(panel)
      look()
    },
    changed() {
      // The question is as high as the list was, so nothing jumps.
      part('.ubc-menu-ask').style.minHeight = `calc(${high}px - 0.75rem)`
      following?.place()
      move(panel.dataset.side === 'above' ? 'up' : 'down')
      following?.place()
      look()
    },
    close() {
      sized.disconnect()
      following?.stop()
      following = undefined
      panel.removeAttribute('style')
      panel.hidePopover()
    },
  }
}
