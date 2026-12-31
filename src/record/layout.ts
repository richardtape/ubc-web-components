// The look of the setting `layout`: it makes the parts that each look puts in place, and gives them to the look that is in use.
import { setText } from '../base.ts'
import type { Recording } from '../microphone.ts'
import { make, pressOnce } from './file.ts'
import { line } from './line.ts'
import type { Desk, Look } from './look.ts'
import { looks } from './looks.ts'
import type { Layout, Parts } from './parts.ts'
import { playerOf } from './player.ts'
import { takes } from './takes.ts'
import { clock } from './words.ts'

class LayoutOfRecord implements Layout {
  #record: HTMLElement
  #parts: Parts
  #players = new WeakMap<Recording, ReturnType<typeof playerOf>>()
  #none = make('span', 'muted')
  #recording = make('span', 'sign')
  #clock = make('span', 'time')
  #bars = make('div', 'bars', ...Array.from({ length: 40 }, () => make('i')))
  readonly face = make('div', 'face')
  readonly main = make('button')
  /** What the look gets. */
  #desk: Desk
  #look: Look | undefined
  #draw = () => {}
  name = 'line'

  constructor(record: HTMLElement, parts: Parts) {
    this.#record = record
    this.#parts = parts
    this.#desk = this.#makeDesk()
    this.#bars.ariaHidden = 'true' // the words say the same
    this.face.role = 'group'
    this.face.onkeydown = pressOnce
    this.main.type = 'button'
    this.main.onclick = () => parts.taking.press(true)
  }

  #makeDesk(): Desk {
    const parts = this.#parts
    return {
      get isOn() {
        return parts.taking.isOn
      },
      get take() {
        return parts.form.take
      },
      get max() {
        return parts.host.max
      },
      get most() {
        return parts.host.most
      },
      add: undefined,
      use: (take) => {
        if (parts.note.said.includes('chosen')) parts.note.say([]) // these words name another take
        parts.form.use(take)
      },
      main: this.main,
      hint: Object.assign(make('slot', '', this.#none), { name: 'error' }),
      meter: make('div', 'meter', this.#bars, this.#recording, this.#clock),
      player: (take, number) => this.#playerOf(take, number),
      write: (part, name, amount) => parts.note.write(part, name, amount),
      say: (name, amount, chosen = 0) => {
        parts.sound.hush()
        parts.taking.forgetProblem()
        parts.note.say(chosen ? [name, 'chosen'] : [name], amount, chosen)
      },
    }
  }

  /** One recording always has the same player. */
  #playerOf(take: Recording, number?: number): HTMLElement {
    const { note, sound } = this.#parts
    let player = this.#players.get(take)
    if (!player) {
      player = playerOf(
        take,
        note.write,
        (stop) => sound.claim(stop),
        () => note.say(['noSound']),
        number,
      )
      this.#players.set(take, player)
    }
    queueMicrotask(player.draw) // it is in its place then, and the words can look for their language
    return player.all
  }

  choose(): void {
    const name = this.#record.getAttribute('layout') ?? 'line'
    const isKnown = Object.hasOwn(looks, name)
    if (!isKnown) this.#parts.host.warn(`has layout="${name}". Write ${Object.keys(looks).join(', ')}.`)
    this.name = isKnown ? name : 'line'
    const look = looks[this.name] ?? line
    if (look === this.#look) return
    this.#look = look
    this.#desk.add = undefined
    this.main.ariaDisabled = null
    this.face.replaceChildren()
    // The last layout can have these in another place, or in another look.
    this.#desk.meter.append(this.#clock)
    this.main.className = ''
    this.main.replaceChildren()
    this.#draw = look(this.#desk, this.face)
  }

  draw(): void {
    this.main.classList.toggle('on', this.#desk.isOn)
    this.#draw()
  }

  write(): void {
    const { note, host } = this.#parts
    if (this.#look === takes) note.write(this.#none, 'noTakes', host.most)
    else note.write(this.#none, 'none')
    note.write(this.#recording, 'recording')
  }

  forget(): void {
    this.#look = undefined
  }

  keep(take: Recording): Recording {
    return this.#desk.add?.(take) ?? take
  }

  showTime(seconds: number): void {
    setText(this.#clock, clock(seconds))
  }

  showLevel(level: number): void {
    const bar = this.#bars.firstElementChild as HTMLElement
    bar.style.blockSize = `${8 + 92 * Math.sqrt(level)}%` // speech is mostly low
    this.#bars.append(bar)
  }
}

/** Makes the part of one ubc-record that holds the look. */
export const makeLayout = (record: HTMLElement, parts: Parts): Layout => new LayoutOfRecord(record, parts)
