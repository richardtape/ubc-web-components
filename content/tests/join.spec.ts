import { expect, test, type Page } from '@playwright/test'
import { pageScroll, settle } from '../../tests/look.ts'
import type * as Content from '../../src/content/index.ts'
import { open } from './open.ts'

// The looks on the real element, with real LaTeX: drawn by the server, and in the browser. looks.spec.ts tests the rules alone.
const { draw, drawIn }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)
const looks = ['lines', 'textbook', 'board'] as const
const wide = String.raw`\nu \approx \frac{\left(\frac{s_1^2}{n_1} + \frac{s_2^2}{n_2}\right)^2}{\frac{(s_1^2/n_1)^2}{n_1-1} + \frac{(s_2^2/n_2)^2}{n_2-1}} = \frac{\left(\frac{1.2^2}{25} + \frac{0.9^2}{30}\right)^2}{\frac{(1.2^2/25)^2}{24} + \frac{(0.9^2/30)^2}{29}} \approx 43.8`
const short = String.raw`\bar{x} \pm t^* \frac{s}{\sqrt{n}}`
const f = (source: string, more = '') => `<ubc-formula block${more}>${source}</ubc-formula>`
const froms = ['server', 'browser'] as const

/** Opens the page, and waits for each drawing and its font. It counts `ubc-refit`. */
async function show(page: Page, from: (typeof froms)[number], body: string, settings: Parameters<typeof open>[2] = {}) {
  await page.unrouteAll()
  await page.addInitScript(() => {
    Object.assign(window, { refits: 0 })
    document.addEventListener(
      'ubc-refit',
      () => {
        ;(window as unknown as { refits: number }).refits++
      },
      true,
    )
  })
  const heard = await open(page, from === 'server' ? await drawIn(body) : body, { real: true, ...settings })
  await expect
    .poll(() =>
      page
        .locator('ubc-formula')
        .evaluateAll((all) =>
          all.every(
            (each) => each.shadowRoot?.querySelector('math, .ubc-problem') ?? each.querySelector('math, .ubc-problem'),
          ),
        ),
    )
    .toBe(true)
  await page.evaluate(() => document.fonts.ready)
  await rest(page)
  return heard
}
const refits = (page: Page) => page.evaluate(() => (window as unknown as { refits: number }).refits)
/** Some frames, for an element and a stage that answer each other. */
const rest = async (page: Page) => {
  for (let i = 0; i < 4; i++) await settle(page)
}
const box = (page: Page, id: string) => page.locator(`#${id} .ubc-scroll`)
/** The sizes of an equation, and whether all of its maths is in sight. */
const sizes = (page: Page, id: string) =>
  box(page, id).evaluate((box) => {
    const equation = box.closest('.ubc-equation')!
    const [room, maths, line, all] = [box, box.querySelector('math')!, box.querySelector('.ubc-line')!, equation].map(
      (each) => each.getBoundingClientRect(),
    ) as [DOMRect, DOMRect, DOMRect, DOMRect]
    return {
      words: parseFloat(getComputedStyle(equation).fontSize),
      maths: Math.round(parseFloat(getComputedStyle(box.querySelector('math')!).fontSize) * 10) / 10,
      isWhole: line.width <= room.width + 0.5,
      isIn: all.left >= 0 && all.right <= innerWidth,
      width: Math.round(maths.width),
      more: (box as HTMLElement).dataset.more ?? '',
    }
  })

test('the server and the browser make the same equation, in each look', async ({ page }) => {
  const body = looks
    .map(
      (look) =>
        f(short, ` id="${look}" look="${look}" number="2.2"`) +
        f(wide, ` id="${look}2" look="${look}"`) +
        f(String.raw`\frac{1}{2`, ` id="${look}3" look="${look}" number="2.3"`),
    )
    .join('')
  const found: unknown[] = []
  for (const from of froms) {
    const { errors } = await show(page, from, body)
    expect(errors).toEqual([])
    found.push(
      await page.locator('ubc-formula').evaluateAll((all) =>
        all.map((each) => {
          const root = each.shadowRoot!.querySelector('.ubc-equation') ? each.shadowRoot! : each
          return ['.ubc-equation', '.ubc-number', '.ubc-word', '.ubc-scroll', 'math', '.ubc-problem'].map((part) => {
            const found = root.querySelector(part)
            if (!found) return part
            const { left, top, width, height } = found.getBoundingClientRect()
            const { color, fontSize, backgroundColor } = getComputedStyle(found)
            return [part, ...[left, top, width, height].map(Math.round), color, fontSize, backgroundColor]
          })
        }),
      ),
    )
  }
  expect(found[1]).toEqual(found[0])
})

for (const from of froms) {
  test.describe(`from the ${from}`, () => {
    test('a wide equation on a phone: its name, the arrow keys, and the side that fades', async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 390, height: 800 })
      const { errors } = await show(
        page,
        from,
        f(wide, ' id="a" number="2.3"') + f(wide, ' id="b" look="board"') + f(short, ' id="c" number="2.2"'),
      )
      const region = page.getByRole('region', { name: 'Equation 2.3', exact: true })
      await expect(region).toHaveAttribute('tabindex', '0')
      await expect(page.getByRole('region', { name: 'Equation', exact: true })).toHaveAttribute('tabindex', '0')
      await expect(page.locator('[tabindex]')).toHaveCount(2)
      await expect(box(page, 'c')).not.toHaveAttribute('data-more')
      await expect(region).toHaveAttribute('data-more', 'end')
      expect(await region.evaluate((each) => getComputedStyle(each).maskImage)).toContain('gradient')
      await region.focus()
      await page.keyboard.press(browserName === 'webkit' ? 'Alt+ArrowRight' : 'ArrowRight') // as in elements.spec.ts
      // In WebKit this key moves by a page. Little more than 50 px are hidden here, so it goes to the end.
      await expect(region).toHaveAttribute('data-more', browserName === 'webkit' ? 'start' : 'both')
      await region.evaluate((each) => {
        each.scrollLeft = 9999
      })
      await expect(region).toHaveAttribute('data-more', 'start')
      await expect(region).toBeFocused()
      expect((await sizes(page, 'a')).maths).toBeCloseTo(17.3, 1) // nothing shrinks here
      await page.setViewportSize({ width: 1200, height: 800 })
      await expect(page.locator('[tabindex], [role=region], [data-more]')).toHaveCount(0)
      expect((await pageScroll(page))[0]).toBe(0)
      expect(errors).toEqual([])
    })

    test('on paper a wide equation is smaller, so that it fits 600 px, and after it all is as before', async ({
      page,
      browserName,
    }) => {
      const long = Array(3).fill(wide).join(' = ')
      const body =
        looks
          .map(
            (look) =>
              f(wide, ` id="${look}" look="${look}" number="2.3"`) +
              f(long, ` id="${look}3" look="${look}"`) +
              f(short, ` id="${look}2" look="${look}" number="2.2"`),
          )
          .join('') + `<ubc-stage><h1 slot="title">One</h1>${f(wide, ' id="stage" number="2.4"')}</ubc-stage>`
      // On a phone some looks are smaller, and the paper is wider than the window.
      await page.setViewportSize({ width: 390, height: 800 })
      const { errors } = await show(page, from, body)
      const all = [...looks.flatMap((look) => [look, `${look}2`, `${look}3`]), 'stage']
      const now = async () => Promise.all(all.map((id) => sizes(page, id)))
      const left = () => box(page, 'lines3').evaluate((box) => box.scrollLeft)
      await box(page, 'lines3').evaluate((box) => {
        box.scrollLeft = 200
      })
      await rest(page)
      const before = await now()
      const say = (name: string) =>
        page.evaluate((name) => {
          dispatchEvent(new Event(name))
        }, name)
      await say('beforeprint')
      expect(await now(), 'nothing changes on the screen').toEqual(before)
      expect(await left()).toBe(200)
      await page.emulateMedia({ media: 'print' })
      await page.setViewportSize({ width: 718, height: 1000 })
      const line = (id: string) =>
        box(page, id).evaluate((box) => {
          const [line, number] = [box.firstElementChild!, box.previousElementSibling].map((each) =>
            each?.getBoundingClientRect(),
          )
          return {
            width: line!.width,
            isIn: line!.left >= 0 && line!.right <= innerWidth,
            isApart: !number || number.right <= line!.left || number.left >= line!.right || number.bottom <= line!.top,
          }
        })
      for (const id of all) {
        const { width, isIn, isApart } = await line(id)
        // On Linux a letter is as wide as whole pixels, so the width is less exact. Paper has 100 px more than this.
        expect(width, id).toBeLessThanOrEqual(606)
        if (id.endsWith('3')) expect(width, id).toBeGreaterThan(540)
        expect(isApart, id).toBe(true)
        if (id !== 'stage') expect(isIn, id).toBe(true) // the margin and the words of a stage are large, and they are not ours
      }
      expect((await sizes(page, 'lines2')).maths, 'maths that fits keeps its size').toBeCloseTo(17.3, 1)
      await page.emulateMedia({ media: null })
      await page.setViewportSize({ width: 390, height: 800 })
      await say('afterprint')
      await rest(page)
      expect(await now()).toEqual(before)
      expect(
        await page
          .locator('.ubc-scroll')
          .evaluateAll(
            (all) => all.filter((each) => (each as HTMLElement).style.getPropertyValue('--_formula-paper')).length,
          ),
      ).toBe(0)
      expect(errors).toEqual([])
      if (browserName !== 'chromium') return
      // What the browser itself does when it makes a PDF.
      await page.evaluate(() => {
        const heard: string[] = []
        Object.assign(window, { heard })
        for (const name of ['beforeprint', 'afterprint'])
          addEventListener(name, () => {
            const root = document.querySelector('#lines3')!
            heard.push(
              `${name} ${!!((root.shadowRoot!.querySelector('.ubc-scroll') ?? root.querySelector('.ubc-scroll')) as HTMLElement).style.getPropertyValue('--_formula-paper')}`,
            )
          })
      })
      await page.pdf({ format: 'A4' })
      expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([
        'beforeprint true',
        'afterprint false',
      ])
    })

    for (const look of looks)
      test(`${look} on a projector: 2.3 is whole in each place, and nothing goes round`, async ({ page }) => {
        const places = [
          (html: string) => html,
          (html: string) => `<h2>${html}</h2><p>Words</p>`,
          (html: string) => `<p>Words</p><div slot="aside">${html}</div>`,
        ]
        for (const [i, put] of places.entries()) {
          await page.setViewportSize({ width: 1024, height: 768 })
          const { errors } = await show(
            page,
            from,
            `<ubc-stage data-formulas="${look}"><h1 slot="title">How many degrees of freedom?</h1>${put(f(wide, ' id="a" number="2.3"'))}</ubc-stage>`,
          )
          const fresh = await sizes(page, 'a')
          expect(fresh, `place ${i}`).toMatchObject({ isWhole: true, isIn: true, more: '' })
          expect(fresh.maths).toBeGreaterThanOrEqual(Math.min(24, fresh.words) - 0.1)
          for (const [width, height] of [
            [1920, 1080],
            [1280, 720],
            [1024, 768],
          ] as const) {
            await page.setViewportSize({ width, height })
            await rest(page)
            expect(await sizes(page, 'a'), `place ${i}, ${width} px`).toMatchObject({
              isWhole: true,
              isIn: true,
              more: '',
            })
          }
          expect(await sizes(page, 'a'), `place ${i}: the same size again`).toEqual(fresh)
          const before = await refits(page)
          await rest(page)
          await page.waitForTimeout(150)
          expect(await refits(page), 'it rests').toBe(before)
          // One after the drawing, one after the font, and at most five for each fit: at the start, after the font, and in each of the three windows.
          expect(before, 'how often it asked').toBeLessThanOrEqual(27)
          expect(errors).toEqual([])
        }
      })

    test('beside the question of a projector, 2.3 is whole or fades, and a short one is whole', async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 720 })
      for (const look of looks) {
        const { errors } = await show(
          page,
          from,
          `<ubc-stage data-formulas="${look}"><h1 slot="title">How many degrees of freedom?</h1><p>Words</p><div slot="side"><p>Beside</p>${f(wide, ' id="a" number="2.3"')}${f(short, ' id="b" number="2.2"')}</div></ubc-stage>`,
        )
        const [a, b] = [await sizes(page, 'a'), await sizes(page, 'b')]
        expect(a.isIn && (a.isWhole || a.more === 'end'), `${look} ${JSON.stringify(a)}`).toBe(true)
        expect(a.maths, look).toBeGreaterThanOrEqual(Math.min(24, a.words) - 0.1)
        expect(b, look).toMatchObject({ isWhole: true, isIn: true, more: '' })
        const before = await refits(page)
        await page.waitForTimeout(200)
        expect(await refits(page), look).toBe(before)
        expect(await pageScroll(page), look).toEqual([0, 0])
        expect(errors).toEqual([])
      }
    })

    test('two equations on one projector: both are whole, and they rest', async ({ page }) => {
      for (const look of looks)
        for (const second of [wide, short]) {
          await page.setViewportSize({ width: 1280, height: 720 })
          const { errors } = await show(
            page,
            from,
            `<ubc-stage data-formulas="${look}"><h1 slot="title">Two</h1><div>${f(wide, ' id="a" number="2.3"')}${f(second, ' id="b" number="10.12"')}</div></ubc-stage>`,
          )
          const fresh = [await sizes(page, 'a'), await sizes(page, 'b')]
          for (const each of fresh) expect(each, look).toMatchObject({ isWhole: true, isIn: true, more: '' })
          const before = await refits(page)
          await page.waitForTimeout(200)
          expect(await refits(page), look).toBe(before)
          await page.setViewportSize({ width: 1920, height: 1080 })
          await rest(page)
          for (const id of ['a', 'b']) expect(await sizes(page, id), look).toMatchObject({ isWhole: true, isIn: true })
          await page.setViewportSize({ width: 1280, height: 720 })
          await rest(page)
          expect([await sizes(page, 'a'), await sizes(page, 'b')], look).toEqual(fresh)
          expect(errors).toEqual([])
        }
    })

    test('a new look, on the element or around it, fits again and tells the stage', async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await show(
        page,
        from,
        `<div data-formulas="lines"><ubc-stage><h1 slot="title">One</h1>${f(wide, ' id="a" number="2.3"')}</ubc-stage></div>`,
      )
      const lines = await sizes(page, 'a')
      const before = await refits(page)
      await page.locator('[data-formulas]').evaluate((each) => {
        ;(each as HTMLElement).dataset.formulas = 'board'
      })
      await rest(page)
      const board = await sizes(page, 'a')
      expect(board).toMatchObject({ isWhole: true, isIn: true })
      expect(await refits(page)).toBeGreaterThan(before)
      const between = await refits(page)
      await page.locator('#a').evaluate((each) => each.setAttribute('look', 'lines'))
      await rest(page)
      expect(await sizes(page, 'a')).toEqual(lines)
      expect(await refits(page)).toBeGreaterThan(between)
    })

    test('on a projector, one that is hidden and one in a closed list fit when they show', async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await show(
        page,
        from,
        `<ubc-stage data-formulas="board"><h1 slot="title">One</h1><div><div id="late" hidden>${f(wide, ' id="a" number="2.3"')}</div><details><summary>More</summary>${f(wide, ' id="b" number="2.4"')}</details></div></ubc-stage>`,
      )
      await page.locator('#late').evaluate((each) => {
        ;(each as HTMLElement).hidden = false
      })
      await rest(page)
      expect(await sizes(page, 'a')).toMatchObject({ isWhole: true, isIn: true, more: '' })
      await page.locator('#late').evaluate((each) => {
        ;(each as HTMLElement).hidden = true
      })
      await page.locator('summary').click()
      await rest(page)
      expect(await sizes(page, 'b')).toMatchObject({ isWhole: true, isIn: true, more: '' })
      const before = await refits(page)
      await page.waitForTimeout(200)
      expect(await refits(page), 'it rests').toBe(before)
    })

    test('on a projector, an equation that is drawn again fits each time', async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await show(page, from, `<ubc-stage><h1 slot="title">One</h1>${f(wide, ' id="a" number="2.3"')}</ubc-stage>`)
      const first = await sizes(page, 'a')
      expect(first).toMatchObject({ isWhole: true, more: '' })
      for (let i = 0; i < 4; i++) {
        await page.locator('#a').evaluate(
          (each, source) => {
            ;(each as HTMLElement & { source: string }).source = source
          },
          wide + ' '.repeat(i + 1),
        )
        await rest(page)
        await expect
          .poll(() => page.locator('#a').evaluate((each) => !!each.shadowRoot!.querySelector('math')))
          .toBe(true)
        await rest(page)
        expect(await sizes(page, 'a'), `drawing ${i + 1}`).toEqual(first)
      }
    })

    test('an equation that moves to a projector fits there, and has its own size again on a page', async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 768 })
      await show(
        page,
        from,
        `<ubc-stage><h1 slot="title">One</h1><div id="there"><p>Words</p></div></ubc-stage><div id="here">${f(wide, ' id="a" number="2.3"')}</div>`,
      )
      const move = (to: string) =>
        page.locator('#a').evaluate((each, to) => document.querySelector(to)!.append(each), to)
      const before = await sizes(page, 'a')
      await move('#there')
      await rest(page)
      const there = await sizes(page, 'a')
      expect(there).toMatchObject({ isWhole: true, isIn: true, more: '' })
      expect(there.maths).toBeGreaterThan(before.maths)
      await move('#here')
      await rest(page)
      expect((await sizes(page, 'a')).maths).toBe(before.maths)
      expect((await box(page, 'a').getAttribute('style')) || null).toBeNull()
    })

    test('the words of maths in a label change with the source, with describe and with the place', async ({ page }) => {
      const { said } = await show(
        page,
        from,
        `<label><input type="radio" name="q"> <ubc-formula id="a">a &lt; b</ubc-formula></label><p id="out">Out: </p>`,
      )
      const words = () =>
        page.locator('#a').evaluate((each) => {
          const root = each.shadowRoot!.querySelector('math') ? each.shadowRoot! : each
          const math = root.querySelector('math') // a new source takes a drawing of the server away, and the next one comes a moment later
          return [...root.querySelectorAll('.ubc-voice')]
            .map((voice) => voice.textContent)
            .concat(math ? (math.getAttribute('aria-hidden') ?? 'heard') : 'no maths yet')
        })
      const set = (describe: string | null) =>
        page.locator('#a').evaluate((each, describe) => {
          if (describe === null) each.removeAttribute('describe')
          else each.setAttribute('describe', describe)
        }, describe)
      expect(await words()).toEqual(['a < b', 'true'])
      await expect(page.getByRole('radio', { name: 'a < b', exact: true })).toBeVisible()
      await set('a is less than b')
      await expect.poll(words).toEqual(['a is less than b', 'true'])
      await expect(page.getByRole('radio', { name: 'a is less than b', exact: true })).toBeVisible()
      await set(null)
      await expect.poll(words).toEqual(['a < b', 'true'])
      await page.locator('#a').evaluate((each) => {
        ;(each as HTMLElement & { source: string }).source = 'c > d'
      })
      await expect.poll(words).toEqual(['c > d', 'true'])
      await page.locator('#a').evaluate((each) => document.querySelector('#out')!.append(each))
      await expect.poll(words).toEqual(['heard'])
      await page.locator('#a').evaluate((each) => document.querySelector('label')!.append(each))
      await expect.poll(words).toEqual(['c > d', 'true'])
      expect(said.filter((each) => !each.includes('has no describe'))).toEqual([])
    })

    test('two elements in each other in a label come to rest', async ({ page }) => {
      const { html } = await draw('formula', 'x^2')
      await show(
        page,
        from,
        `<label id="a"><ubc-formula describe="one"><ubc-formula describe="two">${html}</ubc-formula></ubc-formula></label>`,
      )
      await page.waitForTimeout(200)
      const changes = await page.locator('#a').evaluate(async (label) => {
        let count = 0
        new MutationObserver((all) => {
          count += all.length
        }).observe(label, { childList: true, subtree: true, attributes: true })
        await new Promise((done) => setTimeout(done, 500))
        return count
      })
      expect(changes).toBe(0)
    })

    test('maths in a label, a button, a link or a summary has words, once', async ({ page, browserName }) => {
      const x = '<ubc-formula>x^2</ubc-formula>'
      const y = '<ubc-formula describe="y squared">y^2</ubc-formula>'
      const { said } = await show(
        page,
        from,
        `<label><input type="radio" name="q"> ${x}</label><label><input type="radio" name="q"> ${y}</label><label><input type="radio" name="q"> It is ${x} metres</label>
        <button>${x}</button><a href="#a">${x}</a><details><summary>${x}</summary>Words</details><p>In ${x} there is no voice.</p>`,
      )
      const own = (text: string) => said.filter((each) => each.includes(text))
      for (const [tag, count] of [
        ['label', 1],
        ['button', 1],
        ['a', 1],
        ['summary', 1],
      ] as const)
        expect(
          own(
            `<ubc-formula> has no describe, and stands in a <${tag}>. A screen reader then hears only the LaTeX. Write describe="…".`,
          ).length,
          tag,
        ).toBeGreaterThanOrEqual(count)
      expect(said.filter((each) => !/has no describe|accent property/.test(each))).toEqual([])
      await expect(page.locator('p .ubc-voice')).toHaveCount(0)
      expect(await page.locator('p math').getAttribute('aria-hidden')).toBeNull()
      await expect(page.locator('.ubc-voice')).toHaveCount(6)
      await expect(page.getByRole('button', { name: 'x^2', exact: true })).toBeVisible()
      await expect(page.getByRole('link', { name: 'x^2', exact: true })).toBeVisible()
      await expect(page.getByRole('radio', { name: 'y squared', exact: true })).toBeVisible()
      if (browserName !== 'chromium') return
      // The names that Chrome itself gives.
      const { nodes } = await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree')
      const names = nodes
        .filter(
          ({ ignored, role }) => !ignored && ['radio', 'button', 'link', 'DisclosureTriangle'].includes(role?.value),
        )
        .map(({ name }) => String(name?.value).replace(/\s+/g, ' ').trim())
      expect(names.sort()).toEqual(['It is x^2 metres', 'x^2', 'x^2', 'x^2', 'x^2', 'y squared'])
    })
  })
}

for (const from of froms)
  test(`maths in a control, a legend or the head of a table has words, once, and in a heading it stays maths: ${from}`, async ({
    page,
    browserName,
  }) => {
    const x = '<ubc-formula>x^2</ubc-formula>'
    const roles = [
      'button',
      'tab',
      'radio',
      'checkbox',
      'switch',
      'option',
      'menuitem',
      'menuitemradio',
      'treeitem',
      'link',
    ]
    const around: Record<string, string> = {
      tab: 'tablist',
      option: 'listbox',
      menuitem: 'menu',
      menuitemradio: 'menu',
      treeitem: 'tree',
    }
    const { said, errors } = await show(
      page,
      from,
      `<fieldset><legend>What is ${x} here?</legend><input type="checkbox" aria-label="z"></fieldset>
    <table><tr><th scope="col">Of ${x} now</th></tr><tr><td>1</td></tr></table><div role="table"><div role="row"><div role="rowheader">Of ${x} then</div></div></div><h2>The limit of ${x} now</h2>
    ${roles
      .map((role) => {
        const one = `<div role="${role}" tabindex="0" aria-checked="false">Take ${x} now</div>`
        return around[role] ? `<div role="${around[role]}" aria-label="${role}">${one}</div>` : one
      })
      .join('')}`,
    )
    await expect(page.locator('math[aria-hidden]')).toHaveCount(roles.length + 3)
    await expect(page.locator('.ubc-voice')).toHaveCount(roles.length + 3)
    await expect(page.locator('h2 .ubc-voice, h2 math[aria-hidden]')).toHaveCount(0)
    for (const tag of ['<legend>', '<th>', ...roles.map((role) => `<div role="${role}">`)])
      expect(said.join('\n')).toContain(`stands in a ${tag}. A screen reader`)
    expect(errors).toEqual([])
    if (browserName !== 'chromium') return
    const { nodes } = await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree')
    const named = (role: string) =>
      nodes
        .filter((node) => !node.ignored && node.role?.value === role)
        .map(({ name }) => String(name?.value).replace(/\s+/g, ' ').trim())
    expect(named('group')).toContain('What is x^2 here?')
    expect(named('columnheader')).toEqual(['Of x^2 now'])
    expect(named('rowheader')).toEqual(['Of x^2 then'])
    for (const role of roles) expect(named(role), role).toContain('Take x^2 now')
  })

test('a new describe changes the words of a drawing that the server made', async ({ page }) => {
  await show(page, 'server', '<p><ubc-formula id="a" describe="x squared">x^2</ubc-formula></p>')
  await expect(page.locator('#a .ubc-voice')).toHaveText(['x squared'])
  await page.locator('#a').evaluate((each) => each.setAttribute('describe', 'x times x'))
  await expect(page.locator('#a .ubc-voice')).toHaveText(['x times x'])
})

test('an equation that is gone from a projector is not held', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium lets a test clear the memory')
  await show(page, 'browser', '<ubc-stage><h1 slot="title">One</h1><div id="there"></div></ubc-stage>')
  const html = await drawIn(f(short))
  await page.evaluate(async (html) => {
    const there = document.querySelector('#there')!
    const gone: WeakRef<Element>[] = []
    for (let i = 0; i < 50; i++) {
      there.innerHTML = html
      gone.push(new WeakRef(there.firstElementChild!))
      await new Promise(requestAnimationFrame)
      await new Promise(requestAnimationFrame)
    }
    there.innerHTML = ''
    Object.assign(window, { gone })
  }, html)
  const session = await page.context().newCDPSession(page)
  await expect
    .poll(async () => {
      await session.send('HeapProfiler.collectGarbage')
      return page.evaluate(
        () => (window as unknown as { gone: WeakRef<Element>[] }).gone.filter((each) => each.deref()).length,
      )
    })
    .toBeLessThan(5)
})

test('when the draw file does not load, a block equation shows its number and the message', async ({ page }) => {
  await show(page, 'browser', f('x', ' id="a" number="2.2"'), { block: /\/draw-/ })
  expect(
    (
      await page
        .locator('#a')
        .evaluate((each) => (each.shadowRoot!.querySelector('.ubc-equation') as HTMLElement).innerText)
    ).replace(/\s+/g, ' '),
  ).toMatch(
    /^Equation 2\.2 We could not read this maths\. The part that draws it did not load\. Here is what was written:/,
  )
  await expect(page.locator('#a .ubc-problem')).toBeVisible()
  expect(await page.locator('#a').evaluate((each) => getComputedStyle(each).display)).toBe('block')
})
