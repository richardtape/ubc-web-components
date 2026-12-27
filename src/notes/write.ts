// How a person adds a note: they choose words, and then they write in the form of the app. It has the row above the text too.
// The form is never copied and never emptied. When it closes, what the person wrote stays in it.
import { languageOf, setLanguage, setWords, type Words } from '../language.ts'
import type { Shown } from '../elements/notes.ts'
import { anchorFor, find, isCut, ours, type Anchor, type Place, type textOf } from './find.ts'
import type { Word, WordName } from './words.ts'

type Text = ReturnType<typeof textOf>

// `styles.spec.ts` reads these with no names of ours, so [data-ubc-note] is written out here.
export const writeStyles = `
  .ubc-notes-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin: 0 0 1.25rem; color: var(--ubc-color-muted) }
  .ubc-notes-bar:has(button) { min-block-size: var(--ubc-control-height, 3rem) }
  .ubc-notes-bar > span:first-of-type { display: contents }
  .ubc-notes-bar > p { flex: 1 0 100%; max-inline-size: none; margin: 0 }
  .ubc-notes-bar button, .ubc-notes-write button, .ubc-notes-pick { margin: 0 }
  ubc-notes[data-ubc-choosing] > .ubc-notes-bar button { padding-inline: 0.75rem }
  .ubc-notes-write button { min-block-size: 2.75rem; padding-inline: 0.5rem; font-size: 0.9375rem }
  :is(.ubc-notes-bar, .ubc-notes-write) [aria-disabled="true"] { opacity: 0.55; cursor: not-allowed }
  /* The buttons stay in sight, however far down the sentence is. */
  ubc-notes[data-ubc-choosing] > .ubc-notes-bar { position: sticky; inset-block-start: 0; z-index: 4; box-sizing: border-box; max-block-size: 60dvh; overflow: auto; padding: 0.75rem 1rem; border-radius: var(--ubc-radius); background: var(--ubc-color-surface); color: var(--ubc-color-text) }
  ubc-notes[data-ubc-choosing] > .ubc-notes-bar + * { cursor: pointer }
  /* What is sticky stays in its row of a grid. So the row lies over all of them, and the text begins below it. */
  ubc-notes[data-ubc-wide][data-ubc-choosing] > .ubc-notes-bar { grid-row: 1 / -1; align-self: start }
  ubc-notes[data-ubc-wide][data-ubc-choosing] > .ubc-notes-bar + * { grid-row: 1; margin-block-start: var(--_ubc-bar) }
  ubc-notes[data-ubc-wide][data-ubc-choosing] > section[data-ubc-note] { grid-row: 2 }

  /* Safari knows only the name with -webkit-. */
  ubc-notes > button.ubc-notes-pick { -webkit-user-select: none; user-select: none; position: absolute; z-index: 6; grid-column: 1 / -1; box-shadow: 0 4px 16px rgb(0 0 0 / 0.3) }
  ubc-notes > button.ubc-notes-pick[data-ubc-fixed] { position: fixed; inset-inline: 1.25rem; margin-inline: auto }

  ubc-notes form[data-ubc-note] { box-sizing: border-box; max-inline-size: var(--ubc-prose-width, 68ch); padding: 0.75rem; border-radius: var(--ubc-radius); background: var(--ubc-color-surface); font-size: 1rem; line-height: 1.5 }
  ubc-notes form[data-ubc-note] ubc-writing > label { font-size: inherit }
  /* On a phone all of this has room in the panel. The field grows with its words. */
  ubc-notes form[data-ubc-note] textarea { min-block-size: 5rem; margin-block: 0.25rem 0.5rem }
  ubc-notes form[data-ubc-note] > button { inline-size: auto; min-block-size: var(--ubc-control-height, 3rem) }
  ubc-notes article form[data-ubc-note] { margin: 0.5rem 0 1.5rem }
  .ubc-notes-panel form[data-ubc-note] { padding: 0; background: none }
  .ubc-notes-write { margin-block-end: 1rem }
  .ubc-notes-write > p { margin: 0; font-weight: 700 }
  .ubc-notes-write > blockquote { margin: 0.25rem 0 0.75rem }
  .ubc-notes-write > div { display: flex; flex-wrap: wrap; gap: 0.5rem }
  .ubc-notes-write > div > p { margin: 0; flex: 1 0 100% }
  @media print { .ubc-notes-bar button, .ubc-notes-pick { display: none } }
`

const hasWord = (text: string) => /[\p{L}\p{N}]/u.test(text)
/** Fields that a person types in, or that use Escape themselves. */
const fields = 'textarea, select, input:not([type="checkbox"], [type="radio"], [type="submit"], [type="button"])'
/** A person typed in this field. Escape by habit must not take that out of sight. */
export const isTypedIn = (part: EventTarget | null): boolean =>
  part instanceof Element &&
  part.matches(fields) &&
  !part.matches('select, [type="hidden"]') &&
  !!(part as HTMLInputElement).value.trim()

type Around = {
  element: HTMLElement
  word: Word
  say(words: Words): void
  changed(): void
  /** A person starts to choose or to write. Where only one note can be open, the open one closes. */
  begin(): void
}
export type Writer = {
  /** The place for the buttons of a layout, in the row above the text. */
  bar: HTMLElement
  /** Before the text is read: finds the form, and puts our parts where they belong. */
  prepare(text: HTMLElement): void
  /** With the text of this drawing. `form` goes to the layout, and `at` is its place in the text. `lit` are the words to paint. */
  draw(read: Text, count: number): { form?: Shown; at: number; lit?: Range | undefined }
  /** After the layout: the focus, the scroll and the button of a selection. */
  finish(): void
  isIn(part: EventTarget | null): boolean
  /** Another note opens. The words and their place stay. */
  pause(): void
  /** Escape. It says whether the key was for this. */
  escape(target: EventTarget | null): boolean
  /** The form goes back to its place in the HTML of the app. */
  putBack(): void
  listen(): void
  stop(): void
}

export function writer({ element, word, say, changed, begin }: Around): Writer {
  let text: HTMLElement
  /** The text of the last drawing. */
  let read: Text
  let form: HTMLFormElement | undefined
  /** It keeps the place of the form in the HTML of the app. */
  const home = document.createComment('')
  let isHome = true
  let mode: 'rest' | 'choose' | 'write' = 'rest'
  /** The words of the note that the person writes. They stay while the form is closed for another note. */
  let anchor: Anchor | undefined
  /** Where they stand in the text `known`. Without it, they are not there now. */
  let place: Place | undefined
  let known: string | undefined
  let sentences: Place[] = []
  let sentence = 0
  /** The person went to another sentence, so the page shows it. */
  let isNews = false
  /** The words that a person selected, in the text `pickedIn`. */
  let picked: Place | undefined
  let pickedIn: string | undefined
  /** What gets the focus after the next drawing. `stays`: the page does not move for it. */
  let next: { part(): HTMLElement | undefined; stays?: boolean } | undefined
  /** The person started from a selection, and the row can be far away. */
  let isFar = false
  /** They wanted to write about other words, and got this note back. */
  let isUnfinished = false

  // ---- Our parts ----

  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = '') => {
    const part = document.createElement(tag)
    if (className) {
      part.className = className
      part.setAttribute(ours, '')
    }
    return part
  }
  const buttons: [HTMLElement, WordName][] = []
  const button = (name: WordName, press: () => void, className = 'quiet') => {
    const part = Object.assign(document.createElement('button'), { type: 'button', className })
    part.addEventListener('click', () => {
      if (part.ariaDisabled !== 'true') press()
    })
    buttons.push([part, name])
    return part
  }
  /** Not `disabled`, which loses the focus. */
  const allow = (part: HTMLElement, isOn: boolean) => {
    part.ariaDisabled = isOn ? null : 'true'
  }

  const row = make('div', 'ubc-notes-bar')
  const bar = make('span')
  const count = make('span')
  const hint = make('p')
  const add = button('add', () => (anchor ? open() : choose()))
  const back = button('sentenceBefore', () => go(sentence - 1))
  const on = button('nextSentence', () => go(sentence + 1))
  const take = button(
    'chooseThis',
    () => {
      const now = sentences[sentence]
      if (now) write(now, false)
    },
    '',
  )
  const end = button('stop', () => rest())
  const choosing = [hint, back, on, take, end]

  const pick = button(
    'addHere',
    () => {
      if (!picked || pickedIn !== read.text) return
      // A note that waits stays on its own words. An empty one can have others.
      if (mode === 'rest' && anchor && isTyped()) {
        getSelection()?.removeAllRanges()
        open()
        isUnfinished = true
        say([word('unfinished')])
      } else write(picked, true)
    },
    'ubc-notes-pick',
  )
  pick.setAttribute(ours, '')
  pick.hidden = true

  const head = make('div', 'ubc-notes-write')
  const unfinished = make('p')
  const about = make('p')
  const quote = make('blockquote')
  const tools = make('div')
  const notThere = make('p')
  const later = button('startLater', () => shorten(1, 0))
  const earlier = button('endEarlier', () => shorten(0, 1))
  const again = button('chooseAgain', () => choose())
  tools.append(notThere, later, earlier, again)
  head.append(unfinished, about, quote, tools)
  const cancel = button('cancel', () => close())
  cancel.setAttribute(ours, '')

  // ---- The words ----

  const splitter = (granularity: 'word' | 'sentence') => {
    try {
      return new Intl.Segmenter(languageOf(text) || undefined, { granularity })
    } catch {
      return new Intl.Segmenter(undefined, { granularity }) // the page has a language that is none, such as "english"
    }
  }
  const wordsOf = (words: string) => [...splitter('word').segment(words)].filter(({ isWordLike }) => isWordLike)
  const quoteOf = ({ start, end }: Place) => read.text.slice(start, end)
  /** Words of the text, for a screen reader. */
  const sayText = (words: string, ...before: Words) => say([...before, { theirs: words, lang: languageOf(text) }])

  /** The sentences of the text. One never goes from a paragraph into the next. */
  const sentencesOf = () => {
    const split = splitter('sentence')
    return read.starts.flatMap((from, i) =>
      [...split.segment(read.text.slice(from, read.starts[i + 1]))]
        .filter(({ segment }) => hasWord(segment))
        .map(({ segment, index }) => ({ start: from + index, end: from + index + segment.trimEnd().length })),
    )
  }
  /** Half a word at an end becomes a whole one, where the language has a space between words. */
  const grow = ({ start, end }: Place): Place => {
    const all = splitter('word').segment(read.text)
    const cutAt = (i: number) => isCut(read.text.slice(Math.max(0, i - 2), i), read.text.slice(i, i + 2))
    const last = all.containing(end - 1)!
    return {
      start: cutAt(start) ? all.containing(start)!.index : start,
      end: cutAt(end) ? last.index + last.segment.length : end,
    }
  }
  const setPlace = (now: Place) => {
    place = now
    known = read.text
    anchor = anchorFor(known, now.start, now.end)
  }

  // ---- What a person does ----

  const isTyped = () => [...form!.elements].some((part) => isTypedIn(part) && part !== field('quote'))
  const open = () => {
    begin()
    mode = 'write'
    isUnfinished = false
    next = {
      part: () => {
        const all = [...form!.elements].filter(
          (part): part is HTMLElement => part.checkVisibility() && part.matches(':enabled'),
        )
        return all.find((part) => part.matches(fields)) ?? all[0]
      },
    }
    changed()
  }
  const write = (now: Place, isFromSelection: boolean) => {
    picked = undefined
    setPlace(now)
    isFar = isFromSelection
    getSelection()?.removeAllRanges()
    open()
  }
  const toRow = () => {
    next = { part: () => add, stays: isFar }
  }
  const close = () => {
    mode = 'rest'
    anchor = place = undefined
    toRow()
    changed()
  }

  const choose = () => {
    begin()
    mode = 'choose'
    isFar = false
    sentences = sentencesOf()
    sentence = sentences.findIndex(({ start, end }) => read.rangeOf(start, end).getBoundingClientRect().top >= 0)
    if (sentence < 0) sentence = sentences.length - 1
    next = { part: () => on, stays: true }
    tell(word('choose'), ' ')
  }
  const go = (to: number) => {
    sentence = to
    tell()
  }
  const tell = (...before: Words) => {
    isNews = true
    const now = sentences[sentence]
    if (now) sayText(quoteOf(now), ...before)
    changed()
  }
  /** Choosing or writing ends for now. The words and their place stay. */
  const rest = () => {
    mode = 'rest'
    toRow()
    changed()
  }

  const shorten = (fromStart: number, fromEnd: number) => {
    const { start } = place!
    const words = wordsOf(quoteOf(place!))
    const last = words.at(-1 - fromEnd)!
    // At the side that stays, the signs beside the word stay too.
    setPlace({
      start: fromStart ? start + words[1]!.index : start,
      end: fromEnd ? start + last.index + last.segment.length : place!.end,
    })
    sayText(anchor!.quote)
    changed()
  }

  /** While a person chooses, a press on a sentence takes it, also on a link in it. */
  element.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element
      if (
        mode !== 'choose' ||
        !text.contains(target) ||
        target.closest(`[${ours}], button, input, select, textarea, label, summary`)
      )
        return
      if (!getSelection()?.isCollapsed) return // they select words, and that has its own button
      event.preventDefault()
      let nearest = 40 // between two lines there is room that belongs to none
      let found: Place | undefined
      for (const each of sentences)
        for (const { left, right, top, bottom } of read.rangeOf(each.start, each.end).getClientRects()) {
          const away = Math.hypot(
            Math.max(left - event.clientX, 0, event.clientX - right),
            Math.max(top - event.clientY, 0, event.clientY - bottom),
          )
          if (away < nearest) [nearest, found] = [away, each]
        }
      if (found) write(found, true)
    },
    true,
  )

  /** An app that sends with a script empties its form when its server has the note. */
  element.addEventListener('reset', (event) => {
    if (event.target !== form) return
    setTimeout(() => {
      if (event.defaultPrevented) return
      const hasFocus = form!.contains((element.getRootNode() as Document).activeElement)
      isFar = true
      close()
      if (!hasFocus) next = undefined
    })
  })

  // ---- The form ----

  /** A field of the app with this name, or a hidden one of ours. */
  const field = (name: string) => {
    let input = form!.querySelector<HTMLInputElement>(`[name="${name}"]`)
    if (!input) {
      input = Object.assign(document.createElement('input'), { type: 'hidden', name })
      form!.append(input)
    }
    return input
  }
  const fill = (name: string, value: string) => {
    const input = field(name)
    if (input.value === value) return
    input.value = value
    input.dispatchEvent(new Event('input', { bubbles: true })) // an app can listen
  }
  const learn = (found: HTMLFormElement) => {
    forget()
    form = found
    element.insertBefore(home, form) // `form.before` can be the field with that name
    form.setAttribute(ours, '')
    // The server sends the form back when it refused the note. The browser can put words in it too, when a person loads the page again.
    const { value } = field('quote')
    if (!value.trim()) return
    const [before, after] = ['before', 'after'].map(
      (name) => form!.querySelector<HTMLInputElement>(`[name="${name}"]`)?.value,
    )
    anchor = { quote: value, before, after, at: parseInt(field('at').value) }
    known = undefined
    mode = 'write'
    isFar = true
  }
  const forget = () => {
    form?.remove()
    home.remove()
    form = anchor = place = undefined
    mode = 'rest'
  }

  // ---- The button of a selection ----

  /** A person moves the mouse to select. The button comes when they let go. */
  let isDragging = false
  /** The button is pressed. Safari takes the selection away before the click comes. */
  let isHeld = false
  let frame = 0
  /** The person goes on with the Tab key. Safari takes the selection away then, and the button must stay in reach. */
  let isTab = false

  const findPicked = (): Place | undefined => {
    const selection = getSelection()
    // While a person writes, another selection is only for copying. It must not change the words of their note.
    if (!form || (mode === 'write' && place) || !selection?.rangeCount || selection.isCollapsed) return
    let range = selection.getRangeAt(0)
    // "Select all" is not about words of the text.
    if (!text.contains(range.startContainer) && !text.contains(range.endContainer)) return
    // Chrome can end a triple click in our shadow root, after the text. A Range cannot say that: it gives the start of the element,
    // and turns around. Then its end is where the painted words begin, and they go to the end of the text.
    if (range.startContainer === element && !range.startOffset) {
      const { endContainer, endOffset } = range
      range = document.createRange()
      range.selectNodeContents(text)
      range.setStart(endContainer, endOffset)
    }
    try {
      const now = read.placeOf(range)
      return now && hasWord(quoteOf(now)) ? grow(now) : undefined
    } catch {
      return // the app changed its text, and the next drawing looks again
    }
  }
  const look = () => {
    if (isHeld || !read) return
    const now = findPicked()
    if (isDragging && now) return
    if (!now && picked && pickedIn === read.text && mode !== 'write' && (isTab || pick.matches(':focus'))) return
    picked = now
    pickedIn = read.text
    pick.hidden = !now
    if (now) putPick(read.rangeOf(now.start, now.end))
  }
  /** It never covers the words. A phone puts its own menu at the words, so there the button stands at an edge of the window. */
  const putPick = (range: Range) => {
    const { top, bottom } = range.getBoundingClientRect()
    const { right } = [...range.getClientRects()].at(-1)!
    const panel = element.querySelector<HTMLElement>('.ubc-notes-panel > div')?.offsetHeight ?? 0
    const isFixed = matchMedia('(pointer: coarse)').matches
    pick.toggleAttribute('data-ubc-fixed', isFixed)
    const size = pick.offsetHeight + (isFixed ? 24 : 10)
    const isAbove = bottom + size > innerHeight - panel && top > size
    const { style } = pick
    if (isFixed) {
      style.left = ''
      style.top = isAbove ? '1rem' : 'auto'
      style.bottom = isAbove ? 'auto' : `calc(${panel}px + 1rem)`
    } else {
      const all = element.getBoundingClientRect()
      style.bottom = ''
      style.top = `${(isAbove ? top - size : bottom + 10) - all.top}px`
      style.left = `${Math.max(0, Math.min(right - all.left - pick.offsetWidth / 2, all.width - pick.offsetWidth))}px`
    }
  }
  const lookSoon = () => {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(look)
  }
  pick.addEventListener('pointerdown', () => {
    isHeld = true
  })
  pick.addEventListener('mousedown', (event) => event.preventDefault()) // the selection stays
  pick.addEventListener('click', () => {
    isHeld = false
  })
  const onDown = ({ pointerType, target }: PointerEvent) => {
    isTab = false
    isDragging = pointerType === 'mouse' && target !== pick
  }
  const onKey = ({ key }: KeyboardEvent) => {
    isTab = key === 'Tab' || (isTab && /^(Alt|Shift)$/.test(key))
  }
  const onUp = () => {
    isDragging = false
    lookSoon()
    if (isHeld)
      setTimeout(() => {
        isHeld = false
        look()
      }, 400) // the finger went away from the button, so no click comes
  }
  const listeners = [
    ['selectionchange', lookSoon],
    ['keydown', onKey],
    ['pointerdown', onDown],
    ['pointerup', onUp],
    ['pointercancel', onUp],
  ] as [string, EventListener][]

  return {
    bar,
    prepare(now) {
      text = now
      const found = element.querySelector<HTMLFormElement>(':scope > form[slot="write"]')
      if (found && found !== form) learn(found)
      else if (form && (home.parentNode !== element || (isHome && !element.contains(form))))
        forget() // the app took it away
      else if (form && !element.contains(form)) home.after(form) // the app wrote its text again, and a layout had put the form there

      if (text.previousElementSibling !== row) text.before(row)
      if (!row.firstChild) row.append(bar, count)
      if (!form) {
        for (const part of [add, pick, ...choosing]) part.remove()
        return
      }
      if (!add.isConnected) {
        row.prepend(add)
        row.append(...choosing)
      }
      if (text.nextElementSibling !== pick) text.after(pick)
      if (head.parentNode !== form) form.prepend(head)
      if (cancel.parentNode !== form) form.append(cancel)
    },

    draw(now, all) {
      read = now
      setWords(count, [all ? word('count', { count: all }, all === 1) : word('none')])
      element.toggleAttribute('data-ubc-choosing', mode === 'choose')
      for (const part of [add, bar, count]) part.hidden = mode === 'choose' || (part === add && mode === 'write')
      if (!form) return { at: 0 }

      if (anchor && known !== read.text) {
        const was = place
        place = find(read.text, anchor)
        if (place) setPlace(place)
        else if (was && mode === 'write') say([word('notThere')])
        known = read.text
      }
      for (const [part, name] of buttons) setWords(part, [word(part === add && anchor ? 'goOn' : name)])
      setWords(hint, [word('choose')])
      setWords(about, [word('about')])
      setWords(unfinished, [word('unfinished')])
      unfinished.hidden = !isUnfinished
      setWords(notThere, [word('notThere')])

      for (const part of choosing) part.hidden = mode !== 'choose'
      if (mode === 'choose') {
        sentences = sentencesOf()
        sentence = Math.max(0, Math.min(sentence, sentences.length - 1))
        allow(back, sentence > 0)
        allow(on, sentence < sentences.length - 1)
        allow(take, sentences.length > 0)
        const each = sentences[sentence]
        return { at: 0, lit: each && read.rangeOf(each.start, each.end) }
      }

      const input = field('quote')
      for (const part of [input, ...(input.labels ?? [])]) part.hidden = true
      fill('quote', anchor?.quote ?? '')
      for (const name of ['before', 'after', 'at'] as const)
        fill(name, `${anchor?.[name] || (name === 'at' && place ? 0 : '')}`)
      if (mode !== 'write') return { at: 0 }

      if (quote.textContent !== anchor!.quote) quote.textContent = anchor!.quote
      setLanguage(quote, languageOf(text))
      notThere.hidden = again.hidden = !!place
      later.hidden = earlier.hidden = !place
      const canBeShorter = !!place && wordsOf(anchor!.quote).length > 1
      allow(later, canBeShorter)
      allow(earlier, canBeShorter)

      // When the words are gone, the form stands at the end.
      const size = read.text.length
      const at = place ?? { start: size - 1, end: size }
      const range = document.createRange()
      if (!size) range.selectNodeContents(text)
      return {
        form: {
          id: '',
          number: undefined,
          item: form,
          button: undefined,
          isOpen: true,
          range: size ? read.rangeOf(at.start, at.end) : range,
        },
        at: at.start,
        lit: place && read.rangeOf(at.start, at.end),
      }
    },

    finish() {
      if (mode !== 'write') this.putBack()
      isHome = form?.parentNode === element
      if (mode === 'choose') {
        const size = row.offsetHeight
        element.style.setProperty('--_ubc-bar', `calc(${size}px + 1.25rem)`)
        const each = sentences[sentence]
        if (isNews && each) {
          const { top, bottom } = read.rangeOf(each.start, each.end).getBoundingClientRect()
          const over = row.getBoundingClientRect().bottom
          const air = 16
          if (top < over + air || bottom > innerHeight - air)
            scrollBy({
              top: top - size - Math.max(air, (innerHeight - size - (bottom - top)) / 3),
              behavior: 'instant',
            })
        }
      } else element.style.removeProperty('--_ubc-bar')
      isNews = false
      const { part, stays = false } = next ?? {}
      next = undefined
      part?.()?.focus({ preventScroll: stays })
      look()
    },

    isIn: (part) => !!form?.contains(part as Node),
    pause() {
      mode = 'rest'
    },
    escape(target) {
      if (mode === 'choose') rest()
      else if (mode !== 'write' || !form!.contains(target as Node)) return false
      // A press by habit must not take work out of sight.
      else if (isTypedIn(target) || (target as Element).matches('select')) return true
      else if (isTyped()) rest()
      else close()
      return true
    },
    putBack() {
      if (!form) return
      form.style.top = ''
      if (home.nextSibling !== form) home.after(form)
    },
    listen() {
      for (const [name, on] of listeners) document.addEventListener(name, on)
    },
    stop() {
      for (const [name, on] of listeners) document.removeEventListener(name, on)
      cancelAnimationFrame(frame)
      row.remove()
      pick.remove()
    },
  }
}
