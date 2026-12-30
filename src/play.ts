// Plays a recording that is only in this page. An <audio> needs `blob:` in the policy of the app, and Web Audio does not.

export type Player = {
  /** Plays from this second, or from where it is. After the end, that is the start. It resolves when the sound stops: at the end, or at `pause`. */
  play(from?: number): Promise<void>
  pause(): void
  /** The second where it is. At the end it is `seconds`. */
  at(): number
  seconds: number
}

/**
 * Reads the whole sound into memory, about 58 MB for five minutes. So call it when a person wants to listen, and let the
 * player go after that. Call it in the press itself: Safari lets a page play only from a press, and to read takes time.
 * It rejects when the browser cannot read the file, for example when it is empty.
 */
export async function makePlayer(file: Blob): Promise<Player> {
  let context: AudioContext | undefined = new AudioContext()
  let sound: AudioBuffer
  try {
    context.resume().catch(() => {}) // the press opens it for later. With no press, `play` tries again
    sound = await context.decodeAudioData(await file.arrayBuffer())
    await context.suspend()
  } catch (error) {
    void context.close()
    throw error
  }
  const seconds = sound.duration
  let where = 0
  let now: { source: AudioBufferSourceNode; began: number; done: () => void } | undefined

  const at = () => (now ? Math.min(where + context!.currentTime - now.began, seconds) : where)
  const halt = (place: number) => {
    if (!now) return
    const { source, done } = now
    where = place
    now = undefined
    source.onended = null
    source.stop()
    done()
  }
  /** Nobody listens now, so the sound of the computer goes back too. */
  const close = (place: number) => {
    if (!now) return
    halt(place)
    void context!.close()
    context = undefined
  }

  return {
    seconds,
    at,
    pause: () => close(at()),
    play(from = at() < seconds ? at() : 0) {
      halt(at())
      where = Math.max(0, Math.min(from, seconds))
      context ??= new AudioContext()
      const source = context.createBufferSource()
      source.buffer = sound
      source.connect(context.destination)
      source.onended = () => close(seconds)
      const began = context.currentTime
      source.start(0, where)
      return new Promise((done, fail) => {
        now = { source, began, done }
        context!.resume().catch((error) => {
          if (now?.source === source) fail(error)
        })
      })
    },
  }
}
