// The class "answers": what a person answered, each with a Change link.
import { expect, test, type Locator, type Page } from '@playwright/test'
import { contrast } from './look.ts'
import { adjust, checkExamples, settle, sideways, visit, words } from './pages.ts'

const path = 'examples/steps/booking.html'
checkExamples([path])

const spacing = `* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }`

/** One row, with the Change that an app writes. `change` false leaves it out. */
const row = (question: string, answers: string[], change: string | boolean = true) =>
  `<div><dt>${question}</dt>${answers.map((each) => `<dd>${each}</dd>`).join('')}${
    change === false
      ? ''
      : `<dd>${change === true ? `<a href="booking.html" aria-label="Change ${question.toLowerCase()}">Change</a>` : change}</dd>`
  }</div>`

/** Puts rows of its own in the list of the example page. */
const fill = async (page: Page, rows: string[]) => {
  await page.locator('dl.answers').evaluate((list, html) => {
    list.innerHTML = html
  }, rows.join(''))
  await settle(page)
}

const open = async (page: Page, width = 1280, rows?: string[], script = true) => {
  await visit(page, path, width, 800, script)
  if (rows) await fill(page, rows)
}

type Box = { left: number; right: number; top: number; bottom: number; width: number; height: number }
type Row = { box: Box; dt: Box; answers: Box[]; change: Box | null }

/** Where the parts of each row are. The box of a dt or a dd is the box of its words. */
const rows = (page: Page): Promise<Row[]> =>
  page.locator('dl.answers > div').evaluateAll((all) =>
    all.map((each) => {
      const box = (el: Element) => el.getBoundingClientRect().toJSON()
      const of = (el: Element) => {
        const range = document.createRange()
        range.selectNodeContents(el)
        return range.getBoundingClientRect().toJSON()
      }
      const press = each.querySelector('dd ~ dd:last-child > :is(a[aria-label], button, form)')
      return {
        box: box(each),
        dt: of(each.querySelector('dt')!),
        answers: [...each.querySelectorAll('dd')].filter((dd) => !press || !dd.contains(press)).map(of),
        change: press ? box(press.matches('form') ? press.querySelector('button')! : press) : null,
      }
    }),
  )

const listBox = (page: Page) => page.locator('dl.answers').evaluate((el) => el.getBoundingClientRect().toJSON() as Box)

/** The wide form: question, answer and Change beside each other. */
const expectWide = async (page: Page) => {
  const list = await listBox(page)
  const all = await rows(page)
  for (const {
    dt,
    answers: [answer],
    change,
  } of all) {
    if (change) expect(Math.abs(change.right - list.right)).toBeLessThan(1)
    if (!answer!.width) continue // an empty answer has no words to measure
    expect(Math.abs(answer!.top - dt.top)).toBeLessThan(2)
    expect(answer!.left).toBeGreaterThan(dt.right)
    if (change) expect(change.left).toBeGreaterThan(answer!.right)
  }
  const starts = all.map(({ answers }) => Math.round(answers[0]!.left)).filter((left) => left > 0)
  expect(new Set(starts).size, 'the answers start at one place').toBeLessThanOrEqual(1)
}

/** The small form: the question above the answer, Change at the end of the question's line. */
const expectSmall = async (page: Page) => {
  const list = await listBox(page)
  for (const { dt, answers, change } of await rows(page)) {
    for (const answer of answers.filter((each) => each.width)) {
      expect(answer.top).toBeGreaterThan(dt.bottom - 4)
      expect(Math.abs(answer.left - dt.left)).toBeLessThan(2)
      if (change) expect(answer.right).toBeLessThan(change.left)
    }
    if (change) {
      expect(Math.abs(change.right - list.right)).toBeLessThan(1)
      expect(Math.abs((change.top + change.bottom) / 2 - (dt.top + Math.min(dt.height, 24) / 2))).toBeLessThan(4)
    }
  }
}

/** Every Change is 44 px high or more, none is on another, and none is on words. */
const expectPressable = async (page: Page) => {
  const all = await rows(page)
  const presses = all.flatMap(({ change }) => (change ? [change] : []))
  for (const each of presses) expect(each.height).toBeGreaterThanOrEqual(44)
  const over = (a: Box, b: Box) =>
    a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
  expect(presses.filter((a, i) => presses.some((b, j) => i < j && over(a, b)))).toEqual([])
  expect(
    presses.filter((press) => all.some(({ dt, answers }) => [dt, ...answers].some((text) => over(press, text)))),
  ).toEqual([])
}

const expectInside = async (page: Page, width: number) => {
  expect(await sideways(page)).toBe(0)
  // The name of the app is in the frame. The tests of ubc-app look at that.
  expect(
    (await words(page)).filter(
      ({ left, right, text }) => text !== 'EOSC 340 office hours' && (left < 0 || right > width),
    ),
  ).toEqual([])
}

const style = (at: Locator, property: string) =>
  at.first().evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), property)

/** Puts the list in a box of its own, which a test can then style. */
const inPart = (page: Page) =>
  page.locator('dl.answers').evaluate((list) => {
    const part = document.createElement('div')
    part.className = 'part'
    list.before(part)
    part.append(list)
  })

test.describe('the room that the list has decides its form', () => {
  test('wide in a laptop window, small on a phone', async ({ page }) => {
    await open(page)
    await expectWide(page)
    await expectPressable(page)
    for (const width of [390, 320]) {
      await open(page, width)
      await expectSmall(page)
      await expectPressable(page)
    }
  })

  test('both sides of 34rem, in a wide window', async ({ page }) => {
    await open(page)
    await adjust(page, '.answers { inline-size: 34rem }')
    await expectWide(page)
    await adjust(page, '.answers { inline-size: calc(34rem - 1px) }')
    await expectSmall(page)
  })

  test('small in a narrow part of a wide page', async ({ page }) => {
    await open(page, 1440)
    await inPart(page)
    await adjust(page, '.part { inline-size: 20rem }')
    await expectSmall(page)
    await expectPressable(page)
  })

  test('it has a width in a box that fits its content', async ({ page }) => {
    await open(page)
    await inPart(page)
    for (const css of [
      'display: flex; align-items: flex-start',
      'display: grid; justify-content: start',
      'display: inline-block',
      'float: left',
    ]) {
      await adjust(page, `.part { ${css} }`)
      expect((await listBox(page)).width, css).toBeGreaterThanOrEqual(256)
    }
  })

  for (const layout of ['', 'side'])
    test(`in ubc-app ${layout ? 'with layout="side"' : 'without a layout'}, wide and small`, async ({ page }) => {
      await open(page, 1440)
      if (layout) await page.locator('ubc-app').evaluate((app, value) => app.setAttribute('layout', value), layout)
      await settle(page)
      await expectWide(page)
      await page.setViewportSize({ width: 390, height: 800 })
      await settle(page)
      await expectSmall(page)
    })

  test('the same without the script', async ({ page }) => {
    await open(page, 1280, undefined, false)
    await expectWide(page)
    await open(page, 390, undefined, false)
    await expectSmall(page)
    await expectPressable(page)
  })
})

const long = 'a'.repeat(2000)
const question = 'Which parts of your field report do you want your instructor to read before then?'

test.describe('what an app puts in it', () => {
  for (const width of [1280, 320]) {
    const form = width > 600 ? expectWide : expectSmall

    test(`rows with and without Change, at ${width} px`, async ({ page }) => {
      await open(page, width, [row('Title', ['Glaciers'], false), row('Place', ['Room 4021'])])
      await form(page)
      await expectPressable(page)
      // One weight for all the answers of a list that a person can change.
      expect(
        await page.locator('dd:first-of-type').evaluateAll((all) => all.map((el) => getComputedStyle(el).fontWeight)),
      ).toEqual(['600', '600'])
    })

    test(`a list only for reading, at ${width} px`, async ({ page }) => {
      await open(page, width, [
        row('Name', ['Ada Lee'], false),
        row('Files', ['<a href="booking.html">report.pdf</a>', '<a href="booking.html">measurements.csv</a>'], false),
        row('Map', ['See <a href="booking.html">the map</a>'], false),
      ])
      await form(page)
      const all = await rows(page)
      expect(all.map((each) => each.change)).toEqual([null, null, null])
      const [first, second] = all[1]!.answers
      expect(second!.top).toBeGreaterThan(first!.bottom - 1)
      expect(Math.abs(second!.left - first!.left)).toBeLessThan(1)
      expect(
        await page.locator('dd').evaluateAll((list) => [...new Set(list.map((el) => getComputedStyle(el).fontWeight))]),
      ).toEqual(['400'])
    })

    test(`several answers come before one Change, at ${width} px`, async ({ page }) => {
      const files = ['report.pdf', 'measurements.csv', 'photo of the ice.jpg']
      await open(page, width, [row('Files', files), row(question, files), row('Phone', ['No answer'])])
      await form(page)
      await expectPressable(page)
      for (const { answers, change, dt } of (await rows(page)).slice(0, 2)) {
        expect(answers).toHaveLength(3)
        for (const [i, answer] of answers.slice(1).entries()) {
          expect(Math.abs(answer.left - answers[0]!.left)).toBeLessThan(1)
          expect(answer.top - answers[i]!.bottom, 'no gap between two answers').toBeLessThan(8)
        }
        expect(change!.top).toBeLessThan(dt.top)
      }
    })

    test(`Change can be a button in a form, at ${width} px`, async ({ page }) => {
      const button =
        '<form method="post" action="sent.html">\n  <input type="hidden" name="step" value="2">\n  <button aria-label="Change place">Change</button>\n</form>'
      await open(page, width, [row('Place', ['Room 4021'], button), row('Phone', ['No answer'])])
      await form(page)
      await expectPressable(page)
      const [first, second] = await rows(page)
      expect(Math.abs(first!.box.height - second!.box.height), 'as high as a row with a link').toBeLessThan(2)
      // It looks as the link does.
      for (const property of ['color', 'font-weight', 'text-decoration-line', 'background-color'])
        expect(await style(page.locator('dl button'), property), property).toBe(
          await style(page.locator('dl a'), property),
        )
    })

    test(`long and strange answers stay inside, at ${width} px`, async ({ page }) => {
      await open(page, width, [
        row('Notes', [long]),
        row(question, ['Yes']),
        row(long.slice(0, 80), ['Yes']),
        row('Phone', ['']),
        row('Time', ['<strong>This time is taken. Choose another.</strong>']),
      ])
      await expectInside(page, width)
      await form(page)
      await expectPressable(page)
    })

    test(`one row and thirty rows, at ${width} px`, async ({ page }) => {
      for (const count of [1, 30]) {
        await open(
          page,
          width,
          Array.from({ length: count }, (_, i) => row(`Answer ${i + 1}`, ['Yes'])),
        )
        await form(page)
        await expectPressable(page)
      }
    })

    test(`right to left, at ${width} px`, async ({ page }) => {
      await open(page, width, [row('Place', ['Room 4021'])])
      await page.locator('html').evaluate((el) => el.setAttribute('dir', 'rtl'))
      await settle(page)
      const list = await listBox(page)
      const [
        {
          dt,
          answers: [answer],
          change,
        },
      ] = (await rows(page)) as [Row]
      expect(Math.abs(dt.right - list.right)).toBeLessThan(1)
      expect(Math.abs(change!.left - list.left)).toBeLessThan(1)
      expect(answer!.right).toBeLessThanOrEqual(dt.right + 1)
    })
  }

  test('HTML over several lines has no empty line', async ({ page }) => {
    await open(page, 1280, [
      row('Title', ['Glaciers']),
      row(
        'Title',
        ['\n          Glaciers\n        '],
        '\n          <a href="#1" aria-label="Change title">Change</a>\n        ',
      ),
    ])
    const [short, long] = await rows(page)
    expect(long!.box.height).toBe(short!.box.height)
    await expectWide(page)
    await expectPressable(page)
  })

  test('a button in an answer keeps its look, in a list only for reading', async ({ page }) => {
    await open(page, 1280, [row('Sound', ['Two minutes', 'voice.mp3 <button>Play</button>'], false)])
    expect((await page.locator('dl button').boundingBox())!.height).toBeGreaterThanOrEqual(44)
    expect(await style(page.locator('dl button'), 'border-top-style')).toBe('solid')
  })

  test('the class on something that is not a dl changes nothing', async ({ page }) => {
    await open(page)
    await page.locator('dl.answers').evaluate((list) => {
      list.outerHTML = '<div class="answers"><div id="inner"><label>Yes</label></div></div>'
    })
    expect(await style(page.locator('div.answers'), 'container-type')).toBe('normal')
    expect(await style(page.locator('#inner'), 'display')).toBe('block')
  })

  test('a problem has the bad colour, and words, in light and dark', async ({ page }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await open(page, 1280, [row('Time', ['<strong>This time is taken.</strong>'])])
      const bad = await page.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('i'))
        probe.style.color = 'var(--ubc-color-bad)'
        return getComputedStyle(probe).color
      })
      const color = await style(page.locator('dd strong'), 'color')
      expect(color).toBe(bad)
      expect(contrast(color, await style(page.locator('body'), 'background-color'))).toBeGreaterThan(4.5)
    }
  })

  test('a link in an answer is an ordinary link', async ({ page }) => {
    await open(page, 1280, [row('File', ['<a href="booking.html">report.pdf</a>'])])
    expect(await style(page.locator('dd a'), 'display')).toBe('inline')
  })
})

test.describe('how a person uses it', () => {
  test('each Change has a name that says what it changes', async ({ page }) => {
    await open(page)
    const names = ['day and time', 'place', 'what you want to talk about', 'phone number']
    for (const name of names)
      await expect(page.getByRole('link', { name: `Change ${name}`, exact: true })).toHaveText('Change')
    await expect(page.locator('dl.answers').getByRole('link')).toHaveCount(names.length)
  })

  test('the accessibility tree has each question with its answer', async ({ page }) => {
    await open(page, 390)
    await expect(page.locator('dl.answers')).toMatchAriaSnapshot(`
      - term: Day and time
      - definition: Thursday, January 14, from 14:30 to 14:50
      - definition:
        - link "Change day and time"
      - term: Place
      - definition: Earth Sciences Building, room 4021
      - definition:
        - link "Change place"
      - term: What you want to talk about
      - definition: /How to show the error.*Whether EOSC 372/
      - definition:
        - link "Change what you want to talk about"
      - term: Phone number
      - definition: No answer
      - definition:
        - link "Change phone number"
    `)
  })

  for (const width of [1280, 320])
    test(`the focus ring of Change is whole, at ${width} px`, async ({ page }) => {
      await open(page, width)
      for (const link of await page.locator('dl.answers a').all()) {
        await link.focus()
        const ring = await link.evaluate((el) => {
          const { left, right } = el.getBoundingClientRect()
          const cut = []
          for (let at = el.parentElement; at && at !== document.documentElement; at = at.parentElement)
            if (
              getComputedStyle(at).overflow !== 'visible' ||
              /paint|strict|content/.test(getComputedStyle(at).contain)
            )
              cut.push(at.tagName)
          return { style: getComputedStyle(el).outlineStyle, left: left - 6, right: right + 6, cut }
        })
        expect(ring.style).toBe('solid')
        expect(ring.cut).toEqual([])
        expect(ring.left).toBeGreaterThanOrEqual(0)
        expect(ring.right).toBeLessThanOrEqual(width)
      }
    })

  for (const width of [1280, 320])
    test(`text at 200% and the text spacing of WCAG 1.4.12, at ${width} px`, async ({ page }) => {
      for (const css of ['html { font-size: 200% }', spacing, `html { font-size: 200% } ${spacing}`]) {
        await open(page, width)
        await adjust(page, css)
        await settle(page)
        await expectInside(page, width)
        await expectPressable(page)
      }
    })

  test('at 200% on a phone, Change goes below the answer', async ({ page }) => {
    await open(page, 320)
    await adjust(page, 'html { font-size: 200% }')
    for (const { answers, change } of await rows(page))
      expect(change!.top).toBeGreaterThanOrEqual(answers.at(-1)!.bottom - 1)
  })

  for (const media of [{ forcedColors: 'active' }, { media: 'print' }, { colorScheme: 'dark' }] as const)
    test(`it keeps its look: ${Object.values(media)}`, async ({ page }) => {
      await page.emulateMedia(media)
      await open(page)
      await expectWide(page)
      for (const each of await page.locator('dl.answers > div').all()) {
        expect(await style(each, 'border-top-style')).toBe('solid')
        expect(await style(each, 'border-top-color')).not.toBe(await style(page.locator('body'), 'background-color'))
      }
      await expect(page.locator('dl.answers a').first()).toBeVisible()
    })
})

test.describe('what an app can change', () => {
  test('the line between two answers and the width of the questions', async ({ page }) => {
    await open(page)
    await adjust(page, ':root { --ubc-answers-line: rgb(1, 2, 3); --ubc-answers-question-width: 20rem }')
    expect(await style(page.locator('dl.answers > div'), 'border-top-color')).toBe('rgb(1, 2, 3)')
    expect(await style(page.locator('dl.answers'), 'border-bottom-color')).toBe('rgb(1, 2, 3)')
    const [
      {
        dt,
        answers: [answer],
      },
    ] = (await rows(page)) as [Row]
    expect(answer!.left - dt.left).toBeCloseTo(20 * 16 + 24, 0)
  })

  test('a question is lighter than its answer', async ({ page }) => {
    await open(page)
    expect(await style(page.locator('dl dt'), 'font-weight')).toBe('400')
    expect(await style(page.locator('dl dd'), 'font-weight')).toBe('600')
  })

  test('a list without the class has none of its look', async ({ page }) => {
    await open(page)
    await page.locator('dl.answers').evaluate((list) => list.removeAttribute('class'))
    expect(await style(page.locator('dl > div'), 'display')).toBe('block')
    expect(await style(page.locator('dl > div'), 'border-top-style')).toBe('none')
    expect(await style(page.locator('dl'), 'container-type')).toBe('normal')
  })
})
