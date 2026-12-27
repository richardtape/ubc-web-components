// readNumber and writeNumber: a number as a person types it. The page and the server share them, so a wrong reading marks a right answer as wrong.
import { expect, test } from '@playwright/test'
import { open } from './open.ts'
import { readNumber, writeNumber } from '../src/number.ts'

const unclear = { problem: 'unclear' } as const
const not = { problem: 'not a number' } as const

const table: [string | number | 'unclear', string[]][] = [
  [0.5, ['0.5', '0,5', ',5', '.5', ' 0.5 ', '00,5', ',500', '0,500', '0.500', '+,5']],
  [-0.5, ['-,5', '−.5']],
  [3.14, ['3,14', '3.14']],
  [0.125, ['0,125', '0.125']],
  [-0.125, ['-0,125', '−0,125']],
  [1, ['1.000', '1,00', '1', '01', '1,0000']],
  [1.2345, ['1,2345']],
  [1234.567, ['1234,567', '1 234,567', '1.234,567', '1,234.567']],
  [
    1000,
    [
      '1 000',
      '1\u00a0000',
      '1\u202f000',
      '1000',
      '1,000.0',
      '1.000,0',
      '1.000,000',
      '10^3',
      '10³',
      '10⁺³',
      '10^+3',
      '\t1000\n',
      '1\u2009000',
    ],
  ],
  [-1000, ['-10^3', '−10³', '-1 000']],
  [1234.5, ['1,234.5', '1.234,5', '1 234,5', '1 234.5']],
  [1234567, ['1,234,567', '1.234.567', '1 234 567', '1\u00a0234\u202f567']],
  [1234567.8, ['1,234,567.8', '1.234.567,8']],
  [
    3e8,
    [
      '3e8',
      '3E8',
      '3e+8',
      '3e08',
      '3 x 10^8',
      '3 X 10^8',
      '3x10^8',
      '3×10^8',
      '3·10⁸',
      '3⋅10^8',
      '3*10^8',
      '3 × 10⁸',
      '3\u00a0×\u00a010⁸',
      '3 × 10 ^ 8',
      '3 × 10^ 8',
      '3 × 10 ^8',
      '3\u2009×\u200910⁸',
      '300 000 000',
      '300,000,000',
    ],
  ],
  [3.98e-19, ['3,98 × 10⁻¹⁹', '3.98e-19', '3.98e−19', '3.98 x 10^−19', '3.98 x 10^-19']],
  [-4, ['-4', '−4', '–4', '\u20114']],
  // Phones and word processors write an en dash for a minus.
  [-3e-8, ['–3e–8', '-3 × 10^–8', '–3 × 10 ^ –8']],
  [4, ['+4', '4', '004']],
  [1e-19, ['10^-19', '10⁻¹⁹', '10^–19', '10 ^ -19', '10^\u201119']],
  [1, ['10^0', '10⁰']],
  [125, ['0,125e3']],
  // Spaces around a short number do not count. 100 characters are not too long.
  [5, [`${' '.repeat(101)}5${' '.repeat(101)}`]],
  [1e99, [`1${'0'.repeat(99)}`]],
  [0, ['0', '0,000', '0.0', '0e999', '0 × 10⁸']],
  // A comma and three digits can be a thousand or a decimal. So can they before a power of ten.
  [
    'unclear',
    [
      '1,000',
      '3,142',
      '12,500',
      '-1,000',
      '+1,000',
      '100,000',
      '01,000',
      '00,125',
      '12,500e3',
      '100,000 × 10³',
      '01,602e3',
      '1,602e-19',
      '1,602 × 10⁻¹⁹',
      '6,022 x 10^23',
      '1,500e3',
      '1,000 × 10^6',
      '-1,602e3',
    ],
  ],
]

const notNumbers = [
  // The brief.
  '1/2',
  '5 km',
  'five',
  '',
  '1..2',
  '1,2,3',
  '12 34',
  '1e999',
  'NaN',
  'Infinity',
  '0x10',
  // Too big or too small for the computer. 0 would be a wrong reading.
  '-1e999',
  '10^999',
  '1e-999',
  '10⁻⁹⁹⁹',
  // Separators that do not fit.
  '5.',
  '5,',
  '.',
  ',',
  '1.000.5',
  '1,234,56',
  '1,23,456',
  '01,234,567',
  '0 125',
  '0,123,456',
  '1.234,567,8',
  '1,234 567',
  '1 234,567,890',
  '1 00',
  '1  000',
  '3.141 592',
  '1\n000',
  '1\t000',
  "1'000",
  '1_000',
  '1.234.5',
  // Signs.
  '-',
  '+',
  '- 4',
  '--4',
  '+-4',
  '±4',
  '—4',
  '3 × 10^—8',
  '– 4',
  '4-',
  '4–',
  '4–5',
  // Powers that are not the form of the table.
  'e8',
  '3e',
  '3 e8',
  '3e 8',
  '3e8.5',
  '3e⁸',
  '3e5 × 10^2',
  '3 × 10',
  '× 10^8',
  '3 x 10 8',
  '3x108',
  '3 ^ 8',
  '3 × 10 ^ ^ 8',
  '10 ^ ⁸',
  '3 10^8',
  '3.10^8',
  '3•10^8',
  '3 × 10**8',
  '3 × 10^',
  '3 × 10^⁸',
  '10⁸8',
  '310⁸',
  '3⁸',
  '5²',
  '2^10',
  '100^2',
  '3 × 10⁻',
  '3 × 10^8 m',
  // Words and signs of other things.
  '5%',
  '$5',
  '(4)',
  '4 4',
  '1+1',
  '=4',
  '٤',
  '４',
  '1'.repeat(101),
]

const all: [string, ReturnType<typeof readNumber>][] = [
  ...table.flatMap(([as, words]) =>
    words.map((word): [string, ReturnType<typeof readNumber>] => [
      word,
      typeof as === 'number' ? { number: as } : unclear,
    ]),
  ),
  ...notNumbers.map((word): [string, typeof not] => [word, not]),
]

test('reads each typed form, or says why not', () => {
  expect(all.map(([word]) => [word, readNumber(word)])).toEqual(all)
})

const written: [string, string | undefined][] = [
  ['3e8', '3 × 10⁸'],
  ['3E+08', '3 × 10⁸'],
  ['3.98e-19', '3.98 × 10⁻¹⁹'],
  ['3,5x10^2', '3,5 × 10²'],
  ['3*10⁸', '3 × 10⁸'],
  ['-3e−8', '−3 × 10⁻⁸'],
  ['1 000e3', '1 000 × 10³'],
  ['10^3', '10³'],
  ['1e0', '1 × 10⁰'],
  ['3 × 10 ^ 8', '3 × 10⁸'],
  ['3 × 10^–8', '3 × 10⁻⁸'],
  ['1e-0', '1 × 10⁰'],
  ['1e-008', '1 × 10⁻⁸'],
  ['1e+008', '1 × 10⁸'],
  ['1e-00', '1 × 10⁰'],
  ['0e1000000000000000000000000', `0 × 10¹${'⁰'.repeat(24)}`],
  // Only the kind of space differs, so there is nothing new to show.
  ['3\u00a0×\u00a010⁸', undefined],
  ['3\u202f×\u200910⁸', undefined],
  ['19.6', undefined],
  ['3 × 10⁸', undefined],
  [' 3 × 10⁸ ', undefined],
  ['10³', undefined],
  ['1,000', undefined],
  ['-4', undefined],
  ['five', undefined],
  ['', undefined],
  ['12,500e3', undefined],
  ['1,602e-19', undefined],
  ['1e999', undefined],
]

test('minus zero is zero', () => {
  for (const word of ['-0', '−0', '–0', '-0,0']) expect(readNumber(word).number === 0, word).toBe(true)
})

test('writes a power of ten as people write it', () => {
  expect(written.map(([word]) => [word, writeNumber(word)])).toEqual(written)
})

test('a very long string takes no time', () => {
  for (const long of ['1', ' ', '1 ', '1,000', 'x']
    .map((part) => part.repeat(100_000).slice(0, 100_000))
    .concat(`1${' '.repeat(100_000)}x`)) {
    const from = performance.now()
    readNumber(long)
    writeNumber(long)
    expect(performance.now() - from).toBeLessThan(50)
  }
})

// The tests above run in Node. Each engine of a browser has its own regular expressions, so ask it too.
test('a browser reads and writes the same', async ({ page }) => {
  await open(page, 'tests/base/index.html')
  const got = await page.evaluate(
    async ([typed, powers]) => {
      const path = '/src/number.ts'
      const number: typeof import('../src/number.ts') = await import(path)
      return [
        typed.map((word) => number.readNumber(word)),
        powers.map((word) => number.writeNumber(word) ?? null),
      ] as const
    },
    [all.map(([word]) => word), written.map(([word]) => word)] as const,
  )
  expect(got).toEqual([all.map(([, reading]) => reading), written.map(([, words]) => words ?? null)])
})

test('a server imports readNumber from the package', async () => {
  const path = '../dist/node.js'
  const server = await import(path)
  expect(server.readNumber('3,14')).toEqual({ number: 3.14 })
})
