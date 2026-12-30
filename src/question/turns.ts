// The look "turns": one small question after another. The answer grows above it, and a press on a part of the answer opens that part again.
import { describe, makeNote } from '../answer.ts'
import { languageOf, setWords, type Words } from '../language.ts'
import { writeNumber } from '../number.ts'
import { drawClosed } from './closed.ts'
import { glide, make, makeList, sentenceOf, show } from './draw.ts'
import { copyOf, fieldsIn, type Look, type Part } from './model.ts'

export const styles = `
  ubc-question[data-look="turns"] {
    .ubc-face { container-type: inline-size; overflow-wrap: anywhere }
    .ubc-face * { min-inline-size: 0 }
    .ubc-hear { white-space: nowrap }
    .ubc-face small, .ubc-verb { font-size: max(min(24px, var(--ubc-stage-size, var(--ubc-text-m))), 0.875em) }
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
    .ubc-rows > li { display: flow-root }
    ol.ubc-rows > li { padding-inline-start: 3.275em; .ubc-number { float: inline-start; margin-inline-start: -3.275em } }
    &:is([kind="order"], [kind="match"]) .ubc-rows > li > :is(span, .ubc-given) { display: block }

    /* One turn. Its choices look as those of ubc-choice. */
    .ubc-turn { scroll-margin-block: 1rem }
    .ubc-turn + .ubc-list { margin-block-start: 0.6em }
    .ubc-turn:not(:first-child, li) { padding-block-start: 1.25em }
    .ubc-ask { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 0 1em; margin: 0 0 0.6em; font-weight: 700; line-height: 1.3 }
    .ubc-picks { display: grid; gap: var(--ubc-choice-gap, 0.625rem) }
    .ubc-pick {
      position: relative; display: grid; align-content: center; min-block-size: max(3.5rem, 2.9em); margin: 0; padding-block: 0.75em;
      padding-inline: calc(var(--ubc-choice-padding, 1rem) + 2.2em) var(--ubc-choice-padding, 1rem);
      border: var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px)) solid var(--ubc-choice-edge, var(--ubc-control-edge, var(--ubc-color-control)));
      border-radius: var(--ubc-choice-radius, var(--ubc-control-radius, var(--ubc-radius)));
      background: var(--ubc-choice-background, var(--ubc-color-surface)); color: var(--ubc-color-text);
      font-weight: var(--ubc-choice-weight, 600); line-height: 1.35; text-align: start;
    }
    .ubc-pick::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: var(--ubc-choice-padding, 1rem); inline-size: 1.333em; block-size: 1.333em; margin-block: auto; border: 2px solid var(--ubc-color-control); border-radius: 50%; background: var(--ubc-color-page) }
    &:has(.ubc-error) .ubc-pick { border-color: var(--ubc-color-bad) }
    .ubc-pick:is([aria-pressed="true"], :active) {
      border-color: var(--ubc-choice-chosen-edge, var(--ubc-color-action)); background: var(--ubc-choice-chosen-background, var(--ubc-color-action)); color: var(--ubc-choice-chosen-text, var(--ubc-color-on-action));
      border-width: var(--ubc-choice-chosen-edge-width, var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))); font-weight: var(--ubc-choice-chosen-weight, var(--ubc-choice-weight, 600));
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
      .ubc-ask { flex-wrap: nowrap; font-size: 1.2em; small { flex: none; font-size: max(min(24px, var(--ubc-stage-size, var(--ubc-text-m))), 0.73em) } svg { inline-size: 5.5em } }
    }

    /* An empty blank has one width for every answer. */
    .ubc-sentence { margin: 0; font-size: 1.1em; line-height: 1.9 }
    .ubc-blank {
      min-inline-size: min(6em, 85%); max-inline-size: 85%; min-block-size: max(2.75rem, 2em); margin: 0.15em 0.1em; padding: 0.3em 0.6em; white-space: normal;
      border: 2px solid var(--ubc-color-control); background: var(--ubc-color-page); color: var(--ubc-color-text); line-height: 1.3; vertical-align: middle; scroll-margin-block: 1rem;
      &:is(span) { display: inline-block; border-color: var(--ubc-color-line); border-radius: var(--ubc-radius); text-align: center }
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
const turnControls = '.ubc-picks > :enabled, .ubc-write > input'

/** Our own words, in English. */
function say<T extends HTMLElement>(part: T, ...words: Words): T {
  setWords(part, words)
  return part
}

/** The second tap of a double tap can land on what moved below the finger: an answer to the next turn, or the button of the form. */
function takeOnce({ detail, clientX, clientY }: MouseEvent, first: HTMLElement): void {
  if (!detail) return // a keyboard or a script
  const stop = (event: MouseEvent) => {
    if (
      !event.detail ||
      first.contains(event.target as Node) ||
      Math.hypot(event.clientX - clientX, event.clientY - clientY) > 25
    )
      return
    event.preventDefault()
    event.stopImmediatePropagation()
  }
  addEventListener('click', stop, true)
  setTimeout(() => removeEventListener('click', stop, true), 300)
}

/** The words of the page. A screen reader can say nothing for a formula or a picture in a button, so its name is there too. */
function shown(name: string, nodes: Node[], className: string): HTMLElement {
  const drawing = make('span', '', ...nodes),
    isMath = drawing.querySelector('math')
  if (isMath) drawing.ariaHidden = 'true'
  else if (!drawing.querySelector('svg, img') || drawing.textContent.includes(name))
    return make('span', className, drawing)
  return make('span', className, make('span', 'ubc-hear', name), ' ', drawing)
}

/** `part` is what the button stands for. */
function button(
  className: string,
  key: string,
  stands: Part,
  press: () => void,
  ...inside: (Node | string)[]
): HTMLButtonElement {
  const part = make('button', className, ...inside)
  part.type = 'button'
  part.dataset.key = key
  part.dataset.field = stands.key
  part.onclick = (event) => {
    takeOnce(event, part)
    press()
  }
  return part
}

/** Where a person is in a question. New HTML of the same question makes a new look, and that one goes on from here. */
type Place = {
  /** The kind and the keys of the parts. */
  parts: string
  legend: string
  source: string
  /** The key and the answer of the part that a person opened. */
  opened: string | undefined
  value: string
  old: string
  /** The person is in this question. */
  isIn: boolean
  /** The key of the control with the focus. A field of the page has none. */
  control?: string | undefined
  /** Ends what the look hears outside its face. */
  end: AbortController
}
const places = new WeakMap<HTMLElement, Place>()
const wordsOf = (part: Element | null | undefined) => part?.textContent!.replace(/\s+/g, ' ').trim() ?? ''

export const look: Look = (question, face) => {
  const { kind, source, parts, shared } = question,
    total = parts.length,
    isOrder = kind === 'order'
  /** The part that a person opened. -1 is the next one with no answer. */
  let at = -1
  /** Its answer when it was opened. Escape brings it back. */
  let old = ''
  /** The field to type in. It stays while a person types. */
  let writing: { i: number; turn: HTMLElement; input: HTMLInputElement } | undefined
  /** A person did something, so the focus goes to a place of its own. */
  let isMoving = false
  const here: Place = {
    parts: JSON.stringify([kind, ...parts.map(({ key }) => key).sort()]),
    legend: wordsOf(question.fieldset.querySelector('legend')),
    source: wordsOf(source),
    opened: undefined,
    value: '',
    old,
    isIn: false,
    end: new AbortController(),
  }
  /** Where the person was in the look before this one. It counts only until the element gives the focus back. */
  let was = places.get(question.host)
  const reading = make('p', 'ubc-read')
  reading.role = 'status'

  const find = (selector: string) => face.querySelector<HTMLElement>(selector)
  const byKey = (key: string) => find(`:is(button, input)[data-key="${CSS.escape(key)}"]`)
  const control = () => find('.ubc-picks > [aria-pressed="true"]') ?? find(turnControls)
  const theirs = (words: string) => ({ theirs: words, lang: languageOf(source) })
  const nextOpen = (from = 0) => {
    const left = question.left().map((part) => parts.indexOf(part))
    return left.find((i) => i >= from) ?? left[0] ?? -1
  }
  const valueOf = (i: number) => parts[i]?.field.value.trim() ?? ''
  const now = () => (at < 0 && !isOrder ? nextOpen() : at)
  const isOver = () => (isOrder ? !valueOf(at) && !question.left().length : now() < 0)
  const lineKey = (part: Part) => `l${part.key}`
  /** The page can disable one field. It keeps what it has. */
  const isLocked = ({ field }: Part) => field.matches(':disabled')
  const set = (values: Map<Part, string>) => question.set(new Map([...values].filter(([part]) => !isLocked(part))))
  /** A part that is answered or waits. A press opens it, if the page did not disable it. */
  const rowOf = (className: string, part: Part, ...inside: (Node | string)[]): HTMLElement => {
    if (!isLocked(part)) return button(className, lineKey(part), part, () => open(parts.indexOf(part)), ...inside)
    const row = make('span', className, ...inside)
    row.dataset.key = lineKey(part)
    return row
  }
  const canClear = (part: Part) =>
    !isLocked(part) &&
    !!part.field.value &&
    !(question.host as HTMLElement & { required?: boolean }).required &&
    !part.field.required
  const reveal = (part: HTMLElement | null | undefined) => {
    part?.focus({ preventScroll: true })
    show(part)
  }

  /** Draws the turn that is next, moves the focus, and lets each part move to its new place. `i` is the part that a person changed. */
  function go(next: () => number, i = -1, values = new Map<Part, string>(), stays = false): void {
    const before = new Map(
      [...face.querySelectorAll<HTMLElement>('[data-key]')].map((each) => [
        each.dataset.key,
        each.getBoundingClientRect(),
      ]),
    )
    isMoving = true
    set(values)
    at = next()
    old = valueOf(at) && parts[at]!.field.value
    draw()
    isMoving = false
    question.refit()
    const row = parts[i] ? byKey(lineKey(parts[i])) : null
    const to = (stays || isOver() ? row : null) ?? control() ?? row ?? find('button')
    // The last one wins, so the control is always in sight.
    for (const each of [to?.closest('.ubc-turn'), find('[aria-current]')]) show(each)
    reveal(to)
    const slide = (part: Element | null | undefined, from: DOMRect | undefined) => {
      if (!part || !from) return
      const to = part.getBoundingClientRect(),
        x = from.left - to.left,
        y = from.top - to.top
      if (Math.abs(x) + Math.abs(y) > 2) glide(part, x, y, 180)
    }
    for (const each of face.querySelectorAll<HTMLElement>('[data-key^="l"]')) slide(each, before.get(each.dataset.key))
    const value = values.get(parts[i]!)
    if (!isOrder && value) slide(row?.querySelector('.ubc-given'), before.get(`c${value}`))
  }
  const open = (i: number) => go(() => i)

  /** Ends the turn of part `i`, and goes to the next one with no answer. */
  function finish(i: number, values?: Map<Part, string>, more: Words = []): void {
    go(() => (values && !valueOf(i) ? i : nextOpen(i + 1)), i, values) // who takes an answer away stays there
    const { name, field, choices } = parts[i]!,
      value = field.value.trim()
    question.say(() => [
      theirs(name),
      ': ',
      value ? theirs(choices.find((each) => each.value === value)?.name ?? value) : 'no answer',
      '.',
      ...more,
    ])
  }

  function pick(
    key: string,
    stands: Part,
    words: HTMLElement,
    press: () => void,
    isChosen?: boolean,
    isShut = false,
    ...note: Words
  ): HTMLButtonElement {
    const part = button('ubc-pick', key, stands, press, words)
    part.disabled = isShut
    if (note.length) part.append(' ', say(make('small', ''), ...note))
    if (isChosen !== undefined) part.ariaPressed = `${isChosen}`
    if (question.error) describe(part, question.error, true)
    return part
  }
  /** The question of a turn, and its choices or its field. */
  function turnOf(
    ask: (Node | string)[],
    inside: HTMLElement,
    turn: HTMLElement = make('div', 'ubc-turn'),
    named = inside,
  ): HTMLElement {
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
  const count = (place: number) => say(make('small', ''), `${place} of ${total}`)
  const pickNone = (part: Part, press: () => void) => pick('c', part, say(make('span', ''), 'No answer'), press, false)
  /** The choices of one part, with what else a press does. An answer that is not required can go away again. */
  const picksOf = (
    part: Part,
    press: (value: string) => void,
    note: (value: string) => Words = () => [],
    isShut = (_value: string) => isLocked(part),
  ) => {
    const { value } = part.field
    const all = part.choices.map((choice) =>
      pick(
        `c${choice.value}`,
        part,
        shown(choice.name, choice.words(), ''),
        () => press(choice.value),
        value ? choice.value === value : undefined,
        isShut(choice.value),
        ...note(choice.value),
      ),
    )
    return canClear(part) ? [...all, pickNone(part, () => press(''))] : all
  }

  const drawings: Record<typeof kind, () => HTMLElement[]> = {
    /** The chosen lines have the number that is sent. The turn stands at its place, and the other lines are its choices. */
    order() {
      const list = question.placed(),
        left = question.left(),
        opened = valueOf(at) ? parts[at] : undefined
      const placeOf = ({ field }: Part) => +field.value
      const freeOf = (taken: number[]) => parts.map((_, i) => i + 1).filter((each) => !taken.includes(each))
      // A form with no script, or a draft, can leave a gap. Then that place is asked for first.
      const place = opened ? placeOf(opened) : (freeOf(list.map(placeOf))[0] ?? total)
      const next = opened ? list.indexOf(opened) : list.filter((part) => placeOf(part) < place).length
      const rowsOf = (some: Part[]) => {
        const rows = makeList(
          'ol',
          'ubc-list',
          ...some.map((part) =>
            make(
              'li',
              '',
              rowOf(
                'ubc-row',
                part,
                make('b', 'ubc-number', part.field.value),
                ' ',
                shown(part.name, part.words(), 'ubc-words'),
                ...(isLocked(part) ? [] : [' ', say(make('span', 'ubc-verb'), 'Change')]),
              ),
            ),
          ),
        )
        return some.length ? [rows] : []
      }
      if (isOver()) return rowsOf(list)

      const choose = (part: Part) => {
        const values = new Map([[part, `${place}`]]),
          others = list.filter((each) => each !== part),
          rest = left.filter((each) => each !== part)
        const more: Words[number][] = []
        // In a whole order, or its first places, the lines from this place on make room. The choices show them in that order.
        const moved = others.toSpliced(next, 0, part)
        if (!opened) {
          const free = freeOf([...list.map(placeOf), place])
          if (rest.length === 1 && free.length === 1) {
            // only one place is left for it
            values.set(rest[0]!, `${free[0]}`)
            more.push(' ', theirs(rest[0]!.name), free[0] === total ? ' is last.' : `, now ${free[0]}.`)
          }
        } else if (
          list.every((each, i) => placeOf(each) === i + 1) &&
          !moved.some((each, i) => isLocked(each) && placeOf(each) !== i + 1)
        ) {
          moved.forEach((each, i) => values.set(each, `${i + 1}`))
          if (part !== opened) more.push(' Other lines moved.')
        } else
          for (const each of others)
            if (placeOf(each) === place && !isLocked(each)) {
              // Else only a line with this place loses it.
              values.set(each, '')
              more.push(' ', theirs(each.name), ' has no place now.')
            }
        go(() => -1, parts.indexOf(part), values, !!opened)
        question.say(() => [theirs(part.name), `, now ${place} of ${total}.`, ...more])
      }
      const choices = (opened ? [...list.slice(next).filter((part) => !isLocked(part)), ...left] : left).map((part) =>
        pick(
          lineKey(part),
          part,
          shown(part.name, part.words(), ''),
          () => choose(part),
          opened && part === opened,
          false,
          ...(opened && part !== opened && part.field.value ? [`Now ${part.field.value}`] : []),
        ),
      )
      // A half order cannot be sent, so all places go together.
      if (opened && parts.every((part) => !part.field.value || isLocked(part) || canClear(part)))
        choices.push(
          pickNone(opened, () => {
            go(() => -1, -1, new Map(parts.map((part) => [part, ''])))
            question.say(() => ['No line has a place now.'])
          }),
        )
      const isNext = !opened && place > 1 && next === list.length
      return [
        ...rowsOf(list.slice(0, next)),
        turnOf(
          [
            say(make('span', ''), `Which comes ${isNext ? 'next' : (nth[place - 1] ?? `in place ${place}`)}?`),
            ' ',
            count(place),
          ],
          picks(choices),
        ),
        ...(opened ? [] : rowsOf(list.slice(next))),
      ]
    },

    /** The lines stay in their order. The one that is open has its partners. */
    match() {
      const turn = now()
      const list = makeList(
        'ul',
        'ubc-list',
        ...parts.map((part, i) => {
          const mine = part.choices.find(({ value }) => value === part.field.value),
            words = () => shown(part.name, part.words(), 'ubc-words')
          if (i !== turn)
            return make(
              'li',
              '',
              rowOf(
                `ubc-row${mine ? '' : ' ubc-later'}`,
                part,
                words(),
                ' ',
                ...(mine ? [shown(mine.name, mine.words(), 'ubc-given'), ' '] : []),
                ...(isLocked(part)
                  ? []
                  : [
                      say(make('span', 'ubc-verb'), mine ? 'Change' : question.isAsked ? 'Not answered yet' : 'Choose'),
                    ]),
              ),
            )
          const userOf = (value: string) =>
            shared || !value ? undefined : parts.find((each) => each !== part && each.field.value === value)
          const line = turnOf(
            [words(), ' ', count(i + 1)],
            picks(
              picksOf(
                part,
                (value) => {
                  const user = userOf(value)
                  finish(
                    i,
                    new Map([...(user ? [[user, ''] as const] : []), [part, value]]),
                    user && [' ', theirs(user.name), ' has no answer now.'],
                  )
                },
                (value) => {
                  const user = userOf(value)
                  if (!user) return []
                  // A person does not see the name of a picture, and a long line has no room.
                  return user.name.length < 25 && make('i', '', ...user.words()).textContent.trim() === user.name
                    ? ['Used for ', theirs(user.name)]
                    : ['Used already']
                },
                (value) => {
                  const user = userOf(value)
                  return !!user && isLocked(user) // that line keeps its partner
                },
              ),
            ),
            make('li', 'ubc-turn'),
          )
          line.dataset.key = lineKey(part)
          return line
        }),
      )
      return [list]
    },

    /** The sentence stays, and shows which blank is open. Below it are the choices, or one large field. */
    blank() {
      const turn = now(),
        sentence = sentenceOf(source)
      sentence.classList.add('ubc-sentence')
      const isSmall = ({ field, choices }: Part) => (!choices.length && field.size < 4 ? ' ubc-small' : '')
      fieldsIn(sentence).forEach((field, i) => {
        const part = parts[i]!,
          value = part.field.value.trim(),
          choice = part.choices.find((each) => each.value === value)
        const blank = rowOf(
          `ubc-blank${isSmall(part)}${value ? '' : ' ubc-empty'}`,
          part,
          value ? make('span', 'ubc-given', ...(choice?.words() ?? [value])) : total > 1 ? `${i + 1}` : '\u00a0',
        )
        if (isLocked(part)) blank.append(make('span', 'ubc-hear', ', ', part.name))
        else if (value) blank.append(make('span', 'ubc-hear', ', ', part.name, ', ', say(make('span', ''), 'change')))
        else blank.ariaLabel = `${part.name}, empty`
        if (i === turn) blank.setAttribute('aria-current', 'true')
        // A full stop stays with its blank.
        const after = field.nextSibling,
          stop = after?.nodeType === 3 && /^[^\s\w]{1,2}(?=\s|$)/.exec(after.textContent!)?.[0]
        if (stop) after.textContent = after.textContent!.slice(stop.length)
        field.replaceWith(stop ? make('span', 'ubc-glue', blank, stop) : blank)
      })
      if (turn < 0) return [sentence, say(make('p', 'ubc-tip'), `Press ${total > 1 ? 'a' : 'the'} word to change it.`)]
      const part = parts[turn]!,
        ask = [part.name]
      if (part.choices.length)
        return [
          sentence,
          turnOf(
            ask,
            picks(
              picksOf(part, (value) => finish(turn, new Map([[part, value]]))),
              'ubc-short',
            ),
          ),
        ]
      if (writing?.i !== turn || !face.contains(writing.turn)) {
        const input = copyOf(part.field) as HTMLInputElement,
          isLast = question.left().every((each) => each === part)
        for (const name of ['name', 'required', 'aria-label']) input.removeAttribute(name)
        input.setAttribute('form', '') // no form posts it, and Enter sends nothing
        input.className = isSmall(part)
        input.dataset.key = 'write'
        input.dataset.field = part.key // new HTML can come while a person types, and this finds the part again
        input.enterKeyHint = isLast ? 'done' : 'next'
        input.oninput = () => {
          at = turn // or the first letter would open the next blank
          question.set(new Map([[part, input.value]]))
        }
        writing = {
          i: turn,
          input,
          turn: turnOf(
            ask,
            make(
              'div',
              'ubc-write',
              input,
              say(
                button('', 'next', part, () => finish(turn)),
                isLast ? 'Done' : 'Next',
              ),
            ),
            undefined,
            input,
          ),
        }
      }
      const { input } = writing
      if (input.value !== part.field.value) input.value = part.field.value
      if (question.error) describe(input, question.error, true)
      else input.removeAttribute('aria-describedby')
      return [sentence, writing.turn]
    },

    /** The field of the page, large. A unit from a list is a row of choices. */
    number() {
      const written = writeNumber(parts[0]!.field.value),
        unit = parts.find(({ choices }) => choices.length)
      say(reading, ...(written ? ['We read ', theirs(written)] : []))
      return [
        reading,
        ...(unit
          ? [
              turnOf(
                [say(make('span', ''), 'Which unit?')],
                picks(
                  picksOf(unit, (value) => {
                    set(new Map([[unit, value]]))
                    question.say(() =>
                      value
                        ? [
                            theirs(
                              `${parts[0]!.field.value} ${unit.choices.find((choice) => choice.value === value)!.name}`,
                            ),
                          ]
                        : ['No unit.'],
                    )
                  }),
                  'ubc-short',
                ),
              ),
            ]
          : []),
      ]
    },
  }

  /** Puts in only what is new, so a field that a person types in stays, and keeps the focus. */
  function draw(): void {
    if (question.isClosed) return drawClosed(question, face)
    Object.assign(here, { opened: parts[at]?.key, value: valueOf(at), old })
    const { activeElement } = face.getRootNode() as Document,
      key = face.contains(activeElement) && (activeElement as HTMLElement).dataset.key
    const inside = drawings[kind]()
    inside.forEach((part, i) => {
      const old = face.children[i]
      if (old === part) return
      if (old) old.replaceWith(part)
      else face.append(part)
    })
    while (face.children.length > inside.length) face.lastChild!.remove()
    if (!key || isMoving || activeElement!.isConnected) return
    isMoving = true // a script changed the answer, so the page stays where the person reads
    ;(byKey(key) ?? control() ?? find('button'))?.focus({ preventScroll: true })
    isMoving = false
  }

  was?.end.abort()
  places.delete(question.host)
  // Another question can have the same names. But an app can also write "Saved" in the legend or beside a line.
  if (was && (was.parts !== here.parts || (was.source !== here.source && !(was.legend && was.legend === here.legend))))
    was = undefined
  if (question.isClosed) was = undefined
  else {
    places.set(question.host, here)
    queueMicrotask(() => {
      was = undefined
    })
    if (was) {
      // An app that saves can send a value that is a step behind. The turn of a person who is in it stays also then.
      const i = parts.findIndex((part) => part.key === was!.opened)
      if (i >= 0 && !isLocked(parts[i]!) && (was.isIn || valueOf(i) === was.value) && (!isOrder || valueOf(i))) {
        at = i
        old = was.old
      }
    }
    const { signal } = here.end
    for (const each of [face, source]) {
      each.addEventListener(
        'focusin',
        (event) => {
          const target = event.target as HTMLElement
          Object.assign(here, { isIn: true, control: target.dataset.key })
          // Safari and Firefox can leave a part of it below the window, also after Tab. A press on a button never moves the page.
          if (!isMoving && target.matches(':focus-visible')) show(target)
        },
        { signal },
      )
      // What the page takes away loses the focus too, but then the person did not leave.
      each.addEventListener(
        'focusout',
        ({ target }) =>
          queueMicrotask(() => {
            const { activeElement } = face.getRootNode() as Document
            if ((target as Element).isConnected && !face.contains(activeElement) && !source.contains(activeElement))
              here.isIn = false
          }),
        { signal },
      )
    }
    // The form hears this before the element makes the look again.
    parts[0]!.field.form?.addEventListener(
      'reset',
      (event) =>
        setTimeout(() => {
          if (!event.defaultPrevented) places.delete(question.host)
        }),
      { signal },
    )
    if (kind !== 'number') question.hide(source)
    else for (const { field, choices } of parts) if (choices.length) question.hide(field)
    for (const name of ['lang', 'dir'] as const) if (source[name]) face[name] = source[name]
    face.onkeydown = (event) => {
      const { key, target } = event,
        part = target as HTMLElement
      if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
      if (key === 'Enter' && (event.repeat || part.localName === 'input')) {
        // a key that is held answers one turn
        event.preventDefault()
        if (!event.repeat) finish(writing!.i)
      }
      if (key === 'Escape' && old) {
        event.preventDefault()
        go(() => -1, at, new Map([[parts[at]!, old]]), true)
      }
      const all = [...(part.closest('.ubc-picks')?.querySelectorAll<HTMLElement>(':scope > :enabled') ?? [])],
        i = all.indexOf(part)
      const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: -1 }[key]
      if (to === undefined || i < 0) return
      event.preventDefault()
      reveal(all.at(to % all.length))
    }
    // Enter in the number goes to its unit first. An error would say the same.
    if (kind === 'number')
      source.addEventListener(
        'keydown',
        (event) => {
          const unit = parts.find((part) => part.choices.length && !part.field.value && !isLocked(part))
          if (event.key !== 'Enter' || event.isComposing || !unit || !face.isConnected) return
          event.preventDefault()
          reveal(control())
        },
        { signal },
      )
  }

  return {
    draw,
    focus(part) {
      const kept = was?.control && byKey(was.control)
      if (kept) reveal(kept)
      else if (kind === 'number') reveal(part.choices.length ? control() : part.field)
      else {
        const { value } = part.field
        // An answered part opens only for an error, or when a person typed in it before this script came. Else the focus goes to it, and a press opens it.
        const row = value && !question.isAsked && (was || part.choices.length) ? byKey(lineKey(part)) : null
        if (isOrder && !value ? !valueOf(at) : parts[now()] === part)
          reveal(control()) // its turn is open, and Escape still has the old answer
        else if (row) reveal(row)
        else go(() => (isOrder && !part.field.value ? -1 : parts.indexOf(part)))
      }
    },
  }
}
