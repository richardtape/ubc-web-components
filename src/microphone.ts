// One recording from the microphone of a person. No element and no words for people: each extra that needs a microphone
// uses this. It lets the microphone go in each case that ends a recording, and it keeps what there is.

/**
 * Why there is no recording. 'refused': the person, or the settings, said no. 'none': there is no microphone. 'busy':
 * another app has it. 'cannot': the browser cannot record. 'insecure': the page has no HTTPS. 'frame': the page is in a
 * frame that has no `allow="microphone"`.
 */
export type MicProblem = 'refused' | 'none' | 'busy' | 'cannot' | 'insecure' | 'frame'
/** `file` is empty when the microphone was dropped, and can be empty after a very short press. */
export type Recording = { file: File; seconds: number }
export type Microphone = {
  /**
   * Only listen to it. Do not stop its tracks, and do not set their `onended` or `onmute`. Do not clone
   * them: a clone keeps the microphone on.
   */
  readonly stream: MediaStream
  /** The loudest point of the last moment, from 0 to 1. The first call can give 0, because the meter starts then. */
  level(): number
  seconds(): number
  /** Lets the microphone go, and gives what there is. It does so also after `ended`, and a second call gives the same file. */
  stop(): Promise<Recording>
  /** Lets the microphone go, and keeps nothing. */
  drop(): void
  /**
   * Why it ended. The microphone is off by then. 'lost': the microphone went away, or a phone call took it. On a device
   * with a coarse pointer, such as a phone, it is also 'lost' when the page is hidden: the phone is locked, or another
   * app or tab is in front. With a fine pointer, as on a laptop, a hidden page goes on recording.
   */
  ended: Promise<'stopped' | 'dropped' | 'limit' | 'lost'>
}

/** The kinds, in the order that we want them, and the end of the name of the file. */
const kinds = [
  ['audio/mp4', 'm4a'],
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/ogg;codecs=opus', 'ogg'],
] as const

const letGo = (stream: MediaStream): void => stream.getTracks().forEach((track) => track.stop())

/**
 * Asks for the microphone, and records at once. `name` gets the end of its kind, such as `.m4a`.
 *
 * `signal` is for a person who leaves. After an abort, the promise rejects with the reason of the signal, as `fetch`
 * does. A stream that comes later stops at once. When the microphone is open, an abort is a `drop`.
 */
export function openMicrophone({
  maxSeconds,
  name,
  signal,
}: {
  maxSeconds: number
  name: string
  signal?: AbortSignal
}): Promise<Microphone | MicProblem> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted()
    if (!isSecureContext) return resolve('insecure')
    const kind =
      window.MediaRecorder && navigator.mediaDevices && kinds.find(([type]) => MediaRecorder.isTypeSupported(type))
    if (!kind) return resolve('cannot')
    signal?.addEventListener('abort', () => reject(signal.reason), { once: true })
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      (stream) => {
        if (signal?.aborted) return letGo(stream)
        try {
          resolve(record(stream, kind, maxSeconds, name, signal))
        } catch {
          letGo(stream)
          resolve('cannot')
        }
      },
      (error) => resolve(problemOf(error)),
    )
  })
}

async function problemOf({ name }: DOMException): Promise<MicProblem> {
  if (name === 'NotFoundError') return 'none'
  if (name === 'NotReadableError' || name === 'AbortError') return 'busy'
  if (name !== 'NotAllowedError') return 'cannot'
  // The same error comes from a person and from a frame. A frame of the same site has the permission of its page.
  if (window === top || frameElement) return 'refused'
  // Chromium knows what the frame allows. Firefox and Safari only say "denied" for the frame. They say that also when the
  // person refused before, and the browser remembers it. Then this says 'frame', and we cannot know better.
  const { featurePolicy } = document as { featurePolicy?: { allowsFeature(name: string): boolean } }
  const shut = featurePolicy
    ? !featurePolicy.allowsFeature('microphone')
    : await navigator.permissions?.query({ name: 'microphone' as PermissionName }).then(
        ({ state }) => state === 'denied',
        () => false,
      )
  return shut ? 'frame' : 'refused'
}

/** Null when the browser cannot measure this stream. The recording goes on, and the level is 0. */
function meterOf(
  stream: MediaStream,
): { context: AudioContext; from: AudioNode; to: AnalyserNode; points: Float32Array<ArrayBuffer> } | null | undefined {
  let context: AudioContext | undefined
  try {
    context = new AudioContext()
    context.resume().catch(() => {}) // it can start suspended on an iPhone, because no press makes it
    const from = context.createMediaStreamSource(stream)
    const to = context.createAnalyser()
    from.connect(to)
    return { context, from, to, points: new Float32Array(to.fftSize) }
  } catch {
    void context?.close()
    return null
  }
}

function record(
  stream: MediaStream,
  [mimeType, end]: (typeof kinds)[number],
  maxSeconds: number,
  name: string,
  signal?: AbortSignal,
): Microphone {
  const recorder = new MediaRecorder(stream, { mimeType })
  const parts: Blob[] = []
  let meter: ReturnType<typeof meterOf>
  let length: number | undefined // when it has ended
  let tellEnd: (why: Awaited<Microphone['ended']>) => void
  const ended: Microphone['ended'] = new Promise((done) => {
    tellEnd = done
  })

  // A phone that sleeps can stop the clock of the page, so the limit can come late.
  const seconds = () => length ?? Math.min((performance.now() - began) / 1000, maxSeconds)
  const finish = (why: Awaited<Microphone['ended']>) => {
    if (length !== undefined) return
    length = why === 'dropped' ? 0 : why === 'limit' ? maxSeconds : seconds()
    clearTimeout(limit)
    signal?.removeEventListener('abort', drop)
    document.removeEventListener('visibilitychange', hide)
    if (recorder.state !== 'inactive') recorder.stop() // before the tracks, so that the last words are in it
    letGo(stream)
    void meter?.context.close()
    meter = undefined
    tellEnd(why)
  }
  const drop = () => finish('dropped')
  const lost = () => finish('lost')
  // A phone in a pocket must not go on listening.
  const hide = () => {
    if (document.hidden && matchMedia('(pointer: coarse)').matches) lost()
  }

  const recording = new Promise<Recording>((done) => {
    recorder.ondataavailable = ({ data }) => parts.push(data)
    // The recorder also stops by itself, when the track ends or when it fails. The last part comes before this.
    recorder.onstop = () => {
      lost()
      const type = mimeType.split(';')[0]
      done({ file: new File(length ? parts : [], `${name}.${end}`, { type }), seconds: length! })
    }
  })
  recorder.start()
  const began = performance.now()
  const limit = setTimeout(() => finish('limit'), Math.min(maxSeconds * 1000, 2 ** 31 - 1)) // a longer timer ends at once
  signal?.addEventListener('abort', drop)
  for (const track of stream.getTracks()) {
    // Not addEventListener: in Firefox 162 a listener on a track heard nothing in our tests, and these do.
    track.onended = lost
    track.onmute = lost // a phone call, or the switch of the browser: from here there is only silence
  }
  document.addEventListener('visibilitychange', hide)
  hide() // the phone can be locked before the microphone comes

  return {
    stream,
    level() {
      if (length !== undefined) return 0
      if (meter === undefined) meter = meterOf(stream)
      if (!meter) return 0
      meter.to.getFloatTimeDomainData(meter.points)
      return Math.min(
        1,
        meter.points.reduce((most, point) => Math.max(most, Math.abs(point)), 0),
      )
    },
    seconds,
    stop() {
      finish('stopped')
      return recording
    },
    drop,
    ended,
  }
}
