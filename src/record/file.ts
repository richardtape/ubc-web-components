// The file that a person chooses, for when the microphone cannot be used. It looks as ubc-upload does.
import { playerOf } from './player.ts'
import type { WordName } from './words.ts'

export const fileStyles = `
  .file { max-inline-size: 42rem; margin-block-start: 1rem; text-align: start }
  /* Only the button is in it. Chrome 159 crashes when the error of the page comes into a slot in a container. */
  .fit { container-type: inline-size }
  .status { flex: 1 1 14rem; min-inline-size: 0; overflow-wrap: anywhere }
  .status bdi { display: block; font-weight: 650 }
  .row { display: flex; flex-wrap: wrap; align-items: center; column-gap: 1rem; margin-block-start: 0.75rem }
  .has { margin-block-start: 1rem; padding-block: 0.625rem; border-block: 1px solid var(--ubc-color-line) }
  .acts { margin-inline-start: -0.5rem }
  /* Only the button of the player: the length is not known before a press. */
  .acts .player { display: contents }
  .acts .player > :not(button) { display: none }
  .acts button { min-inline-size: 0; min-block-size: 2.75rem; padding: 0.25rem 0.5rem; border: 0; color: var(--ubc-color-action); font-weight: 650; text-decoration: underline; text-underline-offset: 0.2em }
  @container (width < 30em) { .choose { inline-size: 100% } }
`

export const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  ...parts: (Node | string)[]
): HTMLElementTagNameMap[K] => {
  const part = Object.assign(document.createElement(tag), { className })
  part.append(...parts)
  return part
}

/** A key that is held down would press again, also the next button when the focus moves on. */
export const pressOnce = (event: KeyboardEvent): void => {
  if (event.repeat && /^(Enter| )$/.test(event.key)) event.preventDefault()
}

/** The input of the page stays the truth, and this only shows it. `claim` stops all other sound, as in `playerOf`. */
export function filePart(write: (part: HTMLElement, name: WordName | '') => void, claim: (stop: () => void) => void) {
  const [choose, remove, none, name, state] = [
    make('button', 'choose'),
    make('button'),
    make('div', 'muted'),
    make('bdi'),
    make('span'),
  ]
  // The error of the form takes the place of "No file chosen yet."
  const status = make('div', 'status', Object.assign(make('slot', '', none), { name: 'file' }), name, ' ', state)
  const acts = make('div', 'acts', remove)
  const row = make('div', 'row', status, acts)
  let input: HTMLInputElement
  let file: File | undefined
  let player: ReturnType<typeof playerOf> | undefined
  let stop: (() => void) | undefined
  let said: WordName = 'notSent'
  /** The browser put this file back, so nobody knows if it was sent. */
  let old: File | undefined
  let isFirst = true
  const all = make('div', 'file', make('div', 'fit', choose), row)
  status.role = 'status'
  choose.type = remove.type = 'button'
  choose.onclick = () => input.click()
  remove.onclick = () => {
    choose.focus()
    input.value = ''
    input.dispatchEvent(new Event('change', { bubbles: true })) // the browser says nothing when a script does it
  }

  all.onkeydown = pressOnce

  /** It reads nothing of the file, which can be large. The kind says if the browser can play it, and a press shows if that is true. */
  const makeListen = (file: File): void => {
    if (file.size > 20e6) return // an hour of sound can close the page on a phone, and then the answer is lost
    if (file.type && !document.createElement('audio').canPlayType(file.type)) return
    const own = (player = playerOf(
      { file, seconds: 0 },
      write,
      (halt) => claim((stop = halt)),
      () => {
        if (own !== player) return
        if (own.all.matches(':focus-within')) choose.focus()
        own.all.remove()
        write(state, (said = 'noSound'))
      },
    ))
    const listen = own.all.querySelector('button')!
    listen.ariaLabelledByElements = [listen, name]
    acts.prepend(own.all)
  }

  return {
    all,
    choose,
    get file() {
      return file
    },
    /** The page opened, or came back, with this file. */
    putBack(now: File | undefined) {
      old = now
    },
    draw(field: HTMLInputElement, now: File | undefined, isClosed: boolean) {
      input = field
      if (isFirst) old = now
      isFirst = false
      if (now !== file) {
        stop?.()
        player?.all.remove()
        stop = player = undefined
        file = now
        name.textContent = now?.name ?? ''
        said = 'notSent'
        if (now) makeListen(now)
      }
      player?.draw()
      write(choose, now ? 'anotherFile' : 'chooseFile')
      write(none, now ? '' : 'noFile')
      write(state, !now || (now === old && said === 'notSent') ? '' : said)
      write(remove, 'remove')
      choose.ariaLabelledByElements = [choose, ...field.labels!]
      remove.ariaLabelledByElements = [remove, name]
      choose.disabled = remove.disabled = isClosed
      row.classList.toggle('has', Boolean(now))
      acts.hidden = !now
    },
  }
}
