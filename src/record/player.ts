// Listen, a line and the length, for one recording that is only in this page.
import type { Recording } from '../microphone.ts'
import { makePlayer, type Player } from '../play.ts'
import { clock, type WordName } from './words.ts'

/** `take` is called at a press, with the function that stops this sound. It stops all others. */
export function playerOf({ file, seconds }: Recording, write: (part: HTMLElement, name: WordName) => void, take: (stop: () => void) => void, fail: () => void) {
  const make = (className: string, tag = 'span') => Object.assign(document.createElement(tag), { className })
  const [all, button, words, track, fill, time] = [make('player', 'div'), make('', 'button') as HTMLButtonElement, make(''), make('track'), make('fill'), make('time')]
  button.type = 'button'
  button.append(words)
  track.append(fill)
  time.textContent = clock(seconds)
  all.append(button, track, time)
  let where = 0
  let stop: (() => void) | undefined
  const draw = () => write(words, stop ? 'pause' : 'listen')
  button.onclick = async () => {
    if (stop) return stop()
    let player: Player | undefined
    let isOver = false
    take(stop = () => { isOver = true; player?.pause() })
    draw()
    const timer = setInterval(() => { if (player) fill.style.inlineSize = `${100 * player.at() / player.seconds}%` }, 100)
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
  return { all, draw }
}
