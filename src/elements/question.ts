import { makeVoice } from '../announce.ts'
import { UbcAnswer, setProblem } from '../answer.ts'
import type { Setting } from '../base.ts'
import { languageOf } from '../language.ts'
import { readNumber } from '../number.ts'
import { closedStyles } from '../question/closed.ts'
import { show } from '../question/draw.ts'
import { look as lines } from '../question/lines.ts'
import { styles as linesStyles } from '../question/lines-looks.ts'
import {
  askAgain,
  fieldsIn,
  readQuestion,
  restore,
  setStyles,
  type Field,
  type Kind,
  type Look,
  type Part,
  type Question,
} from '../question/model.ts'
import { look as pieces, styles as piecesStyles } from '../question/pieces.ts'
import { look as turns } from '../question/turns.ts'
import { styles as turnsStyles } from '../question/turns-looks.ts'
import { addSheet } from '../sheet.ts'

const kinds = ['order', 'match', 'blank', 'number']
const looks = { turns: [turns, turnsStyles], lines: [lines, linesStyles], pieces: [pieces, piecesStyles] } as const
type Layout = keyof typeof looks

/** Some pairs of a kind and a layout look the same, and we build those once. */
const lookOf = (layout: Layout, { kind, parts }: Question): Layout =>
  layout !== 'pieces'
    ? layout
    : kind === 'number'
      ? 'turns'
      : kind === 'blank' && parts.some(({ choices }) => !choices.length)
        ? 'lines'
        : layout

/** The first part that stops the form, and what to do, in words. */
function problemOf(question: Question, isRequired: boolean): [Part, string] | undefined {
  const { kind, shared } = question,
    empty = question.left(),
    parts = question.parts.filter(({ field }) => !field.matches(':disabled'))
  // Half an order says nothing, so it stops the form always. Half of another answer can go when nothing is required.
  const need =
    isRequired || (kind === 'order' && empty.length < parts.length)
      ? empty
      : empty.filter(({ field }) => field.required)
  const more = need.length === 1 ? '1 is left.' : `${need.length} are left.`
  if (kind === 'number') {
    // The first field of the page that needs something, as for the browser. The unit can stand before the number.
    for (const field of fieldsIn(question.source)) {
      const part = parts.find((each) => each.field === field),
        isUnit = part !== question.parts[0]
      if (!part) continue
      const value = field.value.trim()
      if (need.includes(part))
        return [part, !isUnit ? 'Write a number.' : part.choices.length ? 'Choose a unit.' : 'Write the unit.']
      const problem = value && !isUnit && readNumber(value).problem
      if (problem) return [part, problem === 'unclear' ? askAgain(value) : 'Write only the number.']
    }
    return
  }
  if (need[0])
    return [
      need[0],
      kind === 'order'
        ? `Put all ${parts.length} lines in order. ${more}`
        : kind === 'match'
          ? `Choose an answer for each line. ${more}`
          : parts.length > 1
            ? `Fill each blank. ${more}`
            : 'Fill the blank.',
    ]
  if (kind === 'blank' || (kind === 'match' && shared)) return
  const same = (part: Part) => parts.filter(({ field }) => field.value && field.value === part.field.value)
  const second = parts.find((part) => same(part).indexOf(part) > 0)
  if (!second) return
  const { value } = second.field,
    { length } = same(second)
  if (kind === 'order') return [second, `${length === 2 ? 'Two' : length} lines have place ${value}.`]
  const letters = [...(second.choices.find((choice) => choice.value === value)?.name ?? value)]
  return [
    second,
    `You chose “${letters.length > 60 ? `${letters.slice(0, 57).join('')}…` : letters.join('')}” for ${length === 2 ? 'two' : length} lines. Choose another for ${length === 2 ? 'one' : length - 1} of them.`,
  ]
}

/** A person sends a form now, so the focus may move. `invalid` also comes when a script only checks the form, and then the person must stay. */
let isSending = false
const onAct = (event: Event) => {
  const { type, key, altKey, ctrlKey, metaKey } = event as KeyboardEvent
  const isInput = type === 'input',
    [part] = event.composedPath() as [Element]
  if (!event.isTrusted && !isInput) return
  // Words that change are an answer, and so is a press in a look. Any other button can send the form with a script. A key on a button makes a click too.
  // Enter sends from an <input> alone: in a textarea, the browser does not say if the app sends the form or only checks it.
  isSending =
    !isInput &&
    (type === 'click'
      ? !!part.closest('button, a, [role="button"], [type="submit"], [type="image"], [type="button"]') &&
        !part.closest('.ubc-face, .ubc-own')
      : key === 'Enter' && !altKey && !ctrlKey && !metaKey && part.matches('input:not([form=""])'))
  if (isSending)
    setTimeout(() => {
      isSending = false
    }) // the browser sends the form before this
}
for (const type of ['keydown', 'keypress', 'click', 'input']) addEventListener(type, onAct, true)

/**
 * **The right answer must never be in a page that is still asking.** A student can read the source of a page. So shuffle
 * the lines and the partners, and never put the right order in an `id` or a `value`. This element cannot mark an answer.
 *
 * A question that a person answers with more than a choice. They put lines in order, match them, fill the blanks, or
 * write a number with its unit. To choose from answers that you wrote, use `ubc-choice`. The fields inside stay ordinary fields.
 * The form posts them, with the script and without it. So two lines can have one place there, and the server checks.
 *
 * Put a fieldset inside, with the question in its legend. After the legend:
 * - `order`: an `<ol>`. Each line has a label and a `<select>` with the places 1, 2 and so on.
 * - `match`: a `<ul>`. Each line has a label and a `<select>` with the partners.
 * - `blank`: a `<p>`. Each blank is an `<input>`, or a `<select>` to choose.
 * - `number`: a `<p>` with an `<input>`. Its unit is words, a `<select>` or a second `<input>`.
 *
 * Each `<select>` begins with `<option value="">Choose</option>`. A field with no label needs an `aria-label`.
 *
 * **A formula or a picture.** On a line, write its name for buttons and errors: `<li data-name="Graph A">`. For partners,
 * give each option its name in words, and add a list with the drawings: `<ul data-partners><li data-value="2">…</li></ul>`.
 * `data-value` is the `value` of the option.
 *
 * **After the answer**, the server sends the question again with `<fieldset disabled>`. With no marks, it shows only
 * what the person sent. The marks are those of `ubc-choice`: `<p data-mark="partly">` after the legend, for the whole
 * question, and `<small data-mark="wrong">` after a field. The right answer is `<small data-answer="4">The answer is
 * Builds proteins.</small>`, after the mark. Its value is the right `value`. A script that does this in the open page first
 * disables the fieldset, and then writes the marks. The other way round, the marks are made empty.
 * @element ubc-question
 * @attr {"order" | "match" | "blank" | "number"} kind - What a person does. It has no default.
 * @attr {"turns" | "lines" | "pieces"} layout - `turns` asks one small question after another, `lines` is a form with everything in sight, and `pieces` has pieces to press. The default is `turns`.
 * @attr {boolean} required - The form needs a whole answer. Without it, only half an order stops the form.
 * @attr {boolean} shared - In a match, two lines can have the same partner.
 * @fires {CustomEvent<null>} ubc-refit - The question needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - A fieldset with a legend, and the fields.
 */
export class UbcQuestion extends UbcAnswer {
  static tag = 'ubc-question'
  static observedAttributes = ['kind', 'layout', 'required', 'shared']
  static switches = ['required', 'shared']
  // The settings, as properties. `define` makes them from the attributes.
  declare kind: Kind | null | undefined
  declare layout: Setting<Layout>
  declare required: boolean | null | undefined
  declare shared: boolean | null | undefined
  static styles = ':host { display: block; position: relative }'

  #voice = makeVoice('status')
  #question: Question | undefined
  #look: ReturnType<Look> | undefined
  #face: HTMLElement | undefined
  /** What the HTML of the page was after the last drawing. When it is another one, the look is made again. */
  #seen: unknown[] | undefined
  /** The answer that the look shows. */
  #drawn = ''
  #error: HTMLElement | undefined
  /** The result that the page shows now. */
  #result = ''
  /** The page is open, so a new result is news. */
  #isOpen = false
  #hasFocus = false
  /** What had the focus last in this question. It knows its field and the place of its cursor, also when it is not in the page any more. */
  #control: Element | null = null
  /** The key of its part. It is read before the old parts go. */
  #key: string | undefined
  /** The parts of a look go now. A browser can send `change` for a field that goes, and that must not start a second reading in the first. */
  #isRestoring = false
  /** The styles of the look. */
  #styles = ''
  /**
   * Hears what UbcAnswer does not: words that a script changes in place, these attributes, and a fieldset around the question that closes.
   * It hears new HTML too. When that took the focus from a person, the next frame is too late: each letter until then is lost.
   */
  #watcher = new MutationObserver(() => {
    if (this.#lostFocus()) this.render()
    else this.changed()
  })

  /** A page can write a new list of sheets, and nobody hears it. But without its styles, the face has another size. */
  #sizes = new ResizeObserver(() => requestAnimationFrame(() => this.#dress()))
  /** The fieldset that this element closed, because the page showed an answer in it. */
  #shut: HTMLElement | undefined
  /** The marks and answers that were in the page while the question was closed. When the app opens it again, these are old, and no mistake. */
  #old = new WeakSet<Element>()

  constructor() {
    super()
    this.shadowRoot.append(document.createElement('slot'), this.#voice.region)
    this.addEventListener('focusin', ({ target }) => this.#note(target as Element))
    // A field that is disabled or removed loses the focus too, but the person did not leave. A look can move the focus to another control. Look when that is done.
    this.addEventListener('focusout', ({ target }) =>
      queueMicrotask(() => {
        if (
          !this.contains(this.focused) &&
          (target as Element).isConnected &&
          (target as Element).checkVisibility() &&
          !(target as Element).matches(':disabled')
        )
          this.#hasFocus = false
      }),
    )
    // The app hears only the fields of the page. A field of a look writes to one of those.
    for (const name of ['input', 'change'])
      this.addEventListener(name, (event) => {
        if ((event.target as Element).matches('[form=""]')) event.stopPropagation()
      })
    // The browser cannot show its message on a hidden field, and it cannot move the focus there. So the look does it.
    this.addEventListener(
      'invalid',
      (event) => {
        const field = event.target as Field
        if (!this.controls().includes(field) || field.checkVisibility() || !this.checkVisibility()) return
        event.preventDefault()
        if (!isSending) return
        requestAnimationFrame(() => {
          const part = this.#question?.parts.find((each) => each.field === field)
          const all = [...(field.form?.elements ?? [field])] as Field[]
          if (
            !part ||
            field !==
              all.find(
                (each) =>
                  each.willValidate &&
                  !each.validity.valid &&
                  (each.checkVisibility() || each.closest(this.localName)?.checkVisibility()),
              )
          )
            return
          this.#look?.focus(part)
          const now = this.focused
          if (now && this.contains(now)) this.bringIntoView(now as HTMLElement)
        })
      },
      true,
    )
  }

  connectedCallback(): void {
    super.connectedCallback()
    this.#isOpen = document.readyState === 'complete'
    this.#watcher.observe(this, {
      subtree: true,
      childList: true,
      characterData: true,
      attributeFilter: ['data-answer', 'data-name', 'data-value', 'title', 'aria-label'],
    })
    for (let part = this.parentElement?.closest('fieldset'); part; part = part.parentElement?.closest('fieldset'))
      this.#watcher.observe(part, { attributeFilter: ['disabled'] })
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#watcher.disconnect()
  }

  protected controls(): Field[] {
    return this.#question ? fieldsIn(this) : []
  }

  protected check(): void {
    const [part, words = ''] =
      (this.#question && !this.#question.isClosed && problemOf(this.#question, this.isOn('required'))) || []
    for (const field of this.controls()) setProblem(field, field === part?.field ? words : '')
  }

  protected place(error: HTMLElement): void {
    this.#error = error
    const { fieldset } = this.#question!,
      legend = fieldset.querySelector(':scope > legend')
    if (legend) legend.after(error)
    else fieldset.prepend(error)
  }

  /** The words of the error are at the top of the question, and the part can be far below them. */
  protected override bringIntoView(control: HTMLElement): void {
    super.bringIntoView(control)
    if (this.focused === control) show(control)
  }

  protected override wasReset(): void {
    this.#seen = undefined // a look can be in the middle of an answer, so it starts again
    this.refresh()
  }

  protected render(): void {
    this.refresh()
    this.#tell()
  }

  protected override refresh(): void {
    if (this.#isRestoring) return // the reading that goes on ends with a drawing
    this.#read()
    super.refresh()
    this.#draw()
  }

  #open(): Field[] {
    return fieldsIn(this).filter((field) => !field.matches(':disabled'))
  }

  /** Parts that the page wrote and that a person can see. The face of a closed question has copies of them. */
  #ofPage(selector: string): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(selector)].filter(
      (each) => !each.matches('[hidden]:not(.ubc-hid), .ubc-face *'),
    )
  }

  /** What the page says. A look can add its own parts, so this is asked for again after each drawing. */
  #signature(): unknown[] {
    return [
      ...UbcQuestion.observedAttributes.map((name) => this.getAttribute(name)),
      this.#question?.source.textContent,
      ...fieldsIn(this).flatMap((field) => [
        field,
        field.matches(':disabled'),
        field.closest('li')?.dataset.name,
        ...('options' in field ? [...field.options].flatMap((option) => [option, option.text]) : []),
      ]),
      ...this.#ofPage('label, [data-partners], [data-mark], [data-answer]').flatMap((each) => [
        each.innerHTML,
        ...Object.values(each.dataset),
      ]),
    ]
  }

  /** Reads the HTML again when it changed. */
  #read(): void {
    this.#keepClosed()
    const now = this.#signature(),
      faces = this.querySelectorAll('.ubc-face')
    // A copy of an element has a face that this element did not make. A morph of the page takes our face away.
    if (
      faces.length === (this.#face ? 1 : 0) &&
      faces[0] === this.#face &&
      this.#seen?.length === now.length &&
      now.every((each, i) => each === this.#seen![i])
    )
      return
    const { focused } = this
    if (this.contains(focused)) this.#note(focused!)
    this.#key ??=
      this.#question?.parts.find(({ field }) => field === this.#control)?.key ??
      this.#control?.closest<HTMLElement>('[data-field]')?.dataset.field
    for (const field of this.controls()) setProblem(field, '')
    this.#isRestoring = true
    try {
      restore(this)
    } finally {
      this.#isRestoring = false
    }
    this.#look = this.#face = this.#question = undefined

    const kind = this.getAttribute('kind') as Kind
    if (kinds.includes(kind))
      this.#question = readQuestion(this, kind, this.isOn('shared'), {
        warn: (message) => this.warn(message),
        say: (words) => this.#voice.say(words),
        refit: () => {
          this.send('ubc-refit', null)
        },
        error: () => (this.asked ? this.#error : undefined),
      })
    else this.warn(`has kind="${kind ?? ''}". Write order, match, blank or number.`)
    this.#seen = this.#signature()
  }

  /**
   * A mark, an answer or an explanation in a question that is still open closes it. Each one is made empty, because hidden
   * words can still be read by a screen reader, or show without our styles. More can come later in the same fieldset, as in
   * a page that streams. So this goes on until the page sends another fieldset, or opens this one.
   *
   * Each write here is only for what is not so yet. The same value again is news for the observers, and then this never ends.
   */
  #keepClosed(): void {
    const fieldset = this.querySelector('fieldset') ?? this
    const secrets = [...this.querySelectorAll('[data-mark], [data-answer], [data-explains]')].filter(
      (each) => !each.closest('.ubc-face'),
    )
    const isAsking = this.#open().length > 0
    if (isAsking) this.#shut = secrets.every((each) => this.#old.has(each)) ? undefined : fieldset
    for (const each of secrets) this.#old.add(each)
    if (this.#shut === fieldset) {
      this.warn(
        'has a mark, an answer or an explanation in a question that is still open, so a student can read it. Send it later, with <fieldset disabled>.',
      )
      if ('disabled' in fieldset && !fieldset.disabled) fieldset.disabled = true
      // Those with no fieldset around them. The others open again with their fieldset.
      for (const field of this.#open()) field.disabled = true
    } else if (!isAsking) return
    for (const each of secrets) {
      // These are the question itself, so only the mark goes: a field, its label, a choice, a drawing, and a line with its field.
      const isPart =
        each.matches('input, select, option, label, legend, [data-partners] > *') || fieldsIn(each).length > 0
      for (const name of each.getAttributeNames())
        if (
          isPart
            ? /^data-(mark|answer|explains)$/.test(name)
            : !/^(id|class|hidden|data-(mark|answer|explains))$/.test(name)
        )
          each.removeAttribute(name)
      if (isPart) continue
      if (each.getAttribute('data-answer')) each.setAttribute('data-answer', '')
      if (each.hasChildNodes()) each.replaceChildren()
      if (!each.hasAttribute('hidden')) each.setAttribute('hidden', '') // SVG and MathML have no property for it
    }
  }

  /** Gives the root its styles, when it has them not. The element can be in another root, and an app can write a new list of sheets. */
  #dress(): void {
    addSheet(this, closedStyles)
    addSheet(this, this.#styles)
    setStyles(this, true) // a part that moves gets new sheets
  }

  /** Makes the look when there is none, and draws it when the answer or the error is new. */
  #draw(): void {
    const question = this.#question
    if (!question) return
    const isNew = !this.#look
    let make: Look | undefined
    if (isNew) {
      let layout = (this.getAttribute('layout') ?? 'turns') as Layout
      if (!Object.hasOwn(looks, layout)) {
        this.warn(`has layout="${layout}". Write turns, lines or pieces.`)
        layout = 'turns'
      }
      const name = lookOf(layout, question)
      ;[make, this.#styles] = looks[name]
      if (this.dataset.look !== name) this.dataset.look = name
      for (const list of this.querySelectorAll<HTMLElement>('[data-partners]')) question.hide(list)
      this.#face = document.createElement('div')
      this.#face.className = 'ubc-face'
      question.source.after(this.#face)
      this.#sizes.disconnect()
      this.#sizes.observe(this.#face)
    }
    this.#dress()
    if (make) this.#look = make(question, this.#face!) // after its styles, so it can measure
    const answer = JSON.stringify([question.isAsked, ...question.parts.map(({ field }) => field.value)])
    if (!isNew && answer === this.#drawn) return
    this.#drawn = answer
    this.#look!.draw()
    this.#seen = this.#signature()
    question.refit()
    if (isNew && !question.isClosed && this.#lostFocus()) this.#focusAgain(question)
  }

  /** The person is in this question, at this control. */
  #note(control: Element): void {
    this.#hasFocus = true
    if (control === this.#control) return
    this.#control = control
    this.#key = undefined
  }

  /** The focus goes to the same field as before, also when it has an answer, and the cursor to its place. Without that field, to the first that needs an answer. */
  #focusAgain({ parts, left }: Question): void {
    const before = this.#control as HTMLInputElement
    const { selectionStart, selectionEnd } = before
    const same = parts.find(({ field, key }) => field === before || key === this.#key)
    this.#look!.focus(same ?? left()[0] ?? parts[0]!)
    const now = this.focused as HTMLInputElement | null
    // Only a field with words has a place in them. For others it is null, or not there.
    if (same && selectionStart != null && now?.selectionStart != null)
      now.setSelectionRange(selectionStart, selectionEnd)
  }

  /** The person was in this question, and what had the focus is gone. */
  #lostFocus(): boolean {
    const { focused } = this
    return (
      this.#hasFocus &&
      (!focused ||
        focused === document.body ||
        (this.contains(focused) && (!focused.checkVisibility() || focused.matches(':disabled'))))
    )
  }

  /** Tells a person about a result that arrives in an open page. The focus does it, or an announcement, but not both. */
  #tell(): void {
    const isClosed = this.#question?.isClosed
    const whole = isClosed
      ? this.#ofPage('[data-mark]').find((each) => !this.#question!.source.contains(each))
      : undefined
    const result = whole?.textContent!.trim() ?? ''
    if (!result && this.#result) this.#voice.stop()
    const isNews = this.#isOpen && result !== '' && result !== this.#result
    this.#result = result
    this.#isOpen = true
    if (isClosed && this.#lostFocus()) {
      const part = whole ?? this.#face!
      part.tabIndex = -1
      part.focus()
    } else if (isNews) this.#voice.say(() => [{ theirs: result, lang: languageOf(whole!) }])
  }
}
