// The layout `takes`: several recordings in a list. The student chooses the one that the form posts.
import type { Recording } from '../microphone.ts'
import { make } from './file.ts'
import type { Look } from './look.ts'

export const takesStyles = `
  .takes { padding-block-end: 1rem }
  .takes .face { max-inline-size: 42rem; margin-block-start: 0.5rem }
  fieldset { min-inline-size: 0; margin: 0; padding: 0; border: 0 }
  legend { margin-block-end: 0.5rem; padding: 0; font-weight: 700 }
  .take { display: flex; flex-wrap: wrap; align-items: center; gap: 0.25rem 1rem; margin-block-end: 0.5rem; padding: 0.625rem 0.875rem; border: 2px solid var(--ubc-color-line); border-radius: var(--ubc-radius) }
  .take:has(:checked) { border-color: var(--ubc-color-action) }
  .take label { display: flex; align-items: center; gap: 0.625rem; min-block-size: 2.75rem; font-weight: 700; cursor: pointer }
  .take input { flex: none; appearance: none; inline-size: 1.5rem; block-size: 1.5rem; margin: 0; border: 2px solid var(--ubc-control-edge, var(--ubc-color-control)); border-radius: 50%; background: var(--ubc-control-background, var(--ubc-color-page)) }
  .take :checked { border: 0.4375rem solid var(--ubc-color-action) }
  .take button { position: relative }
  .take .player { flex-basis: 12rem }
  .remove { margin-inline-start: auto; padding-inline: 0.5rem; border-color: transparent; text-decoration: underline; text-underline-offset: 0.2em }
  .foot { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.875rem; margin-block-start: 0.75rem }
  [aria-disabled] { opacity: 0.55; cursor: not-allowed }
  @media (forced-colors: active) {
    .take:has(:checked) { border-color: Highlight }
    .take input { appearance: auto }
  }
`

type Take = { number: number; recording: Recording; row: HTMLElement; radio: HTMLInputElement; draw(): void }

export const takes: Look = (given, face) => {
  const { main, meter } = given
  const legend = make('legend')
  const list = make('div')
  const group = make('fieldset', '', legend, list)
  const undo = make('button')
  const most = make('span', 'muted')
  const foot = make('div', 'foot', main, undo, most)
  const before = given.kept
  const all: Take[] = []
  given.kept = all
  let part = given.hint
  let count = 0
  /** The last take that a person removed, until the next recording. */
  let gone: { take: Take; at: number; wasChosen: boolean } | undefined
  let wasOn = false
  /** A person chose it during this recording, so the new one does not take its place. */
  let picked: Take | undefined
  /** It gets the focus when it is in the page. */
  let next: HTMLElement | undefined

  const add = (recording: Recording, number = count + 1): void => {
    count = number
    const [radio, name, remove, seen, voice] = [
      make('input'),
      make('span'),
      make('button', 'remove'),
      make('span'),
      make('span', 'voice'),
    ]
    radio.type = 'radio'
    radio.name = 'take'
    // A click comes from the keyboard too, and also on the one that is chosen already.
    radio.onclick = () => {
      if (given.isOn) picked = take
      if (gone) gone.wasChosen = false // this choice is newer than the one that can come back
      given.use(recording)
    }
    remove.type = 'button'
    remove.append(seen, voice)
    seen.ariaHidden = 'true'
    const player = given.player(recording, number)
    const row = make('div', 'take', make('label', '', radio, name), player, remove)
    const take: Take = {
      number,
      recording,
      row,
      radio,
      draw() {
        radio.checked = given.take === recording
        given.player(recording, number)
        given.write(name, 'take', number)
        given.write(seen, 'remove')
        given.write(voice, 'removeTake', number)
      },
    }
    remove.onclick = ({ detail }) => {
      const at = all.indexOf(take)
      if (detail > 1 || at < 0) return // a second press by accident is on the take that came in its place
      gone = { take, at, wasChosen: radio.checked }
      all.splice(at, 1)
      undo.hidden = false
      undo.focus()
      row.remove()
      const newest = gone.wasChosen ? all.at(-1) : undefined
      if (gone.wasChosen) given.use(newest?.recording)
      given.say('removed', number, newest?.number)
    }
    all.push(take)
    list.append(row)
    // A second press by accident on Stop must not record again.
    if (main.matches(':focus')) next = row.querySelector('button')!
  }
  for (const { recording, number } of before) add(recording, number)
  if (given.take && !all.some(({ recording }) => recording === given.take)) add(given.take) // from another layout
  given.add = (recording) => {
    add(recording)
    return picked && all.includes(picked) ? picked.recording : recording
  }

  undo.type = 'button'
  undo.onclick = () => {
    if (!gone) return
    const { take, at, wasChosen } = gone
    list.insertBefore(take.row, list.children[at] ?? null)
    all.splice(at, 0, take)
    gone = undefined
    next = take.radio
    if (wasChosen) given.use(take.recording)
    given.say('isBack', take.number)
  }
  // At the most takes, a keyboard still finds the button and hears why. Its press does not reach the element.
  foot.addEventListener(
    'click',
    (event) => {
      if (main.ariaDisabled && event.target !== undo) event.stopPropagation()
    },
    true,
  )
  face.append(part, foot)

  return () => {
    const { isOn } = given
    if (isOn && !wasOn) gone = picked = undefined
    wasOn = isOn
    const now = all.length ? group : given.hint
    if (now !== part) part.replaceWith((part = now))
    if (!isOn) meter.remove()
    else if (!meter.isConnected) main.after(meter)
    for (const each of all) each.draw()

    const isFull = !isOn && all.length >= given.most
    main.ariaDisabled = isFull ? 'true' : null
    main.classList.toggle('on', isOn || !all.length)
    given.write(main, isOn ? 'stop' : all.length ? 'another' : 'record')
    given.write(legend, 'takes')
    given.write(undo, 'putBack')
    if (isFull) {
      given.write(most, 'most', given.most)
      // The element writes the error of the form first. This can come twice after one drawing.
      queueMicrotask(() => {
        main.ariaDescribedByElements = [...new Set([...(main.ariaDescribedByElements ?? []), most])]
      })
    } else most.textContent = ''
    next?.focus()
    next = undefined
    undo.hidden = !gone
  }
}
