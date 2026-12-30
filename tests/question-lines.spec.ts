import { expect, test, type Locator, type Page } from '@playwright/test'
import { useOneFont } from './look.ts'
import { extrasReady, open } from './open.ts'
import { axe, listen, settle, sideways, tooSmall, words } from './pages.ts'

// The look "lines" of ubc-question: a form with everything in sight. question.spec.ts has the tests that hold for all looks.
type Texts = readonly string[]
const math = (inside: string) => `<math>${inside}</math>`
const options = (list: Texts, first = 'Choose', names = list) =>
  `<option value="">${first}</option>` + list.map((text, i) => `<option value="${i + 1}">${names[i]}</option>`).join('')
/** `more` stands after the field of each line, as a mark does. `picked` is the value of each line. */
type Extra = { more?: Texts; picked?: Texts; names?: Texts; partnerNames?: Texts }
const line = (name: string, words: string, list: string, { more, picked, names }: Extra, i: number) =>
  `<li${names ? ` data-name="${names[i]}"` : ''}><label for="${name}">${words}</label> <select id="${name}" name="${name}">${picked?.[i] ? list.replace(`value="${picked[i]}"`, '$& selected') : list}</select>${more?.[i] ?? ''}</li>`
const order = (lines: Texts, extra: Extra = {}, name = 'w') =>
  `<ol>${lines
    .map((each, i) =>
      line(
        `${name}${i + 1}`,
        each,
        options(
          lines.map((_, n) => `${n + 1}`),
          'Place',
        ),
        extra,
        i,
      ),
    )
    .join('')}</ol>`
const match = (lines: Texts, partners: Texts, extra: Extra = {}, name = 'c') =>
  `<ul>${lines.map((each, i) => line(`${name}${i + 1}`, each, options(partners, 'Choose', extra.partnerNames), extra, i)).join('')}</ul>${
    extra.partnerNames
      ? `<ul data-partners>${partners.map((each, i) => `<li data-value="${i + 1}">${each}</li>`).join('')}</ul>`
      : ''
  }`
const pick = (name: string, n: number, of: number, list: Texts) =>
  `<select name="${name}${n}" aria-label="Blank ${n} of ${of}">${options(list)}</select>`
const type = (name: string, n: number, of: number, more = '') =>
  `<input name="${name}${n}" aria-label="Blank ${n} of ${of}" autocomplete="off" ${more}>`
const numeral = (more = '') => `<input name="m" aria-label="Your number" autocomplete="off" ${more}>`

const water = ['Condensation', 'Runoff', 'Evaporation', 'Precipitation']
const cell = ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion']
const jobs = ['Stores the DNA', 'Releases energy from sugar', 'Breaks down waste', 'Builds proteins', 'Captures light']
const events = [
  'The federal government forces Japanese Canadians to leave their homes on the coast of British Columbia',
  'The Constitution Act recognizes and affirms existing Aboriginal and treaty rights',
  'British Columbia joins Confederation, with the promise of a railway to the rest of Canada',
  'First Nations people with status can vote in federal elections and keep that status',
  'The Chinese Immigration Act stops almost all immigration from China',
]
const statements = [
  'Act only on a rule that you could want everyone to follow.',
  'The right act is the one that brings the most happiness to the most people.',
  'It is wrong to lie, even when a lie would help more people than the truth.',
  'Ask what a person of good character would do here.',
]
const graph = (d: string, label: string) =>
  `<svg viewBox="-50 -50 100 100" role="img" aria-label="${label}" width="96" height="96"><path d="M-46 0H46M0-46V46${d}" fill="none" stroke="currentColor" stroke-width="3"/></svg>`
const graphs = match(
  [
    graph('M-44 2Q-5 5 -2 44M2-44Q5-5 44-2', 'Two separate curves'),
    graph('M-44 0Q10 0 16-46', 'A curve that rises faster and faster'),
    graph('M-20-40Q0 40 20-40', 'A curve that comes down and goes up'),
    graph('M-44-9Q-22 30 0 0T44 9', 'A wave'),
  ],
  [
    math('<mi>y</mi><mo>=</mo><msup><mi>x</mi><mn>2</mn></msup>'),
    math('<mi>y</mi><mo>=</mo><mi>sin</mi><mi>x</mi>'),
    math('<mi>y</mi><mo>=</mo><mfrac><mn>1</mn><mi>x</mi></mfrac>'),
    math('<mi>y</mi><mo>=</mo><msup><mi>e</mi><mi>x</mi></msup>'),
  ],
  {
    names: ['Graph A', 'Graph B', 'Graph C', 'Graph D'],
    partnerNames: ['y = x squared', 'y = sin x', 'y = 1 over x', 'y = e to the x'],
  },
)
const french = `<p lang="fr">Hier, nous ${type('v', 1, 2)} (aller, masculin) au marché, et j’${type('v', 2, 2)} (acheter) des pommes.</p>`
const price = `<p>When the price of coffee rises and nothing else changes, people usually buy ${pick('p', 1, 2, ['the same amount of', 'less', 'more'])} coffee, and the demand for tea, a substitute, usually ${pick('p', 2, 2, ['falls', 'stays the same', 'rises'])}.</p>`
const map = `<p>${numeral()} <select name="u" aria-label="Unit">${options(['cm', 'm', 'km'], 'Unit')}</select></p>`
const photon = `<p>${numeral()} <input name="u" aria-label="Unit" placeholder="Unit" size="6" autocomplete="off"></p>`
/** The 14 questions of the drawings: the kind, what it asks, what is inside and the settings. */
const quiz: Record<string, readonly [string, string, string, string?]> = {
  water: ['order', 'Water leaves the sea and comes back to it. Put the steps in order.', order(water)],
  canada: ['order', 'Put these events in order.', order(events)],
  growth: [
    'order',
    'For very large n, which of these grows slowest?',
    order(
      [
        math('<msup><mi>n</mi><mn>2</mn></msup>'),
        math('<mi>log</mi><mi>n</mi>'),
        math('<msup><mn>2</mn><mi>n</mi></msup>'),
        math('<mi>n</mi>'),
        math('<mi>n</mi><mi>log</mi><mi>n</mi>'),
      ],
      { names: ['n squared', 'log n', '2 to the n', 'n', 'n log n'] },
    ),
  ],
  cell: ['match', 'Match each part of a cell to its main job.', match(cell, jobs)],
  graphs: ['match', 'Match each graph to its function.', graphs],
  ethics: [
    'match',
    'Which theory fits each statement best?',
    match(statements, ['Virtue ethics', 'Kantian ethics', 'Utilitarianism']),
    'shared',
  ],
  price: ['blank', 'Complete the sentence.', price],
  french: ['blank', 'Write each verb in the passé composé.', french],
  pvalue: [
    'blank',
    'Complete the report.',
    `<p>We compared the sleep of 40 students before and after the exams. The test gave a p-value of 0.03, so at the 5% level we ${pick('r', 1, 3, ['accept', 'reject', 'do not reject'])} the null hypothesis. This p-value is the probability of a difference at least this large when the null hypothesis is ${pick('r', 2, 3, ['false', 'true'])}. It ${pick('r', 3, 3, ['is', 'is not'])} the probability that the null hypothesis is true.</p>`,
  ],
  burn: [
    'blank',
    'Balance the equation with the smallest whole numbers.',
    `<p>${type('b', 1, 3, 'size="2"')} H<sub>2</sub> + ${type('b', 2, 3, 'size="2"')} O<sub>2</sub> → ${type('b', 3, 3, 'size="2"')} H<sub>2</sub>O</p>`,
  ],
  fall: ['number', 'A stone falls from rest for 2.0 s. How fast does it move then?', `<p>${numeral()} m/s</p>`],
  map: ['number', 'On a map at 1 : 50 000, a path is 6.4 cm long. How long is the real path?', map],
  photon: ['number', 'What is the energy of one photon of green light with a wavelength of 500 nm?', photon],
  coat: [
    'number',
    'A shop buys a coat for $80 and adds a markup of 45% of the cost. What is the selling price?',
    `<p>$ ${numeral()}</p>`,
  ],
}
const question = (kind: string, body: string, more = 'required', shut = '', ask = 'The question') =>
  `<ubc-question kind="${kind}" layout="lines" ${more}><fieldset ${shut}><legend><h2>${ask}</h2></legend>${body}</fieldset></ubc-question>`
const ofQuiz = (id: string) => {
  const [kind, ask, body, more = ''] = quiz[id]!
  return question(kind, body, `required ${more}`, '', ask)
}

/** Puts HTML in a page with a header, as an app does. */
const fill = (page: Page, html: string) =>
  page.evaluate((html) => {
    document.body.innerHTML = `<ubc-app name="Quiz"><h1>Quiz</h1><form>${html}<button>Send</button> <button type="reset">Start again</button></form></ubc-app>`
    Object.assign(window, { sent: 0 })
    document.addEventListener('submit', (event) => {
      event.preventDefault()
      ;(window as unknown as { sent: number }).sent++
    })
  }, html)
const put = async (page: Page, html: string) => {
  await open(page, 'examples/app/smallest.html')
  await fill(page, html)
  await extrasReady(page)
  await settle(page)
}
const send = async (page: Page) => {
  await page.getByRole('button', { name: 'Send' }).click()
  await settle(page)
  return page.evaluate(() => (window as unknown as { sent: number }).sent)
}
const posts = (page: Page) =>
  page.evaluate(() =>
    [...new FormData(document.querySelector('form')!)].map(([name, value]) => `${name}=${value}`).join(' '),
  )
const list = (page: Page) => page.locator('.ubc-face ol')
/** The lines from first to last, each with its number. */
const lines = (page: Page) =>
  list(page)
    .locator('> li')
    .evaluateAll((all) =>
      all.map((each) =>
        [each.querySelector('.ubc-place')!.textContent, each.querySelector('.ubc-words')!.textContent].join(' ').trim(),
      ),
    )
const wordsInOrder = async (page: Page) => (await lines(page)).map((each) => each.replace(/^\d+ /, ''))
const button = (page: Page, name: string, how: 'up' | 'down') =>
  page.getByRole('button', { name: `Move ${name} ${how}`, exact: true })
const tick = (page: Page) => page.getByRole('checkbox', { name: 'This order is my answer' })
/** After Tab, a part is enough: Firefox does not scroll to a control that shows a part of itself. After a key of ours, its middle shows. */
const focusIsSeen = (page: Page, isPart = false) =>
  page.evaluate((isPart) => {
    const part = document.activeElement!,
      { left, right, top, bottom } = part.getBoundingClientRect()
    if (isPart) return part !== document.body && bottom > 0 && top < innerHeight
    const found = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
    return (
      part !== document.body &&
      top > -1 &&
      (top + bottom) / 2 < innerHeight &&
      !!found &&
      (part.contains(found) || !!found.closest('label')?.contains(part))
    )
  }, isPart)
/** All that the voice of the question says. */
const hear = (page: Page) =>
  page.evaluate(() => {
    const log: string[] = []
    Object.assign(window, { log })
    const part = document.querySelector('ubc-question')!.shadowRoot.querySelector('[role="status"]')!
    new MutationObserver(() => {
      if (part.textContent) log.push(part.textContent)
    }).observe(part, { childList: true, characterData: true, subtree: true })
  })
const log = (page: Page) => page.evaluate(() => (window as unknown as { log: string[] }).log)

test('order: before an answer no line has a number, and the form says so', async ({ page }) => {
  await put(page, question('order', order(water)))
  expect(await lines(page)).toEqual(water)
  await expect(tick(page)).not.toBeChecked()
  await expect(page.locator('.ubc-face')).toContainText(
    'No answer yet. Move a line, or tick this if the order is right.',
  )
  await expect(page.locator('ubc-question select:visible')).toHaveCount(0)
  expect(await posts(page)).toBe('w1= w2= w3= w4=')
  expect(await send(page)).toBe(0)
  await expect(page.locator('ubc-question .ubc-error')).toHaveText('Put all 4 lines in order. 4 are left.')
  await expect(tick(page)).toBeFocused()
  await expect(tick(page)).toHaveAccessibleDescription(
    'No answer yet. Move a line, or tick this if the order is right. Put all 4 lines in order. 4 are left.',
  )
  await expect(tick(page)).toHaveAccessibleName('This order is my answer')
  await expect(tick(page)).toHaveAttribute('aria-invalid', 'true')
  await page.keyboard.press('Space')
  await expect(page.locator('ubc-question .ubc-error')).toHaveCount(0)
  await expect(tick(page)).not.toHaveAttribute('aria-invalid')
  await expect(tick(page)).toHaveAccessibleDescription('You can still move a line.')
  expect(await send(page)).toBe(1)
})

test('order: a move or the tick is an answer, and posts places 1 to n', async ({ page }) => {
  await put(page, question('order', order(water)))
  await tick(page).check()
  expect(await posts(page)).toBe('w1=1 w2=2 w3=3 w4=4')
  expect(await lines(page)).toEqual(['1 Condensation', '2 Runoff', '3 Evaporation', '4 Precipitation'])
  await expect(page.locator('.ubc-face')).toContainText('You can still move a line.')
  await tick(page).uncheck()
  expect(await posts(page)).toBe('w1= w2= w3= w4=')
  await button(page, 'Evaporation', 'up').click()
  await expect(tick(page)).toBeChecked()
  expect(await posts(page)).toBe('w1=1 w2=3 w3=2 w4=4')
  // No answer again. The lines stay where the person put them.
  await tick(page).uncheck()
  expect(await lines(page)).toEqual(['Condensation', 'Evaporation', 'Runoff', 'Precipitation'])
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  expect(await lines(page)).toEqual(water)
})

test('order: a half answer and two lines with one place show as they are, and a tick mends them', async ({ page }) => {
  await put(page, question('order', order(water, { picked: ['', '1', '', '2'] })))
  expect(await lines(page)).toEqual(['1 Runoff', '2 Precipitation', 'Condensation', 'Evaporation'])
  await expect(tick(page)).not.toBeChecked()
  await tick(page).check()
  expect(await posts(page)).toBe('w1=3 w2=1 w3=4 w4=2')
  await put(page, question('order', order(water, { picked: ['3', '1', '3', '2'] })))
  await expect(tick(page)).not.toBeChecked()
  await send(page)
  await expect(page.locator('ubc-question .ubc-error')).toHaveText('Two lines have place 3.')
  await expect(tick(page)).toBeFocused()
  await tick(page).check()
  await expect(page.locator('ubc-question .ubc-error')).toHaveCount(0)
  expect(await posts(page)).toBe('w1=3 w2=1 w3=4 w4=2')
})

test('order: the focus and the pointer stay with the line that moved', async ({ page }) => {
  await put(page, question('order', order(water)))
  const { x, y, width, height } = (await button(page, 'Condensation', 'down').boundingBox())!
  await page.mouse.move(x + width / 2, y + height / 2)
  // Two quick presses at one spot: the second is below another line, and it still moves the first.
  // The time between them is longer than the glide. During it, the line is still below the pointer.
  await page.mouse.click(x + width / 2, y + height / 2)
  await page.waitForTimeout(250)
  await page.mouse.click(x + width / 2, y + height / 2)
  await settle(page)
  expect(await lines(page)).toEqual(['1 Runoff', '2 Evaporation', '3 Condensation', '4 Precipitation'])
  await expect(button(page, 'Condensation', 'down')).toBeFocused()
  // Later, a press at that spot is for the line that is there.
  await page.waitForTimeout(1300)
  await page.mouse.click(x + width / 2, y + height / 2)
  await settle(page)
  expect(await lines(page)).toEqual(['1 Evaporation', '2 Runoff', '3 Condensation', '4 Precipitation'])
})

test('order: Home, End and the arrow keys move a line, and a drag by its number does too', async ({ page }) => {
  await put(page, question('order', order(water)))
  await button(page, 'Runoff', 'down').focus()
  for (const [key, now] of [
    ['ArrowDown', [0, 2, 1, 3]],
    ['End', [0, 2, 3, 1]],
    ['ArrowUp', [0, 2, 1, 3]],
    ['Home', [1, 0, 2, 3]],
  ] as const) {
    await page.keyboard.press(key)
    expect(await lines(page), key).toEqual(now.map((i, n) => `${n + 1} ${water[i]}`))
    await expect(button(page, 'Runoff', 'down'), key).toBeFocused()
  }
  await put(page, question('order', order(water)))
  await page.evaluate(() => {
    let changes = 0
    document.addEventListener('change', () => {
      document.body.dataset.changes = `${++changes}`
    })
  })
  const grip = list(page).locator('.ubc-place').first(),
    { x, y, width, height } = (await grip.boundingBox())!
  const drag = async (by: number) => {
    await page.mouse.move(x + width / 2, y + height / 2)
    await page.mouse.down()
    await page.mouse.move(x + width / 2, y + height / 2 + by, { steps: 8 })
  }
  await drag(140)
  expect(
    (await lines(page)).map((each) => each.slice(2)),
    'the others make room at once',
  ).toEqual(['Runoff', 'Evaporation', 'Condensation', 'Precipitation'])
  await expect(page.locator('body'), 'the app hears the end only').not.toHaveAttribute('data-changes')
  await page.mouse.up()
  expect(await posts(page)).toBe('w1=3 w2=1 w3=2 w4=4')
  await expect(page.locator('body')).toHaveAttribute('data-changes', '4')
  expect(await list(page).locator('[style], .ubc-dragged').count()).toBe(0)

  // A line that comes back to its place, and a drag that the browser stops, are no answer.
  await put(page, question('order', order(water)))
  await page.evaluate(() =>
    document.addEventListener(
      'pointerdown',
      ({ pointerId }) => {
        document.body.dataset.pointer = `${pointerId}`
      },
      true,
    ),
  )
  await drag(70)
  await page.mouse.move(x + width / 2, y + height / 2, { steps: 8 })
  await page.mouse.up()
  expect(await lines(page)).toEqual(water)
  await page.waitForTimeout(250) // the other lines glide back, over the first
  await drag(140)
  await list(page)
    .locator('.ubc-dragged .ubc-place')
    .evaluate((part) =>
      part.dispatchEvent(
        new PointerEvent('pointercancel', { bubbles: true, pointerId: Number(document.body.dataset.pointer) }),
      ),
    )
  await page.mouse.up()
  expect(await lines(page)).toEqual(water)
  expect(await posts(page)).toBe('w1= w2= w3= w4=')
})

test('match: partners with a formula are open choices, and others a native list', async ({ page }) => {
  await put(page, question('match', match(cell, jobs)) + question('match', graphs))
  const [plain, rich] = [page.locator('ubc-question').first(), page.locator('ubc-question').last()]
  await expect(plain.locator('select:visible')).toHaveCount(4)
  await expect(plain.getByRole('radio')).toHaveCount(0)
  await expect(rich.locator('select:visible')).toHaveCount(0)
  await expect(rich.locator('[data-partners]')).toBeHidden()
  await expect(rich.getByRole('radiogroup')).toHaveCount(4)
  await expect(rich.getByText('Graph B', { exact: true })).toBeVisible()
  const second = rich.getByRole('radiogroup', { name: 'Graph B' })
  await expect(second.locator('math')).toHaveCount(4)
  const tops = await second
    .locator('label')
    .evaluateAll((all) => new Set(all.map((each) => each.getBoundingClientRect().top)).size)
  expect(tops, 'beside a picture, four short choices are in one row').toBe(1)
  await second.getByRole('radio', { name: 'y = e to the x' }).click()
  expect(await posts(page)).toBe('c1= c2= c3= c4= c1= c2=4 c3= c4=')
  // The arrow keys of the browser choose in one line only.
  await second.getByRole('radio', { name: 'y = e to the x' }).focus() // Safari gives a radio no focus after a press
  await page.keyboard.press('ArrowLeft')
  expect(await posts(page)).toBe('c1= c2= c3= c4= c1= c2=3 c3= c4=')
  // The form asks for the first line that has no answer.
  await plain.locator('select').nth(0).selectOption('1')
  await plain.locator('select').nth(1).selectOption('2')
  await plain.locator('select').nth(2).selectOption('3')
  await plain.locator('select').nth(3).selectOption('4')
  await send(page)
  const first = rich.getByRole('radiogroup', { name: 'Graph A' }).getByRole('radio').first()
  await expect(first).toBeFocused()
  await expect(first).toHaveAccessibleDescription('Choose an answer for each line. 3 are left.')
  await first.check()
  await expect(first).toHaveAccessibleDescription('')
})

test('match: the same partner twice shows at once, with the names of the lines, and shared allows it', async ({
  page,
}) => {
  await put(page, question('match', match(cell, jobs)))
  await hear(page)
  await page.getByLabel('Ribosome').selectOption('4')
  await expect(page.getByLabel('Nucleus').locator('option').nth(4)).toHaveAttribute(
    'label',
    'Builds proteins (now with Ribosome)',
  )
  await expect(page.getByLabel('Ribosome').locator('option').nth(4)).not.toHaveAttribute('label')
  await page.getByLabel('Nucleus').selectOption('4')
  const note = page.locator('.ubc-face p'),
    text = '“Builds proteins” is with Ribosome and Nucleus. Each answer fits one line.'
  await expect(note).toHaveText(text)
  await expect.poll(() => log(page)).toEqual([text])
  await page.getByLabel('Chloroplast').selectOption('5')
  await page.getByLabel('Mitochondrion').selectOption('2')
  await send(page)
  await expect(page.locator('.ubc-error')).toContainText('You chose “Builds proteins” for two lines.')
  await expect(note, 'the error says it now').toBeHidden()
  await page.getByLabel('Nucleus').selectOption('1')
  await expect(note).toBeHidden()
  await put(page, question('match', match(cell, jobs), 'required shared'))
  await page.getByLabel('Ribosome').selectOption('4')
  await page.getByLabel('Nucleus').selectOption('4')
  await expect(page.locator('.ubc-face')).toHaveText('')
  await expect(page.locator('option[label]')).toHaveCount(0)
})

test('number: the field and its unit are one control', async ({ page }) => {
  for (const [body, unit] of [
    [`<p>${numeral()} m/s<sup>2</sup></p>`, 'text'],
    [map, 'field'],
    [photon, 'field'],
    [`<p>$ ${numeral()}</p>`, 'text'],
  ] as const) {
    await put(page, question('number', body))
    const p = page.locator('fieldset > p'),
      field = page.getByLabel('Your number'),
      other = unit === 'text' ? page.locator('.ubc-unit') : page.getByLabel('Unit')
    const [box, one, two] = await Promise.all([p, field, other].map(async (part) => (await part.boundingBox())!))
    expect(Math.abs(one!.y - two!.y), 'side by side').toBeLessThan(1.5)
    expect(Math.abs(one!.height - two!.height), 'as high').toBeLessThan(1.5)
    const gap = Math.min(Math.abs(one!.x + one!.width - two!.x), Math.abs(two!.x + two!.width - one!.x))
    expect(gap, 'only a thin line between').toBeLessThan(2.5)
    expect(box!.width).toBeLessThan(one!.width + two!.width + 7)
    await field.focus()
    expect(await p.evaluate((el) => getComputedStyle(el).outlineStyle), 'one ring around both').toBe('solid')
    if (unit === 'text') await expect(field).toHaveAccessibleDescription(/^(m\/s2|\$)$/)
  }
  // It shows how a power is read, and changes nothing that the person typed.
  await page.getByLabel('Your number').fill('3e8')
  await expect(page.locator('.ubc-face p')).toHaveText('We read this as 3 × 10⁸.')
  expect(await posts(page)).toBe('m=3e8')
  await page.getByLabel('Your number').fill('300')
  await expect(page.locator('.ubc-face p')).toBeHidden()
  // The unit is not said twice when the label of the app has it.
  await put(page, question('number', '<p><input name="m" aria-label="Speed, in m/s"> m/s</p>'))
  await expect(page.getByLabel('Speed')).toHaveAccessibleDescription('')
})

test('a letter that touches a blank stays with it at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  await put(page, question('blank', french) + question('blank', price))
  const apart = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('fieldset > p :is(input, select)')].flatMap((field) => {
        const { top, bottom } = field.getBoundingClientRect(),
          found: string[] = []
        for (const near of [field.previousSibling, field.nextSibling]) {
          if (
            !(near instanceof Text) ||
            !near.data.trim() ||
            (near === field.previousSibling ? /\s$/ : /^\s/).test(near.data)
          )
            continue
          const range = document.createRange()
          range.setStart(near, near === field.previousSibling ? near.length - 1 : 0)
          range.setEnd(near, near === field.previousSibling ? near.length : 1)
          const box = range.getBoundingClientRect()
          found.push(
            box.bottom > top && box.top < bottom
              ? 'together'
              : `${(field as HTMLInputElement).name}: “${near.data}” is apart`,
          )
        }
        return found
      }),
    )
  // j’ before a blank, and the full stop after one.
  for (const width of [320, 345, 390, 430, 600, 900, 1280]) {
    await page.setViewportSize({ width, height: 640 })
    expect(await apart(), `${width}`).toEqual(['together', 'together'])
    expect(await sideways(page)).toBe(0)
  }
})

test('a person who types when the script comes keeps the field, the words and the place in them', async ({ page }) => {
  let go = () => {}
  const held = new Promise<void>((done) => {
    go = done
  })
  await open(page, 'examples/app/smallest.html')
  await page.route('**/ui/question.js', async (route) => {
    await held
    await route.fallback()
  })
  await fill(page, question('blank', french))
  const field = page.locator('[name="v2"]')
  await field.pressSequentially('ai ach')
  await page.keyboard.press('ArrowLeft')
  go()
  await extrasReady(page)
  await settle(page)
  await expect(field).toBeFocused()
  await page.keyboard.type('!')
  await expect(field).toHaveValue('ai ac!h')
})

test('new HTML and a copy keep the words and the parts of the page once', async ({ page }) => {
  await put(page, question('blank', french) + question('number', `<p>${numeral()} m/s</p>`) + question('match', graphs))
  const text = () =>
    page
      .locator('ubc-question')
      .evaluateAll((all) =>
        all.map((each) => [
          each.querySelector('fieldset > :is(p, ul)')!.textContent,
          each.querySelectorAll('.ubc-own').length,
          each.querySelectorAll('.ubc-unit').length,
        ]),
      )
  const before = await text()
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('ubc-question')) el.innerHTML = String(el.innerHTML)
  })
  await settle(page)
  expect(await text()).toEqual(before)
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('ubc-question')) el.setAttribute('layout', 'turns')
  })
  await settle(page)
  expect((await text()).map(([, own]) => own)).toEqual([0, 0, 0])
})

test('each control that stands for a field has its name', async ({ page }) => {
  await put(page, question('order', order(water)) + question('match', graphs))
  const names = await page
    .locator('.ubc-face button, ubc-question [form=""]')
    .evaluateAll((all) => all.map((each) => (each as HTMLElement).dataset.field))
  expect(names).toEqual([
    ...['w1', 'w2', 'w3', 'w4'].flatMap((name) => [name, name]),
    'w1',
    ...['c1', 'c2', 'c3', 'c4'].flatMap((name) => [name, name, name, name]),
  ])
})

test('an answer that comes back gives the focus to the same line', async ({ page }) => {
  await put(page, question('order', order(water)))
  await button(page, 'Evaporation', 'down').focus()
  await page.evaluate(
    (html) => {
      document.querySelector('fieldset')!.innerHTML = html
    },
    `<legend><h2>The question</h2></legend>${order(water, { picked: ['2', '1', '3', '4'] })}`,
  )
  await settle(page)
  await expect(page.locator('li:has(:focus) .ubc-words')).toHaveText('Evaporation')
})

test('an order of one line can be ticked, and new HTML gives the focus back', async ({ page }) => {
  const said = listen(page)
  await put(page, question('order', order(['Rain'])))
  await tick(page).focus()
  await page.keyboard.press('Space')
  await page.evaluate(
    (html) => {
      document.querySelector('fieldset')!.innerHTML = html
    },
    `<legend><h2>The question</h2></legend>${order(['Rain'], { picked: ['1'] })}`,
  )
  await settle(page)
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
  expect(said).toEqual([])
})

test('a keyboard alone answers each kind, and the focus is always in sight', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Tab goes only to fields there, as a setting of the Mac says')
  await page.setViewportSize({ width: 390, height: 420 })
  await put(
    page,
    question('order', order(events)) +
      question('match', graphs) +
      question('match', match(cell, jobs)) +
      question('blank', french) +
      question('number', map),
  )
  const tab = async () => {
    await page.keyboard.press('Tab')
    await settle(page)
    expect(
      await focusIsSeen(page, true),
      await page.evaluate(() => document.activeElement!.outerHTML.slice(0, 120)),
    ).toBe(true)
  }
  await page.locator('h1').evaluate((el) => {
    el.tabIndex = -1
    el.focus()
  })
  await tab()
  await tab()
  for (const key of ['End', 'Home', 'Enter']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(250) // the line glides
    expect(await focusIsSeen(page), key).toBe(true)
  }
  expect(await posts(page)).toContain('w1=2 w2=1 w3=3')
  for (let i = 0; i < 7; i++) await tab() // three lines, then the tick
  await expect(tick(page)).toBeFocused()
  for (let i = 0; i < 4; i++) {
    await tab()
    await page.keyboard.press('Space')
    for (let n = 0; n < i; n++) await page.keyboard.press('ArrowRight')
    expect(await focusIsSeen(page, true)).toBe(true)
  }
  for (const letter of ['S', 'R', 'B', 'C']) {
    await tab()
    await page.keyboard.type(letter)
  }
  for (const typed of ['sommes', 'ai', '3.2']) {
    await tab()
    await page.keyboard.type(typed)
  }
  await tab()
  await page.keyboard.type('k')
  await tab()
  await page.keyboard.press('Enter')
  expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(1)
  expect(await posts(page)).toBe(
    'w1=2 w2=1 w3=3 w4=4 w5=5 c1=1 c2=2 c3=3 c4=4 c1=1 c2=2 c3=3 c4=5 v1=sommes v2=ai m=3.2 u=3',
  )
})

test('a screen reader hears "Condensation, now 2 of 4", once', async ({ page }) => {
  await put(page, `<div lang="fr">${question('order', order(water))}</div>`)
  await hear(page)
  await button(page, 'Condensation', 'down').focus()
  await page.keyboard.press('ArrowDown')
  await expect.poll(() => log(page)).toEqual(['Condensation, now 2 of 4'])
  await page.waitForTimeout(300)
  expect(await log(page)).toHaveLength(1)
  // Our words are English, and the words of the page keep their language.
  expect(
    await page.evaluate(
      () => document.querySelector('ubc-question')!.shadowRoot.querySelector('[role="status"]')!.innerHTML,
    ),
  ).toBe('<span lang="fr">Condensation</span>, now 2 of 4')
  await expect(button(page, 'Condensation', 'down').locator('[lang="en"] > [lang="fr"]')).toHaveText('Condensation')
  await expect(page.locator('.ubc-face .ubc-mine')).toHaveAttribute('lang', 'en')
  await page.keyboard.press('End')
  await page.keyboard.press('End')
  await expect.poll(async () => (await log(page)).at(-1)).toBe('Condensation is last already')
})

test('a double tap gives one answer', async ({ browser, browserName }) => {
  test.skip(browserName === 'firefox', 'Playwright has no phone there')
  const page = await browser.newPage({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } })
  await put(page, question('order', order(water)) + question('match', graphs))
  const { x, y, width, height } = (await button(page, 'Precipitation', 'up').boundingBox())!
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2)
  await settle(page)
  expect(await lines(page)).toEqual(['1 Condensation', '2 Precipitation', '3 Runoff', '4 Evaporation'])
  const choice = page.getByRole('radiogroup', { name: 'Graph A' }).locator('label').last()
  await choice.scrollIntoViewIfNeeded()
  const box = (await choice.boundingBox())!
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2)
  expect(await posts(page)).toBe('w1=1 w2=3 w3=4 w4=2 c1=4 c2= c3= c4=')
  await page.close()
})

const right = '<small data-mark="right">Right.</small>',
  wrong = (value: string, words: string) =>
    `<small data-mark="wrong">Not right.</small> <small data-answer="${value}">${words}</small>`
const result = (kind: string) =>
  `<p data-mark="${kind}">${{ right: 'Right.', partly: 'Partly right.', wrong: 'Not right.' }[kind]}</p>`
/** One question of each kind, closed. */
const closedAs = (state: 'sent' | 'closed' | 'right' | 'partly' | 'wrong') => {
  const isMarked = !['sent', 'closed'].includes(state),
    top = isMarked ? result(state) : ''
  const mark = (isRight: boolean, value: string, words: string) =>
    !isMarked ? '' : isRight ? right : wrong(value, words)
  const is = (i: number) => state === 'right' || (state !== 'wrong' && i < 2)
  const places =
    state === 'closed'
      ? undefined
      : state === 'wrong'
        ? ['3', '1', '2', '4']
        : state === 'right'
          ? ['2', '4', '1', '3']
          : ['2', '3', '1', '4']
  const partners =
    state === 'closed'
      ? undefined
      : state === 'wrong'
        ? ['1', '2', '3', '4']
        : ['4', '1', ...(state === 'right' ? ['5', '2'] : ['2', '5'])]
  const rightPlaces = ['2', '4', '1', '3'],
    rightJobs = [4, 1, 5, 2]
  const typed = state === 'closed' ? '' : state === 'right' ? '19.6' : '9.8'
  return (
    question(
      'order',
      top +
        order(water, {
          picked: places,
          more: water.map((_, i) =>
            mark(places?.[i] === rightPlaces[i], rightPlaces[i]!, `Its place is ${rightPlaces[i]}.`),
          ),
        }),
      '',
      'disabled',
    ) +
    question(
      'match',
      top +
        match(cell, jobs, {
          picked: partners,
          more: cell.map((_, i) =>
            mark(partners?.[i] === `${rightJobs[i]}`, `${rightJobs[i]}`, `The answer is ${jobs[rightJobs[i]! - 1]}.`),
          ),
        }),
      '',
      'disabled',
    ) +
    question(
      'blank',
      `${top}<p>People buy <input name="p1" aria-label="Blank 1 of 2" value="${state === 'closed' ? '' : 'less'}"> ${mark(is(0), 'more', 'The answer is more.')} coffee, and the demand for tea <input name="p2" aria-label="Blank 2 of 2" value="${state === 'closed' ? '' : 'falls'}"> ${mark(is(2), 'rises', 'The answer is rises.')}.</p>`,
      '',
      'disabled',
    ) +
    question(
      'number',
      `${top}<p><input name="m" aria-label="Your number" value="${typed}"> m/s ${mark(state === 'right', '19.6', 'The answer is 19.6 m/s.')}</p>`,
      '',
      'disabled',
    )
  )
}

test('every state is as in the drawing', async ({ page }) => {
  // Open: half, then an error. The drawing marks what has an answer with a dark edge.
  await put(page, question('match', match(cell, jobs)) + question('blank', price) + question('number', map))
  const edge = (part: Locator) => part.evaluate((el) => getComputedStyle(el).borderBlockEndColor)
  const bad = await page.evaluate(() => {
    const part = document.body.appendChild(document.createElement('i'))
    part.style.color = 'var(--ubc-color-bad)'
    const { color } = getComputedStyle(part)
    part.remove()
    return color
  })
  const empty = await edge(page.getByLabel('Ribosome'))
  await page.getByLabel('Ribosome').selectOption('4')
  await page.getByLabel('Blank 1 of 2').selectOption('2')
  expect(await edge(page.getByLabel('Ribosome'))).not.toBe(empty)
  expect(await edge(page.getByLabel('Blank 1 of 2'))).not.toBe(await edge(page.getByLabel('Blank 2 of 2')))
  expect(await edge(page.locator('[kind="number"] p:has(> input)'))).not.toBe(bad)
  await send(page)
  await expect(page.locator('.ubc-error')).toHaveText([
    'Choose an answer for each line. 3 are left.',
    'Fill each blank. 1 is left.',
    'Write a number.',
  ])
  for (const part of [
    page.getByLabel('Nucleus'),
    page.getByLabel('Mitochondrion'),
    page.getByLabel('Blank 2 of 2'),
    page.locator('[kind="number"] p:has(> input)'),
  ])
    expect(await edge(part)).toBe(bad)
  expect(await axe(page)).toEqual([])
  for (const state of ['sent', 'closed', 'right', 'partly', 'wrong'] as const) {
    await put(page, closedAs(state))
    const faces = page.locator('.ubc-face')
    await expect(page.locator('ubc-question :is(select, input, button):visible'), state).toHaveCount(0)
    await expect(faces.getByText('No answer', { exact: true })).toHaveCount(state === 'closed' ? 11 : 0)
    await expect(faces.locator('[data-mark="right"]')).toHaveCount(
      { sent: 0, closed: 0, right: 11, partly: 5, wrong: 0 }[state],
    )
    await expect(faces.locator('[data-answer]')).toHaveCount(
      { sent: 0, closed: 0, right: 0, partly: 6, wrong: 11 }[state],
    )
    // The mark of a blank stands in the sentence, as in the drawing.
    if (state === 'partly')
      await expect(page.locator('[kind="blank"] .ubc-face')).toHaveText(
        /People buy less\s+Right\.\s+coffee, and the demand for tea falls\s+Not right\.\s+The answer is rises\.\.$/,
      )
    expect(await axe(page), state).toEqual([])
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await sideways(page), `${state} at ${width}`).toBe(0)
    }
  }
})

const cut = (page: Page, width: number) =>
  words(page).then((all) => all.filter(({ left, right }) => left < 0 || right > width).map(({ text }) => text))
test('320 px, 200% text, wide spacing, forced colours, dark: nothing is cut, 44 px', async ({ page }) => {
  const said = listen(page)
  const everything = Object.keys(quiz).map(ofQuiz).join('')
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const width of [320, 390, 844]) {
      await page.setViewportSize({ width, height: width === 844 ? 390 : 640 })
      await put(page, everything)
      expect(await sideways(page), `${width}`).toBe(0)
      expect(await cut(page, width), `${width}`).toEqual([])
      expect(await tooSmall(page), `${width}`).toEqual([])
      expect(
        await page
          .locator('.ubc-face button')
          .evaluateAll((all) => all.filter((each) => each.getBoundingClientRect().width < 44).length),
      ).toBe(0)
      expect(
        await page
          .locator('.ubc-choices label, .ubc-mine')
          .evaluateAll((all) => all.filter((each) => each.getBoundingClientRect().height < 44).length),
      ).toBe(0)
      if (width !== 844) expect(await axe(page)).toEqual([])
    }
  }
  const more = (css: string) =>
    page.evaluate((css) => {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      document.adoptedStyleSheets.push(sheet)
    }, css)
  await page.setViewportSize({ width: 320, height: 640 })
  await put(page, everything)
  await more('* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important }')
  expect(await sideways(page), 'spacing').toBe(0)
  expect(await cut(page, 320), 'spacing').toEqual([])
  await put(page, everything)
  await more(':root { font-size: 200% }')
  expect(await sideways(page), '200% at 320 px').toBe(0)
  expect(await cut(page, 320), '200%').toEqual([])
  await page.emulateMedia({ forcedColors: 'active' })
  await put(page, question('order', order(water)))
  const arrow = await button(page, 'Runoff', 'up').evaluate((el) => [
    getComputedStyle(el, '::before').backgroundColor,
    getComputedStyle(el).backgroundColor,
  ])
  expect(arrow[0], 'the arrow is not lost').not.toBe(arrow[1])
  expect(said).toEqual([])
})

test('on a stage all 14 questions fit in 1280 x 720 or scroll inside', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 })
  for (const [id, [kind, ask, body, more = '']] of Object.entries(quiz)) {
    await open(page, 'examples/app/smallest.html')
    await page.evaluate((html) => {
      document.body.innerHTML = html
    }, `<ubc-stage><h1 slot="title" id="ask">${ask}</h1><ubc-question kind="${kind}" layout="lines" ${more}><fieldset aria-labelledby="ask">${body}</fieldset></ubc-question></ubc-stage>`)
    await extrasReady(page)
    await settle(page)
    await settle(page)
    expect(await sideways(page), id).toBe(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollHeight - innerHeight),
      `${id}: the hidden voice of the element can add a part of a pixel`,
    ).toBeLessThanOrEqual(1)
    const seen = (await words(page)).filter(({ size }) => size > 1) // the name of an arrow is only heard
    expect(
      seen.filter(({ size }) => size < 24).map(({ text }) => text),
      `${id}: no word is below 24 px`,
    ).toEqual([])
    expect(
      seen.filter(({ left, right }) => left < 0 || right > 1280).map(({ text }) => text),
      id,
    ).toEqual([])
    // A closed list hides the partners from the class, so they are in sight.
    if (id === 'cell' || id === 'ethics')
      await expect(page.locator('.ubc-face').getByRole('listitem')).toHaveCount(id === 'cell' ? 5 : 3)
  }
})

test('the page above does not move when the script comes', async ({ page }) => {
  const numbers: string[] = []
  for (const width of [390, 1280]) {
    for (const id of Object.keys(quiz)) {
      let go = () => {}
      const held = new Promise<void>((done) => {
        go = done
      })
      await page.setViewportSize({ width, height: 800 })
      await open(page, 'examples/app/smallest.html')
      await page.route('**/ui/question.js', async (route) => {
        await held
        await route.fallback()
      })
      await fill(page, `<p>Above</p>${ofQuiz(id)}`)
      await settle(page)
      const tops = () =>
        page.evaluate(() =>
          ['form > p', 'ubc-question', 'legend h2', 'legend + *', 'form > button'].map((name) => {
            // The first thing below the question that a person sees: the control of a number has its field in it.
            const below = () =>
              document.querySelector('.ubc-face > ol') ??
              [...document.querySelectorAll('[kind="number"] p:has(> input), [kind="number"] input, legend + *')].find(
                (each) =>
                  !each.matches('p') || getComputedStyle(each).display === 'flex' || !each.matches('[kind="number"] *'),
              )!
            const part = name === 'legend + *' ? below() : document.querySelector(name)!
            return part.getBoundingClientRect().top + scrollY
          }),
        )
      const before = await tops()
      go()
      await extrasReady(page)
      await settle(page)
      const moved = (await tops()).map((top, i) => Math.round(top - before[i]!))
      expect(moved.slice(0, 4), `${id} at ${width}`).toEqual([0, 0, 0, 0])
      numbers.push(`${id} ${width}: ${moved[4]}`)
      await page.unrouteAll({ behavior: 'ignoreErrors' })
    }
  }
  console.log(`What is below moves, in px. ${numbers.join(', ')}`)
})

/** What binds a blank to its neighbours, for sentences with no spaces. */
const unspaced = {
  zh: [
    '我们昨天去了北京的一家非常有名的博物馆并且看了很多古代的',
    '然后大家一起回到学校继续讨论我们看到的每一件展品的历史和意义。',
  ],
  ja: [
    '私たちは昨日の午後に学校の近くにある大きな図書館へ行ってとても面白い歴史の本を',
    '、それから夕方まで友達と一緒に宿題をしながらその本について話しました。',
  ],
  th: ['เมื่อวานนี้นักเรียนทุกคนเดินทางไปพิพิธภัณฑสถานแห่งชาติเพื่อ', 'โบราณวัตถุที่มีความสำคัญทางประวัติศาสตร์ของประเทศไทยและกลับบ้านตอนเย็น'],
}
test('a sentence with no spaces, in Chinese, Japanese and Thai, breaks as before, and only its nearest letters stay with a blank', async ({
  page,
}) => {
  for (const [lang, [before, after]] of Object.entries(unspaced))
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 640 })
      await put(page, question('blank', `<p lang="${lang}">${before}${type('v', 1, 1)}${after}</p>`))
      expect(await sideways(page), `${lang} at ${width}`).toBe(0)
      expect(await cut(page, width), `${lang} at ${width}`).toEqual([])
      const bound = await page.locator('.ubc-own').evaluate((el) => el.textContent)
      expect([...bound].length, `${lang}: ${bound}`).toBeLessThanOrEqual(4)
      expect(await page.locator('fieldset > p').evaluate((el) => el.textContent)).toBe(`${before}${after}`)
    }
  // A mark of punctuation stays too, and so do the letters up to an apostrophe and a part of a word.
  const bound = async (html: string) => {
    await put(page, question('blank', `<p>${html}</p>`))
    return page.locator('.ubc-own').evaluate((el) => el.textContent)
  }
  expect(await bound(`私は「${type('v', 1, 1)}」と言った`)).toBe('「」')
  expect(await bound(`et aujourd’${type('v', 1, 1)}, oui`)).toBe('aujourd’,')
  expect(await bound(`It is un${type('v', 1, 1)}ness here`)).toBe('unness')
  expect(await bound(`Il dit «\u00a0${type('v', 1, 1)}\u00a0».`)).toBe('«\u00a0\u00a0».')
})

test('order: quick presses follow a line only while the page and the pointer stay', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 500 })
  const start = async () => {
    await put(page, `${question('order', order(water))}${'<p>More</p>'.repeat(40)}`)
    const { x, y, width, height } = (await button(page, 'Condensation', 'down').boundingBox())!
    const row = await list(page)
      .locator('li')
      .first()
      .evaluate((el) => (el as HTMLElement).offsetHeight)
    await page.mouse.click(x + width / 2, y + height / 2)
    await page.waitForTimeout(200)
    return [x + width / 2, y + height / 2, row] as const
  }
  // Runoff, Condensation, Evaporation. A scroll by two lines brings the button of Evaporation below the pointer.
  const [x, y, row] = await start()
  await page.evaluate((by) => scrollBy(0, by), row * 2)
  await page.mouse.click(x, y)
  await settle(page)
  expect(await wordsInOrder(page), 'after a scroll').toEqual(['Runoff', 'Condensation', 'Precipitation', 'Evaporation'])
  const [x2, y2] = await start()
  await page.mouse.move(x2 + 200, y2 + 150)
  await page.mouse.move(x2, y2)
  await page.mouse.click(x2, y2)
  await settle(page)
  expect(await wordsInOrder(page), 'after the pointer moved away').toEqual(water)
})

test('match: a copy of an answered question leaves the original as it is', async ({ page }) => {
  await put(page, question('match', graphs))
  const third = (n: number) =>
    page.locator('ubc-question').nth(n).getByRole('radiogroup', { name: 'Graph A' }).getByRole('radio').nth(2)
  await third(0).check()
  await page.evaluate(() => {
    const copy = document.createElement('form')
    copy.append(document.querySelector('ubc-question')!.cloneNode(true))
    document.querySelector('ubc-app')!.append(copy)
  })
  await settle(page)
  await expect(third(0)).toBeChecked()
  await expect(page.locator('ubc-question')).toHaveCount(2)
  await page.locator('ubc-question').nth(1).getByRole('radio').first().check()
  await expect(third(0)).toBeChecked()
})

test('match: a language on the list or the field does not make a native list open', async ({ page }) => {
  for (const html of [
    match(cell, jobs).replace('<ul>', '<ul lang="fr">'),
    match(cell, jobs).replaceAll('<select ', '<select lang="fr" '),
  ]) {
    await put(page, question('match', html))
    await expect(page.locator('ubc-question select:visible')).toHaveCount(4)
    await expect(page.getByRole('radio')).toHaveCount(0)
  }
})

test('match: the note about a double stays while the error is about an empty line', async ({ page }) => {
  await put(page, question('match', match(cell, jobs)))
  await page.getByLabel('Ribosome').selectOption('4')
  await page.getByLabel('Nucleus').selectOption('4')
  await send(page)
  await expect(page.locator('.ubc-error')).toHaveText('Choose an answer for each line. 2 are left.')
  await expect(page.locator('.ubc-face p')).toHaveText(
    '“Builds proteins” is with Ribosome and Nucleus. Each answer fits one line.',
  )
  await expect(page.locator('.ubc-face p')).toBeVisible()
})

test('match: a label that the app gave to an option comes back', async ({ page }) => {
  await put(
    page,
    question('match', match(cell, jobs).replaceAll('<option value="4">', '<option value="4" label="Makes proteins">')),
  )
  const option = page.getByLabel('Nucleus').locator('option').nth(4)
  await page.getByLabel('Ribosome').selectOption('4')
  await expect(option).toHaveAttribute('label', 'Makes proteins (now with Ribosome)')
  await page.getByLabel('Ribosome').selectOption('1')
  await expect(option).toHaveAttribute('label', 'Makes proteins')
})

test('match: open choices have the same columns in each line', async ({ page }) => {
  const long = ['The kinetic energy of a body that moves', 'A potential', 'The work that a constant force does'].map(
    (each) => `${each} ${math('<mi>E</mi>')}`,
  )
  await put(
    page,
    question(
      'match',
      match(['Mass', 'A very long line about the speed of a body that falls from a tower', 'Force'], long, {
        names: ['Mass', 'Speed', 'Force'],
        partnerNames: ['Kinetic', 'Potential', 'Work'],
      }),
    ) + question('match', graphs),
  )
  for (const width of [390, 700, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    for (const each of await page.locator('ubc-question').all()) {
      const columns = await each
        .locator('.ubc-choices')
        .evaluateAll((all) =>
          all.map((group) =>
            [...group.querySelectorAll('label')].map((label) => Math.round(label.getBoundingClientRect().left)).join(),
          ),
        )
      expect(new Set(columns).size, `${width}: ${columns.join(' | ')}`).toBe(1)
    }
    expect(await sideways(page)).toBe(0)
  }
})

test('number: a long unit goes below when there is no room for a number of 16 letters', async ({ page }) => {
  const room = () =>
    page.getByLabel('Your number').evaluate((el) => {
      const pen = document.createElement('canvas').getContext('2d')!,
        style = getComputedStyle(el)
      pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
      return (
        el.clientWidth -
        parseFloat(style.paddingInlineStart) -
        parseFloat(style.paddingInlineEnd) -
        pen.measureText('−1.60217 × 10⁻¹⁹').width
      )
    })
  for (const body of [
    `<p>${numeral()} kilograms per cubic metre</p>`,
    `<p>${numeral()} <select name="u" aria-label="Unit">${options(['grams per cubic centimetre', 'kilograms per cubic metre'], 'Unit')}</select></p>`,
    map,
    photon,
    `<p>${numeral()} m/s</p>`,
  ])
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 640 })
      await put(page, question('number', body))
      await useOneFont(page) // the width of 16 letters is not the same in each font
      expect(await room(), `${width}: ${body}`).toBeGreaterThanOrEqual(0)
      expect(await sideways(page)).toBe(0)
      expect(await cut(page, width)).toEqual([])
    }
  await page.setViewportSize({ width: 390, height: 640 })
  await put(page, question('number', map))
  const [one, two] = await Promise.all(
    [page.getByLabel('Your number'), page.getByLabel('Unit')].map(async (part) => (await part.boundingBox())!),
  )
  expect(Math.abs(one!.y - two!.y), 'a short unit stays beside it on a phone').toBeLessThan(1.5)
})

test('number: a screen reader hears how the number is read, once, after the person stops', async ({ page }) => {
  await put(page, question('number', `<p>${numeral()} m/s</p>`))
  await hear(page)
  const field = page.getByLabel('Your number')
  await field.pressSequentially('3e81', { delay: 60 })
  await page.keyboard.press('Backspace')
  await expect(field).toHaveAccessibleDescription('m/s We read this as 3 × 10⁸.')
  await page.waitForTimeout(1800)
  expect(await log(page)).toEqual(['We read this as 3 × 10⁸.'])
  await field.fill('3')
  await expect(field).toHaveAccessibleDescription('m/s')
  // A new look for the same field leaves no old note.
  await page.locator('ubc-question').evaluate((el) => el.toggleAttribute('required'))
  await settle(page)
  expect(
    await field.evaluate((el) =>
      el
        .getAttribute('aria-describedby')!
        .split(' ')
        .map((id) => !!document.getElementById(id)),
    ),
  ).toEqual([true])
})

test('order: with very long lines, the button that has the focus stays in sight', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 300 })
  await put(
    page,
    question(
      'order',
      order(
        water.map((each) => `${each}. ${'It has many words. '.repeat(30)}`),
        { names: water },
      ),
    ),
  )
  await button(page, 'Condensation', 'down').focus()
  for (const key of ['ArrowDown', 'End', 'Home']) {
    await page.keyboard.press(key)
    await page.waitForTimeout(250)
    expect(await focusIsSeen(page), key).toBe(true)
  }
})

/** The middle of the number of a line. */
const gripOf = async (page: Page) => {
  const box = (await list(page).locator('.ubc-place').first().boundingBox())!
  return [box.x + box.width / 2, box.y + box.height / 2] as const
}

test('order: a drag says the new place, begins after 5 px, and only with the first pointer and the main button', async ({
  page,
}) => {
  await put(page, question('order', order(water)))
  await hear(page)
  const [x, y] = await gripOf(page)
  await page.mouse.move(x, y)
  await page.mouse.down({ button: 'right' })
  await page.mouse.move(x, y + 140, { steps: 4 })
  expect(await wordsInOrder(page), 'another button').toEqual(water)
  await page.mouse.up({ button: 'right' })
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, y + 4)
  await expect(list(page).locator('.ubc-dragged')).toHaveCount(0)
  await page.mouse.move(x, y + 70, { steps: 4 })
  await expect(list(page).locator('.ubc-dragged')).toHaveCount(1)
  // A second finger moves nothing and ends nothing.
  await list(page).evaluate((el) => {
    for (const type of ['pointerdown', 'pointermove', 'pointerup'])
      el.querySelectorAll('.ubc-place')[3]!.dispatchEvent(
        new PointerEvent(type, { pointerId: 77, clientY: 0, bubbles: true, button: 0 }),
      )
  })
  await expect(list(page).locator('.ubc-dragged')).toHaveCount(1)
  expect(await wordsInOrder(page)).toEqual(['Runoff', 'Condensation', 'Evaporation', 'Precipitation'])
  await page.mouse.up()
  await expect.poll(() => log(page)).toEqual(['Condensation, now 2 of 4'])
  expect(
    await list(page)
      .locator('.ubc-place')
      .first()
      .evaluate((el) => getComputedStyle(el).touchAction),
    'a finger drags, and the page does not scroll with it',
  ).toBe('none')
})

test('order: a drag at the edge of the window scrolls the page', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 400 })
  await put(page, question('order', order(Array.from({ length: 16 }, (_, i) => `Line ${String.fromCharCode(65 + i)}`))))
  const [x, y] = await gripOf(page)
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x, 390, { steps: 5 })
  await expect.poll(async () => (await wordsInOrder(page)).at(-1), { timeout: 8000 }).toBe('Line A')
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
  await page.mouse.move(x, 8, { steps: 5 })
  await expect.poll(async () => (await wordsInOrder(page))[0], { timeout: 8000 }).toBe('Line A')
  await page.mouse.move(x, 200)
  await settle(page)
  const now = await page.evaluate(() => scrollY)
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => scrollY), 'away from the edge it stays').toBe(now)
  await page.mouse.up()
})

test('order: a shortcut of the browser moves no line', async ({ page }) => {
  await put(page, question('order', order(water)))
  await button(page, 'Runoff', 'down').focus()
  const stopped = await page.evaluate(() =>
    ['altKey', 'ctrlKey', 'metaKey'].map(
      (name) =>
        !document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', [name]: true, bubbles: true, cancelable: true }),
        ),
    ),
  )
  expect(stopped).toEqual([false, false, false])
  expect(await lines(page)).toEqual(water)
})

test('order: lines glide, and with reduced motion they do not', async ({ page }) => {
  for (const [reducedMotion, count] of [
    ['no-preference', 2],
    ['reduce', 0],
  ] as const) {
    await page.emulateMedia({ reducedMotion })
    await put(page, question('order', order(water)))
    const moving = await button(page, 'Condensation', 'down').evaluate((el) => {
      ;(el as HTMLElement).click()
      return document.getAnimations().length
    })
    expect(moving, reducedMotion).toBe(count)
  }
})

test('order: a list is a list for Safari too, and long lines have their arrows one above the other on a phone', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await put(page, question('order', order(water)) + question('order', order(events)))
  for (const part of await list(page).all()) await expect(part).toHaveAttribute('role', 'list')
  const stacked = await page.locator('ubc-question').evaluateAll((all) =>
    all.map((each) => {
      const [up, down] = [...each.querySelectorAll('.ubc-face button')].map((one) => one.getBoundingClientRect())
      return down!.top >= up!.bottom
    }),
  )
  expect(stacked).toEqual([false, true])
})

test('small blanks in a formula: the shape stands at the blank, and the words of the marks below', async ({ page }) => {
  const small = (n: number, value: string, more: string) =>
    `<input name="b${n}" aria-label="Blank ${n} of 2" size="2" value="${value}"> ${more}`
  await put(
    page,
    question(
      'blank',
      `${result('partly')}<p>${small(1, '2', right)} H<sub>2</sub> + ${small(2, '3', wrong('1', 'The answer is 1.'))} O<sub>2</sub></p>`,
      '',
      'disabled',
    ),
  )
  const face = page.locator('.ubc-face')
  await expect(face.locator('> p')).toHaveText(/^2\s+H2 \+ 3\s+O2$/)
  await expect(face.locator('> p [data-mark]')).toHaveCount(2)
  await expect(face.getByRole('listitem')).toHaveText([
    /Blank 1 of 2:\s+Right\./,
    /Blank 2 of 2:\s+Not right\.\s+The answer is 1\./,
  ])
})

test('match: open choices show an answer that a script writes, and new HTML gives the focus back to the chosen one', async ({
  page,
}) => {
  await put(page, question('match', graphs))
  const choice = (n: number) => page.getByRole('radiogroup', { name: 'Graph B' }).getByRole('radio').nth(n)
  await choice(0).check()
  await page.locator('select[name="c2"]').evaluate((field: HTMLSelectElement) => {
    field.value = '3'
    field.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await expect(choice(2)).toBeChecked()
  await choice(2).focus()
  await page.evaluate((html) => {
    const fieldset = document.querySelector('fieldset')!
    fieldset.innerHTML = html
    fieldset.querySelector<HTMLSelectElement>('[name="c2"]')!.value = '3'
  }, `<legend><h2>The question</h2></legend>${graphs}`)
  await settle(page)
  await expect(choice(2)).toBeChecked()
  await expect(choice(2)).toBeFocused()
})

/** The page disables these fields, as an app does that keeps a part of an answer. */
const lock = async (page: Page, ...names: string[]) => {
  await page.evaluate((names) => {
    for (const name of names) document.querySelector<HTMLSelectElement>(`[name="${name}"]`)!.disabled = true
  }, names)
  await settle(page)
}
/** The places of the four steps of the water, also of those that are disabled. */
const placesOfWater = (page: Page) =>
  page.locator('select[name^="w"]').evaluateAll((all) => all.map((each) => (each as HTMLSelectElement).value))

test('order: a line whose field the page disabled keeps its place, and the others move around it', async ({ page }) => {
  await put(page, question('order', order(water, { picked: ['1', '2', '3', '4'] })))
  await lock(page, 'w2')
  const row = (name: string) => page.locator('.ubc-face li').filter({ hasText: name })
  const names = () => page.locator('.ubc-face .ubc-words').allTextContents()
  for (const button of await row('Runoff').getByRole('button').all())
    await expect(button).toHaveAttribute('aria-disabled', 'true')
  await row('Runoff')
    .getByRole('button', { name: /up/ })
    .evaluate((each: HTMLElement) => each.click())
  expect(await placesOfWater(page)).toEqual(['1', '2', '3', '4'])
  await row('Condensation').getByRole('button', { name: /down/ }).click()
  expect(await names()).toEqual(['Evaporation', 'Runoff', 'Condensation', 'Precipitation'])
  expect(await placesOfWater(page)).toEqual(['3', '2', '1', '4'])
  await row('Precipitation').getByRole('button', { name: /up/ }).focus()
  await page.keyboard.press('Home')
  expect(await names()).toEqual(['Precipitation', 'Runoff', 'Evaporation', 'Condensation'])
  expect(await placesOfWater(page)).toEqual(['4', '2', '3', '1'])
})

test('order: a drag does not move a line whose field is disabled, and goes around it', async ({ page }) => {
  await put(page, question('order', order(water, { picked: ['1', '2', '3', '4'] })))
  await lock(page, 'w2')
  const drag = async (name: string, to: string) => {
    const grip = async (each: string) =>
      (await page.locator('.ubc-face li').filter({ hasText: each }).locator('.ubc-place').boundingBox())!
    const [from, end] = [await grip(name), await grip(to)]
    await page.mouse.move(from.x + 5, from.y + 5)
    await page.mouse.down()
    await page.mouse.move(from.x + 5, from.y + 20 * Math.sign(end.y - from.y))
    await page.mouse.move(end.x + 5, end.y + 5 + 10 * Math.sign(end.y - from.y), { steps: 5 })
    await page.mouse.up()
    await settle(page)
  }
  await drag('Runoff', 'Precipitation')
  expect(await placesOfWater(page)).toEqual(['1', '2', '3', '4'])
  await drag('Condensation', 'Evaporation')
  expect(await placesOfWater(page)).toEqual(['3', '2', '1', '4'])
})

test('order: with a disabled line, the tick still says that the order is the answer', async ({ page }) => {
  await put(page, question('order', order(water, { picked: ['', '1', '', ''] })))
  await lock(page, 'w2')
  const tick = page.getByRole('checkbox', { name: 'This order is my answer' })
  await tick.check()
  await expect(tick).toBeChecked()
  expect(await placesOfWater(page)).toEqual(['2', '1', '3', '4'])
  await tick.uncheck()
  expect(await placesOfWater(page)).toEqual(['', '1', '', ''])
})

test('match: the open choices of a disabled field take no answer', async ({ page }) => {
  await put(page, question('match', graphs))
  const choices = (name: string) => page.getByRole('radiogroup', { name }).getByRole('radio')
  await choices('Graph B').first().check()
  await lock(page, 'c2')
  for (const choice of await choices('Graph B').all()) await expect(choice).toBeDisabled()
  await expect(choices('Graph B').first()).toBeChecked()
  await choices('Graph A').nth(1).check()
  await expect(choices('Graph A').nth(1)).toBeChecked()
})

test('an app that opens one line at a time: the line that it opens takes an answer, and the one that it locks does not', async ({
  page,
}) => {
  /** The first line closes, and the second opens, at the same moment. */
  const swap = async (name: string) => {
    await page.evaluate((name) => {
      const field = (n: number) => document.querySelector<HTMLSelectElement>(`[name="${name}${n}"]`)!
      field(1).disabled = true
      field(2).disabled = false
    }, name)
    await settle(page)
  }
  await put(page, question('match', graphs))
  await lock(page, 'c2', 'c3', 'c4')
  await swap('c')
  const first = (name: string) => page.getByRole('radiogroup', { name }).getByRole('radio').first()
  await expect(first('Graph A')).toBeDisabled()
  await first('Graph B').check()
  expect(await posts(page)).toBe('c2=1')

  await put(page, question('order', order(water, { picked: ['1', '2', '3', '4'] })))
  await lock(page, 'w2')
  await swap('w')
  await expect(button(page, 'Condensation', 'down')).toHaveAttribute('aria-disabled', 'true')
  await expect(button(page, 'Runoff', 'down')).toHaveAttribute('aria-disabled', 'false')
})

test('match: an app that locks each answer sends the focus on to the next line', async ({ page }) => {
  await put(page, question('match', graphs))
  const choices = (name: string) => page.getByRole('radiogroup', { name }).getByRole('radio')
  await choices('Graph B').first().focus() // Safari gives a radio no focus at a click
  await page.keyboard.press('Space')
  await expect(choices('Graph B').first()).toBeChecked()
  await lock(page, 'c2')
  await expect(choices('Graph C').first()).toBeFocused()
})

test('order: beside a disabled line at an end, the voice says that a line cannot go on', async ({ page }) => {
  await put(page, question('order', order(water, { picked: ['1', '2', '3', '4'] })))
  await lock(page, 'w1')
  await hear(page)
  await button(page, 'Runoff', 'down').focus()
  await page.keyboard.press('ArrowUp')
  await expect.poll(() => log(page)).toEqual(['Runoff cannot go further up'])
})

test('match: a screen reader hears of a double once, and not again at each other answer', async ({ page }) => {
  await put(page, question('match', match(cell, jobs)))
  await hear(page)
  await page.getByLabel('Ribosome').selectOption('4')
  await page.getByLabel('Nucleus').selectOption('4')
  const text = '“Builds proteins” is with Ribosome and Nucleus. Each answer fits one line.'
  await expect.poll(() => log(page)).toEqual([text])
  // The voice empties itself after 7 s. Then the same words would be heard again.
  await page.locator('ubc-question').evaluate((el) => {
    el.shadowRoot!.querySelector('[role="status"]')!.textContent = ''
  })
  await page.getByLabel('Chloroplast').selectOption('5')
  await page.waitForTimeout(600)
  expect(await log(page)).toEqual([text])
})

test('number: a look that is gone says nothing late', async ({ page }) => {
  await put(page, question('number', `<p>${numeral()} m/s</p>`))
  await hear(page)
  await page.getByLabel('Your number').fill('3e8')
  await page.locator('ubc-question').evaluate((el) => el.toggleAttribute('required'))
  await page.waitForTimeout(1600)
  await expect(page.locator('.ubc-face')).toContainText('We read this as 3 × 10⁸.')
  expect(await log(page)).toEqual([])
})
