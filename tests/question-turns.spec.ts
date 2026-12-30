import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { contrast } from './look.ts'
import { extrasReady, open, policy } from './open.ts'
import { axe, listen, settle, sideways, tooSmall, words } from './pages.ts'

// The look "turns" of ubc-question. What all looks share is in question.spec.ts.
type Texts = readonly string[]
const math = (inside: string) => `<math>${inside}</math>`
const graph = (path: string, label: string) =>
  `<svg viewBox="-50 -50 100 100" role="img" aria-label="${label}" width="96" height="96"><path d="M-46 0H46M0-46V46${path}" fill="none" stroke="currentColor" stroke-width="3"/></svg>`
const options = (list: Texts, first = 'Choose') =>
  `<option value="">${first}</option>` + list.map((text, i) => `<option value="${i + 1}">${text}</option>`).join('')
const select = (name: string, list: Texts, first?: string, label = '') =>
  `<select id="${name}" name="${name}"${label && ` aria-label="${label}"`}>${options(list, first)}</select>`
const line = (name: string, text: string, list: Texts, first?: string, called = '') =>
  `<li${called && ` data-name="${called}"`}><label for="${name}">${text}</label> ${select(name, list, first)}</li>`
const order = (id: string, lines: Texts, names: Texts = []) =>
  `<ol>${lines
    .map((text, i) =>
      line(
        `${id}${i + 1}`,
        text,
        lines.map((_, n) => `${n + 1}`),
        'Place',
        names[i],
      ),
    )
    .join('')}</ol>`
const match = (id: string, lines: Texts, partners: Texts, names: Texts = [], drawings: Texts = []) =>
  `<ul>${lines.map((text, i) => line(`${id}${i + 1}`, text, partners, undefined, names[i])).join('')}</ul>` +
  (drawings.length
    ? `<ul data-partners>${drawings.map((drawing, i) => `<li data-value="${i + 1}">${drawing}</li>`).join('')}</ul>`
    : '')
const input = (name: string, label: string, more = '') =>
  `<input name="${name}" aria-label="${label}" autocomplete="off" ${more}>`

const water = ['Condensation', 'Runoff', 'Evaporation', 'Precipitation']
const cell = ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion']
const jobs = ['Stores the DNA', 'Releases energy from sugar', 'Breaks down waste', 'Builds proteins', 'Captures light']
type Quiz = { kind: string; ask: string; hint?: string; body: string; shared?: boolean }
/** The 14 questions of the drawing that Rich approved. */
const quiz: Record<string, Quiz> = {
  water: {
    kind: 'order',
    ask: 'Water leaves the sea and comes back to it. Put the steps in order.',
    hint: 'Start at the sea.',
    body: order('w', water),
  },
  canada: {
    kind: 'order',
    ask: 'Put these events in order.',
    hint: 'Start with the earliest.',
    body: order('e', [
      'The federal government forces Japanese Canadians to leave their homes on the coast of British Columbia',
      'The Constitution Act recognizes and affirms existing Aboriginal and treaty rights',
      'British Columbia joins Confederation, with the promise of a railway to the rest of Canada',
      'First Nations people with status can vote in federal elections and keep that status',
      'The Chinese Immigration Act stops almost all immigration from China',
    ]),
  },
  growth: {
    kind: 'order',
    ask: `For very large ${math('<mi>n</mi>')}, which of these grows slowest? Put them in order.`,
    hint: 'Start with the slowest.',
    body: order(
      'g',
      [
        math('<msup><mi>n</mi><mn>2</mn></msup>'),
        math('<mi>log</mi><mi>n</mi>'),
        math('<msup><mn>2</mn><mi>n</mi></msup>'),
        math('<mi>n</mi>'),
        math('<mi>n</mi><mi>log</mi><mi>n</mi>'),
      ],
      ['n squared', 'log n', '2 to the n', 'n', 'n log n'],
    ),
  },
  cell: {
    kind: 'match',
    ask: 'Match each part of a cell to its main job.',
    hint: 'One job is left over.',
    body: match('c', cell, jobs),
  },
  graphs: {
    kind: 'match',
    ask: 'Match each graph to its function.',
    body: match(
      'f',
      [
        graph('M-44 2L-10 10L-2 48M2-48L10-10L44-2', 'Two separate curves'),
        graph('M-44 0L0-10L15-44', 'A curve that rises faster and faster'),
        graph('M-21-44Q0 44 21-44', 'A curve that comes down and goes up again'),
        graph('M-44-9Q-15 40 0 0T44 9', 'A wave'),
      ],
      ['y = x squared', 'y = sin x', 'y = 1 over x', 'y = e to the x'],
      ['Graph A', 'Graph B', 'Graph C', 'Graph D'],
      [
        math('<mi>y</mi><mo>=</mo><msup><mi>x</mi><mn>2</mn></msup>'),
        math('<mi>y</mi><mo>=</mo><mi>sin</mi><mi>x</mi>'),
        math('<mi>y</mi><mo>=</mo><mfrac><mn>1</mn><mi>x</mi></mfrac>'),
        math('<mi>y</mi><mo>=</mo><msup><mi>e</mi><mi>x</mi></msup>'),
      ],
    ),
  },
  ethics: {
    kind: 'match',
    shared: true,
    ask: 'Which theory fits each statement best?',
    hint: 'You can use a theory more than once.',
    body: match(
      't',
      [
        'Act only on a rule that you could want everyone to follow.',
        'The right act is the one that brings the most happiness to the most people.',
        'It is wrong to lie, even when a lie would help more people than the truth.',
        'Ask what a person of good character would do here.',
      ],
      ['Virtue ethics', 'Kantian ethics', 'Utilitarianism'],
    ),
  },
  price: {
    kind: 'blank',
    ask: 'Complete the sentence.',
    body: `<p>When the price of coffee rises and nothing else changes, people usually buy ${select('p1', ['the same amount of', 'less', 'more'], undefined, 'Blank 1 of 2')} coffee, and the demand for tea, a substitute, usually ${select('p2', ['falls', 'stays the same', 'rises'], undefined, 'Blank 2 of 2')}.</p>`,
  },
  french: {
    kind: 'blank',
    ask: 'Write each verb in the passé composé.',
    body: `<p lang="fr">Hier, nous ${input('v1', 'Blank 1 of 2')} (aller, masculin) au marché, et j’${input('v2', 'Blank 2 of 2')} (acheter) des pommes.</p>`,
  },
  pvalue: {
    kind: 'blank',
    ask: 'Complete the report.',
    body: `<p>We compared the sleep of 40 students before and after the exams. The test gave a p-value of 0.03, so at the 5% level we ${select('d1', ['accept', 'reject', 'do not reject'], undefined, 'Blank 1 of 3')} the null hypothesis. This p-value is the probability of a difference at least this large when the null hypothesis is ${select('d2', ['false', 'true'], undefined, 'Blank 2 of 3')}. It ${select('d3', ['is', 'is not'], undefined, 'Blank 3 of 3')} the probability that the null hypothesis is true.</p>`,
  },
  burn: {
    kind: 'blank',
    ask: 'Balance the equation with the smallest whole numbers.',
    body: `<p>${input('b1', 'Blank 1 of 3', 'size="2" inputmode="numeric"')} H<sub>2</sub> + ${input('b2', 'Blank 2 of 3', 'size="2" inputmode="numeric"')} O<sub>2</sub> → ${input('b3', 'Blank 3 of 3', 'size="2" inputmode="numeric"')} H<sub>2</sub>O</p>`,
  },
  fall: {
    kind: 'number',
    ask: 'A stone falls from rest for 2.0 s. How fast does it move then?',
    body: `<p>${input('s', 'Speed, in m/s', 'inputmode="decimal"')} m/s</p>`,
  },
  map: {
    kind: 'number',
    ask: 'On a map at 1 : 50 000, a path is 6.4 cm long. How long is the real path?',
    body: `<p>${input('m', 'Your number', 'inputmode="decimal"')} ${select('mu', ['cm', 'm', 'km'], 'Unit', 'Unit')}</p>`,
  },
  photon: {
    kind: 'number',
    ask: 'What is the energy of one photon of green light with a wavelength of 500 nm?',
    hint: 'You can write 3 × 10⁸ or 3e8.',
    body: `<p>${input('x', 'Your number', 'placeholder="Number"')} ${input('xu', 'Unit', 'placeholder="Unit" size="6"')}</p>`,
  },
  coat: {
    kind: 'number',
    ask: 'A shop buys a coat for $80 and adds a markup of 45% of the cost. What is the selling price?',
    body: `<p>$ ${input('q', 'Your number', 'inputmode="decimal"')}</p>`,
  },
}
const all: Record<string, Texts> = {
  water: ['2', '4', '1', '3'],
  canada: ['3', '5', '1', '4', '2'],
  growth: ['4', '1', '5', '2', '3'],
  cell: ['4', '1', '5', '2'],
  graphs: ['3', '4', '1', '2'],
  ethics: ['2', '3', '2', '1'],
  price: ['2', '3'],
  french: ['sommes allés', 'ai acheté'],
  pvalue: ['2', '2', '2'],
  burn: ['2', '1', '2'],
  fall: ['19.6'],
  map: ['3.2', '3'],
  photon: ['3.97 × 10⁻¹⁹', 'J'],
  coat: ['116'],
}
const html = (id: string, { shut = false, mark = '', layout = 'turns' } = {}) => {
  const { kind, ask, hint, body, shared } = quiz[id]!
  return `<ubc-question kind="${kind}" layout="${layout}" required${shared ? ' shared' : ''}><fieldset${shut ? ' disabled' : ''}><legend><h2>${ask}</h2>${hint ? ` <small>${hint}</small>` : ''}</legend>${mark}${body}</fieldset></ubc-question>`
}

/** Puts questions in a page, as an app does. */
async function put(page: Page, questions: string, values: Record<string, Texts> = {}) {
  await open(page, 'examples/app/smallest.html')
  await page.evaluate(
    ({ questions, values }) => {
      document.body.innerHTML = `<main><h1>Quiz</h1><form>${questions}<button>Send</button> <button type="reset">Start again</button></form></main>`
      Object.assign(window, { sent: 0, said: [] as string[] })
      document.addEventListener('submit', (event) => {
        event.preventDefault()
        ;(window as unknown as { sent: number }).sent++
      })
      for (const [i, list] of values.entries())
        document
          .querySelectorAll('ubc-question')
          [i]!.querySelectorAll<HTMLInputElement>('input, select')
          .forEach((field, n) => {
            field.value = list[n] ?? ''
          })
    },
    { questions, values: Object.values(values) },
  )
  await extrasReady(page)
  await settle(page)
}
const ask = (page: Page, id: string, values?: Texts) => put(page, html(id), values ? { [id]: values } : {})
const face = (page: Page) => page.locator('ubc-question .ubc-face')
/** Presses with the mouse, and waits so that the next press is never the second tap of a double tap. */
const press = async (page: Page, name: string | RegExp) => {
  await face(page)
    .getByRole('button', { name, exact: typeof name === 'string' })
    .click()
  await page.waitForTimeout(320)
}
const values = (page: Page) =>
  page
    .locator('ubc-question')
    .first()
    .evaluate((el) =>
      [...el.querySelectorAll<HTMLInputElement>('input[name], select[name]')].map((field) => field.value),
    )
const rows = async (page: Page) =>
  (await face(page).locator('.ubc-row').allInnerTexts()).map((text) => text.replace(/\s+/g, ' '))
const choices = async (page: Page) =>
  (await face(page).getByRole('group').getByRole('button').allInnerTexts()).map((text) =>
    text.replace(/\s+/g, ' ').trim(),
  )
const focused = (page: Page) => page.evaluate(() => document.activeElement!.textContent.replace(/\s+/g, ' ').trim())
const send = async (page: Page) => {
  await page.getByRole('button', { name: 'Send' }).click()
  await settle(page)
  return page.evaluate(() => (window as unknown as { sent: number }).sent)
}
/** All that a screen reader hears from the live region. */
const hear = (page: Page) =>
  page.evaluate(() => {
    const said: string[] = []
    Object.assign(window, { said })
    const region = document.querySelector('ubc-question')!.shadowRoot.querySelector('[role="status"]')!
    new MutationObserver(() => {
      if (region.textContent) said.push(region.textContent)
    }).observe(region, { childList: true })
  })
const said = (page: Page) => page.evaluate(() => (window as unknown as { said: string[] }).said)

test('order: each press gives the next place, and the last line places itself', async ({ page }) => {
  await ask(page, 'water')
  await expect(page.locator('ubc-question ol[hidden]')).toHaveCount(1)
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes first? 1 of 4')
  await press(page, 'Evaporation')
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes next? 2 of 4')
  await press(page, 'Condensation')
  expect(await choices(page)).toEqual(['Runoff', 'Precipitation'])
  await press(page, 'Precipitation')
  expect(await values(page)).toEqual(['2', '4', '1', '3'])
  expect(await rows(page)).toEqual([
    '1 Evaporation Change',
    '2 Condensation Change',
    '3 Precipitation Change',
    '4 Runoff Change',
  ])
  await expect(face(page).getByRole('group')).toHaveCount(0)
  expect(await send(page)).toBe(1)
})

test('order: Change on place 2 asks again from place 2, and the rest keep their order', async ({ page }) => {
  await ask(page, 'water', all.water)
  await press(page, /Condensation/)
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes second? 2 of 4')
  expect(await rows(page)).toEqual(['1 Evaporation Change'])
  expect(await choices(page)).toEqual(['Condensation', 'Precipitation Now 3', 'Runoff Now 4'])
  await expect(face(page).getByRole('button', { name: 'Condensation' })).toHaveAttribute('aria-pressed', 'true')
  expect(await values(page), 'nothing changes before the press').toEqual(all.water)
  await press(page, /Runoff/)
  expect(await rows(page)).toEqual([
    '1 Evaporation Change',
    '2 Runoff Change',
    '3 Condensation Change',
    '4 Precipitation Change',
  ])
  expect(await values(page)).toEqual(['3', '2', '1', '4'])
  expect(await focused(page)).toBe('2 Runoff Change')
  // Escape leaves the answer as it is.
  await press(page, /Evaporation/)
  await page.keyboard.press('Escape')
  expect(await values(page)).toEqual(['3', '2', '1', '4'])
  expect(await focused(page)).toBe('1 Evaporation Change')
  // In a half order, the lines with no place stay without one.
  await ask(page, 'canada', ['', '', '1', '', '2'])
  await press(page, /railway/)
  await press(page, /Chinese/)
  expect(await values(page)).toEqual(['', '', '2', '', '1'])
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes next? 3 of 5')
})

test('match: a used partner says for which line, and a press moves it', async ({ page }) => {
  await ask(page, 'cell')
  await press(page, 'Builds proteins')
  await press(page, 'Stores the DNA')
  expect(await choices(page)).toEqual([
    'Stores the DNA Used for Nucleus',
    'Releases energy from sugar',
    'Breaks down waste',
    'Builds proteins Used for Ribosome',
    'Captures light',
  ])
  await hear(page)
  await press(page, /Stores the DNA Used/)
  expect(await values(page)).toEqual(['4', '', '1', ''])
  await expect.poll(() => said(page)).toEqual(['Chloroplast: Stores the DNA. Nucleus has no answer now.'])
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Mitochondrion 4 of 4')
  await press(page, /energy/)
  await expect(face(page).getByRole('group'), 'the line that lost its answer is asked again').toHaveAccessibleName(
    'Nucleus 2 of 4',
  )

  await ask(page, 'ethics')
  await press(page, 'Kantian ethics')
  await press(page, 'Kantian ethics')
  expect(await values(page)).toEqual(['2', '2', '', ''])
  await expect(face(page)).not.toContainText('Used')
  // A person does not see the name of a picture.
  await ask(page, 'graphs', ['3', '', '', ''])
  await expect(face(page).getByRole('button', { name: 'y = 1 over x Used already' })).toHaveCount(1)
})

test('a change of one part never loses the rest', async ({ page }) => {
  for (const [id, row, choice, after] of [
    ['cell', /Nucleus/, 'Breaks down waste', ['4', '3', '5', '2']],
    ['price', /^less/, 'more', ['3', '3']],
    ['pvalue', /^true/, 'false', ['2', '1', '2']],
  ] as const) {
    await ask(page, id, all[id])
    await expect(face(page).getByRole('group')).toHaveCount(0)
    await press(page, row)
    await expect(face(page).locator('[aria-pressed="true"]')).toHaveCount(1)
    await expect(face(page).locator('[aria-pressed="true"]')).toBeFocused()
    expect(await values(page)).toEqual(all[id])
    await press(page, choice)
    expect(await values(page), id).toEqual(after)
    await expect(face(page).getByRole('group')).toHaveCount(0)
    expect(await send(page)).toBe(1)
  }
  await ask(page, 'french', all.french)
  await press(page, /^sommes allés/)
  await expect(face(page).getByRole('textbox')).toHaveValue('sommes allés')
  await face(page).getByRole('textbox').fill('avons allé')
  await press(page, 'Done')
  expect(await values(page)).toEqual(['avons allé', 'ai acheté'])
  expect(await focused(page)).toMatch(/^avons allé/)
})

test('blank: the sentence stays in sight, and the open blank is marked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await ask(page, 'pvalue')
  for (const [i, choice] of ['reject', 'true', 'is not'].entries()) {
    await expect(face(page).locator('[aria-current="true"]')).toHaveText(`${i + 1}`)
    await expect(face(page).locator('[aria-current="true"]')).toHaveAccessibleName(`Blank ${i + 1} of 3, empty`)
    await expect(face(page).getByRole('group')).toHaveAccessibleName(`Blank ${i + 1} of 3`)
    if (i)
      for (const part of ['[aria-current]', '.ubc-picks > :last-child'])
        await expect(face(page).locator(part)).toBeInViewport({ ratio: 1 })
    await face(page).getByRole('button', { name: choice, exact: true }).click()
    await page.waitForTimeout(320)
  }
  await expect(face(page).locator('p').first()).toHaveText(
    /level we reject, Blank 1 of 3, change the null.*hypothesis is true, Blank 2 of 3, change\. It is not, Blank 3 of 3, change the probability/s,
  )
  await expect(face(page)).toContainText('Press a word to change it.')

  await ask(page, 'french')
  const field = face(page).getByRole('textbox')
  await expect(field).toHaveAccessibleName('Blank 1 of 2')
  await field.pressSequentially('sommes allés')
  await expect(face(page).locator('[aria-current]')).toContainText('sommes allés')
  expect(await values(page), 'each letter is in the field of the page').toEqual(['sommes allés', ''])
  await expect(field).toBeFocused()
  await expect(field).toHaveJSProperty('enterKeyHint', 'next')
  await page.keyboard.press('Enter')
  await expect(field).toHaveAccessibleName('Blank 2 of 2')
  await expect(field).toBeFocused()
  await field.pressSequentially('ai acheté')
  await page.keyboard.press('Enter')
  expect(await values(page)).toEqual(['sommes allés', 'ai acheté'])
  expect(
    await page.evaluate(() => (window as unknown as { sent: number }).sent),
    'Enter ends the turn and sends nothing',
  ).toBe(0)
  await expect(face(page).locator('[lang="en"]').first()).toBeVisible()
  await expect(face(page).locator('p[lang="fr"]')).toHaveCount(1)
})

test('a blank has one width for every answer, and keeps its full stop', async ({ page }) => {
  await ask(page, 'price')
  const width = (i: number) =>
    face(page)
      .locator('.ubc-blank')
      .nth(i)
      .evaluate((el) => el.getBoundingClientRect().width)
  expect(await width(0)).toBe(await width(1))
  // A full stop never begins a line, also when the blank just fits.
  for (let size = 700; size < 900; size += 10) {
    await page.setViewportSize({ width: size, height: 800 })
    expect(
      await face(page)
        .locator('.ubc-glue')
        .evaluate((el) => {
          const stop = document.createRange()
          stop.selectNode(el.lastChild!)
          return (
            el.textContent.endsWith('.') &&
            stop.getBoundingClientRect().left > el.firstElementChild!.getBoundingClientRect().right - 1
          )
        }),
      `${size} px`,
    ).toBe(true)
  }
})

test('number: a large field, then the unit as choices, and 3e8 is read back', async ({ page }) => {
  await ask(page, 'map')
  const field = page.getByLabel('Your number')
  expect(await field.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(30)
  await expect(page.locator('select')).toBeHidden()
  await field.pressSequentially('3e8')
  await expect(face(page).getByRole('status')).toHaveText('We read 3 × 10⁸')
  expect(await values(page), 'the page keeps what the person typed').toEqual(['3e8', ''])
  await page.keyboard.press('Enter')
  await expect(face(page).getByRole('button', { name: 'cm' })).toBeFocused()
  await expect(page.locator('.ubc-error')).toHaveCount(0)
  await page.keyboard.press('End')
  await page.keyboard.press('Space')
  await expect(face(page).getByRole('button', { name: 'km' })).toHaveAttribute('aria-pressed', 'true')
  await expect(face(page).getByRole('button', { name: 'km' })).toBeFocused()
  expect(await values(page)).toEqual(['3e8', '3'])
  await field.fill('3.2')
  await expect(face(page).getByRole('status')).toHaveText('')
  expect(await send(page)).toBe(1)
  // A number uses this look in the layout pieces too.
  await put(page, html('map', { layout: 'pieces' }))
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which unit?')
})

test('a keyboard alone answers each kind, and the focus is always in sight', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab' // Safari on a Mac goes past buttons without Alt
  await page.emulateMedia({ reducedMotion: 'reduce' }) // so that a part is in its place at once
  await page.setViewportSize({ width: 390, height: 500 })
  const isSeen = async () => {
    const found = await page.evaluate(() => {
      const el = document.activeElement!,
        { top, bottom } = el.getBoundingClientRect(),
        style = getComputedStyle(el)
      return {
        name: el.outerHTML.slice(0, 80),
        inside: !!el.closest('ubc-question'),
        top,
        bottom,
        ring: style.outlineStyle !== 'none',
      }
    })
    expect(found, JSON.stringify(found)).toMatchObject({ inside: true, ring: true })
    expect(found.top, found.name).toBeGreaterThan(-1)
    expect(found.bottom, found.name).toBeLessThan(501)
  }
  const type = async (...keys: string[]) => {
    for (const key of keys) {
      await page.keyboard.press(key)
      await isSeen()
    }
  }
  for (const [id, keys] of Object.entries({
    water: ['ArrowDown', 'ArrowDown', 'Enter', 'Space', 'End', 'Enter'],
    cell: ['ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter', 'Home', 'Space', 'ArrowUp', 'Enter', tab, 'Enter'],
    price: [tab, tab, 'ArrowRight', 'Enter', 'End', 'Enter'],
  })) {
    await ask(page, id)
    await page.keyboard.press(tab)
    await isSeen()
    await type(...keys)
    expect(await values(page), id).toEqual(all[id])
  }
  await ask(page, 'map')
  await page.keyboard.press(tab)
  await page.keyboard.type('3.2')
  await type('Enter', 'ArrowDown', 'ArrowDown', 'Space')
  expect(await values(page)).toEqual(['3.2', '3'])
  // A key that is held answers one turn.
  await ask(page, 'water')
  await page.keyboard.press(tab)
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
  expect(await values(page)).toEqual(['1', '', '', ''])
  await page.keyboard.up('Enter')
  await ask(page, 'burn')
  await face(page).getByRole('textbox').fill('2')
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter')
  await expect(face(page).getByRole('textbox')).toHaveAccessibleName('Blank 2 of 3')
})

test('a screen reader hears "Condensation, now 2 of 4", once', async ({ page }) => {
  await ask(page, 'water')
  await press(page, 'Evaporation')
  await page.waitForTimeout(300)
  await hear(page)
  await press(page, 'Condensation')
  await page.waitForTimeout(500)
  expect(await said(page)).toEqual(['Condensation, now 2 of 4.'])
  await press(page, 'Precipitation')
  await expect
    .poll(() => said(page))
    .toEqual(['Condensation, now 2 of 4.', 'Precipitation, now 3 of 4. Runoff is last.'])
})

test('a double tap gives one answer', async ({ page }) => {
  for (const [id, name, after] of [
    ['water', 'Condensation', ['1', '', '', '']],
    ['cell', 'Stores the DNA', ['1', '', '', '']],
    ['price', 'the same amount of', ['1', '']],
  ] as const) {
    await ask(page, id)
    await face(page).getByRole('button', { name }).dblclick()
    await page.waitForTimeout(350)
    expect(await values(page), id).toEqual(after)
  }
})

test('only the second tap of a double tap is stopped, and each other press counts', async ({ page }) => {
  const sent = () => page.evaluate(() => (window as unknown as { sent: number }).sent)
  const last = async () => {
    await ask(page, 'cell', ['4', '1', '5', ''])
    const { x, y } = (await face(page).getByRole('button', { name: 'Breaks down waste' }).boundingBox())!
    return [x + 20, y + 20] as const
  }
  // The button of the form is below the finger after the last answer.
  for (const [away, count] of [
    [0, 0],
    [15, 0],
    [40, 1],
  ] as const) {
    const [x, y] = await last()
    await page.evaluate(
      ([x, y]) =>
        document.addEventListener(
          'click',
          () => {
            Object.assign(document.querySelector<HTMLElement>('form > button')!.style, {
              position: 'fixed',
              left: `${x - 5}px`,
              top: `${y - 5}px`,
              width: '200px',
              height: '48px',
            })
          },
          { once: true },
        ),
      [x, y] as const,
    )
    await page.mouse.click(x, y)
    await page.mouse.click(x + away, y)
    expect(await sent(), `${away} px away`).toBe(count)
  }
  // Send, Enter on Send and a click of the app, all at once after an answer.
  for (const how of ['press', 'Enter', 'app']) {
    const [x, y] = await last()
    await page.mouse.click(x, y)
    const button = page.getByRole('button', { name: 'Send' })
    if (how === 'press') await button.click()
    else if (how === 'Enter') await button.press('Enter')
    else await button.evaluate((el: HTMLElement) => el.click())
    expect(await sent(), how).toBe(1)
  }
  // Enter on a button clicks in the middle of it, and that can be at the same point.
  const [x, y] = await last()
  await page.mouse.click(x, y)
  await page
    .locator('form > button')
    .first()
    .evaluate(
      (el, [clientX, clientY]) =>
        el.dispatchEvent(new MouseEvent('click', { detail: 0, clientX, clientY, bubbles: true, cancelable: true })),
      [x, y] as const,
    )
  expect(await sent()).toBe(1)
  // A quick person answers the next line at another place.
  await ask(page, 'cell')
  await face(page).getByRole('button', { name: 'Builds proteins' }).click()
  await face(page).getByRole('button', { name: 'Stores the DNA' }).click()
  expect(await values(page)).toEqual(['4', '1', '', ''])
})

test('a click that an app or a voice makes, and Send after an error, work at once', async ({ page }) => {
  await ask(page, 'price', ['2', ''])
  expect(await send(page)).toBe(0)
  await face(page)
    .getByRole('button', { name: 'rises' })
    .evaluate((el: HTMLElement) => el.click())
  expect(await values(page)).toEqual(['2', '3'])
  expect(await send(page)).toBe(1)
})

test('an error shows what is missing, and the focus goes to its choices', async ({ page }) => {
  for (const [id, some, name] of [
    ['water', ['2', '', '1', ''], 'Runoff'],
    ['cell', ['4', '', '5', ''], /Stores the DNA/],
    ['price', ['2', ''], 'falls'],
    ['map', ['3.2', ''], 'cm'],
  ] as const) {
    await ask(page, id, some)
    expect(await send(page), id).toBe(0)
    const control = face(page).getByRole('group').getByRole('button', { name }).first()
    await expect(control, id).toBeFocused()
    await expect(control).toHaveAccessibleDescription(/(left|unit)\.$/)
    await expect(control).toBeInViewport({ ratio: 1 })
    expect(await values(page)).toEqual(some)
  }
  await ask(page, 'french', ['', 'ai acheté'])
  await send(page)
  await expect(face(page).getByRole('textbox')).toBeFocused()
  await expect(face(page).getByRole('textbox')).toHaveAccessibleDescription('Fill each blank. 1 is left.')
  await page.keyboard.type('sommes')
  await expect(face(page).getByRole('textbox')).toBeFocused()
  await expect(face(page).getByRole('textbox')).toHaveValue('sommes')
  await expect(face(page).getByRole('textbox')).toHaveAccessibleDescription('')
  await ask(page, 'cell')
  await send(page)
  await expect(face(page)).toContainText('Not answered yet')
})

test('each button has a name, also for a formula and a picture', async ({ page }) => {
  await ask(page, 'growth')
  await expect(face(page).getByRole('button')).toHaveCount(5)
  for (const name of ['n squared', 'log n', '2 to the n', 'n', 'n log n'])
    await expect(face(page).getByRole('button', { name, exact: true })).toHaveCount(1)
  await ask(page, 'graphs', ['3', '', '', ''])
  await expect(
    face(page).getByRole('button', { name: 'Graph A Two separate curves y = 1 over x Change', exact: true }),
  ).toHaveCount(1)
  await expect(face(page).getByRole('group')).toHaveAccessibleName(
    'Graph B A curve that rises faster and faster 2 of 4',
  )
})

test('Start again, Back and a script show what the fields hold', async ({ page }) => {
  await ask(page, 'water', all.water)
  await press(page, /Runoff/)
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  expect(await values(page)).toEqual(['', '', '', ''])
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes first? 1 of 4')
  await page.evaluate((list) => {
    document.querySelectorAll('select').forEach((field, i) => {
      field.value = list[i]!
    })
    dispatchEvent(new PageTransitionEvent('pageshow'))
  }, all.water!)
  await settle(page)
  expect(await rows(page)).toHaveLength(4)
  // A script answers the part that a person is at. The focus stays in the question.
  await ask(page, 'cell')
  await face(page).getByRole('button', { name: 'Captures light' }).focus()
  await page
    .locator('select')
    .first()
    .evaluate((field: HTMLSelectElement) => {
      field.value = '4'
      field.dispatchEvent(new Event('change', { bubbles: true }))
    })
  await expect(face(page).getByRole('button', { name: 'Captures light' })).toBeFocused()
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Nucleus 2 of 4')
})

const marks = '<p data-mark="partly">Partly right.</p>'
test('every state is as in the drawing', async ({ page }) => {
  const styleOf = (selector: string, name: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((el, name) => getComputedStyle(el).getPropertyValue(name), name)
  const token = (name: string) =>
    page.evaluate((name) => {
      const part = document.body.appendChild(document.createElement('i'))
      part.style.setProperty('color', `var(${name})`)
      const { color } = getComputedStyle(part)
      part.remove()
      return color
    }, name)
  // Untouched, half and an error.
  await ask(page, 'cell')
  await expect(face(page).locator('.ubc-later')).toHaveCount(3)
  expect(await styleOf('.ubc-row', 'background-color')).toBe('rgba(0, 0, 0, 0)')
  expect(await styleOf('.ubc-pick', 'border-top-width')).toBe('2px')
  await press(page, 'Builds proteins')
  await expect(face(page).locator('.ubc-later')).toHaveCount(2)
  await send(page)
  expect(await styleOf('.ubc-pick', 'border-top-color')).toBe(await token('--ubc-color-bad'))
  // Closed: sent, marked and too late.
  const closed = async (id: string, mark: string, list: Texts) => {
    await put(page, html(id, { shut: true, mark }), { [id]: list })
    await expect(page.locator('ubc-question :is(button, input:visible, select:visible)')).toHaveCount(0)
  }
  for (const id of Object.keys(quiz)) await closed(id, '', all[id]!)
  await closed('fall', marks, ['20'])
  await expect(face(page).locator('p')).toHaveText('20 m/s')
  expect(parseFloat(await styleOf('.ubc-face p', 'font-size'))).toBeGreaterThanOrEqual(30)
  await closed('cell', '', ['4', '', '', ''])
  await expect(face(page).getByText('No answer')).toHaveCount(3)
  expect(await styleOf('.ubc-rows > li', 'background-color')).toBe('rgba(0, 0, 0, 0)')
  for (const mark of ['right', 'partly', 'wrong']) {
    await closed('water', `<p data-mark="${mark}">Words.</p>`, all.water!)
    expect(await styleOf('p[data-mark]', 'color')).toBe(
      await token({ right: '--ubc-color-good', partly: '--ubc-color-warn', wrong: '--ubc-color-bad' }[mark]!),
    )
    expect((await face(page).getByRole('listitem').first().innerText()).replace(/\s+/g, ' ')).toBe('1 Evaporation')
  }
})

const wide =
  '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }'
/** Adds a sheet, and keeps the one of the look. */
const add = (page: Page, css: string) =>
  page.evaluate((css) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(css)
    document.adoptedStyleSheets.push(sheet)
  }, css)
/** Two answers that are there already, so each page has a list, a turn and a filled blank. */
const half = Object.fromEntries(
  Object.entries(all).map(([id, list]) => [
    id,
    quiz[id]!.kind === 'order'
      ? list.map((value) => (+value < 3 ? value : ''))
      : list.slice(0, Math.ceil(list.length / 2)),
  ]),
)
const every = Object.keys(quiz)
  .map((id) => html(id))
  .join('')

/** The words that are only for a screen reader. */
const unseen = (page: Page) =>
  page
    .locator('.ubc-hear, .ubc-hear *')
    .evaluateAll((all) => all.flatMap((el) => [...el.childNodes].map((node) => node.textContent!.trim())))

test('320 px, 200% text, wide spacing, forced colours, dark: nothing is cut, 44 px', async ({ page }) => {
  test.slow()
  const cut = async (what: string) => {
    const width = page.viewportSize()!.width
    expect(await sideways(page), what).toBe(0)
    const hidden = await unseen(page)
    expect(
      (await words(page))
        .filter(({ text, left, right }) => !hidden.includes(text) && (left < 0 || right > width))
        .map(({ text }) => text),
      what,
    ).toEqual([])
    expect(
      await page
        .locator('.ubc-face :is(button, li, p, input)')
        .evaluateAll((list) =>
          list.filter((el) => el.scrollWidth > el.clientWidth + 3).map((el) => el.outerHTML.slice(0, 200)),
        ),
      what,
    ).toEqual([])
    expect(await tooSmall(page), what).toEqual([])
  }
  for (const start of [{}, half]) {
    await page.setViewportSize({ width: 320, height: 640 })
    await put(page, every, start)
    await cut('320 px')
    await add(page, wide)
    await cut('wide spacing')
    await put(page, every, start)
    await add(page, ':root { font-size: 200% }')
    await cut('200% at 320 px')
    await page.setViewportSize({ width: 1280, height: 800 })
    await cut('200% at 1280 px')
  }
  await put(page, every, half)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 })
      expect(await axe(page), `${colorScheme}, ${width}`).toEqual([])
    }
    const [edge, back] = await page
      .locator('.ubc-pick')
      .first()
      .evaluate((el) => [getComputedStyle(el).borderTopColor, getComputedStyle(document.body).backgroundColor])
    expect(
      contrast(edge, back === 'rgba(0, 0, 0, 0)' ? 'rgb(255, 255, 255)' : back),
      'the edge of a choice',
    ).toBeGreaterThanOrEqual(3)
  }
  // The chosen one and the open blank have another shape too, not only another colour.
  await page.emulateMedia({ forcedColors: 'active', colorScheme: 'light' })
  await ask(page, 'cell', all.cell)
  await press(page, /Ribosome/)
  const edges = await page
    .locator('.ubc-pick')
    .evaluateAll((list) => list.map((el) => getComputedStyle(el).borderTopWidth))
  expect(edges.filter((width) => width === '4px')).toHaveLength(1)
})

test('right to left, hostile and very long words', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 })
  const heard = listen(page),
    bad = '&lt;img src=x onerror=alert(1)&gt;',
    long = 'x'.repeat(2000),
    arabic = 'ما هو الجواب؟'
  for (const body of [order('w', [bad, long, arabic]), match('c', [bad, long, arabic], [arabic, bad, long])]) {
    const kind = body.startsWith('<ol') ? 'order' : 'match'
    await put(
      page,
      `<ubc-question kind="${kind}"><fieldset dir="rtl" lang="ar"><legend><h2>س</h2></legend>${body}</fieldset></ubc-question>`,
    )
    for (let i = 0; i < 2; i++) {
      await face(page)
        .locator('.ubc-pick')
        .nth(1 - i)
        .click()
      await page.waitForTimeout(320)
    }
    await expect(page.locator('img')).toHaveCount(0)
    await expect(face(page)).toContainText(arabic)
    expect(await sideways(page), kind).toBe(0)
    // Our words say that they are English.
    expect(
      await face(page)
        .locator('.ubc-verb')
        .first()
        .evaluate((el) => el.closest('[lang]')!.getAttribute('lang')),
    ).toBe('en')
  }
  expect(heard).toEqual([])
})

test('with less motion nothing slides', async ({ page }) => {
  const moves = () => page.evaluate(() => document.getAnimations().length)
  await ask(page, 'water')
  await face(page).getByRole('button', { name: 'Precipitation' }).click()
  expect(await moves()).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await ask(page, 'water')
  await face(page).getByRole('button', { name: 'Precipitation' }).click()
  expect(await moves()).toBe(0)
})

test('on a stage all 14 questions fit in 1280 x 720 or scroll inside', async ({ page }) => {
  test.slow()
  await page.setViewportSize({ width: 1280, height: 720 })
  const scrolling: string[] = []
  for (const [id, { kind, ask, body, shared }] of Object.entries(quiz)) {
    await open(page, 'examples/question/projector.html')
    await page.evaluate(
      ({ html, list }) => {
        document.body.innerHTML = html
        document.querySelectorAll<HTMLInputElement>('ubc-question :is(input, select)').forEach((field, i) => {
          field.value = list[i] ?? ''
        })
      },
      {
        html: `<ubc-stage><h1 slot="title" id="ask">${ask}</h1><ubc-question kind="${kind}"${shared ? ' shared' : ''}><fieldset aria-labelledby="ask">${body}</fieldset></ubc-question></ubc-stage>`,
        list: half[id]!,
      },
    )
    await extrasReady(page)
    await settle(page)
    await page.waitForTimeout(200)
    expect(
      await page.evaluate(() => [
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.scrollHeight - innerHeight,
      ]),
      id,
    ).toEqual([0, 0])
    const all = await words(page)
    const raised = await page.locator('math *, sub').allTextContents() // the small signs of a formula
    expect(
      all.filter(({ size, text }) => size < 23.9 && !raised.includes(text)).map(({ text }) => text),
      `${id}: under 24 px`,
    ).toEqual([])
    const hidden = await unseen(page)
    expect(
      all
        .filter(({ text, left, right }) => !hidden.includes(text) && (left < 0 || right > 1280))
        .map(({ text }) => text),
      id,
    ).toEqual([])
    const last = face(page).locator('button, input').last()
    if ((await last.count()) && !(await last.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight))) {
      scrolling.push(id)
      await last.focus()
      await expect(last, id).toBeInViewport({ ratio: 0.9 })
    }
  }
  console.log('scrolls inside the stage:', scrolling.join(', ') || 'none')
})

test('the page above does not move when the script comes', async ({ page }) => {
  for (const name of ['order', 'match', 'blank', 'number', 'long', 'formulas'])
    for (const width of [390, 1280]) {
      await page.unrouteAll()
      let release = () => {}
      const wait = new Promise<void>((done) => {
        release = done
      })
      await page.setViewportSize({ width, height: 900 })
      await page.route('http://ubc.test/**', async (route) => {
        const file = new URL(route.request().url()).pathname.slice(1).replace(/^ui\//, 'dist/')
        if (file === 'dist/question.js') await wait
        const type = { html: 'text/html', js: 'text/javascript', css: 'text/css' }[file.split('.').at(-1)!]!
        await route.fulfill({
          body: readFileSync(new URL(`../${file}`, import.meta.url)),
          headers: { 'content-type': `${type}; charset=utf-8`, 'content-security-policy': policy },
        })
      })
      await page.goto(`http://ubc.test/examples/question/${name}.html`, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('ubc-app')).toHaveJSProperty('localName', 'ubc-app')
      await page.evaluate(() => customElements.whenDefined('ubc-app'))
      await settle(page)
      const measure = () =>
        page.evaluate(() =>
          [...document.querySelectorAll('h1, ubc-question, ubc-question legend, form > button')].map(
            (el) =>
              [
                el.localName,
                Math.round(el.getBoundingClientRect().top),
                Math.round(el.getBoundingClientRect().height),
              ] as const,
          ),
        )
      const before = await measure()
      release()
      await extrasReady(page)
      await settle(page)
      await expect(page.locator('.ubc-face').first()).toBeAttached()
      const after = await measure()
      const first = before.findIndex(([tag]) => tag === 'legend')
      expect(
        after.slice(0, first + 1).map(([, top]) => top),
        `${name}, ${width}`,
      ).toEqual(before.slice(0, first + 1).map(([, top]) => top))
      const change = before.flatMap(([tag, , height], i) => (tag === 'ubc-question' ? [after[i]![2] - height] : []))
      console.log(
        `${name} at ${width} px: each question grows by ${change.join(', ')} px, and the button moves ${after.at(-1)![1] - before.at(-1)![1]} px`,
      )
    }
})

/** New HTML from the app, with the values that the person had. */
const renew = async (page: Page) => {
  await page.evaluate(() => {
    const fieldset = document.querySelector('fieldset')!,
      kept = [...fieldset.querySelectorAll<HTMLInputElement>('input[name], select[name]')].map(
        (field) => [field.name, field.value] as const,
      )
    const copy = fieldset.cloneNode(true) as HTMLElement
    for (const part of copy.querySelectorAll('.ubc-face, .ubc-error')) part.remove()
    for (const part of copy.querySelectorAll<HTMLElement>('.ubc-hid')) {
      part.hidden = false
      part.classList.remove('ubc-hid')
    }
    const html = copy.innerHTML
    fieldset.innerHTML = html
    for (const [name, value] of kept) fieldset.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value = value
  })
  await settle(page)
}

test('new HTML while a person types keeps the turn, the focus and the cursor', async ({ page }) => {
  await ask(page, 'french')
  const field = face(page).getByRole('textbox')
  await field.pressSequentially('smes')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await renew(page)
  await expect(field).toBeFocused()
  await expect(field).toHaveAccessibleName('Blank 1 of 2')
  await expect(field).toHaveAttribute('data-field', 'v1')
  await page.keyboard.type('om')
  expect(await values(page)).toEqual(['sommes', ''])
  // A number is the field of the page.
  await ask(page, 'photon')
  await page.getByLabel('Your number').pressSequentially('397')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await renew(page)
  await page.keyboard.type('.')
  expect(await values(page)).toEqual(['3.97', ''])
})

test('new HTML while Change is open keeps that turn open', async ({ page }) => {
  for (const [id, row, name] of [
    ['water', /Condensation/, 'Which comes second? 2 of 4'],
    ['cell', /Chloroplast/, 'Chloroplast 3 of 4'],
    ['price', /^less/, 'Blank 1 of 2'],
  ] as const) {
    await ask(page, id, all[id])
    await press(page, row)
    await page.keyboard.press('ArrowDown')
    const at = await focused(page)
    await renew(page)
    await expect(face(page).getByRole('group'), id).toHaveAccessibleName(name)
    // The shared part loses the focus after an arrow key. When it gives the focus back, it is on the same choice.
    if (await page.locator('ubc-question :focus').count()) expect(await focused(page)).toBe(at)
    expect(await values(page)).toEqual(all[id])
    await face(page).locator('.ubc-pick').first().focus()
    await page.keyboard.press('Escape')
    await expect(face(page).getByRole('group')).toHaveCount(0)
  }
  // Without an arrow key, the focus is there again.
  await ask(page, 'cell', all.cell)
  await press(page, /Chloroplast/)
  await renew(page)
  expect(await focused(page)).toBe('Captures light')
  // Start again begins with the first line.
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Ribosome 1 of 4')
  await ask(page, 'cell', ['4', '', '', ''])
  await press(page, /Mitochondrion/)
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Ribosome 1 of 4')
})

test('an order with a gap or a double place shows what is sent, and fills the first free place', async ({ page }) => {
  await ask(page, 'water', ['', '4', '1', ''])
  expect(await rows(page)).toEqual(['1 Evaporation Change', '4 Runoff Change'])
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes second? 2 of 4')
  await hear(page)
  await press(page, 'Condensation')
  expect(await values(page), 'the last line has the one place that is left').toEqual(['2', '4', '1', '3'])
  await expect.poll(() => said(page)).toEqual(['Condensation, now 2 of 4. Precipitation, now 3.'])
  // Two lines have place 3. Nothing changes until a person says so.
  await ask(page, 'water', ['2', '3', '1', '3'])
  expect(await rows(page)).toEqual([
    '1 Evaporation Change',
    '2 Condensation Change',
    '3 Runoff Change',
    '3 Precipitation Change',
  ])
  await hear(page)
  expect(await send(page)).toBe(0)
  await expect(page.locator('.ubc-error')).toHaveText('Two lines have place 3.')
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes third? 3 of 4')
  await expect(face(page).getByRole('button', { name: 'Precipitation' })).toBeFocused()
  await page.keyboard.press('Enter')
  expect(await values(page)).toEqual(['2', '', '1', '3'])
  await expect.poll(() => said(page)).toEqual(['Precipitation, now 3 of 4. Runoff has no place now.'])
  // A change of one line leaves the others: only the line that had the place loses it.
  await ask(page, 'canada', ['1', '', '5', '', '3'])
  await press(page, /Chinese/)
  await hear(page)
  await press(page, /vote/)
  expect(await values(page)).toEqual(['1', '', '5', '3', ''])
  await expect
    .poll(() => said(page))
    .toEqual([expect.stringMatching(/now 3 of 5\. The Chinese Immigration Act.* has no place now\.$/)])
})

test('an order of 12 lines asks in English', async ({ page }) => {
  await put(
    page,
    `<ubc-question kind="order"><fieldset><legend><h2>Order</h2></legend>${order(
      'z',
      Array.from({ length: 12 }, (_, i) => `Line ${String.fromCharCode(65 + i)}`),
    )}</fieldset></ubc-question>`,
    { z: Array.from({ length: 12 }, (_, i) => `${i + 1}`) },
  )
  await press(page, /Line K/)
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Which comes in place 11? 11 of 12')
})

test('Escape after an edit in a blank brings the old words back', async ({ page }) => {
  await ask(page, 'french', all.french)
  for (const words of ['avons', '']) {
    await press(page, /^sommes allés/)
    await face(page).getByRole('textbox').fill(words)
    if (words) await renew(page)
    await face(page).getByRole('textbox').press('Escape')
    expect(await values(page)).toEqual(all.french)
    expect(await focused(page)).toMatch(/^sommes allés/)
  }
})

test('an answer that is not required can go away again', async ({ page }) => {
  const free = (id: string) =>
    put(page, html(id).replace(' required>', '>').replace(' required shared', ' shared'), { [id]: all[id]! })
  for (const [id, row, after] of [
    ['cell', /Nucleus/, ['4', '', '5', '2']],
    ['price', /^less/, ['', '3']],
    ['water', /Runoff/, ['', '', '', '']],
  ] as const) {
    await ask(page, id, all[id])
    await press(page, row)
    await expect(face(page).getByRole('button', { name: 'No answer' }), 'required').toHaveCount(0)
    await free(id)
    await press(page, row)
    await press(page, 'No answer')
    expect(await values(page), id).toEqual(after)
    await expect(face(page).locator('.ubc-pick').first()).toBeFocused()
    await expect(face(page).getByRole('button', { name: 'No answer' })).toHaveCount(0)
    expect(await send(page), id).toBe(1)
  }
  // The turn stays with the line, also when a later line has no answer.
  await put(page, html('cell').replace(' required>', '>'), { cell: ['4', '1', '', ''] })
  await press(page, /^Ribosome/)
  await press(page, 'No answer')
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Ribosome 1 of 4')
  await free('map')
  await press(page, 'No answer')
  expect(await values(page)).toEqual(['3.2', ''])
  await free('french')
  await press(page, /^sommes allés/)
  await face(page).getByRole('textbox').fill('')
  await press(page, 'Done')
  expect(await values(page)).toEqual(['', 'ai acheté'])
  expect(await send(page)).toBe(1)
})

test('a filled blank says which blank it is, and what a press does', async ({ page }) => {
  await ask(page, 'pvalue', all.pvalue)
  await expect(face(page).getByRole('button').first()).toHaveAccessibleName(/^reject ?, Blank 1 of 3, ?change$/)
})

test('the choices read the named values of ubc-choice, and the count is as small as in the drawing', async ({
  page,
}) => {
  await ask(page, 'cell', all.cell)
  await press(page, /Nucleus/)
  expect(
    await face(page)
      .locator('.ubc-ask small')
      .evaluate((el) => parseFloat(getComputedStyle(el).fontSize)),
  ).toBeLessThan(16.5)
  await add(
    page,
    'ubc-question { --ubc-choice-padding: 40px; --ubc-choice-chosen-weight: 900; --ubc-choice-chosen-edge-width: 7px }',
  )
  const look = await face(page)
    .locator('[aria-pressed="true"]')
    .evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.paddingRight, s.fontWeight, s.borderTopWidth, getComputedStyle(el, '::before').left]
    })
  expect(look).toEqual(['40px', '900', '7px', '40px'])
})

test('the field and the unit with the focus are all in sight, wherever the question is', async ({
  page,
  browserName,
}) => {
  test.slow()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const tab = browserName === 'webkit' ? 'Alt+Tab' : 'Tab',
    missed: string[] = []
  for (const height of [500, 664, 844])
    for (const above of [150, 300, 450, 600])
      for (const keys of [
        ['Enter', 'ArrowDown', 'ArrowDown', 'Space'],
        [tab, tab, tab, 'Space'],
      ]) {
        await page.setViewportSize({ width: 390, height })
        await ask(page, 'map')
        await page.evaluate((above) => {
          for (const [where, size] of [
            ['prepend', above],
            ['append', 900],
          ] as const) {
            const space = document.createElement('div')
            space.style.height = `${size}px`
            document.querySelector('form')![where](space)
          }
        }, above)
        await page.getByLabel('Your number').focus()
        for (const key of ['3', 'e', '8', ...keys]) {
          await page.keyboard.press(key)
          await settle(page)
          const { isIn, top, bottom } = await page.evaluate(() => {
            const el = document.activeElement!,
              { top, bottom } = el.getBoundingClientRect()
            return { isIn: !!el.closest('ubc-question'), top, bottom }
          })
          if (!isIn || top < -1 || bottom > height + 1)
            missed.push(`${height} px, ${above} px above, ${key}: ${top} to ${bottom}`)
        }
      }
  expect(missed).toEqual([])
})

test('a script that changes the answer does not move the page', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 })
  await ask(page, 'cell')
  await page.evaluate(() => {
    document.querySelector('form')!.insertAdjacentHTML('beforeend', '<p>Words</p>'.repeat(60))
  })
  await face(page).getByRole('button', { name: 'Captures light' }).focus()
  await page.keyboard.press('ArrowUp')
  await page.evaluate(() => scrollTo(0, 1500))
  const before = await page.evaluate(() => scrollY)
  await page
    .locator('select')
    .first()
    .evaluate((field: HTMLSelectElement) => {
      field.value = '4'
      field.dispatchEvent(new Event('change', { bubbles: true }))
    })
  await settle(page)
  await expect(face(page).getByRole('button', { name: /Used for/ })).toBeFocused()
  // The question above got shorter or longer, and the browser keeps the words in place. So the focus must stay out of sight.
  expect(before).toBeGreaterThan(1000)
  await expect(face(page).getByRole('button', { name: /Used for/ })).not.toBeInViewport()
})

test('Change in an order of 4 lines with gaps and doubles: the line takes the place, and only the one that had it loses it', async ({
  page,
}) => {
  test.slow()
  await ask(page, 'water')
  const { runs, bad } = await page.evaluate(() => {
    const fields = [...document.querySelectorAll<HTMLSelectElement>('ubc-question select')],
      bad: string[] = []
    const write = (values: string[]) => {
      fields.forEach((field, i) => {
        field.value = values[i]!
      })
      fields[0]!.dispatchEvent(new Event('change', { bubbles: true }))
    }
    let runs = 0
    for (let n = 1; n < 625; n += 6) {
      // each sixth of all orders: all of them take 90 s in WebKit, beside other tests
      const start = [0, 1, 2, 3].map((i) => `${Math.floor(n / 5 ** i) % 5 || ''}`),
        sorted = start.filter(Boolean).sort()
      const isWhole = sorted.every((place, i) => place === `${i + 1}`)
      for (let row = 0; row < sorted.length; row++)
        for (let choice = 0; choice < 4; choice++) {
          write(['', '', '', ''])
          write(start)
          const button = document.querySelectorAll<HTMLElement>('.ubc-row')[row]!,
            place = button.querySelector('.ubc-number')!.textContent
          button.click()
          const pick = document.querySelectorAll<HTMLElement>('.ubc-pick')[choice]
          if (!pick) {
            document.querySelector<HTMLElement>('.ubc-pick[aria-pressed="true"]')!.click()
            continue
          }
          const at = fields.findIndex(({ name }) => name === pick.dataset.field)
          pick.click()
          runs++
          const after = fields.map(({ value }) => value)
          const wanted = start.map((value, i) => (i === at ? place : value === place ? '' : value))
          if (
            isWhole
              ? after[at] !== place ||
                after
                  .filter(Boolean)
                  .sort()
                  .some((value, i) => value !== `${i + 1}`)
              : `${after}` !== `${wanted}`
          )
            bad.push(`${start}: line ${at} to ${place} gives ${after}`)
        }
    }
    return { runs, bad: bad.slice(0, 20) }
  })
  expect(bad).toEqual([])
  expect(runs).toBeGreaterThan(150)
})

/** The app writes the question again, with these values. */
const rewrite = async (page: Page, body: string, list: Texts) => {
  await page.evaluate(
    ({ body, list }) => {
      const box = document.createElement('div')
      box.innerHTML = body
      document.querySelector('ubc-question')!.innerHTML = box.querySelector('ubc-question')!.innerHTML
      document.querySelectorAll<HTMLInputElement>('ubc-question :is(input[name], select[name])').forEach((field, i) => {
        field.value = list[i] ?? ''
      })
    },
    { body, list },
  )
  await settle(page)
}

test('an app that saves a step behind does not move a person to another blank', async ({ page }) => {
  await ask(page, 'french')
  const field = face(page).getByRole('textbox')
  await field.pressSequentially('somm')
  await rewrite(page, html('french'), ['som', ''])
  await expect(field).toBeFocused()
  await page.keyboard.type('es')
  expect(await values(page)).toEqual(['somes', ''])
  // The first blank is not saved yet, and the person is in the second.
  await ask(page, 'french')
  await field.fill('sommes allés')
  await field.press('Enter')
  await rewrite(page, html('french').replace('<h2>', '<h2>Saved. '), ['', ''])
  await page.keyboard.type('ai')
  expect(await values(page)).toEqual(['', 'ai'])
  // Words in the legend are not another question, so Escape still has the old answer.
  await ask(page, 'french', all.french)
  await press(page, /^sommes allés/)
  await field.fill('avons')
  await rewrite(page, html('french').replace('<h2>', '<h2>Saved. '), ['avon', 'ai acheté'])
  await page.keyboard.press('Escape')
  expect(await values(page)).toEqual(all.french)
  // A person who is somewhere else has no turn to keep when the answer is another one.
  await ask(page, 'cell', all.cell)
  await press(page, /Chloroplast/)
  await page.getByRole('button', { name: 'Send' }).focus()
  await rewrite(page, html('cell'), ['4', '1', '3', '2'])
  await expect(face(page).getByRole('group')).toHaveCount(0)
})

test('Escape brings no answer back that is gone', async ({ page }) => {
  const other =
    '<ubc-question><fieldset><legend><h2>Another question.</h2></legend><p>The capital is <input name="v1" aria-label="Blank 1 of 2"> and the river is <input name="v2" aria-label="Blank 2 of 2">.</p></fieldset></ubc-question>'
  const start = async () => {
    await ask(page, 'french', all.french)
    await press(page, /^sommes allés/)
    await face(page).getByRole('textbox').fill('')
  }
  await start()
  await rewrite(page, other, ['', 'Fraser'])
  await face(page).getByRole('textbox').press('Escape')
  expect(await values(page), 'another question').toEqual(['', 'Fraser'])
  await start()
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await face(page).getByRole('textbox').press('Escape')
  expect(await values(page), 'after a reset').toEqual(['', ''])
  // The app stops the reset, so nothing ends.
  await start()
  await page.evaluate(() =>
    document.querySelector('form')!.addEventListener('reset', (event) => event.preventDefault(), { once: true }),
  )
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await rewrite(page, html('french'), ['', 'ai acheté'])
  await face(page).getByRole('textbox').press('Escape')
  expect(await values(page), 'a reset that is stopped').toEqual(all.french)
})

test('a question that closed and opened, and another one with the same names, begin with no old Change', async ({
  page,
}) => {
  const shut = (on: boolean) =>
    page.evaluate((on) => {
      document.querySelector('fieldset')!.disabled = on
    }, on)
  await ask(page, 'cell', all.cell)
  await press(page, /Chloroplast/)
  await shut(true)
  await settle(page)
  await shut(false)
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveCount(0)
  await expect(face(page).locator('.ubc-row')).toHaveCount(4)
  await ask(page, 'cell', all.cell)
  await press(page, /Chloroplast/)
  await page.getByRole('button', { name: 'Send' }).focus()
  await rewrite(
    page,
    `<ubc-question><fieldset><legend><h2>Another.</h2></legend>${match('c', ['Kidney', 'Heart', 'Lung', 'Liver'], jobs)}</fieldset></ubc-question>`,
    all.cell!,
  )
  await expect(face(page).getByRole('group')).toHaveCount(0)
  // A reset with the values that are there already.
  await ask(page, 'cell')
  await page.locator('select').evaluateAll((fields) => {
    for (const field of fields as HTMLSelectElement[]) field.options[1]!.defaultSelected = true
  })
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await press(page, /Chloroplast/)
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveCount(0)
})

test('fields of one name keep their own turn, focus and answer', async ({ page }) => {
  const body = `<ubc-question kind="blank" required><fieldset><legend><h2>Same</h2></legend><p>One ${input('a[]', 'Blank 1 of 3')} two ${input('a[]', 'Blank 2 of 3')} three ${input('a[]', 'Blank 3 of 3')}.</p></fieldset></ubc-question>`
  await put(page, body, { a: ['x', 'y', 'z'] })
  await press(page, /^y/)
  await page.keyboard.press('ArrowRight') // after the one letter, in each browser
  await page.keyboard.type('2')
  await page.keyboard.press('Enter')
  expect(await values(page)).toEqual(['x', 'y2', 'z'])
  expect(await focused(page)).toMatch(/^y2/)
  await put(page, body)
  await press(page, /Blank 2/)
  await page.keyboard.type('t')
  await rewrite(page, body, ['', 't', ''])
  await page.keyboard.type('wo')
  expect(await values(page)).toEqual(['', 'two', ''])
})

test('a field that the page disabled keeps what it has', async ({ page }) => {
  const lock = async (i: number) => {
    await page
      .locator('ubc-question :is(input[name], select[name])')
      .nth(i)
      .evaluate((field: HTMLInputElement) => {
        field.disabled = true
      })
    await settle(page)
  }
  const free = async (id: string, list = all[id]!) => put(page, html(id).replace(' required>', '>'), { [id]: list })
  // "No answer" in an order: the others go, and the form can.
  await free('water')
  await lock(0)
  await expect(face(page).getByRole('button', { name: /Condensation/ })).toHaveCount(0)
  await expect(face(page).locator('.ubc-row').nth(1)).toHaveText(/2\s*Condensation$/)
  await press(page, /Runoff/)
  await press(page, 'No answer')
  expect(await values(page)).toEqual(['2', '', '', ''])
  expect(await send(page)).toBe(1)
  // A change does not move it.
  await free('water')
  await lock(0)
  await press(page, /Evaporation/)
  expect(await choices(page)).toEqual(['Evaporation', 'Precipitation Now 3', 'Runoff Now 4', 'No answer'])
  await press(page, /Runoff/)
  expect(await values(page)).toEqual(['2', '1', '', '3'])
  // Its partner stays with it.
  await ask(page, 'cell', ['4', '', '', ''])
  await lock(0)
  await expect(face(page).getByRole('button', { name: /Builds proteins/ })).toBeDisabled()
  await face(page).getByRole('button', { name: 'Breaks down waste' }).focus()
  await page.keyboard.press('ArrowDown')
  expect(await focused(page)).toBe('Captures light')
  // A blank and a unit.
  await ask(page, 'price', ['2', ''])
  await lock(0)
  await expect(face(page).getByRole('button', { name: /less/ })).toHaveCount(0)
  await expect(face(page).locator('.ubc-blank').first()).toContainText('less')
  await free('map', ['3.2', '3'])
  await lock(1)
  for (const each of await face(page).getByRole('button').all()) await expect(each).toBeDisabled()
  await expect(face(page).getByRole('button', { name: 'No answer' })).toHaveCount(0)
  expect(await axe(page)).toEqual([])
})

test('number: a screen reader hears the number with its unit, and that the unit is gone', async ({ page }) => {
  await put(page, html('map').replace(' required>', '>'), { map: ['3.2', ''] })
  await hear(page)
  await press(page, 'km')
  await expect.poll(() => said(page)).toEqual(['3.2 km'])
  await press(page, 'No answer')
  await expect.poll(() => said(page)).toEqual(['3.2 km', 'No unit.'])
})

test('two questions on a page keep their own turn, their own old answer and their own field', async ({ page }) => {
  await put(page, html('french') + html('french'), { one: all.french!, two: ['est allé', 'a acheté'] })
  const [one, two] = [0, 1].map((i) => page.locator('ubc-question').nth(i).locator('.ubc-face'))
  const fields = () =>
    page.locator('ubc-question input[name]').evaluateAll((all) => all.map((each) => (each as HTMLInputElement).value))
  await one!.getByRole('button', { name: /^sommes allés/ }).click()
  await two!.getByRole('button', { name: /^a acheté/ }).click()
  await one!.getByRole('textbox').fill('avons')
  await two!.getByRole('textbox').fill('avait')
  expect(await fields()).toEqual(['avons', 'ai acheté', 'est allé', 'avait'])
  // New HTML in the first is no news for the second.
  await renew(page)
  await expect(one!.getByRole('textbox')).toHaveAccessibleName('Blank 1 of 2')
  await expect(two!.getByRole('textbox')).toHaveAccessibleName('Blank 2 of 2')
  await one!.getByRole('textbox').press('Escape')
  expect(await fields()).toEqual([...all.french!, 'est allé', 'avait'])
  await two!.getByRole('textbox').press('Escape')
  expect(await fields()).toEqual([...all.french!, 'est allé', 'a acheté'])
})

test('blank: words that a script writes show in the large field, and it stays the same field', async ({ page }) => {
  await ask(page, 'french')
  const field = face(page).getByRole('textbox')
  await field.pressSequentially('som')
  await field.evaluate((el) => Object.assign(window, { field: el }))
  await page.locator('input[name="v1"]').evaluate((el: HTMLInputElement) => {
    el.value = 'sommes allés'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await expect(field).toHaveValue('sommes allés')
  await expect(field).toBeFocused()
  expect(await field.evaluate((el) => (window as unknown as { field: Element }).field === el)).toBe(true)
})

test('blank: the app hears each letter once, from the field of the page, and the large field is in no form', async ({
  page,
}) => {
  await ask(page, 'french')
  await page.evaluate(() => {
    const heard: string[] = []
    Object.assign(window, { heard })
    document.addEventListener('input', ({ target }) => heard.push((target as HTMLInputElement).name))
  })
  const field = face(page).getByRole('textbox')
  await field.pressSequentially('so')
  expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual(['v1', 'v1'])
  expect(await field.evaluate((el: HTMLInputElement) => el.form)).toBeNull()
})

test('order: a screen reader hears that other lines moved, and that no line has a place', async ({ page }) => {
  await put(page, html('water').replace(' required>', '>'), { water: all.water! })
  await hear(page)
  await press(page, /Condensation/)
  await press(page, /Runoff/)
  expect(await values(page)).toEqual(['3', '2', '1', '4'])
  await expect.poll(() => said(page)).toEqual(['Runoff, now 2 of 4. Other lines moved.'])
  await press(page, /Runoff/)
  await press(page, 'No answer')
  await expect.poll(() => said(page)).toEqual(['Runoff, now 2 of 4. Other lines moved.', 'No line has a place now.'])
})

test('the question of the next turn is in sight, also when that turn is far above', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 390, height: 560 })
  await ask(page, 'cell')
  await press(page, /Mitochondrion/)
  await face(page).getByRole('button', { name: 'Captures light' }).focus()
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
  await press(page, 'Captures light')
  await expect(face(page).getByRole('group')).toHaveAccessibleName('Ribosome 1 of 4')
  await expect(face(page).locator('.ubc-ask')).toBeInViewport({ ratio: 1 })
  await expect(face(page).locator('.ubc-pick').first()).toBeFocused()
})

test('a turn closes when the page disables its field while the person is in it, and the focus goes on', async ({
  page,
}) => {
  await ask(page, 'cell', [all.cell![0]!, all.cell![1]!, all.cell![2]!, ''])
  await press(page, /^Chloroplast/)
  await expect(face(page).getByRole('group')).toHaveAccessibleName(/Chloroplast/)
  await page
    .locator('select')
    .nth(2)
    .evaluate((field: HTMLSelectElement) => {
      field.disabled = true
    })
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveAccessibleName(/Mitochondrion/)
  await expect(face(page).locator('.ubc-picks > :focus')).toHaveCount(1)
  expect(await values(page)).toEqual([all.cell![0], all.cell![1], all.cell![2], ''])
  // With no other line to answer, no turn is open.
  await ask(page, 'cell', all.cell)
  await press(page, /^Chloroplast/)
  await page
    .locator('select')
    .nth(2)
    .evaluate((field: HTMLSelectElement) => {
      field.disabled = true
    })
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveCount(0)
  await expect(face(page).locator('.ubc-row:focus')).toHaveCount(1)
})

for (const [locked, goesTo] of [
  [0, 1],
  [1, 0],
] as const)
  test(`a number and its unit are typed, and the page disables field ${locked + 1}: the focus goes to the other`, async ({
    page,
  }) => {
    await ask(page, 'photon')
    const field = (n: number) => page.locator('ubc-question input[name]').nth(n)
    await field(locked).click()
    await field(locked).evaluate((each: HTMLInputElement) => {
      each.disabled = true
    })
    await settle(page)
    await expect(field(goesTo)).toBeFocused()
  })

test('a change by the app while a person types is no error, and the words and the focus stay', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await ask(page, 'french')
  await face(page).getByRole('textbox').click()
  await page.keyboard.type('som')
  await page.locator('ubc-question').evaluate((each) => each.removeAttribute('required'))
  await settle(page)
  await page.keyboard.type('mes')
  expect(await values(page)).toEqual(['sommes', ''])
  await page.locator('form').evaluate((form: HTMLFormElement) => form.reset())
  await settle(page)
  expect(await values(page)).toEqual(['', ''])
  expect(errors).toEqual([])
})

test('a turn that is open closes when the page disables its field', async ({ page }) => {
  await ask(page, 'cell', all.cell)
  await press(page, /Chloroplast/)
  await page.getByRole('button', { name: 'Send' }).focus()
  await page
    .locator('select')
    .nth(2)
    .evaluate((field: HTMLSelectElement) => {
      field.disabled = true
    })
  await settle(page)
  await expect(face(page).getByRole('group')).toHaveCount(0)
  await expect(face(page).getByRole('button', { name: /Chloroplast/ })).toHaveCount(0)
  await expect(face(page).locator('.ubc-row').nth(2)).toHaveText(/Chloroplast\s+Captures light/)
  expect(await values(page)).toEqual(all.cell)
})
