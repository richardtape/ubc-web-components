// The look "lines": a calm form with everything in sight. For match, blank and number, the fields of the page stay in sight,
// and this look makes them better. Only an order needs its own list, because there the lines themselves move.
import { describe } from '../answer.ts'
import { languageOf, plain, setWords, type Words } from '../language.ts'
import { writeNumber } from '../number.ts'
import { drawClosed } from './closed.ts'
import { copyOf, type Field, type Look, type Part, type Question } from './model.ts'

export const styles = `
  ubc-question[data-look="lines"] {
    --press: max(2.75rem, 2em);
    --thin: 1px solid var(--ubc-color-line);
    --small: var(--ubc-text-m);
    .ubc-face { container-type: inline-size }
    .ubc-note { margin-block: var(--ubc-space-3) 0; font-size: var(--small) }

    /* Order, and all that is closed: thin lines, with no box around them. */
    .ubc-rows { gap: 0; margin: 0; border-block-start: var(--thin) }
    .ubc-rows > li { padding: 0.6em 0; border-block-end: var(--thin); border-radius: 0; background: none }
    ol.ubc-rows { overflow-anchor: none; inline-size: fit-content; min-inline-size: min(100%, 25em); max-inline-size: 100% }
    ol.ubc-rows > li { position: relative; display: grid; grid-template-columns: 1.8em auto 1fr; align-items: center; gap: 0 0.75em; padding: 0.4em 0; background: var(--ubc-color-page) }
    .ubc-rows > li > span { font-weight: 600 }
    ol > li > span { grid-column: 2 / -1 }
    ol .ubc-none { grid-area: 2 / 2 }
    :is(.ubc-place, .ubc-number) { font-size: 1.2em; font-weight: 800; font-variant-numeric: tabular-nums; text-align: center }
    .ubc-number { grid-row: 1 / span 2 }
    ol small { align-self: baseline }
    /* An empty place is a blank to fill. The number comes when the order is an answer. */
    .ubc-place { position: relative; block-size: 1.35em; border-block-end: 2px dashed var(--ubc-color-control); line-height: 1.35; cursor: grab; touch-action: none; user-select: none }
    .ubc-place:not(:empty) { border-color: transparent }
    .ubc-place::after { content: ""; position: absolute; inset: -0.5em -0.4em }
    .ubc-moves { display: flex; gap: 0.25rem }
    ol .ubc-words { grid-column: 2 }
    ol .ubc-moves { grid-column: 3 }
    ol.ubc-rows > li:has(button) { grid-template-columns: 1.8em minmax(0, 1fr) auto }
    .ubc-moves button { position: relative; display: grid; place-items: center; min-block-size: 0; inline-size: var(--press); block-size: var(--press); margin: 0; padding: 0; border: 0; background: var(--ubc-color-surface); color: var(--ubc-color-action); touch-action: manipulation }
    .ubc-moves button::before { content: ""; inline-size: 0.9em; block-size: 1em; background: currentColor; clip-path: polygon(50% 0, 100% 48%, 84% 62%, 60% 36%, 60% 100%, 40% 100%, 40% 36%, 16% 62%, 0 48%) }
    .ubc-moves button + button::before { rotate: 180deg }
    button > span { position: absolute; overflow: hidden; inline-size: 100%; font-size: 1px; clip-path: inset(50%) }
    ol.ubc-rows > li:is(:has(button:focus), .ubc-dragged) { background: var(--ubc-color-surface); box-shadow: -0.75rem 0 var(--ubc-color-surface), 0.75rem 0 var(--ubc-color-surface) }
    li:has(button:focus) button { background: var(--ubc-color-page) }
    .ubc-moves button[aria-disabled="true"] { background: none; color: var(--ubc-color-line); cursor: default }
    .ubc-face ol.ubc-rows > li.ubc-dragged { z-index: 1; box-shadow: 0 0.25rem 1rem color-mix(in srgb, var(--ubc-color-text) 25%, transparent) }
    .ubc-mine { display: grid; grid-template-columns: auto 1fr; align-content: center; gap: 0 1em; min-block-size: var(--press); margin-block-start: var(--ubc-space-3) }
    .ubc-mine input { grid-row: span 2; align-self: start; inline-size: 1.5em; block-size: 1.5em; min-block-size: 0; margin-inline: 0.25em }
    .ubc-mine input::before { inline-size: 1em; block-size: 1em }
    .ubc-mine small { color: var(--ubc-color-muted); font-size: var(--small) }

    /* What has an answer has a dark edge. */
    select:has(option:not([value=""]):checked):not(:user-invalid) { border-color: var(--ubc-color-text); font-weight: 600 }

    /* With an error, each line with no answer shows it, and not only the first. */
    &[required] .ubc-error ~ :is(ul, p) select:not(:has(option:not([value=""]):checked)) { border-color: var(--ubc-color-bad) }

    /* Match */
    &[kind="match"] .ubc-rows > li { display: grid; grid-template-columns: 1fr 1.15fr; align-items: center; gap: 0 1.25em }
    &[kind="match"] .ubc-rows span:first-child { grid-row: 1 / span 3 }
    li:has(.ubc-choices) { label { flex: none } :is(svg, img) { inline-size: 5em; block-size: auto } }
    .ubc-name { display: block; font-size: var(--small); font-weight: 400; text-align: center }
    .ubc-choices { flex: 1 1 8em; min-inline-size: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 6.4em), 1fr)); gap: 0.4em }
    .ubc-choices label { justify-content: center; gap: 0.5em; min-block-size: calc(var(--press) * 1.15); padding-inline: 0.4em; border: 2px solid var(--ubc-color-control); border-radius: var(--ubc-radius) }
    .ubc-choices label:has(:checked) { border-color: var(--ubc-color-action); background: var(--ubc-color-action); color: var(--ubc-color-on-action) }
    .ubc-choices input { inline-size: 1.1em; block-size: 1.1em; min-block-size: 0 }
    .ubc-choices input:checked { border: 0.3em solid var(--ubc-color-on-action) }
    .ubc-choices[aria-invalid] label { border-color: var(--ubc-color-bad) }

    /* Blank: a line to write on. */
    &[kind="blank"] p :is(select, input) { display: inline-block; inline-size: auto; margin-block: 0.25em; border-width: 0 0 2px; border-end-start-radius: 0; border-end-end-radius: 0; background-color: var(--ubc-color-surface); vertical-align: baseline }
    &[kind="blank"] p input:not([size]) { inline-size: 11em }
    &[kind="blank"] p input:is([size="1"], [size="2"], [size="3"]) { inline-size: 2.6em; padding-inline: 0.25em }
    &[kind="blank"] p:has([size="1"], [size="2"], [size="3"]) { font-size: 1.25em }
    &[kind="blank"] .ubc-own { display: inline-flex; align-items: baseline; max-inline-size: 100%; white-space: nowrap; :is(select, input) { min-inline-size: 0 } }
    &[kind="blank"] p :is(.ubc-given, .ubc-none) { display: inline-block; max-inline-size: 100%; padding: 0 0.5em; line-height: 1.5; border: 2px solid var(--ubc-color-line); border-radius: var(--ubc-radius) }

    .ubc-face > p:has(b, .ubc-none) { line-height: 1.8 }
    &[kind="blank"] p :is(.ubc-given, .ubc-none)[data-mark] { border-color: currentColor }
    /* The result of a blank stands at the blank: a box with the answer and its mark, then the right answer. */
    .ubc-result { display: inline-grid; max-inline-size: 100%; margin-block: 0.2em; padding: 0.15em 0.6em; border: 2px solid; border-radius: var(--ubc-radius); line-height: 1.4; vertical-align: baseline }
    &[kind="blank"] p .ubc-result > :is(.ubc-given, .ubc-none) { padding: 0; border: 0; color: var(--ubc-color-text) }
    .ubc-result:has([data-mark="right"]) { border-color: var(--ubc-color-good) }
    .ubc-result:has([data-mark="partly"]) { border-color: var(--ubc-color-warn) }
    .ubc-result:has([data-mark="wrong"]) { border-color: var(--ubc-color-bad) }
    .ubc-result:has([data-answer]) { border: 2px dashed var(--ubc-color-good) }
    &:is([kind="blank"], [kind="number"]) .ubc-rows small { flex: none; max-inline-size: 100% }
    &[kind="number"] :is(.ubc-rows, .ubc-rows > li) { padding-block: 0.15em; border: 0 }

    /* Number: the field and its unit are one control. */
    &[kind="number"] {
      p:has(> input) { display: flex; overflow: hidden; inline-size: fit-content; max-inline-size: 100%; margin-block: 0.25em; border: 2px solid var(--ubc-color-control); border-radius: var(--ubc-radius) }
      p > :is(select, input) { inline-size: 8em; min-inline-size: 0; min-block-size: max(2.75rem, 2.4em - 4px); margin: 0; border: 0; border-radius: 0 }
      p > :is(select, input) ~ :is(select, input) { inline-size: 6em; border-inline-start: 2px solid var(--ubc-color-control) }
      .ubc-error ~ p:has(:invalid) { border-color: var(--ubc-color-bad) }
      .ubc-unit { display: grid; align-content: center; padding-inline: 0.75em; background: var(--ubc-color-surface) }
      .ubc-face > p:not(.ubc-note) { font-size: 1.25em; font-weight: 600 }
      .ubc-note { color: var(--ubc-color-muted) }
    }
    :is(.ubc-choices label, p):has(> :focus-visible):not([kind="blank"] p) { outline: 3px solid var(--ubc-color-focus); outline-offset: 3px; > input, > select { outline: none } }

    @media (hover: hover) {
      .ubc-moves button:not([aria-disabled="true"]):hover, .ubc-choices label:hover:not(:has(:checked)) { background: var(--ubc-color-line) }
    }
    @container (width < 32rem) {
      .ubc-long ol.ubc-rows > li { align-items: start }
      .ubc-long .ubc-moves { flex-direction: column }
      &[kind="match"] .ubc-rows > li { grid-template-columns: 1fr }
      &[kind="match"] .ubc-rows span:first-child { grid-row: auto }
    }
    /* Very large words on a phone: the buttons go below the words. */
    @container (width < 14em) { .ubc-face .ubc-moves { grid-area: 2 / 2; flex-direction: row; justify-self: start } }

    /* A projector. A closed list hides the partners from the class, so they are in sight there. */
    ubc-stage & {
      --small: max(24px, 0.75em);
      small, [data-explains] { font-size: var(--small) }
      .ubc-name { display: none }
      li:has(.ubc-choices) { padding-block: 0.3em; svg { inline-size: 3.6em } }
      fieldset:has(.ubc-partners) { display: grid; grid-template-columns: 1.5fr 1fr; gap: 0 2.5em; align-items: start; > :not(ul, .ubc-face) { grid-column: 1 / -1 } }
      .ubc-partners { margin: 0; padding: 0; border-block-start: var(--thin); list-style: none }
      .ubc-partners li { margin: 0; padding-block: 0.45em; border-block-end: var(--thin) }
      /* Long lines need the whole width. So the partners go above them, in a row. */
      fieldset:has(.ubc-partners):has(.ubc-long) { grid-template-columns: 1fr; > .ubc-face { order: -1 } > ul > li { flex-wrap: nowrap } label { flex: 2 } select { flex: 1 } }
      .ubc-long .ubc-partners { display: flex; flex-wrap: wrap; gap: 0 2em; margin-block-end: 0.5em; border: 0; li { border: 0 } li + li { border-inline-start: 2px solid var(--ubc-color-line); padding-inline-start: 2em } }
    }
    @media (forced-colors: active) {
      .ubc-moves button { border: 1px solid ButtonBorder }
      .ubc-moves button::before { forced-color-adjust: none; background: ButtonText }
      .ubc-choices label:has(:checked) { border: 4px solid Highlight }
    }
  }
`

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string, ...inside: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const part = document.createElement(tag)
  part.className = className
  part.append(...inside)
  return part
}
/** A field of ours. No form posts it. `data-name` is the field of the page that it stands for, so the focus finds it again in new HTML. */
const makeInput = (type: string, { name }: Field) => {
  const input = make('input', '')
  input.type = type
  input.dataset.name = name
  input.setAttribute('form', '')
  return input
}
const nameOf = ({ field, name }: Part) => ({ theirs: name, lang: languageOf(field) })

/** Ties the error to controls that stand for hidden fields. `group` is what is wrong: a radio cannot say so. */
function makeTie(question: Question) {
  let last: HTMLElement | undefined
  return (group: Element, controls: Element[], isWrong: boolean) => {
    const { error } = question
    last = error ?? last
    isWrong &&= !!error
    if (last) for (const each of controls) describe(each, last, isWrong)
    if (isWrong) group.setAttribute('aria-invalid', 'true')
    else group.removeAttribute('aria-invalid')
  }
}

/** The list itself moves. A list always shows some order, so a line has no number until a person moved one or ticked the box. */
const order: Look = (question, face) => {
  const { parts, source } = question, tie = makeTie(question)
  /** The lines as they are in sight. */
  let now = [...parts]
  let drag: { id: number; row: HTMLElement; part: Part; y: number; hold: number; before: Part[]; isMoving: boolean } | undefined
  const rows = new Map<Part, HTMLElement>(parts.map((part) => [part, make('li', '', make('b', 'ubc-place'), make('span', 'ubc-words', ...part.words()), make('span', 'ubc-moves', ...['up', 'down'].map((how) => {
    const words = make('span', ''), button = make('button', '', words)
    button.type = 'button'
    button.value = how
    button.dataset.name = part.field.name
    setWords(words, ['Move ', nameOf(part), ` ${how}`])
    return button
  })))]))
  const list = make('ol', 'ubc-rows', ...rows.values()), box = makeInput('checkbox', parts[0]!.field), help = make('small', '')
  const label = make('label', 'ubc-mine', box, make('span', '', 'This order is my answer'), help)
  list.role = 'list' // Safari forgets a list with no bullets
  label.lang = 'en'
  question.hide(source)
  face.append(list, label)

  /** The page follows a line that a key moved. Under a pointer it must stay. */
  let isKey = false
  const show = () => {
    const all = now.map((part) => rows.get(part)!)
    if (all.some((row, i) => row !== list.children[i])) {
      const tops = all.map((row) => row.offsetTop)
      // Only the others move in the page. So the line that a person moves keeps the focus and the pointer.
      const held = drag?.row ?? all.find((row) => row.matches(':focus-within')) ?? all[0]!, at = all.indexOf(held)
      held.before(...all.slice(0, at))
      held.after(...all.slice(at + 1))
      if (isKey) held.scrollIntoView({ block: 'nearest' }) // before it glides, because a line that glides is at its old place
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) all.forEach((row, i) => {
        const by = tops[i]! - row.offsetTop
        if (by && row !== drag?.row) row.animate({ translate: [`0 ${by}px`, '0 0'] }, { duration: 160, easing: 'ease-out' })
      })
    }
    box.checked = now.every(({ field }, i) => field.value === `${i + 1}`)
    help.textContent = box.checked ? 'You can still move a line.' : 'No answer yet. Move a line, or tick this if the order is right.'
    now.forEach(({ field }, i) => {
      all[i]!.firstChild!.textContent = drag ? `${i + 1}` : field.value
      const [up, down] = all[i]!.querySelectorAll('button')
      up!.ariaDisabled = `${!i}`
      down!.ariaDisabled = `${i === now.length - 1}`
    })
    tie(box, [box], true)
  }
  const move = (part: Part, to: number) => {
    now = now.filter((each) => each !== part)
    now.splice(to, 0, part)
  }
  const write = (isAnswer = true) => question.set(new Map(now.map((part, i) => [part, isAnswer ? `${i + 1}` : ''])))
  const tell = (part: Part) => question.say(() => [nameOf(part), `, now ${now.indexOf(part) + 1} of ${now.length}`])
  const partOf = (row: Element) => now[[...list.children].indexOf(row)]!
  const step = (row: Element, by: number, byKey: boolean) => {
    const part = partOf(row), from = now.indexOf(part), to = Math.max(0, Math.min(now.length - 1, from + by))
    if (to === from) return question.say(() => [nameOf(part), ` is ${from ? 'last' : 'first'} already`])
    move(part, to)
    isKey = byKey
    write()
    isKey = false
    tell(part)
  }
  box.addEventListener('change', () => write(box.checked))

  // The line moves away from below the pointer. A second press at the same spot would hit another line, and take the move back.
  // So quick presses at one spot all go to the line that moved.
  let last: { button: HTMLButtonElement; x: number; y: number; at: number } | undefined
  list.addEventListener('click', ({ detail, target, clientX: x, clientY: y, timeStamp: at }) => {
    const isSame = detail && last && at - last.at < 1200 && Math.hypot(x - last.x, y - last.y) < 12
    const button = isSame ? last!.button : (target as Element).closest('button')
    if (!button) return
    last = detail ? { button, x, y, at } : undefined
    step(button.closest('li')!, button.value === 'up' ? -1 : 1, !detail)
    button.focus({ preventScroll: true })
  })
  list.addEventListener('keydown', (event) => {
    const by = { ArrowUp: -1, ArrowDown: 1, Home: -Infinity, End: Infinity }[event.key], row = (event.target as Element).closest('li')
    if (!by || !row || event.altKey || event.ctrlKey || event.metaKey) return
    event.preventDefault()
    step(row, by, true)
  })

  // A drag by the number is only an addition. The words stay free, so a person can select them.
  list.addEventListener('pointerdown', (event) => {
    const grip = (event.target as Element).closest('.ubc-place'), { clientY: y, pointerId: id } = event
    if (!grip || event.button || drag) return
    event.preventDefault()
    const row = grip.closest('li')!
    drag = { id, row, part: partOf(row), y, hold: y - row.getBoundingClientRect().top, before: now, isMoving: false }
    grip.setPointerCapture(id)
  })
  list.addEventListener('pointermove', ({ pointerId, clientY }) => {
    if (pointerId !== drag?.id || (!drag.isMoving && Math.abs(clientY - drag.y) < 5)) return
    const { row, part, hold } = drag, top = clientY - hold
    drag.isMoving = true
    row.classList.add('ubc-dragged')
    row.style.translate = ''
    // Without this line, the others stand one below the other. It goes after each one whose middle is above its top.
    let edge = list.getBoundingClientRect().top, to = 0
    for (const { offsetHeight } of [...list.children].filter((each) => each !== row) as HTMLElement[]) {
      if (edge + offsetHeight / 2 < top) to++
      edge += offsetHeight
    }
    move(part, to)
    show()
    row.style.translate = `0 ${top - row.getBoundingClientRect().top}px`
  })
  for (const name of ['pointerup', 'pointercancel'] as const) list.addEventListener(name, ({ pointerId }) => {
    if (pointerId !== drag?.id) return
    const { row, part, before } = drag
    drag = undefined
    row.classList.remove('ubc-dragged')
    row.removeAttribute('style')
    if (name === 'pointercancel') now = before
    if (now.indexOf(part) === before.indexOf(part)) return show()
    write()
    tell(part)
  })

  return {
    draw() {
      const placed = question.placed()
      now = [...placed, ...now.filter((part) => !placed.includes(part))]
      show()
    },
    // Before an answer, the tick or a move is what is missing. After it, the person is at a line.
    focus(part) { (box.checked ? rows.get(part)!.querySelector<HTMLElement>('button[aria-disabled="false"]')! : box).focus() },
  }
}

let groups = 0

/** Each line has its list. The list of a browser shows only plain words, so partners with a formula or a picture are open choices. */
const match: Look = (question, face) => {
  const { parts, source, shared } = question, note = make('p', 'ubc-note'), tie = makeTie(question)
  const open = new Map(parts.filter(({ choices }) => choices.some(({ words }) => words().some(({ nodeType }) => nodeType === 1))).map((part) => {
    const { field, name, choices } = part, group = question.own(make('div', 'ubc-choices'))
    group.role = 'radiogroup'
    group.ariaLabel = name
    groups++
    const inputs = choices.map((choice) => {
      const input = makeInput('radio', field)
      input.name = `ubc-choices-${groups}`
      input.value = choice.value
      input.ariaLabel = choice.name
      input.addEventListener('change', () => question.set(new Map([[part, choice.value]])))
      group.append(make('label', '', input, ...choice.words()))
      return input
    })
    question.hide(field)
    field.after(group)
    // Our words can name this line, so a person must see its name.
    const own = field.closest('li')!.dataset.name
    if (own) field.closest('li')!.querySelector('label')?.append(question.own(make('span', 'ubc-name', own)))
    return [part, { group, inputs }]
  }))
  if (!open.size && question.host.closest('ubc-stage')) {
    const all = make('ul', 'ubc-partners', ...parts[0]!.choices.map((choice) => make('li', '', ...choice.words())))
    all.role = 'list'
    face.append(all)
  }
  if (!shared) face.append(note)
  let said = ''

  return {
    draw() {
      for (const [{ field }, { group, inputs }] of open) {
        for (const input of inputs) input.checked = input.value === field.value
        tie(group, inputs, !field.validity.valid)
      }
      if (shared) return
      const words: Words[number][] = []
      for (const part of parts) {
        const { field, choices } = part
        for (const option of (field as HTMLSelectElement).options) {
          const other = option.value && option.value !== field.value && parts.find((each) => each.field.value === option.value)
          if (other) option.label = `${option.text} (now with ${other.name})`
          else if (option.label.includes('(now with ')) option.removeAttribute('label')
        }
        const same = parts.filter((each) => field.value && each.field.value === field.value)
        if (same.length < 2 || same[0] !== part) continue
        words.push('“', { ...nameOf(part), theirs: choices.find(({ value }) => value === field.value)?.name ?? field.value }, '” is with ')
        let i = 0
        for (const { type, value } of new Intl.ListFormat('en').formatToParts(same.map(({ name }) => name))) words.push(type === 'element' ? nameOf(same[i++]!) : value)
        words.push('. ')
      }
      if (words.length) words.push('Each answer fits one line.')
      setWords(note, words)
      note.hidden = !words.length || question.isAsked // the error says it then
      const now = plain(words)
      if (now && now !== said && !note.hidden) question.say(() => words)
      said = now
    },
    focus(part) {
      const inputs = open.get(part)?.inputs
      ;(inputs?.find(({ checked }) => checked) ?? inputs?.[0] ?? part.field).focus()
    },
  }
}

/** Letters that touch a blank, such as j’ or a full stop, stay on its line. */
function keepTogether({ parts, own }: Question): void {
  for (const { field } of parts) {
    const { previousSibling: before, nextSibling: after } = field
    const start = before?.nodeType === 3 ? /\S*$/.exec(before.textContent!)![0] : '', end = after?.nodeType === 3 ? /^\S*/.exec(after.textContent!)![0] : ''
    // A person can type here before the script comes. A field that moves in the page loses the place in its words.
    if ((!start && !end) || field.matches(':focus')) continue
    const whole = own(make('span', ''))
    if (start) before!.textContent = before!.textContent!.slice(0, -start.length)
    if (end) after!.textContent = after!.textContent!.slice(end.length)
    field.replaceWith(whole)
    whole.append(start, field, end)
  }
}

/** Puts the words around a field in a part, so they can be a box beside it. That part stays in the page: it holds only words of the page. */
function boxUnits({ parts, source }: Question): void {
  let unit: HTMLElement | undefined
  for (const node of [...source.childNodes] as HTMLElement[]) {
    if (parts.some(({ field }) => node.contains(field))) unit = undefined
    else if (node.className === 'ubc-unit') unit = node
    else if (unit) unit.append(node)
    else if (node.nodeType !== 8 && node.textContent!.trim()) {
      node.before(unit = make('span', 'ubc-unit'))
      unit.append(node)
    }
  }
  const words = [...source.querySelectorAll('.ubc-unit')].map((each) => each.textContent!.trim()).join(' '), { field, name } = parts[0]!
  if (words && !name.includes(words)) field.setAttribute('aria-description', words)
}

/** The closed view that all looks share. In a sentence, this look puts each mark at its blank. */
function drawResult(question: Question, face: HTMLElement): void {
  drawClosed(question, face)
  const { kind, parts } = question
  // In a formula with small blanks, the words of the marks would push its parts away from each other. So they stay below it.
  if (kind !== 'blank' || parts.some(({ field }) => field.matches('[size="1"], [size="2"], [size="3"]'))) return
  face.querySelectorAll('.ubc-given, .ubc-none').forEach((given, i) => {
    const { mark, answer } = parts[i]!
    if (!mark && !answer) return
    const box = make('span', 'ubc-result')
    given.removeAttribute('data-mark') // the mark itself stands below it
    given.replaceWith(box)
    box.append(given, ...mark ? [' ', copyOf(mark)] : [])
    if (answer) box.after(' ', make('span', 'ubc-result', copyOf(answer)))
  })
  face.querySelector('.ubc-rows')?.remove()
}

export const look: Look = (question, face) => {
  const { kind, parts, isClosed } = question
  face.classList.toggle('ubc-long', parts.some(({ name }) => name.length > 48))
  if (isClosed) return { draw() { drawResult(question, face) }, focus() {} }
  if (kind === 'order') return order(question, face)
  if (kind === 'match') return match(question, face)
  const reads = make('p', 'ubc-note')
  if (kind === 'blank') keepTogether(question)
  else {
    boxUnits(question)
    reads.lang = 'en'
    face.append(reads)
  }
  return {
    draw() {
      const written = kind === 'number' && writeNumber(parts[0]!.field.value)
      reads.hidden = !written
      reads.textContent = written ? `We read this as ${written}.` : ''
    },
    focus(part) { part.field.focus() },
  }
}
