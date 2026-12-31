// The parts that a person sees: the button, the panel with its heading, and the layout. It makes them from the `<details>` of the app.
import { setText } from '../base.ts'
import { setWords } from '../language.ts'
import type { Layout } from '../elements/menu.ts'
import type { Desk, Parts } from './desk.ts'
import { layouts } from './looks.ts'
import { make } from './make.ts'
import { focusedAround, listsIn, theirs } from './read.ts'

/** Makes the button from the summary: its words and its attributes. */
function makeButton(summary: HTMLElement | null | undefined): HTMLButtonElement {
  const button = make('button', '', ...(summary?.childNodes ?? []))
  for (const { name, value } of summary?.attributes ?? []) button.setAttribute(name, value)
  button.type = 'button'
  button.classList.add('quiet', 'ubc-menu-button')
  return button
}

/** Makes the panel, with the lists in it. */
function makePanel(layout: string, lists: HTMLElement[]): HTMLElement {
  const panel = make(layout === 'sheet' ? 'dialog' : 'div', 'panel', ...lists)
  panel.dataset.layout = layout
  panel.hidden = true
  panel.tabIndex = -1 // Safari gives a pressed button no focus, and this part gets it then. Without it, the focus leaves the menu
  if (layout !== 'sheet') panel.role = 'group'
  return panel
}

class PartsOfMenu implements Parts {
  #menu: HTMLElement
  #desk: Pick<Desk, 'host' | 'opening'>
  button: HTMLButtonElement | undefined
  panel!: HTMLElement
  layout!: ReturnType<Layout>
  /** The name of the thing and a Close button, for a layout that shows them. It is made at the first opening. */
  #head: HTMLElement | undefined

  constructor(menu: HTMLElement, desk: Desk) {
    this.#menu = menu
    this.#desk = desk
  }

  refresh(): void {
    const wanted = this.#menu.getAttribute('layout') || 'sheet'
    const layout = Object.hasOwn(layouts, wanted) ? wanted : 'sheet'
    if (layout !== wanted)
      this.#desk.host.warn(`has no layout "${wanted}". It has: ${Object.keys(layouts).join(', ')}.`)
    const details = this.#menu.querySelector<HTMLDetailsElement>(':scope > details')
    if (
      details ||
      this.button?.parentNode !== this.#menu ||
      this.panel.parentNode !== this.#menu ||
      this.panel.dataset.layout !== layout
    )
      this.#build(details, layout)
  }

  /** Makes the button and the panel from `<details>`. Without it, this element is a clone, or has a new layout: then the old parts give the words and the lists. */
  #build(details: HTMLDetailsElement | null, layout: string): void {
    const { host, opening } = this.#desk
    const menu = this.#menu
    opening.shut()
    const lists = listsIn(menu, details ?? menu)
    if (!lists.length) {
      if (document.readyState !== 'loading')
        host.warn('needs a <details> with a <summary> and a <ul> of links and buttons.')
      this.button = undefined
      return
    }
    const summary = details?.querySelector('summary')
    const old = menu.querySelector<HTMLButtonElement>(':scope > .ubc-menu-button')
    const focused = focusedAround(menu)
    const hadFocus = details?.contains(focused)
    const button = (!details && old) || makeButton(summary)
    button.ariaExpanded = 'false'
    const panel = makePanel(layout, lists)
    if (details) this.#keepRest(details, summary)
    this.#put(button, button !== old, panel, layout)
    if (details?.open) opening.show() // the person opened it before the script came
    if (hadFocus) (focused === summary ? button : focused)?.focus({ preventScroll: true })
  }

  /** Puts the new parts in the page, in the place of the old ones, and starts the layout. */
  #put(button: HTMLButtonElement, isNew: boolean, panel: HTMLElement, layout: string): void {
    const menu = this.#menu
    for (const part of menu.querySelectorAll(':scope > :is(details, .ubc-menu-button, .ubc-menu-panel)'))
      if (part !== button) part.remove()
    if (isNew) menu.append(button)
    button.after(panel)
    this.#head = undefined
    this.button = button
    this.panel = panel
    this.layout = layouts[layout]!.layout({ host: menu, button, panel, close: () => this.#desk.opening.shut() })
  }

  /** A hidden field with a token must post as before. So what is not a list stays in the form, out of sight. */
  #keepRest(details: HTMLDetailsElement, summary: HTMLElement | null | undefined): void {
    summary?.remove()
    const rest = make('div', 'rest', ...details.childNodes)
    rest.hidden = true
    if (rest.textContent.trim() || rest.querySelector('a, button, img, select, textarea, input:not([type="hidden"])'))
      this.#desk.host.warn('shows only lists of links and buttons. It hides the other words and fields in <details>.')
    this.#menu.querySelector(':scope > .ubc-menu-rest')?.remove()
    if (rest.childElementCount) this.#menu.prepend(rest)
  }

  writeWords(): void {
    const button = this.button!
    const about = this.#menu.getAttribute('about') ?? ''
    if (!about.trim())
      this.#desk.host.warn('needs about="…", the name of the thing. Without it, all menus sound the same.')
    let [word, voice] = button.children as unknown as HTMLElement[]
    if (!word?.matches('.ubc-menu-word') || !voice) {
      // it is new, or the app wrote other words in it
      word = make('span', 'word', ...button.childNodes)
      voice = Object.assign(make('span', ''), { className: 'voice' })
      button.append(word, voice)
    }
    if (!word.childElementCount && !word.textContent.trim()) setWords(word, ['Actions'])
    setWords(voice, about.trim() && !button.ariaLabel ? [' for ', theirs(this.#menu, about)] : [])
    this.panel.ariaLabel = button.ariaLabel ?? button.textContent
    if (this.#head) this.writeHead()
  }

  writeHead(): void {
    if (this.#head?.parentNode !== this.panel) {
      this.#head = make('div', 'head', make('h2', ''), Object.assign(make('button', 'close'), { type: 'button' }))
      this.#head.hidden = true
      this.panel.prepend(this.#head)
    }
    const [name, button] = this.#head.children as unknown as [HTMLElement, HTMLElement]
    const close = this.#menu.getAttribute('close')
    setText(name, this.#menu.getAttribute('about') ?? '')
    setWords(button, [close ? theirs(this.#menu, close) : 'Close'])
  }
}

/** Makes what a person sees of one ubc-menu. */
export const makeParts = (menu: HTMLElement, desk: Desk): Parts => new PartsOfMenu(menu, desk)
