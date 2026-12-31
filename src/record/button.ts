// The layout `button`: one large button in the middle, for a page with one task.
import type { Look } from './look.ts'
import { clock } from './words.ts'

export const buttonStyles = `
  .button { padding-block-end: 1rem; text-align: center; text-wrap: balance }
  .button .note { max-inline-size: 36rem; margin-inline: auto }
  .off.button .note { text-align: start }
  .button .file { max-inline-size: 36rem; margin-inline: auto }
  .button :is(.fit, .row:not(.has)) { text-align: center }
  /* Only a screen reader finds these: "of 1:00" and the shape say them to the eye. */
  .button .limit, .round span { position: absolute; clip-path: inset(50%) }
  .button .face { display: flex; flex-direction: column; align-items: center; gap: 1rem; margin-block-start: 1rem }
  .clock, .help { margin: 0 }
  .clock .time { font-size: 3rem; font-weight: 800; line-height: 1 }
  .button :is(.meter, .player) { flex: none; inline-size: 100%; justify-content: center; align-content: center }
  /* The bars and the button need as much room as the button alone, and as the player. So nothing below moves,
     and Record again is below the place of Stop. With large text it can be there: the element waits after each recording. */
  .button .meter { min-block-size: 2.75rem } /* also when less motion hides the bars */
  .button .player { min-block-size: 10.75rem }
  .button .round { position: relative; display: grid; place-items: center; inline-size: 7rem; block-size: 7rem; margin-block: 1.875rem; padding: 0; border-radius: 50% }
  .button .meter + .round { margin-block: 0 }
  /* Edges, and not backgrounds: forced colours keep an edge. */
  .round::before { content: ""; border: 1.25rem solid; border-radius: 50% }
  .meter + .round::before { border-width: 1.125rem; border-radius: 0.25rem }
  .button .help { min-block-size: 3em }
  .button slot[name] > span { display: none } /* the words above say more than "Nothing recorded yet" */
`

export const button: Look = (given, face) => {
  const { main, meter, hint } = given
  const make = (tag: string, className = '') => Object.assign(document.createElement(tag), { className })
  const [top, of, name, help] = [make('p', 'clock'), make('span', 'muted'), make('span'), make('p', 'help')]
  const time = meter.querySelector<HTMLElement>('.time')!
  let part: HTMLElement | undefined
  let last = given.take
  of.ariaHidden = 'true' // the limit says it in words
  top.append(time, ' ', of)
  main.replaceChildren(name)
  face.append(top, main, help, hint)
  return () => {
    const { isOn, take } = given
    const isRound = isOn || !take
    const now = isOn ? meter : take && given.player(take)
    if (now !== part) {
      part?.remove()
      if (now) main.before(now)
      part = now
    }
    if (!isOn) time.textContent = clock(take?.seconds ?? 0)
    of.hidden = help.hidden = !isRound
    main.classList.toggle('round', isRound)
    main.classList.toggle('on', isRound)
    given.write(of, 'of', given.max)
    given.write(name, isOn ? 'stop' : take ? 'again' : 'record')
    given.write(help, isOn ? 'stopHelp' : 'recordHelp')
    // A second press by accident on Stop must not record again.
    if (take && take !== last && main.matches(':focus')) now!.querySelector('button')!.focus()
    last = take
  }
}
