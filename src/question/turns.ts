// The look "turns": one small question after another. The answer grows above it, and a press on a part of the answer opens that part again.
// `turns-go.ts` holds the state of one question, and each kind has a file that draws it. This file listens to the person and to the form.
import { show } from './draw.ts'
import { isLocked, type Kind, type Look } from './model.ts'
import { drawBlank } from './turns-blank.ts'
import { reveal, Turns, type Drawing } from './turns-go.ts'
import { drawMatch } from './turns-match.ts'
import { drawNumber } from './turns-number.ts'
import { drawOrder } from './turns-order.ts'
import { forgetPlace, takePlace, type Place } from './turns-place.ts'

const drawings: Record<Kind, Drawing> = { order: drawOrder, match: drawMatch, blank: drawBlank, number: drawNumber }

/** Keeps in mind whether the person is in this question, and at which control. */
function followFocus(turns: Turns, here: Place): void {
  const { face, question } = turns,
    { source } = question,
    { signal } = here.end
  for (const each of [face, source]) {
    each.addEventListener(
      'focusin',
      (event) => {
        const target = event.target as HTMLElement
        Object.assign(here, { isIn: true, control: target.dataset.key })
        // Safari and Firefox can leave a part of it below the window, also after Tab. A press on a button never moves the page.
        if (!turns.isMoving && target.matches(':focus-visible')) show(target)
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
}

/** The keys of a turn: Enter in its field, Escape, and the arrows between the choices. */
function onKey(turns: Turns, event: KeyboardEvent): void {
  const { key, target } = event,
    part = target as HTMLElement
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
  if (key === 'Enter' && (event.repeat || part.localName === 'input')) {
    // a key that is held answers one turn
    event.preventDefault()
    if (!event.repeat) turns.finish(turns.writing!.i)
  }
  if (key === 'Escape' && turns.canGoBack) {
    event.preventDefault()
    turns.goBack()
  }
  const all = [...(part.closest('.ubc-picks')?.querySelectorAll<HTMLElement>(':scope > :enabled') ?? [])],
    i = all.indexOf(part)
  const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: -1 }[key]
  if (to === undefined || i < 0) return
  event.preventDefault()
  reveal(all.at(to % all.length))
}

/** Enter in the number goes to its unit first. An error would say the same. */
function onKeyInNumber(turns: Turns, event: KeyboardEvent): void {
  const unit = turns.question.parts.find((part) => part.choices.length && !part.field.value && !isLocked(part))
  if (event.key !== 'Enter' || event.isComposing || !unit || !turns.face.isConnected) return
  event.preventDefault()
  reveal(turns.control())
}

/** Hides what the look shows in another way: the source, or only the list of a unit. */
function hideFields({ question }: Turns): void {
  const { kind, parts, source } = question
  if (kind !== 'number') question.hide(source)
  else for (const { field, choices } of parts) if (choices.length) question.hide(field)
}

export const look: Look = (question, face) => {
  const { kind, parts, source, host, isClosed } = question
  const here = takePlace(question),
    turns = new Turns(question, face, here, drawings[kind])
  if (!isClosed) {
    const { signal } = here.end
    followFocus(turns, here)
    // The form hears this before the element makes the look again.
    parts[0]!.field.form?.addEventListener(
      'reset',
      (event) =>
        setTimeout(() => {
          if (!event.defaultPrevented) forgetPlace(host)
        }),
      { signal },
    )
    hideFields(turns)
    for (const name of ['lang', 'dir'] as const) if (source[name]) face[name] = source[name]
    face.onkeydown = (event) => onKey(turns, event)
    if (kind === 'number') source.addEventListener('keydown', (event) => onKeyInNumber(turns, event), { signal })
  }
  return {
    draw: () => turns.draw(),
    focus: (part) => turns.focus(part),
  }
}
