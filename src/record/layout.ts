// The look of the setting `layout`: it makes the parts that each look puts in place, and gives them to the look that is in use.
import { setText } from '../base.ts'
import type { Recording } from '../microphone.ts'
import { make, pressOnce } from './file.ts'
import { line } from './line.ts'
import type { ForLook, Look } from './look.ts'
import { looks } from './looks.ts'
import type { Layout, Desk } from './desk.ts'
import { playerOf } from './player.ts'
import { takes } from './takes.ts'
import { clock } from './words.ts'

class LayoutOfRecord implements Layout {
  #record: HTMLElement
  #desk: Desk
  #players = new WeakMap<Recording, ReturnType<typeof playerOf>>()
  #none = make('span', 'muted')
  #recording = make('span', 'sign')
  #clock = make('span', 'time')
  #bars = make('div', 'bars', ...Array.from({ length: 40 }, () => make('i')))
  readonly face = make('div', 'face')
  readonly main = make('button')
  /** What the look gets. */
  #given: ForLook
  #look: Look | undefined
  #draw = () => {}
  name = 'line'

  constructor(record: HTMLElement, desk: Desk) {
    this.#record = record
    this.#desk = desk
    this.#given = this.#makeGiven()
    this.#bars.ariaHidden = 'true' // the words say the same
    this.face.role = 'group'
    this.face.onkeydown = pressOnce
    this.main.type = 'button'
    this.main.onclick = () => desk.taking.press(true)
  }

  #makeGiven(): ForLook {
    const desk = this.#desk
    return {
      get isOn() {
        return desk.taking.isOn
      },
      get take() {
        return desk.form.take
      },
      get max() {
        return desk.host.max
      },
      get most() {
        return desk.host.most
      },
      kept: [],
      add: undefined,
      use: (take) => {
        if (desk.note.said.includes('chosen')) desk.note.say([]) // these words name another take
        desk.form.use(take)
      },
      main: this.main,
      hint: Object.assign(make('slot', '', this.#none), { name: 'error' }),
      meter: make('div', 'meter', this.#bars, this.#recording, this.#clock),
      player: (take, number) => this.#playerOf(take, number),
      write: (part, name, amount) => desk.note.write(part, name, amount),
      say: (name, amount, chosen = 0) => {
        desk.sound.hush()
        desk.taking.forgetProblem()
        desk.note.say(chosen ? [name, 'chosen'] : [name], amount, chosen)
      },
    }
  }

  /** One recording always has the same player. */
  #playerOf(take: Recording, number?: number): HTMLElement {
    const { note, sound } = this.#desk
    let player = this.#players.get(take)
    if (!player) {
      player = playerOf(
        take,
        note.write,
        (stop) => sound.claim(stop),
        () => note.say(['noSound']),
      )
      this.#players.set(take, player)
    }
    player.setNumber(number) // another layout can give it a number, or take it away
    queueMicrotask(player.draw) // it is in its place then, and the words can look for their language
    return player.all
  }

  choose(): void {
    const name = this.#record.getAttribute('layout') ?? 'line'
    const isKnown = Object.hasOwn(looks, name)
    if (!isKnown) this.#desk.host.warn(`has layout="${name}". Write ${Object.keys(looks).join(', ')}.`)
    this.name = isKnown ? name : 'line'
    const look = looks[this.name] ?? line
    if (look === this.#look) return
    this.#look = look
    this.#given.add = undefined
    this.main.ariaDisabled = null
    this.face.replaceChildren()
    // The last layout can have these in another place, or in another look.
    this.#given.meter.append(this.#clock)
    this.main.className = ''
    this.main.replaceChildren()
    this.#draw = look(this.#given, this.face)
  }

  draw(): void {
    this.main.classList.toggle('on', this.#given.isOn)
    this.#draw()
  }

  write(): void {
    const { note, host } = this.#desk
    if (this.#look === takes) note.write(this.#none, 'noTakes', host.most)
    else note.write(this.#none, 'none')
    note.write(this.#recording, 'recording')
  }

  forget(): void {
    this.#look = undefined
    this.#given.kept = []
  }

  keep(take: Recording): Recording {
    return this.#given.add?.(take) ?? take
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
export const makeLayout = (record: HTMLElement, desk: Desk): Layout => new LayoutOfRecord(record, desk)
