// The look "turns": one small question after another. The answer grows above it, and a press on a part of the answer opens that part again.
import { describe, makeNote } from '../answer.ts'
import { languageOf, setWords, type Words } from '../language.ts'
import { writeNumber } from '../number.ts'
import { drawClosed } from './closed.ts'
import { copyOf, fieldsIn, type Choice, type Look, type Part } from './model.ts'

export const styles = `
  ubc-question[data-look="turns"] {
    .ubc-face { container-type: inline-size; overflow-wrap: anywhere }
    .ubc-face * { min-inline-size: 0 }
    .ubc-name { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
    .ubc-face small, .ubc-verb { font-size: max(min(24px, var(--ubc-stage-size, 0px)), 0.875em) }
    .ubc-face small:not([data-mark], [data-answer]) { color: var(--ubc-color-muted); font-weight: 400 }

    /* What is answered. No boxes: a line between two, and a word that says what a press does. */
    .ubc-list { margin: 0; padding: 0; list-style: none }
    .ubc-list > li { max-inline-size: none; margin: 0 }
    .ubc-row, .ubc-rows > li {
      display: flex; align-items: baseline; gap: 0.25em 0.875em;
      inline-size: 100%; min-block-size: max(3rem, 2.6em); margin: 0; padding: 0.6em 0;
      border: 0; border-block-end: 1px solid var(--ubc-color-line); border-radius: 0;
      background: none; color: var(--ubc-color-text); font-weight: 400; line-height: 1.4; text-align: start;
    }
    .ubc-number { flex: none; min-inline-size: 2.4em; font-weight: 800; font-variant-numeric: tabular-nums; text-align: center }
    .ubc-words { flex: 1 }
    .ubc-given, ol .ubc-words, ol.ubc-rows span:not(.ubc-none) { font-weight: 650 }
    .ubc-verb { flex: none; margin-inline-start: auto; color: var(--ubc-color-action); font-weight: 600; text-decoration: underline; text-underline-offset: 0.2em }
    .ubc-row:hover .ubc-verb { text-decoration-thickness: 2px }
    .ubc-later .ubc-words { color: var(--ubc-color-muted) }
    &:has(.ubc-error) .ubc-later .ubc-verb { color: var(--ubc-color-bad) }
    .ubc-face svg { block-size: auto }
    li svg { inline-size: 3.5em }

    /* The closed view: a mark stands below its answer, and a wide page has the answer beside its line. */
    .ubc-rows { gap: 0; > li { display: flow-root } }
    ol.ubc-rows > li { padding-inline-start: 3.275em; .ubc-number { float: inline-start; margin-inline-start: -3.275em } }
    &:is([kind="order"], [kind="match"]) .ubc-rows > li > :is(span, .ubc-given) { display: block }

    /* One turn. Its choices look as those of ubc-choice. */
    .ubc-turn { scroll-margin-block: 1rem }
    .ubc-turn:not(:first-child, li) { padding-block-start: 1.25em }
    .ubc-ask { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 1em; max-inline-size: none; margin: 0 0 0.6em; font-weight: 700; line-height: 1.3 }
    .ubc-picks { display: grid; gap: var(--ubc-choice-gap, 0.625rem) }
    .ubc-pick {
      position: relative; display: grid; align-content: center; min-block-size: max(3.5rem, 2.9em); margin: 0; padding: 0.75em 1em 0.75em 3.2em;
      border: var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px)) solid var(--ubc-choice-edge, var(--ubc-control-edge, var(--ubc-color-control)));
      border-radius: var(--ubc-choice-radius, var(--ubc-control-radius, var(--ubc-radius)));
      background: var(--ubc-choice-background, var(--ubc-color-surface)); color: var(--ubc-color-text);
      font-weight: var(--ubc-choice-weight, 600); line-height: 1.35; text-align: start;
    }
    .ubc-pick::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: 1em; box-sizing: border-box; inline-size: 1.333em; block-size: 1.333em; margin-block: auto; border: 2px solid var(--ubc-color-control); border-radius: 50%; background: var(--ubc-color-page) }
    &:has(.ubc-error) .ubc-pick { border-color: var(--ubc-color-bad) }
    .ubc-pick:is([aria-pressed="true"], :active) {
      border-color: var(--ubc-choice-chosen-edge, var(--ubc-color-action)); background: var(--ubc-choice-chosen-background, var(--ubc-color-action)); color: var(--ubc-choice-chosen-text, var(--ubc-color-on-action));
      small { color: inherit }
    }
    .ubc-pick[aria-pressed="true"]::before { border: 0.4em solid var(--ubc-choice-chosen-background, var(--ubc-color-action)); outline: 2px solid; outline-offset: -2px; background: currentColor }

    /* Match. A phone has the partners below the line. More room has them beside it. */
    &[kind="match"] {
      .ubc-row { flex-wrap: wrap }
      .ubc-words { flex-basis: 60% }
      .ubc-row .ubc-given { flex: 1 1 100%; order: 1 }
      .ubc-row:has(svg, img) { flex-wrap: nowrap; align-items: center; .ubc-words { flex: none } .ubc-given { flex: 1 1 auto; order: 0 } }
      li.ubc-turn { padding-block: 1em 1.25em; border-block-end: 1px solid var(--ubc-color-line) }
      li.ubc-turn:first-child { padding-block-start: 0 }
      .ubc-ask { flex-wrap: nowrap; font-size: 1.2em; small { flex: none } svg { inline-size: 5.5em } }
    }

    /* An empty blank has one width for every answer. */
    .ubc-sentence { margin: 0; font-size: 1.1em; line-height: 1.9 }
    .ubc-blank {
      min-inline-size: min(6em, 85%); max-inline-size: 85%; min-block-size: max(2.75rem, 2em); margin: 0.15em 0.1em; padding: 0.3em 0.6em; white-space: normal;
      border: 2px solid var(--ubc-color-control); background: var(--ubc-color-page); color: var(--ubc-color-text); line-height: 1.3; vertical-align: middle; scroll-margin-block: 1rem;
    }
    .ubc-glue { white-space: nowrap }
    .ubc-blank.ubc-small { min-inline-size: 2.75em }
    .ubc-empty { border-style: dashed; color: var(--ubc-color-muted); font-weight: 400 }
    .ubc-blank[aria-current] { border: 3px solid var(--ubc-color-action); background: var(--ubc-color-surface); color: var(--ubc-color-action) }
    .ubc-write { display: flex; gap: 0.625rem }
    .ubc-write input { flex: 1; inline-size: auto; max-inline-size: 16em; min-block-size: max(3.5rem, 2em); font-size: 1.2em; font-weight: 600 }
    .ubc-write input.ubc-small { max-inline-size: 4.5em; text-align: center }
    .ubc-write button { flex: none; margin: 0 }
    .ubc-tip { margin: 0.5em 0 0; color: var(--ubc-color-muted); font-size: 0.9em }

    /* A number, as large as the answer that it is. */
    &[kind="number"] p:where(:has(> input, > .ubc-given, > .ubc-none)) { margin: 0; font-size: 2em; font-weight: 700; line-height: 1.2 }
    &[kind="number"] p:has(> input) { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25em 0.4em }
    &[kind="number"] p:has(> input + input) { font-size: 1.667em }
    ::placeholder { font-weight: 400 }
    p > input { flex: 0 1 6em; min-inline-size: 0; min-block-size: max(3.5rem, 1.7em); padding: 0.15em 0.4em; font-weight: 700 }
    p > input:has(+ input) { flex: 1 1 8.5em; max-inline-size: 9.5em }
    p > input + input { flex-basis: 3.6em }
    .ubc-read { margin: 0.6em 0 0; color: var(--ubc-color-muted); &:empty { margin: 0 } }

    @container (width < 15rem) { /* a small phone with very large words */
      &[kind][kind] :is(.ubc-row, .ubc-ask, .ubc-write) { flex-wrap: wrap }
      .ubc-number { min-inline-size: 1.5em }
      .ubc-pick { padding-inline: 0.75em }
      .ubc-pick::before { display: none }
    }
    @container (width >= 34rem) {
      ul:is(.ubc-list, .ubc-rows) > li.ubc-turn, ul .ubc-row { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.9fr); column-gap: 1em }
      li.ubc-turn { align-items: start }
      ul .ubc-row > .ubc-given { padding-inline-end: 5em }
      ul .ubc-row > :is(.ubc-given, .ubc-verb) { grid-area: 1 / 2; justify-self: start }
      ul .ubc-row > .ubc-verb { justify-self: end }
      .ubc-pick:has(> small) { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 1em }
      ul .ubc-ask { flex-direction: column }
      &[kind="match"] .ubc-rows > li { padding-inline-start: 36%; > :first-child { float: inline-start; inline-size: 53%; margin-inline-start: -56.25% } }
      .ubc-short { grid-template-columns: repeat(auto-fit, minmax(min(100%, 8em), 1fr)) }
    }
  }
  /* A projector is wide and low. */
  ubc-stage ubc-question[data-look="turns"] {
    margin-block: 0;
    .ubc-row, .ubc-rows > li { min-block-size: 0; padding-block: 0.4em }
    .ubc-pick { min-block-size: 0; padding-block: 0.55em }
    .ubc-picks { gap: 0.4em }
    @container (width >= 60rem) {
      ul > li.ubc-turn:not(:has(.ubc-ask :is(svg, img))) { grid-template-columns: minmax(0, 1fr); .ubc-ask { flex-direction: row } }
      ul .ubc-picks { grid-template-columns: repeat(auto-fit, minmax(min(100%, 19em), 1fr)) }
      ul .ubc-turn:has(.ubc-ask :is(svg, img)) .ubc-picks { grid-template-columns: 1fr 1fr }
      .ubc-row svg { inline-size: 2.2em }
      &[kind="match"] .ubc-ask svg { inline-size: 4em }
    }
  }
  @media (forced-colors: active) { ubc-question[data-look="turns"] :is(.ubc-pick[aria-pressed="true"], .ubc-blank[aria-current]) { border: 4px solid Highlight } }
`

const nth = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const turnControls = '.ubc-picks > *, .ubc-write > input'

function make<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  part.className = className
  part.append(...inside)
  return part
}

/** Our own words, in English. */
function say<T extends HTMLElement>(part: T, ...words: Words): T {
  setWords(part, words)
  return part
}

/** The second tap of a double tap would be an answer to the next turn, or send the form that moved below the finger. */
function takeOnce({ detail }: MouseEvent): void {
  if (!detail) return // a keyboard
  const stop = (event: MouseEvent) => {
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  addEventListener('click', stop, true)
  setTimeout(() => removeEventListener('click', stop, true), 300)
}

/** The words of the page. A screen reader can say nothing for a formula or a picture in a button, so its name is there too. */
function shown(name: string, nodes: Node[], className: string): HTMLElement {
  const drawing = make('span', '', ...nodes), isMath = drawing.querySelector('math')
  if (isMath) drawing.ariaHidden = 'true'
  else if (!drawing.querySelector('svg, img') || drawing.textContent.includes(name)) return make('span', className, drawing)
  return make('span', className, make('span', 'ubc-name', name), ' ', drawing)
}

function button(className: string, key: string, press: () => void, ...inside: (Node | string)[]): HTMLButtonElement {
  const part = make('button', className, ...inside)
  part.type = 'button'
  part.dataset.key = key
  part.onclick = (event) => {
    takeOnce(event)
    press()
  }
  return part
}

export const look: Look = (question, face) => {
  const { kind, source, parts, shared } = question, total = parts.length, isOrder = kind === 'order'
  /** The turn that a person opened: a place in an order, or the number of a part. -1 is the next one with no answer. */
  let at = -1
  /** The field to type in. It stays while a person types. */
  let writing: { i: number; turn: HTMLElement; input: HTMLInputElement } | undefined
  /** A person did something, so the focus goes to a place of its own. */
  let isMoving = false
  const reading = make('p', 'ubc-read')
  reading.role = 'status'

  const find = (selector: string) => face.querySelector<HTMLElement>(selector)
  const byKey = (key: string) => find(`[data-key="${CSS.escape(key)}"]`)
  const control = () => find('.ubc-picks > [aria-pressed="true"]') ?? find(turnControls)
  const theirs = (words: string) => ({ theirs: words, lang: languageOf(source) })
  const nextOpen = (from = 0) => {
    const left = question.left().map((part) => parts.indexOf(part))
    return left.find((i) => i >= from) ?? left[0] ?? -1
  }
  const isAgain = (place: number) => isOrder ? place < question.placed().length : !!parts[place]?.field.value.trim()
  const now = () => !isOrder ? at < 0 ? nextOpen() : at : at >= 0 && isAgain(at) ? at : question.left().length ? question.placed().length : -1

  /** Draws the turn that is next, moves the focus, and lets each part move to its new place. `i` is the part that a person changed. */
  function go(next: () => number, i = -1, values = new Map<Part, string>(), stays = false): void {
    const before = new Map([...face.querySelectorAll<HTMLElement>('[data-key]')].map((each) => [each.dataset.key, each.getBoundingClientRect()]))
    isMoving = true
    question.set(values)
    at = next()
    draw()
    isMoving = false
    question.refit()
    const row = byKey(`l${i}`)
    const to = (stays || now() < 0 ? row : null) ?? control() ?? row ?? find('button')
    to?.focus({ preventScroll: true })
    // The last one wins, so the control is always in sight.
    for (const each of [to?.closest('.ubc-turn'), find('[aria-current]'), to]) each?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const slide = (part: Element | null | undefined, from: DOMRect | undefined) => {
      if (!part || !from) return
      const to = part.getBoundingClientRect(), x = from.left - to.left, y = from.top - to.top
      if (Math.abs(x) + Math.abs(y) > 2) part.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' })
    }
    for (const each of face.querySelectorAll<HTMLElement>('[data-key^="l"]')) slide(each, before.get(each.dataset.key))
    const value = values.get(parts[i]!)
    if (!isOrder && value) slide(row?.querySelector('.ubc-given'), before.get(`c${value}`))
  }
  const open = (i: number) => go(() => i)

  /** Ends the turn of part `i`, and goes to the next one with no answer. */
  function finish(i: number, values?: Map<Part, string>, more: Words = []): void {
    go(() => nextOpen(i + 1), i, values)
    const { name, field, choices } = parts[i]!, value = field.value.trim()
    question.say(() => [theirs(name), ': ', value ? theirs(choices.find((each) => each.value === value)?.name ?? value) : 'empty', '.', ...more])
  }

  function pick(key: string, words: HTMLElement, press: () => void, isChosen?: boolean, ...note: Words): HTMLButtonElement {
    const part = button('ubc-pick', key, press, words)
    if (note.length) part.append(' ', say(make('small', ''), ...note))
    if (isChosen !== undefined) part.ariaPressed = `${isChosen}`
    if (question.error) describe(part, question.error, true)
    return part
  }
  /** The question of a turn, and its choices or its field. */
  function turnOf(ask: (Node | string)[], inside: HTMLElement, turn: HTMLElement = make('div', 'ubc-turn'), named = inside): HTMLElement {
    const words = makeNote('p', 'ubc-ask')
    words.append(...ask)
    named.setAttribute('aria-labelledby', words.id)
    turn.append(words, inside)
    return turn
  }
  function picks(choices: HTMLElement[], className = ''): HTMLElement {
    const group = make('div', `ubc-picks ${className}`, ...choices)
    group.role = 'group'
    return group
  }
  const count = (i: number) => say(make('small', ''), `${i + 1} of ${total}`)
  /** The choices of one part, with what else a press does. */
  const picksOf = (part: Part, press: (choice: Choice) => void, note: (choice: Choice) => Words = () => []) => part.choices.map((choice) =>
    pick(`c${choice.value}`, shown(choice.name, choice.words(), ''), () => press(choice), part.field.value ? choice.value === part.field.value : undefined, ...note(choice)))

  const drawings: Record<typeof kind, () => HTMLElement[]> = {
    /** The chosen lines are above the turn with a number, and the others are its choices. */
    order() {
      const list = question.placed(), turn = now(), again = isAgain(turn), key = (part: Part) => `l${parts.indexOf(part)}`
      const rows = make('ol', 'ubc-list', ...list.slice(0, turn < 0 ? total : turn).map((part, i) => make('li', '', button('ubc-row', key(part), () => open(i),
        make('b', 'ubc-number', `${i + 1}`), ' ', shown(part.name, part.words(), 'ubc-words'), ' ', say(make('span', 'ubc-verb'), 'Change')))))
      rows.role = 'list' // Safari forgets a list with no bullets
      const inside = rows.childNodes.length ? [rows] : []
      if (turn < 0) return inside
      const choose = (part: Part) => {
        const all = list.filter((each) => each !== part)
        all.splice(turn, 0, part)
        const rest = parts.filter((each) => !all.includes(each)), last = rest.length === 1 ? rest[0] : undefined
        if (last) all.push(last) // only one place is left for it
        go(() => -1, parts.indexOf(part), new Map(all.map((each, i) => [each, `${i + 1}`])), again)
        question.say(() => [theirs(part.name), `, now ${turn + 1} of ${total}.`, ...last ? [' ', theirs(last.name), ' is last.'] : []])
      }
      return [...inside, turnOf([say(make('span', ''), `Which comes ${again || !turn ? nth[turn] ?? `at ${turn + 1}` : 'next'}?`), ' ', count(turn)],
        picks([...list.slice(turn), ...question.left()].map((part, i) =>
          pick(key(part), shown(part.name, part.words(), ''), () => choose(part), again ? !i : undefined, ...again && i && part.field.value ? [`Now ${turn + i + 1}`] : []))))]
    },

    /** The lines stay in their order. The one that is open has its partners. */
    match() {
      const turn = now()
      const list = make('ul', 'ubc-list', ...parts.map((part, i) => {
        const mine = part.choices.find(({ value }) => value === part.field.value), words = () => shown(part.name, part.words(), 'ubc-words')
        if (i !== turn) return make('li', '', button(`ubc-row${mine ? '' : ' ubc-later'}`, `l${i}`, () => open(i), words(), ' ',
          ...mine ? [shown(mine.name, mine.words(), 'ubc-given'), ' '] : [], say(make('span', 'ubc-verb'), mine ? 'Change' : question.isAsked ? 'Not answered yet' : 'Choose')))
        const userOf = ({ value }: Choice) => shared ? undefined : parts.find((each) => each !== part && each.field.value === value)
        const line = turnOf([words(), ' ', count(i)], picks(picksOf(part, (choice) => {
          const user = userOf(choice)
          finish(i, new Map([...user ? [[user, ''] as const] : [], [part, choice.value]]), user && [' ', theirs(user.name), ' has no answer now.'])
        }, (choice) => {
          const user = userOf(choice)
          if (!user) return []
          // A person does not see the name of a picture, and a long line has no room.
          return user.name.length < 25 && make('i', '', ...user.words()).textContent.trim() === user.name ? ['Used for ', theirs(user.name)] : ['Used already']
        })), make('li', 'ubc-turn'))
        line.dataset.key = `l${i}`
        return line
      }))
      list.role = 'list'
      return [list]
    },

    /** The sentence stays, and shows which blank is open. Below it are the choices, or one large field. */
    blank() {
      const turn = now(), sentence = copyOf(source)
      sentence.hidden = false
      sentence.classList.add('ubc-sentence')
      const isSmall = ({ field, choices }: Part) => !choices.length && field.size < 4 ? ' ubc-small' : ''
      fieldsIn(sentence).forEach((field, i) => {
        const part = parts[i]!, value = part.field.value.trim(), choice = part.choices.find((each) => each.value === value)
        const blank = button(`ubc-blank${isSmall(part)}${value ? '' : ' ubc-empty'}`, `l${i}`, () => open(i), value ? make('span', 'ubc-given', ...choice?.words() ?? [value]) : total > 1 ? `${i + 1}` : '\u00a0')
        if (!value) blank.ariaLabel = `${part.name}, empty`
        if (i === turn) blank.setAttribute('aria-current', 'true')
        // A full stop stays with its blank.
        const after = field.nextSibling, stop = after?.nodeType === 3 && /^[^\s\w]{1,2}(?=\s|$)/.exec(after.textContent!)?.[0]
        if (stop) after.textContent = after.textContent!.slice(stop.length)
        field.replaceWith(stop ? make('span', 'ubc-glue', blank, stop) : blank)
      })
      if (turn < 0) return [sentence, say(make('p', 'ubc-tip'), `Press ${total > 1 ? 'a' : 'the'} word to change it.`)]
      const part = parts[turn]!, ask = [part.name]
      if (part.choices.length) return [sentence, turnOf(ask, picks(picksOf(part, ({ value }) => finish(turn, new Map([[part, value]]))), 'ubc-short'))]
      if (writing?.i !== turn || !face.contains(writing.turn)) {
        const input = copyOf(part.field) as HTMLInputElement, isLast = question.left().every((each) => each === part)
        for (const name of ['name', 'required', 'aria-label']) input.removeAttribute(name)
        input.setAttribute('form', '') // no form posts it, and Enter sends nothing
        input.className = isSmall(part)
        input.dataset.key = 'write'
        input.enterKeyHint = isLast ? 'done' : 'next'
        input.oninput = () => {
          at = turn // or the first letter would open the next blank
          question.set(new Map([[part, input.value]]))
        }
        writing = { i: turn, input, turn: turnOf(ask, make('div', 'ubc-write', input, say(button('', 'next', () => finish(turn)), isLast ? 'Done' : 'Next')), undefined, input) }
      }
      const { input } = writing
      if (input.value !== part.field.value) input.value = part.field.value
      if (question.error) describe(input, question.error, true)
      else input.removeAttribute('aria-describedby')
      return [sentence, writing.turn]
    },

    /** The field of the page, large. A unit from a list is a row of choices. */
    number() {
      const written = writeNumber(parts[0]!.field.value), unit = parts.find(({ choices }) => choices.length)
      say(reading, ...written ? ['We read ', theirs(written)] : [])
      return [reading, ...unit ? [turnOf([say(make('span', ''), 'Which unit?')], picks(picksOf(unit, ({ value, name }) => {
        question.set(new Map([[unit, value]]))
        question.say(() => [theirs(`${parts[0]!.field.value} ${name}`)])
      }), 'ubc-short'))] : []]
    },
  }

  /** Puts in only what is new, so a field that a person types in stays, and keeps the focus. */
  function draw(): void {
    if (question.isClosed) return drawClosed(question, face)
    const { activeElement } = face.getRootNode() as Document, key = face.contains(activeElement) && (activeElement as HTMLElement).dataset.key
    const inside = drawings[kind]()
    inside.forEach((part, i) => {
      const old = face.children[i]
      if (old !== part) old ? old.replaceWith(part) : face.append(part)
    })
    while (face.children.length > inside.length) face.lastChild!.remove()
    if (key && !isMoving && !activeElement!.isConnected) (byKey(key) ?? control() ?? find('button'))?.focus({ preventScroll: true })
  }

  if (!question.isClosed) {
    if (kind !== 'number') question.hide(source)
    else for (const { field, choices } of parts) if (choices.length) question.hide(field)
    for (const name of ['lang', 'dir'] as const) if (source[name]) face[name] = source[name]
    face.onkeydown = (event) => {
      const { key, target } = event, part = target as HTMLElement
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
      if (key === 'Enter' && (event.repeat || part.localName === 'input')) { // a key that is held answers one turn
        event.preventDefault()
        if (!event.repeat) finish(writing!.i)
      }
      if (key === 'Escape' && at >= 0 && isAgain(at)) {
        event.preventDefault()
        go(() => -1, isOrder ? parts.indexOf(question.placed()[at]!) : at, undefined, true)
      }
      const all = [...part.closest('.ubc-picks')?.children ?? []] as HTMLElement[], i = all.indexOf(part)
      const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: -1 }[key]
      if (to === undefined || i < 0) return
      event.preventDefault()
      const next = all.at(to % all.length)!
      next.focus()
      next.scrollIntoView({ block: 'nearest', behavior: 'instant' }) // Firefox leaves a part of it outside
    }
    // Enter in the number goes to its unit first. An error would say the same.
    if (kind === 'number') source.addEventListener('keydown', (event) => {
      const unit = parts.find(({ field, choices }) => choices.length && !field.value)
      if (event.key !== 'Enter' || event.isComposing || !unit || !face.isConnected) return
      event.preventDefault()
      control()?.focus()
    })
  }

  return {
    draw,
    focus(part) {
      const i = parts.indexOf(part), { value } = part.field
      if (kind === 'number') return (part.choices.length ? control() : part.field)?.focus()
      const isRow = !!value.trim() && !question.isAsked
      go(() => isRow ? -1 : !isOrder ? i : value ? question.placed().indexOf(part) : -1, i, undefined, isRow)
    },
  }
}
