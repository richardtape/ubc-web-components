// ubc-plot in the layout plain: the picture, the words around it, its tip, and its numbers as a table.
import { expect, test, type Page } from '@playwright/test'
import { adjust, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const example = (name: string) => `examples/plot/${name}.html`
const [line, scatter, histogram, box, live] = ['smallest', 'scatter', 'histogram', 'box', 'live'].map(example) as [
  string,
  string,
  string,
  string,
  string,
]
const long = 'Vancouver International Airport'

checkExamples([line, scatter, histogram, example('dice'), box])

type Settings = { data?: unknown; html?: string; [attribute: string]: unknown }
/** Puts one new plot in the page. `data` is the property, `html` is what is inside, and the rest are attributes. */
async function plot(page: Page, { data, html = '', ...attributes }: Settings, width = 1000) {
  if (!page.url().includes('/plot/')) await visit(page, line, width)
  await page.setViewportSize({ width, height: 900 })
  await page.evaluate(
    ([data, html, attributes]) => {
      const made = document.createElement('ubc-plot')
      for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, String(value))
      made.innerHTML = html
      if (data) Object.assign(made, { data })
      document.querySelector('ubc-plot')!.replaceWith(made)
    },
    [data, html, attributes] as const,
  )
  await settle(page)
}

const table = (rows: string[][], caption = 'Marks') =>
  `<table><caption>${caption}</caption><thead><tr>${rows[0]!.map((words) => `<th scope="col">${words}</th>`).join('')}</tr></thead><tbody>${rows
    .slice(1)
    .map(
      ([first, ...rest]) =>
        `<tr><th scope="row">${first}</th>${rest.map((words) => `<td>${words}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table>`

type Box = { left: number; right: number; top: number; bottom: number; x: number; y: number; words: string }
/** Where each part is: its edges, its middle and its words. Firefox counts the line around a shape too, so it is off while we measure. A straight line is nothing without it. */
const boxes = (page: Page, selector: string): Promise<Box[]> =>
  page.locator(`ubc-plot ${selector}`).evaluateAll((all) =>
    all.map((each) => {
      const { style } = each as SVGElement
      if (each.localName !== 'line') style.stroke = 'none'
      const { left, right, top, bottom } = each.getBoundingClientRect()
      style.stroke = ''
      return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2, words: each.textContent ?? '' }
    }),
  )
const words = (page: Page, selector: string) => page.locator(`ubc-plot ${selector}`).allTextContents()
const near = (a: number, b: number) => expect(Math.abs(a - b), `${a} and ${b}`).toBeLessThanOrEqual(1)
/** The pairs that cover each other. */
const covered = (all: Box[]) =>
  all.flatMap((a, i) =>
    all
      .slice(i + 1)
      .filter((b) => a.left < b.right && b.left < a.right && a.top < b.bottom - 3 && b.top < a.bottom - 3)
      .map((b) => [a.words, b.words]),
  )
const four = (points: number[][][]) => ({ series: points.map((points, i) => ({ name: `Lab ${i + 1}`, points })) })

test.describe('each kind has its marks at the right place', () => {
  for (const kind of ['line', 'scatter'])
    test(`${kind}: a point at half of an axis is at half of the picture`, async ({ page }) => {
      await plot(page, {
        kind,
        data: {
          series: [
            {
              name: 'Mark',
              points: [
                [0, 0],
                [5, 50],
                [10, 100],
              ],
            },
          ],
        },
      })
      const [first, middle, last] = (await boxes(page, '.mark')) as [Box, Box, Box]
      near(middle.x, (first.x + last.x) / 2)
      near(middle.y, (first.y + last.y) / 2)
      const lines = await boxes(page, '.grid')
      near(first.x, lines[0]!.left)
      near(last.x, lines[0]!.right)
      // The words of the axis say the value at their own height.
      const ticks = await boxes(page, '.tick')
      near(ticks.find((tick) => tick.words === '100')!.y, last.y)
    })

  test('histogram: all groups are in one set of bars, from 0, with an empty place where a range is left out', async ({
    page,
  }) => {
    await plot(page, {
      kind: 'histogram',
      html: table([
        ['Mark', 'Section 101', 'Section 102'],
        ['40 to 49', '3', '7'],
        ['50 to 59', '2', '3'],
        ['70 to 79', '10', '10'],
      ]),
    })
    const [a, b, c] = (await boxes(page, '.bar')) as [Box, Box, Box]
    expect(await words(page, '.count')).toEqual(['10', '5', '20'])
    near((a.bottom - a.top) * 2, c.bottom - c.top)
    near(b.right - b.left, a.right - a.left)
    near(c.left - b.right, b.right - b.left + 4) // each bar gives 1 px on each side to the space
    expect(await words(page, '.tick')).toEqual(expect.arrayContaining(['40', '50', '60', '70', '80']))
    await expect(page.locator('ubc-plot .key')).toBeHidden()
  })

  test('box: a row for each group, and the whiskers go to the ends or stop by the rule of Tukey', async ({ page }) => {
    const data = {
      series: [
        { name: 'Clouds', values: [10, 20, 30, 40, 100] },
        { name: long, values: [0, 25, 50, 75, 100] },
      ],
    }
    await plot(page, { kind: 'box', data })
    expect(await words(page, '.name')).toEqual(['Clouds', long])
    const [clouds, airport] = (await boxes(page, '.whisker')) as [Box, Box]
    near(airport.left + (airport.right - airport.left) * 0.1, clouds.left)
    near(clouds.right, airport.right)
    const [quarter] = (await boxes(page, '.box')) as [Box]
    near(quarter.left, airport.left + (airport.right - airport.left) * 0.2)
    // Q1 is 20 and Q3 is 40, so the whiskers end at 70 or before: at 10 and 40. 100 is a point.
    await plot(page, { kind: 'box', whiskers: '1.5', data })
    const [short] = (await boxes(page, '.whisker')) as [Box]
    near(short.right, airport.left + (airport.right - airport.left) * 0.4)
    const [beyond] = (await boxes(page, '.mark')) as [Box]
    near(beyond.x, airport.right)
  })
})

test('a value at the end of an axis has its mark, also after sums with floating point', async ({ page }) => {
  // 68 × 0.1 is 6.800000000000001, and 0.1 + 0.2 is 0.30000000000000004.
  for (const ys of [
    [6.8, 7, 7.1, 7.4],
    [2.4, 3, 3.2],
    [0.1, 0.2, 0.1 + 0.2],
    [0.3, 0.1 + 0.2],
  ])
    for (const kind of ['scatter', 'line']) {
      await plot(page, { kind, data: { series: [{ name: 'Air', points: ys.map((y, x) => [x, y]) }] } })
      await expect(page.locator('ubc-plot .picture .mark'), `${kind} ${ys}`).toHaveCount(ys.length)
    }
  // The box is from 0.2 to 0.3, so a whisker can go to 0.45.
  await plot(page, {
    kind: 'box',
    whiskers: '1.5',
    data: { series: [{ name: 'Clouds', values: [0.1, 0.2, 0.25, 0.3, 0.45] }] },
  })
  await expect(page.locator('ubc-plot .mark')).toHaveCount(0)
})

test('each shape at the ends of the axes is whole, also the large ones of the reader', async ({ page }) => {
  for (const layout of ['plain', 'reader'])
    for (let i = 0; i < 4; i++) {
      const series = four([[], [], [], []]).series.map((each, j) => ({
        ...each,
        points:
          j === i
            ? [
                [0, 0],
                [1, 100],
              ]
            : [
                [0, 50],
                [1, 50],
              ],
      }))
      await plot(page, { layout, min: 0, max: 100, data: { series } })
      if (layout === 'reader') await page.getByRole('slider').press('End')
      const [area, mark] = await page.locator('ubc-plot').evaluate((element, i) => {
        const [svg, inner] = element.shadowRoot!.querySelectorAll('.picture svg') as unknown as [
          SVGSVGElement,
          SVGSVGElement,
        ]
        const [place, { x, y, width }] = [svg.getBoundingClientRect(), inner.viewBox.baseVal]
        const last = [...inner.querySelectorAll<SVGElement>(`.s${i + 1} .mark`)].at(-1)!
        last.style.stroke = 'none' // Firefox counts it
        const { top, right } = last.getBoundingClientRect()
        return [
          { top: place.top + y, right: place.left + x + width },
          { top, right },
        ]
      }, i)
      expect(mark.top, `${layout}, shape ${i + 1}`).toBeGreaterThanOrEqual(area.top)
      expect(mark.right, `${layout}, shape ${i + 1}`).toBeLessThanOrEqual(area.right)
    }
})

test('a histogram of whole numbers has each number under the middle of its bar', async ({ page }) => {
  const siblings = [0, 0, 1, 1, 1, 3]
  for (const settings of [
    { data: { series: [{ name: 'Class', values: siblings }] } },
    {
      html: table([
        ['Siblings', 'Class'],
        ['0-0', '2'],
        ['1-1', '3'],
        ['2-2', '0'],
        ['3-3', '1'],
      ]),
    },
  ]) {
    await plot(page, { kind: 'histogram', layout: 'reader', unit: 'students', ...settings }, 390)
    const [bars, ticks] = [await boxes(page, '.bar'), await boxes(page, '.tick[text-anchor=middle]')]
    expect(bars).toHaveLength(4)
    expect(ticks.map(({ words }) => words)).toEqual(['0', '1', '2', '3'])
    // The bar with no height has no place in the page.
    for (const i of [0, 1, 3]) near(bars[i]!.x, ticks[i]!.x)
    await page.getByRole('slider').press('End')
    await expect(page.getByRole('slider')).toHaveAttribute('aria-valuetext', '3: Students 1, Part of all 17%')
    await page.mouse.move(bars[1]!.x, bars[1]!.y)
    await expect(page.locator('ubc-plot .tip')).toHaveText('1: 3 students')
  }
})

test('twelve groups on a phone each have room for their name and their box', async ({ page }) => {
  await plot(
    page,
    {
      kind: 'box',
      data: {
        series: Array.from({ length: 12 }, (_, i) => ({
          name: `Lab group ${i + 1}`,
          values: [10, 20 + i, 30 + i, 40 + i, 60],
        })),
      },
    },
    390,
  )
  const [names, rows] = [await boxes(page, '.name'), await boxes(page, '.box')]
  expect(names).toHaveLength(12)
  expect(covered([...names, ...rows])).toEqual([])
})

test('each of four series has its own colour, dash and shape, and each name is in the key', async ({ page }) => {
  await plot(
    page,
    {
      data: four(
        [1, 2, 3, 4].map((y) => [
          [0, y],
          [1, y + 1],
        ]),
      ),
    },
    390,
  )
  const looks = await page.locator('ubc-plot').evaluate((element) =>
    [...element.shadowRoot!.querySelectorAll('.picture g')].map((group) => {
      const [path, mark] = [group.querySelector('.line')!, group.querySelector('.mark')!]
      return [
        getComputedStyle(path).stroke,
        path.getAttribute('stroke-dasharray'),
        mark.getAttribute('d')!.replace(/[-\d. ]+/g, ''),
      ]
    }),
  )
  expect(looks).toHaveLength(4)
  expect(looks.map((look) => look[1])).toEqual([null, '7 5', '2 5', '10 4 2 4'])
  expect(new Set(looks.map((look) => look[0])).size).toBe(4)
  expect(new Set(looks.map((look) => look[2])).size).toBeGreaterThan(2)
  expect(await words(page, '.key li')).toEqual(['Lab 1', 'Lab 2', 'Lab 3', 'Lab 4'])
})

test('a month with no value breaks the line, and a point alone still shows', async ({ page }) => {
  await plot(page, {
    html: table([
      ['Month', 'Vancouver'],
      ['Jan', '4'],
      ['Feb', '5'],
      ['Mar', ''],
      ['Apr', '9'],
      ['May', ''],
      ['Jun', '16'],
      ['Jul', '18'],
    ]),
  })
  const path = await page.locator('ubc-plot .line').getAttribute('d')
  expect(path!.match(/M/g)).toHaveLength(3)
  const [april] = (await boxes(page, '.tick')).filter((tick) => tick.words === 'Apr')
  expect((await boxes(page, '.mark')).some((mark) => Math.abs(mark.x - april!.x) < 1)).toBe(true)
})

test('the first and the last point of a line have a mark, and no two marks touch', async ({ page }) => {
  // With 50 points, each seventh one has a mark. The last one is next to one of them.
  await plot(page, { data: { series: [{ name: 'Air', points: Array.from({ length: 51 }, (_, i) => [i, i % 3]) }] } })
  const [marks, [line]] = [await boxes(page, '.mark'), await boxes(page, '.line')]
  near(marks[0]!.x, line!.left)
  near(marks.at(-1)!.x, line!.right)
  expect(marks.slice(1).every((mark, i) => mark.left > marks[i]!.right)).toBe(true)
})

test('points that cover each other both show, and the key has the same mark', async ({ page }) => {
  await visit(page, scatter, 1000)
  for (const part of ['.picture .s2 .mark', '.key .s2 .mark']) {
    const look = await page
      .locator(`ubc-plot ${part}`)
      .first()
      .evaluate((mark) => {
        const { fill, fillOpacity, stroke } = getComputedStyle(mark)
        return { isSame: fill === stroke, fillOpacity }
      })
    expect(look).toEqual({ isSame: true, fillOpacity: '0.45' })
  }
})

test('in a row with other parts it has a width', async ({ page }) => {
  await plot(page, {
    data: {
      series: [
        {
          name: 'Air',
          points: [
            [1, 2],
            [2, 3],
          ],
        },
      ],
    },
  })
  await page.locator('ubc-plot').evaluate((element) => {
    const row = document.createElement('div')
    row.style.display = 'flex'
    element.replaceWith(row)
    row.append(element, 'Beside it')
  })
  await settle(page)
  expect((await page.locator('ubc-plot').boundingBox())!.width).toBeGreaterThan(250)
})

test('in a section of a grid it does not make a phone page scroll sideways', async ({ page }) => {
  await visit(page, line, 320)
  await page.locator('ubc-plot').evaluate((element) => {
    const [grid, section] = [document.createElement('div'), document.createElement('section')]
    grid.style.display = 'grid'
    grid.append(section)
    element.replaceWith(grid)
    section.append(element)
  })
  await settle(page)
  expect(await sideways(page)).toBe(0)
})

test('names stand at the ends of the lines when there is room, and never cover each other', async ({ page }) => {
  await plot(page, {
    data: four([
      [
        [0, 1],
        [1, 10],
      ],
      [
        [0, 3],
        [1, 10.1],
      ],
      [
        [0, 5],
        [1, 9.9],
      ],
      [
        [0, 7],
        [1, 0],
      ],
    ]),
  })
  const names = await boxes(page, '.name')
  expect(names.map((name) => name.words).sort()).toEqual(['Lab 1', 'Lab 2', 'Lab 3', 'Lab 4'])
  expect(covered(names)).toEqual([])
  await expect(page.locator('ubc-plot .key')).toBeHidden()
  await page.setViewportSize({ width: 390, height: 800 })
  await settle(page)
  await expect(page.locator('ubc-plot .key')).toBeVisible()
  expect(await boxes(page, '.name')).toEqual([])
})

test('at 320 px a long name and long words fit, and no words cover others', async ({ page }) => {
  for (const kind of ['line', 'box']) {
    await plot(
      page,
      {
        kind,
        'x-label': `The month at ${long}`,
        'y-label': `Temperature at ${long}`,
        data: {
          series: [long, 'Halifax'].map((name) =>
            kind === 'line'
              ? {
                  name,
                  points: [
                    ['September and October', 12000],
                    ['November', 9000],
                    ['December and January', 5],
                  ],
                }
              : { name: `${name} and the towns around it`, values: [1000, 20000, 35000] },
          ),
        },
      },
      320,
    )
    expect(await sideways(page)).toBe(0)
    const all = [...(await boxes(page, 'svg text')), ...(await boxes(page, 'li, .x, .y'))].filter(
      (each) => each.right > each.left,
    )
    expect(all.filter(({ left, right }) => left < 0 || right > 320)).toEqual([])
    expect(covered(all.filter((each) => each.words))).toEqual([])
  }
})

test.describe('the axes', () => {
  test('a year has no comma, and a large number has one', async ({ page }) => {
    await plot(page, {
      data: {
        series: [
          {
            name: 'Students',
            points: [
              [2022, 9000],
              [2024, 30000],
              [2026, 60000],
            ],
          },
        ],
      },
    })
    const ticks = await words(page, '.tick')
    expect(ticks).toEqual(expect.arrayContaining(['2022', '2026', '20,000', '60,000']))
  })

  test('whole numbers have whole ticks, such as years', async ({ page }) => {
    for (const kind of ['line', 'scatter']) {
      await plot(page, {
        kind,
        data: {
          series: [
            {
              name: 'Students',
              points: [
                [2024, 100],
                [2025, 200],
                [2026, 300],
              ],
            },
          ],
        },
      })
      expect((await words(page, '.tick')).filter((tick) => tick.startsWith('202'))).toEqual(['2024', '2025', '2026'])
    }
  })

  test('min and max make the axis longer, and never hide a value', async ({ page }) => {
    const said = listen(page)
    const points = [
      [0, 0],
      [1, 25],
      [2, 105],
      [3, 50],
    ]
    for (const kind of ['line', 'scatter']) {
      await plot(page, { kind, min: '-50', max: '100', data: { series: [{ name: 'Mark', points }] } })
      const [lines, marks] = [await boxes(page, '.grid'), await boxes(page, '.mark')]
      expect(marks).toHaveLength(4)
      expect((await words(page, '.tick')).filter((tick) => tick === '-50')).toHaveLength(1)
      for (const { y } of marks) expect(y).toBeGreaterThan(lines.at(-1)!.y - 40)
      expect(marks[2]!.top).toBeGreaterThan((await boxes(page, '.picture'))[0]!.top)
      await plot(page, { kind, min: '0', max: '200', data: { series: [{ name: 'Mark', points }] } })
      near((await boxes(page, '.mark'))[0]!.y, (await boxes(page, '.grid'))[0]!.y)
      expect(await words(page, '.tick')).toContain('200')
    }
    await plot(page, { kind: 'box', min: '20', data: { series: [{ name: 'Clouds', values: [10, 30, 40] }] } })
    const [[whisker], [picture]] = [await boxes(page, '.whisker'), await boxes(page, '.picture')]
    expect(whisker!.left).toBeGreaterThan(picture!.left)
    await plot(page, { kind: 'histogram', max: '3', data: { series: [{ name: 'Die', values: [1, 1, 1, 1, 1, 2] }] } })
    expect((await boxes(page, '.bar'))[0]!.top).toBeGreaterThan((await boxes(page, '.picture'))[0]!.top + 10)
    expect(said).toEqual(
      [
        'has max="100", and a value of 105. The axis goes on to hold it.',
        'has max="100", and a value of 105. The axis goes on to hold it.',
        'has min="20", and a value of 10. The axis goes on to hold it.',
        'is a histogram, so min and max do nothing.',
      ].map((words) => expect.stringContaining(words)),
    )
  })

  test('a line on a phone has two numbers or more on its x axis', async ({ page }) => {
    for (const [first, last] of [
      [2016, 2024],
      [1, 9],
    ] as const) {
      const points = Array.from({ length: last - first + 1 }, (_, i) => [first + i, i])
      await plot(page, { data: { series: [{ name: 'Air', points }] } }, 390)
      const ticks = await boxes(page, '.tick[text-anchor=middle]')
      expect(ticks.length, `${first} to ${last}`).toBeGreaterThanOrEqual(2)
      expect(covered(ticks)).toEqual([])
    }
  })

  for (const [what, from, days, expected] of [
    ['hours', '2026-03-02 08:00', 0.4, '12:00'],
    ['days', '2026-03-02', 6, 'Mar 4'],
    ['months', '2025-10-01', 200, 'Jan 2026'],
    ['years', '2016-01-01', 3600, '2020'],
  ] as const)
    test(`dates have ticks at whole ${what}`, async ({ page }) => {
      const start = Date.parse(`${from.replace(' ', 'T')}${from.includes(' ') ? ':00' : 'T00:00:00'}Z`)
      const at = (part: number) => new Date(start + part * days * 864e5).toISOString().slice(0, 16)
      await plot(
        page,
        {
          data: {
            series: [
              {
                name: 'Air',
                points: [
                  [at(0), 1],
                  [at(0.5), 2],
                  [at(1), 3],
                ],
              },
            ],
          },
        },
        390,
      )
      expect(await words(page, '.tick')).toContain(expected)
      expect(covered(await boxes(page, '.tick'))).toEqual([])
    })
})

test.describe('data', () => {
  test('a wrong table shows, with no picture, and warns', async ({ page }) => {
    const said = listen(page)
    await plot(page, {
      html: table([
        ['Month', 'Vancouver'],
        ['Jan', '4 or 5'],
      ]),
    })
    await expect(page.getByRole('cell', { name: '4 or 5' })).toBeVisible()
    await expect(page.locator('ubc-plot .picture')).toBeHidden()
    expect(said).toEqual([expect.stringContaining('row 1, "Vancouver" is "4 or 5"')])
  })

  test('wrong data warns once, and the last good plot stays, also when the app gives its own array again', async ({
    page,
  }) => {
    const said = listen(page)
    await plot(page, { 'x-label': 'Day', data: { series: [{ name: 'Air', points: [['Mon', 1]] }] } })
    const count = () => page.locator('ubc-plot .mark').count()
    for (const [y, marks] of [
      [2, 2],
      ['n/a', 2],
      ['none', 2],
    ] as const) {
      await page.evaluate((y) => {
        const element = document.querySelector('ubc-plot') as unknown as {
          data: { series: { name: string; points: unknown[] }[] }
        }
        const { points } = element.data.series[0]!
        points.push([`Day ${points.length}`, y])
        element.data = { series: [{ name: 'Air', points }] }
      }, y)
      await settle(page)
      expect(await count()).toBe(marks)
    }
    expect(said).toEqual([expect.stringContaining('"n/a"')])
    // The good data was for a line, so there is none for a box.
    await page.locator('ubc-plot').evaluate((element) => element.setAttribute('kind', 'box'))
    await expect(page.getByText('No data yet')).toBeVisible()
  })

  test('live data with another wrong value each time warns once', async ({ page }) => {
    const said = listen(page)
    await plot(page, { data: { series: [{ name: 'Air', points: [['Mon', 1]] }] } })
    for (const wrong of ['n/a', 'none', 'lost']) {
      await page
        .locator('ubc-plot')
        .evaluate(
          (element, y) => Object.assign(element, { data: { series: [{ name: 'Air', points: [['Mon', y]] }] } }),
          wrong,
        )
      await settle(page)
    }
    expect(said).toEqual([expect.stringContaining('"n/a"')])
    await expect(page.locator('ubc-plot .mark')).toHaveCount(1)
  })

  test('it asks for another space when its words change, and not for each new value', async ({ page }) => {
    await plot(page, { data: { series: [{ name: 'Air', points: [['Mon', 1]] }] } })
    const asks = (name: string, y: number) =>
      page.locator('ubc-plot').evaluate(
        async (element, [name, y]) => {
          let count = 0
          const hear = () => count++
          element.addEventListener('ubc-refit', hear)
          Object.assign(element, { data: { series: [{ name, points: [['Mon', y]] }] } })
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
          element.removeEventListener('ubc-refit', hear)
          return count
        },
        [name, y] as const,
      )
    expect(await asks('Air', 2)).toBe(0)
    expect(await asks('Air in the city', 2)).toBe(1)
    expect(await asks('Air in the city', 3)).toBe(0)
  })

  test('the data of the app takes the place of the table of the page, also for a screen reader', async ({ page }) => {
    await plot(page, {
      html: table([
        ['Month', 'Vancouver'],
        ['Jan', '4'],
      ]),
      data: { series: [{ name: 'Air', points: [['Mon', 1]] }] },
    })
    await page.getByText('The numbers').click()
    await expect(page.getByRole('table')).toHaveCount(1)
    await expect(page.getByRole('cell', { name: '4' })).toBeHidden()
    await expect(page.getByRole('row', { name: 'Mon 1' })).toBeVisible()
  })

  test('live data that goes over an end each time warns once', async ({ page }) => {
    const said = listen(page)
    await plot(page, { max: '5', data: { series: [{ name: 'Air', points: [['Mon', 7]] }] } })
    for (const y of [8, 9]) {
      await page
        .locator('ubc-plot')
        .evaluate(
          (element, y) => Object.assign(element, { data: { series: [{ name: 'Air', points: [['Mon', y]] }] } }),
          y,
        )
      await settle(page)
    }
    expect(said).toEqual([expect.stringContaining('has max="5", and a value of 7')])
  })

  test('the name of the picture has the language of its caption, or of its series in a panel', async ({ page }) => {
    const html = table(
      [
        ['Month', 'Vancouver'],
        ['Jan', '4'],
      ],
      'Temps',
    ).replace('<caption>', '<caption lang="fr">')
    await plot(page, { html, data: { series: [{ name: 'Air', lang: 'ar', points: [['Mon', 1]] }] } })
    const svg = page.locator('ubc-plot .picture svg[role]')
    await expect(svg).toHaveAttribute('lang', 'fr')
    await page.locator('ubc-plot').evaluate((element) => element.setAttribute('layout', 'panels'))
    await expect(svg).toHaveAttribute('lang', 'ar')
  })

  test('two values at one place are both in the table and in the tip', async ({ page }) => {
    await plot(page, {
      unit: '°C',
      data: {
        series: [
          {
            name: 'Air',
            points: [
              ['2026-03-02', 7.1],
              ['2026-03-02', 9.4],
            ],
          },
        ],
      },
    })
    await page.locator('ubc-plot .picture').hover()
    await expect(page.locator('ubc-plot .tip')).toHaveText('Mar 2, 2026: 7.1 °C and 9.4 °C')
    await page.getByText('The numbers').click()
    await expect(page.locator('ubc-plot details tr')).toHaveText(['PlaceAir', 'Mar 2, 20267.1', 'Mar 2, 20269.4'])
  })

  test('the edges of bins are short, on the axis, in the tip and in the table', async ({ page }) => {
    await plot(page, { kind: 'histogram', bins: '7', data: { series: [{ name: 'Mark', values: [40, 85] }] } })
    expect(await words(page, '.tick')).toEqual(expect.arrayContaining(['40', '46.43', '85']))
    const [bar] = await boxes(page, '.bar')
    await page.mouse.move(bar!.x, bar!.y)
    await expect(page.locator('ubc-plot .tip')).toHaveText('40 to under 46.43: 1')
    await page.getByText('The numbers').click()
    await expect(page.getByRole('row', { name: '40 to under 46.43 1 1' })).toBeVisible()
  })

  test('the values beyond the whiskers are in the table and in the tip', async ({ page }) => {
    await plot(page, {
      kind: 'box',
      whiskers: '1.5',
      data: {
        series: [
          { name: 'Clouds', values: [100, 30, 20, 40, 10, -50] },
          { name: 'Ice', values: [1, 2, 3] },
        ],
      },
    })
    await page.getByText('The numbers').click()
    await expect(page.getByRole('row', { name: '10 to 40 -50, 100' })).toBeVisible()
    await expect(page.getByRole('row', { name: '1 to 3 none' })).toBeVisible()
    const [row] = await boxes(page, '.box')
    await page.mouse.move(row!.x, row!.y)
    await expect(page.locator('ubc-plot .tip')).toHaveText(/beyond: -50, 100$/)
  })

  test('the first data does not move what is below the plot', async ({ page }) => {
    await plot(page, { 'x-label': 'Time', unit: '°C' })
    const height = async () => (await page.locator('ubc-plot').boundingBox())!.height
    const before = await height()
    await expect(page.locator('ubc-plot .x')).toBeVisible()
    await expect(page.locator('ubc-plot details')).toBeHidden()
    await page.locator('ubc-plot').evaluate((element) =>
      Object.assign(element, {
        data: {
          series: [
            {
              name: 'Air',
              points: [
                [1, 2],
                [2, 3],
              ],
            },
          ],
        },
      }),
    )
    await settle(page)
    await expect(page.locator('ubc-plot details')).toBeVisible()
    near(await height(), before)
  })

  test('a wrong table that is wide scrolls in its own box, by keyboard too', async ({ page, browserName }) => {
    await plot(
      page,
      {
        html: table(
          [
            ['Month', long, long, 'Halifax'],
            ['January', '4 or 5', '1', '2'],
          ].map((row) => row.map((each) => each.replaceAll(' ', '&nbsp;'))),
        ),
      },
      320,
    )
    expect(await sideways(page)).toBe(0)
    await page.getByRole('region', { name: 'The numbers' }).focus()
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+ArrowRight' : 'ArrowRight')
    await expect.poll(() => page.locator('ubc-plot .numbers').evaluate((box) => box.scrollLeft)).toBeGreaterThan(0)
  })

  test('nothing to draw says so, for no table, an empty table and no points', async ({ page }) => {
    for (const settings of [
      {},
      { html: table([['Month', 'Vancouver']]) },
      { kind: 'box', data: { series: [{ name: 'Clouds', values: [] }] } },
    ]) {
      await plot(page, settings)
      await expect(page.locator('ubc-plot').getByText('No data yet')).toBeVisible()
      await expect(page.locator('ubc-plot svg')).toHaveCount(0)
    }
  })

  test('the element makes the table of the data, and words from people stay words', async ({ page }) => {
    const name = '<img src=x onerror=alert(1)>'
    await plot(
      page,
      {
        'x-label': 'Day',
        data: {
          series: [
            {
              name,
              points: [
                ['Mon', 1],
                ['Tue', null],
              ],
            },
            {
              name: 'Pond',
              points: [
                ['Mon', 3],
                ['Tue', 4],
              ],
            },
          ],
        },
      },
      390,
    )
    await page.getByText('The numbers').click()
    await expect(page.locator('ubc-plot details tr')).toHaveText([`Day${name}Pond`, 'Mon13', 'Tue4'])
    await page.locator('ubc-plot .picture').hover()
    await expect(page.locator('ubc-plot .tip')).toContainText(name)
    await expect(page.locator('ubc-plot img')).toHaveCount(0)
    expect(await tooSmall(page)).toEqual([])
  })

  test('the counts of raw values are in a table too, because a screen reader does not find them in the picture', async ({
    page,
  }) => {
    await visit(page, box, 1000)
    await page.getByText('The numbers').click()
    await expect(page.getByRole('row', { name: 'Clouds 52 67 71 79 91' })).toBeVisible()
    await page.locator('ubc-plot').evaluate((element) => {
      element.setAttribute('kind', 'histogram')
      element.setAttribute('bins', '2')
    })
    await expect(page.getByRole('row', { name: '65 to 91 12 15 7 13 47' })).toBeVisible()
  })

  test('what a developer gets wrong is a warning that says what to do', async ({ page }) => {
    const said = listen(page)
    await plot(page, {
      kind: 'pie',
      layout: 'wide',
      data: four(
        Array(5).fill([
          [0, 1],
          [1, 2],
        ]),
      ),
    })
    expect(said).toEqual([
      expect.stringContaining('kind="pie"'),
      expect.stringContaining('layout="wide"'),
      expect.stringContaining('layout="panels"'),
    ])
    said.length = 0
    await plot(page, {
      kind: 'scatter',
      data: { series: [{ name: 'Mark', points: Array.from({ length: 2001 }, (_, i) => [i, i % 7]) }] },
    })
    await plot(page, {
      kind: 'box',
      whiskers: '1.5',
      html: table([
        ['Group', 'Lowest', 'Q1', 'Median', 'Q3', 'Highest'],
        ['Clouds', '1', '2', '3', '4', '5'],
      ]),
    })
    expect(said).toEqual([expect.stringContaining('2,000'), expect.stringContaining('five numbers')])
    await expect(page.locator('ubc-plot .whisker')).toHaveCount(1)
  })
})

test.describe('the words around the picture', () => {
  test('the name of the picture is the caption, and the axes take the headings of the table', async ({ page }) => {
    await visit(page, scatter, 1000)
    await expect(page.getByRole('img', { name: 'Hours of study in a week, and the mark. Made-up data.' })).toBeVisible()
    await expect(page.locator('ubc-plot .x')).toHaveText('Hours')
    await expect(page.locator('ubc-plot .y')).toHaveText('Mark')
    await visit(page, line, 1000)
    await expect(page.locator('ubc-plot .y')).toHaveText('°C')
    await plot(page, { 'y-label': 'Mark', unit: '%', data: four([[[0, 1]], [[0, 2]]]) })
    await expect(page.getByRole('img', { name: 'Mark, %' })).toBeVisible()
    await expect(page.locator('ubc-plot .x')).toBeHidden()
  })

  test('larger text gives a larger plot', async ({ page }) => {
    await visit(page, line, 390)
    const before = await page.locator('ubc-plot .picture').boundingBox()
    await adjust(page, ':root { font-size: 200% }')
    await settle(page)
    const after = await page.locator('ubc-plot .picture').boundingBox()
    near(after!.height, before!.height * 2)
    expect(
      await page
        .locator('ubc-plot .tick')
        .first()
        .evaluate((each) => getComputedStyle(each).fontSize),
    ).toBe('28px')
    expect(covered(await boxes(page, '.tick'))).toEqual([])
    expect(await sideways(page)).toBe(0)
  })

  test('on a stage the numbers are left out, and the caption stands below the picture', async ({ page }) => {
    await visit(page, line, 1280, 720)
    await page.evaluate(() => {
      const stage = document.createElement('ubc-stage')
      stage.append(
        Object.assign(document.createElement('h1'), { slot: 'title', textContent: 'Which city is coldest?' }),
        document.querySelector('ubc-plot')!,
      )
      document.querySelector('ubc-app')!.replaceWith(stage)
    })
    await settle(page)
    await settle(page)
    await expect(page.locator('ubc-plot details')).toBeHidden()
    const [[picture], [caption], ticks] = await Promise.all([
      boxes(page, '.picture'),
      boxes(page, '.caption'),
      boxes(page, '.tick'),
    ])
    expect(caption!.top).toBeGreaterThanOrEqual(picture!.bottom)
    expect(caption!.bottom).toBeLessThanOrEqual(720)
    await expect(page.locator('ubc-stage .more:visible')).toHaveCount(0) // nothing scrolls
    expect(await words(page, '.name')).toHaveLength(3)
    expect(covered(ticks)).toEqual([])
    expect(
      await page
        .locator('ubc-plot .tick')
        .first()
        .evaluate((each) => parseFloat(getComputedStyle(each).fontSize)),
    ).toBeGreaterThanOrEqual(24)
  })
})

test.describe('the tip', () => {
  test('a pointer shows the values near it, it can point at the tip, and Escape hides it', async ({ page }) => {
    await visit(page, line, 1000)
    const tip = page.locator('ubc-plot .tip')
    const [july] = (await boxes(page, '.tick')).filter((tick) => tick.words === 'Jul')
    const [picture] = await boxes(page, '.picture')
    await page.mouse.move(july!.x + 5, picture!.y)
    await expect(tip).toHaveText('Jul: Vancouver 18 °C, Halifax 19 °C, Winnipeg 20 °C')
    near((await boxes(page, '.rule'))[0]!.x, july!.x)
    // It is at the top and beside the line. The pointer goes up, then across.
    const [at] = await boxes(page, '.tip')
    expect(at!.right).toBeLessThan(july!.x) // July is right of the middle, so there is more room on the left
    await page.mouse.move(july!.x + 5, at!.y, { steps: 5 })
    await page.mouse.move(at!.x, at!.y, { steps: 20 })
    await expect(tip).toHaveText(/^Jul/)
    expect(await boxes(page, '.tip')).toEqual([at])
    await page.keyboard.press('Escape')
    await expect(tip).toBeHidden()
    // At the last month it stays in the window.
    await page.mouse.move(picture!.right - 90, picture!.y)
    await expect(tip).toHaveText(/^Dec/)
    expect((await boxes(page, '.tip'))[0]!.right).toBeLessThanOrEqual(1000)
    await page.mouse.move(5, 5)
    await expect(tip).toBeHidden()
  })

  test('it says the point, the bar or the row that is under the pointer', async ({ page }) => {
    const tip = page.locator('ubc-plot .tip')
    await visit(page, scatter, 1000)
    const [first] = await boxes(page, '.picture .mark')
    await page.mouse.move(first!.x + 4, first!.y + 4)
    await expect(tip).toHaveText('Came to the labs: Hours 1, Mark 65')
    const [picture] = await boxes(page, '.picture')
    await page.mouse.move(picture!.right - 30, picture!.bottom - 60)
    await expect(tip).toBeHidden()
    await visit(page, histogram, 1000)
    const bar = (await boxes(page, '.bar'))[1]!
    await page.mouse.move(bar.x, bar.y)
    await expect(tip).toHaveText('50 to under 60: 20 students')
    await visit(page, box, 1000)
    const row = (await boxes(page, '.box'))[0]!
    await page.mouse.move(row.x, row.y)
    await expect(tip).toHaveText('Clouds: middle 71, half are from 67 to 79, all from 52 to 91')
  })

  test('it stays where it is while the pointer moves in one bar', async ({ page }) => {
    await visit(page, histogram, 1000)
    const bar = (await boxes(page, '.bar'))[1]!
    await page.mouse.move(bar.x, bar.y)
    const at = await boxes(page, '.tip')
    expect(at).toHaveLength(1)
    await page.mouse.move(bar.x + 8, bar.y + 8)
    expect(await boxes(page, '.tip')).toEqual(at)
  })

  test('a plot that leaves the page takes its tip and its listeners away, and draws again when it is back', async ({
    page,
  }) => {
    await visit(page, line, 1000)
    await page.evaluate(() => {
      const heard = new Set<unknown>()
      Object.assign(window, { heard })
      const { addEventListener: add, removeEventListener: remove } = document
      Object.assign(document, {
        addEventListener(name: string, listener: () => void) {
          if (name === 'keydown' || name === 'pointerdown') heard.add(listener)
          add.call(document, name, listener)
        },
        removeEventListener(name: string, listener: () => void) {
          heard.delete(listener)
          remove.call(document, name, listener)
        },
      })
    })
    const listeners = () => page.evaluate(() => (window as unknown as { heard: Set<unknown> }).heard.size)
    const tip = page.locator('ubc-plot .tip')
    await page.locator('ubc-plot .picture').hover()
    await expect(tip).toBeVisible()
    expect(await listeners()).toBe(1)
    await page.locator('ubc-plot').evaluate((element) => {
      const parent = element.parentElement!
      element.remove()
      Object.assign(window, { left: (window as unknown as { heard: Set<unknown> }).heard.size })
      parent.append(element)
    })
    expect(await page.evaluate(() => (window as unknown as { left: number }).left)).toBe(0)
    await expect(tip).toBeHidden()
    // It still follows the size of its room.
    await page.setViewportSize({ width: 390, height: 900 })
    await settle(page)
    const [picture] = await boxes(page, '.picture')
    await expect(page.locator('ubc-plot .picture svg[role]')).toHaveAttribute(
      'viewBox',
      new RegExp(`^0 0 ${Math.round(picture!.right - picture!.left)}`),
    )
  })

  test('its upright line goes away with it', async ({ page }) => {
    await visit(page, line, 1000)
    const rule = page.locator('ubc-plot .rule[visibility=visible]')
    await page.locator('ubc-plot .picture').hover()
    await expect(rule).toHaveCount(1)
    await page.keyboard.press('Escape')
    await expect(rule).toHaveCount(0)
  })

  test('it goes away when there is no value any more', async ({ page }) => {
    await plot(page, { data: { series: [{ name: 'Air', points: [['Mon', 1]] }] } })
    await page.locator('ubc-plot .picture').hover()
    await expect(page.locator('ubc-plot .tip')).toBeVisible()
    await page.locator('ubc-plot').evaluate((element) => Object.assign(element, { data: { series: [] } }))
    await expect(page.getByText('No data yet')).toBeVisible()
    await expect(page.locator('ubc-plot .tip')).toBeHidden()
  })

  test('two plots on one page each have their own data and their own tip', async ({ page }) => {
    const data = (y: unknown) => ({ series: [{ name: 'Air', points: [['Mon', y]] }] })
    await plot(page, { data: data(1) })
    await page.locator('ubc-plot').evaluate((element, data) => {
      const other = Object.assign(document.createElement('ubc-plot'), { data })
      element.after(other)
    }, data(2))
    await settle(page)
    const [first, second] = [page.locator('ubc-plot').first(), page.locator('ubc-plot').last()]
    await first.locator('.mark').hover()
    await expect(first.locator('.tip')).toHaveText('Mon: 1')
    await expect(second.locator('.tip')).toBeHidden()
    await second.locator('.mark').hover()
    await expect(second.locator('.tip')).toHaveText('Mon: 2')
    await expect(first.locator('.tip')).toBeHidden()
    // Wrong data of one keeps its own last good data.
    await second.evaluate((element, data) => Object.assign(element, { data }), data('n/a'))
    await settle(page)
    await expect(second.locator('.tip')).toHaveText('Mon: 2')
    await expect(first.locator('.mark')).toHaveCount(1)
  })

  test('on a phone it leaves the values at the touched place in sight, and stays in the window', async ({
    browser,
  }) => {
    const context = await browser.newContext({ hasTouch: true })
    const page = await context.newPage()
    await visit(page, line, 390)
    const [picture] = await boxes(page, '.picture')
    const lines = await page.locator('ubc-plot').evaluate((element) =>
      [...element.shadowRoot!.querySelectorAll<SVGPathElement>('.picture .line')].map((path) => {
        const matrix = path.getScreenCTM()!
        return path
          .getAttribute('d')!
          .slice(1)
          .split('L')
          .map((point) => {
            const [x, y] = point.split(' ').map(Number)
            const at = new DOMPoint(x, y).matrixTransform(matrix)
            return { x: at.x, y: at.y }
          })
      }),
    )
    for (let month = 0; month < 12; month++) {
      await page.touchscreen.tap(lines[0]![month]!.x, picture!.y)
      const [tip] = await boxes(page, '.tip')
      expect(tip!.left).toBeGreaterThanOrEqual(0)
      expect(tip!.right).toBeLessThanOrEqual(390)
      expect(
        lines
          .map((line) => line[month]!)
          .filter(({ x, y }) => x > tip!.left && x < tip!.right && y > tip!.top && y < tip!.bottom),
      ).toEqual([])
    }
    await context.close()
  })

  test('on a phone, a tap shows it and a tap at another place hides it', async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true })
    const page = await context.newPage()
    await visit(page, line, 390)
    const [picture] = await boxes(page, '.picture')
    await page.touchscreen.tap(picture!.x, picture!.y)
    await expect(page.locator('ubc-plot .tip')).toBeVisible()
    await page.touchscreen.tap(100, 150)
    await expect(page.locator('ubc-plot .tip')).toBeHidden()
    await context.close()
  })
})

test('in forced colours the marks have the colour of the words, and dash and shape stay', async ({
  page,
  browserName,
}) => {
  test.skip(browserName === 'webkit', 'WebKit has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, line, 1000)
  const looks = await page.locator('ubc-plot').evaluate((element) => {
    const probe = document.body.appendChild(document.createElement('i'))
    probe.style.color = 'CanvasText'
    const wanted = getComputedStyle(probe).color
    return [...element.shadowRoot!.querySelectorAll('.picture g')].map((group) => [
      getComputedStyle(group.querySelector('.line')!).stroke === wanted,
      getComputedStyle(group.querySelector('.mark')!).fill === wanted,
      group.querySelector('.line')!.getAttribute('stroke-dasharray'),
    ])
  })
  expect(looks).toEqual([
    [true, true, null],
    [true, true, '7 5'],
    [true, true, '2 5'],
  ])
})

test('drawPanel draws one series on the scale of all, and marks one place', async ({ page }) => {
  await visit(page, line, 1000)
  const found = await page.evaluate(async () => {
    const path = '/src/plot/draw.ts'
    const { drawPanel } = (await import(path)) as typeof import('../src/plot/draw.ts')
    const data = {
      x: 'number' as const,
      words: [],
      series: [0, 100].map((y) => ({
        name: `Lab ${y}`,
        points: [
          { x: 0, y },
          { x: 1, y },
          { x: 2, y },
        ],
      })),
    }
    const svg = drawPanel(data, {
      kind: 'line',
      width: 600,
      height: 300,
      em: 14,
      only: 1,
      at: 1,
      ends: false,
      isBeside: false,
      font: 'sans-serif',
      point: 8.4,
    })
    return {
      groups: [...svg.querySelectorAll('g')].map((group) => group.getAttribute('class')),
      marks: svg.querySelectorAll('.mark').length,
      ticks: [...svg.querySelectorAll('.tick')].map((tick) => tick.textContent),
    }
  })
  expect(found.groups).toEqual(['s2'])
  expect(found.marks).toBe(1)
  expect(found.ticks).toEqual(expect.arrayContaining(['0', '100']))
})

test('the live example shows new values, and stops', async ({ page }) => {
  const said = listen(page)
  await visit(page, live, 1000)
  await expect.poll(() => page.locator('ubc-plot .mark').count()).toBeGreaterThan(4)
  await expect(page.getByRole('img', { name: 'Temperature at the pond this morning. Made-up data.' })).toBeVisible()
  await page.getByRole('button', { name: 'Pause' }).click()
  await settle(page)
  const path = await page.locator('ubc-plot .line').first().getAttribute('d')
  await page.waitForTimeout(900)
  expect(await page.locator('ubc-plot .line').first().getAttribute('d')).toBe(path)
  expect(said).toEqual([])
})
