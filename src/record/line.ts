// The layout `line`: one line of a form. The parts are beside each other, and go below each other on a phone.
import type { Look } from './look.ts'

export const lineStyles = `
  .line { max-inline-size: 42rem; padding-block: 1rem; border-block-start: 1px solid var(--ubc-color-line) }
  .line .face { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.875rem }
  /* It is last in the page, after the player. Alone or beside the bars, it is first. */
  .line .first { order: -1 }
`

export const line: Look = (given, face) => {
  let part = given.hint
  let last = given.take
  face.append(part, given.main)
  return () => {
    const { isOn, take, main } = given
    const now = isOn ? given.meter : take ? given.player(take) : given.hint
    if (now !== part) part.replaceWith((part = now))
    main.classList.toggle('first', isOn || !take)
    given.write(main, isOn ? 'stop' : take ? 'again' : 'record')
    // A second press by accident on Stop must not record again.
    if (take && take !== last && main.matches(':focus')) now.querySelector('button')!.focus()
    last = take
  }
}
