import { expect, test, type Page } from '@playwright/test'
import { askAgain } from '../src/question/model.ts'
import { extrasReady, open } from './open.ts'
import { background, listen, settle, sideways } from './pages.ts'

// The shared part of ubc-question. Each look has a file of tests of its own, so these tests hold for all looks.
type Texts = readonly string[]
const options = (list: Texts, first = 'Choose') =>
  `<option value="">${first}</option>` + list.map((text, i) => `<option value="${i + 1}">${text}</option>`).join('')
const water = ['Condensation', 'Runoff', 'Evaporation', 'Precipitation']
const jobs = ['Stores the DNA', 'Releases energy from sugar', 'Breaks down waste', 'Builds proteins', 'Captures light']
const cell = ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion']

/** One line. `more` stands after the field, as a mark does. */
const line = (name: string, words: string, list: Texts, first?: string, more = '') =>
  `<li><label for="${name}">${words}</label> <select id="${name}" name="${name}">${options(list, first)}</select>${more}</li>`
const order = (lines: Texts = water, name = 'w', more: Texts = []) =>
  `<ol>${lines
    .map((words, i) =>
      line(
        `${name}${i + 1}`,
        words,
        lines.map((_, n) => `${n + 1}`),
        'Place',
        more[i],
      ),
    )
    .join('')}</ol>`
const match = (lines: Texts = cell, partners: Texts = jobs, name = 'c', more: Texts = []) =>
  `<ul>${lines.map((words, i) => line(`${name}${i + 1}`, words, partners, undefined, more[i])).join('')}</ul>`
const blank = `<p>When the price of coffee rises, people buy <select name="p1" aria-label="Blank 1 of 2">${options(['the same amount of', 'less', 'more'])}</select> coffee, and the demand for tea <input name="p2" aria-label="Blank 2 of 2" autocomplete="off">.</p>`
const number = `<p><input name="m" aria-label="Your number" inputmode="decimal" autocomplete="off"> <select name="m-unit" aria-label="Unit">${options(['cm', 'm', 'km'], 'Unit')}</select></p>`
const inside = { order: order(), match: match(), blank, number }
type Kind = keyof typeof inside
const kinds = Object.keys(inside) as Kind[]

const legend = '<legend><h2>The question</h2></legend>'
const question = (kind: string, body: string, more = 'required', shut = '') =>
  `<ubc-question kind="${kind}" ${more}><fieldset ${shut}>${legend}${body}</fieldset></ubc-question>`
const inForm = (body: string) =>
  `<h1>Quiz</h1><form>${body}<button>Send</button> <button type="reset">Start again</button></form>`

/** Puts HTML in a blank page, as an app does. `sent` counts the forms that the browser sends. */
const put = async (page: Page, html: string, script = true) => {
  await open(page, 'examples/app/smallest.html', { script })
  await page.evaluate((html) => {
    document.body.innerHTML = `<main>${html}</main>`
    Object.assign(window, { sent: 0 })
    document.addEventListener('submit', (event) => {
      event.preventDefault()
      ;(window as unknown as { sent: number }).sent++
    })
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
  // Firefox shows a message of its own below a wrong field, and it takes a press that falls on it. A person who types closes it, and `answer` does not.
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement).blur()
  })
  await page.getByRole('button', { name: 'Send' }).click()
  await settle(page)
  return page.evaluate(() => (window as unknown as { sent: number }).sent)
}
const error = (page: Page) => page.locator('ubc-question .ubc-error')
const face = (page: Page) => page.locator('ubc-question .ubc-face')
const posts = (page: Page) =>
  page.evaluate(() => [...new FormData(document.querySelector('form')!)].map(([name, value]) => `${name}=${value}`))
const all: Record<Kind, Record<string, string>> = {
  order: { w1: '2', w2: '4', w3: '1', w4: '3' },
  match: { c1: '4', c2: '1', c3: '5', c4: '2' },
  blank: { p1: '2', p2: ' rises ' },
  number: { m: '3,98 × 10⁻¹⁹', 'm-unit': '3' },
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

  await put(
    page,
    question('number', '<p><input name="m" aria-label="Your number"> <input name="u" aria-label="Unit"></p>'),
  )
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

/** Notes the kind of each question when the focus comes to a control in its face. A look hides the fields. When it leaves them in sight, as the
 * stand-in does, this hides them, and a button in the face stands for each one. */
const hideFields = (page: Page) =>
  page.evaluate(() => {
    const asked: (string | null)[] = []
    Object.assign(window, { asked })
    for (const field of document.querySelectorAll<HTMLSelectElement>('ubc-question select')) {
      if (!field.checkVisibility()) continue
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: field.name })
      field.closest('ubc-question')!.querySelector('.ubc-face')!.append(button)
      field.focus = () => button.focus({ preventScroll: true })
    }
    for (const list of document.querySelectorAll<HTMLElement>('ubc-question :is(ol, ul):has(select)'))
      list.hidden = true
    document.addEventListener('focusin', ({ target }) => {
      if ((target as Element).closest('.ubc-face'))
        asked.push((target as Element).closest('ubc-question')!.getAttribute('kind'))
    })
  })
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: string[] }).asked)

test('a hidden field stops the form, and the look shows the first part of the first wrong question', async ({
  page,
}) => {
  const said = listen(page)
  await put(
    page,
    question('match', match()) + question('order', order()) + '<label>Name <input name="who" required></label>',
  )
  await hideFields(page)
  await answer(page, { c1: '4' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText([
    'Choose an answer for each line. 3 are left.',
    'Put all 4 lines in order. 4 are left.',
  ])
  expect(await asked(page)).toEqual(['match'])
  expect(said, 'Chrome writes here when it cannot show its message').toEqual([])
  // Again, when the error shows already.
  await send(page)
  expect(await asked(page)).toEqual(['match', 'match'])
  // Enter in a field sends the form too.
  await page.locator('[name="who"]').focus()
  await answer(page, all.match)
  await page.locator('[name="who"]').fill('Ada')
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await asked(page)).toEqual(['match', 'match', 'order'])
})

test('a field of the page that is wrong before the question gets the focus, and a script that only checks moves nothing', async ({
  page,
}) => {
  await put(page, '<label>Name <input name="who" required></label>' + question('order', order()))
  await hideFields(page)
  await send(page)
  await expect(page.locator('[name="who"]')).toBeFocused()
  expect(await asked(page)).toEqual([])
  await page.evaluate(() => {
    const form = document.querySelector('form')!
    form.addEventListener('input', () => form.checkValidity())
  })
  await page.locator('[name="who"]').pressSequentially('Ada')
  await settle(page)
  expect(await asked(page)).toEqual([])
  await expect(page.locator('[name="who"]')).toBeFocused()
})

test('the words for an unclear number use the digits that the person typed', () => {
  const both = {
    '12,500': ['12500', '12.5'],
    '1,000': ['1000', '1'],
    '3,142': ['3142', '3.142'],
    '-1,000': ['-1000', '-1'],
    '1,602 × 10⁻¹⁹': ['1602 × 10⁻¹⁹', '1.602 × 10⁻¹⁹'],
  }
  for (const [typed, [whole, decimal]] of Object.entries(both))
    expect(askAgain(typed)).toBe(`Do you mean ${whole} or ${decimal}? Write it without a comma.`)
})

test('a number that is unclear or not a number stops the form', async ({ page }) => {
  await put(page, question('number', number, ''))
  const wrong = {
    '1,000': 'Do you mean 1000 or 1? Write it without a comma.',
    '12,500': 'Do you mean 12500 or 12.5? Write it without a comma.',
    '3,142': 'Do you mean 3142 or 3.142? Write it without a comma.',
    '-1,000': 'Do you mean -1000 or -1? Write it without a comma.',
    '1,602 × 10⁻¹⁹': 'Do you mean 1602 × 10⁻¹⁹ or 1.602 × 10⁻¹⁹? Write it without a comma.',
    five: 'Write only the number.',
    '5 km': 'Write only the number.',
  }
  for (const [typed, words] of Object.entries(wrong)) {
    await answer(page, { m: typed, 'm-unit': '3' })
    expect(await send(page), typed).toBe(0)
    await expect(error(page), typed).toHaveText(words)
    expect(await posts(page)).toEqual([`m=${typed}`, 'm-unit=3'])
  }
  // Typed, as a person does. Firefox shows a message of its own below a wrong field, and closes it only for a real key. After a value from
  // a script it stays, over the button that moved up, and takes the press.
  await page.locator('[name="m"]').selectText()
  await page.keyboard.type('12500')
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

const wrongMark = (answer = '<small data-answer="4">The answer is Secret.</small>') =>
  `<small data-mark="wrong">Not right.</small> ${answer}`
const marked = (result = '<p data-mark="partly">Partly right. 1 of 4 lines is right.</p>') =>
  `${result}${match(cell, jobs, 'c', [wrongMark(), '<small data-mark="right">Right.</small>', wrongMark(''), wrongMark('')]).replaceAll('value="1"', 'value="1" selected')}`

test('a mark or data-answer in an open question closes it and warns', async ({ page }) => {
  for (const body of [
    match() + '<div data-explains="question">Secret</div>',
    match() + '<p hidden data-mark="right">Secret</p>',
    match() + '<p data-explains="question" hidden>Secret</p>',
    match(cell, jobs, 'c', ['<small data-answer="4" hidden>Secret</small>']),
    marked() + '<div data-explains="question">Secret too</div>',
    match(cell, jobs, 'c', ['<small data-answer="4">The answer is Secret.</small>']),
  ]) {
    const said = listen(page)
    await put(page, question('match', body))
    await expect(page.locator('fieldset')).toHaveAttribute('disabled')
    await expect(page.locator('ubc-question')).not.toContainText(/Secret|right/i, { useInnerText: true })
    expect(said.filter((each) => each.includes('still open'))).toHaveLength(1)
    // A copy does not show it either.
    await page.evaluate(() => {
      const old = document.querySelector('ubc-question')!
      old.replaceWith(old.cloneNode(true))
    })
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
      for (const [name, value] of Object.entries(values))
        document.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value = value
      document.querySelector('fieldset')!.disabled = true
    }, all[kind])
    await settle(page)
    await expect(page.locator('ubc-question [data-mark]')).toHaveCount(0)
    await expect(face(page)).not.toContainText(/right|answer/i)
    const expected = {
      order: 'Evaporation Condensation Precipitation Runoff',
      match: 'Ribosome Builds proteins Nucleus Stores the DNA',
      blank: 'people buy less coffee, and the demand for tea rises.',
      number: '3,98 × 10⁻¹⁹ km',
    }[kind]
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
  await expect(page.locator('ubc-question p[data-mark]')).toHaveText('Partly right. 1 of 4 lines is right.')
  await expect(page.locator('ubc-question p[data-mark]')).toBeVisible()

  await put(
    page,
    question(
      'order',
      '<p data-mark="wrong">Not right.</p>' +
        order(water, 'w', [
          '<small data-mark="wrong">Not right.</small> <small data-answer="2">Its place is 2.</small>',
        ]).replace('<option value="1">', '<option value="1" selected>'),
      '',
      'disabled',
    ),
  )
  await expect(face(page).getByRole('listitem').first()).toContainText(
    /1\s*Condensation\s*Not right\.\s*Its place is 2\./,
  )

  await put(
    page,
    question(
      'number',
      '<p data-mark="partly">Partly right.</p><p><input name="m" aria-label="Your number" value="3.2"> <small data-mark="right">Right.</small> <input name="u" aria-label="Unit" value="m"> <small data-mark="wrong">Not right.</small> <small data-answer="km">The answer is km.</small></p>',
      '',
      'disabled',
    ),
  )
  await expect(face(page).getByRole('listitem').nth(0)).toContainText(/Your number:\s*Right\./)
  await expect(face(page).getByRole('listitem').nth(1)).toContainText(/Unit:\s*Not right\.\s*The answer is km\./)
  await expect(face(page).getByText('The answer is km.')).toHaveCount(1)
  // Words can stand between a field and its mark.
  await put(
    page,
    question(
      'number',
      '<p data-mark="wrong">Not right.</p><p>$ <input name="m" aria-label="Your number" value="36"> each <small data-mark="wrong">Not right.</small></p>',
      '',
      'disabled',
    ),
  )
  await expect(face(page).locator('p')).toHaveText('$ 36 each')
  await expect(face(page).getByRole('listitem')).toHaveText('Not right.')
  // The space before a mark goes with it.
  await put(
    page,
    question(
      'blank',
      '<p>People buy <input name="b" value="tea" aria-label="Blank"> <small data-mark="right">Right.</small> <small data-answer="tea">The answer is tea.</small>, not coffee.</p>',
      '',
      'disabled',
    ),
  )
  await expect(face(page).locator('p')).toHaveText('People buy tea, not coffee.')
})

test('a result that comes later is said once, or gets the focus', async ({ page }) => {
  const shut = async (html: string) => {
    await page.evaluate((html) => {
      document.querySelector('ubc-question')!.innerHTML = html
    }, `<fieldset disabled>${legend}${html}</fieldset>`)
    await settle(page)
  }
  await put(page, question('match', match()))
  await page.evaluate(() => {
    const log: string[] = []
    Object.assign(window, { log })
    const part = document.querySelector('ubc-question')!.shadowRoot!.querySelector('[role="status"]')!
    new MutationObserver(() => {
      if (part.textContent) log.push(part.textContent)
    }).observe(part, { childList: true, characterData: true, subtree: true })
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
  await page.evaluate(
    (html) => {
      Object.defineProperty(document, 'readyState', { value: 'interactive', configurable: true })
      document.querySelector('form')!.innerHTML = html
    },
    question('match', marked(), '', 'disabled'),
  )
  await extrasReady(page)
  await page.waitForTimeout(300)
  await expect(face(page)).toHaveCount(1)
  await expect(page.locator('ubc-question [role="status"]')).toHaveText('')
})

test('Back, a reload and reset show what the fields hold', async ({ page }) => {
  await put(page, question('order', order()))
  // A browser that opens an old page writes the values with no event, and then sends pageshow.
  await page.evaluate((values) => {
    for (const [name, value] of Object.entries(values))
      document.querySelector<HTMLSelectElement>(`[name="${name}"]`)!.value = value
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
  await page.evaluate(() => {
    const el = document.querySelector('ubc-question')!
    el.innerHTML = String(el.innerHTML)
  })
  await settle(page)
  await expect(page.locator('form:not(#copy) .ubc-face')).toHaveCount(1)
  await answer(page, { c1: '2' })
  expect(await posts(page)).toEqual(['c1=2', 'c2=', 'c3=', 'c4='])
})

test('what a look adds, moves and hides is gone in a copy', async ({ page }) => {
  await put(page, '')
  const html = await page.evaluate(async () => {
    const { readQuestion, restore } = (await import(
      '/src/question/model.ts' as string
    )) as typeof import('../src/question/model.ts')
    const host = document.createElement('div')
    host.innerHTML =
      '<fieldset><legend>Q</legend><p>Hier, j’<input name="a" aria-label="Blank"> des <input name="b"> pommes.</p></fieldset>'
    const before = host.innerHTML
    const question = readQuestion(host, 'blank', false, { warn() {}, say() {}, refit() {}, error: () => undefined })!
    const wrap = question.own(document.createElement('span')),
      button = question.own(document.createElement('button')),
      group = question.own(document.createElement('span'))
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
  await page.evaluate(
    (html) => {
      document.querySelector('fieldset')!.innerHTML = html
    },
    `${legend}${match(['Vacuole', 'Lysosome'], jobs, 'n')}`,
  )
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
  await page.evaluate((html) => {
    document.querySelector('fieldset')!.innerHTML = html
  }, `${legend}${match()}`)
  await settle(page)
  await expect(page.getByRole('button', { name: 'Send' })).toBeFocused()
})

/** Reads a question with the model alone, and gives what the looks get. */
const read = (page: Page, kind: string, html: string) =>
  page.evaluate(
    async ([kind, html]) => {
      const { readQuestion } = (await import(
        '/src/question/model.ts' as string
      )) as typeof import('../src/question/model.ts')
      const host = document.createElement('div')
      host.innerHTML = html!
      document.body.append(host)
      const warned: string[] = [],
        events: string[] = []
      const question = readQuestion(host, kind as 'match', false, {
        warn: (words) => warned.push(words),
        say() {},
        refit() {},
        error: () => undefined,
      })
      const show = (nodes: Node[]) => {
        const box = document.createElement('i')
        box.append(...nodes)
        return box.innerHTML
      }
      const parts = question?.parts.map((part) => ({
        name: part.name,
        server: [part.mark, part.answer].map((each) => each?.textContent),
        words: show(part.words()),
        choices: part.choices.map((each) => [each.value, each.name, show(each.words())]),
      }))
      for (const type of ['input', 'change'])
        host.addEventListener(type, ({ target }) => events.push(`${type} ${(target as HTMLInputElement).name}`))
      const state = () => ({ placed: question?.placed().map(({ name }) => name), left: question?.left().length })
      const before = state()
      for (let turn = 0; turn < 2; turn++)
        question?.set(new Map(question.parts.slice(0, 2).map((part, i) => [part, `${2 - i}`]))) // the second time, nothing changes
      const after = state()
      host.remove()
      return { warned, parts, events, before, after, source: question?.source.localName }
    },
    [kind, html] as const,
  )

test('the looks get the lines, the places, and one event for each field that changed', async ({ page }) => {
  await put(page, '')
  const { warned, parts, events, before, after, source } = await read(
    page,
    'order',
    `<fieldset>${legend}${order()}</fieldset>`,
  )
  expect(warned).toEqual([])
  expect(source).toBe('ol')
  expect(parts!.map(({ name }) => name)).toEqual(water)
  expect(before).toEqual({ placed: [], left: 4 })
  expect(after).toEqual({ placed: ['Runoff', 'Condensation'], left: 2 })
  expect(events).toEqual(['input w1', 'change w1', 'input w2', 'change w2'])
  const typed = await read(page, 'blank', `<fieldset>${legend}${blank}</fieldset>`)
  expect(typed.parts!.map(({ name, words, choices }) => [name, words, choices.length])).toEqual([
    ['Blank 1 of 2', '', 3],
    ['Blank 2 of 2', '', 0],
  ])
})

test('the looks get a mark and an answer, but not those that the element hid', async ({ page }) => {
  await put(page, '')
  const html = `<fieldset disabled>${legend}${match(cell, jobs, 'c', [wrongMark(), wrongMark().replaceAll('<small', '<small hidden')])}</fieldset>`
  const { parts } = await read(page, 'match', html)
  expect(parts!.map(({ server }) => server)).toEqual([
    ['Not right.', 'The answer is Secret.'],
    [undefined, undefined],
    [undefined, undefined],
    [undefined, undefined],
  ])
})

test('a wrong field that nobody sees does not keep the focus from the question', async ({ page }) => {
  await put(page, '<div hidden><input name="gone" required></div>' + question('order', order()))
  await hideFields(page)
  await send(page)
  expect(await asked(page)).toEqual(['order'])
})

test('the app hears the fields of the page, and not a field that a look makes', async ({ page }) => {
  await put(page, question('blank', blank))
  const heard = await page.evaluate(() => {
    const heard: string[] = []
    for (const type of ['input', 'change'])
      document.addEventListener(type, ({ target }) => heard.push(`${type} ${(target as HTMLInputElement).name}`))
    const box = document.createElement('input')
    box.setAttribute('form', '')
    box.name = 'look'
    document.querySelector('.ubc-face')!.append(box)
    for (const field of [box, document.querySelector('[name="p2"]')!])
      for (const type of ['input', 'change']) field.dispatchEvent(new Event(type, { bubbles: true }))
    return { heard, posts: [...new FormData(document.querySelector('form')!).keys()] }
  })
  expect(heard).toEqual({ heard: ['input p2', 'change p2'], posts: ['p1', 'p2'] })
})

test('data-partners pairs by data-value, not by place', async ({ page }) => {
  const graphs = ['Graph A', 'Graph B']
    .map(
      (name, i) =>
        `<li data-name="${name}"><label for="g${i}"><svg id="s${i}" viewBox="0 0 9 9" role="img" aria-label="A curve"></svg></label> <select id="g${i}" name="g${i}">${options(['y = x squared', 'y = sin x'])}</select></li>`,
    )
    .join('')
  const html = `<ul>${graphs}</ul><ul data-partners><li data-value="2"><math id="m"><mi>sin</mi></math></li><li data-value="1"><math><mi>square</mi></math></li></ul>`
  await put(page, question('match', html))
  await expect(page.locator('[data-partners]')).toBeHidden()
  const { parts, warned } = await read(page, 'match', `<fieldset>${legend}${html}</fieldset>`)
  expect(warned).toEqual([])
  expect(parts!.map(({ name }) => name)).toEqual(['Graph A', 'Graph B'])
  expect(parts![0]!.words).not.toContain('id="s0"')
  expect(parts![0]!.choices).toEqual([
    ['1', 'y = x squared', '<math><mi>square</mi></math>'],
    ['2', 'y = sin x', expect.stringMatching(/^<math id="m-ubc-\d+"><mi>sin<\/mi><\/math>$/)],
  ])
})

test('a line with a picture has the name of data-name, and one with neither warns', async ({ page }) => {
  await put(page, '')
  const svg = '<svg viewBox="0 0 9 9"><title>The secret</title></svg>'
  const { parts, warned } = await read(
    page,
    'match',
    `<fieldset>${legend}${match([svg, '<math><mi>x</mi></math>', 'Energy <math><mi>E</mi></math>'], jobs).replace('<li>', '<li data-name="Graph A">')}</fieldset>`,
  )
  expect(parts!.map(({ name }) => name)).toEqual(['Graph A', 'Line 2', 'Energy E'])
  expect(warned).toHaveLength(1)
  expect(warned[0]).toContain('data-name')
})

test('an unknown kind or layout warns once, and the form still works', async ({ page }) => {
  for (const [more, body] of [
    ['kind="puzzle"', match()],
    ['', match()],
    ['kind="match" layout="constructor"', match()],
  ] as const) {
    const said = listen(page)
    await put(page, `<ubc-question ${more}><fieldset>${legend}${body}</fieldset></ubc-question>`)
    await page.evaluate(() => {
      document.querySelector('ubc-question')!.append(document.createElement('p'))
    })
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
  expect(await row.evaluate((el) => getComputedStyle(el).display), 'the look has a rule for it').not.toBe('list-item')
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.plain li { display: table }')
    document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets]
    document.querySelector('ubc-question')!.className = 'plain'
  })
  expect(await row.evaluate((el) => getComputedStyle(el).display)).toBe('table')
})

test('hostile words show as words', async ({ page }) => {
  const said = listen(page)
  await page.setViewportSize({ width: 320, height: 640 })
  const attack = '&lt;img src=x onerror=alert(1)&gt;',
    long = 'x'.repeat(2000),
    arabic = 'ما هو الجواب؟'
  const words = [attack, long, arabic]
  await put(page, question('match', match(words, words)))
  await answer(page, { c1: '1', c2: '1', c3: '2' })
  await send(page)
  await expect(error(page)).toHaveText(
    'You chose “<img src=x onerror=alert(1)>” for two lines. Choose another for one of them.',
  )
  await answer(page, { c1: '3', c2: '2', c3: '2' })
  await send(page)
  expect((await error(page).textContent())!.length).toBeLessThan(140)
  await answer(page, { c1: '1', c2: '3' })
  await page.evaluate(() => {
    document.querySelector('fieldset')!.disabled = true
  })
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
    kind.render = function () {
      ;(window as unknown as { renders: number }).renders++
      render.call(this)
    }
  })
  const count = async (what: () => Promise<unknown>) => {
    await page.evaluate(() => {
      Object.assign(window, { renders: 0 })
    })
    await what()
    await page.waitForTimeout(1000)
    return page.evaluate(() => (window as unknown as { renders: number }).renders)
  }
  for (const [kind, layout] of [
    ['order', 'turns'],
    ['match', 'lines'],
    ['blank', 'lines'],
    ['match', 'pieces'],
    ['number', 'turns'],
  ] as const) {
    const renders = await count(() =>
      page.evaluate(
        (html) => {
          document.querySelector('form')!.innerHTML = html
        },
        question(kind, inside[kind], `required layout="${layout}"`) + '<button>Send</button>',
      ),
    )
    expect(renders, `${kind}, ${layout}`).toBeGreaterThan(0)
    expect(renders, `${kind}, ${layout}`).toBeLessThanOrEqual(2)
  }
  expect(await count(() => send(page))).toBeLessThanOrEqual(2)
  // With the focus in the question, new HTML is drawn at once, and then one time more at most.
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
  expect(
    await count(() =>
      page.evaluate(() => {
        const set = document.querySelector('fieldset')!
        set.querySelector('.ubc-face')!.remove()
        set.innerHTML = String(set.innerHTML)
      }),
    ),
  ).toBeLessThanOrEqual(2)
})

/** Counts how often a look is asked to show a part, with the fields hidden, while an app checks its form at these events. */
const checksAt = async (page: Page, more: string, events: string[]) => {
  await put(page, question('order', order()) + more)
  await hideFields(page)
  await page.evaluate((events) => {
    const form = document.querySelector('form')!
    for (const type of events)
      form.addEventListener(type, () => {
        form.checkValidity()
      })
  }, events)
}

test('a script that checks the form never moves the focus, whatever the person does', async ({ page }) => {
  await checksAt(
    page,
    '<textarea aria-label="Notes"></textarea><div contenteditable="true" role="textbox" aria-label="Rich">Words</div><input name="who" aria-label="Who"><input type="checkbox" aria-label="Yes"><button type="button" class="add">Add</button>',
    ['input', 'focusout', 'keyup', 'click'],
  )
  for (const name of ['Notes', 'Rich', 'Who']) {
    const box = page.getByRole('textbox', { name })
    await box.click()
    await page.keyboard.type('Ice')
    if (name !== 'Who') await page.keyboard.press('Enter')
    await page.keyboard.press('Control+b')
    await settle(page)
    await expect(box).toBeFocused()
  }
  await page.getByRole('checkbox').check()
  await settle(page)
  expect(await asked(page)).toEqual([])
  // At load, with the focus nowhere.
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement).blur()
    document.querySelector('form')!.checkValidity()
  })
  await settle(page)
  expect(await asked(page)).toEqual([])
  // A press on a control of a look is a part of the answer, also when it changes no field yet.
  for (const name of ['Pick', 'Open']) {
    await page.evaluate((name) => {
      const button = Object.assign(document.createElement('button'), { type: 'button', textContent: name })
      if (name === 'Pick')
        button.addEventListener('click', () => {
          document.querySelector('[name="w1"]')!.dispatchEvent(new Event('input', { bubbles: true }))
        })
      document.querySelector('.ubc-face')!.append(button)
    }, name)
    const button = page.getByRole('button', { name, exact: true })
    await button.click()
    await settle(page)
    const now = await page.evaluate(() => document.activeElement!.textContent) // Safari does not focus a button that a person presses
    expect([name, await page.evaluate(() => document.body.textContent)]).toContain(now)
    await button.focus()
    await page.keyboard.press('Enter')
    await settle(page)
    await expect(button).toBeFocused()
  }
})

test('the focus moves when a person sends the form in any way', async ({ page }) => {
  await checksAt(page, '<textarea aria-label="Notes"></textarea><button type="button" class="own">Go on</button>', [])
  await page.evaluate(() => {
    const form = document.querySelector('form')!
    document.querySelector('.own')!.addEventListener('click', () => form.requestSubmit())
    document.querySelector('textarea')!.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && event.ctrlKey) form.requestSubmit()
    })
  })
  await page.getByRole('button', { name: 'Go on' }).click()
  await settle(page)
  expect(await asked(page)).toEqual(['order'])
  // Not for a key in a textarea: the browser does not say if the app sends the form there, or only checks it.
  await page.locator('textarea').focus()
  await page.keyboard.press('Control+Enter')
  await settle(page)
  expect(await asked(page)).toEqual(['order'])
  await expect(error(page)).toHaveCount(1)
  // Enter in a field that changed, in a form with no button that sends.
  await put(page, question('order', order()) + '<input name="who" aria-label="Who">')
  await hideFields(page)
  await page.evaluate(() => document.querySelectorAll('form > button').forEach((each) => each.remove()))
  await page.getByRole('textbox', { name: 'Who' }).fill('Ada')
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await asked(page)).toEqual(['order'])
})

test('a button that sends can be inside the question', async ({ page }) => {
  await put(page, question('order', `${order()}<button class="in">Check</button>`))
  await hideFields(page)
  await page.getByRole('button', { name: 'Check' }).click()
  await settle(page)
  expect(await asked(page)).toEqual(['order'])
})

test('a question that nobody sees does not keep the focus from one that a person sees', async ({ page }) => {
  await put(page, `<div hidden>${question('match', match())}</div>${question('order', order())}`)
  await hideFields(page)
  await send(page)
  expect(await asked(page)).toEqual(['order'])
})

test('the part that needs an answer comes into view, also far below the question', async ({ page }) => {
  await put(page, question('order', order()))
  await hideFields(page)
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.ubc-face { padding-block-start: 2000px }')
    document.adoptedStyleSheets.push(sheet)
    document.querySelector('form')!.prepend(document.querySelector('form > button')!) // it is at the top, so the page is there
  })
  await send(page)
  await expect(page.locator('.ubc-face :focus')).toHaveCount(1)
  await expect(page.locator('.ubc-face :focus')).toBeInViewport()
})

test('the look has its styles in another root, and after the app writes a new list of sheets', async ({ page }) => {
  await put(page, question('match', match(), '', 'disabled'))
  const display = () =>
    page.evaluate(() => {
      const el =
        document.querySelector('ubc-question') ??
        document.querySelector('.host')!.shadowRoot!.querySelector('ubc-question')!
      return getComputedStyle(el.querySelector('.ubc-rows > li')!).display
    })
  const before = await display()
  expect(before).not.toBe('list-item')
  await page.evaluate(() => {
    document.adoptedStyleSheets = []
    document.querySelector('ubc-question')!.append(document.createElement('p'))
  })
  await settle(page)
  expect(await display()).toBe(before)
  await page.evaluate(() => {
    const host = Object.assign(document.createElement('div'), { className: 'host' })
    document.body.append(host)
    host.attachShadow({ mode: 'open' }).append(document.querySelector('ubc-question')!)
  })
  await settle(page)
  expect(await display()).toBe(before)
})

test('a copied picture has ids of its own, and its gradient, clip, link and name still work', async ({ page }) => {
  const svg = `<svg viewBox="0 0 9 9" role="img" aria-labelledby="t"><title id="t">Rain</title><defs><linearGradient id="g"><stop stop-color="red"/></linearGradient><clipPath id="c"><rect width="9" height="9"/></clipPath><path id="p" d="M0 0H9"/></defs>
    <rect width="9" height="9" fill="url(#g)" clip-path="url('#c')"/><use href="#p"/><a href="#elsewhere"></a></svg>`
  await put(page, question('match', match([svg, 'Snow']).replace('<li>', '<li data-name="Rain">'), '', 'disabled'))
  const found = await page.evaluate(() => {
    const ids = [...document.querySelectorAll('ubc-question [id]')].map(({ id }) => id)
    const copy = document.querySelector('.ubc-face svg')!
    const has = (value: string | null) => {
      const id = /#([^'")]+)/.exec(value!)?.[1] ?? value!
      return copy.contains(document.getElementById(id))
    }
    return {
      twice: ids.filter((id, i) => ids.indexOf(id) !== i),
      points: [
        has(copy.querySelector('rect[fill]')!.getAttribute('fill')),
        has(copy.querySelector('[clip-path]')!.getAttribute('clip-path')),
        has(copy.querySelector('use')!.getAttribute('href')),
        has(copy.getAttribute('aria-labelledby')),
      ],
      other: copy.querySelector('a')!.getAttribute('href'),
    }
  })
  expect(found).toEqual({ twice: [], points: [true, true, true, true], other: '#elsewhere' })
})

test('words that a script changes in place show, and so does a new mark', async ({ page }) => {
  await put(page, question('match', marked(), '', 'disabled'))
  await page.evaluate(() => {
    document.querySelector('label')!.firstChild!.nodeValue = 'Vacuole'
  })
  await settle(page)
  await expect(face(page).getByRole('listitem').first()).toContainText('Vacuole')
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('li [data-mark]')!.dataset.mark = 'partly'
  })
  await settle(page)
  await expect(face(page).locator('[data-mark]').first()).toHaveAttribute('data-mark', 'partly')
  await page.evaluate(() => {
    document.querySelector<HTMLElement>('[data-answer]')!.dataset.answer = '2'
  })
  await settle(page)
  await expect(face(page).locator('[data-answer]').first()).toHaveAttribute('data-answer', '2')
})

test('a mark belongs to its line, also before the field', async ({ page }) => {
  await put(page, '')
  const lines = ['Nucleus', 'Ribosome']
    .map((words, i) => `<li><small data-mark="wrong">Mark ${i + 1}</small> ${line(`c${i}`, words, jobs).slice(4)}`)
    .join('')
  const { parts } = await read(page, 'match', `<fieldset disabled>${legend}<ul>${lines}</ul></fieldset>`)
  expect(parts!.map(({ server }) => server[0])).toEqual(['Mark 1', 'Mark 2'])
})

test('a unit can stand before its number', async ({ page }) => {
  const money = `<p><select name="u" aria-label="Currency">${options(['CAD', 'USD'], 'Unit')}</select> <input name="n" aria-label="Your number"></p>`
  await put(page, question('number', money))
  await answer(page, { u: '1', n: '116' })
  expect(await send(page)).toBe(1)
  await answer(page, { n: '1,000' })
  await send(page)
  await expect(error(page)).toHaveText('Do you mean 1000 or 1? Write it without a comma.')
  await answer(page, { u: '', n: '' })
  await expect(error(page)).toHaveText('Choose a unit.')
  await answer(page, { u: '1', n: '116' })
  await page.evaluate(() => {
    document.querySelector('fieldset')!.disabled = true
  })
  await settle(page)
  await expect(face(page)).toHaveText('CAD 116')
  const { parts } = await read(
    page,
    'number',
    `<fieldset>${legend}${money.replace(/ aria-label="[^"]*"/g, '')}</fieldset>`,
  )
  expect(
    parts!.map(({ name }) => name),
    'the number is always the first part',
  ).toEqual(['Your number', 'Unit'])
})

test('a fieldset around the question closes it at once, and opens it again', async ({ page }) => {
  await put(page, `<fieldset id="all">${question('match', match())}</fieldset>`)
  const all = (isShut: boolean) =>
    page.evaluate((isShut) => {
      document.querySelector<HTMLFieldSetElement>('#all')!.disabled = isShut
    }, isShut)
  await all(true)
  await settle(page)
  await expect(face(page).getByText('No answer')).toHaveCount(4)
  await all(false)
  await settle(page)
  await expect(face(page).getByText('No answer')).toHaveCount(0)
})

test('a disabled field does not count', async ({ page }) => {
  await put(page, question('match', match().replace('<select id="c1"', '<select disabled id="c1"')))
  await answer(page, { c2: '1', c3: '5' })
  expect(await send(page)).toBe(0)
  await expect(error(page)).toHaveText('Choose an answer for each line. 1 is left.')
  await answer(page, { c4: '2' })
  expect(await send(page)).toBe(1)
})

test('reset makes a new look, also when the answer is the same', async ({ page }) => {
  await put(page, question('order', order()))
  await page.evaluate(() => {
    document.querySelector('.ubc-face')!.id = 'old'
  })
  await page.getByRole('button', { name: 'Start again' }).click()
  await settle(page)
  await expect(face(page)).toHaveCount(1)
  await expect(page.locator('#old')).toHaveCount(0)
})

test('a result that the app takes away is not said any more', async ({ page }) => {
  await put(page, question('match', marked(), '', 'disabled'))
  const status = page.locator('ubc-question [role="status"]')
  await page.evaluate(() => {
    document.querySelector('fieldset > p')!.textContent = 'Right.'
  })
  await expect(status).toHaveText('Right.')
  await page.evaluate(() => {
    document.querySelector('fieldset > p')!.remove()
  })
  await settle(page)
  expect(await status.textContent()).toBe('')
})

test('new HTML does not take the focus back to a question that the person left', async ({ page }) => {
  await put(page, question('match', match()))
  await send(page)
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
  await page.getByRole('button', { name: 'Send' }).focus()
  await page.evaluate(() => {
    ;(document.activeElement as HTMLElement).blur()
  })
  await page.evaluate((html) => {
    document.querySelector('fieldset')!.innerHTML = html
  }, `${legend}${match()}`)
  await settle(page)
  await expect(page.locator(':focus')).toHaveCount(0)
})

test('a stage hears when the size can change', async ({ page }) => {
  await put(page, question('match', match()))
  await page.evaluate(() => {
    Object.assign(window, { refits: 0 })
    document.addEventListener('ubc-refit', () => {
      ;(window as unknown as { refits: number }).refits++
    })
  })
  await answer(page, { c1: '1' })
  expect(await page.evaluate(() => (window as unknown as { refits: number }).refits)).toBeGreaterThan(0)
})

test('a kind that has no look of its own takes the look that is the same', async ({ page }) => {
  for (const [kind, body, look] of [
    ['number', number, 'turns'],
    ['blank', blank, 'lines'],
    ['blank', `<p><select name="b" aria-label="Blank">${options(['less'])}</select></p>`, 'pieces'],
    ['match', match(), 'pieces'],
  ] as const) {
    await put(page, question(kind, body, 'layout="pieces"'))
    await expect(page.locator('ubc-question')).toHaveAttribute('data-look', look)
  }
})

test('a hidden field and a checkbox of the app are not parts of the answer', async ({ page }) => {
  await put(page, '')
  const { parts } = await read(
    page,
    'blank',
    `<fieldset>${legend}<p><input type="hidden" name="key" value="1"><input name="b" aria-label="Blank"> <input type="checkbox" name="sure"></p></fieldset>`,
  )
  expect(parts!.map(({ name }) => name)).toEqual(['Blank'])
})

test('words keep their language in a copy, and two fields in one line warn', async ({ page }) => {
  await put(page, '')
  const html = `<fieldset>${legend}${match(['Eau', 'Water']).replace('<label for="c1">', '<label for="c1" lang="fr">')}</fieldset>`
  const { parts, warned } = await read(page, 'match', html)
  expect(parts!.slice(0, 2).map(({ words }) => words)).toEqual(['<span lang="fr">Eau</span>', 'Water'])
  expect(warned).toEqual([])
  expect(
    (await read(page, 'match', html.replace('</select></li>', '</select><input name="more"></li>'))).warned[0],
  ).toContain('two fields')
})

test('the focus comes back after new HTML, also when a look moved it from one control to another', async ({ page }) => {
  await put(page, question('match', match()))
  await page.evaluate(() => {
    for (const name of ['One', 'Two'])
      document
        .querySelector('.ubc-face')!
        .append(Object.assign(document.createElement('button'), { type: 'button', textContent: name }))
  })
  await page.getByRole('button', { name: 'One' }).focus()
  await page.getByRole('button', { name: 'Two' }).evaluate((el: HTMLElement) => el.focus()) // as a look does for an arrow key
  await settle(page)
  await page.evaluate((html) => {
    document.querySelector('fieldset')!.innerHTML = html
  }, `${legend}${match()}`)
  await settle(page)
  await expect(page.locator('ubc-question :focus')).toHaveCount(1)
})

test('a marked blank has the shape of its mark, its colour and a line in the sentence, and is heard once', async ({
  page,
}) => {
  const marks = ['right', 'partly', 'wrong']
  const sentence = (isMarked: boolean) =>
    `<p>We buy ${marks.map((mark, i) => `<input name="b${i}" value="${mark} word" aria-label="Blank ${i + 1}">${isMarked ? ` <small data-mark="${mark}">Mark ${i}.</small>` : ''}`).join(', ')}, and <input name="none" aria-label="Blank 4">${isMarked ? ' <small data-mark="wrong">Mark 3.</small>' : ''}.</p>`
  await put(page, question('blank', sentence(true), '', 'disabled'))
  const words = face(page).locator('p [data-mark]')
  expect(
    await words.evaluateAll((all) => all.map((each) => [(each as HTMLElement).dataset.mark, each.textContent])),
  ).toEqual([...marks.map((mark) => [mark, `${mark} word`]), ['wrong', 'No answer']])
  expect(await words.evaluateAll((all) => all.map((each) => getComputedStyle(each).borderBlockEndWidth))).toEqual(
    Array(4).fill('2px'),
  )
  await expect(face(page).locator('p')).toHaveText('We buy right word, partly word, wrong word, and No answer.')
  for (const i of [0, 1, 2, 3])
    expect((await face(page).textContent())!.split(`Mark ${i}.`), 'heard once').toHaveLength(2)

  // An exam: the sentence says nothing about a result.
  await put(page, question('blank', sentence(false), '', 'disabled'))
  await expect(face(page).locator('[data-mark]')).toHaveCount(0)
  expect(
    await face(page)
      .locator('p > *')
      .evaluateAll((all) => all.map((each) => getComputedStyle(each).borderBlockEndWidth)),
  ).toEqual(Array(4).fill('0px'))
})

test('new HTML brings the focus back to the same field, with the cursor at its place in the words', async ({
  page,
}) => {
  const body = `<p>We buy <input name="b1" aria-label="Blank 1 of 2" value="VALUE"> and <input name="b2" aria-label="Blank 2 of 2">.</p>`
  await put(page, question('blank', body.replace('VALUE', ''), 'required layout="lines"'))
  await page.locator('ubc-question input:visible').first().click()
  await page.keyboard.type('some')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Shift+ArrowLeft')
  await page.evaluate((html) => {
    document.querySelector('fieldset')!.innerHTML = html
  }, legend + body.replace('VALUE', 'some'))
  await settle(page)
  await page.keyboard.type('X') // over the letter that the person chose
  await settle(page)
  expect(await posts(page)).toEqual(['b1=soXe', 'b2='])
})

/** The field that has the focus, or for which a control in a face stands. */
const nowAt = (page: Page) =>
  page.evaluate(() => {
    const now = document.activeElement as HTMLInputElement
    return now.closest<HTMLElement>('.ubc-face [data-field]')?.dataset.field ?? now.name
  })

test('a control in a face says with data-field for which field it stands, and new HTML brings the focus back there', async ({
  page,
}) => {
  await put(page, question('match', match(), 'required layout="lines"'))
  await answer(page, { c3: '5' })
  await page.evaluate(() => {
    const part = document.createElement('div')
    part.dataset.field = 'c3'
    part.append(Object.assign(document.createElement('button'), { type: 'button', textContent: 'Change this' }))
    document.querySelector('.ubc-face')!.append(part)
  })
  await page.getByRole('button', { name: 'Change this' }).focus()
  await page.evaluate(
    (html) => {
      document.querySelector('fieldset')!.innerHTML = html
    },
    `${legend}${match()}`.replace(/(id="c3".*?value="5")/, '$1 selected'),
  )
  await settle(page)
  expect(await nowAt(page)).toBe('c3')
  expect(await posts(page)).toContain('c3=5')
})

test('the data-name of a line is not taken for the name of its field', async ({ page }) => {
  const html = match().replaceAll('<li>', '<li data-name="Graph A">')
  await put(page, question('match', html, 'required layout="lines"'))
  await page.locator('[name="c3"]').focus()
  await page.evaluate((html) => {
    document.querySelector('fieldset')!.innerHTML = html
  }, `${legend}${html}`)
  await settle(page)
  expect(await nowAt(page)).toBe('c3')
})

test('a script that checks the form at each key down moves nothing, in any kind of field', async ({ page }) => {
  for (const type of ['keydown', 'keypress']) {
    await checksAt(
      page,
      '<textarea aria-label="Notes"></textarea><div contenteditable="true" role="textbox" aria-label="Rich">Words</div>',
      [type],
    )
    for (const name of ['Notes', 'Rich']) {
      const box = page.getByRole('textbox', { name })
      await box.click()
      for (const key of ['a', 'Shift', 'Control', 'Meta', 'Control+b', 'Enter', 'Shift+Enter', 'Control+Enter']) {
        await page.keyboard.press(key)
        await settle(page)
        await expect(box, `${type}, ${name}, ${key}`).toBeFocused()
      }
    }
    expect(await asked(page)).toEqual([])
  }
})

test('a button of the app that writes an answer does not send the form', async ({ page }) => {
  await checksAt(page, '<button type="button">Fill in</button>', ['input'])
  await page.evaluate(() => {
    const button = [...document.querySelectorAll('button')].find((each) => each.textContent === 'Fill in')!
    button.addEventListener('click', () => {
      document.querySelector('[name="w2"]')!.dispatchEvent(new Event('input', { bubbles: true }))
    })
  })
  await page.getByRole('button', { name: 'Fill in' }).click()
  await settle(page)
  expect(await asked(page)).toEqual([])
})

/** All that a person can find of a secret: the text and the attributes of the element, with its face, and what a screen reader hears. */
const leaks = async (page: Page) => {
  const html = await page.locator('ubc-question').evaluate((el) => el.outerHTML)
  return [html, await page.locator('ubc-question').ariaSnapshot()].filter((each) => each.includes('Secret'))
}
const secrets = [
  '<small data-mark="wrong">Secret</small>',
  '<small data-answer="Secret">Secret</small>',
  '<span data-answer="Secret" aria-label="Secret" title="Secret"></span>',
  '<img data-answer="Secret" alt="Secret">',
  '<svg data-answer="Secret" width="50" height="20" aria-label="Secret"><title>Secret</title><text y="15">Secret</text></svg>',
  '<math data-answer="Secret"><mi>Secret</mi></math>',
  '<div data-explains="question">Secret</div>',
]

test('marks that come one after another in an open question are all empty, in HTML, SVG and MathML', async ({
  page,
}) => {
  await put(page, question('match', match()))
  const said = listen(page)
  for (const secret of secrets) {
    await page.evaluate((html) => {
      document.querySelector('#c1')!.insertAdjacentHTML('afterend', html)
    }, secret)
    await settle(page)
    expect(await leaks(page), secret).toEqual([])
  }
  expect(said.filter((each) => each.includes('still open'))).toHaveLength(1)
  // The app writes new words in one of them.
  await page.evaluate(() => {
    document.querySelector('ubc-question [data-mark]')!.textContent = 'Secret'
  })
  await settle(page)
  expect(await leaks(page)).toEqual([])
  // Lines that arrive later, as in a page that streams.
  await page.evaluate(
    (html) => {
      document.querySelector('ubc-question ul')!.insertAdjacentHTML('beforeend', html)
    },
    line('c9', 'Vacuole', jobs, undefined, secrets[1]),
  )
  await settle(page)
  expect(await leaks(page)).toEqual([])
  await expect(face(page)).toContainText('Vacuole')
  // The page sends another fieldset, with the result.
  await page.evaluate((html) => {
    document.querySelector('ubc-question')!.innerHTML = html
  }, `<fieldset disabled>${legend}${marked()}</fieldset>`)
  await settle(page)
  await expect(face(page)).toContainText('The answer is Secret.')
})

test('a hidden mark is not heard through aria-describedby', async ({ page }) => {
  await put(
    page,
    question('match', `${match()}<p id="result" data-mark="wrong" hidden>Secret</p>`).replace(
      '<fieldset',
      '<fieldset aria-describedby="result"',
    ),
  )
  await expect(page.locator('fieldset')).toHaveAccessibleDescription('')
  expect(await leaks(page)).toEqual([])
})

test('a mark on a whole line takes no words and no field of the question away', async ({ page }) => {
  await put(page, question('match', match().replace('<li>', '<li data-mark="wrong">')))
  await expect(page.locator('fieldset')).toHaveAttribute('disabled')
  await expect(face(page)).toContainText('Ribosome')
  await expect(page.locator('ubc-question [data-mark]')).toHaveCount(0)
  await expect(page.locator('ubc-question select')).toHaveCount(4)
})

test('a question that the app opens again asks again, and gets its result later in the same fieldset', async ({
  page,
}) => {
  const small = '<small data-mark="right">Right.</small>'
  const script = (steps: string[]) => async () => {
    for (const step of steps) {
      await page.evaluate(
        ([step, small]) => {
          const set = document.querySelector('fieldset')!
          if (step === 'open') set.disabled = false
          if (step === 'close') set.disabled = true
          if (step === 'take away')
            document.querySelectorAll('ubc-question small:not(.ubc-face *)').forEach((each) => each.remove())
          if (step === 'mark') document.querySelector('#c1')!.insertAdjacentHTML('afterend', small!)
        },
        [step, small] as const,
      )
      await settle(page)
    }
  }
  for (const shut of ['', 'disabled']) // it showed a mark while it was open, or it had its result
    for (const steps of [
      ['take away', 'open'],
      ['open', 'take away'],
    ]) {
      await put(
        page,
        question('match', match(cell, jobs, 'c', ['<small data-answer="4">Secret</small>']), 'required', shut),
      )
      await expect(page.locator('fieldset')).toHaveAttribute('disabled')
      await script(steps.slice(0, 1))()
      if (steps[0] === 'open') expect(await leaks(page), 'the old answer goes').toEqual([])
      await script(steps.slice(1))()
      const name = `${shut || 'open'}, ${steps}`
      expect(await page.locator('ubc-question select:enabled').count(), name).toBe(4)
      await answer(page, all.match)
      expect(await posts(page), name).toHaveLength(4)
      await script(['close', 'mark'])()
      await expect(face(page), name).toContainText('Right.')
    }
  // A new mark in a question that the app opened again is a mistake as the first one was.
  await script(['open', 'take away', 'mark'])()
  await expect(page.locator('fieldset')).toHaveAttribute('disabled')
  await expect(face(page)).not.toContainText('Right.')
})

test('with no fieldset around them, the fields close one by one', async ({ page }) => {
  await put(page, `<ubc-question kind="match">${match(cell, jobs, 'c', [secrets[1]!])}</ubc-question>`)
  expect(await leaks(page)).toEqual([])
  await expect(page.locator('ubc-question select:enabled')).toHaveCount(0)
})

test('after a leak the element is quiet, also in a page that nobody sees', async ({ page }) => {
  await put(page, question('match', match(cell, jobs, 'c', secrets.slice(0, 3))))
  const records = () =>
    page.evaluate(async () => {
      let count = 0
      const watcher = new MutationObserver((all) => {
        count += all.length
      })
      watcher.observe(document.querySelector('ubc-question')!, {
        subtree: true,
        childList: true,
        attributes: true,
        characterData: true,
      })
      await new Promise((done) => setTimeout(done, 500))
      watcher.disconnect()
      return count
    })
  expect(await records()).toBe(0)
  await background(page, true)
  await page.evaluate(() => {
    document.querySelector('#c2')!.insertAdjacentHTML('afterend', '<small data-answer="2">Secret</small>')
  })
  expect(
    await Promise.race([
      page.evaluate(() => new Promise((done) => setTimeout(() => done('alive'), 100))),
      new Promise((done) => setTimeout(() => done('frozen'), 5000)),
    ]),
  ).toBe('alive')
  expect(await leaks(page)).toEqual([])
  expect(await records()).toBe(0)
})

test('a mark on a field, its label or an option takes no answer and no words away', async ({ page }) => {
  for (const [selector, name] of [
    ['#c1', 'data-mark'],
    ['label[for="c1"]', 'data-mark'],
    ['#c1 option[value="4"]', 'data-answer'],
    ['#c1 option[value="4"]', 'data-mark'],
  ] as const) {
    await put(page, question('match', match()))
    await answer(page, { c1: '4', c2: '1' })
    await page.evaluate(([selector, name]) => document.querySelector(selector!)!.setAttribute(name!, 'right'), [
      selector,
      name,
    ] as const)
    await settle(page)
    await expect(page.locator('fieldset')).toHaveAttribute('disabled')
    await expect(face(page), `${selector}, ${name}`).toContainText(/Ribosome\s*Builds proteins/)
    await expect(page.locator(`ubc-question [${name}]`)).toHaveCount(0)
  }
  await put(page, question('blank', '<p>Tea <input name="a" aria-label="A" value="mine" data-mark="wrong">.</p>'))
  await expect(face(page)).toContainText('Tea mine.')
})

test('a title or an aria-label that comes later on an empty mark goes too', async ({ page }) => {
  await put(page, question('match', match(cell, jobs, 'c', [secrets[1]!])))
  for (const name of ['title', 'aria-label']) {
    await page.evaluate(
      (name) => document.querySelector('ubc-question [data-answer]')!.setAttribute(name, 'Secret'),
      name,
    )
    await settle(page)
    expect(await leaks(page), name).toEqual([])
  }
})

test.describe('a page that lets a picture have styles of its own', () => {
  test.use({ bypassCSP: true })
  test('a copied picture keeps its words and its colours', async ({ page }) => {
    const svg =
      '<svg viewBox="0 0 9 9" width="40" role="img" aria-label="Path a to b"><defs><linearGradient id="a"><stop stop-color="red"/></linearGradient><path id="b" d="M0 0"/></defs><style>.k { fill: url(#a) } .a-b { stroke: #ab0000 }</style><rect class="k a-b" width="9" height="9"/></svg>'
    await put(page, question('match', match([svg, 'Snow']).replace('<li>', '<li data-name="Rain">'), '', 'disabled'))
    const found = await face(page)
      .locator('svg')
      .evaluate((copy) => {
        const { fill, stroke } = getComputedStyle(copy.querySelector('rect')!)
        return {
          label: copy.getAttribute('aria-label'),
          stroke,
          isOwn: copy.querySelector('linearGradient')!.id === /#([^")]+)/.exec(fill)?.[1],
        }
      })
    expect(found).toEqual({ label: 'Path a to b', stroke: 'rgb(171, 0, 0)', isOwn: true })
  })
})

test.describe('a page that lets a partner have styles of its own', () => {
  test.use({ bypassCSP: true })
  test('the hidden drawing of a partner takes no colour from its copy, and has its own again when the look goes', async ({
    page,
  }) => {
    const svg =
      '<svg viewBox="0 0 9 9" width="40" height="40"><defs><linearGradient id="g"><stop stop-color="red"/></linearGradient></defs><style>.k { fill: url(#g) }</style><rect class="k" width="9" height="9"/></svg>'
    const list = `<ul data-partners><li data-value="1">${svg}</li></ul>`
    const lines = match(['One', 'Two'], ['Red', 'Blue']).replace('<option value="1">', '<option value="1" selected>')
    const fill = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((rect) => {
          const id = /#([^")]+)/.exec(getComputedStyle(rect).fill)?.[1]
          return rect.closest('svg')!.querySelector('linearGradient')!.id === id
        })
    for (const body of [lines + list, list + lines]) {
      await put(page, question('match', body, 'shared', 'disabled'))
      expect(await fill('.ubc-face rect')).toBe(true)
      // It moves, so the browser makes its sheets again.
      await page.evaluate(() => document.querySelector('form')!.prepend(document.querySelector('ubc-question')!))
      await settle(page)
      expect(await fill('.ubc-face rect')).toBe(true)
      await page.evaluate(() => document.querySelector('ubc-question')!.removeAttribute('kind'))
      await settle(page)
      expect(await fill('[data-partners] rect')).toBe(true)
    }
  })
})

test('a marked blank inside a label or other words has its line too', async ({ page }) => {
  await put(
    page,
    question(
      'blank',
      '<p>Buy <label>tea <input name="a" value="one"></label> <small data-mark="right">Yes.</small>, <em><input name="b" value="two" aria-label="B"></em> <small data-mark="wrong">No.</small></p>',
      '',
      'disabled',
    ),
  )
  expect(
    await face(page)
      .locator('p [data-mark]')
      .evaluateAll((all) => all.map((each) => [each.textContent, getComputedStyle(each).borderBlockEndWidth])),
  ).toEqual([
    ['one', '2px'],
    ['two', '2px'],
  ])
})

test('the styles come back when the app writes a new list of sheets, with no press', async ({ page }) => {
  await put(page, question('match', match(), '', 'disabled'))
  const display = () =>
    face(page)
      .getByRole('listitem')
      .first()
      .evaluate((el) => getComputedStyle(el).display)
  const before = await display()
  await page.evaluate(() => {
    document.adoptedStyleSheets = []
  })
  await expect.poll(display).toBe(before)
})

for (const layout of ['turns', 'lines'])
  test(`no letter is lost while the app writes the HTML again and again, ${layout}`, async ({ page }) => {
    test.slow()
    const body =
      '<p>We buy <input name="b1" aria-label="Blank 1 of 2"> and <input name="b2" aria-label="Blank 2 of 2">.</p>'
    await put(page, question('blank', body, `layout="${layout}"`))
    await page.locator('ubc-question input:visible').first().click()
    await page.evaluate((html) => {
      const set = document.querySelector('fieldset')!
      Object.assign(window, {
        times: 0,
        clock: setInterval(() => {
          const [one, two] = ['b1', 'b2'].map((name) => set.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value)
          set.innerHTML = html
          set.querySelector('[name="b1"]')!.setAttribute('value', one!)
          set.querySelector('[name="b2"]')!.setAttribute('value', two!)
          ;(window as unknown as { times: number }).times++
        }, 50),
      })
    }, legend + body)
    const letters = Array.from({ length: 200 }, (_, i) => 'abcdefghijklmnopqrstuvwxyz'[i % 26]).join('')
    await page.keyboard.type(letters, { delay: 10 })
    expect(
      await page.evaluate(() => {
        const { times, clock } = window as unknown as { times: number; clock: number }
        clearInterval(clock)
        return times
      }),
    ).toBeGreaterThan(20)
    await settle(page)
    expect(await posts(page)).toEqual([`b1=${letters}`, 'b2='])
  })

test('each part has a key, also when fields have one name', async ({ page }) => {
  await put(page, '')
  const keys = (names: string[]) =>
    page.evaluate(async (names) => {
      const { readQuestion } = (await import(
        '/src/question/model.ts' as string
      )) as typeof import('../src/question/model.ts')
      const host = document.createElement('div')
      host.innerHTML = `<fieldset><p>${names.map((name) => `<input name="${name}" aria-label="Blank">`).join(' ')}</p></fieldset>`
      return readQuestion(host, 'blank', false, { warn() {}, say() {}, refit() {}, error: () => undefined })!.parts.map(
        ({ key }) => key,
      )
    }, names)
  expect(await keys(['a', 'b'])).toEqual(['a', 'b'])
  expect(await keys(['a[]', 'a[]', 'b', 'a[]'])).toEqual(['a[]', 'a[] 2', 'b', 'a[] 3'])
  expect(await keys(['', 'a', '']), 'with no name, the place').toEqual(['field 1', 'a', 'field 3'])
  expect(new Set(await keys(['', 'field 1', 'field 1', ''])).size).toBe(4)
  expect(await keys(['a[]', 'a[]', 'a[] 2', 'a[]']), 'a real name keeps its key').toEqual([
    'a[]',
    'a[] 3',
    'a[] 2',
    'a[] 4',
  ])
})

test('with fields of one name, new HTML brings the focus back to the same one', async ({ page }) => {
  const html = match().replace(/name="c\d"/g, 'name="c[]"')
  const now = () =>
    page.evaluate(() => {
      const at = document.activeElement!
      return (
        at.closest<HTMLElement>('[data-field]')?.dataset.field ??
        [...document.querySelectorAll('ubc-question ul select')].indexOf(at)
      )
    })
  const swap = async () => {
    await page.evaluate((html) => {
      document.querySelector('fieldset')!.innerHTML = html
    }, `${legend}${html}`)
    await settle(page)
  }
  await put(page, question('match', html, 'layout="lines"'))
  await page.locator('#c3').focus()
  await swap()
  expect([2, 'c[] 3']).toContain(await now())
  await swap() // the new field is known too
  expect([2, 'c[] 3']).toContain(await now())
  // A control of a look.
  await page.evaluate(() => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Change this' })
    button.dataset.field = 'c[] 2'
    document.querySelector('.ubc-face')!.append(button)
  })
  await page.getByRole('button', { name: 'Change this' }).focus()
  await swap()
  expect([1, 'c[] 2']).toContain(await now())
})
