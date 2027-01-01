import { expect, test, type Page } from '@playwright/test'
import type * as Content from '../../src/content/index.ts'
import { escape, notAllowed } from '../../src/content/safe.ts'
import { captionOf, moleculeLookOf } from '../../src/content/settings.ts'
import { open } from './open.ts'

// The renderer is the one of tests/renderers/molecule.ts, so this looks only at what we put around a drawing.
const { draw, drawIn, formula, molecule }: typeof Content = await import(
  new URL('./dist/index.js', import.meta.url).href
)
type Drawn = HTMLElement & { source: string } & Record<string, unknown>

/** safe.ts allows `open` when the renderer of molecules is merged. The tests that need it wait until then. */
const knowsOpen = !notAllowed('<details class="ubc-words" open=""><summary>a</summary></details>', 'molecule').length
const waits = 'safe.ts does not allow open="" yet'

const facts = (more: object) => `!facts ${JSON.stringify(more)}`
const all = { atoms: 3, formula: 'C<sub>2</sub>H<sub>6</sub>O', note: 'Carbon 2 has 5 bonds. That is not usual.' }
const picture =
  '<div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="Ethanol"><svg viewBox="0 0 200 40" width="200" height="40"><text x="4" y="24">C</text></svg></div></div>'
const list = '<ol><li>C</li></ol>'
const made =
  '<p class="ubc-made" lang="en">This text was made from the drawing&#39;s source. No person has checked it.</p>'
const details = (more = '') =>
  `<details class="ubc-words${more}><summary><span lang="en">Read as text:</span> Ethanol</summary>${made}${list}</details>`
const name = '<b class="ubc-name">Ethanol</b>'
const sum = '<span class="ubc-sum">C<sub>2</sub>H<sub>6</sub>O</span>'
const note = '<p class="ubc-note" lang="en">Carbon 2 has 5 bonds. That is not usual.</p>'
const words = '<p class="ubc-describe">In wine.</p>'
const whole = (side: string, voice = '') =>
  `<div class="ubc-molecule-all">${picture}${side && `<div class="ubc-side">${side}</div>`}${voice && `<div class="ubc-voice">${voice}</div>`}</div>`

test.describe('the settings as values', () => {
  test('a look has one of three names', () => {
    expect(['figure', ' Board ', 'BESIDE', 'lines', '', null, undefined, 1, {}].map(moleculeLookOf)).toEqual([
      'figure',
      'board',
      'beside',
      '',
      '',
      '',
      '',
      '',
      '',
    ])
  })
  test('a very long caption costs nothing', () => {
    const start = performance.now()
    for (let i = 0; i < 20; i++) captionOf('x '.repeat(1_000_000), false)
    expect(performance.now() - start).toBeLessThan(400) // without a limit it took some seconds
    expect(captionOf(`name ${'x '.repeat(1000)}`, false)).toEqual({ name: true, formula: false, describe: false })
  })
  test('a caption says what people see', () => {
    const of = (value: unknown, brief = false) =>
      Object.entries(captionOf(value, brief))
        .filter(([, isOn]) => isOn)
        .map(([each]) => each)
        .join(' ')
    for (const value of [undefined, null, '', ' ', 'smiles', {}, true])
      expect([of(value), of(value, true)], String(value)).toEqual(['name formula describe', ''])
    expect(of('none')).toBe('')
    expect(of('Formula  NAME')).toBe('name formula')
    expect(of('name, describe', true)).toBe('name describe')
    expect(of('name smiles')).toBe('name')
    expect(of('none name')).toBe('name')
  })
})

test.describe('on a server', () => {
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'no page')
  })
  let said: string[] = []
  const warn = console.warn
  test.beforeEach(() => {
    said = []
    console.warn = (...words) => {
      said.push(words.join(' '))
    }
  })
  test.afterEach(() => {
    console.warn = warn
  })

  const given = { name: 'Ethanol', describe: 'In wine.' }
  for (const [title, options, more, html] of [
    [
      'all of it',
      given,
      all,
      whole(`<p class="ubc-caption">${name} ${sum}</p>${words}${note}${details(' ubc-short"')}`),
    ],
    [
      '12 atoms are not a short list',
      given,
      { ...all, atoms: 12 },
      whole(`<p class="ubc-caption">${name} ${sum}</p>${words}${note}${details('"')}`),
    ],
    ['no facts', { name: 'Ethanol' }, {}, whole(`<p class="ubc-caption">${name}</p>${details('"')}`)],
    [
      'caption="name"',
      { ...given, caption: 'name' },
      all,
      whole(`<p class="ubc-caption">${name}</p>${note}${details(' ubc-short"')}`, 'In wine.'),
    ],
    [
      'caption="formula"',
      { ...given, caption: 'formula' },
      all,
      whole(`<p class="ubc-caption">${sum}</p>${note}${details(' ubc-short"')}`, 'In wine.'),
    ],
    ['caption="describe"', { ...given, caption: 'describe' }, all, whole(`${words}${note}${details(' ubc-short"')}`)],
    ['caption="none"', { name: 'Ethanol', caption: 'none' }, { ...all, note: '' }, whole(details(' ubc-short"'))],
    ['brief', { ...given, brief: true }, all, whole('', 'In wine.')],
    ['brief, no note', { ...given, brief: true }, { ...all, note: undefined }, whole('', 'In wine.')],
    ['brief, no describe', { name: 'Ethanol', brief: true }, all, whole('', `${made}${list}`)],
    [
      'brief with a caption',
      { ...given, brief: true, caption: 'name formula' },
      all,
      whole(`<p class="ubc-caption">${name} ${sum}</p>`, 'In wine.'),
    ],
    [
      'brief, and people see describe: nobody hears it twice',
      { ...given, brief: true, caption: 'describe' },
      { ...all, note: '' },
      whole(words),
    ],
  ] as const)
    test(`the HTML is the one of the contract: ${title}`, async () => {
      const made = await draw('molecule', facts(more), options)
      expect(made.html).toBe(html)
      expect(notAllowed(made.html, 'molecule')).toEqual([])
      expect(made.ok).toBe(true)
    })

  test('with brief, only the developer learns of the note, and once', async () => {
    for (const warnings of [undefined, [all.note], [` ${all.note} `]]) {
      const made = await draw('molecule', facts({ ...all, warnings }), {
        ...given,
        brief: true,
        caption: 'name formula describe',
      })
      expect(made.html).not.toContain('Carbon 2')
      expect(made.warnings).toEqual([all.note])
    }
    expect((await draw('molecule', facts({ ...all, note: '' }), { ...given, brief: true })).warnings).toEqual([])
    expect((await draw('molecule', facts(all), given)).warnings).toEqual([])
  })

  test('with no name, the caption has only the formula', async () => {
    expect((await draw('molecule', facts(all))).html).toContain(
      `<div class="ubc-side"><p class="ubc-caption">${sum}</p>`,
    )
  })

  test('the renderer gets each setting, and off is off', async () => {
    const textOf = async (options: object) =>
      /<text[^>]*>([^<]*)/.exec((await draw('molecule', '!options', options)).html)![1]
    expect(await textOf({})).toBe('mark , hydrogens false, stereo false, colors false, brief false')
    expect(await textOf({ mark: ' 2-4  7 ', hydrogens: true, stereo: '', colors: 1, brief: 'true' })).toBe(
      'mark 2-4 7, hydrogens true, stereo true, colors true, brief true',
    )
    expect(await textOf({ mark: 3, hydrogens: 'false', stereo: ' 0 ', colors: null, brief: 'FALSE' })).toBe(
      'mark 3, hydrogens false, stereo false, colors false, brief false',
    )
    const attributes = ' mark="2-4" hydrogens stereo="false" colors=""'
    expect(await drawIn(`<ubc-molecule name="n"${attributes}>!options</ubc-molecule>`)).toContain(
      'mark 2-4, hydrogens true, stereo false, colors true, brief false',
    )
  })

  test('of two equal attributes, drawIn takes the first, as a browser does', async () => {
    const html = await drawIn(
      '<ubc-molecule name="One" name="Two" mark="2" mark="3" look="Board" look="beside">!options</ubc-molecule>',
    )
    expect(html).toContain('aria-label="One"')
    expect(html).toContain('mark 2,')
    expect(html).toMatch(/^<ubc-molecule name="One" mark="2" look="board">/)
    expect(await drawIn('<ubc-formula describe="one" describe="two">x</ubc-formula>')).toContain(
      '<span class="ubc-voice">one</span>',
    )
  })

  test('hostile settings and facts stay words, or show no drawing', async () => {
    const bad = '"><script>a()</script>'
    const { html, ok } = await draw('molecule', facts({ note: bad }), {
      name: bad,
      mark: bad,
      caption: bad,
      look: bad as never,
    })
    expect(ok).toBe(true)
    expect(html).not.toContain('<script')
    expect(html).toContain(`<p class="ubc-note" lang="en">${escape(bad)}</p>`)
    for (const formula of [
      '<script>a()</script>',
      '</span><p>a',
      '<b class="ubc-name">a</b>',
      'C<sub>2',
      '<img src=x>',
    ]) {
      const made = await draw('molecule', facts({ formula }), { name: 'n' })
      expect(made.ok, formula).toBe(false)
      expect(made.html).not.toContain('ubc-sum')
    }
    for (const wrong of [
      { formula: 3, note: {}, atoms: 'x' },
      { formula: null, note: null, atoms: null },
    ])
      expect((await draw('molecule', facts(wrong), { name: 'n' })).ok).toBe(true)
  })

  test('molecule() writes each setting on the element', async () => {
    expect(
      await molecule('C', {
        name: 'n',
        describe: 'd',
        brief: true,
        look: 'board',
        mark: '2-4',
        hydrogens: true,
        stereo: true,
        colors: true,
        caption: 'name',
      }),
    ).toMatch(
      /^<ubc-molecule name="n" describe="d" brief="" look="board" mark="2-4" hydrogens="" stereo="" colors="" caption="name"><div/,
    )
    expect(
      await molecule('C', {
        name: 'n',
        brief: false,
        hydrogens: false,
        stereo: 'false' as never,
        colors: 0 as never,
        mark: '',
        open: null as never,
      }),
    ).toMatch(/^<ubc-molecule name="n"><div/)
    expect(await molecule('C', { name: 'n', look: ' Board' as never })).toMatch(
      /^<ubc-molecule name="n" look="board"><div/,
    )
    expect(await molecule('C', { name: 'n', open: false })).toMatch(/^<ubc-molecule name="n" open="false"><div/)
  })

  test('odd words warn once, name what to write, and the good ones work', async () => {
    const { html, warnings } = await draw('molecule', facts(all), {
      ...given,
      caption: 'smiles name weight',
      look: 'textbook' as never,
    })
    expect(html).toContain(`<p class="ubc-caption">${name}</p>`)
    expect(warnings).toEqual([
      'has look="textbook". Write figure, board or beside.',
      'has a word in caption that we do not know: "smiles weight". Write name, formula and describe, or none.',
    ])
    for (let i = 0; i < 2; i++) await molecule('C', { name: 'n', look: 'odd' as never })
    expect(await molecule('C', { name: 'n', look: 'odd' as never })).toMatch(/^<ubc-molecule name="n"><div/)
    await drawIn('<ubc-molecule name="n" look="Odd one">C</ubc-molecule>')
    expect(said).toEqual([
      '<ubc-molecule> has look="odd". Write figure, board or beside.',
      '<ubc-molecule> has look="Odd one". Write figure, board or beside.',
    ])
    expect((await draw('molecule', '!bad', { name: 'n', look: 'odd' as never })).warnings).toHaveLength(1)
    expect(await drawIn('<ubc-molecule name="n" look="BOARD">C</ubc-molecule>')).toMatch(
      /^<ubc-molecule name="n" look="board"><div/,
    )
  })

  test('the list is closed when open is off or not written', async () => {
    for (const options of [
      {},
      { open: false },
      { open: 'false' as never },
      { open: null as never },
      { look: 'beside', open: false },
      { look: 'board' },
      { look: 'beside', brief: true },
    ] as const)
      expect(
        (await draw('molecule', facts(all), { ...given, ...options })).html,
        JSON.stringify(options),
      ).not.toContain('open')
    expect((await draw('molecule', facts({ atoms: 12 }), { ...given, look: 'beside' })).html).not.toContain('open')
    expect(
      await drawIn(`<ubc-molecule name="n" look="beside" open="false">${escape(facts(all))}</ubc-molecule>`),
    ).toContain('<details class="ubc-words ubc-short">')
  })
  test('the list starts open when open is on, and a short one in beside', async () => {
    test.skip(!knowsOpen, waits)
    for (const options of [{ open: true }, { open: '' as never }, { look: 'beside' }] as const)
      expect((await draw('molecule', facts(all), { ...given, ...options })).html, JSON.stringify(options)).toContain(
        '<details class="ubc-words ubc-short" open="">',
      )
    expect((await draw('molecule', facts({ atoms: 12 }), { ...given, open: true })).html).toContain(
      '<details class="ubc-words" open="">',
    )
    for (const each of ['open', 'open=""', 'look="Beside"'])
      expect(await drawIn(`<ubc-molecule name="n" ${each}>${escape(facts(all))}</ubc-molecule>`)).toContain(
        '<details class="ubc-words ubc-short" open="">',
      )
  })

  test('diagrams and maths do not read the settings of a molecule', async () => {
    const more = { look: 'beside', mark: '2', hydrogens: true, stereo: true, colors: true } as object
    for (const own of [given, { ...given, brief: true }, { ...given, open: true }]) {
      const [plain, other] = [await draw('diagram', 'C', own), await draw('diagram', 'C', { ...own, ...more })]
      expect(other).toEqual(plain)
    }
    expect(await formula('x', { describe: 'd' })).toBe(
      '<ubc-formula describe="d"><math><semantics><mrow><mtext>x</mtext></mrow></semantics></math><span class="ubc-voice">d</span></ubc-formula>',
    )
  })
})

test.describe('in a page', () => {
  const one = (attributes = '', source = facts(all)) =>
    `<ubc-molecule name="Ethanol" describe="In wine."${attributes}>${escape(source)}</ubc-molecule>`
  /** Opens a page in which the styles say that the list of `beside` is open, as those of the package do. With `toggle`, a reader uses the list before the script sees it. */
  const start = async (page: Page, body: string, { toggle = false } = {}) => {
    const opened = await open(page, '')
    await page.evaluate(
      ([body, toggle]) => {
        const sheet = new CSSStyleSheet()
        sheet.replaceSync(
          'ubc-molecule[look="beside"], [data-molecules="beside"] { --_ubc-mol-open: 1 } ubc-molecule:is([look="figure"], [look="board"]) { --_ubc-mol-open: 0 }',
        )
        document.adoptedStyleSheets = [sheet]
        document.querySelector('main')!.innerHTML = body
        const list = document.querySelector('details')
        if (toggle) list!.open = !list!.open
      },
      [body, toggle] as const,
    )
    await expect(page.locator('ubc-molecule svg').first()).toBeVisible()
    return opened
  }
  /** Sets these properties, waits, and says how often the element drew and asked for another size. */
  const set = (page: Page, values: Record<string, unknown>) =>
    page.locator('ubc-molecule').evaluate(async (element, values) => {
      const heard = { drawn: 0, refit: 0 }
      element.addEventListener('ubc-drawn', () => heard.drawn++)
      element.addEventListener('ubc-refit', () => heard.refit++)
      Object.assign(element, values)
      await new Promise((done) => setTimeout(done, 200))
      return { ...heard }
    }, values)
  const isOpen = (page: Page) =>
    page.locator('ubc-molecule details').evaluate((list) => (list as HTMLDetailsElement).open)

  test('the HTML is the same as on the server', async ({ page }) => {
    const { said } = await start(page, one(' caption="name" mark="2"'))
    const html = await page
      .locator('ubc-molecule')
      .evaluate((element) => element.shadowRoot!.querySelector('.ubc-molecule-all')!.outerHTML)
    expect(html).toBe(
      (await draw('molecule', facts(all), { name: 'Ethanol', describe: 'In wine.', caption: 'name' })).html.replace(
        'drawing&#39;s',
        "drawing's",
      ),
    )
    expect(said).toEqual([])
  })

  test('a new setting draws again, as an attribute or a property', async ({ page }) => {
    await start(page, one('', '!options'))
    const svg = page.locator('ubc-molecule svg')
    await expect(svg).toHaveText('mark , hydrogens false, stereo false, colors false, brief false')
    expect(await set(page, { mark: '2-4 7' })).toEqual({ drawn: 1, refit: 1 })
    expect(await set(page, { hydrogens: true, stereo: true, colors: true })).toEqual({ drawn: 1, refit: 1 })
    await expect(svg).toHaveText('mark 2-4 7, hydrogens true, stereo true, colors true, brief false')
    await page.locator('ubc-molecule').evaluate((element) => {
      element.setAttribute('stereo', 'false')
      element.removeAttribute('mark')
    })
    await expect(svg).toHaveText('mark , hydrogens true, stereo false, colors true, brief false')
    await expect(page.locator('.ubc-name')).toBeVisible()
    await set(page, { caption: 'none' })
    await expect(page.locator('.ubc-caption, .ubc-describe')).toHaveCount(0)
  })

  test('a new look draws nothing again, and a stage hears it', async ({ page }) => {
    const { said } = await start(page, one())
    expect(await set(page, { look: 'board' })).toEqual({ drawn: 0, refit: 1 })
    expect(await set(page, { look: ' Figure' })).toEqual({ drawn: 0, refit: 1 })
    await expect(page.locator('ubc-molecule')).toHaveAttribute('look', 'figure')
    expect(said).toEqual([])
    await set(page, { look: 'textbook' })
    expect(said.map((each) => each.replace(/ JSHandle.*| \[object.*/, ''))).toEqual([
      expect.stringContaining('has look="textbook". Write figure, board or beside.'),
    ])
  })

  test('odd words in caption warn once', async ({ page }) => {
    const { said } = await start(page, one(' caption="name smiles"'))
    await set(page, { source: 'CC' })
    expect(said.filter((each) => each.includes('"smiles"'))).toHaveLength(1)
    await expect(page.locator('.ubc-caption')).toHaveText('Ethanol')
  })

  test('the look opens a short list, and a new look closes it', async ({ page }) => {
    await start(page, `<div data-molecules="beside">${one()}</div>`)
    expect(await isOpen(page)).toBe(true)
    await set(page, { look: 'figure' })
    expect(await isOpen(page)).toBe(false)
    await set(page, { look: 'beside' })
    expect(await isOpen(page)).toBe(true)
    await set(page, { source: facts({ atoms: 12 }) })
    expect(await isOpen(page)).toBe(false)
    await set(page, { source: facts({ atoms: 11 }) })
    expect(await isOpen(page)).toBe(true)
  })

  test('open="false" keeps it closed in beside, without a warning, and as a property too', async ({ page }) => {
    const { said } = await start(page, one(' look="beside" open="false"'))
    expect(await isOpen(page)).toBe(false)
    await set(page, { open: null })
    expect(await isOpen(page)).toBe(true)
    await set(page, { open: false })
    expect(await isOpen(page)).toBe(false)
    expect(
      await page.locator('ubc-molecule').evaluate((element) => [element.getAttribute('open'), (element as Drawn).open]),
    ).toEqual(['false', false])
    expect(said).toEqual([])
  })

  test('open starts the list open', async ({ page }) => {
    test.skip(!knowsOpen, waits)
    const { said } = await start(page, one(' open', facts({ atoms: 40 })))
    expect(await isOpen(page)).toBe(true)
    await set(page, { open: false })
    expect(await isOpen(page)).toBe(false)
    await set(page, { open: true })
    expect(await isOpen(page)).toBe(true)
    expect(said).toEqual([])
  })

  test('what the reader did with the list stays after a new drawing and a new look', async ({ page }) => {
    await start(page, one())
    await page.locator('summary').click()
    await set(page, { source: facts({ atoms: 40 }) })
    expect(await isOpen(page)).toBe(true)
    await set(page, { look: 'board' })
    expect(await isOpen(page)).toBe(true)
    await page.locator('summary').click()
    await set(page, { look: 'beside', source: facts({ atoms: 4 }) })
    expect(await isOpen(page)).toBe(false)
    await set(page, { mark: '2' })
    expect(await isOpen(page)).toBe(false)
    await set(page, { open: 'false' })
    await page.locator('summary').click()
    await set(page, { mark: '3' })
    expect(await isOpen(page)).toBe(true)
  })

  test('a drawing of the server opens with the look around it too, and a list that a reader closed stays closed', async ({
    page,
  }) => {
    const { asked } = await start(
      page,
      `<div data-molecules="beside">${await molecule(facts(all), { name: 'Ethanol' })}</div>`,
    )
    await expect.poll(() => isOpen(page)).toBe(true)
    await page.locator('summary').click()
    expect(await set(page, { look: 'board' })).toEqual({ drawn: 0, refit: 1 })
    await set(page, { look: 'beside' })
    expect(await isOpen(page)).toBe(false)
    expect(asked.filter((each) => /molecule-/.test(each))).toEqual([])
  })

  test('a drawing of the server with open="false" stays closed in beside', async ({ page }) => {
    await start(
      page,
      `<div data-molecules="beside">${await molecule(facts(all), { name: 'Ethanol', open: false })}</div>`,
    )
    await page.waitForTimeout(200)
    expect(await isOpen(page)).toBe(false)
  })

  /** What a server makes. The list is open in the HTML, also while safe.ts does not allow that. */
  const served = async (attributes: string, isOpen = false) => {
    const html = (await molecule(facts(all), { name: 'Ethanol' })).replace(
      '<ubc-molecule',
      `<ubc-molecule ${attributes}`,
    )
    return isOpen ? html.replace('ubc-short"', 'ubc-short" open=""') : html
  }
  const soon = (page: Page) => page.waitForTimeout(200)

  test('before the script, a reader opens the list of open="false": it stays open', async ({ page }) => {
    await start(page, await served('open="false"'), { toggle: true })
    await soon(page)
    expect(await isOpen(page)).toBe(true)
  })
  test('before the script, a reader opens a list: it stays open with the next source', async ({ page }) => {
    await start(page, await served(''), { toggle: true })
    await soon(page)
    expect(await isOpen(page)).toBe(true)
    await set(page, { source: facts({ atoms: 40 }) })
    expect(await isOpen(page)).toBe(true)
  })
  test('before the script, a reader closes the list of beside: it stays closed', async ({ page }) => {
    await start(page, await served('look="beside"', true), { toggle: true })
    await soon(page)
    expect(await isOpen(page)).toBe(false)
    await set(page, { source: facts({ atoms: 4 }) })
    expect(await isOpen(page)).toBe(false)
  })
  test('a list that the server opened for beside closes with another look', async ({ page }) => {
    await start(page, await served('look="beside"', true))
    await soon(page)
    expect(await isOpen(page)).toBe(true)
    await set(page, { look: 'figure' })
    expect(await isOpen(page)).toBe(false)
  })
  test('a list that the server opened for open closes when open goes', async ({ page }) => {
    await start(page, await served('open=""', true))
    await soon(page)
    expect(await isOpen(page)).toBe(true)
    await set(page, { open: null })
    expect(await isOpen(page)).toBe(false)
  })

  test('the property open writes only what is new', async ({ page }) => {
    await start(page, one(' open="FALSE"'))
    expect(
      await page.locator('ubc-molecule').evaluate((element) => {
        const watcher = new MutationObserver(() => {})
        watcher.observe(element, { attributes: true })
        for (const value of [false, 'false', 0, true, '', 'true', null, undefined]) (element as Drawn).open = value
        return watcher.takeRecords().length
      }),
    ).toBe(2)
  })
})
