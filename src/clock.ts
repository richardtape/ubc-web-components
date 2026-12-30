// The sums of ubc-timer: the time that is left, the settings, the figures and the warnings. No DOM and no timer: the element decides when to look.

export type Clock = {
  /** Starts from this much time, in ms. A clock that is not running keeps it. */
  set(left: number, isRunning: boolean): void
  /** The ms that are left, never under 0. Each call takes the time that has passed. */
  left(): number
  readonly isRunning: boolean
}

/** `woke` runs when the ordinary clock went more than 2 s farther than the steady one since the last look, and gets how much farther, in ms.
 * The steady clock cannot be set, but it can stop while the computer sleeps. */
export function makeClock(woke: (jump: number) => void): Clock {
  let time = 0
  let isRunning = false
  let steady = 0
  let ordinary = 0
  const mark = () => {
    steady = performance.now()
    ordinary = Date.now()
  }
  return {
    get isRunning() {
      return isRunning
    },
    set(left, running) {
      time = left
      isRunning = running
      mark()
    },
    left() {
      const passed = performance.now() - steady
      const wall = Date.now() - ordinary
      mark()
      if (!isRunning) return time
      const hasSlept = wall - passed > 2000
      time = Math.max(0, time - (hasSlept ? wall : passed))
      // Last, so that woke can read the new time.
      if (hasSlept) woke(wall - passed)
      return time
    },
  }
}

/** A time with no zone would be read in the zone of the browser, so it must have one. */
export const instant = (value: unknown) =>
  /^\d{4}-\d\d-\d\dT\d\d:\d\d[\d:.]*(Z|[+-]\d\d:?\d\d)$/.test(value as string) ? Date.parse(value as string) : NaN
/** Seconds, as a number or as the text of an attribute, to ms. */
const ms = (value: unknown) => {
  const seconds = typeof value === 'number' || (typeof value === 'string' && value.trim()) ? Number(value) : NaN
  return seconds >= 0 && seconds < Infinity ? seconds * 1000 : NaN
}

/** Reads the settings. A string is what is wrong, for warn(). undefined is no time at all. */
export function readTime(time: {
  now?: unknown
  ends?: unknown
  left?: unknown
  total?: unknown
}): { left: number; isRunning: boolean; total: number | undefined } | string | undefined {
  const { now, ends, left, total } = time
  const wrong = (name: string, kind: string, example: unknown) =>
    `has a wrong ${name}: give ${kind}, such as ${name}="${example}".`
  if (ends != null && left != null) return 'has both ends and left: ends is for a time that runs, left for a pause.'
  const whole = total != null ? ms(total) : undefined
  if (Number.isNaN(whole)) return wrong('total', 'seconds, 0 or more', 300)
  const from = instant(now)
  // Also in a pause: the next time is compared with it. A pause needs no now.
  if (now != null && Number.isNaN(from)) return wrong('now', 'a time with a zone', '2026-03-02T10:55Z')
  if (left != null)
    return Number.isNaN(ms(left))
      ? wrong('left', 'seconds, 0 or more', 252)
      : { left: ms(left), isRunning: false, total: whole }
  if (ends == null) return undefined
  if (now == null) return 'has ends and no now: give the time of the server as now="…".'
  const to = instant(ends)
  if (Number.isNaN(to)) return wrong('ends', 'a time with a zone', '2026-03-02T11:05Z')
  return { left: Math.max(0, to - from), isRunning: true, total: whole }
}

/** Hours, minutes and seconds, with the seconds rounded up, so that 0 is only at the end. */
const split = (ms: number) => {
  const seconds = Math.ceil(ms / 1000)
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60] as const
}
const two = (part: number) => String(part).padStart(2, '0')

export const figures = (ms: number): string => {
  const [hours, minutes, seconds] = split(ms)
  return `${hours ? `${hours}:${two(minutes)}` : minutes}:${two(seconds)}`
}

export const inWords = (ms: number): string =>
  split(ms)
    .flatMap((part, i) => (part ? `${part} ${['hour', 'minute', 'second'][i]}${part > 1 ? 's' : ''}` : []))
    .join(' ') || '0 seconds'

/** The times left at which the timer speaks before the end, in ms, longest first.
 * A short time has one warning, at half time, with never less than 20 s to act (WCAG 2.2.1).
 * A time of 20 s or less has none. */
export const warningsFor = (whole: number): number[] => {
  const usual = [300_000, 60_000].filter((warning) => warning < whole)
  if (usual.length) return usual
  return whole > 20_000 ? [Math.max(20_000, whole / 2)] : []
}
