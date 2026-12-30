// The pages of examples/question/, with no script. The tests of the element are in question.spec.ts.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { startClass } from './class-server.ts'
import { extrasReady } from './open.ts'
import { checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

const asking = ['order', 'match', 'blank', 'number', 'long', 'formulas', 'lines', 'pieces', 'projector']
const pathOf = (name: string) => `examples/question/${name}.html`
const read = (name: string) => readFileSync(new URL(`../${pathOf(name)}`, import.meta.url), 'utf8')
checkExamples([...asking, 'exam', 'marked'].map(pathOf))

/** The right answers. They are here, because no page that asks can have them. */
const orders = [
  ['evaporation', 'condensation', 'precipitation', 'runoff'],
  ['railway', 'immigration', 'homes', 'vote', 'rights'],
  ['log', 'same', 'product', 'square', 'power'],
]
const pairs: Record<string, string> = {
  ribosome: 'proteins',
  nucleus: 'dna',
  chloroplast: 'light',
  mitochondrion: 'energy',
  rule: 'kantian',
  happiness: 'utilitarianism',
  lie: 'kantian',
  character: 'virtue',
  'graph-a': 'reciprocal',
  'graph-b': 'exponential',
  'graph-c': 'square',
  'graph-d': 'sine',
}

const large = ':root { font-size: 200% }'
const makeLarger = (page: Page) =>
  page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets = [sheet]
  }, large)

test('with no script each kind can be answered and posts', async ({ browser }) => {
  const posted: string[][][] = []
  const server = await startClass({
    routes: {
      'POST /examples/question/marked.html': async ({ form, send }) => {
        posted.push([...(await form())])
        send(200, '<title>Sent</title>')
      },
    },
  })
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    const page = await context.newPage()
    const answer = async (name: string, fill: () => Promise<unknown>) => {
      await page.goto(`${server.url}/${pathOf(name)}`)
      await fill()
      await page.getByRole('button', { name: /^Send answers?$/ }).click()
      await expect(page).toHaveTitle('Sent')
      return Object.fromEntries(posted.pop()!)
    }
    const places = { Evaporation: '1', Condensation: '2', Precipitation: '3', Runoff: '4' }
    expect(
      await answer('order', async () => {
        for (const [line, place] of Object.entries(places)) await page.getByLabel(line).selectOption(place)
      }),
    ).toEqual({ evaporation: '1', condensation: '2', precipitation: '3', runoff: '4' })
    expect(
      await answer('match', async () => {
        await page.getByLabel('Ribosome').selectOption('Builds proteins')
        await page.getByLabel('Nucleus').selectOption('Stores the DNA')
      }),
      'a line with no answer posts an empty value',
    ).toEqual({ ribosome: 'proteins', nucleus: 'dna', chloroplast: '', mitochondrion: '' })
    expect(
      await answer('blank', async () => {
        await page.getByLabel('Blank 1 of 2').selectOption('less')
        await page.getByLabel('Blank 2 of 2').selectOption('stays the same')
      }),
    ).toEqual({ coffee: 'less', tea: 'stays the same' })
    expect(await answer('number', () => page.getByLabel('Speed, in m/s').fill('1,96 x 10^1'))).toEqual({
      speed: '1,96 x 10^1',
    })
    expect(
      await answer('formulas', async () => {
        await page.getByLabel('n log n').selectOption('4')
        await page.getByLabel('A wave').selectOption('y = sin x')
        await page.getByLabel('Blank 3 of 3').fill('2')
        await page.getByLabel('Your number').fill('3.97e-19')
        await page.getByLabel('Unit').fill('J')
      }),
    ).toMatchObject({ product: '4', 'graph-d': 'sine', water: '2', energy: '3.97e-19', 'energy-unit': 'J' })
  } finally {
    await context.close()
    await server.close()
  }
})

/** The fields that are outside the window, that cover another one, or whose longest words do not fit. */
const faults = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = []
    const fields = [
      ...document.querySelectorAll<HTMLSelectElement | HTMLInputElement>('ubc-question :is(select, input)'),
    ]
    const pen = document.createElement('canvas').getContext('2d')!
    const boxes = fields.map((field) => field.getBoundingClientRect())
    for (const [i, field] of fields.entries()) {
      const { left, right, top, bottom } = boxes[i]!,
        style = getComputedStyle(field)
      if (left < 8 || right > innerWidth - 8) found.push(`${field.name} is outside`)
      if (
        boxes.some(
          (box, j) =>
            j !== i && box.left < right - 1 && box.right > left + 1 && box.top < bottom - 1 && box.bottom > top + 1,
        )
      )
        found.push(`${field.name} covers another`)
      if (field instanceof HTMLInputElement) continue
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      const room = field.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd)
      for (const { text } of field.options)
        if (pen.measureText(text).width > room + 1) found.push(`${field.name}: “${text}” is cut`)
    }
    return found
  })

for (const name of [...asking, 'exam', 'marked'])
  test(`${name}: with no script nothing is cut at 320 px, and with 200% text`, async ({ page }) => {
    await visit(page, pathOf(name), 320, 640, false)
    expect(await faults(page)).toEqual([])
    expect(await tooSmall(page)).toEqual([])
    await makeLarger(page)
    expect(await sideways(page), '200% at 320 px').toBe(0)
    // A browser cannot break the words of a list. So with both, the longest can lose its end in the field, and the open list has it all.
    expect((await faults(page)).filter((fault) => !fault.endsWith('is cut'))).toEqual([])
    await page.setViewportSize({ width: 1280, height: 800 })
    expect(await sideways(page), '200% at 1280 px').toBe(0)
    expect(await faults(page)).toEqual([])
  })

test('a blank never tells the length of its answer', async ({ page }) => {
  const widths = () =>
    page
      .locator('ubc-question[kind="blank"] :is(input, select)')
      .evaluateAll((all) => all.map((each) => Math.round(each.getBoundingClientRect().width)))
  await visit(page, pathOf('formulas'), 1280, 900, false)
  expect(new Set(await widths()).size, 'small blanks').toBe(1)
  // Two blanks to type, as in French: the answers have 13 and 9 letters.
  await page.locator('ubc-question[kind="blank"] p').evaluate((part) => {
    part.innerHTML =
      'Hier, nous <input name="aller" aria-label="Blank 1 of 2"> au marché, et j’<input name="acheter" aria-label="Blank 2 of 2" value="ai"> des pommes.'
  })
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 })
    expect(new Set(await widths()).size, `typed blanks at ${width} px`).toBe(1)
  }
  await visit(page, pathOf('blank'), 1280, 900, false)
  const before = await widths()
  await page.getByLabel('Blank 1 of 2').selectOption('less')
  expect(await widths(), 'a list is as wide as its longest choice').toEqual(before)
})

for (const name of asking)
  test(`${name}: the page asks, and nothing in it gives the answer`, async ({ page }) => {
    const html = read(name)
    expect(html).not.toMatch(
      /data-mark|data-answer|data-explains|<!--|\sselected|\bdisabled|<ubc-question[^>]*\s(?:right|answer)/,
    )
    expect(html.match(/<input [^>]*>/g)?.filter((input) => /\svalue=/.test(input)) ?? []).toEqual([])
    await visit(page, pathOf(name), 1280, 900, false)
    const lists = await page.locator('ubc-question :is(ol, ul):not([data-partners])').evaluateAll((all) =>
      all.map((list) => ({
        kind: list.localName,
        names: [...list.querySelectorAll('select')].map((select) => select.name),
        ids: [...list.querySelectorAll('select')].map((select) => select.id),
        values: [...list.querySelector('select')!.options].slice(1).map((option) => option.value),
      })),
    )
    for (const { kind, names, ids, values } of lists) {
      expect(ids, 'an id says no more than a name').toEqual(names)
      if (kind === 'ol') {
        const right = orders.find((order) => order.includes(names[0]!))!
        expect([...names].sort()).toEqual([...right].sort())
        expect(names).not.toEqual(right)
        expect(names).not.toEqual(right.toReversed())
        expect(names, 'the names in the order of the alphabet').not.toEqual([...right].sort())
        expect(names.join()).not.toMatch(/\d/)
      } else {
        for (const [i, line] of names.entries())
          expect(values[i], `${line} is beside its partner`).not.toBe(pairs[line])
        expect(new Set([...names, ...values]).size, 'no line has the name of a partner').toBe(
          names.length + values.length,
        )
      }
    }
  })

test('a number stays with its unit, and the photon has the two constants that it needs', async () => {
  for (const name of [...asking, 'exam', 'marked'])
    expect(
      read(name)
        .split('<body>')[1]!
        .replace(/<option.*?<\/option>|<[^>]*>/g, '|'),
      name,
    ).not.toMatch(/\d (?:s|cm|km|nm|m\/s|J)\b|[×=] [\d]/)
  for (const words of ['6.626\u00a0×\u00a010⁻³⁴\u00a0J\u00a0s', '2.998\u00a0×\u00a010⁸\u00a0m/s'])
    expect(read('formulas')).toContain(words)
})

test('sent, with no result: the page shows the answers of the person and nothing else', async ({ page }) => {
  expect(read('exam')).not.toMatch(/data-mark|data-answer|data-explains|<!--|right/i)
  await visit(page, pathOf('exam'), 1280, 900, false)
  await expect(page.getByLabel('Condensation')).toHaveValue('2')
  await expect(page.getByLabel('Condensation')).toBeDisabled()
  await expect(page.getByLabel('Speed')).toHaveValue('9.8')
})

test('marked: each mark stands after its field, and a right answer only beside a wrong one', async ({ page }) => {
  await visit(page, pathOf('marked'), 1280, 900, false)
  const parts = await page.locator('ubc-question :is(select, input)').evaluateAll((all) =>
    all.map((field) => {
      const mark = field.nextElementSibling,
        answer = mark?.nextElementSibling
      const chosen = (field as HTMLInputElement).value,
        right = answer?.getAttribute('data-answer')
      return { mark: mark?.getAttribute('data-mark'), hasAnswer: right != null, isOther: right !== chosen }
    }),
  )
  expect(parts).toHaveLength(11)
  for (const part of parts)
    expect(part).toEqual({ mark: part.hasAnswer ? 'wrong' : 'right', hasAnswer: part.hasAnswer, isOther: true })
  // Each kind of mark has a shape too, so colour is never the only sign.
  for (const kind of ['right', 'partly', 'wrong']) {
    const [mark, page_] = await page
      .locator(`[data-mark="${kind}"]`)
      .first()
      .evaluate((el) => [getComputedStyle(el, '::before').content, getComputedStyle(el).color])
    expect(mark, kind).toBe('""')
    expect(page_).not.toBe(await page.locator('body').evaluate((el) => getComputedStyle(el).color))
  }
})

test('one class of an app wins over the styles of a question', async ({ page }) => {
  await visit(page, pathOf('order'), 1280, 900, false)
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.mine { background-color: rgb(1, 2, 3); margin: 7px; padding: 9px }')
    document.adoptedStyleSheets = [sheet]
    for (const part of document.querySelectorAll('ubc-question, ubc-question :is(li, select, ol)'))
      part.className = 'mine'
  })
  for (const part of ['ubc-question', 'ubc-question ol', 'ubc-question li', 'ubc-question select'])
    expect(
      await page
        .locator(part)
        .first()
        .evaluate((el) => {
          const s = getComputedStyle(el)
          return [s.backgroundColor, s.marginTop, s.paddingTop]
        }),
      part,
    ).toEqual(['rgb(1, 2, 3)', '7px', '9px'])
})

const looks = ['turns', 'lines', 'pieces']
/** Opens a page with this look on each question. question.js waits until `come`, as on a slow connection. */
async function slowly(page: Page, name: string, layout: string, width: number) {
  await visit(page, 'examples/app/smallest.html', width) // it makes the routes, and those below come before them
  let come = () => {}
  const waits = new Promise<void>((done) => {
    come = done
  })
  const html = read(name)
    .replace(/ layout="\w+"/g, '')
    .replaceAll('<ubc-question ', `<ubc-question layout="${layout}" `)
  await page.route(`**/${pathOf(name)}`, (route) =>
    route.fulfill({ contentType: 'text/html; charset=utf-8', body: html }),
  )
  await page.route('**/ui/question.js', async (route) => {
    await waits
    await route.fallback()
  })
  await page.goto(`http://ubc.test/${pathOf(name)}`, { waitUntil: 'commit' }) // in Firefox, the page is loaded only after question.js
  await page.waitForFunction(() => customElements.get('ubc-app'))
  await settle(page)
  return async () => {
    come()
    await extrasReady(page)
    await expect(page.locator('.ubc-face').first()).toBeAttached()
    await settle(page)
  }
}

for (const layout of looks)
  test(`${layout}: the script comes late on a phone, and nothing is lost of what the person did`, async ({ page }) => {
    const said = listen(page)
    const field = (name: string) => page.locator(`ubc-question [name="${name}"]`)
    /** Where the person is: the field, or what stands for it. */
    const here = () =>
      page.evaluate(() => {
        const at = document.activeElement as HTMLInputElement
        return [at.closest<HTMLElement>('[data-field]')?.dataset.field ?? at.name, at.selectionStart ?? undefined]
      })
    for (const last of ['speed', 'runoff', 'nucleus', 'tea']) {
      const come = await slowly(page, 'lines', layout, 390)
      await field('evaporation').selectOption('1')
      await field('condensation').selectOption('2')
      await field('coffee').selectOption('less')
      await field('speed').pressSequentially('19')
      if (last === 'speed')
        await page.keyboard.press('ArrowLeft') // the cursor is in the middle
      else await field(last).focus()
      await come()
      for (const [name, value] of Object.entries({
        evaporation: '1',
        condensation: '2',
        runoff: '',
        precipitation: '',
        nucleus: '',
        coffee: 'less',
        tea: '',
        speed: '19',
      }))
        await expect(field(name), name).toHaveValue(value)
      if (last === 'speed') {
        expect(await here()).toEqual(['speed', 1])
        await page.keyboard.type('.')
        await expect(field('speed')).toHaveValue('1.9')
      } else {
        // In an order, the look can ask for the next place, and no line is in it. Then the person is still in this question.
        const kind = await page.evaluate(() => document.activeElement!.closest('ubc-question')?.getAttribute('kind'))
        expect(kind, last).toBe({ runoff: 'order', nucleus: 'match', tea: 'blank' }[last])
        if (last !== 'runoff') expect((await here())[0]).toBe(last)
      }
    }
    // A blank to type in, too.
    const come = await slowly(page, 'formulas', layout, 390)
    await field('hydrogen').pressSequentially('2')
    await field('oxygen').pressSequentially('1')
    await come()
    await expect(field('hydrogen')).toHaveValue('2')
    expect((await here())[0]).toBe('oxygen')
    await page.keyboard.type('0')
    await expect(field('oxygen')).toHaveValue('10')
    expect(said).toEqual([])
  })

for (const layout of looks)
  test(`${layout}: little of the page moves when the script comes`, async ({ page }) => {
    const places = () =>
      page.locator('ubc-question').evaluateAll((all) =>
        all.map((each) => {
          const { top, height } = each.getBoundingClientRect()
          return { top, height }
        }),
      )
    for (const width of [390, 1280])
      for (const name of ['order', 'match', 'blank', 'number']) {
        const come = await slowly(page, name, layout, width)
        const [before] = await places()
        await come()
        const [after] = await places()
        expect(after!.top, `${name} at ${width} px: its top`).toBe(before!.top)
        // The room is a guess before the script comes. With narrow letters the pieces need one row less, and that is 53 px.
        expect(Math.abs(after!.height - before!.height), `${name} at ${width} px: what is below`).toBeLessThan(90)
      }
  })

test('where scripts are off, a question leaves no empty room', async ({ browser }) => {
  const server = await startClass()
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    for (const name of ['match', 'blank', 'pieces', 'lines']) {
      await page.goto(`${server.url}/${pathOf(name)}`)
      expect(
        new Set(
          await page
            .locator('ubc-question')
            .evaluateAll((all) => all.map((each) => getComputedStyle(each).paddingBottom)),
        ),
        name,
      ).toEqual(new Set(['0px']))
    }
  } finally {
    await context.close()
    await server.close()
  }
})

for (const layout of looks)
  test(`${layout}: on a stage, the reason is large, and a hint adds no space`, async ({ page }) => {
    await visit(page, pathOf('projector'), 1280, 720)
    await page.evaluate((layout) => {
      const question = document.querySelector('ubc-question')!
      question.setAttribute('layout', layout)
      question.querySelector('fieldset')!.disabled = true
      question
        .querySelector('fieldset')!
        .insertAdjacentHTML('beforeend', '<div data-explains="question"><p>Water rises as vapour.</p></div>')
    }, layout)
    await settle(page)
    const [size, margin] = await page
      .locator('ubc-question')
      .evaluate((el) => [
        parseFloat(getComputedStyle(el.querySelector('[data-explains] p')!).fontSize),
        getComputedStyle(el).margin,
      ])
    expect(size).toBeGreaterThanOrEqual(24)
    expect(margin).toBe('0px')
  })
