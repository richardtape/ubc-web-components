import { setText, UbcElement, type Setting } from '../base.ts'
import { sourceNodes } from '../markdown-dom.ts'
import { addMark, itemOf, readingOf } from '../notes.ts'
import { cut } from '../part.ts'
import { make, sourceStyles } from './sources.ts'

/**
 * The mark of a source in a text. `ubc-prose` and `markdownToHtml` write it for `[^week3]`: do not write it yourself.
 *
 * A press opens a card beside the mark, with the source, the one place that the mark names, and what your app checked. The words are the same
 * as in `ubc-sources`. Hover and focus open nothing. Escape, the Close button and the mark close the card.
 *
 * While a reply arrives, a mark whose source is not there yet is a plain number. Without the script, a mark is a link to the list.
 *
 * @element ubc-cite
 * @attr {string} source - The id of the source, such as "week3".
 * @attr {number} place - Which place in the source, from 1. The default is 1.
 * @slot - What `ubc-prose` or the server wrote: the number, as a link to the list. It shows when there is no source to open.
 * @csspart mark - The button with the number.
 * @csspart card - The card.
 */
export class UbcCite extends UbcElement {
  static tag = 'ubc-cite'
  static observedAttributes = ['source', 'place']
  // The size of the mark is in theme.css, because it is the same before the script.
  static styles = `
    button { all: unset; cursor: pointer }
    [part="mark"] {
      box-sizing: border-box;
      display: block;
      min-inline-size: 100%;
      block-size: 100%;
      border: 2px solid transparent; /* forced colours show it */
      border-radius: calc(2px + min(0.25rem, var(--ubc-radius)));
      background: padding-box transparent;
      box-shadow: inset 0 0 0 1px var(--ubc-cite-edge, var(--ubc-color-control));
      color: var(--ubc-cite-text, var(--ubc-color-action));
      font-weight: 650;
      line-height: calc(max(24px, 2em) - 4px);
    }
    [part="mark"]:focus-visible { outline-offset: -1px } /* so the ring covers no letter beside it */
    [part="mark"]:hover { background-color: var(--ubc-color-surface) }
    [aria-expanded="true"] { background-color: var(--ubc-color-action) !important; color: var(--ubc-color-on-action) }
    [part="card"] {
      position: absolute;
      inset: auto;
      margin: 0;
      inline-size: min(28.5rem, 100% - 1.5rem);
      padding: 0 0 0 var(--ubc-space-3);
      border: 1px solid var(--ubc-color-control);
      border-radius: var(--ubc-surface-radius, var(--ubc-radius));
      background: var(--ubc-color-page);
      box-shadow: 0 0.25rem 1rem rgb(0 0 0 / 0.2);
      color: var(--ubc-color-text);
      font: 400 calc(0.9375 * var(--ubc-stage-size, var(--ubc-text-m)))/1.5 var(--ubc-font);
      letter-spacing: normal;
      word-spacing: normal;
      text-align: start;
      text-indent: 0;
      text-transform: none;
      white-space: normal;
      overflow: auto;
      overscroll-behavior: contain;
      overflow-wrap: anywhere;
    }
    [part="card"] > div { padding: 0.625rem 1rem 0.75rem 0 }
    [part="card"] > button {
      position: sticky;
      z-index: 1; /* above the words, which have a clip of their own */
      inset-block-start: 0;
      float: inline-end;
      min-inline-size: 2.75rem;
      min-block-size: max(44px, 2.75rem);
      padding: 0 1rem;
      background: var(--ubc-color-page);
      color: var(--ubc-color-action);
      font-weight: 700;
      text-align: center;
    }
    [part="card"] > button:focus-visible { outline-offset: -4px }
    ${sourceStyles}
    @media print { [part="card"] { display: none } }
  `

  declare source: Setting
  declare place: Setting<number>

  /** What the server or ubc-prose wrote: a link to the list. */
  #slot = make('slot')
  /** The number, while the source can still come. */
  #plain = make('span', { tabIndex: -1 })
  #mark = make('button', { type: 'button', lang: 'en', part: 'mark', ariaExpanded: 'false' })
  #close = make('button', { type: 'button', lang: 'en', textContent: 'Close' })
  #words = make('div')
  /** A press elsewhere closes it, and so does another card. With `tabIndex`, a press on its words keeps the focus in it, and not in a part of the
   * page around it. */
  #card = make('div', { part: 'card', role: 'group', popover: 'auto', tabIndex: -1 })
  /** What an open card listens to. */
  #open: AbortController | undefined

  static {
    // The link in a mark is not drawn, so a link back to it leads nowhere by itself.
    document.addEventListener('click', (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return // the person asked for a new tab, or a copy
      const path = event.composedPath() as {
        matches?: Element['matches']
        getAttribute?: Element['getAttribute']
        getElementById?: Document['getElementById']
      }[]
      const back = path.find((each) => each.matches?.('a[href^="#cite-"]'))?.getAttribute?.('href')
      const mark =
        back &&
        path
          .map((each) => each.getElementById?.(back.slice(1))?.parentElement)
          .find((each): each is UbcCite => each instanceof UbcCite)
      if (!mark) return
      event.preventDefault()
      mark.#mark.focus({ focusVisible: true } as FocusOptions)
    })
  }

  constructor() {
    super()
    this.#mark.popoverTargetElement = this.#card
    // Safari gives no focus to a button that is pressed. It gives it to a part of the page around it, and that would close an open card.
    this.#mark.onmousedown = (event) => {
      event.preventDefault()
      this.#mark.focus()
    }
    this.#mark.onclick = () => this.#mark.focus()
    this.#close.onclick = () => this.#shut()
    this.#card.addEventListener('beforetoggle', (event) => {
      const isOpen = (event as ToggleEvent).newState === 'open'
      if (!isOpen || this.#parts()?.[0]) return this.#turn(isOpen)
      event.preventDefault() // the app took the list away
      this.changed()
    })
    this.#card.append(this.#close, this.#words)
    this.shadowRoot.append(this.#slot, this.#plain, this.#mark, this.#card)
    addMark(this, () => this.changed())
  }

  disconnectedCallback(): void {
    this.#turn(false) // the browser closes the card, and says nothing
  }

  #shut(): void {
    this.#card.hidePopover()
    this.#mark.focus()
  }

  #turn(isOpen: boolean): void {
    this.#mark.ariaExpanded = `${isOpen}`
    this.#open?.abort()
    this.#open = undefined
    if (!isOpen) return
    this.#fill(this.#parts())
    const { signal } = (this.#open = new AbortController())
    addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return
        event.preventDefault() // it is not for a dialog around the text
        event.stopPropagation()
        this.#shut()
      },
      { signal, capture: true },
    )
    // An event of the focus stays in the shadow root of an app, when it goes from one part of it to another. So each root around the mark listens.
    for (
      let root: Node | undefined = this.getRootNode();
      root;
      root = (root as Partial<ShadowRoot>).host?.getRootNode()
    )
      root.addEventListener(
        'focusin',
        (event) => {
          if (!event.composedPath().includes(this)) this.#card.hidePopover()
        },
        { signal },
      )
    // The text above can still grow, and any box around the mark can scroll. So the card looks for its mark in each frame while it is open.
    let isBelow = true
    let size = ''
    const follow = () => {
      if (signal.aborted) return
      const { left, right, top, bottom } = this.#mark.getBoundingClientRect()
      const { clientWidth, clientHeight } = document.documentElement
      const { style, scrollHeight } = this.#card
      const now = `${clientWidth} ${clientHeight}`
      if (size !== now) {
        size = now
        const below = clientHeight - bottom - 8
        // With very little room on both sides, it goes below, where the page can scroll.
        isBelow = scrollHeight + 2 < below || below > top - 8 || top < 168
        style.maxHeight = `${Math.max(160, isBelow ? below : top - 8)}px`
      }
      const { offsetWidth, offsetHeight } = this.#card
      const most = clientWidth - offsetWidth
      const side = Math.min(12, most / 2)
      const start = getComputedStyle(this).direction === 'rtl' ? right - offsetWidth : left
      style.left = `${scrollX + Math.max(side, Math.min(start, most - side))}px`
      style.top = `${scrollY + (isBelow ? bottom + 4 : top - 4 - offsetHeight)}px`
      requestAnimationFrame(follow)
    }
    requestAnimationFrame(follow)
  }

  /** The title, the writer and the place of this mark, or nothing. They come from our list, or from the reader while there is no list. Never
   * from other words in the page: a text can copy ours. `undefined` means that the source can still come. */
  #parts(): Element[] | undefined {
    const prose = this.closest('ubc-prose')
    if (!prose) return []
    const id = this.getAttribute('source')!
    const place = Number(this.getAttribute('place') ?? 1)
    // The list can be about another text. So the item must be the one that the server or ubc-prose wrote for this mark.
    const to = this.firstElementChild?.getAttribute('href')
    const item = itemOf(prose, Number(this.#number()))
    const found =
      item &&
      item.dataset.source === id &&
      (!to || to === `#${item.id}`) &&
      item.querySelector(`[data-place="${place}"]`)
    if (found) return [...item.querySelectorAll(':scope > p'), found]
    const reading = readingOf(prose)
    if (!reading || !to?.startsWith(`#source-${reading.options.key}-`)) return []
    if (!reading.isOpen || reading.sources?.some((each) => each.id === id))
      return [...sourceNodes(id, place, reading.options).children]
    return
  }

  #number = () => this.textContent!.replace(/\D/g, '')

  #fill(parts: Element[] = []): void {
    const words = make('div')
    words.append(...parts.map((part) => part.cloneNode(true)))
    // The way back is for the list, and so are its slots.
    for (const other of words.querySelectorAll('slot, p:has(> a[href^="#cite-"])')) other.remove()
    if (!parts[0] || words.isEqualNode(this.#words)) return
    const focused = this.shadowRoot.activeElement as HTMLAnchorElement | null
    const hadFocus = this.#words.contains(focused)
    this.#words.replaceWith(words)
    this.#words = words
    if (!hadFocus) return
    const link = words.querySelector('a')
    ;(link?.href === focused!.href ? link : this.#close)!.focus()
  }

  protected render(): void {
    const parts = this.#parts()
    const number = this.#number()
    const last = parts?.at(-1)
    // With no source any more, the card goes, and the focus of the person stays at the number.
    if (!last && this.#open) this.#card.hidePopover()
    const { activeElement } = this.shadowRoot
    const hadFocus = !last && activeElement
    const waited =
      last &&
      (activeElement === this.#plain ||
        (this.getRootNode() as Document | ShadowRoot).activeElement === this.firstElementChild)
    this.#mark.hidden = !last
    this.#plain.hidden = !!parts
    this.#slot.hidden = !parts || !!last
    setText(this.#plain, this.textContent!)
    setText(this.#mark, number)
    if (hadFocus) (parts ? (this.firstElementChild as HTMLElement | null) : this.#plain)?.focus()
    if (!last) return
    if (waited) this.#mark.focus() // the source came back, and the person is still at its number
    const title = parts!.find((part) => part.matches('p[dir]'))?.querySelector('bdi')?.textContent
    const page = last.querySelector('p > bdi')?.parentElement!.textContent!.slice(5) // after "Page ", with the quotation marks of the card
    const trust = last.querySelector('.ubc-trust')?.textContent
    const kind = trust ? 'source' : 'note'
    const short = title && title.length > 80 ? `${cut(title, 80)}…` : title
    // The words of a writer stand in quotation marks beside ours. No title can end them: the reader took such marks out of it.
    this.#mark.ariaLabel = `${number}, ${title ? `${kind}: ${trust ? `“${short}”` : short}${page ? `, page ${page}` : ''}` : (trust ?? kind)}`
    this.#card.ariaLabel = `${kind} ${number}`
    if (this.#open) this.#fill(parts)
  }
}
