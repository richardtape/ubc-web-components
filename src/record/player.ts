// Listen, a line and the length, for one recording that is only in this page.
import type { Recording } from '../microphone.ts'
import { makePlayer, type Player } from '../play.ts'
import { clock, type WordName } from './words.ts'

const make = (className: string, tag = 'span') => Object.assign(document.createElement(tag), { className })

/** The parts of one player, in their places. `voice` is for a screen reader, and it is in the button only with a number. */
function makeParts(seconds: number) {
  const voice = make('voice')
  const [all, button, words, track, fill, time] = [
    make('player', 'div'),
    make('', 'button') as HTMLButtonElement,
    make(''),
    make('track'),
    make('fill'),
    make('time'),
  ]
  button.type = 'button'
  button.append(words)
  track.append(fill)
  time.textContent = clock(seconds)
  all.append(button, track, time)
  return { all, button, words, voice, fill }
}

/** `take` is called at a press, with the function that stops this sound. It stops all others. */
export function playerOf(
  { file, seconds }: Recording,
  write: (part: HTMLElement, name: WordName, number?: number) => void,
  take: (stop: () => void) => void,
  fail: () => void,
) {
  const { all, button, words, voice, fill } = makeParts(seconds)
  let number: number | undefined
  let where = 0
  let stop: (() => void) | undefined
  const draw = () => {
    write(words, stop ? 'pause' : 'listen')
    if (number) write(voice, stop ? 'pauseTake' : 'listenTake', number)
  }
  /** With a number, the name of the button says which take it is. */
  const setNumber = (now?: number) => {
    if (now === number) return
    number = now
    words.ariaHidden = number ? 'true' : null // the voice says them too
    button.replaceChildren(words, ...(number ? [voice] : []))
  }
  button.onclick = async () => {
    if (stop) return stop()
    let player: Player | undefined
    let isOver = false
    take(
      (stop = () => {
        isOver = true
        player?.pause()
      }),
    )
    draw()
    const timer = setInterval(() => {
      if (player) fill.style.inlineSize = `${(100 * player.at()) / player.seconds}%`
    }, 100)
    try {
      player = await makePlayer(file) // in the press itself. It is large, so it goes when the sound stops
      if (!isOver) await player.play(where)
      where = isOver ? player.at() || where : 0
    } catch {
      fail()
    }
    clearInterval(timer)
    if (!where) fill.style.inlineSize = '0'
    stop = undefined
    draw()
  }
  return { all, draw, setNumber }
}
