// The sound in pieces of 100 ms, for an app that reads `pieces`: from the microphone, or from a sound that is kept.
import type { Speak } from '../elements/speak.ts'
import type { Microphone } from '../microphone.ts'

/** Samples a second in each piece. `speak-pieces.ts` has the same. */
const rate = 24_000

/** The sound of the microphone in pieces. It only listens to the stream, and its own AudioContext closes when the recording ends. */
export function listenTo(mic: Microphone, signal: AbortSignal, begun: () => void): ReadableStream<ArrayBuffer> {
  let context: AudioContext | undefined
  let isOver = false
  const end = () => {
    if (isOver) return
    isOver = true
    begun()
    void context?.close()
  }
  return new ReadableStream({
    async start(to) {
      const fail = (why: unknown) => {
        end()
        to.error(why)
      }
      signal.addEventListener('abort', () => fail(signal.reason))
      try {
        context = new AudioContext() // with the rate of the browser: a microphone can have another one, and the worklet makes ours
        context.resume().catch(() => {}) // it can start suspended on an iPhone
        // The build puts this file in `speak.js`, and that one is beside `speak-pieces.js`. So this is no path from src/speak/.
        await context.audioWorklet.addModule(
          new URL(`./speak-pieces.js${new URL(import.meta.url).search}`, import.meta.url),
        )
        if (isOver) return
        const worklet = new AudioWorkletNode(context, 'ubc-pieces', {
          numberOfOutputs: 0,
          channelCount: 1,
          channelCountMode: 'explicit',
        })
        const close = () => {
          if (isOver) return
          end()
          to.close()
        }
        worklet.port.onmessage = ({ data }) => {
          if (!data) close()
          else if (!isOver) to.enqueue(data)
        }
        context.createMediaStreamSource(mic.stream).connect(worklet)
        void context.resume().then(begun, begun) // the device of a computer can take a second to wake, and until then no piece comes
        await mic.ended
        if (isOver) return
        worklet.port.postMessage('end') // it still has the last moment of the sound
        setTimeout(close, 500) // when the browser holds the sound, no answer comes
      } catch (error) {
        if (isOver) return
        console.warn(
          '<ubc-speak> has no pieces of the sound for your app. Serve the whole folder that has ubc.js, with speak-pieces.js. See the error:',
          error,
        )
        fail(error)
      }
    },
    cancel: end,
  })
}

/** The pieces of a sound that is kept, for Try again. They come all at once. */
export const cut = (recording: Speak['recording'], signal: AbortSignal): ReadableStream<ArrayBuffer> =>
  new ReadableStream({
    async start(to) {
      signal.addEventListener('abort', () => to.error(signal.reason))
      const { file } = await recording
      const sound = (
        await new OfflineAudioContext(1, 1, rate).decodeAudioData(await file.arrayBuffer())
      ).getChannelData(0)
      for (let at = 0; at < sound.length; at += rate / 10)
        to.enqueue(
          Int16Array.from(sound.subarray(at, at + rate / 10), (each) => Math.max(-1, Math.min(1, each)) * 32767).buffer,
        )
      to.close()
    },
  })
