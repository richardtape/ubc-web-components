// The look "pieces": pieces in a tray, and places that they go to. A press sends a piece to the next empty place.
// The fields hold the answer, and each drawing reads it from them. This file keeps only what a person is doing now.
import { languageOf, setLanguage, setWords, type Words } from '../language.ts'
import { drawClosed } from './closed.ts'
import { glide, make, makeList, sentenceOf, show } from './draw.ts'
import { copyOf, fieldsIn, type Choice, type Look, type Part } from './model.ts'

/** In an order each line is a piece, so it has a part. In the other kinds the places have the parts. */
type Piece = { group: number; el: HTMLButtonElement; part?: Part } & Pick<Choice, 'name' | 'words'> & { value?: string }
/** Only pieces of its group fit in a place. Each blank has its own group. */
type Place = { group: number; el: HTMLButtonElement; part: Part; value: string; name: string; room: Node[] }

export const styles = `
  ubc-question[data-look="pieces"] {
    &:not(ubc-stage *) { max-inline-size: 54rem; fieldset > :not(.ubc-face) { max-inline-size: 44rem } }
    .ubc-face { container-type: inline-size }
    .ubc-piece, .ubc-place { position: relative; min-inline-size: 0; max-inline-size: 100%; min-block-size: max(2.75rem, 1.9em); margin: 0; padding: 0.35em 0.8em; border: 2px solid var(--ubc-color-control); border-radius: var(--ubc-radius); background: var(--ubc-color-page); color: var(--ubc-color-text); font-weight: 600; line-height: 1.3; text-align: start; overflow-wrap: anywhere }
    /* It stands up, so you can press it. In a place it lies flat. */
    button.ubc-piece { border-block-end-width: 5px; touch-action: manipulation }
    button.ubc-piece:active { border-block-end-width: 2px; margin-block-start: 3px }
    @media (hover: hover) { button:is(.ubc-piece, .ubc-place):enabled:hover { border-color: var(--ubc-color-text) } }
    /* The hole that a piece leaves. Nothing else in the tray moves. */
    .ubc-piece:disabled { border-color: transparent; background: var(--ubc-color-surface) padding-box; opacity: 0.6; cursor: default }
    .ubc-piece:disabled > * { opacity: 0 }
    .ubc-piece[aria-pressed] { border-color: var(--ubc-color-action); background: var(--ubc-color-action); color: var(--ubc-color-on-action) }
    .ubc-place { display: grid; align-content: center; border-style: dashed; background: none }
    .ubc-place > * { grid-area: 1 / 1 }
    .ubc-place > small { grid-area: 2 / 1 }
    .ubc-place:has(math) > small { margin-block-start: 0.2em } /* a fraction is higher than its line */
    .ubc-place > i { visibility: hidden }
    .ubc-place > .ubc-none { font-size: max(var(--ubc-text-m), 0.8em); font-weight: 400; font-style: normal }
    .ubc-now { border: 3px solid var(--ubc-color-action) }
    .ubc-full { border-style: solid; border-color: var(--ubc-color-action); background: var(--ubc-color-surface) }
    .ubc-bad { border-style: solid; border-color: var(--ubc-color-bad); > .ubc-none { color: var(--ubc-color-bad); font-weight: 700 } }
    span:is(.ubc-piece, .ubc-place) { border-color: var(--ubc-color-line) }
    .ubc-place:has(> [data-mark="right"]) { border-color: var(--ubc-color-good) }
    .ubc-place:has(> [data-mark="partly"]) { border-color: var(--ubc-color-warn) }
    .ubc-place:has(> [data-mark="wrong"]) { border-color: var(--ubc-color-bad) }
    .ubc-over { outline: 3px solid var(--ubc-color-focus); outline-offset: 2px }
    .ubc-moving { z-index: 3; pointer-events: none }

    /* An answer that places cannot show has rows. */
    .ubc-rows { gap: var(--ubc-space-2) }
    .ubc-rows > li { padding: 0.75em 1em; border-radius: var(--ubc-radius); background: var(--ubc-color-surface) }

    .ubc-work { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem }
    .ubc-places { display: grid; gap: 0.5em; margin: 0; padding: 0; list-style: none }
    .ubc-places > li { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); align-items: center; gap: 0.3em 0.8em; margin: 0; overflow-wrap: anywhere }
    &[kind="order"] .ubc-places > li { grid-template-columns: 1.4em minmax(0, 1fr); column-gap: 0.4em }
    .ubc-long-lines .ubc-places { gap: 1.1em }
    .ubc-line { font-weight: 600 }
    .ubc-line:has(svg, img) { display: flex; flex-wrap: wrap; align-items: center; column-gap: 0.6em }
    .ubc-line :is(svg, img) { inline-size: 4.6em; block-size: auto }
    :is(.ubc-piece, .ubc-place) math { font-size: 1.2em; math-style: normal }
    .ubc-pieces { position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5em }
    .ubc-pieces + .ubc-pieces { margin-block-start: 0.6em }
    .ubc-pieces:has(> b) { padding-inline-start: 1.8em }
    .ubc-piece small { color: var(--ubc-color-muted); font-weight: 400 }
    .ubc-pieces > b { position: absolute; inset: 0 auto auto 0; line-height: max(2.75rem, 1.9em) }
    .ubc-tray > p { margin: 0 0 0.6em; font-size: var(--ubc-text-m) }
    /* It stays at the lower edge of the window while a part of the tray is in sight. */
    .ubc-went { position: sticky; inset-block-end: 0; z-index: 2; padding-block: 0.5rem; background: var(--ubc-color-page); font-size: var(--ubc-text-m); font-weight: 600 }
    .ubc-tray:has(> .ubc-went:not([hidden])) .ubc-piece { scroll-margin-block-end: 5rem }
    .ubc-sentence { max-inline-size: 40em; margin: -0.4em 0 0; line-height: 2.3 }
    .ubc-sentence .ubc-place { display: inline-grid; justify-items: center; margin-block: 0.15em; padding-block: 0.1em; vertical-align: baseline }

    @container (width < 44rem) {
      .ubc-tray { margin-inline: -0.25rem; padding: 0.7rem 0.25rem 0.8rem; border-block-start: 2px solid var(--ubc-color-line); background: var(--ubc-color-page) }
      .ubc-stays { .ubc-tray { position: sticky; inset-block-end: 0; z-index: 2 } .ubc-place { scroll-margin-block-end: calc(var(--_tray) + 1.5rem) } }
      .ubc-next { overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
      /* Long pieces leave no hole: a place grows as much as the tray shrinks. */
      .ubc-long { .ubc-pieces { display: grid } .ubc-piece:disabled { display: none } }
      .ubc-long-lines li { grid-template-columns: minmax(0, 1fr) }
      .ubc-places:has(small) { gap: 1em }
      .ubc-work:not(.ubc-long-lines) .ubc-place + .ubc-place { grid-column: 2 }
    }
    @container (width < 30rem) {
      .ubc-sentence { line-height: 2 }
      .ubc-places > li:has(svg, img) { grid-template-columns: repeat(2, minmax(0, 1fr)) }
    }
    @container (width < 17em) { &[kind="match"] .ubc-places > li { grid-template-columns: minmax(0, 1fr); > * { grid-column: 1 !important } } }

    /* The tray is beside the places, and in an order each row has the same height. So nothing moves. */
    @container (width >= 44rem) {
      .ubc-two { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 0.6em 2.5em; align-items: start }
      .ubc-two .ubc-tray { display: contents }
      .ubc-two .ubc-pieces { display: grid; grid-area: 1 / 2; align-items: stretch }
      .ubc-two p { grid-area: 2 / 2; min-block-size: 1.5em; margin: 0 }
      .ubc-two .ubc-went { grid-area: 1 / 2 / 3; align-self: end } /* it needs the height of the pieces to stay in sight */
      .ubc-two:has(.ubc-went:not([hidden])) p { min-block-size: 4em; visibility: hidden }
      .ubc-long-lines li { grid-template-columns: minmax(0, 7fr) minmax(0, 5fr) }
      .ubc-one li { grid-template-columns: minmax(0, 3.2fr) minmax(0, 4.8fr) minmax(0, 4fr); > .ubc-place { block-size: 100% } }
      .ubc-one.ubc-long-lines li { grid-template-columns: minmax(0, 4.6fr) minmax(0, 3.2fr) minmax(0, 3.6fr) }
      &[kind="order"] {
        .ubc-two { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: stretch }
        .ubc-work:not(.ubc-one.ubc-long) :is(.ubc-places, .ubc-pieces) { grid-auto-rows: 1fr }
        .ubc-place { block-size: 100% }
        .ubc-one li { grid-template-columns: 1.4em repeat(2, minmax(0, 1fr)) }
        .ubc-one.ubc-long .ubc-place:nth-child(2):last-child { grid-column: 2 / -1 }
      }
    }
    @media (forced-colors: active) { .ubc-now, [aria-pressed] { border-color: Highlight } }
    ubc-stage & {
      .ubc-piece, .ubc-place { padding-block: 0.2em; line-height: 1.2 }
      .ubc-place > .ubc-none, small { font-size: max(24px, 0.75em); line-height: 1.2 }
      .ubc-tray > :is(p, .ubc-went) { display: none }
      .ubc-line :is(svg, img) { inline-size: 4em }
      .ubc-long { column-gap: 1.2em; :is(.ubc-piece, .ubc-place) { padding: 0.1em 0.6em } :is(.ubc-places, .ubc-pieces) { gap: 0.3em } }
    }
  }
`

export const look: Look = (question, face) => {
  const { kind, parts, source, isClosed } = question
  const isOrder = kind === 'order',
    isBlank = kind === 'blank',
    isShared = kind === 'match' && question.shared
  const lang = languageOf(source)
  // The face stands beside the list, so it needs what the page wrote there.
  for (const name of ['dir', 'lang']) if (source.hasAttribute(name)) face.setAttribute(name, source.getAttribute(name)!)
  /** Our words are in English, and the words of the page between them keep their language. */
  const ours = (tag: 'span' | 'small', className: string, ...words: Words) => {
    const part = make(tag, className)
    setWords(part, words)
    return part
  }
  /** Words for a screen reader. They are in the page and not in a label, so each part of a name has its language. */
  const hear = (...words: Words) => ours('span', 'ubc-hear', ...words)
  const wordsOf = ({ words, name }: Pick<Choice, 'words' | 'name'>) => {
    const part = make('span', '', ...words())
    if (part.textContent!.replace(/\s+/g, ' ').trim() === name && !part.querySelector('math')) return part
    part.ariaHidden = 'true' // a formula or a picture has the name from the page
    return make('span', '', part, make('span', 'ubc-hear', name))
  }
  const newButton = (className: string) => {
    const el = make('button', className)
    el.type = 'button'
    return isClosed ? (make('span', className) as HTMLButtonElement) : el
  }

  const pieces = (
    isOrder
      ? parts.map((part) => ({ part, name: part.name, words: part.words, group: 0 }))
      : (isBlank ? parts : parts.slice(0, 1)).flatMap(({ choices }, group) =>
          choices.map((choice) => ({ ...choice, group })),
        )
  ).map((each): Piece => {
    const el = newButton('ubc-piece')
    el.append(wordsOf(each))
    return { ...each, el }
  })
  const places = parts.map((part, i): Place => {
    const el = newButton('ubc-place')
    // A blank is as wide as the longest word that fits in it. So its width tells nothing, and the sentence never moves.
    const room = isBlank && !isClosed ? part.choices.map((choice) => make('i', '', ...choice.words())) : []
    return {
      part,
      el,
      room,
      group: isBlank ? i : 0,
      value: `${i + 1}`,
      name: isOrder ? `Place ${i + 1} of ${parts.length}` : part.name,
    }
  })
  const pieceIn = ({ part, group, value }: Place) =>
    pieces.find((each) =>
      isOrder ? each.part!.field.value === value : each.group === group && each.value === part.field.value,
    )
  const placeOf = (piece: Piece) => places.find((place) => pieceIn(place) === piece)
  /** The page can disable one field. Then its answer stays where it is. */
  const isFixed = (part: Part | undefined) => !!part?.field.matches(':disabled')
  const isEmpty = (place: Place) => !pieceIn(place) && !place.el.disabled

  let body: HTMLElement
  if (isBlank) {
    body = sentenceOf(source)
    body.classList.add('ubc-sentence')
    fieldsIn(body).forEach((field, i) => field.replaceWith(places[i]!.el))
  } else {
    body = makeList(
      isOrder ? 'ol' : 'ul',
      'ubc-places',
      ...places.map(({ el, part, value }) => {
        const line = make(isOrder ? 'b' : 'span', 'ubc-line', ...(isOrder ? [value] : part.words()))
        if (!line.textContent!.trim()) line.append(part.name) // a picture
        return make('li', '', line, el)
      }),
    )
  }
  question.hide(source)

  const caption = make('p', ''),
    went = make('div', 'ubc-went'),
    tray = make('div', 'ubc-tray', ...(isBlank || isClosed ? [] : [caption]))
  for (const { group, value, name } of isBlank ? places : places.slice(0, 1)) {
    const row = make(
      'div',
      'ubc-pieces',
      ...(isBlank && places.length > 1 ? [make('b', '', value)] : []),
      ...pieces.filter((each) => each.group === group).map(({ el }) => el),
    )
    row.role = 'group'
    row.ariaLabel = isBlank ? name : 'Pieces'
    tray.append(row)
  }
  if (!isClosed) tray.append(went)
  const hasTray = !isClosed || parts.every(({ field, mark, answer }) => !field.value && !mark && !answer) // nobody answered, and the pieces are still a part of the question
  const work = make('div', `ubc-work ubc-${hasTray ? 'two' : 'one'}`, body, ...(hasTray ? [tray] : []))
  if (isBlank) work.className = 'ubc-work'
  // Long words need the whole width of a phone.
  else {
    work.classList.toggle(
      'ubc-long',
      pieces.some(({ name }) => name.length > 34),
    )
    work.classList.toggle('ubc-long-lines', !isOrder && places.some(({ name }) => name.length > 24))
  }
  face.append(work)

  if (isClosed) {
    let isDrawn = false
    return {
      draw() {
        if (!isDrawn) drawShut()
        else {
          // a script changed the answer
          face.replaceChildren()
          look(question, face).draw()
        }
        isDrawn = true
      },
      focus() {},
    }
  }

  /** A copy that keeps the language of the page around it. */
  function noteOf(note: HTMLElement): HTMLElement {
    const copy = copyOf(note)
    setLanguage(copy, languageOf(note))
    return copy
  }

  /** What the person sent, a mark on each, and the right piece beside a wrong one when the server sent it. */
  function drawShut(): void {
    const values = parts.map(({ field }) => field.value).filter(Boolean)
    // Places cannot show half an order, or two lines in one place. A form with no script can send both.
    if (
      isOrder &&
      ((new Set(values).size < parts.length && parts.some(({ field, mark }) => field.value || mark)) ||
        parts.some(({ answer }) => answer && !places.some(({ value }) => value === answer.dataset.answer)))
    )
      return drawClosed(question, face)
    for (const place of places) {
      const { el, group, value } = place,
        piece = pieceIn(place),
        { mark, answer } = (isOrder ? piece?.part : place.part) ?? {}
      const right = pieces.find((each) =>
        isOrder
          ? each.part!.answer?.dataset.answer === value
          : answer && each.group === group && each.value === answer.dataset.answer,
      )
      el.classList.toggle('ubc-full', !!piece)
      el.append(piece ? wordsOf(piece) : ours('span', 'ubc-none', 'No answer'), ...(mark ? [noteOf(mark)] : []))
      if (right && right !== piece) {
        const words = ours('small', '', 'Right answer')
        words.dataset.mark = 'right'
        el.after(' ', make('span', 'ubc-place', wordsOf(right), words))
      } else if (answer && !right) el.after(' ', noteOf(answer))
    }
  }

  let now: Place | undefined // the place that gets the next piece. A blank has pieces of its own, so it needs none
  let held: Piece | undefined // it waits for a place, when all places are full
  let last: MouseEvent | undefined

  function draw(): void {
    for (const place of places) place.el.disabled = isFixed(isOrder ? pieceIn(place)?.part : place.part)
    if (!isBlank && (!now || !isEmpty(now)))
      now = places.slice(places.indexOf(now!) + 1).find(isEmpty) ?? places.find(isEmpty)
    const { error } = question
    for (const place of places) {
      const { el, name, room, value } = place,
        piece = pieceIn(place),
        part = isOrder ? piece?.part : place.part,
        isNow = place === now
      // The shared part finds the field of a control by this name. An empty place of an order stands for no field.
      if (part) el.dataset.field = part.key
      else delete el.dataset.field
      el.className = `ubc-place${piece ? ' ubc-full' : isNow ? ' ubc-now' : ''}${error && !piece ? ' ubc-bad' : ''}`
      const text = error ? 'Empty' : isNow ? 'Goes here next' : '',
        none = ours('span', 'ubc-none', text || (isBlank && places.length > 1 ? value : ''))
      if (!text) none.ariaHidden = 'true'
      el.replaceChildren(
        hear(isOrder ? name : { theirs: name, lang }, piece || text ? ': ' : ': empty'),
        piece ? wordsOf(piece) : none,
        ...(piece
          ? [held ? hear('Press to put ', { theirs: held.name, lang }, ' here.') : hear('Press to take it back.')]
          : []),
        ...room,
      )
      if (error && !piece) el.setAttribute('aria-describedby', error.id)
      else el.removeAttribute('aria-describedby')
    }
    for (const piece of pieces) {
      const { el, part } = piece,
        place = placeOf(piece)
      el.disabled = (!isShared && !!place) || isFixed(part)
      // Two lines can have one place, as from a form with no script. The place shows the first, and this is what the form sends.
      if (part)
        el.replaceChildren(
          wordsOf(piece),
          ...(!place && part.field.value ? [' ', ours('small', '', `Also place ${part.field.value}`)] : []),
        )
      piece.el.ariaPressed = piece === held ? 'true' : null
    }
    caption.className = now ? 'ubc-next' : ''
    setWords(caption, whatNext())
    went.hidden = true
  }
  const whatNext = (): Words =>
    held
      ? ['Now press a place for “', { theirs: held.name, lang }, '”.']
      : isBlank
        ? []
        : !now
          ? ['All places are full. Press one to take it back.']
          : isOrder
            ? [`Press one for place ${now.value}`]
            : ['Press one for “', { theirs: now.name, lang }, '”']
  const redraw = () => {
    draw()
    question.refit()
  }

  const say = ({ name }: Piece, words: string, more = '') =>
    question.say(() => [{ theirs: name, lang }, words, { theirs: more, lang }])
  /** Call it after the page has scrolled: it puts the part back to where it was, and then it moves. */
  const slide = (el: HTMLElement, from: DOMRect) => {
    const to = el.getBoundingClientRect()
    glide(el, from.x - to.x, from.y - to.y, 170)
  }
  // The page must not move under a finger. With a keyboard, the focus must be in sight, and Firefox is content with a part of it.
  const go = ({ el }: Piece | Place, scrolls = !last?.detail) => {
    el.focus({ preventScroll: true })
    if (scrolls) show(el)
  }
  /** A person who presses in a high tray cannot see the places. So words at the edge of the window say where the piece went. */
  const sayWhere = (piece: Piece, { el, value, name }: Place) => {
    const { top, bottom } = el.getBoundingClientRect()
    if (top >= 0 && bottom <= innerHeight) return
    setWords(went, [
      '“',
      { theirs: piece.name, lang },
      ...(isOrder
        ? [`” is in place ${value}. `]
        : [isBlank ? '” is in “' : '” is with “', { theirs: name, lang }, '”. ']),
      ...whatNext(),
    ])
    went.hidden = false
  }
  const fitsIn = (place: Place) => pieces.filter(({ group, el }) => group === place.group && !el.disabled)

  /** Puts a piece in a place. When it comes from another place, it changes places with what is there. `source` is that place, when a shared piece can be in more than one. */
  function move(piece: Piece, place: Place, stays = false, source?: Place): void {
    const before = source ?? (isShared ? undefined : placeOf(piece)),
      old = pieceIn(place)
    const from = (before ?? piece).el.getBoundingClientRect()
    held = undefined
    const values = new Map<Part, string>()
    if (isOrder) {
      if (old) values.set(old.part!, before?.value ?? '')
      values.set(piece.part!, place.value)
    } else {
      if (before) values.set(before.part, old?.value ?? '')
      values.set(place.part, piece.value!)
    }
    question.set(values)
    redraw() // the same piece can go to its own place, and then nothing changed
    if (isOrder) say(piece, `, now ${place.value} of ${parts.length}`)
    else say(piece, isBlank ? ', now in ' : ', now with ', place.name)
    // The work goes on in the tray, so the next piece gets the focus. After the last one, it is on what moved.
    const next = stays ? undefined : (now ?? places.find(isEmpty)),
      can = next ? fitsIn(next) : []
    const target = can.find((each) => pieces.indexOf(each) > pieces.indexOf(piece)) ?? can[0]
    if (target) {
      if (work.classList.contains('ubc-stays')) {
        // the tray can cover them, and it stays under the finger when the page moves
        show(place.el)
        show(next!.el)
      } else sayWhere(piece, place)
      go(target)
    } else go(place, true)
    slide(place.el, from)
  }

  function takeBack(place: Place): void {
    const piece = pieceIn(place)!,
      from = place.el.getBoundingClientRect()
    if (!isBlank) now = place
    question.set(new Map([[isOrder ? piece.part! : place.part, '']]))
    say(piece, ', back in the tray')
    go(place)
    if (!isShared) slide(piece.el, from)
  }

  const partAt = <T extends { el: HTMLElement }>(all: T[], target: EventTarget | null) =>
    all.find(({ el }) => el.contains(target as Node))
  const isNear = (a: MouseEvent, b: MouseEvent, by: number) =>
    Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) < by

  face.addEventListener('click', (event) => {
    // The second press of a double tap can meet another piece. A key has no detail.
    if (event.detail && last?.detail && event.timeStamp - last.timeStamp < 300 && isNear(event, last, 25)) return
    last = event
    const place = partAt(places, event.target),
      piece = partAt(pieces, event.target)
    if (piece) {
      const to = isBlank ? places[piece.group] : now
      if (to) return move(piece, to)
      held = held === piece ? undefined : piece
      redraw()
      go(piece) // Safari gives no focus to a button that a mouse presses, and Escape needs it
      if (held) question.say(() => ['Now press a place for ', { theirs: piece.name, lang }])
    } else if (place) {
      if (held) return move(held, place, true)
      if (!isEmpty(place)) return takeBack(place)
      if (!isBlank) now = place
      redraw()
      const [first] = fitsIn(place)
      if (first) go(first)
    }
  })

  face.addEventListener('keydown', (event) => {
    const { key, target } = event
    if (event.repeat && key === 'Enter') event.preventDefault() // a key that stays down would answer all
    if (key === 'Escape' && held) {
      held = undefined
      redraw()
    }
    const side = face.matches(':dir(rtl)') ? -1 : 1
    const step = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -side, ArrowRight: side }[key]
    if (!step || event.altKey || event.ctrlKey || event.metaKey) return
    last = undefined
    const place = partAt(places, target),
      next = places[places.indexOf(place!) + step],
      piece = place && pieceIn(place)
    const open = pieces.filter(({ el }) => !el.disabled),
      at = open.findIndex(({ el }) => el === target)
    if (isOrder && piece && next && !next.el.disabled) move(piece, next, true)
    else if (at >= 0) go(open.at((at + step) % open.length)!)
    else return
    event.preventDefault()
  })

  // A mouse can drag too, and it does the same as the presses. A finger scrolls the page.
  face.addEventListener('pointerdown', (down) => {
    const source = partAt(places, down.target),
      piece = source ? pieceIn(source) : partAt(pieces, down.target)
    if (down.pointerType !== 'mouse' || down.button || !piece || (source ?? piece).el.disabled) return
    const { el } = source ?? piece,
      end = new AbortController(),
      { signal } = end
    let isMoving = false,
      over: Place | undefined
    const follow = (event: PointerEvent) => {
      if (!event.buttons) return stop(event) // the window did not hear the end, as after a change of the app
      if (!isMoving && isNear(event, down, 6)) return
      isMoving = true
      el.classList.add('ubc-moving')
      el.style.translate = `${event.clientX - down.clientX}px ${event.clientY - down.clientY}px`
      over?.el.classList.remove('ubc-over')
      over = places.find(
        (place) =>
          place !== source &&
          !place.el.disabled &&
          place.group === piece.group &&
          (place.el.closest('li') ?? place.el).contains(event.target as Node),
      ) // the piece itself lets the pointer through
      over?.el.classList.add('ubc-over')
    }
    const stop = (event: PointerEvent) => {
      end.abort()
      if (!isMoving) return
      if (event.type === 'pointerup') {
        if (over) move(piece, over, true, source)
        else if (source && !body.contains(event.target as Node)) takeBack(source)
      }
      el.classList.remove('ubc-moving')
      over?.el.classList.remove('ubc-over')
      el.style.translate = ''
    }
    addEventListener('pointermove', follow, { signal })
    for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, stop, { signal })
  })

  face.addEventListener('dragstart', (event) => event.preventDefault()) // Firefox drags the file of a picture

  // A tray that is low enough stays at the bottom of a phone, so it is near each place. It waits until the places are in
  // the upper half of the window, because before that it would cover them.
  let isHere = false
  const stay = () => {
    const { offsetHeight } = tray // none when it is beside the places
    work.classList.toggle('ubc-stays', isHere && offsetHeight > 0 && offsetHeight < innerHeight * 0.42)
    work.style.setProperty('--_tray', `${offsetHeight}px`)
  }
  new IntersectionObserver(
    ([entry]) => {
      isHere = entry!.isIntersecting
      stay()
    },
    { rootMargin: '0px 0px -50%' },
  ).observe(work)
  new ResizeObserver(stay).observe(tray)

  return {
    draw,
    focus: (part) =>
      (
        places.find((place) => (isOrder ? pieceIn(place)?.part === part : place.part === part)) ??
        places.find(isEmpty) ??
        places[0]!
      ).el.focus(),
  }
}
