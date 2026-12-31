// Only one records or plays at a time, on the page and in this element.
import type { Parts, Sound } from './parts.ts'

/** The one that records or plays now, or did so last. It is one for all elements of the page, on purpose. */
let active: Sound | undefined

class SoundOfRecord implements Sound {
  #record: HTMLElement
  #parts: Parts
  /** Stops the sound that plays here. */
  #hush: (() => void) | undefined

  constructor(record: HTMLElement, parts: Parts) {
    this.#record = record
    this.#parts = parts
  }

  hush(): void {
    this.#hush?.()
  }

  halt(): void {
    this.#parts.taking.letGo()
    this.hush()
    for (const audio of this.#record.querySelectorAll('audio')) audio.pause()
  }

  takeOver(): void {
    if (active && active !== this) active.halt()
    active = this
    this.#parts.taking.letGo()
    this.hush()
  }

  claim(stop: () => void): void {
    this.takeOver()
    this.#hush = stop
  }
}

/** Makes what stops and starts the sound of one ubc-record. */
export const makeSound = (record: HTMLElement, parts: Parts): Sound => new SoundOfRecord(record, parts)
