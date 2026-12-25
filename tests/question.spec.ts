import { expect, test, type Page } from '@playwright/test'
import { askAgain } from '../src/question/model.ts'
import { extrasReady, open } from './open.ts'
import { listen, settle, sideways } from './pages.ts'

// The shared part of ubc-question. Each look has a file of tests of its own, so these tests hold for all looks.
type Texts = readonly string[]
const options = (list: Texts, first = 'Choose') => `<option value="">${first}</option>` + list.map((text, i) => `<option value="${i + 1}">${text}</option>`).join('')
const water = ['Condensation', 'Runoff', 'Evaporation', 'Precipitation']
const jobs = ['Stores the DNA', 'Releases energy from sugar', 'Breaks down waste', 'Builds proteins', 'Captures light']
const cell = ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion']

/** One line. `more` stands after the field, as a mark does. */
const line = (name: string, words: string, list: Texts, first?: string, more = '') =>
  `<li><label for="${name}">${words}</label> <select id="${name}" name="${name}">${options(list, first)}</select>${more}</li>`
const order = (lines: Texts = water, name = 'w', more: Texts = []) =>
  `<ol>${lines.map((words, i) => line(`${name}${i + 1}`, words, lines.map((_, n) => `${n + 1}`), 'Place', more[i])).join('')}</ol>`
const match = (lines: Texts = cell, partners: Texts = jobs, name = 'c', more: Texts = []) =>
  `<ul>${lines.map((words, i) => line(`${name}${i + 1}`, words, partners, undefined, more[i])).join('')}</ul>`
const blank = `<p>When the price of coffee rises, people buy <select name="p1" aria-label="Blank 1 of 2">${options(['the same amount of', 'less', 'more'])}</select> coffee, and the demand for tea <input name="p2" aria-label="Blank 2 of 2" autocomplete="off">.</p>`
const number = `<p><input name="m" aria-label="Your number" inputmode="decimal" autocomplete="off"> <select name="m-unit" aria-label="Unit">${options(['cm', 'm', 'km'], 'Unit')}</select></p>`
const inside = { order: order(), match: match(), blank, number }
type Kind = keyof typeof inside
const kinds = Object.keys(inside) as Kind[]

const legend = '<legend><h2>The question</h2></legend>'
const question = (kind: string, body: string, more = 'required', shut = '') => `<ubc-question kind="${kind}" ${more}><fieldset ${shut}>${legend}${body}</fieldset></ubc-question>`
const inForm = (body: string) => `<h1>Quiz</h1><form>${body}<button>Send</button> <button type="reset">Start again</button></form>`

/** Puts HTML in a blank page, as an app does. `sent` counts the forms that the browser sends. */
const put = async (page: Page, html: string, script = true) => {
  await open(page, 'examples/app/smallest.html', { script })
  await page.evaluate((html) => {
    document.body.innerHTML = `<main>${html}</main>`
    Object.assign(window, { sent: 0 })
    document.addEventListener('submit', (event) => { event.preventDefault(); (window as unknown as { sent: number }).sent++ })
  }, inForm(html))
  if (script) await extrasReady(page)
  await settle(page)
}
/** Writes answers in the fields, as a person does. */
const answer = async (page: Page, values: Record<string, string>) => {
  await page.evaluate((values) => {
    for (const [name, value] of Object.entries(values)) {
      const field = document.querySelector<HTMLInputElement>(`[name="${name}"]`)!
      field.value = value
      for (const event of ['input', 'change']) field.dispatchEvent(new Event(event, { bubbles: true }))
    }
  }, values)
  await settle(page)
}
const send = async (page: Page) => {
  await page.getByRole('button', { name: 'Send' }).click()
  await settle(page)
  return page.evaluate(() => (window as unknown as { sent: number }).sent)
}
const error = (page: Page) => page.locator('ubc-question .ubc-error')
const face = (page: Page) => page.locator('ubc-question .ubc-face')
const posts = (page: Page) => page.evaluate(() => [...new FormData(document.querySelector('form')!)].map(([name, value]) => `${name}=${value}`))
const all: Record<Kind, Record<string, string>> = {
  order: { w1: '2', w2: '4', w3: '1', w4: '3' }, match: { c1: '4', c2: '1', c3: '5', c4: '2' },
  blank: { p1: '2', p2: ' rises ' }, number: { m: '3,98 × 10⁻¹⁹', 'm-unit': '3' },
}

test('it posts the same fields with and without the script', async ({ page }) => {
  for (const kind of kinds) {
    await put(page, question(kind, inside[kind]), false)
    const empty = await posts(page)
    await answer(page, all[kind])
    const full = await posts(page)
    expect(full).toHaveLength(Object.keys(all[kind]).length)
    for (const layout of ['turns', 'lines', 'pieces']) {
      await put(page, question(kind, inside[kind], `required layout="${layout}"`))
      await expect(face(page), `${kind}, ${layout}`).toHaveCount(1)
      expect(await posts(page), `${kind}, ${layout}`).toEqual(empty)
      await answer(page, all[kind])
      expect(await posts(page), `${kind}, ${layout}`).toEqual(full)
      expect(await send(page), `${kind}, ${layout}`).toBe(1)
    }
  }
})

test('a half order says how many are left, and sends nothing', async ({ page }) => {
  await put(page, question('order', order()))
  await answer(page, { w1: '1', w3: '2' })
  await expect(error(page)).toHaveCount(0)
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Put all 4 lines in order. 2 are left.')
  await expect(error(page)).toHaveAttribute('lang', 'en')
  await answer(page, { w2: '3' })
  await expect(error(page)).toHaveText('Put all 4 lines in order. 1 is left.')
  await answer(page, { w4: '3' })
  await expect(error(page)).toHaveText('Two lines have place 3.')
  await answer(page, { w4: '4' })
  await expect(error(page)).toHaveCount(0)
  expect(await send(page)).toBe(1)
})

test('a half match, blank and number say what is missing', async ({ page }) => {
  await put(page, question('match', match()))
  await answer(page, { c1: '4', c2: '1', c4: '2' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Choose an answer for each line. 1 is left.')

  await put(page, question('blank', blank))
  await answer(page, { p1: '2', p2: '  ' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Fill each blank. 1 is left.')

  await put(page, question('number', number))
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Write a number.')
  await answer(page, { m: '3.2' })
  await expect(error(page)).toHaveText('Choose a unit.')
  await answer(page, { 'm-unit': '3' })
  await expect(error(page)).toHaveCount(0)

  await put(page, question('number', '<p><input name="m" aria-label="Your number"> <input name="u" aria-label="Unit"></p>'))
  await answer(page, { m: '3.2' })
  await send(page)
  await expect(error(page)).toHaveText('Write the unit.')
})

test('the focus goes to the first part with no answer', async ({ page }) => {
  await put(page, question('match', match()) + question('order', order()))
  await answer(page, { c1: '4' })
  await send(page)
  await expect(page.locator('ubc-question').first().locator(':focus')).toHaveCount(1)
  await expect(page.locator('ubc-question').first()).toBeInViewport()
  await expect(page.locator(':focus')).toBeInViewport()
})

/** Hides the fields as a look does, and notes each field that a look is asked to show. With the real looks, their own tests do this. */
const hideFields = (page: Page) => page.evaluate(() => {
  const asked: string[] = []
  Object.assign(window, { asked })
  for (const field of document.querySelectorAll<HTMLSelectElement>('ubc-question select')) {
    field.parentElement!.parentElement!.hidden = true
    field.focus = () => { asked.push(field.name) }
  }
})
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: string[] }).asked)

test('a fieldset with no legend, as on a projector, works and warns of nothing', async ({ page }) => {
  const said = listen(page)
  await put(page, `<h2 id="ask">The question</h2><ubc-question kind="order" required><fieldset aria-labelledby="ask">${order()}</fieldset></ubc-question>`)
  await send(page)
  await expect(page.locator('fieldset > :first-child')).toHaveText('Put all 4 lines in order. 4 are left.')
  await answer(page, all.order)
  expect(await send(page)).toBe(1)
  expect(said).toEqual([])
})

test('a hidden field stops the form, and the look shows the first part of the first wrong question', async ({ page }) => {
  const said = listen(page)
  await put(page, question('match', match()) + question('order', order()) + '<label>Name <input name="who" required></label>')
  await hideFields(page)
  await answer(page, { c1: '4' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText(['Choose an answer for each line. 3 are left.', 'Put all 4 lines in order. 4 are left.'])
  expect(await asked(page)).toEqual(['c2'])
  expect(said, 'Chrome writes here when it cannot show its message').toEqual([])
  // Again, when the error shows already.
  await send(page)
  expect(await asked(page)).toEqual(['c2', 'c2'])
  // Enter in a field sends the form too.
  await answer(page, all.match)
  await page.locator('[name="who"]').fill('Ada')
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await asked(page)).toEqual(['c2', 'c2', 'w1'])
})

test('a field of the page that is wrong before the question gets the focus, and a script that only checks moves nothing', async ({ page }) => {
  await put(page, '<label>Name <input name="who" required></label>' + question('order', order()))
  await hideFields(page)
  await send(page)
  await expect(page.locator('[name="who"]')).toBeFocused()
  expect(await asked(page)).toEqual([])
  await page.evaluate(() => { const form = document.querySelector('form')!; form.addEventListener('input', () => form.checkValidity()) })
  await page.locator('[name="who"]').pressSequentially('Ada')
  await settle(page)
  expect(await asked(page)).toEqual([])
  await expect(page.locator('[name="who"]')).toBeFocused()
})

test('the words for an unclear number use the digits that the person typed', () => {
  const both = { '12,500': ['12500', '12.5'], '1,000': ['1000', '1'], '3,142': ['3142', '3.142'], '-1,000': ['-1000', '-1'], '1,602 × 10⁻¹⁹': ['1602 × 10⁻¹⁹', '1.602 × 10⁻¹⁹'] }
  for (const [typed, [whole, decimal]] of Object.entries(both)) expect(askAgain(typed)).toBe(`Do you mean ${whole} or ${decimal}? Write it without a comma.`)
})

test('a number that is unclear or not a number stops the form', async ({ page }) => {
  await put(page, question('number', number, ''))
  const wrong = { '1,000': 'Do you mean 1000 or 1? Write it without a comma.', '12,500': 'Do you mean 12500 or 12.5? Write it without a comma.',
    '3,142': 'Do you mean 3142 or 3.142? Write it without a comma.', '-1,000': 'Do you mean -1000 or -1? Write it without a comma.',
    '1,602 × 10⁻¹⁹': 'Do you mean 1602 × 10⁻¹⁹ or 1.602 × 10⁻¹⁹? Write it without a comma.', five: 'Write only the number.', '5 km': 'Write only the number.' }
  for (const [typed, words] of Object.entries(wrong)) {
    await answer(page, { m: typed, 'm-unit': '3' })
    expect(await send(page), typed).toBe(0)
    await expect(error(page), typed).toHaveText(words)
    expect(await posts(page)).toEqual([`m=${typed}`, 'm-unit=3'])
  }
  await answer(page, { m: '12500' })
  await expect(error(page)).toHaveCount(0)
  expect(await send(page)).toBe(1)
})

test('a question with no required can go with no answer', async ({ page }) => {
  for (const kind of kinds) {
    await put(page, question(kind, inside[kind], ''))
    expect(await send(page), kind).toBe(1)
  }
  await put(page, question('order', order(), ''))
  await answer(page, { w1: '1', w2: '2' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Put all 4 lines in order. 2 are left.')
  // `required` on the fields asks for an answer too, in our words.
  await put(page, question('match', match().replaceAll('<select ', '<select required '), ''))
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Choose an answer for each line. 4 are left.')
})

test('two lines with one partner stop the form, and with shared they do not', async ({ page }) => {
  await put(page, question('match', match()))
  await answer(page, { ...all.match, c2: '4' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('You chose “Builds proteins” for two lines. Choose another for one of them.')
  await answer(page, { c3: '4' })
  await expect(error(page)).toHaveText('You chose “Builds proteins” for 3 lines. Choose another for 2 of them.')
  await page.locator('ubc-question').evaluate((el) => el.setAttribute('shared', ''))
  await settle(page)
  await expect(error(page)).toHaveCount(0)
  expect(await send(page)).toBe(1)
})

const wrongMark = (answer = '<small data-answer="4">The answer is Secret.</small>') => `<small data-mark="wrong">Not right.</small> ${answer}`
const marked = (result = '<p data-mark="partly">Partly right. 1 of 4 lines is right.</p>') =>
  `${result}${match(cell, jobs, 'c', [wrongMark(), '<small data-mark="right">Right.</small>', wrongMark(''), wrongMark('')]).replaceAll('value="1"', 'value="1" selected')}`

test('a mark or data-answer in an open question closes it and warns', async ({ page }) => {
  for (const body of [marked() + '<div data-explains="question">Secret too</div>', match(cell, jobs, 'c', ['<small data-answer="4">The answer is Secret.</small>'])]) {
    const said = listen(page)
    await put(page, question('match', body))
    await expect(page.locator('fieldset')).toHaveAttribute('disabled')
    await expect(page.locator('ubc-question')).not.toContainText(/Secret|right/i, { useInnerText: true })
    expect(said.filter((each) => each.includes('still open'))).toHaveLength(1)
    // A copy does not show it either.
    await page.evaluate(() => { const old = document.querySelector('ubc-question')!; old.replaceWith(old.cloneNode(true)) })
    await settle(page)
    await expect(face(page)).toHaveCount(1)
    await expect(page.locator('ubc-question')).not.toContainText(/Secret|right/i, { useInnerText: true })
    page.removeAllListeners('console')
  }
})

test('sent with no marks: the page shows the answer and no result', async ({ page }) => {
  for (const kind of kinds) {
    await put(page, question(kind, inside[kind]))
    await page.evaluate((values) => {
      for (const [name, value] of Object.entries(values)) document.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value = value
      document.querySelector('fieldset')!.disabled = true
    }, all[kind])
    await settle(page)
    await expect(page.locator('ubc-question [data-mark]')).toHaveCount(0)
    await expect(face(page)).not.toContainText(/right|answer/i)
    const expected = { order: 'Evaporation Condensation Precipitation Runoff', match: 'Ribosome Builds proteins Nucleus Stores the DNA', blank: 'people buy less coffee, and the demand for tea rises.', number: '3,98 × 10⁻¹⁹ km' }[kind]
    const words = (await face(page).innerText()).replace(/\b\d\b(?=\s*[A-Z])/g, '').replace(/\s+/g, ' ')
    expect(words, kind).toContain(expected)
    await expect(page.locator('ubc-question select:visible, ubc-question input:visible')).toHaveCount(0)
  }
  // Nobody answered.
  await put(page, question('match', match(), 'required', 'disabled'))
  await expect(face(page).getByText('No answer')).toHaveCount(4)
})

test('marks and right answers show beside each part, in words', async ({ page }) => {
  await put(page, question('match', marked(), '', 'disabled'))
  const rows = face(page).getByRole('listitem')
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(0)).toContainText(/Ribosome\s*Stores the DNA\s*Not right\.\s*The answer is Secret\./)
  await expect(rows.nth(1)).toContainText(/Nucleus\s*Stores the DNA\s*Right\./)
  await expect(page.locator('ubc-question').getByText('Partly right. 1 of 4 lines is right.')).toBeVisible()

  await put(page, question('order', '<p data-mark="wrong">Not right.</p>' + order(water, 'w', ['<small data-mark="wrong">Not right.</small> <small data-answer="2">Its place is 2.</small>']).replace('<option value="1">', '<option value="1" selected>'), '', 'disabled'))
  await expect(face(page).getByRole('listitem').first()).toContainText(/1\s*Condensation\s*Not right\.\s*Its place is 2\./)

  await put(page, question('number', '<p data-mark="partly">Partly right.</p><p><input name="m" aria-label="Your number" value="3.2"> <small data-mark="right">Right.</small> <input name="u" aria-label="Unit" value="m"> <small data-mark="wrong">Not right.</small> <small data-answer="km">The answer is km.</small></p>', '', 'disabled'))
  await expect(face(page).getByRole('listitem').nth(0)).toContainText(/Your number:\s*Right\./)
  await expect(face(page).getByRole('listitem').nth(1)).toContainText(/Unit:\s*Not right\.\s*The answer is km\./)
  await expect(face(page).getByText('The answer is km.')).toHaveCount(1)
  // Words can stand between a field and its mark.
  await put(page, question('number', '<p data-mark="wrong">Not right.</p><p>$ <input name="m" aria-label="Your number" value="36"> each <small data-mark="wrong">Not right.</small></p>', '', 'disabled'))
  await expect(face(page).locator('p')).toHaveText('$ 36 each')
  await expect(face(page).getByRole('listitem')).toHaveText('Not right.')
  // The space before a mark goes with it.
  await put(page, question('blank', '<p>People buy <input name="b" value="tea" aria-label="Blank"> <small data-mark="right">Right.</small> <small data-answer="tea">The answer is tea.</small>, not coffee.</p>', '', 'disabled'))
  await expect(face(page).locator('p')).toHaveText('People buy tea, not coffee.')
})

test('a result that comes later is said once, or gets the focus', async ({ page }) => {
  const shut = async (html: string) => {
    await page.evaluate((html) => { document.querySelector('ubc-question')!.innerHTML = html }, `<fieldset disabled>${legend}${html}</fieldset>`)
    await settle(page)
  }
  await put(page, question('match', match()))
  await page.evaluate(() => {
    const log: string[] = []
    Object.assign(window, { log })
    const part = document.querySelector('ubc-question')!.shadowRoot!.querySelector('[role="status"]')!
    new MutationObserver(() => { if (part.textContent) log.push(part.textContent) }).observe(part, { childList: true, characterData: true, subtree: true })
  })
  const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log)
  await page.getByRole('button', { name: 'Send' }).focus()
  await shut(marked())
  await expect.poll(log).toEqual(['Partly right. 1 of 4 lines is right.'])
  await expect(page.getByRole('button', { name: 'Send' })).toBeFocused()
  await page.locator('ubc-question').evaluate((el) => el.setAttribute('required', 'required'))
  await page.waitForTimeout(300)
  expect(await log()).toHaveLength(1)

  // The person is in the question.
  await put(page, question('match', match()))
  await send(page) // the focus goes into the question
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
  await shut(marked())
  await expect(page.locator('ubc-question p[data-mark]')).toBeFocused()

  // An exam has no result. The focus stays in the question.
  await put(page, question('match', match()))
  await send(page)
  await shut(match())
  await expect(face(page)).toBeFocused()

  // A page that opens with its result says nothing.
  await put(page, '')
  await page.evaluate((html) => {
    Object.defineProperty(document, 'readyState', { value: 'interactive', configurable: true })
    document.querySelector('form')!.innerHTML = html
  }, question('match', marked(), '', 'disabled'))
  await extrasReady(page)
  await page.waitForTimeout(300)
  await expect(face(page)).toHaveCount(1)
  await expect(page.locator('ubc-question [role="status"]')).toHaveText('')
})

test('Back, a reload and reset show what the fields hold', async ({ page }) => {
  await put(page, question('order', order()))
  // A browser that opens an old page writes the values with no event, and then sends pageshow.
  await page.evaluate((values) => {
    for (const [name, value] of Object.entries(values)) document.querySelector<HTMLSelectElement>(`[name="${name}"]`)!.value = value
    dispatchEvent(new PageTransitionEvent('pageshow'))
  }, all.order)
  await settle(page)
  expect(await send(page)).toBe(1)
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  expect(await send(page)).toBe(1)
  await expect(error(page)).toHaveText('Put all 4 lines in order. 4 are left.')
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await expect(error(page)).toHaveCount(0)
  await expect(face(page)).toHaveCount(1)
})

test('a clone has one face, and no old error', async ({ page }) => {
  await put(page, question('match', match()))
  await send(page)
  await expect(error(page)).toHaveCount(1)
  await page.evaluate(() => {
    const form = document.createElement('form')
    form.id = 'copy'
    form.append(document.querySelector('ubc-question')!.cloneNode(true))
    document.querySelector('main')!.append(form)
  })
  await settle(page)
  const copy = page.locator('#copy ubc-question')
  await expect(copy.locator('.ubc-face')).toHaveCount(1)
  await expect(copy.locator('.ubc-error')).toHaveCount(0)
  // A snapshot of the HTML, as a history of HTMX keeps, goes back into the same element.
  await page.evaluate(() => { const el = document.querySelector('ubc-question')!; el.innerHTML = String(el.innerHTML) })
  await settle(page)
  await expect(page.locator('form:not(#copy) .ubc-face')).toHaveCount(1)
  await answer(page, { c1: '2' })
  expect(await posts(page)).toEqual(['c1=2', 'c2=', 'c3=', 'c4='])
})

test('what a look adds, moves and hides is gone in a copy', async ({ page }) => {
  await put(page, '')
  const html = await page.evaluate(async () => {
    const { readQuestion, restore } = await import('/src/question/model.ts' as string) as typeof import('../src/question/model.ts')
    const host = document.createElement('div')
    host.innerHTML = '<fieldset><legend>Q</legend><p>Hier, j’<input name="a" aria-label="Blank"> des <input name="b"> pommes.</p></fieldset>'
    const before = host.innerHTML
    const question = readQuestion(host, 'blank', false, { warn() {}, say() {}, refit() {}, error: () => undefined })!
    const wrap = question.own(document.createElement('span')), button = question.own(document.createElement('button')), group = question.own(document.createElement('span'))
    group.innerHTML = '<input type="radio" name="look" form="">'
    question.parts[0]!.field.replaceWith(wrap)
    wrap.append(question.parts[0]!.field, button)
    question.source.append(group)
    question.hide(question.source)
    const isHidden = question.source.hidden
    const copy = host.cloneNode(true) as HTMLElement
    restore(copy)
    return { before, isHidden, after: copy.innerHTML }
  })
  expect(html.isHidden).toBe(true)
  expect(html.after).toBe(html.before)
})

test('new HTML inside keeps the element working and the focus in it', async ({ page }) => {
  await put(page, question('match', match()))
  await answer(page, { c1: '4' })
  await send(page)
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
  await page.evaluate((html) => { document.querySelector('fieldset')!.innerHTML = html }, `${legend}${match(['Vacuole', 'Lysosome'], jobs, 'n')}`)
  await settle(page)
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
  await expect(face(page)).toHaveCount(1)
  await send(page)
  await expect(error(page)).toHaveText('Choose an answer for each line. 2 are left.')
  await answer(page, { n1: '1', n2: '2' })
  expect(await send(page)).toBe(1)
  // A morph can take away only what we made.
  await page.evaluate(() => document.querySelector('.ubc-face')!.remove())
  await settle(page)
  await expect(face(page)).toHaveCount(1)
  // A person who is somewhere else stays there.
  await page.getByRole('button', { name: 'Send' }).focus()
  await page.evaluate((html) => { document.querySelector('fieldset')!.innerHTML = html }, `${legend}${match()}`)
  await settle(page)
  await expect(page.getByRole('button', { name: 'Send' })).toBeFocused()
})

/** Reads a question with the model alone, and gives what the looks get. */
const read = (page: Page, kind: string, html: string) => page.evaluate(async ([kind, html]) => {
  const { readQuestion } = await import('/src/question/model.ts' as string) as typeof import('../src/question/model.ts')
  const host = document.createElement('div')
  host.innerHTML = html!
  document.body.append(host)
  const warned: string[] = [], events: string[] = []
  const question = readQuestion(host, kind as 'match', false, { warn: (words) => warned.push(words), say() {}, refit() {}, error: () => undefined })
  const show = (nodes: Node[]) => { const box = document.createElement('i'); box.append(...nodes); return box.innerHTML }
  const parts = question?.parts.map((part) => ({ name: part.name, server: [part.mark, part.answer].map((each) => each?.textContent), words: show(part.words()), choices: part.choices.map((each) => [each.value, each.name, show(each.words())]) }))
  for (const type of ['input', 'change']) host.addEventListener(type, ({ target }) => events.push(`${type} ${(target as HTMLInputElement).name}`))
  const state = () => ({ placed: question?.placed().map(({ name }) => name), left: question?.left().length })
  const before = state()
  for (let turn = 0; turn < 2; turn++) question?.set(new Map(question.parts.slice(0, 2).map((part, i) => [part, `${2 - i}`]))) // the second time, nothing changes
  const after = state()
  host.remove()
  return { warned, parts, events, before, after, source: question?.source.localName }
}, [kind, html] as const)

test('the looks get the lines, the places, and one event for each field that changed', async ({ page }) => {
  await put(page, '')
  const { warned, parts, events, before, after, source } = await read(page, 'order', `<fieldset>${legend}${order()}</fieldset>`)
  expect(warned).toEqual([])
  expect(source).toBe('ol')
  expect(parts!.map(({ name }) => name)).toEqual(water)
  expect(before).toEqual({ placed: [], left: 4 })
  expect(after).toEqual({ placed: ['Runoff', 'Condensation'], left: 2 })
  expect(events).toEqual(['input w1', 'change w1', 'input w2', 'change w2'])
  const typed = await read(page, 'blank', `<fieldset>${legend}${blank}</fieldset>`)
  expect(typed.parts!.map(({ name, words, choices }) => [name, words, choices.length])).toEqual([['Blank 1 of 2', '', 3], ['Blank 2 of 2', '', 0]])
})

test('the looks get a mark and an answer, but not those that the element hid', async ({ page }) => {
  await put(page, '')
  const html = `<fieldset disabled>${legend}${match(cell, jobs, 'c', [wrongMark(), wrongMark().replaceAll('<small', '<small hidden')])}</fieldset>`
  const { parts } = await read(page, 'match', html)
  expect(parts!.map(({ server }) => server)).toEqual([['Not right.', 'The answer is Secret.'], [undefined, undefined], [undefined, undefined], [undefined, undefined]])
})

test('a wrong field that nobody sees does not keep the focus from the question', async ({ page }) => {
  await put(page, '<div hidden><input name="gone" required></div>' + question('order', order()))
  await hideFields(page)
  await send(page)
  expect(await asked(page)).toEqual(['w1'])
})

test('the app hears the fields of the page, and not a field that a look makes', async ({ page }) => {
  await put(page, question('blank', blank))
  const heard = await page.evaluate(() => {
    const heard: string[] = []
    for (const type of ['input', 'change']) document.addEventListener(type, ({ target }) => heard.push(`${type} ${(target as HTMLInputElement).name}`))
    const box = document.createElement('input')
    box.setAttribute('form', '')
    box.name = 'look'
    document.querySelector('.ubc-face')!.append(box)
    for (const field of [box, document.querySelector('[name="p2"]')!]) for (const type of ['input', 'change']) field.dispatchEvent(new Event(type, { bubbles: true }))
    return { heard, posts: [...new FormData(document.querySelector('form')!).keys()] }
  })
  expect(heard).toEqual({ heard: ['input p2', 'change p2'], posts: ['p1', 'p2'] })
})

test('data-partners pairs by data-value, not by place', async ({ page }) => {
  const graphs = ['Graph A', 'Graph B'].map((name, i) => `<li data-name="${name}"><label for="g${i}"><svg id="s${i}" viewBox="0 0 9 9" role="img" aria-label="A curve"></svg></label> <select id="g${i}" name="g${i}">${options(['y = x squared', 'y = sin x'])}</select></li>`).join('')
  const html = `<ul>${graphs}</ul><ul data-partners><li data-value="2"><math id="m"><mi>sin</mi></math></li><li data-value="1"><math><mi>square</mi></math></li></ul>`
  await put(page, question('match', html))
  await expect(page.locator('[data-partners]')).toBeHidden()
  const { parts, warned } = await read(page, 'match', `<fieldset>${legend}${html}</fieldset>`)
  expect(warned).toEqual([])
  expect(parts!.map(({ name }) => name)).toEqual(['Graph A', 'Graph B'])
  expect(parts![0]!.words).not.toContain('id=')
  expect(parts![0]!.choices).toEqual([['1', 'y = x squared', '<math><mi>square</mi></math>'], ['2', 'y = sin x', '<math><mi>sin</mi></math>']])
})

test('a line with a picture has the name of data-name, and one with neither warns', async ({ page }) => {
  await put(page, '')
  const svg = '<svg viewBox="0 0 9 9"><title>The secret</title></svg>'
  const { parts, warned } = await read(page, 'match', `<fieldset>${legend}${match([svg, '<math><mi>x</mi></math>', 'Energy <math><mi>E</mi></math>'], jobs).replace('<li>', '<li data-name="Graph A">')}</fieldset>`)
  expect(parts!.map(({ name }) => name)).toEqual(['Graph A', 'Line 2', 'Energy E'])
  expect(warned).toHaveLength(1)
  expect(warned[0]).toContain('data-name')
})

test('an unknown kind or layout warns once, and the form still works', async ({ page }) => {
  for (const [more, body] of [['kind="puzzle"', match()], ['', match()], ['kind="match" layout="constructor"', match()]] as const) {
    const said = listen(page)
    await put(page, `<ubc-question ${more}><fieldset>${legend}${body}</fieldset></ubc-question>`)
    await page.evaluate(() => { document.querySelector('ubc-question')!.append(document.createElement('p')) })
    await settle(page)
    expect(said, more).toHaveLength(1)
    await answer(page, all.match)
    expect(await posts(page)).toHaveLength(4)
    expect(await send(page)).toBe(1)
    await expect(face(page)).toHaveCount(more.includes('layout') ? 1 : 0)
    page.removeAllListeners('console')
  }
  const said = listen(page)
  await put(page, question('order', '<p>No fields</p>'))
  expect(said).toHaveLength(1)
})

test('one class of an app wins over the styles of a look', async ({ page }) => {
  await put(page, question('match', match(), '', 'disabled'))
  const row = face(page).getByRole('listitem').first()
  expect(await row.evaluate((el) => getComputedStyle(el).display)).toBe('flex')
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.plain li { display: block }')
    document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets]
    document.querySelector('ubc-question')!.className = 'plain'
  })
  expect(await row.evaluate((el) => getComputedStyle(el).display)).toBe('block')
})

test('hostile words show as words', async ({ page }) => {
  const said = listen(page)
  await page.setViewportSize({ width: 320, height: 640 })
  const attack = '&lt;img src=x onerror=alert(1)&gt;', long = 'x'.repeat(2000), arabic = 'ما هو الجواب؟'
  const words = [attack, long, arabic]
  await put(page, question('match', match(words, words)))
  await answer(page, { c1: '1', c2: '1', c3: '2' })
  await send(page)
  await expect(error(page)).toHaveText('You chose “<img src=x onerror=alert(1)>” for two lines. Choose another for one of them.')
  await answer(page, { c1: '3', c2: '2', c3: '2' })
  await send(page)
  expect((await error(page).textContent())!.length).toBeLessThan(140)
  await answer(page, { c1: '1', c2: '3' })
  await page.evaluate(() => { document.querySelector('fieldset')!.disabled = true })
  await settle(page)
  await expect(face(page)).toContainText('<img src=x onerror=alert(1)>')
  await expect(face(page)).toContainText(arabic)
  await expect(page.locator('img')).toHaveCount(0)
  expect(await sideways(page)).toBe(0)
  expect(said).toEqual([])
})

test('drawing does not cause drawing', async ({ page }) => {
  await put(page, question('match', match()))
  await page.evaluate(() => {
    const kind = customElements.get('ubc-question')!.prototype as { render(): void }
    const { render } = kind
    Object.assign(window, { renders: 0 })
    kind.render = function () { (window as unknown as { renders: number }).renders++; render.call(this) }
  })
  const count = async (what: () => Promise<unknown>) => {
    await page.evaluate(() => { Object.assign(window, { renders: 0 }) })
    await what()
    await page.waitForTimeout(1000)
    return page.evaluate(() => (window as unknown as { renders: number }).renders)
  }
  for (const [kind, layout] of [['order', 'turns'], ['match', 'lines'], ['blank', 'lines'], ['match', 'pieces'], ['number', 'turns']] as const) {
    const renders = await count(() => page.evaluate((html) => { document.querySelector('form')!.innerHTML = html }, question(kind, inside[kind], `required layout="${layout}"`) + '<button>Send</button>'))
    expect(renders, `${kind}, ${layout}`).toBeGreaterThan(0)
    expect(renders, `${kind}, ${layout}`).toBeLessThanOrEqual(2)
  }
  expect(await count(() => send(page))).toBeLessThanOrEqual(2)
})
