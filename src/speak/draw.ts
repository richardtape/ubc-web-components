// The tools in the frame: the button that starts and stops, the one that drops, the level and the time.
import { arrange, setText } from '../base.ts'
import { setWords } from '../language.ts'
import type { Microphone } from '../microphone.ts'
import { addSheet } from '../sheet.ts'
import type { Desk, Drawing, State } from './desk.ts'
import { pageStyles } from './looks.ts'

/** How many bars the level has. A narrow place shows only the last ones. */
const bars = 100

const icons = {
  speak: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21',
  stop: 'M7 7h10v10H7z',
  use: 'M5 12.5l4.5 4.5L19 7.5',
  drop: 'M6 6l12 12M18 6L6 18',
}

function makeIcon(path: string): SVGSVGElement {
  const make = (tag: string, settings: Record<string, string>) => {
    const part = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(settings)) part.setAttribute(name, value)
    return part
  }
  const icon = make('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' })
  icon.append(make('path', { d: path }))
  return icon as SVGSVGElement
}

/** `line`: ubc-writing has that layout, so the tools have the row of the box. `words`: the buttons have words. */
type Layout = 'line' | 'words' | ''

/** The name of the button that starts and stops, and the words in it that a person sees. */
function wordsOfMain(state: State, layout: Layout, hasWord: boolean): { name: string; seen: string } {
  if (state === 'working') return { name: 'Writing it down', seen: 'Writing it down' }
  if (state === 'listening') return { name: 'Stop, and use the words', seen: layout === 'words' ? 'Stop' : '' }
  return { name: 'Speak', seen: hasWord ? 'Speak' : '' }
}

function iconOfMain(state: State, layout: Layout): string {
  if (state !== 'listening') return icons.speak
  return layout === 'line' ? icons.use : icons.stop
}

/** The name of a button, and the words in it that a person sees. A button with only an icon shows its name to a mouse. */
function setName(button: HTMLButtonElement, part: HTMLElement, name: string, seen: string): void {
  button.ariaLabel = name
  button.title = seen ? '' : name
  setWords(part, seen ? [seen] : [])
  part.hidden = !seen
}

class DrawingOfSpeak implements Drawing {
  #speak: HTMLElement
  #desk: Pick<Desk, 'recording' | 'box'>
  readonly part = document.createElement('div')
  /** One button starts and stops, so the focus stays on it. */
  #main = document.createElement('button')
  #icon = makeIcon(icons.speak)
  #spin = document.createElement('span')
  #words = document.createElement('span')
  #drop = document.createElement('button')
  #dropIcon = makeIcon(icons.drop)
  #dropWords = document.createElement('span')
  #wave = document.createElement('span')
  #time = document.createElement('span')
  /** The newest words, where the box has no place: in the layout "line". */
  #tail = document.createElement('span')

  constructor(speak: HTMLElement, desk: Desk) {
    this.#speak = speak
    this.#desk = desk
    this.#main.type = this.#drop.type = 'button'
    this.#main.lang = this.#drop.lang = 'en'
    this.#main.className = 'main'
    this.#drop.className = 'drop'
    this.#spin.className = 'spin'
    this.#wave.className = 'wave'
    this.#time.className = 'time'
    this.#tail.className = 'tail'
    this.#wave.ariaHidden = 'true'
    this.#main.append(this.#icon, this.#spin, this.#words)
    this.#drop.append(this.#dropIcon, this.#dropWords)
    this.part.hidden = true // until it knows that it stands in a box
    this.#listen()
  }

  #listen(): void {
    this.#main.addEventListener('click', ({ detail }) => {
      if (detail > 1) return // the second press of a double click must not stop what the first one started
      this.#desk.recording.press()
    })
    // The same for a key that a person holds.
    this.#main.addEventListener('keydown', (event) => {
      if (event.repeat && event.key !== 'Tab') event.preventDefault()
    })
    this.#drop.addEventListener('click', ({ detail }) => {
      if (detail < 2) this.#desk.recording.dropIt()
    }) // with slot="tools" it comes under the pointer of a slow double click
  }

  get hasFocus(): boolean {
    return this.#speak.shadowRoot!.activeElement === this.#main
  }

  focus(options?: FocusOptions): void {
    this.#main.focus(options)
  }

  draw(): void {
    addSheet(this.#speak, pageStyles) // each time, because an app can write a new list of sheets
    const { state } = this.#desk.recording
    const isListening = state === 'listening',
      isWorking = state === 'working'
    const hasWord = this.#speak.getAttribute('look') === 'word'
    const layout = this.#layout(hasWord)
    const isWords = layout === 'words'
    this.part.className = `all ${state} ${layout}`
    this.#drawRow(layout, isListening)
    this.#drop.hidden = !isListening && !isWorking

    this.#icon.firstElementChild!.setAttribute('d', iconOfMain(state, layout))
    this.#icon.toggleAttribute('hidden', isWorking)
    this.#spin.hidden = !isWorking
    const { name, seen } = wordsOfMain(state, layout, hasWord)
    setName(this.#main, this.#words, name, seen)
    if (isWorking)
      this.#main.ariaDisabled = 'true' // not `disabled`, or the focus goes
    else this.#main.removeAttribute('aria-disabled')
    setName(this.#drop, this.#dropWords, isWords ? 'Drop it' : 'Stop, and drop what I said', isWords ? 'Drop it' : '')
    this.#dropIcon.toggleAttribute('hidden', isWords)
  }

  #layout(hasWord: boolean): Layout {
    if (this.#desk.box.writing?.getAttribute('layout') === 'line') return 'line'
    return hasWord ? 'words' : ''
  }

  /** The parts in their order, and what shows only while the person speaks. */
  #drawRow(layout: Layout, isListening: boolean): void {
    const [main, drop, wave, time] = [this.#main, this.#drop, this.#wave, this.#time]
    const { words } = this.#desk.box.place
    if (isListening && !wave.firstChild) wave.append(...Array.from({ length: bars }, () => document.createElement('i')))
    arrange(this.part, layout === 'words' ? [main, time, wave, drop] : [drop, wave, this.#tail, time, main])
    const isTail = layout === 'line' && isListening && !!words
    setText(this.#tail, isTail ? words.slice(-500) : '')
    this.#tail.hidden = !isTail
    wave.hidden = !isListening || isTail
    time.hidden = !isListening
  }

  tick(mic: Microphone): void {
    const seconds = Math.floor(mic.seconds())
    setText(this.#time, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`)
    const bar = this.#wave.firstElementChild as HTMLElement
    bar.style.blockSize = `${Math.min(1, 1.2 * Math.sqrt(mic.level())) * 100}%` // a voice is quiet for a meter, so the root makes it larger
    this.#wave.append(bar) // the newest is last
  }

  holdFocus(): () => void {
    const page = (this.#speak.getRootNode() as Document | ShadowRoot).activeElement
    const own = this.#speak.shadowRoot!.activeElement as HTMLElement | null
    const wasIn = !!page && !!this.#desk.box.writing?.contains(page)
    // The part with the focus can be gone now. Then a person with a keyboard would start again at the top of the page.
    return () => {
      if (own ? !own.checkVisibility() : wasIn && !page.checkVisibility()) this.#main.focus({ preventScroll: true })
    }
  }
}

/** Makes the tools of one ubc-speak. */
export const makeDrawing = (speak: HTMLElement, desk: Desk): Drawing => new DrawingOfSpeak(speak, desk)
