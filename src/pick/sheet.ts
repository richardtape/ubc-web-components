// The layout "sheet" of ubc-pick: what is chosen, and a button. The button opens a modal dialog with the search and the real boxes.
// The boxes show there through the slot, so they never leave the form of the app.
import type { Layout } from '../elements/pick.ts'
import { setWords, type Words } from '../language.ts'

// - The dialog has a fixed height, so it stays in its place when a search finds less.
// - `--_pick-room` is what the keyboard of a phone leaves free.
// - The dialog can always scroll. The list has a scroll region of its own only when enough lines fit in it.
export const styles = `
  .sheet .open { position: relative }
  .sheet dialog {
    inset-block-end: calc(100% - var(--_pick-room, 100%));
    inline-size: min(36rem, 100% - 2rem);
    max-inline-size: none;
    block-size: min(44rem, var(--_pick-room, 100%) - 2rem);
    max-block-size: none;
    padding: 0;
    border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
    border-radius: var(--ubc-surface-radius, var(--ubc-radius));
    overflow: auto;
    overscroll-behavior: contain;
    scroll-padding-block-end: 6.5rem; /* the foot must not cover what has the focus */
    container-type: size;
    background: var(--ubc-color-page);
    color: var(--ubc-color-text);
  }
  /* The second of two quick taps on the button must not press what is there now. */
  .sheet dialog[open] { display: flex; flex-direction: column; animation: ubc-pick-wait 0.4s }
  @keyframes ubc-pick-wait { from, to { pointer-events: none } }
  .sheet dialog::backdrop { background: rgb(0 16 36 / 0.6) }
  .sheet .head { padding: 1.25rem 1.25rem 0.75rem; overflow-wrap: anywhere }
  .sheet h2 { margin: 0 0 0.5rem; font-size: var(--ubc-text-l); font-weight: var(--ubc-subheading-weight, var(--ubc-heading-weight, 800)); line-height: 1.25 }
  .sheet .head input { max-inline-size: none; margin-block-end: 0 }
  .sheet .head .limit { margin-block-start: 0.5rem }
  .sheet .scroll { flex: 1 0 0; min-block-size: 6rem; padding: 0.75rem 1.25rem; border-block: 1px solid var(--ubc-color-line); overflow: auto; overscroll-behavior: contain }
  .sheet .foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.25rem 1rem; padding: 0.75rem 1.25rem; background: var(--ubc-color-page); font-weight: 700 }
  .sheet .foot button { border-color: var(--ubc-button-background, var(--ubc-color-action)); background: var(--ubc-button-background, var(--ubc-color-action)); color: var(--ubc-button-text, var(--ubc-color-on-action)) }
  @container (height < 26rem) {
    .sheet .scroll { flex: none; overflow: visible }
  }
  @container (12rem <= height < 26rem) {
    .sheet .foot { position: sticky; inset-block-end: 0; border-block-start: 1px solid var(--ubc-color-line) }
  }
  @media (width < 40rem), (height < 30rem) {
    .sheet dialog { inline-size: 100%; block-size: min(100%, var(--_pick-room, 100%)); border: 0; border-radius: 0 }
  }
`

export const layout: Layout = ({ host, root, title, error, chosen, search, input, nothing, slot, region, limit }) => {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: Node[]) => {
    const part = Object.assign(document.createElement(tag), { className })
    part.append(...inside)
    return part
  }
  const words = make('span', ''),
    count = make('span', 'voice')
  const button = make('button', 'open', words, count)
  const name = make('h2', ''),
    number = make('span', ''),
    done = make('button', '')
  button.type = done.type = 'button'
  button.ariaHasPopup = 'dialog'
  button.setAttribute('aria-describedby', 'about')
  setWords(done, ['Done'])
  title.id = 'title'
  name.id = 'name'
  const group = make('div', '', title, limit(), error, chosen, button)
  group.role = 'group'
  group.setAttribute('aria-labelledby', 'title')
  const dialog = make(
    'dialog',
    '',
    make('div', 'head', name, search, limit()),
    make('div', 'scroll', nothing, slot),
    make('div', 'foot', number, done),
  )
  dialog.setAttribute('aria-labelledby', 'name')
  root.append(make('div', 'sheet', group, dialog))

  /** Lets the page scroll again. It is there while the dialog is open. */
  let back: (() => void) | undefined

  const fit = () => {
    const { height, scale } = visualViewport!
    dialog.style.setProperty('--_pick-room', `${Math.ceil(height * scale)}px`) // a person who makes the page larger still has all the room
  }
  /** The app can hide the form, or close a dialog around it. An open dialog that nobody sees still holds the whole page. */
  const watcher = new ResizeObserver(() => {
    if (!dialog.checkVisibility()) close()
  })
  const open = () => {
    const page = document.documentElement,
      { style, clientWidth } = page
    const { overflow, scrollbarGutter, paddingInlineEnd } = style
    const wide = () => page.getBoundingClientRect().width,
      before = wide()
    back = () => {
      visualViewport!.removeEventListener('resize', fit)
      Object.assign(style, { overflow, scrollbarGutter, paddingInlineEnd })
    }
    if (innerWidth > clientWidth) style.scrollbarGutter = 'stable' // the page keeps its width
    style.overflow = 'hidden'
    const more = wide() - before // Safari keeps no room for the scrollbar
    if (more > 0) style.paddingInlineEnd = `${parseFloat(getComputedStyle(page).paddingInlineEnd) + more}px`
    visualViewport!.addEventListener('resize', fit)
    fit()
    dialog.prepend(region)
    dialog.showModal()
    watcher.observe(dialog)
    input.focus()
  }
  /** Each tick counts at once, so there is nothing to keep or to undo. */
  const close = () => {
    if (!back) return
    back()
    back = undefined
    watcher.disconnect()
    dialog.close()
    root.prepend(region)
    input.value = ''
    input.dispatchEvent(new Event('input'))
    button.focus()
    button.scrollIntoView({ block: 'nearest', behavior: 'instant' }) // what is chosen can be longer now
  }
  button.addEventListener('click', open)
  done.addEventListener('click', close)
  dialog.addEventListener('cancel', (event) => {
    // the Back button of Android
    event.preventDefault()
    close()
  })
  dialog.addEventListener('close', () => {
    if (!dialog.open) close()
  }) // a browser can close it without asking
  dialog.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    if (event.key === 'Escape') {
      event.preventDefault() // some browsers only empty the search
      close()
    } else if (event.key === 'Enter' && (event.target as Element).matches('input')) event.preventDefault() // on a box, it sends the form
  })

  return {
    control: button,
    changed() {
      const { length } = host.chosen(),
        { unit } = host
      const isOne = !!host.querySelector('input[type="radio"]')
      const first: Words = isOne
        ? ['Choose one']
        : unit
          ? ['Choose ', { theirs: String(unit) }]
          : ['Choose from the list']
      setWords(name, first)
      setWords(words, !length ? first : [isOne ? 'Choose another' : 'Add or change'])
      setWords(count, [` (${length || 'none'} chosen)`])
      setWords(number, [`${length} chosen`])
    },
    stop: close,
  }
}
