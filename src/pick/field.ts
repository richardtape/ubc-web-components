// The layout "field" of ubc-pick: a person types, and chooses from a list below the field. It is the combobox of the W3C, with a listbox.
// The real boxes stay in a part that nobody sees. The options are our own copy of their words, and a choice sets the real box.
import type { Choice, Layout } from '../elements/pick.ts'
import { drawEach, setText } from '../base.ts'
import { languageOf, setLanguage, setWords } from '../language.ts'
import { back } from './back.ts'
import { matches, parts } from './search.ts'

// - What is chosen is in the field, before the words. So its list makes no box of its own.
// - `--_pick-room` is what is free between the field and the lower edge of the window, or the keyboard of a phone.
// - `.end` makes the page longer while the list needs that. It is in no box of the app, so there is nothing to put back.
// - A dialog of the app would cut the list off. So the list takes room there (`.inside`), and the dialog grows or scrolls.
// - The sign of Remove has no words for a screen reader. The word itself stays in the name of the button.
export const styles = `
  .field { max-inline-size: 40rem }
  .field .title { margin-block-end: 0 }
  .field label { color: var(--ubc-color-muted); font-weight: 400 }
  .field .limit { margin-block-start: 0.25rem }
  .field .combo { position: relative; margin-block: 0.5rem 1rem }
  .field .box {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.375rem;
    position: relative;
    container-type: inline-size;
    padding: 0.375rem;
    border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
    border-radius: var(--ubc-control-radius, var(--ubc-radius));
    background: var(--ubc-control-background, var(--ubc-color-page));
    cursor: text;
  }
  .field .box.wrong { border-color: var(--ubc-color-bad) }
  .field .box:has(input:focus-visible) { outline: 3px solid var(--ubc-color-focus); outline-offset: 2px }
  .field .box input { flex: 1 1 8rem; inline-size: 8rem; min-inline-size: 0; min-block-size: max(44px, 2.75rem); margin: 0; margin-inline-end: max(44px, 2.75rem); padding-block: 0; border: 0; outline: 0; background: none; scroll-margin-block: 5rem 1rem }
  .field .chosen, .field .chosen ul:not([hidden]) { display: contents }
  .field .none { display: none }
  .field .chosen li { flex-wrap: nowrap; gap: 0; max-inline-size: 100%; min-block-size: 0; padding: 0; padding-inline-start: 0.75rem; border: 1px solid transparent; border-radius: var(--ubc-radius); background: var(--ubc-color-surface); line-height: 1.25; cursor: auto }
  .field .chosen li:has(button[hidden]) { min-block-size: max(44px, 2.75rem); padding-inline-end: 0.75rem }
  .field .chosen li > span { flex: 0 1 auto }
  .field .chosen .name { margin-inline-end: 0.375rem }
  .field .chosen .name, .field .chosen .note { display: inline-block }
  .field .chosen .note:empty { display: none }
  .field .chosen button { min-block-size: max(44px, 2.75rem); min-inline-size: max(44px, 2.75rem); padding: 0; border: 0; color: inherit; font-size: 0 }
  .field .chosen button::before { content: "×"; content: "×" / ""; font-size: 1.375rem; font-weight: 700 }
  @container (width < 11rem) { /* large words on a phone: × goes below them */
    .field .chosen li { flex-wrap: wrap; padding-block-start: 0.375rem }
    .field .chosen li > span { flex-basis: 100% }
  }
  .field .arrow { position: absolute; inset-block-end: 0.375rem; inset-inline-end: 0.25rem; inline-size: 2.75rem; min-inline-size: 44px; min-block-size: max(44px, 2.75rem); padding: 0; border: 0; color: var(--ubc-color-text); font-size: 1.25rem }
  .field .left { margin-block: -0.5rem 1rem; overflow-wrap: anywhere }
  .field .end { position: absolute; inset-block-start: 100%; inline-size: 1px; block-size: 0; visibility: hidden; pointer-events: none }
  .field .drop { position: absolute; z-index: 4; inset-block-start: calc(100% + 0.375rem); inset-inline: 0; box-sizing: border-box; border: 2px solid var(--ubc-color-control); border-radius: var(--ubc-radius); background: var(--ubc-color-page); box-shadow: 0 10px 28px rgb(0 0 0 / 0.2) }
  .field .inside .drop { position: relative; inset: auto; margin-block-start: 0.375rem }
  .field .drop > * { box-sizing: border-box; max-block-size: max(6rem, min(19rem, var(--_pick-room, 19rem))); margin: 0; overflow: auto; overscroll-behavior: contain }
  .field .drop .nothing, .field .drop .hint { padding: 1rem }
  .field .drop ul { position: relative; padding: 0.25rem }
  .field .drop li { align-items: start; justify-content: start; gap: 0.5rem; min-block-size: max(44px, 2.75rem); padding: 0.5rem 0.625rem; border: 0; border-radius: var(--ubc-radius); line-height: 1.3; cursor: pointer }
  .field .drop li:hover { background: var(--ubc-color-surface) }
  .field .drop li.at { background: var(--ubc-color-surface); outline: 2px solid var(--ubc-color-action); outline-offset: -2px }
  .field .drop li[aria-disabled="true"] { color: var(--ubc-color-muted); cursor: not-allowed }
  .field .drop .tick { flex: none; inline-size: 1.25rem; color: var(--ubc-color-action); font-weight: 800 }
  .field .drop b { text-decoration: underline; text-underline-offset: 3px }
`

let count = 0
const ids = new WeakMap<HTMLInputElement, string>()
/** The id of the option for this box. */
const idOf = (input: HTMLInputElement) => ids.get(input) ?? (ids.set(input, `option-${++count}`), `option-${count}`)
/** What an option shows now, so that a drawing of 300 writes only what is new. */
const shown = new WeakMap<Element, string>()

export const layout: Layout = ({
  host,
  root,
  title,
  error,
  chosen,
  search,
  input,
  nothing,
  slot,
  limit,
  detail,
  say,
}) => {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: Node[]) => {
    const part = Object.assign(document.createElement(tag), { className })
    part.append(...inside)
    return part
  }
  const most = limit(),
    label = search.firstElementChild!
  const arrow = make('button', 'arrow'),
    list = make('ul', '')
  const box = make('div', 'box', chosen, input, arrow),
    hint = make('p', 'hint'),
    drop = make('div', 'drop', list, nothing, hint)
  const end = make('div', 'end'),
    combo = make('div', 'combo', box, drop, end)
  const real = make('div', '', slot)
  real.hidden = true
  setWords(hint, ['Type to search.'])
  title.id = 'title'
  const left = make('p', 'left') // the words that a person left in the field
  left.hidden = true
  search.replaceChildren(label, most, error, combo, left)
  const group = make('div', 'field', title, search)
  group.role = 'group'
  group.setAttribute('aria-labelledby', 'title')
  Object.assign(arrow, { type: 'button', lang: 'en', tabIndex: -1 }) // the keys do the same, so Tab passes it
  Object.assign(list, { id: 'list', role: 'listbox', tabIndex: -1 })
  list.setAttribute('aria-labelledby', 'title')
  Object.assign(input, { type: 'text', role: 'combobox', ariaAutoComplete: 'list', spellcheck: false })
  input.setAttribute('aria-controls', 'list')
  root.append(group, real)

  const listeners = new AbortController(),
    { signal } = listeners
  const view = visualViewport!
  let isOpen = false
  let found: Choice[] = []
  let typed = ''
  /** The box of the active option. Only typed words and keys make one active, because Enter chooses it. */
  let at: HTMLInputElement | undefined
  /** The person typed, and the first option of the next answer becomes active. */
  let waits = false
  /** The person went to the active option with Down or Up. Only then Enter takes a choice away. */
  let isPointed = false
  let marked: HTMLElement | null = null
  /** The dialog of the app around the open list. */
  let dialog: Element | null = null
  let isDown = false
  let closing: ReturnType<typeof setTimeout> | undefined

  const activate = () => {
    const before = marked
    marked = at && !list.hidden ? root.getElementById(idOf(at)) : null
    if (marked === before) return // the person can have scrolled the list
    before?.classList.remove('at')
    if (!marked) return input.removeAttribute('aria-activedescendant')
    marked.classList.add('at')
    input.setAttribute('aria-activedescendant', marked.id)
    show()
  }
  /** Brings the active option in sight. */
  const show = () => {
    if (!marked) return
    const { offsetTop, offsetHeight } = marked
    if (offsetTop < list.scrollTop) list.scrollTop = offsetTop - 4
    else if (offsetTop + offsetHeight > list.scrollTop + list.clientHeight)
      list.scrollTop = offsetTop + offsetHeight - list.clientHeight + 4
  }
  const draw = () => {
    const isShown = isOpen && found.length > 0
    drop.hidden = !isOpen
    list.hidden = !isShown
    hint.hidden = isShown || !nothing.hidden // a server searches, and nothing is chosen yet
    if (isShown) {
      list.ariaMultiSelectable = String(found[0]!.input.type === 'checkbox')
      drawEach(
        list,
        found,
        ({ input }) => idOf(input),
        (id) => {
          const tick = make('span', 'tick')
          tick.ariaHidden = 'true'
          return Object.assign(
            make('li', '', tick, make('span', '', make('span', ''), new Text(' '), make('span', 'note'))),
            { id, role: 'option' },
          )
        },
        (option, { input, label, group, note }) => {
          const more = [note, group].filter(Boolean).join(', '),
            lang = languageOf(input)
          const isShut = input.ariaDisabled === 'true' || input.matches(':disabled')
          const now = JSON.stringify([typed, label, more, lang, input.checked, isShut])
          if (shown.get(option) === now) return
          shown.set(option, now)
          const [tick, words] = option.children as unknown as [HTMLElement, HTMLElement]
          const [name, small] = words.children as unknown as [HTMLElement, HTMLElement]
          name.replaceChildren(
            ...parts(typed, label).map(({ text, hit }) => (hit ? make('b', '', new Text(text)) : text)),
          )
          setText(small, more)
          setText(tick, input.checked ? '✓' : '')
          setLanguage(words, lang)
          option.ariaSelected = String(input.checked)
          option.ariaDisabled = isShut ? 'true' : null
        },
      )
    }
    input.ariaExpanded = String(isShown)
    setText(arrow, drop.hidden ? '▾' : '▴')
    arrow.ariaLabel = drop.hidden ? 'Open the list' : 'Close the list'
    activate()
  }

  const topOf = (part: Element) => part.getBoundingClientRect().top
  /** Gives the list this height at most. An active option that is in sight stays so. */
  const give = (room: string) => {
    const isSeen =
      marked &&
      marked.offsetTop < list.scrollTop + list.clientHeight &&
      marked.offsetTop + marked.offsetHeight > list.scrollTop
    drop.style.setProperty('--_pick-room', room)
    if (isSeen) show()
  }
  /** The list ends above the lower edge of the window, and above the keyboard of a phone. */
  const fit = () => {
    if (drop.hidden) return
    give(`${Math.floor(dialog ? view.height * 0.4 : view.offsetTop + view.height - topOf(drop) - 12)}px`)
    if (dialog) drop.style.minBlockSize = `${drop.offsetHeight}px` // else the dialog changes its height at each key
  }
  /** Puts the field at this place on the screen: the arrow is always at its lower edge. What is above it moves, and not what is under a finger. */
  const keep = (top: number) => {
    if (drop.hidden) return
    combo.style.marginBlockStart = ''
    let moved = back(host, arrow, top)
    if (moved >= 1) {
      // the page ends too soon, so it gets longer until the list closes
      end.style.blockSize = `${Math.ceil(Math.max(innerHeight, document.documentElement.clientHeight) - topOf(end) + moved)}px`
      moved = back(host, arrow, top)
    }
    // The page is at its top. A dialog in the middle of the window grows on both sides, so there it takes more than one step.
    for (let gap = 0, step = 0; moved <= -1 && step < 8; step++) {
      combo.style.marginBlockStart = `calc(0.5rem + ${(gap -= moved)}px)`
      moved = back(host, arrow, top)
    }
    fit()
  }
  /** With little room below the field, the page scrolls. The field itself stays in sight, also when that leaves less for the list. */
  const bring = () => {
    if (drop.hidden) return
    drop.style.minBlockSize = ''
    give('12rem')
    if (dialog) fit()
    const around = dialog?.getBoundingClientRect()
    const above = topOf(input) - Math.max(view.offsetTop, around?.top ?? 0)
    const more = Math.max(
      0,
      drop.getBoundingClientRect().bottom + 8 - Math.min(view.offsetTop + view.height, around?.bottom ?? Infinity),
    )
    const most = above - Math.min(80, view.height / 6)
    keep(topOf(arrow) - (above < 8 ? above - 8 : Math.min(more, Math.max(0, most))))
  }
  const open = () => {
    if (isOpen) return
    clearTimeout(closing)
    isOpen = true
    dialog = host.closest('dialog, [role="dialog"]')
    combo.classList.toggle('inside', !!dialog)
    combo.style.paddingBlockEnd = ''
    draw()
    bring()
    if (!hint.hidden) say(() => ['Type to search.'])
  }
  const close = () => {
    if (!isOpen) return
    if (drop.contains(root.activeElement)) input.focus()
    isOpen = waits = false
    at = undefined
    if (dialog) combo.style.paddingBlockEnd = `${topOf(end) - box.getBoundingClientRect().bottom}px`
    draw()
    tidy()
  }
  /** After the list closes, or the focus goes. The page moves then, so this waits until a press is over. */
  const tidy = () => {
    clearTimeout(closing)
    closing = setTimeout(() => {
      if (isDown) return tidy()
      end.style.blockSize = combo.style.marginBlockStart = combo.style.paddingBlockEnd = ''
      if (!root.activeElement) leave() // in another window or tab, the field is still the active element
    }, 400)
  }
  /** Words that stay in the field look like an answer, and they do not post. */
  const leave = () => {
    const theirs = input.value.trim()
    if (!input.value) return
    input.value = ''
    input.dispatchEvent(new Event('input'))
    if (!theirs) return
    const words = ['“', { theirs }, '” is not chosen. Choose it from the list.']
    setWords(left, words)
    left.hidden = false
    say(() => words)
  }
  const cannot = () => say(() => ['You cannot change this one.'])
  /** Chooses, or takes away, and says so. At the most, the element itself says why nothing happens. */
  const set = (choice: Choice, on: boolean) => {
    const { input, label } = choice,
      more = detail(choice),
      top = topOf(arrow)
    if (!host.set(input, on)) {
      if (input.matches(':disabled')) cannot()
      return false
    }
    say(() => [
      { theirs: more ? `${label}, ${more}` : label, lang: languageOf(input) },
      `, ${on ? 'chosen' : 'removed'}. ${host.chosen().length} chosen.${on && most.dataset.state === 'full' ? ` ${most.textContent}` : ''}`,
    ])
    left.hidden = true
    keep(top)
    return true
  }
  const press = (choice: Choice) => {
    const { type, checked } = choice.input,
      isOne = type === 'radio'
    if (set(choice, isOne || !checked) && isOne) {
      input.value = ''
      input.dispatchEvent(new Event('input'))
      close()
    }
  }

  for (const name of ['pointerdown', 'pointerup', 'pointercancel'])
    addEventListener(
      name,
      () => {
        isDown = name === 'pointerdown'
      },
      { signal, capture: true },
    )

  /** The last press on an option, or the one that opened the list. */
  let last = { time: -1000, x: 0, y: 0, option: list as Element }
  // The second press of two quick ones can meet something else at the same place: Save, when the list closed, or another option.
  // It does nothing then. A press at another place counts, and so does a key, which has no `detail`.
  for (const name of ['mousedown', 'click'] as const)
    addEventListener(
      name,
      (event) => {
        if (
          !event.detail ||
          event.timeStamp - last.time > 400 ||
          Math.hypot(event.clientX - last.x, event.clientY - last.y) > 20 ||
          event.composedPath().includes(last.option)
        )
          return
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { signal, capture: true },
    )

  input.addEventListener(
    'input',
    () => {
      left.hidden = true
      if (input.value) open()
    },
    { signal },
  )
  input.addEventListener(
    'keydown',
    (event) => {
      // The key belongs to an input method, for example Enter at the end of a Japanese word. Safari says that only with 229.
      if (event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey) return
      const { key } = event
      if (key === 'ArrowDown' || key === 'ArrowUp') {
        event.preventDefault()
        const step = key === 'ArrowDown' ? 1 : -1,
          last = found.length - 1
        const now = found.findIndex(({ input }) => input === at)
        waits = false
        isPointed = true
        at = found[now < 0 || !found[now + step] ? (step > 0 ? 0 : last) : now + step]?.input
        if (!isOpen) return open()
        activate()
        show()
        marked?.scrollIntoView({ block: 'nearest', behavior: 'instant' }) // the person can have scrolled the dialog
      } else if ((key === 'Home' || key === 'End') && !event.shiftKey) {
        // on a Mac, these scroll the page
        event.preventDefault()
        const place = key === 'Home' ? 0 : input.value.length
        input.setSelectionRange(place, place)
      } else if (key === 'Enter') {
        event.preventDefault()
        const choice = found.find(({ input }) => input === at)
        if (list.hidden || !choice || event.repeat || (choice.input.checked && !isPointed)) return
        press(choice)
        isPointed = false
        input.select() // so that the next words start a new search
      } else if (key === 'Backspace' && !input.value && !event.repeat) {
        // a held key only empties the field
        const last = host.chosen().at(-1)
        if (last) set(last, false)
      }
    },
    { signal },
  )
  combo.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || drop.hidden || event.isComposing || event.keyCode === 229) return
    event.preventDefault() // a dialog around the element stays open
    event.stopPropagation()
    close()
  })
  // The focus stays in the field, so the keyboard of a phone stays too.
  drop.addEventListener('mousedown', (event) => event.preventDefault())
  box.addEventListener('mousedown', (event) => {
    if (event.target !== input && !chosen.contains(event.target as Node)) event.preventDefault()
  })
  box.addEventListener('click', (event) => {
    if (event.composedPath().includes(chosen)) return // Remove took its own button away already
    input.focus()
    if (event.target === arrow && !drop.hidden) return close()
    if (isOpen) return
    at = undefined
    open()
    last = { time: event.timeStamp, x: event.clientX, y: event.clientY, option: box }
  })
  list.addEventListener('click', ({ target, timeStamp, clientX, clientY }) => {
    const option = (target as Element).closest('li')
    const choice = found.find(({ input }) => idOf(input) === option?.id)
    if (!option || !choice) return
    at = undefined
    waits = false
    press(choice)
    activate()
    last = { time: timeStamp, x: clientX, y: clientY, option }
  })
  group.addEventListener('focusout', tidy)
  combo.addEventListener('focusout', ({ relatedTarget }) => {
    if (relatedTarget !== input && !drop.contains(relatedTarget as Node | null)) close()
  })
  // A tap on the page does not always take the focus away. A touch that scrolls the page sends no pointerup.
  document.addEventListener(
    'pointerup',
    (event) => {
      if (event.pointerType !== 'mouse' && !event.composedPath().includes(combo)) close()
    },
    { signal, capture: true },
  )
  let height = view.height
  view.addEventListener(
    'resize',
    () => {
      const isKeyboard = height - view.height > 120 // and not only the bar of the browser, which comes and goes while a person scrolls
      height = view.height
      if (isKeyboard) bring()
      else fit()
    },
    { signal },
  )
  view.addEventListener('scroll', fit, { signal })
  document.addEventListener('scroll', fit, { signal, capture: true, passive: true })
  draw()

  return {
    control: input,
    changed() {
      const isWrong = !!host.querySelector(':scope > .ubc-error')
      box.classList.toggle('wrong', isWrong)
      input.ariaInvalid = isWrong ? 'true' : null
      if (isOpen) draw()
    },
    searched(now, words) {
      const isNew = words !== typed,
        first = now.find(({ input }) => !input.checked),
        top = topOf(arrow)
      const isSame = now.length === found.length && now.every(({ input }, i) => input === found[i]!.input)
      found = now
      typed = words
      if (isNew || (at && !now.some(({ input }) => input === at))) {
        at = undefined
        waits = !!words
      }
      // While a server searches, the old answer still shows, also when the page draws again. Enter must not take one of that.
      if (waits && first && (matches(words, first) || !(isNew || isSame))) {
        at = first.input
        waits = isPointed = false
      }
      if (!isOpen) return
      if (isNew) list.scrollTop = 0
      draw()
      keep(top) // a shorter list can make the page shorter
    },
    stop() {
      listeners.abort()
      clearTimeout(closing)
      isOpen = false
      search.replaceChildren(label, input)
      input.type = 'search'
      for (const name of [
        'role',
        'aria-autocomplete',
        'aria-controls',
        'aria-expanded',
        'aria-activedescendant',
        'aria-invalid',
        'spellcheck',
      ])
        input.removeAttribute(name)
    },
  }
}
