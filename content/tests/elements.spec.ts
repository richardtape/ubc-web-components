import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { open } from './open.ts'

const { diagram, formula, molecule }: typeof Content = await import(new URL('./dist/index.js', import.meta.url).href)
type Drawn = HTMLElement & { source: string }

const three = `<p>In <ubc-formula>x^2</ubc-formula>.</p><ubc-molecule name="Ethanol">CCO</ubc-molecule><ubc-diagram name="Two steps">A--&gt;B</ubc-diagram>`
/** What the shadow root shows, as words. */
const inside = (page: Page, tag: string) =>
  page
    .locator(tag)
    .first()
    .evaluate((element) => element.shadowRoot!.textContent)
const drawings = (asked: string[]) => asked.filter((each) => /(formula|molecule|diagram)-/.test(each))

test('an element with one text draws in its shadow root, and leaves the text alone', async ({ page }) => {
  const { said } = await open(page, three)
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  await expect(page.locator('ubc-molecule svg')).toBeVisible()
  await expect(page.locator('ubc-formula math')).toBeVisible()
  expect(
    await page.locator('ubc-diagram').evaluate((element) => [element.childNodes.length, element.textContent]),
  ).toEqual([1, 'A-->B'])
  expect(said).toEqual([])
})

test('an element that holds a drawing loads no renderer, and shows it', async ({ page }) => {
  const { asked, said } = await open(
    page,
    `<p>${await formula('x^2')}</p>${await molecule('CCO', { name: 'Ethanol' })}${await diagram('A', { name: 'One step' })}`,
  )
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  await expect(page.locator('ubc-formula math')).toBeVisible()
  await page.waitForTimeout(100)
  expect(drawings(asked)).toEqual([])
  expect(said).toEqual([])
})

test('a raw < in a source makes a tag of the browser: the reader sees our message and the words, and the page stays', async ({
  page,
}) => {
  const { said, asked, errors } = await open(
    page,
    `<p>LT: <ubc-formula id="a">x<y + 1</ubc-formula> and more</p>
    <ubc-diagram id="d" name="Two steps">A<br>B</ubc-diagram>
    <ubc-formula id="b" block number="2.2">x<b + 1</ubc-formula><p>After it, <a href="#there">a link</a>.</p><h2 id="there">There</h2>`,
  )
  /** Our message in the shadow root, and then the words that the page shows in the element. */
  const words = (id: string) =>
    page
      .locator(id)
      .evaluate((each) =>
        `${each.shadowRoot!.querySelector('.ubc-equation, .ubc-problem')?.textContent} ${(each as HTMLElement).innerText}`
          .replace(/\s+/g, ' ')
          .trim(),
      )
  await expect(page.locator('#a')).toContainText('We could not read this maths:')
  expect(await words('#a')).toBe('We could not read this maths: x and more')
  expect(await words('#d')).toBe('We could not draw this diagram. It has a mistake. Here is what was written: A B')
  expect(await words('#b')).toContain(
    'Equation 2.2 We could not read this maths. It has a mistake. Here is what was written: x',
  )
  for (const [kind, tag] of [
    ['formula', 'y'],
    ['formula', 'b'],
    ['diagram', 'br'],
  ])
    expect(said.join('\n')).toContain(`<ubc-${kind}> holds <${tag}>. In its text, write &lt; for <.`)
  // The tag of the browser holds the rest of the page. That still works.
  await page.getByRole('link', { name: 'a link' }).click()
  expect(new URL(page.url()).hash).toBe('#there')
  expect(await page.locator('#there').evaluate((each) => getComputedStyle(each).fontFamily)).not.toContain('mono')
  expect(drawings(asked)).toEqual([])
  // A change in it says nothing again, and a good source draws.
  await page.evaluate(() => {
    Object.assign(window, { times: 0 })
    document.addEventListener('ubc-drawn', () => {
      ;(window as unknown as { times: number }).times++
    })
  })
  await page.locator('#there').evaluate((each) => {
    each.textContent = 'Here'
  })
  await page.waitForTimeout(100)
  expect(await page.evaluate(() => (window as unknown as { times: number }).times)).toBe(0)
  await page.locator('#a').evaluate((each) => {
    ;(each as Drawn).source = 'x < y'
  })
  await expect(page.locator('#a math')).toBeVisible()
  await expect(page.locator('#a .ubc-problem')).toHaveCount(0)
  expect(errors).toEqual([])
})

test('ten elements of one kind load it once', async ({ page }) => {
  const { asked } = await open(page, '<p><ubc-formula>x</ubc-formula></p>'.repeat(10))
  await expect(page.locator('ubc-formula math')).toHaveCount(10)
  expect(drawings(asked)).toHaveLength(1)
})

test('a page with no drawing loads nothing more', async ({ page }) => {
  const { asked } = await open(page, '<p>Words</p><ubc-formula></ubc-formula>')
  await page.waitForTimeout(100)
  expect(drawings(asked)).toEqual([])
})

test('a renderer that does not load leaves the source and a message', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">A--&gt;B</ubc-diagram>', { block: /diagram-/ })
  await expect(page.locator('ubc-diagram')).toContainText(
    'We could not draw this diagram. The part that draws it did not load. Here is what was written: A-->B',
  )
})

test('with the script blocked, a drawing of the server and its words are readable, and a source is too', async ({
  page,
}) => {
  await open(
    page,
    `<p>${await formula('x^2')}</p>${await diagram('A', { name: 'One step' })}<p><ubc-formula>y^2</ubc-formula></p>`,
    { script: false },
  )
  await expect(page.locator('math')).toBeVisible()
  await expect(page.locator('svg')).toBeVisible()
  await page.locator('summary').click()
  await expect(page.getByText('No person has checked it')).toBeVisible()
  await expect(page.locator('li')).toBeVisible()
  await expect(page.getByText('y^2')).toBeVisible()
})

test('the server and the browser make the same drawing', async ({ page }) => {
  await open(page, three)
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  const same = await page.evaluate(
    (html) => {
      const parsed = new DOMParser().parseFromString(html, 'text/html')
      return [...document.querySelectorAll('ubc-diagram')].map((element) =>
        element.shadowRoot!.innerHTML.includes(parsed.querySelector('ubc-diagram')!.innerHTML),
      )
    },
    await diagram('A-->B', { name: 'Two steps' }),
  )
  expect(same).toEqual([true])
})

test('maths of the server in a paragraph stays in the paragraph, also when it is wrong', async ({ page }) => {
  await open(
    page,
    `<p>a ${await formula('x', { block: true, describe: 'words' })} b ${await formula('!bad', { block: true })} c ${await formula('!bad')} d</p>`,
    { script: false },
  )
  expect(
    await page.locator('main').evaluate((main) => [main.children.length, main.children[0]!.childNodes.length]),
  ).toEqual([1, 7])
})

test('hostile source, name and description run nothing and ask for nothing', async ({ page }) => {
  const bad =
    '&lt;img src=http://evil.example/a onerror=window.ran=true&gt;&lt;/span&gt;&lt;script&gt;window.ran=true&lt;/script&gt;'
  const html = (tag: string, words: string) => `<${tag} name="${words}" describe="${words}">${words}</${tag}>`
  const { asked, said } = await open(
    page,
    `<ubc-formula describe="${bad}">${bad}</ubc-formula>${html('ubc-molecule', bad)}${html('ubc-diagram', bad)}<ubc-diagram name="n">!script</ubc-diagram>`,
  )
  await expect(page.locator('ubc-diagram').last()).toContainText('We could not draw')
  expect(await page.evaluate(() => 'ran' in window)).toBe(false)
  expect(await page.locator('img, main script').count()).toBe(0)
  expect(asked.join()).not.toContain('evil')
  expect(said.filter((each) => !each.includes('not safe to show'))).toEqual([])
})

test('source draws again, and only the last one shows', async ({ page }) => {
  await open(page, '<ubc-formula>x</ubc-formula>')
  await expect(page.locator('math')).toHaveText('x')
  await page.locator('ubc-formula').evaluate((element: Drawn) => {
    for (const each of ['a', 'b', 'c']) element.source = each
  })
  await expect(page.locator('math')).toHaveText('c')
  expect(await page.locator('ubc-formula').evaluate((element: Drawn) => [element.source, element.textContent])).toEqual(
    ['c', 'c'],
  )
})

test('source set before the script loads counts, and source on a drawing of the server replaces it', async ({
  page,
}) => {
  await open(page, await formula('old'))
  await page.evaluate(() => {
    const early = document.createElement('ubc-formula') as Drawn
    early.source = 'new'
    document.querySelector('main')!.append(early)
    ;(document.querySelector('ubc-formula') as Drawn).source = 'other'
  })
  await expect(page.locator('math')).toHaveText(['other', 'new'])
})

test('words that a framework changes in place draw again', async ({ page }) => {
  await open(page, '<ubc-formula>x</ubc-formula>')
  await expect(page.locator('math')).toHaveText('x')
  await page.locator('ubc-formula').evaluate((element) => {
    ;(element.firstChild as Text).data = 'y'
  })
  await expect(page.locator('math')).toHaveText('y')
})

test('the event says whether it is good, and a stage hears that the size is new', async ({ page }) => {
  await open(page, '<p>Words</p>', { block: /woff2/ }) // a font that comes sends one more
  const heard = await page.evaluate(async () => {
    const all: unknown[] = []
    document.addEventListener('ubc-refit', () => all.push('refit'))
    document.addEventListener('ubc-drawn', (event) => all.push((event as CustomEvent).detail))
    for (const source of ['x', '!bad']) {
      const element = Object.assign(document.createElement('ubc-formula'), { textContent: source })
      const drawn = new Promise((done) => element.addEventListener('ubc-refit', done))
      document.querySelector('main')!.append(element)
      await drawn
    }
    return all
  })
  expect(heard).toEqual([
    { ok: true },
    'refit',
    { ok: false, message: 'Line 2: a box has no closing bracket.' },
    'refit',
  ])
})

test('an attribute draws again', async ({ page }) => {
  await open(page, '<ubc-molecule name="One">C</ubc-molecule>')
  await expect(page.getByRole('img', { name: 'One' })).toBeVisible()
  await page.locator('ubc-molecule').evaluate((element) => element.setAttribute('name', 'Two'))
  await expect(page.getByRole('img', { name: 'Two' })).toBeVisible()
})

test('a list that a person opened stays open when the drawing changes', async ({ page }) => {
  await open(page, '<ubc-molecule name="One">C</ubc-molecule>')
  await page.locator('summary').click()
  await page.locator('ubc-molecule').evaluate((element: Drawn) => {
    element.source = 'CC'
  })
  await expect(page.locator('li')).toHaveText('CC')
  await expect(page.locator('li')).toBeVisible()
})

test('in a label, a button, a link or a stage a drawing is brief by itself, and warns', async ({ page }) => {
  const one = (tag: string, extra = '') => `<ubc-${tag} name="n" describe="d"${extra}>C</ubc-${tag}>`
  const { said } = await open(
    page,
    `<label><input type="radio"> ${one('molecule')}</label><button>${one('molecule')}</button><a href="#a">${one('molecule')}</a><label>${one('molecule', ' brief')}</label><ubc-stage>${one('diagram')}</ubc-stage>`,
  )
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  await expect(page.locator('ubc-molecule svg')).toHaveCount(4)
  expect(await page.locator('details').count()).toBe(0)
  expect(said.filter((each) => each.includes('write brief')).length).toBe(4)
})

test('a drawing in a label still chooses, by click and by keyboard', async ({ page }) => {
  await open(
    page,
    `<ubc-choice name="q"><fieldset><legend>Which?</legend>${['A', 'B'].map((n) => `<label><input type="radio" name="q" value="${n}"> <ubc-molecule brief name="Molecule ${n}" describe="d">!wide</ubc-molecule></label>`).join('')}</fieldset></ubc-choice>`,
  )
  await expect(page.locator('ubc-molecule svg')).toHaveCount(2)
  await page.locator('ubc-molecule').last().click()
  await expect(page.locator('input').last()).toBeChecked()
  await page.locator('input').last().focus() // a click in Safari does not give the focus
  await page.keyboard.press('ArrowUp')
  await expect(page.locator('input').first()).toBeChecked()
  expect(await page.locator('ubc-molecule [tabindex]').count()).toBe(0)
})

for (const from of ['server', 'browser'])
  test(`a wide drawing scrolls in its own box at 320 px, by keyboard too: ${from}`, async ({ page, browserName }) => {
    await page.setViewportSize({ width: 320, height: 600 })
    const body =
      from === 'server'
        ? (await formula('!wide', { block: true })) +
          (await diagram('!wide', { name: 'Wide' })) +
          (await diagram('A', { name: 'Small' }))
        : '<ubc-formula block>!wide</ubc-formula><ubc-diagram name="Wide">!wide</ubc-diagram><ubc-diagram name="Small">A</ubc-diagram>'
    await open(page, body)
    await expect(page.locator('.ubc-scroll')).toHaveCount(3)
    await expect(page.getByRole('region', { name: 'Equation' })).toHaveAttribute('tabindex', '0')
    await expect(page.getByRole('region', { name: 'Wide' })).toHaveAttribute('tabindex', '0')
    await expect(page.locator('[role=region]')).toHaveCount(2)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    const box = page.getByRole('region', { name: 'Wide' })
    await box.focus()
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+ArrowRight' : 'ArrowRight') // as in the test of ubc-table
    await expect.poll(() => box.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0)
    await page.setViewportSize({ width: 1280, height: 600 })
    await page.locator('main').evaluate((main) => {
      main.style.maxInlineSize = 'none'
      main.style.inlineSize = '9000px'
    })
    await expect(page.locator('[role=region], [tabindex]')).toHaveCount(0)
  })

test('a page without the core works', async ({ page }) => {
  const { said } = await open(page, three, { core: false })
  await expect(page.locator('ubc-diagram svg')).toBeVisible()
  expect(said).toEqual([])
})

test('an old source or a slow drawing never takes the place of a new one', async ({ page }) => {
  await open(page, '<ubc-formula>x</ubc-formula>', {})
  await page.locator('ubc-formula').evaluate(async (element: Drawn) => {
    for (let i = 0; i < 30; i++) {
      element.source = `n${i}`
      await new Promise(requestAnimationFrame)
    }
  })
  await expect(page.locator('math')).toHaveText('n29')
})

test('1,000 formulas do not stop the page', async ({ page }) => {
  test.slow()
  await open(page, '<p>Words</p>')
  const longest = await page.evaluate(async () => {
    let last = performance.now()
    let longest = 0
    let isOn = true
    const tick = () => {
      const now = performance.now()
      longest = Math.max(longest, now - last)
      last = now
      if (isOn) setTimeout(tick)
    }
    tick()
    const text = document.createElement('p')
    text.innerHTML = '<ubc-formula>x</ubc-formula> '.repeat(1000)
    document.querySelector('main')!.append(text)
    while (![...text.children].every((each) => each.shadowRoot!.querySelector('math')))
      await new Promise((done) => setTimeout(done, 20))
    isOn = false
    return longest
  })
  expect(longest).toBeLessThan(1500)
})

for (const scheme of ['light', 'dark'] as const)
  test(`axe finds nothing, in ${scheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme })
    await page.setViewportSize({ width: 320, height: 800 })
    await open(
      page,
      `<h1>Test</h1>${three}<ubc-formula block>!wide</ubc-formula><ubc-diagram name="Wrong">!bad</ubc-diagram><ubc-diagram name="Wide">!wide</ubc-diagram><p><ubc-formula>!bad</ubc-formula></p>${await diagram('A', { name: 'From the server', describe: 'Why.' })}`,
    )
    await expect(page.locator('ubc-diagram svg')).toHaveCount(3)
    await page.locator('summary').first().click()
    expect(
      await page
        .locator('summary')
        .first()
        .evaluate((each) => each.getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(44)
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)])).toEqual([])
  })

test('an app’s rule with one class wins', async ({ page }) => {
  await open(page, `<p>${await formula('!bad')}</p>${await diagram('A', { name: 'n', describe: 'Why.' })}`)
  const colour = await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync('.ubc-describe { color: rgb(1, 2, 3); margin: 7px }')
    document.adoptedStyleSheets = [sheet]
    const { color, margin } = getComputedStyle(document.querySelector('.ubc-describe')!)
    return [color, margin]
  })
  expect(colour).toEqual(['rgb(1, 2, 3)', '7px'])
})

test('a pile of accents does not paint over the words above', async ({ page }) => {
  await open(
    page,
    `<ubc-diagram name="a${'\u0301\u200d'.repeat(300)}" describe="b${'\ufe7c'.repeat(300)}">!bad</ubc-diagram>`,
  )
  await expect(page.locator('ubc-diagram')).toContainText('We could not draw')
  await page.locator('ubc-diagram').evaluate((element: Drawn) => {
    element.source = `c${'\u0301\u0489'.repeat(300)}`
  })
  await expect(page.locator('ubc-diagram li')).toHaveCount(1)
  const text = await inside(page, 'ubc-diagram')
  expect(text).not.toMatch(/[\p{M}\ufe7c]{9}/u)
})

// ---- What a reviewer found

test('after a renderer did not load, the same element tries again', async ({ page }) => {
  let isBroken = true
  await open(page, '<ubc-diagram name="n">A</ubc-diagram><ubc-diagram name="n">A</ubc-diagram>', {
    block: { test: (path: string) => isBroken && path.includes('/diagram-') } as RegExp,
  })
  await expect(page.locator('ubc-diagram .ubc-problem')).toHaveCount(2)
  isBroken = false
  await page.evaluate(() => {
    const [first, second] = document.querySelectorAll<Drawn>('ubc-diagram')
    first!.parentNode!.append(first!) // it is connected again
    second!.source = 'A' // the same source
  })
  await expect(page.locator('ubc-diagram svg')).toHaveCount(2)
})

test('while a new drawing takes long, the old one does not look like the answer', async ({ page }) => {
  await open(page, '<ubc-diagram name="old">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  const seen = await page.locator('ubc-diagram').evaluate(async (element: Drawn) => {
    const wait = (time: number) => new Promise((done) => setTimeout(done, time))
    const now = () => [
      element.shadowRoot!.querySelector('svg')?.checkVisibility() ?? false,
      (element.shadowRoot!.querySelector('slot')!.matches('.ubc-waiting') &&
        element.shadowRoot!.querySelector('slot')!.checkVisibility({ visibilityProperty: true })) ||
        !element.shadowRoot!.querySelector('slot')!.hidden,
    ]
    element.source = '!slow 1200 new'
    await wait(120)
    const soon = now()
    await wait(600)
    return { soon, late: now() }
  })
  expect(seen).toEqual({ soon: [true, false], late: [false, true] })
  await expect(page.locator('svg')).toHaveText(/slow 1200/)
  await expect(page.locator('svg')).toBeVisible()
  expect(
    await page.locator('ubc-diagram').evaluate((element) => element.shadowRoot!.querySelector('slot')!.hidden),
  ).toBe(true)
})

test('a drawing under 300 ms never hides the old one', async ({ page }) => {
  await open(page, '<ubc-diagram name="old">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  const hidden = await page.locator('ubc-diagram').evaluate(async (element: Drawn) => {
    let hidden = 0
    element.source = '!slow 100 new'
    while (!element.shadowRoot!.querySelector('svg')?.textContent?.includes('new')) {
      if (!element.shadowRoot!.querySelector('slot')!.hidden) hidden++
      await new Promise(requestAnimationFrame)
    }
    return hidden
  })
  expect(hidden).toBe(0)
})

test('X, Y and X again draws the last one once', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  const drawn = await page.locator('ubc-diagram').evaluate(async (element: Drawn) => {
    let count = 0
    element.addEventListener('ubc-drawn', () => count++)
    for (const each of ['!slow 200 X', 'Y', '!slow 200 X']) {
      element.source = each
      await new Promise((done) => setTimeout(done, 50))
    }
    await new Promise((done) => setTimeout(done, 600))
    return [count - (element.shadowRoot!.querySelector('svg')!.textContent.includes('slow 200') ? 0 : 9)]
  })
  // Y can finish before the last X starts. The first X never counts.
  expect(drawn[0]).toBeLessThanOrEqual(2)
  expect(drawn[0]).toBeGreaterThanOrEqual(1)
})

for (const from of ['server', 'browser'])
  test(`a drawing never paints over, or takes a click from, what is above it: ${from}`, async ({ page }) => {
    await page.setViewportSize({ width: 500, height: 500 })
    const big =
      '!raw <svg width="1" height="1"><rect x="-5000" y="-5000" width="10000" height="10000" fill="red"/></svg>'
    const moved =
      '!raw <math><mpadded voffset="9em"><mspace mathbackground="black" width="20em" height="12em"></mspace></mpadded></math>'
    const flat =
      '!raw <math><mpadded height="0px" depth="0px"><mspace mathbackground="black" width="20em" height="12em"></mspace></mpadded></math>'
    const all =
      from === 'server'
        ? [
            await molecule(big, { name: 'n', brief: true, describe: 'd' }),
            await molecule(big, { name: 'n' }),
            `<p>${await formula(moved)}</p>`,
            `<p>${await formula(flat)}</p>`,
          ]
        : [
            `<ubc-molecule brief describe="d" name="n">${big.replaceAll('<', '&lt;')}</ubc-molecule>`,
            `<ubc-molecule name="n">${big.replaceAll('<', '&lt;')}</ubc-molecule>`,
            `<ubc-formula>${moved.replaceAll('<', '&lt;')}</ubc-formula>`,
            `<ubc-formula>${flat.replaceAll('<', '&lt;')}</ubc-formula>`,
          ]
    await open(
      page,
      `<p><button id="note">Note</button></p>${all.map((each) => `<div class="one">${each}</div>`).join('')}`,
    )
    await expect(page.locator('.ubc-problem')).toHaveCount(2)
    await expect(page.locator('svg')).toHaveCount(2)
    const { x, y, width, height } = (await page.locator('#note').boundingBox())!
    expect(await page.evaluate(([x, y]) => document.elementFromPoint(x!, y!)?.id, [x + 5, y + 5])).toBe('note')
    const before = await page.screenshot({ clip: { x, y, width, height } })
    await page.locator('.one').evaluateAll((all) => {
      for (const each of all) each.remove()
    })
    expect((await page.screenshot({ clip: { x, y, width, height } })).equals(before)).toBe(true)
  })

test('no name, description or source makes the page wider than a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await open(page, '')
  for (const each of [
    '\u0e33',
    'ก\u0e33',
    '\u0eb3',
    '\u1112\u1161\u11ab',
    '\u1161',
    'x',
    'ع',
    'क्ष',
    '\u00a0',
    '█',
    '\u0e33 ',
    '👩‍🔬',
    '\u2060x',
  ]) {
    const words = each.repeat(600)
    const html =
      (await diagram('A', { name: words, describe: words })) +
      (await molecule(`!mistake ${words.slice(0, 280)}`, { name: words })) +
      `<p>${await formula(`!mistake ${words}`)}</p>` +
      (await diagram('A', { name: words, describe: words, brief: true }))
    expect(
      await page.evaluate((html) => {
        document.querySelector('main')!.innerHTML = html
        for (const each of document.querySelectorAll('details')) each.open = true
        return document.documentElement.scrollWidth
      }, html),
      JSON.stringify(each),
    ).toBe(320)
  }
})

test('source takes a text or a number, and any other value is empty', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">A</ubc-diagram>')
  await expect(page.locator('svg')).toBeVisible()
  const seen = await page.locator('ubc-diagram').evaluate((element: Drawn) =>
    [Object.create(null), Symbol('a'), {}, null, undefined, 3, 'B'].map((value) => {
      try {
        element.source = value as string
      } catch {
        return 'throws'
      }
      return element.source
    }),
  )
  expect(seen).toEqual(['', '', '', '', '', '3', 'B'])
  await expect(page.locator('svg')).toHaveText('B')
})

// ---- An answer that comes late, and what came after it

/** Gives the element `!slow` and then `next`, waits until each answer is there, and says what shows. */
const afterSlow = (page: Page, next: string) =>
  page.locator('ubc-diagram').evaluate(async (element: Drawn, next) => {
    const wait = (time: number) => new Promise((done) => setTimeout(done, time))
    element.source = '!slow 600 old'
    await wait(100)
    if (next.includes('<')) element.innerHTML = next
    else element.source = next
    await wait(1000)
    const root = element.shadowRoot!
    const picture = root.querySelector('svg')
    return { picture: picture?.checkVisibility() ? picture.textContent : '', words: root.textContent.trim() }
  }, next)

test('a slow drawing never hides the fast one that came after it', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  expect((await afterSlow(page, 'new')).picture).toBe('new')
})

test('a slow drawing never shows in an element that is empty now', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  expect(await afterSlow(page, '')).toEqual({ picture: '', words: '' })
})

test('a slow drawing never takes the place of the message for a tag in the source', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  const { picture, words } = await afterSlow(page, 'A<b>B</b>')
  expect(picture).toBe('')
  expect(words).toContain('We could not draw this diagram. It has a mistake.')
})

test('a source that goes and comes back draws again', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">first</ubc-diagram>')
  await expect(page.locator('svg')).toHaveText('first')
  const set = (source: string) =>
    page.locator('ubc-diagram').evaluate((element: Drawn, source) => {
      element.source = source
    }, source)
  await set('')
  await expect(page.locator('svg')).toHaveCount(0)
  await set('first')
  await expect(page.locator('svg')).toHaveText('first')
  await expect(page.locator('svg')).toBeVisible()
})

test('a draw file that fails late says nothing in an element that is empty now', async ({ page }) => {
  await open(page, '<p>Words</p>')
  let release = () => {}
  const held = new Promise<void>((done) => {
    release = done
  })
  let state: 'none' | 'asked' | 'failed' = 'none'
  await page.route('**/draw-*.js', async (route) => {
    state = 'asked'
    await held
    await route.fulfill({ status: 404 })
    state = 'failed'
  })
  await page.locator('main').evaluate((main) => {
    main.innerHTML = '<ubc-diagram name="n">A</ubc-diagram>'
  })
  await expect.poll(() => state).toBe('asked')
  await page.locator('ubc-diagram').evaluate((element: Drawn) => {
    element.source = ''
  })
  await page.waitForTimeout(100)
  release()
  await expect.poll(() => state).toBe('failed')
  await page.waitForTimeout(200)
  expect(await inside(page, 'ubc-diagram')).toBe('')
})

// ---- The focus of a person, when the drawing is drawn again

/** What has the focus in the first element, by its class or its tag. */
const focusedIn = (page: Page, tag: string) =>
  page
    .locator(tag)
    .first()
    .evaluate((element) => {
      const active = element.shadowRoot!.activeElement
      return active && (active.className || active.localName)
    })

test('the list keeps the focus in a new drawing, and the page does not move', async ({ page }) => {
  await open(page, '<ubc-diagram name="n">first</ubc-diagram><div class="tall"></div>')
  await expect(page.locator('svg')).toHaveText('first')
  await page.locator('.tall').evaluate((each) => {
    ;(each as HTMLElement).style.blockSize = '3000px'
  })
  await page.locator('summary').focus()
  await page.evaluate(() => scrollTo({ top: 2000, behavior: 'instant' }))
  await page.locator('ubc-diagram').evaluate((element: Drawn) => {
    element.source = 'second'
  })
  await expect(page.locator('svg')).toHaveText('second')
  expect(await focusedIn(page, 'ubc-diagram')).toBe('summary')
  expect(await page.evaluate(() => scrollY)).toBe(2000)
})

test('a box that scrolls keeps the focus in a new drawing', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 })
  await open(page, '<ubc-diagram name="Wide">!wide</ubc-diagram>')
  await page.getByRole('region', { name: 'Wide' }).focus()
  expect(await focusedIn(page, 'ubc-diagram')).toContain('ubc-scroll')
  await page.locator('ubc-diagram').evaluate((element) => element.setAttribute('name', 'Wide too'))
  await expect(page.getByRole('region', { name: 'Wide too' })).toBeVisible()
  expect(await focusedIn(page, 'ubc-diagram')).toContain('ubc-scroll')
})
