// The layout "sheet" of ubc-menu. On a phone it is a modal panel at the bottom edge, near the thumb, with the name of the thing on top.
// On a laptop it is the same panel beside its button.
import type { Layout } from '../elements/menu.ts'
import { follow, inSight, reach, type Part } from './place.ts'

export const styles = `
  /* The nearest row or article is what the sheet is about. */
  :where(tr, article):where(:has(.ubc-menu-button[aria-expanded="true"] + [data-layout="sheet"]):not(:has(:is(tr, article) .ubc-menu-button[aria-expanded="true"]))) { outline: 2px solid var(--ubc-color-action); outline-offset: -1px }
  article:has(.ubc-menu-button[aria-expanded="true"] + [data-layout="sheet"]) { outline-offset: 1rem }
  .ubc-menu-panel[data-layout="sheet"] { border-block-start: 4px solid var(--ubc-color-action); box-shadow: 0 0.5rem 1.5rem rgb(0 0 0 / 0.2) }
  .ubc-menu-panel[data-layout="sheet"][data-side="above"]:popover-open { border-block: 1px solid var(--ubc-control-edge, var(--ubc-color-control)); border-block-end: 4px solid var(--ubc-color-action) }
  .ubc-menu-head { display: flex; flex-wrap: wrap; justify-content: space-between; padding: 0.5rem 0.75rem }
  .ubc-menu-head h2 { flex: 1 1 min(100%, 9em); margin: 0; font-size: 1.125rem; line-height: 1.3 }
  .ubc-menu-panel:not(:modal) .ubc-menu-close { display: none }
  .ubc-menu-head:has([hidden]) { float: inline-end; padding: 0 }
  [data-layout="sheet"] > .ubc-menu-ask { flex-wrap: wrap; padding: 0.5rem 0.75rem }
  [data-layout="sheet"] > .ubc-menu-ask > p { flex: 1 0 100% }
  [data-layout="sheet"] > .ubc-menu-ask > p:first-child { font-size: 1.125rem; line-height: 1.3 }
  [data-layout="sheet"] > .ubc-menu-ask > button { flex: 1 0 auto }

  .ubc-menu-panel:modal {
    position: fixed;
    inset: auto 0 0;
    inline-size: 100%;
    max-inline-size: none;
    max-block-size: calc(100dvh - 44px); /* a finger can press above it */
    margin: 0;
    padding: 0.5rem max(0.5rem, env(safe-area-inset-right)) max(0.5rem, env(safe-area-inset-bottom)) max(0.5rem, env(safe-area-inset-left));
    border-width: 4px 0 0;
    border-radius: 0;
    box-shadow: none;
  }
  .ubc-menu-panel:modal::backdrop { background: rgb(0 16 36 / 0.45) }
  .ubc-menu-panel:modal :is(h2, .ubc-menu-ask > p:first-child) { padding-block: 0.5rem; font-size: 1.25rem }
  .ubc-menu-panel:modal .ubc-menu-head { padding-block: 0 0.5rem; padding-inline-end: 0 }
  .ubc-menu-panel:modal .ubc-menu-close { min-block-size: 44px; margin: 0 0 0 auto; padding: 0.25rem 0.75rem; border: 0; background: none; color: var(--ubc-color-action) }
  .ubc-menu-panel:modal li > :is(a, button) { min-block-size: 52px; padding-block: 0.75rem; font-size: 1.0625rem }
  .ubc-menu-panel:modal .ubc-menu-ask { display: block; padding-block-start: 0 }
  .ubc-menu-panel:modal .ubc-menu-ask > p:first-child { display: flow-root; min-inline-size: min(100%, 9em) } /* beside Close, or below it when the words are large */
  .ubc-menu-panel:modal .ubc-menu-ask > button { clear: both; inline-size: 100%; min-block-size: 52px; margin-block-start: 0.75rem }
`

/** It asks each time. During `resize`, an old answer of Firefox and Safari is still the one from before. */
const isPhone = () => matchMedia('(width < 40rem), (height < 30rem)').matches
const calm = matchMedia('(prefers-reduced-motion: reduce)')
/** A press this soon after the opening can be the second one of a double press, in ms. */
const slip = 500

export const layout: Layout = ({ host, button, panel, close }) => {
  const dialog = panel as HTMLDialogElement
  const find = (selector: string) => dialog.querySelector<HTMLElement>(selector)!
  let following: ReturnType<typeof follow> | undefined
  let listening: AbortController
  /** Puts the page back as it was before the modal sheet. */
  let back: (() => void) | undefined
  /** Where the button was pressed. */
  let pressed: PointerEvent | undefined
  dialog.popover = 'manual'
  button.addEventListener('pointerdown', (event) => {
    pressed = event
  })

  /** The part of a frame that a person sees. It is not there in an ordinary page, and in a frame before the browser says it. */
  let sight: Part | undefined
  /** In a frame that is higher than the part in sight, as in Canvas, the sheet stands at the lower edge of that part. It says whether all is in sight. */
  const stand = () => {
    if (parent === window) return true
    const high = document.documentElement.clientHeight
    // Until the answer comes, nobody sees it, and it is at the button. Firefox scrolls the page around the frame to what has the focus.
    const { top, bottom } = sight ?? { top: 0, bottom: 0 }
    Object.assign(
      dialog.style,
      sight
        ? { top: '', bottom: `${high - bottom}px`, maxHeight: `${bottom - top - 44}px`, opacity: '' }
        : { top: `${button.getBoundingClientRect().top}px`, bottom: 'auto', maxHeight: '44px', opacity: '0' },
    )
    return bottom - top >= high
  }
  /** The sheet can cover its row. So the page moves behind it until the row shows, or the button when the row is too high. */
  const reveal = () => {
    if (!stand()) return // the page in such a frame does not scroll, and more space in it can make the frame higher
    const room = innerHeight - dialog.offsetHeight
    const at = [host.closest('tr, article') ?? button, button]
      .map((part) => part.getBoundingClientRect())
      .find(({ height }) => height < room - 24)
    if (!at) return
    const by = Math.max(0, at.bottom + 12 - room) || Math.min(0, at.top)
    const { body, documentElement } = document
    const lack = scrollY + by + innerHeight - documentElement.scrollHeight
    if (lack > 0) {
      // The page is too short to move so far. A body can end before the window does, or have a height of its own, so both grow by
      // the same space: then nothing in it moves. What counts is where it must end, and not how much the page lacks.
      const { bottom, height } = body.getBoundingClientRect()
      const more = innerHeight + by - bottom
      body.style.paddingBlockEnd = `${parseFloat(getComputedStyle(body).paddingBlockEnd) + more}px`
      body.style.minBlockSize = `${height + more}px`
    }
    scrollBy({ top: by, behavior: calm.matches ? 'instant' : 'smooth' })
  }

  const show = () => {
    if (!isPhone()) {
      dialog.showPopover()
      following = follow(button, dialog, close)
      return
    }
    const from = scrollY
    const {
      body,
      documentElement: { style, clientWidth },
    } = document
    const { overflow, scrollbarGutter } = style
    const { paddingBlockEnd, minBlockSize } = body.style
    let stop: (() => void) | undefined
    back = () => {
      stop?.()
      sight = undefined
      dialog.removeAttribute('style')
      Object.assign(style, { overflow, scrollbarGutter })
      Object.assign(body.style, { paddingBlockEnd, minBlockSize })
      scrollTo({ top: from, behavior: 'instant' })
      button.scrollIntoView({ block: 'nearest', behavior: 'instant' }) // the window can have another size now
    }
    // The page keeps its width. A table that changes to blocks would close the menu.
    if (innerWidth > clientWidth) style.scrollbarGutter = 'stable'
    style.overflow = 'hidden'
    stand() // before the browser gives it the focus: Firefox scrolls the page around a frame to that
    dialog.showModal()
    reveal()
    if (parent !== window)
      stop = inSight((part) => {
        sight = part
        reveal()
      }, host)
  }
  const hide = () => {
    following?.stop()
    following = undefined
    dialog.hidePopover()
    dialog.close()
    back?.()
    back = undefined
  }
  /** A sheet on a small phone, or with very large words, scrolls. */
  const look = (part: HTMLElement) => reach(dialog, part, 8)
  const focus = (part: HTMLElement) => {
    part.focus({ preventScroll: true })
    look(part) // it can have the focus already, at another place
  }

  // Firefox leaves a line that is half in sight where it is. A press must not move the line that it is on.
  dialog.addEventListener('focusin', ({ target }) => {
    if ((target as HTMLElement).matches(':not(dialog):focus-visible')) look(target as HTMLElement)
  })
  dialog.addEventListener('cancel', (event) => {
    // the back button of Android
    event.preventDefault()
    close()
  })
  dialog.addEventListener('click', (event) => {
    const { top, bottom } = dialog.getBoundingClientRect()
    if (event.target === dialog && (event.clientY < top || event.clientY > bottom)) close()
  })

  return {
    open() {
      find('.ubc-menu-head').hidden = find('h2').hidden = false
      show()
      if (back && !calm.matches)
        dialog.animate([{ translate: '0 2rem', opacity: 0 }, {}], { duration: 180, easing: 'ease-out' })
      const first = find('li > :is(a, button, input)')
      if (first) focus(first)
      const openedAt = performance.now()
      listening = new AbortController()
      const options = { signal: listening.signal, capture: true }
      addEventListener(
        'keydown',
        (event) => {
          // The focus is on the first line now, and nobody chose that line yet.
          if (/^( |Enter)$/.test(event.key) && first?.matches(':focus') && performance.now() - openedAt < slip)
            event.preventDefault()
        },
        options,
      )
      // A sheet can come up below the finger. A second tap at the same place is for the button, and not for the line that is there now.
      let isSecond = false
      addEventListener(
        'pointerdown',
        (event) => {
          isSecond =
            !!back &&
            !!pressed &&
            event.timeStamp - openedAt < slip &&
            Math.hypot(event.clientX - pressed.clientX, event.clientY - pressed.clientY) <= 25
        },
        options,
      )
      for (const type of ['mousedown', 'click'] as const)
        addEventListener(
          type,
          (event) => {
            if (!isSecond || !event.detail) return
            event.preventDefault()
            event.stopImmediatePropagation()
          },
          options,
        )
      // The app can open its own dialog now. While this one is modal, that has no focus, or cannot give it back to the button.
      addEventListener(
        'ubc-menu-ask',
        () => {
          if (back) dialog.close()
        },
        options,
      )
      addEventListener(
        'resize',
        () => {
          // a phone that turns too
          if (isPhone() === !!back) return back && reveal()
          const had = (host.getRootNode() as Document | ShadowRoot).activeElement as HTMLElement
          hide()
          show()
          focus(had)
        },
        options,
      )
    },
    changed() {
      const name = find('h2')
      // The question takes the place of the name, when it says the name.
      name.hidden = find('.ubc-menu-ask > p').textContent.includes(name.textContent)
      following?.place()
      if (back) {
        dialog.showModal()
        reveal()
      }
      focus(find('.ubc-menu-ask > .quiet'))
    },
    close() {
      listening.abort()
      pressed = undefined
      hide()
    },
  }
}
