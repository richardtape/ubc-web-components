// The drawing of ubc-upload: each place with its button and its files, in the order of its layout, and one line for the whole
// element. It decides nothing about a file: it shows the state of the other parts, and a press calls a function of theirs.
// What is its own: where the focus goes when its part is gone, and whether the list of "line" is open.
import { arrange, childrenFor, drawEach } from '../base.ts'
import { plain, setWords, type Theirs, type Words } from '../language.ts'
import type { Desk, Drawing, Form, List, Sending } from './desk.ts'
import { drawLine, make, makeButton, makeLine, nextNumber, type Line } from './file-line.ts'
import { wordsOf } from './places.ts'
import { isInSight, isWrong, storedOf, takes, totalOf, type Place, type Row } from './rows.ts'
import type { WordName } from './words.ts'

/** The parts of one place. */
type Parts = {
  all: HTMLElement
  slot: HTMLSlotElement
  choose: HTMLButtonElement
  words: HTMLElement
  what: HTMLElement
  error: HTMLElement
  list: HTMLUListElement
  /** What the layout puts in order: the button, the files, and the parts below. */
  box: HTMLElement
  /** `sheets` and `places`, with no file yet. */
  none: HTMLElement
  /** `line`: how many are stored, and what is sent now. Then a bar for each file, the files with a problem, and all others. */
  summary: HTMLElement
  count: HTMLElement
  now: HTMLElement
  bars: HTMLElement
  trouble: HTMLUListElement
  more: HTMLDetailsElement
  files: HTMLElement
  /** The person opened or closed the list, so it stays as it is. */
  isTheirs: boolean
}
/** Where the focus is before a drawing: its part, its line, its place, and the lines after it. */
type Focus = { from: Element | null; line: Element | null; own: Element | null; after: Element[] }
/** The parts whose state it shows, and the functions that a press calls. */
type Needs = Pick<Desk, 'page' | 'sentences'> & {
  list: Pick<List, 'rows' | 'counted' | 'isMissed' | 'isAllFull' | 'isFull'>
  sending: Pick<Sending, 'isPosting' | 'remove' | 'tryAgain'>
  form: Pick<Form, 'missing' | 'focusMoved'>
}

/** Parts in a closed `<details>` have a place too, but nobody sees them, and they cannot have the focus. */
const isSeen = (part: Element | null | undefined): part is HTMLElement =>
  Boolean(part?.getClientRects().length) && !part!.matches('details:not([open]) > ul, details:not([open]) > ul *')

/** A person drops files with a mouse. With a finger, there is nothing to drop. */
const canDrop = matchMedia('(hover: hover) and (pointer: fine)')

/** How full the bar of one file is, in the layout "line". */
function barValue({ state, percent }: Row): number {
  if (state === 'stored') return 100
  return state === 'sending' ? percent : 0
}

class DrawingOfUpload implements Drawing {
  #host: HTMLElement
  #root: ShadowRoot
  #needs: Needs
  #all = make('div')
  /** What the app wrote outside its places. */
  #rest = make('slot')
  #places = new Map<Place, Parts>()
  #summary = make('p', 'summary')
  #lines = new Map<string, Line>()

  constructor(host: HTMLElement, root: ShadowRoot, needs: Needs) {
    this.#host = host
    this.#root = root
    this.#needs = needs
  }

  get parts(): HTMLElement[] {
    return [this.#all, this.#summary]
  }

  draw(): void {
    const focus = this.#findFocus()
    const { page, list } = this.#needs
    this.#all.className = page.layout === 'sheets' ? 'sheets' : `rows ${page.layout}`
    for (const place of this.#places.keys()) {
      if (page.places.includes(place)) continue
      this.#places.get(place)!.all.remove()
      this.#places.delete(place)
    }
    for (const place of page.places) this.#drawPlace(place)
    this.#arrange()
    for (const id of this.#lines.keys()) if (!list.rows.some((row) => row.id === id)) this.#lines.delete(id)
    this.drawSummary()
    this.#keepFocus(focus)
  }

  drawSummary(): void {
    const { page, list, sending } = this.#needs
    const [first] = page.places
    const isFull =
      (page.layout === 'places' ? list.isAllFull : list.isFull(first!) && first!.max > 1) &&
      list.rows.some(({ canRemove }) => canRemove)
    const words = this.#summaryWords(isFull)
    if (list.isMissed) words.unshift(this.#needs.sentences.word('missed'), ' ')
    this.#summary.classList.toggle('full', list.isMissed || (isFull && !sending.isPosting))
    this.#summary.hidden = !plain(words)
    setWords(this.#summary, words)
  }

  showOver(over?: Place): void {
    for (const [place, { box }] of this.#places) box.classList.toggle('over', place === over)
  }

  placeAt(event: DragEvent): Place | undefined {
    const path = event.composedPath()
    return this.#needs.page.open.find(
      (each) => each.holder === this.#host || path.includes(this.#places.get(each)!.all),
    )
  }

  chooseOf(place: Place): HTMLElement | undefined {
    return this.#places.get(place)?.choose
  }

  focusOn(row: Row): void {
    const line = this.#lines.get(row.id)!
    if (line.closest('details:not([open])')) {
      // the focus cannot go into a closed list
      const parts = this.#places.get(row.place)!
      parts.more.open = parts.isTheirs = true
    }
    const { again, remove } = line.parts
    ;(isSeen(again.button) ? again : remove).button.focus()
    this.keepInSight()
  }

  /** Safari takes a scroll back when it comes in the same frame as the lines do. */
  keepInSight(): void {
    const part = this.#root.activeElement
    if (part) requestAnimationFrame(() => part.scrollIntoView({ block: 'nearest' }))
  }

  #findFocus(): Focus {
    const from = this.#root.activeElement
    const line = from?.closest('li') ?? null
    const after: Element[] = []
    for (let each: Element | null = line; each; each = each.nextElementSibling) after.push(each)
    return { from, line, own: from?.closest('[part="place"]') ?? null, after }
  }

  #keepFocus({ from, line, own, after }: Focus): void {
    // A part that moves loses the focus. That is so when the layout changes, or the list of "line" opens or closes.
    if (isSeen(from) && this.#root.activeElement !== from) from.focus({ preventScroll: true })
    // The button with the focus is gone. The line itself comes next: *Remove* there would take away a file that the person wants.
    // In a closed list, it is the button that opens it.
    // When the line is gone too, it is the next Remove, then the button that chooses files. The same place comes first.
    if (!from || isSeen(from)) return
    const next = [
      line,
      line?.closest('details')?.firstElementChild,
      ...after.map((each) => each.querySelector('.remove')),
      own?.querySelector('[part="choose"]'),
      own?.querySelector('.remove'),
      ...this.#root.querySelectorAll('[part="choose"], .remove, summary'),
    ].find(isSeen)
    this.#needs.form.focusMoved(from, next)
    next?.focus()
  }

  /** Puts the places in the order of the page, and each child of the element in the slot of its place. */
  #arrange(): void {
    const { places } = this.#needs.page
    const all: HTMLElement[] = places.map((place) => this.#places.get(place)!.all)
    if (places[0]!.holder === this.#host) this.#rest.remove()
    else all.unshift(this.#rest)
    arrange(this.#all, all)
    for (const child of this.#host.children) {
      const place = places.find(({ holder }) => holder === child)
      const name = place ? this.#places.get(place)!.slot.name : ''
      if (child.slot !== name) child.slot = name
    }
  }

  #summaryWords(isFull: boolean): (string | Theirs)[] {
    const { page, list, sending, form, sentences } = this.#needs
    const takesFiles = page.places.some(({ input }) => input.isConnected)
    if (!takesFiles || (form.missing.size && !list.rows.length)) return []
    if (!list.rows.length) return page.layout === 'list' ? [sentences.word('none')] : []
    if (sending.isPosting) return [sentences.word('keepOpen')]
    if (!isFull) return []
    const max = page.layout === 'places' ? page.limit('max-files') : page.places[0]!.max
    return [sentences.word('full', { count: storedOf(list.rows), max })]
  }

  #makePlace(place: Place): Parts {
    const parts: Parts = {
      all: make('div', '', 'place'),
      slot: make('slot'),
      choose: makeButton('', () => place.input.click(), 'choose'),
      words: make('span'),
      what: make('span', 'voice'),
      error: make('p', 'error'),
      list: make('ul', '', 'list'),
      box: make('div', '', 'drop'),
      none: make('p', 'none'),
      summary: make('p', '', 'summary'),
      count: make('b'),
      now: make('span'),
      bars: make('div', 'bars'),
      trouble: make('ul', 'trouble', 'list'),
      more: make('details'),
      files: make('summary'),
      isTheirs: false,
    }
    const { all, slot, choose, words, what, error, list, box, summary, count, now, bars, trouble, more, files } = parts
    choose.append(words, ' ', what)
    error.id = `error-${nextNumber()}`
    choose.setAttribute('aria-describedby', error.id)
    list.role = trouble.role = 'list' // Safari takes the role away from a list with no marks
    bars.ariaHidden = 'true' // the words beside it say the same
    summary.append(count, now)
    more.append(files)
    more.addEventListener('toggle', () => this.draw())
    files.addEventListener('click', () => {
      parts.isTheirs = true
    })
    all.append(slot, box)
    return parts
  }

  #drawPlace(place: Place): void {
    let parts = this.#places.get(place)
    const isNew = !parts
    if (!parts) this.#places.set(place, (parts = this.#makePlace(place)))
    const { all, slot, error, box } = parts
    if (!all.isConnected) this.#all.append(all) // words look at the page for their language
    all.hidden = place.holder !== this.#host && place.holder.hidden // the app hides a place with its <div>
    const rows = this.#needs.list.rows.filter((row) => row.place === place)
    const name = place.holder === this.#host ? '' : error.id // any name that no other place has
    if (slot.name !== name) slot.name = name // for the same name again, Safari scrolls the page to its top
    this.#openList(place, parts, rows, isNew)
    // The same parts, in the order of the layout. A line of a file is never made again.
    const order = this.#orderOf(parts)
    arrange(box, order)
    this.#drawButton(place, parts, rows)
    this.#drawEmpty(place, parts, rows)
    this.#drawLines(parts, rows)
    if (this.#needs.page.layout === 'line') this.#drawSentence(parts, rows)
    for (const child of [...box.children]) if (!order.includes(child as HTMLElement)) child.remove()
  }

  /** The list of "line" is open at the start, so that a person can check what is stored. It closes when they choose more. */
  #openList(place: Place, parts: Parts, rows: Row[], isNew: boolean): void {
    const { list, more } = parts
    const isStored = rows.length > 0 && storedOf(rows) === rows.length
    if (isNew) more.open = isStored && (!this.#needs.list.isFull(place) || !place.input.isConnected)
    else if (!isStored && !parts.isTheirs) more.open = false
    if (this.#needs.page.layout !== 'line' || list.parentElement === more) return
    if (list.contains(this.#root.activeElement)) more.open = parts.isTheirs = true
    more.append(list)
  }

  #orderOf({ summary, choose, error, bars, trouble, more, list, none }: Parts): HTMLElement[] {
    const { layout } = this.#needs.page
    if (layout === 'line') return [summary, choose, error, bars, trouble, more]
    return layout === 'list' ? [choose, error, list] : [none, list, choose, error]
  }

  /** The button that opens the input, with the words of the app or ours, and the label of the input for a screen reader. */
  #drawButton(place: Place, { choose, words, what }: Parts, rows: Row[]): void {
    const { page, list, sentences } = this.#needs
    const isOne = place.max === 1
    // In "places", a place for one file has no button when its file is stored, as in the drawing. A dropped file still replaces it.
    const isFilled = page.layout === 'places' && isOne && storedOf(rows) > 0
    choose.hidden = !place.input.isConnected || list.isFull(place) || isFilled
    choose.disabled = place.input.matches(':disabled')
    const theirs = place.input.getAttribute(rows.length ? 'data-more' : 'data-choose')
    setWords(words, [theirs ? { theirs } : sentences.word(this.#chooseWord(choose, rows.length, isOne), {}, isOne)])
    setWords(what, [{ theirs: wordsOf(place.label, 'small, input, ul') }])
  }

  #chooseWord(choose: HTMLButtonElement, count: number, isOne: boolean): WordName {
    const { layout } = this.#needs.page
    if (count) return layout === 'line' && !isOne ? 'add' : 'more'
    return layout === 'sheets' && this.#isForDrop(choose) ? 'orChoose' : 'choose'
  }

  #isForDrop(choose: HTMLButtonElement): boolean {
    return canDrop.matches && !choose.disabled
  }

  /** What a place says with no file, and the words for a place that needs one. */
  #drawEmpty(place: Place, { choose, none, box, error }: Parts, rows: Row[]): void {
    const { page, form, sentences } = this.#needs
    const isPlaces = page.layout === 'places'
    none.hidden = rows.length > 0
    setWords(none, [sentences.word(this.#noneWord(place, choose), {}, place.max === 1)])
    box.hidden = !rows.length && !place.input.isConnected && !isPlaces
    box.classList.toggle('empty', !rows.length)
    box.classList.toggle('still', !place.input.isConnected)
    error.hidden = !form.missing.has(place) || rows.length > 0
    setWords(error, error.hidden ? [] : [sentences.word('missing')])
  }

  #noneWord(place: Place, choose: HTMLButtonElement): WordName {
    if (this.#needs.page.layout === 'places') return 'nothing'
    if (this.#isForDrop(choose)) return 'drop'
    return takes(place.input.accept, { name: 'a.jpg', type: 'image/jpeg' }) ? 'photos' : 'none'
  }

  #drawLines({ list, trouble, more }: Parts, rows: Row[]): void {
    const { sentences, list: files } = this.#needs
    list.hidden = !rows.length
    const lines = childrenFor(
      list,
      rows,
      ({ id }) => id,
      (key) => this.#makeLine(list, key),
      (each, row) => drawLine(each, row, { sentences, rows: files.rows, counted: files.counted }),
    )
    // A closed list hides no problem. The line of that file is outside it then, so there is one line and one Remove for each file.
    const isLine = this.#needs.page.layout === 'line'
    const isOut = (_: Line, at: number) => isLine && !more.open && isInSight(rows[at]!)
    arrange(trouble, lines.filter(isOut))
    arrange(
      list,
      lines.filter((each, at) => !isOut(each, at)),
    )
    trouble.hidden = !lines.some(isOut)
  }

  #makeLine(list: HTMLUListElement, key: string): Line {
    const { list: files, sending } = this.#needs
    const act = (what: (row: Row) => void) => () => {
      const row = files.rows.find((each) => each.id === key)
      if (row) what(row)
    }
    const line = makeLine(list, {
      again: act((row) => sending.tryAgain(row)),
      remove: act((row) => void sending.remove(row)),
    })
    this.#lines.set(key, line)
    return line
  }

  /** The layout "line": what a person reads while the list is closed. */
  #drawSentence({ count, now, bars, more, files }: Parts, rows: Row[]): void {
    const all = rows.length
    const isDone = storedOf(rows) === all
    count.className = isDone ? 'done' : ''
    setWords(count, this.#countWords(rows))
    setWords(now, this.#nowWords(rows))
    bars.hidden = isDone
    drawEach(
      bars,
      rows,
      ({ id }) => id,
      () => Object.assign(make('progress'), { max: 100 }),
      (bar, row) => {
        bar.value = barValue(row)
        bar.className = isWrong(row.state) ? 'not' : ''
      },
    )
    more.hidden = !all
    setWords(files, [this.#needs.sentences.word('files', { count: all }, all === 1)])
  }

  /** "2 of 3 stored." */
  #countWords(rows: Row[]): Words {
    const { word } = this.#needs.sentences
    const [count, stored] = [rows.length, storedOf(rows)]
    if (!count) return []
    return [stored === count ? word('allStored', { count }, count === 1) : word('progress', { stored, count })]
  }

  /** After the count: the size of all files, the file that is sent now, or that sending has stopped. */
  #nowWords(rows: Row[]): Words {
    const { word, sendingFile } = this.#needs.sentences
    if (!rows.length) return [word('none')]
    const total = totalOf(rows)
    if (storedOf(rows) === rows.length) return [total ? `, ${total}` : '']
    const sending = rows.find(({ state }) => state === 'sending')
    if (sending) return [' ', ...sendingFile(sending)]
    return rows.some(({ state }) => state === 'failed') ? [' ', word('stopped')] : []
  }
}

/** Makes the drawing of one upload, in the shadow root of the element. */
export const makeDrawing = (host: HTMLElement, root: ShadowRoot, needs: Needs): Drawing =>
  new DrawingOfUpload(host, root, needs)
