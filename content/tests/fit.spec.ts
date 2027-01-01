import { expect, test } from '@playwright/test'
import { fitOnStage } from '../../src/content/fit.ts'

// The fit of equations on a projector, on a model of a stage, so that Node can look at many thousands. looks.spec.ts and join.spec.ts use the real stage.
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
})
test.afterEach(() => {
  Reflect.deleteProperty(globalThis, 'getComputedStyle')
})

type Look = 'lines' | 'textbook' | 'board'
/** `size` is that of the maths. `beside` is what stands beside the maths, and `above` what stands above and below it, in em of the words. */
const looks: Record<Look, { size: number; beside: (number: number) => number; above: number }> = {
  lines: { size: 1.08, beside: (number) => Math.max(3.25, number), above: 0 },
  textbook: { size: 1.2, beside: (number) => number + 1, above: 0 },
  board: { size: 1.5, beside: () => 3, above: 3.85 },
}
/** An equation: its width and its height in em of its own size, the width of its number, and the size of its words in em of the stage. */
type Equation = { look: Look; wide: number; high: number; number: number; words: number }
type Stage = { width: number; height: number; other: number; all: Equation[] }

/** A stage that takes the largest whole size for its words, from 24 px, at which all is not too high. */
function model({ width, height, other, all }: Stage) {
  let words = 24
  let refits = 0
  const fits = all.map(() => 0)
  const mathsOf = (i: number, words: number) =>
    Math.min(looks[all[i]!.look].size * 1.75 * words * all[i]!.words, fits[i] || Infinity)
  const highAt = (words: number) =>
    all.reduce(
      (sum, { high, look, words: own }, i) => sum + high * mathsOf(i, words) + looks[look].above * words * own + 28,
      other * words,
    )
  const refit = () => {
    refits++
    words = 24
    while (words < 90 && highAt(words + 1) <= height - Math.max(24, 1.8 * (words + 1))) words++
  }
  const boxes = all.map((each, i) => {
    const line = () => each.wide * mathsOf(i, words)
    const room = () =>
      Math.max(4 * words * each.words, width - looks[each.look].beside(each.number) * words * each.words)
    const part = (wide: () => number, more = {}) => ({
      getBoundingClientRect: () => ({ width: wide(), height: each.high * mathsOf(i, words) }),
      ...more,
    })
    const [inner, equation] = [part(line, { size: () => mathsOf(i, words) }), part(() => width)]
    return part(() => Math.min(line(), room()), {
      size: () => words * each.words,
      firstElementChild: inner,
      closest: () => equation,
      ownerDocument: { defaultView: { innerWidth: width, innerHeight: height } },
      style: {
        getPropertyValue: () => (fits[i] ? `${fits[i]}px` : ''),
        removeProperty: () => {
          fits[i] = 0
        },
        setProperty: (_: string, value: string) => {
          fits[i] = parseFloat(value)
        },
      },
      maths: () => mathsOf(i, words),
      cut: () => line() - room(),
      isLeast: () => mathsOf(i, words) <= Math.min(24, words * each.words) + 0.01,
    }) as unknown as HTMLElement & { cut(): number; isLeast(): boolean; maths(): number }
  })
  Object.assign(globalThis, {
    getComputedStyle: (part: { size(): number }) => ({ fontSize: `${part.size()}px`, getPropertyValue: () => '1.75' }),
  })
  refit()
  refits = 0
  return {
    boxes,
    fits,
    refit,
    refits: () => refits,
    words: () => words,
    move: (to: number) => {
      words = to
    },
  }
}

/** The same numbers in each run. */
function random(seed: number) {
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  return {
    from: (a: number, b: number) => a + next() * (b - a),
    one: <T>(all: readonly T[]) => all[Math.floor(next() * all.length)]!,
  }
}
const { from, one } = random(7)
const anyStage = (most: number): Stage => {
  const [width, height] = one([
    [243, 600],
    [940, 600],
    [1180, 560],
    [1770, 850],
  ] as const)
  return {
    width,
    height,
    other: from(0, 6),
    all: Array.from({ length: Math.ceil(from(0, most)) }, () => ({
      look: one(['lines', 'textbook', 'board'] as const),
      wide: from(2, 45),
      high: from(1.5, 6),
      number: from(1.5, 5),
      words: one([0.6, 1, 1, 1.5]),
    })),
  }
}

test('many stages with one to four equations: at most four steps, no other round after it, and one end from any start', () => {
  let cut = 0
  const faults: string[] = []
  const count = 20_000
  for (let i = 0; i < count; i++) {
    const stage = anyStage(4)
    const { boxes, fits, refit, refits, words } = model(stage)
    fitOnStage(stage, boxes, refit)
    const end = [...boxes.map((box) => box.maths()), words()]
    if (refits() > 5) faults.push(`${refits()} rounds: ${JSON.stringify(stage)}`)
    if (boxes.some((box) => box.cut() > 1 && !box.isLeast())) cut++

    // The browser tells that the sizes changed. They are the known ones.
    const before = refits()
    fitOnStage(stage, boxes, refit)
    if (refits() !== before) faults.push(`another round: ${JSON.stringify(stage)}`)

    // Another start.
    fits.forEach((_, i) => {
      fits[i] = one([0, 5, 30, 400])
    })
    refit()
    fitOnStage(stage, boxes, refit)
    const again = [...boxes.map((box) => box.maths()), words()]
    if (`${again}` !== `${end}`) faults.push(`${again} and not ${end}: ${JSON.stringify(stage)}`)
  }
  expect(faults.slice(0, 5)).toEqual([])
  expect(cut / count, 'stages with maths that is wider than its box, and could be smaller').toBeLessThan(0.001)
})

test('a stage that goes away from its size by itself gets one more fit, and then it rests', () => {
  const stage = {
    width: 1180,
    height: 560,
    other: 1,
    all: [
      { look: 'lines', wide: 24, high: 4, number: 2, words: 1 },
      { look: 'board', wide: 6, high: 3, number: 2, words: 1 },
    ],
  } satisfies Stage
  const { boxes, refit, refits, words, move } = model(stage)
  fitOnStage(stage, boxes, refit)
  const [end, first] = [words(), refits()]
  for (let i = 0; i < 20; i++) {
    move(end - 1)
    fitOnStage(stage, boxes, refit)
  }
  expect(refits()).toBeLessThanOrEqual(first + 5)
})

test('an equation that is drawn again has no size of ours, and it fits each time', () => {
  const stage = {
    width: 940,
    height: 600,
    other: 1,
    all: [{ look: 'lines', wide: 45, high: 4, number: 2, words: 1 }],
  } satisfies Stage
  const { boxes, fits, refit } = model(stage)
  fitOnStage(stage, boxes, refit)
  const end = fits[0]!
  expect(end).toBeGreaterThan(0)
  for (const time of [1, 2, 3]) {
    fits[0] = 0 // the box is a new one
    refit()
    fitOnStage(stage, boxes, refit)
    expect(fits[0], `drawing ${time}`).toBe(end)
  }
})

test('a wider window and a new look fit again', () => {
  const stage: Stage = {
    width: 940,
    height: 600,
    other: 1,
    all: [{ look: 'lines', wide: 24, high: 4, number: 2, words: 1 }],
  }
  const small = model(stage)
  fitOnStage(stage, small.boxes, small.refit)
  const large = model({ ...stage, width: 1770, height: 850 })
  large.fits[0] = small.fits[0]! // the maths keeps its size in px
  fitOnStage(stage, large.boxes, large.refit)
  expect(large.fits[0] || Infinity).toBeGreaterThan(small.fits[0]!)
  const other = model({ ...stage, all: [{ ...stage.all[0]!, look: 'board' }] })
  fitOnStage(stage, other.boxes, other.refit)
  expect(other.refits()).toBeGreaterThan(0)
})
