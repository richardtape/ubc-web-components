// The sound of a microphone in pieces, for `pieces` of ubc-speak. It runs in the thread of the sound, so it is a file of its own:
// `speak-pieces.js` beside `speak.js`. That one loads it only when an app wants the pieces. Nothing here comes from another file.

// TypeScript does not know this thread.
declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void

/** Samples a second, and the samples of a piece: 100 ms. */
const rate = 24_000,
  size = 2_400

registerProcessor(
  'ubc-pieces',
  class extends AudioWorkletProcessor {
    #piece = new Int16Array(size)
    #filled = 0
    #sum = 0
    #count = 0
    /** How much of the next new sample is there. */
    #part = 0

    constructor() {
      super()
      this.port.onmessage = () => {
        // the person stopped: the last sound, and then an empty message
        this.#send()
        this.port.postMessage(null)
      }
    }

    #send(): void {
      if (this.#filled) this.port.postMessage(this.#piece.slice(0, this.#filled).buffer)
      this.#filled = 0
    }

    process([input]: Float32Array[][]): boolean {
      for (const sample of input?.[0] ?? []) {
        this.#sum += sample
        this.#count++
        this.#part += rate / sampleRate
        if (this.#part < 1) continue
        const value = Math.max(-1, Math.min(1, this.#sum / this.#count)) * 32767
        this.#sum = this.#count = 0
        for (; this.#part >= 1; this.#part--) {
          // two times or more when the microphone of a headset has a low rate
          this.#piece[this.#filled++] = value
          if (this.#filled === size) this.#send()
        }
      }
      return true
    }
  },
)

export {}
