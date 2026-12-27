// The sums of ubc-plot: quartiles, bins and ticks. A student compares these numbers with a textbook.
import { expect, test } from '@playwright/test'
import { binsOfEach, binWords, countIn, edgesOf, five, sumOf, ticks } from '../src/plot/sums.ts'

const binsOf = (values: number[], count?: number) => countIn(values, edgesOf(values, count))
const counts = (values: number[], count?: number) => binsOf(values, count).map((bin) => bin.count)

test('the five numbers, by linear interpolation at (n - 1) * p', () => {
  expect(five([1, 2, 3, 4])).toEqual([1, 1.75, 2.5, 3.25, 4])
  // n = 6, so the places are 1.25, 2.5 and 3.75. 15 + 0.25 × 21 = 20.25. 36 + 0.5 × 3 = 37.5. 39 + 0.75 × 1 = 39.75.
  expect(five([7, 15, 36, 39, 40, 41])).toEqual([7, 20.25, 37.5, 39.75, 41])
  // Out of order. In order it is 1 to 9, and the places 2, 4 and 6 hold 3, 5 and 7.
  expect(five([9, 1, 8, 2, 7, 3, 6, 4, 5])).toEqual([1, 3, 5, 7, 9])
  // In order: -2.5, 0.5, 4, 10. Places 0.75, 1.5, 2.25. -2.5 + 0.75 × 3 = -0.25. 0.5 + 0.5 × 3.5 = 2.25. 4 + 0.25 × 6 = 5.5.
  expect(five([-2.5, 10, 0.5, 4])).toEqual([-2.5, -0.25, 2.25, 5.5, 10])
  expect(five([0.1, 0.2])[2]).toBe(0.15) // and not 0.15000000000000002
  expect(five([-8])).toEqual([-8, -8, -8, -8, -8])
  const values = [3, 1, 2]
  five(values)
  expect(values).toEqual([3, 1, 2])
})

test('a bin has its lower edge and not its upper one, and the last has both', () => {
  expect(binsOf([0, 5, 10], 2)).toEqual([
    { from: 0, to: 5, count: 1 },
    { from: 5, to: 10, count: 2 },
  ])
  expect(countIn([1, 2, 3], [1, 2, 3])).toEqual([
    { from: 1, to: 2, count: 1 },
    { from: 2, to: 3, count: 2 },
  ])
})

test('with no count, marks from 40 to 100 get edges at tens', () => {
  // 10 values: Sturges wants ceil(log2 10) + 1 = 5 bins, so a step near 12, which is 10.
  const marks = [40, 55, 62, 68, 71, 74, 77, 80, 85, 100]
  expect(edgesOf(marks)).toEqual([40, 50, 60, 70, 80, 90, 100])
  expect(counts(marks)).toEqual([1, 1, 2, 3, 2, 1])
})

test('an edge has no floating-point error', () => {
  expect(edgesOf([0, 1], 10)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1])
  expect(counts([0, 0.3, 1], 10)).toEqual([1, 0, 0, 1, 0, 0, 0, 0, 0, 1])
  expect(edgesOf([0.3, 0.4, 0.5, 0.7])).toEqual([0.3, 0.4, 0.5, 0.6, 0.7])
})

test('a value with a floating-point error is in the bin that a person expects', () => {
  // 0.1 + 0.2 is a little over 0.3, and 0.1 + 0.7 is a little under 0.8.
  expect(counts([0.1, 0.2, 0.1 + 0.2])).toEqual([1, 0, 1, 1])
  for (const [lowest, highest] of [
    [0.1 + 0.7, 1.4],
    [0.2, 0.1 + 0.2],
  ] as const)
    expect(counts([lowest, highest], 2)).toEqual([1, 1])
  expect(counts([0.6, 0.1 + 0.7, 1], 2)).toEqual([1, 2])
})

test('one value, equal values, only negative values and no values', () => {
  expect(binsOf([7])).toEqual([{ from: 6.5, to: 7.5, count: 1 }])
  expect(binsOf([-3, -3, -3], 4)).toEqual([{ from: -3.5, to: -2.5, count: 3 }])
  // 4 values: 3 bins wanted, so a step near 6.67, which is 5.
  expect(edgesOf([-30, -22, -11, -10])).toEqual([-30, -25, -20, -15, -10])
  expect(counts([-30, -22, -11, -10])).toEqual([1, 1, 0, 2])
  expect(edgesOf([])).toEqual([])
  expect(binsOf([], 3)).toEqual([])
  expect(edgesOf([0, 10], 0)).toEqual(edgesOf([0, 10]))
})

test('whole numbers have a bin for each number, when they are few', () => {
  const bars = (values: number[], count?: number) =>
    sumOf(binsOfEach([{ values }], count)).map((bin, i, { length }) => [binWords(bin, i === length - 1), bin.count])
  // 30 rolls of a die, five of each face.
  const die = Array.from({ length: 30 }, (_, i) => (i % 6) + 1)
  expect(bars(die)).toEqual([
    ['1', 5],
    ['2', 5],
    ['3', 5],
    ['4', 5],
    ['5', 5],
    ['6', 5],
  ])
  expect(bars(die, 2)).toEqual([
    ['1 to under 3.5', 15],
    ['3.5 to 6', 15],
  ])
  expect(bars([0, 1, 1, 3])).toEqual([
    ['0', 1],
    ['1', 2],
    ['2', 0],
    ['3', 1],
  ])
  // The groups share the bars. A number that is not whole, in one of them, brings back the rule for edges.
  expect(binsOfEach([{ values: [1, 2] }, { values: [4] }]).map((bins) => bins.map(({ count }) => count))).toEqual([
    [1, 1, 0, 0],
    [0, 0, 0, 1],
  ])
  expect(bars([1, 2, 2.5])[0]![0]).toContain('under')
  // From 0 to 19 there are 20 places, and from 0 to 20 there are 21.
  expect(bars([0, 19])).toHaveLength(20)
  expect(bars([0, 20])[0]![0]).toContain('under')
})

test('a count makes at most 100 bins', () => {
  for (const count of [101, 100_000, Infinity]) expect(edgesOf([0, 1], count), String(count)).toHaveLength(101)
})

test('ticks are at steps of 1, 2 or 5', () => {
  expect(ticks(-16, 20, 5)).toEqual([-10, 0, 10, 20])
  expect(ticks(0, 0.5, 6)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5])
  expect(ticks(0, 100, 6)).toEqual([0, 20, 40, 60, 80, 100])
  expect(ticks(-35, -5, 4)).toEqual([-30, -20, -10])
  // A step of 50 has only 1950 here, so the step is 20.
  expect(ticks(1901, 1990, 5)).toEqual([1920, 1940, 1960, 1980])
  expect(ticks(3, 3, 5)).toEqual([3])
  expect(ticks(0.3, 0.1 + 0.2, 5)).toHaveLength(1)
})
