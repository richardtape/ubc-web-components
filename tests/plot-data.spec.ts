// What ubc-plot reads: a table that is inside it, or the data of a script.
import { expect, test, type Page } from '@playwright/test'
import { fromData } from '../src/plot/data.ts'
import { open } from './open.ts'

type Data = typeof import('../src/plot/data.ts')
type Kind = import('../src/plot/data.ts').Kind
declare global {
  interface Window {
    plot: Data
  }
}

test.beforeEach(async ({ page }) => {
  await open(page, 'tests/base/index.html')
  await page.evaluate(async () => {
    const path = '/src/plot/data.ts'
    window.plot = await import(path)
  })
})

const table = (
  head: string[],
  rows: string[][],
) => `<thead><tr>${head.map((words) => `<th scope="col">${words}</th>`).join('')}</tr></thead>
  <tbody>${rows.map(([first, ...others]) => `<tr>${first!.startsWith('<t') ? first : `<th scope="row">${first}</th>`}${others.map((words) => (words.startsWith('<td') ? words : `<td>${words}</td>`)).join('')}</tr>`).join('')}</tbody>`
const read = (page: Page, html: string, kind: Kind) =>
  page.evaluate(
    ([html, kind]) => {
      const made = document.createElement('table')
      made.innerHTML = html
      document.body.append(made)
      const found = window.plot.fromTable(made, kind as Kind)
      made.remove()
      return found
    },
    [html, kind] as const,
  )

/** Each point as [x, y]. */
const pairs = (found: unknown) =>
  (found as import('../src/plot/data.ts').Plotted).series.map(({ points }) => points.map(({ x, y }) => [x, y]))

test('a line with words: a place for each row, and a gap for an empty cell', async ({ page }) => {
  const found = await read(
    page,
    table(
      ['Month', 'Vancouver', '<span lang="fr">Québec</span>'],
      [
        ['Jan', '4', '−16'],
        ['Feb', '', '-12'],
        ['Jan', '<td hidden>9</td><td>6</td>', '1,234.5'],
      ],
    ),
    'line',
  )
  expect(found).toEqual({
    x: 'word',
    words: ['Jan', 'Feb', 'Jan'],
    series: [
      {
        name: 'Vancouver',
        points: [
          { x: 0, y: 4 },
          { x: 1, y: null },
          { x: 2, y: 6 },
        ],
      },
      {
        name: 'Québec',
        points: [
          { x: 0, y: -16 },
          { x: 1, y: -12 },
          { x: 2, y: 1234.5 },
        ],
      },
    ],
  })
})

test('a line with dates or numbers is in the order of x', async ({ page }) => {
  const dates = await read(
    page,
    table(
      ['Month', 'Rain'],
      [
        ['2026-03', '3'],
        ['2026-01', '1'],
        ['2026-02', ''],
      ],
    ),
    'line',
  )
  expect(dates).toMatchObject({ x: 'date', words: [] })
  expect(pairs(dates)).toEqual([
    [
      [Date.UTC(2026, 0), 1],
      [Date.UTC(2026, 1), null],
      [Date.UTC(2026, 2), 3],
    ],
  ])
  const numbers = await read(
    page,
    table(
      ['Year', 'Count'],
      [
        ['2025', '2'],
        ['2024', '1'],
      ],
    ),
    'line',
  )
  expect(numbers).toMatchObject({ x: 'number' })
  expect(pairs(numbers)).toEqual([
    [
      [2024, 1],
      [2025, 2],
    ],
  ])
  // A time is read as it is written, without its zone. A day that the month does not have is not a date.
  const times = await read(
    page,
    table(
      ['Time', 'T'],
      [
        ['2026-03-02T18:55-08:00', '1'],
        ['2026-03-02 19:00', '2'],
      ],
    ),
    'line',
  )
  expect(pairs(times)).toEqual([
    [
      [Date.UTC(2026, 2, 2, 18, 55), 1],
      [Date.UTC(2026, 2, 2, 19), 2],
    ],
  ])
  expect(await read(page, table(['Day', 'T'], [['2026-02-31', '1']]), 'line')).toMatchObject({
    x: 'word',
    words: ['2026-02-31'],
  })
  // A raised mark of a note does not make 2024 into 20241. A raised "st" is a word.
  for (const kind of ['line', 'scatter'] as const) {
    expect(
      await read(
        page,
        table(
          ['Year', 'T'],
          [
            ['2023', '1'],
            ['2024<sup>1</sup>', '1'],
          ],
        ),
        kind,
      ),
      kind,
    ).toMatch(/^row 2, "Year" has a raised mark/)
  }
  expect(await read(page, table(['Day', 'T'], [['June 1<sup>st</sup>', '1']]), 'line')).toMatchObject({
    words: ['June 1st'],
  })
})

test('a scatter: a series for each column, or a series for each word of the last one', async ({ page }) => {
  const columns = await read(
    page,
    table(
      ['Hours', 'Quiz', 'Exam'],
      [
        ['<td>1</td>', '50', '60'],
        ['<td>2</td>', '', '70'],
      ],
    ),
    'scatter',
  )
  expect(columns).toMatchObject({ series: [{ name: 'Quiz' }, { name: 'Exam' }] })
  expect(pairs(columns)).toEqual([
    [[1, 50]],
    [
      [1, 60],
      [2, 70],
    ],
  ])
  const named = await read(
    page,
    table(
      ['Hours', 'Mark', 'Section'],
      [
        ['<td>1</td>', '50', 'A'],
        ['<td>2</td>', '60', 'B'],
        ['<td>3</td>', '70', 'A'],
      ],
    ),
    'scatter',
  )
  expect(named).toMatchObject({ x: 'number', series: [{ name: 'A' }, { name: 'B' }] })
  expect(pairs(named)).toEqual([
    [
      [1, 50],
      [3, 70],
    ],
    [[2, 60]],
  ])
})

test('a histogram with ranges has the counts that the table gives', async ({ page }) => {
  const found = await read(
    page,
    table(
      ['Mark', 'Class'],
      [
        ['40 to 49', '2'],
        ['50-59', '5'],
        ['60–69', ''],
        ['70 – 80', '1'],
      ],
    ),
    'histogram',
  )
  expect(found).toEqual({
    x: 'number',
    words: [],
    series: [
      {
        name: 'Class',
        points: [],
        bins: [
          { from: 40, to: 50, count: 2 },
          { from: 50, to: 60, count: 5 },
          { from: 70, to: 80, count: 1 },
        ],
      },
    ],
  })
})

test('the edges of ready bins come from the gap between the ranges', async ({ page }) => {
  for (const [ranges, edges] of [
    [
      ['40-49', '50-59'],
      [
        [40, 50],
        [50, 60],
      ],
    ],
    [
      ['40-50', '50-60'],
      [
        [40, 50],
        [50, 60],
      ],
    ],
    [
      ['40-49', '70-79'],
      [
        [40, 50],
        [70, 80],
      ],
    ],
    [
      ['85-89', '90-100'],
      [
        [85, 90],
        [90, 100],
      ],
    ],
    [
      ['1,000-1,999', '2,000–2,999'],
      [
        [1000, 2000],
        [2000, 3000],
      ],
    ],
    [
      ['40%-49%', '50 to 59 %'],
      [
        [40, 50],
        [50, 60],
      ],
    ],
    [
      ['0.0-0.4', '0.5-0.9'],
      [
        [0, 0.5],
        [0.5, 1],
      ],
    ],
    [
      ['80-84 (A-)', 'A (85-89)', '90-100 marks'],
      [
        [80, 85],
        [85, 90],
        [90, 100],
      ],
    ],
  ] as const) {
    const found = (await read(
      page,
      table(
        ['Mark', 'Class'],
        ranges.map((range) => [range, '1']),
      ),
      'histogram',
    )) as import('../src/plot/data.ts').Plotted
    expect(
      found.series[0]!.bins!.map(({ from, to }) => [from, to]),
      ranges.join(),
    ).toEqual(edges)
  }
  expect(
    await read(
      page,
      table(
        ['Mark', 'Class'],
        [
          ['40-50', '1'],
          ['45-60', '1'],
        ],
      ),
      'histogram',
    ),
  ).toMatch(/^row 2: the ranges/)
})

test('a table of ranges with a heading that is not one is a fault, and not raw values', async ({ page }) => {
  for (const words of [
    'Under 50',
    'Below 50',
    'Over 90',
    '90+',
    '90 and above',
    '&lt;50',
    '> 90',
    '≥90',
    '59-50',
    '50-59<sup>1</sup>',
    'Absent',
    '50-59 or 60-69',
    '1,5-2,5',
    'F (under 40)',
  ]) {
    expect(
      await read(
        page,
        table(
          ['Mark', 'Class'],
          [
            ['40-49', '2'],
            [words, '3'],
          ],
        ),
        'histogram',
      ),
      words,
    ).toMatch(/^row 2 is ".+"\. Write a range with two ends, such as "0-49"\.$/)
  }
  expect(await read(page, table(['Mark', 'Class'], [['Under 50', '2']]), 'histogram')).toMatch(/^row 1 is "Under 50"/)
  // The counts of siblings would look like values.
  expect(
    await read(
      page,
      table(
        ['Siblings', 'Students'],
        [
          ['0', '12'],
          ['1', '30'],
          ['2', '9'],
        ],
      ),
      'histogram',
    ),
  ).toBe('Write a range in each row, such as "2-2".')
})

test('raw values are in columns, without the names of people and the empty cells', async ({ page }) => {
  const html = table(
    ['Student', 'Quiz', 'Exam'],
    [
      ['Ada', '7', '−2'],
      ['Bo', '', '9'],
    ],
  )
  for (const kind of ['histogram', 'box'] as const) {
    expect(await read(page, html, kind)).toEqual({
      x: 'number',
      words: [],
      series: [
        { name: 'Quiz', points: [], values: [7] },
        { name: 'Exam', points: [], values: [-2, 9] },
      ],
    })
  }
  // Months in row headings are not ranges.
  expect(await read(page, table(['Month', 'Rain'], [['2026-01', '3']]), 'histogram')).toMatchObject({
    series: [{ values: [3] }],
  })
})

test('a box with five columns from low to high has a series for each row', async ({ page }) => {
  const head = ['Group', 'Lowest', 'Q1', 'Median', 'Q3', 'Highest']
  expect(
    await read(
      page,
      table(head, [
        ['A', '1', '2', '3', '4', '5'],
        ['B', '-9', '-7', '-7', '-2', '0'],
      ]),
      'box',
    ),
  ).toMatchObject({
    series: [
      { name: 'A', five: [1, 2, 3, 4, 5] },
      { name: 'B', five: [-9, -7, -7, -2, 0] },
    ],
  })
  for (const last of [
    ['1', '2', '5', '4', '6'],
    ['1', '2', '', '4', '5'],
    ['1', '2', '3,5', '4', '5'],
  ]) {
    expect(
      await read(
        page,
        table(head, [
          ['A', '1', '2', '3', '4', '5'],
          ['B', '1', '2', '3', '4', '5'],
          ['C', ...last],
        ]),
        'box',
      ),
      last.join(),
    ).toMatch(/^row 3, "C", is not five numbers from low to high\.$/)
  }
  for (const last of [
    ['1', '2', '5', '4', '6'],
    ['1', '2', '', '4', '5'],
  ]) {
    expect(
      await read(
        page,
        table(head, [
          ['A', '1', '2', '3', '4', '5'],
          ['B', ...last],
        ]),
        'box',
      ),
      last.join(),
    ).toMatch(/^row 2, "B", is not five numbers/)
  }
  expect(await read(page, table(head, [['A', '5', '2', '3', '4', '1']]), 'box')).toMatchObject({
    series: [{ name: 'Lowest', values: [5] }, {}, {}, {}, {}],
  })
})

test('a table with no rows has no points', async ({ page }) => {
  for (const kind of ['line', 'scatter', 'histogram', 'box'] as const) {
    const found = (await read(page, table(['X', 'Y'], []), kind)) as import('../src/plot/data.ts').Plotted
    expect(
      found.series.flatMap((each) => [...each.points, ...(each.values ?? []), ...(each.bins ?? [])]),
      kind,
    ).toEqual([])
  }
})

test('merged cells are a fault for each kind, in the head and in the body', async ({ page }) => {
  const head = '<thead><tr><th>Week</th><th>Vancouver</th><th>Winnipeg</th></tr></thead>'
  const row = '<tr><th scope="row">1</th><td>2</td><td>3</td></tr>'
  for (const html of [
    `<thead><tr><th rowspan="2">Week</th><th colspan="2">Rain</th></tr><tr><th>Vancouver</th><th>Winnipeg</th></tr></thead><tbody>${row}</tbody>`,
    `${head}<tbody>${row}<tr><th scope="row">2</th><td colspan="2">4</td></tr></tbody>`,
  ])
    for (const kind of ['line', 'scatter', 'histogram', 'box'] as const)
      expect(await read(page, html, kind), kind).toBe('Write one row of headings, with no merged cells.')
  // Some editors write these on each cell. They merge nothing.
  // A line for the source in the foot holds no data.
  expect(
    await read(
      page,
      `${head}<tbody>${row}</tbody><tfoot><tr><td colspan="3">Source: the weather station</td></tr></tfoot>`,
      'line',
    ),
  ).toMatchObject({ series: [{ name: 'Vancouver' }, { name: 'Winnipeg' }] })
  expect(
    await read(page, `${head.replace('<th>', '<th colspan="1" rowspan="1">')}<tbody>${row}</tbody>`, 'line'),
  ).toMatchObject({ series: [{ name: 'Vancouver' }, { name: 'Winnipeg' }] })
})

test('a row with only empty cells is left out, and the others keep their numbers', async ({ page }) => {
  expect(
    await read(
      page,
      table(
        ['Year', 'Count'],
        [
          ['2024', '1'],
          ['2025', '2'],
          ['', ''],
        ],
      ),
      'line',
    ),
  ).toMatchObject({
    x: 'number',
    series: [
      {
        points: [
          { x: 2024, y: 1 },
          { x: 2025, y: 2 },
        ],
      },
    ],
  })
  expect(
    await read(
      page,
      table(
        ['Year', 'Count'],
        [
          ['2024', '1'],
          ['', ''],
          ['2025', 'two'],
        ],
      ),
      'line',
    ),
  ).toMatch(/^row 3, "Count" is "two"/)
})

test('one x that is not like most of the others is a fault, and does not make words of them all', async ({ page }) => {
  const line = (xs: string[]) => fromData({ series: [{ name: 'Air', points: xs.map((x) => [x, 1]) }] }, 'line')
  expect(line(['2026-01-05', '2026-01-12', 'Jan 19', '2026-02-02'])).toBe(
    'series "Air", point 3 has the x "Jan 19", and most of the others are dates.',
  )
  expect(line(['1', '2', 'Final', 'Late', '3'])).toBe(
    'series "Air", point 3 has the x "Final", and most of the others are numbers.',
  )
  expect(line(['2026-01-05', '2026-01-12', 'Jan 19', 'Jan 26'])).toMatchObject({ x: 'word' })
  expect(
    await read(
      page,
      table(
        ['Day', 'T'],
        [
          ['2026-01-05', '1'],
          ['', ''],
          ['Jan 12', '1'],
          ['2026-01-19', '1'],
        ],
      ),
      'line',
    ),
  ).toBe('row 3 is "Jan 12", and most of the others are dates.')
})

test('a cell that is not one number is a fault, with its row and column', async ({ page }) => {
  for (const words of ['1,5', '12 °C', 'none', 'NaN', '70<sup>1</sup>']) {
    for (const kind of ['line', 'histogram', 'box'] as const) {
      expect(
        await read(
          page,
          table(
            ['Month', 'Winnipeg'],
            [
              ['Jan', '1'],
              ['Feb', words],
            ],
          ),
          kind,
        ),
        words,
      ).toMatch(/^row 2, "Winnipeg" is ".+", which is not a number\.$/)
    }
  }
  expect(await read(page, table(['Name', 'Mark'], [['<td>Ada</td>', '50']]), 'scatter')).toMatch(
    /^row 1, "Name" is "Ada"/,
  )
  expect(
    await read(
      page,
      table(
        ['Mark', 'Class'],
        [
          ['50-59', '2'],
          ['40-49', '5'],
        ],
      ),
      'histogram',
    ),
  ).toMatch(/^row 2/)
  expect(((await read(page, table(['Month', 'V'], [['Jan', 'x'.repeat(500)]]), 'line')) as string).length).toBeLessThan(
    150,
  )
})

test.describe('data', () => {
  const give = (page: Page, data: string, kind: Kind) =>
    page.evaluate(([data, kind]) => window.plot.fromData(new Function(`return ${data}`)(), kind as Kind), [
      data,
      kind,
    ] as const)

  test('has words in the order given, each once', async ({ page }) => {
    expect(
      await give(
        page,
        `{ series: [{ name: 'A', points: [['Mon', '3'], ['Tue', null]] }, { name: 'B', lang: 'fr', points: [['Tue', -2.5], ['Wed', '-2.5']] }] }`,
        'line',
      ),
    ).toEqual({
      x: 'word',
      words: ['Mon', 'Tue', 'Wed'],
      series: [
        {
          name: 'A',
          points: [
            { x: 0, y: 3 },
            { x: 1, y: null },
          ],
        },
        {
          name: 'B',
          lang: 'fr',
          points: [
            { x: 1, y: -2.5 },
            { x: 2, y: -2.5 },
          ],
        },
      ],
    })
  })

  test('puts a new word after the one before it in its series', async ({ page }) => {
    expect(
      await give(
        page,
        `{ series: [{ name: 'A', points: [['Mon', 1], ['Wed', 3]] }, { name: 'B', points: [['Mon', 1], ['Tue', 2], ['Wed', 3]] }] }`,
        'line',
      ),
    ).toMatchObject({ words: ['Mon', 'Tue', 'Wed'] })
    // The first words of a series are new, so they go before the next word that is known.
    expect(
      await give(
        page,
        `{ series: [{ name: 'A', points: [['Feb', 2], ['Mar', 3]] }, { name: 'B', points: [['Jan', 1], ['Feb', 2], ['Mar', 3]] }] }`,
        'line',
      ),
    ).toMatchObject({ words: ['Jan', 'Feb', 'Mar'] })
  })

  test('has dates and numbers in the order of x for a line, and leaves out a gap in a scatter', async ({ page }) => {
    const dates = await give(
      page,
      `{ series: [{ name: 'A', points: [['2026-02-01', 2], ['2026-01-01', 1]] }] }`,
      'line',
    )
    expect(dates).toMatchObject({ x: 'date' })
    expect(pairs(dates)).toEqual([
      [
        [Date.UTC(2026, 0), 1],
        [Date.UTC(2026, 1), 2],
      ],
    ])
    expect(pairs(await give(page, `{ series: [{ name: 'A', points: [[2, 1], [1, null]] }] }`, 'scatter'))).toEqual([
      [[2, 1]],
    ])
  })

  test('gives a copy of the values', async ({ page }) => {
    expect(
      await page.evaluate(() => {
        const values = [3, '4', null]
        const found = window.plot.fromData({ series: [{ name: 'A', values }] }, 'box')
        values[0] = 100
        return found
      }),
    ).toEqual({ x: 'number', words: [], series: [{ name: 'A', points: [], values: [3, 4] }] })
  })

  test('that is wrong is a fault that names the series and the place, and never an error', async ({ page }) => {
    for (const y of ['NaN', 'Infinity', 'undefined', `''`, `'1,5'`, 'true', '{}']) {
      expect(await give(page, `{ series: [{ name: 'A', points: [[1, 2], [2, ${y}]] }] }`, 'line'), y).toMatch(
        /^series "A", point 2 .*not a number/,
      )
      expect(await give(page, `{ series: [{ name: 'A', values: [2, ${y}] }] }`, 'histogram'), y).toMatch(
        /^series "A", value 2 .*not a number/,
      )
    }
    expect(await give(page, `{ series: [{ name: 'A', points: [['Ada', 2]] }] }`, 'scatter')).toMatch(
      /^series "A", point 1/,
    )
    for (const data of [
      'undefined',
      '7',
      '{}',
      '{ series: [null] }',
      `{ series: [{ name: 'A' }] }`,
      `{ series: [{ name: 'A', points: [3] }] }`,
      `{ series: [{ name: 'A', points: [[null, 3]] }] }`,
      '{ get series() { throw new Error() } }',
    ]) {
      for (const kind of ['line', 'box'] as const) expect(typeof (await give(page, data, kind)), data).toBe('string')
    }
    expect(await give(page, '{ series: [] }', 'line')).toMatchObject({ series: [] })
  })
})
