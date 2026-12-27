import { expect, test, type Page } from '@playwright/test'
import { contrast } from './look.ts'
import { adjust, checkExamples, settle, sideways, tooSmall, visit, words } from './pages.ts'

const examples = ['line', 'six', 'side', 'sentence', 'place', 'problems', 'long', 'check', 'sent'].map(
  (name) => `examples/steps/${name}.html`,
)
checkExamples(examples)

// 1rem is 16 px here. These are the widths where a layout changes.
const namesFrom: Record<number, number> = { 4: 480, 5: 480, 6: 784, 7: 928 }
const besideFrom = 736

type Step = { name: string; to?: boolean; now?: boolean; note?: string; bad?: string }
type Layout = 'line' | 'side' | 'sentence' | 'place'
const layouts: Layout[] = ['line', 'side', 'sentence', 'place']

const names = [
  'About you',
  'Your courses',
  'Why you want to come',
  'Health and safety',
  'Money',
  'Emergency contacts',
  'Check and send',
]
/** Steps with the one at `now` as the current step. Each step before it has a link and a note. The second one has a problem. */
const some = (count: number, now = 3): Step[] =>
  names
    .slice(0, count)
    .map((name, i) =>
      i + 1 < now
        ? { name, to: true, ...(i === 1 ? { bad: '2 problems' } : { note: 'Done' }) }
        : { name, now: i + 1 === now },
    )
const sent: Step[] = [
  { name: 'Sent', note: 'January 14' },
  { name: 'Being read', now: true, note: 'Two people read it' },
  { name: 'Interview', note: 'January 28' },
  { name: 'Decision', note: 'By February 5' },
]

const list = (steps: Step[], layout?: string, more = '') =>
  `<nav aria-label="Steps"><ol class="steps" ${layout ? `data-ubc-layout="${layout}"` : ''} ${more}>${steps
    .map(
      ({ name, to, now, note, bad }) =>
        `<li${now ? ' aria-current="step"' : ''}>${to ? `<a href="#step">${name}</a>` : name}${note ? ` <small>${note}</small>` : ''}${bad ? ` <strong>${bad}</strong>` : ''}</li>`,
    )
    .join('')}</ol></nav>`
const form =
  '<form><label>Your name <input name="name"></label><button>Next</button> <button class="quiet">Back</button></form>'
const rest = `<div id="rest"><h1>Step 3: The page</h1>${form}</div>`

/** A page with one layout, as the documentation tells a developer to write it. */
const whole = (layout: Layout, steps: Step[], more = '') => {
  if (layout === 'sentence')
    return `<h1>The page</h1><details class="steps-fold" open><summary>Next: Money. <u>See all the steps</u></summary>${list(steps, layout, more)}</details>${form}`
  if (layout !== 'place') return `<div class="steps-page">${list(steps, layout, more)}${rest}</div>`
  return `<h1>The task</h1><ol class="steps" data-ubc-layout="place" role="list" ${more}>${steps
    .map(({ name, to, now, note, bad }) =>
      now
        ? `<li aria-current="step"><h2>${name}</h2><div>${form}</div></li>`
        : `<li><h2>${name}</h2>${note || bad ? `<p>${bad ? `<strong>${bad}</strong>` : note}</p>` : ''}${to ? `<a href="#step" aria-label="Change ${name}">Change</a>` : ''}</li>`,
    )
    .join('')}</ol>`
}

/** Puts HTML in a page, in a box as wide as `box`. The page has no frame, so it is the same with the script off. */
const show = async (page: Page, html: string, { box = 0, window = 1440, css = '', script = true, frame = '' } = {}) => {
  if (!page.url().startsWith('http') || !script) await visit(page, 'examples/steps/line.html', window, 900, script)
  await page.setViewportSize({ width: window, height: 900 })
  await page.evaluate(
    ([html, frame]) => {
      document.body.innerHTML = frame
        ? `${frame}<div id="box">${html}</div></ubc-app>`
        : `<main id="box">${html}</main>`
    },
    [html, frame] as const,
  )
  await adjust(page, `${box ? `#box { inline-size: ${box}px }` : ''} ${css}`)
  await settle(page)
}

/** What a person sees of each step: its box, its lines, and the words that are not cut off. */
const drawn = (page: Page) =>
  page.evaluate(() => {
    const round = (each: DOMRect) => [each.left, each.top, each.width, each.height].map((n) => Math.round(n * 2) / 2)
    return [...document.querySelectorAll('.steps > li')].map((li) => {
      const seen: string[] = []
      const walker = document.createTreeWalker(li, NodeFilter.SHOW_TEXT)
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent!.trim()) continue
        const range = document.createRange()
        range.selectNodeContents(walker.currentNode)
        const { left, top, width, height } = range.getClientRects()[0] ?? new DOMRect()
        const [x, y] = [left + width / 2, top + height / 2]
        let shown = width > 0 && height > 0
        for (
          let at: Element | null = walker.currentNode.parentElement;
          at && at !== li.parentElement;
          at = at.parentElement
        ) {
          const [box, style] = [at.getBoundingClientRect(), getComputedStyle(at)]
          if (style.display === 'none' || style.visibility !== 'visible') shown = false
          if (style.overflowY !== 'visible' && (x < box.left || x > box.right || y < box.top || y > box.bottom))
            shown = false
        }
        if (shown) seen.push(walker.currentNode.textContent!.trim())
      }
      const style = getComputedStyle(li)
      const mark = [li.querySelector(':scope > a'), li]
        .map((el) => el && getComputedStyle(el, '::before').content)
        .find((content) => content && content !== 'none')
      const name = [...(li.querySelector('h2, a')?.childNodes ?? li.childNodes)]
        .find((node) => node.nodeType === 3 && node.textContent!.trim())
        ?.textContent!.trim()
      return {
        name,
        box: round(li.getBoundingClientRect()),
        links: [...li.querySelectorAll(':scope > a')].map((a) => round(a.getBoundingClientRect())),
        seen,
        mark,
        above: [style.borderTopWidth, style.borderTopColor],
        beside: [style.borderInlineStartWidth, style.borderInlineStartColor],
        color: style.color,
        weight: style.fontWeight,
      }
    })
  })
type Drawn = Awaited<ReturnType<typeof drawn>>
const top = (each: Drawn[number]) => each.box[1]!
const bottom = (each: Drawn[number]) => each.box[1]! + each.box[3]!
/** Each step is below the one before it. */
const below = (all: Drawn) => all.every((each, i) => i === 0 || top(each) >= bottom(all[i - 1]!) - 0.5)
/** All steps are in one line. */
const across = (all: Drawn) =>
  all.every((each, i) => i === 0 || (Math.abs(top(each) - top(all[0]!)) < 8 && each.box[0]! > all[i - 1]!.box[0]!))
const allNames = (all: Drawn, steps: Step[]) => steps.every(({ name }, i) => all[i]!.seen.includes(name))
const noNames = (all: Drawn, steps: Step[]) => steps.every(({ name }, i) => !all[i]!.seen.includes(name))

/** The look: names across, only figures across, or rows with names. */
const look = async (page: Page, steps: Step[]) => {
  const all = await drawn(page)
  expect(all).toHaveLength(steps.length)
  if (across(all)) return allNames(all, steps) ? 'across' : noNames(all, steps) ? 'figures' : 'mixed'
  return below(all) && allNames(all, steps) ? 'rows' : 'mixed'
}

test.describe('line', () => {
  test('it is the default, also with the word line and with a word that we do not know', async ({ page }) => {
    for (const box of [900, 300]) {
      await show(page, list(some(6)), { box })
      const first = await drawn(page)
      expect(await look(page, some(6))).toBe(box === 900 ? 'across' : 'figures')
      for (const layout of ['line', 'sideways']) {
        await show(page, list(some(6), layout), { box })
        expect(await drawn(page), layout).toEqual(first)
      }
    }
  })

  test('the room of the steps decides, not the window: names across with room, and only figures without', async ({
    page,
  }) => {
    for (const count of [4, 5, 6, 7]) {
      await show(page, list(some(count)), { box: namesFrom[count] })
      expect(await look(page, some(count)), `${count} with room`).toBe('across')
      await show(page, list(some(count)), { box: namesFrom[count]! - 1 })
      expect(await look(page, some(count)), `${count} without room`).toBe('figures')
    }
  })

  test('with just enough room, long words of six or seven names stay whole', async ({ page }) => {
    for (const count of [6, 7]) {
      await visit(page, 'examples/steps/long.html', 1440)
      await page.locator('.steps').evaluate((ol, count) => {
        while (ol.children.length > count) ol.lastElementChild!.remove()
      }, count)
      await adjust(page, `nav { inline-size: ${namesFrom[count]}px }`)
      await settle(page)
      const broken = await page.locator('.steps > li').evaluateAll((all) =>
        all.flatMap((li) => {
          const text = (li.querySelector('a') ?? li).firstChild as Text
          return [...text.data.matchAll(/\S+/g)]
            .filter(({ 0: word, index }) => {
              const range = document.createRange()
              range.setStart(text, index)
              range.setEnd(text, index + word.length)
              return new Set([...range.getClientRects()].map(({ top }) => Math.round(top))).size > 1
            })
            .map(([word]) => word)
        }),
      )
      expect(broken, `${count} steps`).toEqual([])
    }
  })

  test('it changes when its room changes, and back', async ({ page }) => {
    await show(page, list(some(6)), { window: 1024 })
    for (const [width, expected] of [
      [1024, 'across'],
      [390, 'figures'],
      [1024, 'across'],
    ] as const) {
      await page.setViewportSize({ width, height: 800 })
      await settle(page)
      expect(await look(page, some(6))).toBe(expected)
    }
  })

  test('three steps keep their names across in a small space', async ({ page }) => {
    for (const window of [390, 320]) {
      await show(page, list(some(3, 2)), { window })
      expect(await look(page, some(3, 2))).toBe('across')
    }
  })

  test('a date keeps its name in a small space', async ({ page }) => {
    await show(page, list(sent), { window: 390 })
    expect(await look(page, sent)).toBe('rows')
    const all = await drawn(page)
    sent.forEach(({ name, note }, i) => expect(all[i]!.seen).toEqual([name, note]))
    // One future step with a note is enough, and a note beside a link is not.
    const one = some(5).map((step, i) => (i === 4 ? { ...step, note: 'By Friday' } : step))
    await show(page, list(one), { window: 390 })
    expect(await look(page, one)).toBe('rows')
  })

  test('data-ubc-names="all" and data-ubc-figures="none" show the names, one below the other', async ({ page }) => {
    for (const more of ['data-ubc-names="all"', 'data-ubc-figures="none"']) {
      await show(page, list(some(6), undefined, more), { window: 390 })
      expect(await look(page, some(6)), more).toBe('rows')
      const all = await drawn(page)
      expect(all[0]!.seen).toEqual(['About you', 'Done'])
      expect(all[1]!.seen).toEqual(['Your courses', '2 problems'])
      for (const each of all) expect(each.box[3]).toBeGreaterThanOrEqual(44)
      await show(page, list(some(6), undefined, more), { box: 900 })
      expect(await look(page, some(6)), more).toBe('across')
    }
  })

  test('with only figures, the words of a problem stay below their figure, with a link or without', async ({
    page,
  }) => {
    const steps = [...some(5), { name: 'Money again', bad: '1 problem' }]
    await show(page, list(steps), { window: 390 })
    const all = await drawn(page)
    expect(all.map((each) => each.seen)).toEqual([[], ['2 problems'], [], [], [], ['1 problem']])
    const [figure, words] = await page
      .locator('li:nth-child(2)')
      .evaluate((li) =>
        [li.querySelector('a')!, li.querySelector('strong')!].map((el) => el.getBoundingClientRect().toJSON()),
      )
    expect(words.top).toBeGreaterThanOrEqual(figure.bottom - 1)
    expect(words.left).toBeGreaterThanOrEqual(all[1]!.box[0]! - 1)
    expect(words.right).toBeLessThanOrEqual(all[1]!.box[0]! + all[1]!.box[2]! + 1)
  })

  test('the thick line is as low as the thin ones', async ({ page }) => {
    await show(page, list(some(6)))
    const low = (await drawn(page)).map((each) => top(each) + parseFloat(each.above[0]!))
    expect(Math.max(...low) - Math.min(...low)).toBeLessThanOrEqual(0.5)
  })
})

test.describe('side', () => {
  const page46 = (steps: Step[], layout: Layout = 'side') => whole(layout, steps)
  const places = (page: Page) =>
    page.evaluate(() => ['nav', '#rest'].map((each) => document.querySelector(each)!.getBoundingClientRect().toJSON()))

  test('the steps are beside the page from 46rem, and above it under that', async ({ page }) => {
    for (const count of [3, 4, 5, 7]) {
      await show(page, page46(some(count)), { box: besideFrom })
      let [nav, rest] = await places(page)
      expect(rest.left, `${count}: beside`).toBe(nav.right + 64)
      expect(rest.top).toBe(nav.top)
      expect(nav.width).toBe(240)
      expect(rest.right).toBeCloseTo(await page.locator('#box').evaluate((el) => el.getBoundingClientRect().right), 0)
      expect(await look(page, some(count))).toBe('rows')
      await show(page, page46(some(count)), { box: besideFrom - 1 })
      ;[nav, rest] = await places(page)
      expect(rest.top, `${count}: below`).toBeGreaterThan(nav.bottom)
      expect(rest.width).toBe(nav.width)
      expect(await look(page, some(count))).toBe(count < 5 ? 'rows' : count === 5 ? 'across' : 'figures')
    }
  })

  test('with five or more steps and little room, it is the same as line', async ({ page }) => {
    for (const [count, box] of [
      [5, 700],
      [7, 700],
      [5, 350],
      [7, 280],
    ] as const) {
      const both = []
      for (const layout of ['side', 'line'] as const) {
        await show(page, page46(some(count), layout), { box })
        both.push([await drawn(page), await places(page)])
      }
      expect(both[0], `${count} at ${box}`).toEqual(both[1])
    }
    await show(page, page46(some(7)), { box: 280 })
    expect(await look(page, some(7))).toBe('figures')
  })

  test('up to four steps are a short list with notes at the end and the line beside it', async ({ page }) => {
    await show(page, page46(sent), { window: 390 })
    const all = await drawn(page)
    expect(await look(page, sent)).toBe('rows')
    for (const each of all) {
      expect(each.above[0]).toBe('0px')
      expect(each.box[3]).toBeCloseTo(44, 0)
    }
    expect(all.map((each) => each.beside[0])).toEqual(['2px', '6px', '2px', '2px'])
    const ends = await page
      .locator('small')
      .evaluateAll((notes) => notes.map((note) => note.getBoundingClientRect().right))
    expect(new Set(ends.map(Math.round)).size).toBe(1)
  })

  test('in an app with its links in a column, it is the same as line, with the page below', async ({ page }) => {
    const frame =
      '<ubc-app layout="side" name="Course"><a slot="nav" href="/a">This week</a><a slot="nav" href="/b">Grades</a>'
    for (const count of [3, 4, 6]) {
      const both = []
      for (const layout of ['side', 'line'] as const) {
        await show(page, page46(some(count), layout), { frame })
        await expect
          .poll(() => page.evaluate(() => document.querySelector('ubc-app')!.matches(':state(column)')))
          .toBe(true)
        both.push([await drawn(page), await places(page)])
      }
      expect(both[0], String(count)).toEqual(both[1])
      expect(await look(page, some(count))).toBe('across')
      const [nav, rest] = await places(page)
      expect(rest.top).toBeGreaterThan(nav.bottom)
    }
  })

  test('it changes when its room changes, and back', async ({ page }) => {
    for (const count of [4, 6]) {
      await show(page, page46(some(count)), { window: 1280 })
      const before = [await drawn(page), await places(page)]
      await page.setViewportSize({ width: 600, height: 900 })
      await settle(page)
      const small = [await drawn(page), await places(page)]
      expect(await look(page, some(count))).toBe(count === 4 ? 'rows' : 'figures')
      await page.setViewportSize({ width: 1280, height: 900 })
      await settle(page)
      expect([await drawn(page), await places(page)], `${count} steps, wide again`).toEqual(before)
      await show(page, page46(some(count)), { window: 600 })
      expect(small, `${count} steps, small`).toEqual([await drawn(page), await places(page)])
    }
  })

  test('while the links of the app are in a menu, it is a column again', async ({ page }) => {
    const frame =
      '<ubc-app layout="side" name="Course"><a slot="nav" href="/a">This week</a><a slot="nav" href="/b">Grades</a>'
    await show(page, page46(some(4)), { frame, window: 860 })
    await expect.poll(() => page.evaluate(() => document.querySelector('ubc-app')!.matches(':state(menu)'))).toBe(true)
    const [nav, rest] = await places(page)
    expect(rest.left).toBeGreaterThan(nav.right)
    expect(rest.top).toBe(nav.top)
  })

  test('in an app, it changes when the links of the app go into a menu, and back', async ({ page }) => {
    const frame =
      '<ubc-app layout="side" name="Course"><a slot="nav" href="/a">This week</a><a slot="nav" href="/b">Grades</a>'
    const state = (name: string) =>
      expect
        .poll(() => page.evaluate((name) => document.querySelector('ubc-app')!.matches(`:state(${name})`), name))
        .toBe(true)
    await show(page, page46(some(4)), { frame, window: 1440 })
    await state('column')
    const before = [await drawn(page), await places(page)]
    await page.setViewportSize({ width: 860, height: 900 })
    await state('menu')
    await settle(page)
    const [nav, rest] = await places(page)
    expect(rest.left).toBeGreaterThan(nav.right)
    expect((await drawn(page)).map((each) => each.beside[0])).toEqual(['2px', '2px', '6px', '2px'])
    await page.setViewportSize({ width: 1440, height: 900 })
    await state('column')
    await settle(page)
    expect([await drawn(page), await places(page)]).toEqual(before)
  })

  test('without the wrapper it is the same as line', async ({ page }) => {
    for (const box of [900, 300]) {
      await show(page, list(some(5), 'side'), { box })
      const side = await drawn(page)
      await show(page, list(some(5)), { box })
      expect(side).toEqual(await drawn(page))
    }
  })

  test('the wrapper changes nothing around line', async ({ page }) => {
    for (const box of [900, 300]) {
      const both = []
      for (const html of [whole('line', some(5)), `<div>${list(some(5))}${rest}</div>`]) {
        await show(page, html, { box })
        both.push([
          await drawn(page),
          await words(page),
          await places(page),
          await page.locator('#box').evaluate((el) => el.getBoundingClientRect().toJSON()),
        ])
      }
      expect(both[0]).toEqual(both[1])
    }
  })
})

test.describe('sentence', () => {
  test('the sentence is the control: it is 44 px high, shows its focus, and opens the list', async ({ page }) => {
    await visit(page, 'examples/steps/sentence.html', 1280)
    const [summary, steps] = [page.locator('summary'), page.getByRole('navigation', { name: 'Steps' })]
    expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44)
    await expect(steps).toBeHidden()
    // With the keyboard, before any click. After a click, a browser can hide the ring.
    for (let i = 0; i < 12 && !(await summary.evaluate((el) => el === document.activeElement)); i++)
      await page.keyboard.press('Tab')
    await expect(summary).toBeFocused()
    expect(
      await summary.evaluate((el) => [getComputedStyle(el).outlineStyle, getComputedStyle(el).outlineWidth]),
    ).toEqual(['solid', '3px'])
    await page.locator('summary b').click()
    await expect(steps).toBeVisible()
    await page.keyboard.press('Enter')
    await expect(steps).toBeHidden()
    await page.keyboard.press('Space')
    await expect(steps).toBeVisible()
    await expect(summary).toBeFocused()
    await expect(steps.getByRole('listitem')).toHaveCount(6)
  })

  test('each line of a long sentence starts at the same place', async ({ page }) => {
    await visit(page, 'examples/steps/sentence.html', 320)
    const starts = await page.locator('summary').evaluate((summary) => {
      const range = document.createRange()
      range.selectNodeContents(summary)
      const lines = new Map<number, number>()
      for (const { bottom, left, width } of range.getClientRects())
        if (width) lines.set(Math.round(bottom / 12), Math.min(left, lines.get(Math.round(bottom / 12)) ?? Infinity))
      return [...lines.values()].map(Math.round)
    })
    expect(starts.length).toBeGreaterThan(1)
    expect(new Set(starts).size).toBe(1)
  })

  test('the list shows each name and note in a row', async ({ page }) => {
    for (const window of [1280, 320]) {
      await show(page, whole('sentence', some(6)), { window })
      expect(await look(page, some(6))).toBe('rows')
      const all = await drawn(page)
      expect(all.map((each) => each.above[0])).toEqual(['1px', '1px', '6px', '1px', '1px', '1px'])
      expect(all[1]!.seen).toEqual(['Your courses', '2 problems'])
    }
  })
})

test.describe('place', () => {
  const html = `<h1>Your application</h1><ol class="steps" data-ubc-layout="place" role="list">
    <li><h2>About you</h2><p>Ada Lee, third year</p><a href="#1" aria-label="Change about you">Change</a></li>
    <li><h2>Your courses</h2><p><strong>2 problems</strong></p><a href="#2" aria-label="Change your courses">Change</a></li>
    <li><h2>Sent</h2><p>January 14</p></li>
    <li aria-current="step"><h2>Step 4 of 6: Being read</h2><div id="page"><p>Two people read it.</p></div></li>
    <li><h2>Interview</h2><p>January 28</p></li>
    <li><h2>Decision</h2></li></ol>`
  const parts = (page: Page, selector: string) =>
    page.locator(selector).evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect))

  test('from 46rem the parts of a step are beside each other, and under that they are below each other', async ({
    page,
  }) => {
    for (const box of [besideFrom, besideFrom - 1]) {
      await show(page, html, { box })
      const [name, words, link] = [
        (await parts(page, 'li h2'))[0]!,
        (await parts(page, 'li > p'))[0]!,
        (await parts(page, 'li > a'))[0]!,
      ]
      const [heading, content, ol] = [
        (await parts(page, 'li h2'))[3]!,
        (await parts(page, '#page'))[0]!,
        (await parts(page, 'ol'))[0]!,
      ]
      expect(link.right).toBeCloseTo(ol.right, 0)
      expect(heading.left).toBeCloseTo(ol.left, 0)
      if (box === besideFrom) {
        expect(words.left).toBeGreaterThan(name.left + 100)
        expect(words.left).toBeCloseTo(content.left, 0)
        expect(content.top).toBeCloseTo(heading.top, 0)
      } else {
        expect(words.top).toBeGreaterThanOrEqual(name.bottom - 1)
        expect(words.left).toBeCloseTo(name.left, 0)
        expect(content.top).toBeGreaterThan(heading.bottom)
        expect(content.width).toBeCloseTo(ol.width, 0)
      }
    }
  })

  test('a finished step has heavy words, a later one has light words, and a problem is red and in words', async ({
    page,
  }) => {
    await show(page, html)
    const weights = await page
      .locator('li h2')
      .evaluateAll((all) => all.map((el) => Number(getComputedStyle(el).fontWeight)))
    expect(weights).toEqual([800, 800, 800, 800, 500, 500])
    const colors = await page.locator('li').evaluateAll((all) => all.map((el) => getComputedStyle(el).color))
    expect(new Set(colors.slice(0, 4)).size).toBe(1)
    expect(colors[4]).not.toBe(colors[0])
    expect(await page.locator('li strong').evaluate((el) => getComputedStyle(el).color)).toBe('rgb(179, 38, 30)')
    expect((await drawn(page)).map((each) => each.above[0])).toEqual(['1px', '1px', '1px', '6px', '1px', '1px'])
  })

  test('it is right in a nav too, and in an app with its links in a column', async ({ page }) => {
    for (const window of [1280, 390]) {
      await show(page, html, { window })
      const plain = (await drawn(page)).map(({ box, above }) => [box[2], box[3], above])
      await show(
        page,
        `<nav aria-label="Steps">${html}</nav>`.replace(
          '<nav aria-label="Steps"><h1>Your application</h1>',
          '<h1>Your application</h1><nav aria-label="Steps">',
        ),
        { window },
      )
      expect(
        (await drawn(page)).map(({ box, above }) => [box[2], box[3], above]),
        String(window),
      ).toEqual(plain)
    }
    await show(page, html, {
      window: 1440,
      frame: '<ubc-app layout="side" name="Course"><a slot="nav" href="/a">This week</a>',
    })
    await expect
      .poll(() => page.evaluate(() => document.querySelector('ubc-app')!.matches(':state(column)')))
      .toBe(true)
    expect(below(await drawn(page))).toBe(true)
    expect(await sideways(page)).toBe(0)
    const [name, words] = [(await parts(page, 'li h2'))[0]!, (await parts(page, 'li > p'))[0]!]
    expect(words.left).toBeGreaterThan(name.left + 100)
  })

  test('the current step can have only a heading', async ({ page }) => {
    for (const window of [1280, 320]) {
      await show(page, html.replace(/<div id="page">.*?<\/div>/, ''), { window })
      expect(await sideways(page)).toBe(0)
      expect(below(await drawn(page))).toBe(true)
    }
  })

  test('the form keeps the words of the page: their line height, weight and colour', async ({ page }) => {
    await show(page, html)
    const now = await page
      .locator('#page p')
      .evaluate((el) => [getComputedStyle(el).lineHeight, getComputedStyle(el).fontWeight, getComputedStyle(el).color])
    await show(page, '<p id="plain">Two people read it.</p>')
    expect(now).toEqual(
      await page
        .locator('#plain')
        .evaluate((el) => [
          getComputedStyle(el).lineHeight,
          getComputedStyle(el).fontWeight,
          getComputedStyle(el).color,
        ]),
    )
  })
})

test('a screen reader gets the list, the figures, the names, the notes and the current step, also when only figures show', async ({
  page,
  browserName,
}) => {
  for (const [layout, window] of [
    ['line', 1280],
    ['line', 390],
    ['side', 1280],
    ['side', 390],
    ['sentence', 390],
  ] as const) {
    await show(page, whole(layout, some(5)), { window })
    await expect(page.getByRole('navigation', { name: 'Steps' }), `${layout} at ${window}`).toMatchAriaSnapshot(`
      - navigation "Steps":
        - list:
          - listitem:
            - link "1 About you"
            - text: Done
          - listitem:
            - link "2 Your courses"
            - strong: 2 problems
          - listitem: 3 Why you want to come
          - listitem: 4 Health and safety
          - listitem: 5 Money
    `)
    // Playwright works out the names itself. Chromium also says what it gives to a screen reader.
    if (browserName === 'chromium') {
      const { nodes } = await (await page.context().newCDPSession(page)).send('Accessibility.getFullAXTree')
      // The browser gives the tree level by level. A person hears it branch by branch.
      const byId = new Map(nodes.map((node) => [node.nodeId, node]))
      const heard = (node: (typeof nodes)[number]): typeof nodes => [
        node,
        ...(node.childIds ?? []).flatMap((id) => (byId.has(id) ? heard(byId.get(id)!) : [])),
      ]
      const said = (role: string) =>
        heard(nodes[0]!)
          .filter((node) => !node.ignored && node.role?.value === role)
          .map((node) => String(node.name?.value).replace(/\s+/g, ' ').trim())
      expect(said('link'), `${layout} at ${window}`).toEqual(['1 About you', '2 Your courses'])
      expect(said('listitem').length, `${layout} at ${window}`).toBe(5)
      expect(said('StaticText').join(' ').replace(/\s+/g, ' '), `${layout} at ${window}`).toContain(
        '1 About you Done 2 Your courses 2 problems 3 Why you want to come 4 Health and safety 5 Money',
      )
    }
  }
})

test('the words of a problem show in every layout and at every width', async ({ page }) => {
  for (const layout of layouts)
    for (const window of [1280, 768, 390, 320]) {
      await show(page, whole(layout, some(6)), { window })
      expect((await drawn(page))[1]!.seen, `${layout} at ${window}`).toContain('2 problems')
    }
})

test.describe('sizes', () => {
  /** What is wrong with the links of the steps: too low, too narrow, or one on top of another. */
  const badLinks = (page: Page) =>
    page.locator('.steps a, summary').evaluateAll((all) => {
      const boxes = all.map((el) => el.getBoundingClientRect())
      return boxes.flatMap((a, i) => [
        ...(a.height < 43.9 || a.width < 23.9 ? [`${i} is ${a.width} by ${a.height}`] : []),
        ...boxes
          .slice(i + 1)
          .filter(
            (b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5,
          )
          .map(() => `${i} is on another`),
      ])
    })
  const cut = async (page: Page, window: number) => {
    // A note that only a screen reader gets is in a box of 1 px.
    const hidden = await page
      .locator('.steps small')
      .evaluateAll((notes) =>
        notes.filter((note) => note.getBoundingClientRect().width <= 1).map((note) => note.textContent),
      )
    // When only figures show, a name is cut off, and its box can be anywhere.
    for (const each of await drawn(page)) if (each.name && !each.seen.includes(each.name)) hidden.push(each.name)
    return (await words(page))
      .filter(({ text, left, right }) => !hidden.includes(text) && (left < 0 || right > window + 0.5))
      .map(({ text }) => text.slice(0, 40))
  }
  const spacing =
    '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }'

  for (const layout of layouts)
    test(`${layout}: 3 to 7 steps fit from 320 to 1920 px, with large links`, async ({ page }) => {
      test.slow()
      for (const count of [3, 4, 5, 6, 7])
        for (const window of [320, 390, 540, 768, 1024, 1920]) {
          await show(page, whole(layout, some(count, count)), { window })
          const what = `${count} at ${window}`
          expect(await badLinks(page), what).toEqual([])
          expect(await sideways(page), what).toBe(0)
          expect(await cut(page, window), what).toEqual([])
          expect(await tooSmall(page), what).toEqual([])
        }
    })

  for (const layout of layouts)
    test(`${layout}: long names, large text, wide spacing and right-to-left writing fit`, async ({ page }) => {
      test.slow()
      const forty = 'Accessibility and accommodation needs, 2'
      const long = (name: string) => some(5, 4).map((step, i) => (i === 1 || i === 3 ? { ...step, name } : step))
      for (const [what, steps, css] of [
        ['40 letters', long(forty), ''],
        ['2,000 letters with no space', long('W'.repeat(2000)), ''],
        ['a long note', some(5, 4).map((step) => (step.note ? { ...step, note: 'W'.repeat(60) } : step)), ''],
        ['text of 200%', some(6, 4), ':root { font-size: 200% }'],
        ['three steps at 200%', some(3, 2), ':root { font-size: 200% }'],
        ['wide spacing', some(6, 4), spacing],
        ['right-to-left', long('عن المشروع'), 'body { direction: rtl }'],
      ] as const)
        for (const window of [320, 768, 1280]) {
          await show(page, whole(layout, [...steps]), { window, css })
          expect(await sideways(page), `${what} at ${window}`).toBe(0)
          expect(await badLinks(page), `${what} at ${window}`).toEqual([])
          expect(await cut(page, window), `${what} at ${window}`).toEqual([])
        }
    })

  test('right-to-left writing is a mirror of left-to-right', async ({ page }) => {
    for (const layout of layouts)
      for (const window of [1280, 390]) {
        const both: Drawn[] = []
        for (const css of ['', 'body { direction: rtl }']) {
          await show(page, whole(layout, some(4)), { window, css })
          both.push(await drawn(page))
        }
        const mirror = both[1]!.map((each) => ({
          ...each,
          box: [window - each.box[0]! - each.box[2]!, ...each.box.slice(1)],
          links: each.links.map((a) => [window - a[0]! - a[2]!, ...a.slice(1)]),
        }))
        const numbers = (all: { box: number[]; links: number[][] }[]) =>
          all.flatMap(({ box, links }) => [box, ...links]).flat()
        const [a, b] = [numbers(both[0]!), numbers(mirror)]
        expect(Math.max(...a.map((n, i) => Math.abs(n - b[i]!))), `${layout} at ${window}`).toBeLessThanOrEqual(1)
      }
  })
})

test('ten steps have the figures 1 to 10', async ({ page }) => {
  const ten = Array.from({ length: 10 }, (_, i) => ({ name: 'Money', to: i < 9 }))
  await show(page, list(ten))
  await expect(page.locator('.steps a')).toHaveCount(9)
  for (const [i, link] of (await page.locator('.steps a').all()).entries())
    await expect(link).toHaveAccessibleName(`${i + 1} Money`)
  expect((await drawn(page))[9]!.mark).toContain('counter')
  expect(
    await page.locator('.steps li').evaluateAll((all) => all.map((li) => getComputedStyle(li).counterIncrement)),
  ).toEqual(Array(10).fill('ubc-step 1'))
})

test('the focus ring of each link is whole', async ({ page }) => {
  for (const [layout, window] of [
    ['line', 1280],
    ['line', 390],
    ['line', 320],
    ['side', 1280],
    ['side', 390],
    ['sentence', 390],
    ['place', 390],
  ] as const) {
    await show(page, whole(layout, some(7, 5)), { window })
    const links = page.locator('.steps a')
    for (let i = 0; i < 4; i++) {
      await links.nth(i).focus()
      await page.keyboard.press('Shift')
      const ring = await links.nth(i).evaluate((el) => {
        const [box, style] = [el.getBoundingClientRect(), getComputedStyle(el)]
        const out = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset)
        const notes = [...el.parentElement!.querySelectorAll('small, strong')]
          .filter((note) => note.getBoundingClientRect().width > 1)
          .map((note) => {
            const range = document.createRange()
            range.selectNodeContents(note)
            const { left, right, top, bottom } = range.getBoundingClientRect()
            // The letters: some fonts have a box that is higher than the line, with no letter there.
            const spare = Math.max(0, bottom - top - parseFloat(getComputedStyle(note).fontSize)) / 2
            return { left, right, top: top + spare, bottom: bottom - spare }
          })
          .filter(
            (note) =>
              note.left < box.right + out &&
              note.right > box.left - out &&
              note.top < box.bottom + out &&
              note.bottom > box.top - out,
          )
        const whole = [box.left - out >= 0, box.right + out <= innerWidth, box.top - out >= 0]
        for (let at = el.parentElement; at; at = at.parentElement) {
          const [clip, each] = [at.getBoundingClientRect(), getComputedStyle(at)]
          if (at !== document.body && at !== document.documentElement && each.overflowY !== 'visible')
            whole.push(
              clip.left <= box.left - out &&
                clip.right >= box.right + out &&
                clip.top <= box.top - out &&
                clip.bottom >= box.bottom + out,
            )
        }
        return { style: style.outlineStyle, whole: whole.every(Boolean), notes: notes.length }
      })
      expect(ring, `${layout} at ${window}, link ${i + 1}`).toEqual({ style: 'solid', whole: true, notes: 0 })
    }
  }
})

test('data-ubc-figures="none" takes the figures away in each layout, and leaves no space', async ({ page }) => {
  for (const layout of layouts)
    for (const window of [1280, 390]) {
      const starts = async () =>
        page.evaluate(() =>
          [...document.querySelectorAll('.steps > li')].map((li) => {
            const range = document.createRange()
            range.selectNodeContents(li.querySelector('h2, a') ?? li)
            const [box, style] = [li.getBoundingClientRect(), getComputedStyle(li)]
            return Math.round(
              range.getClientRects()[0]!.left -
                box.left -
                parseFloat(style.borderLeftWidth) -
                parseFloat(style.paddingLeft),
            )
          }),
        )
      await show(page, whole(layout, some(5)), { window })
      expect((await drawn(page))[0]!.mark).toMatch(/"1\s?"/)
      await show(page, whole(layout, some(5), 'data-ubc-figures="none"'), { window })
      const all = await drawn(page)
      expect(
        all.every((each) => !/[^"\s]/.test(each.mark ?? '')),
        `${layout} at ${window}`,
      ).toBe(true)
      expect(allNames(all, some(5)), `${layout} at ${window}`).toBe(true)
      expect(await starts(), `${layout} at ${window}`).toEqual([0, 0, 0, 0, 0])
      await expect(page.locator('.steps a').first()).toHaveAccessibleName(
        layout === 'place' ? 'Change About you' : 'About you',
      )
    }
})

test.describe('the look', () => {
  test('the named values change the lines, their thickness and the column', async ({ page }) => {
    const css = `:root { --ubc-steps-line: rgb(1, 1, 1); --ubc-steps-done-line: rgb(2, 2, 2); --ubc-steps-current-line: rgb(3, 3, 3);
      --ubc-steps-line-width: 4px; --ubc-steps-current-line-width: 10px; --ubc-steps-side-width: 200px; --ubc-steps-side-gap: 30px }`
    for (const layout of layouts) {
      await show(page, whole(layout, some(5)), { css })
      const lines = (await drawn(page)).map((each) => (layout === 'side' ? each.beside : each.above).join(' '))
      const quiet = layout === 'sentence' || layout === 'place'
      const [done, later] = quiet ? ['2px rgb(1, 1, 1)', '2px rgb(1, 1, 1)'] : ['4px rgb(2, 2, 2)', '4px rgb(1, 1, 1)']
      expect(lines, layout).toEqual([done, done, '10px rgb(3, 3, 3)', later, later])
      if (layout === 'side')
        expect(
          await page.evaluate(() => [
            document.querySelector('nav')!.getBoundingClientRect().width,
            document.querySelector('#rest')!.getBoundingClientRect().left -
              document.querySelector('nav')!.getBoundingClientRect().right,
          ]),
        ).toEqual([200, 30])
    }
  })

  test('the line of the current step and of a finished one is 3 to 1 on the page, and all words are 4.5 to 1', async ({
    page,
  }) => {
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await show(page, list(some(5)))
      const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
      const all = await drawn(page)
      for (const each of all.slice(0, 3)) expect(contrast(each.above[1]!, ground)).toBeGreaterThanOrEqual(3)
      for (const color of await page
        .locator('.steps :is(li, a, small, strong)')
        .evaluateAll((els) => els.map((el) => getComputedStyle(el).color)))
        expect(contrast(color, ground)).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('forced colours keep the thick line of the current step', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
    for (const layout of layouts)
      for (const window of [1280, 390]) {
        await show(page, whole(layout, some(5)), { window })
        const all = await drawn(page)
        const thick = all.map((each) => Math.max(parseFloat(each.above[0]!), parseFloat(each.beside[0]!)))
        expect(thick[2], `${layout} at ${window}`).toBeGreaterThanOrEqual(2 * thick[0]!)
        expect(new Set([thick[0], thick[1], thick[3], thick[4]]).size).toBe(1)
        const ground = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
        const isBeside = parseFloat(all[2]!.beside[0]!) > 0
        for (const each of all)
          expect(isBeside ? each.beside[1] : each.above[1], `${layout} at ${window}`).not.toBe(ground)
      }
  })

  test('paper has every name, also in a narrow column and in a closed sentence', async ({ page, browserName }) => {
    await show(page, list(some(6)), { window: 390 })
    expect(await look(page, some(6))).toBe('figures')
    await page.emulateMedia({ media: 'print' })
    expect(await look(page, some(6))).toBe('rows')
    for (const layout of ['side', 'place'] as const)
      for (const window of [720, 390]) {
        await show(page, whole(layout, some(6)), { window })
        const all = await drawn(page)
        expect(allNames(all, some(6)), `${layout} at ${window}`).toBe(true)
        expect(all[1]!.seen).toContain('2 problems')
        expect(await sideways(page)).toBe(0)
      }
    await show(page, whole('sentence', some(6)).replace(' open', ''))
    const knows = await page.evaluate(() => CSS.supports('selector(::details-content)'))
    test.skip(!knows, `${browserName} does not know ::details-content`)
    expect((await page.locator('.steps').boundingBox())!.height).toBeGreaterThan(200)
  })

  test('a list without the class has none of its look', async ({ page }) => {
    await show(
      page,
      '<nav aria-label="Other"><ol><li><a href="#1">One</a> <small>Done</small></li></ol></nav><details><summary>More <u>words</u></summary></details>',
    )
    expect(
      await page.evaluate(() => {
        const [nav, ol, li, summary] = ['nav', 'ol', 'li', 'summary'].map((each) =>
          getComputedStyle(document.querySelector(each)!),
        )
        return [
          nav!.containerType,
          nav!.marginBottom,
          ol!.listStyleType,
          ol!.containerType,
          li!.display,
          li!.borderTopWidth,
          summary!.cursor,
        ]
      }),
    ).toEqual(['normal', '0px', 'decimal', 'normal', 'list-item', '0px', 'auto'])
  })

  test('the class on something that is not an ordered list changes nothing', async ({ page }) => {
    await show(page, '<div class="steps"><div id="inner">One</div></div><ul class="steps"><li>One <b>two</b></li></ul>')
    expect(
      await page.evaluate(() =>
        ['div.steps', '#inner', 'ul', 'li']
          .map((each) => getComputedStyle(document.querySelector(each)!))
          .map((s) => [s.containerType, s.display, s.borderTopWidth, s.listStyleType].join(' ')),
      ),
    ).toEqual(['normal block 0px disc', 'normal block 0px disc', 'normal block 0px disc', 'normal list-item 0px disc'])
  })

  test('a list in a row of the app, or in a box that fits its content, has a width', async ({ page }) => {
    for (const css of ['.part { display: flex }', '.part { float: left }'])
      for (const html of [list(some(5)), whole('side', some(5)), whole('place', some(3))]) {
        await show(page, `<div class="part">${html}</div>`, { css })
        for (const { width } of await page
          .locator('.steps')
          .evaluateAll((all) => all.map((el) => el.getBoundingClientRect().toJSON())))
          expect(width, css).toBeGreaterThanOrEqual(240)
        // With large text, that width is more than a phone has.
        await show(page, `<div class="part">${html}</div>`, { css: `${css} :root { font-size: 200% }`, window: 320 })
        expect(await sideways(page), `${css} at 200%`).toBe(0)
      }
  })

  test('Next and Back are beside each other, with space above them', async ({ page }) => {
    for (const path of examples.filter((path) => !/sent\.html/.test(path)))
      for (const width of [1280, 320]) {
        await visit(page, path, width)
        const { next, back, before } = await page.evaluate(() => {
          const [next, back] = [...document.querySelectorAll('form > button')]
          return {
            next: next!.getBoundingClientRect().toJSON(),
            back: back!.getBoundingClientRect().toJSON(),
            before: (
              next!.previousElementSibling!.querySelector('input, textarea') ?? next!.previousElementSibling!
            ).getBoundingClientRect().bottom,
          }
        })
        // On a phone, a form with ubc-choice has buttons as wide as the page. That is a rule of the choice.
        const space =
          back.width === next.width && back.left === next.left ? back.top - next.bottom : back.left - next.right
        if (back.left !== next.left) expect(back.top).toBe(next.top)
        expect(space, `${path} at ${width}`).toBeGreaterThanOrEqual(8)
        expect(space, `${path} at ${width}`).toBeLessThanOrEqual(16)
        expect(next.top - before).toBeGreaterThanOrEqual(16)
      }
  })
})

test('in a band with its own colours, every word is 4.5 to 1, in light and dark', async ({ page }) => {
  const band = '.band { --ubc-band-background: #0b4f46; --ubc-band-text: #fff }'
  const answers =
    '<dl class="answers"><div><dt>Title</dt><dd>Glaciers <strong>Too short</strong></dd><dd><a href="#1" aria-label="Change title">Change</a></dd></div></dl>'
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    for (const html of [
      ...layouts.map((layout) => whole(layout, some(5)).replace(/<form>.*?<\/form>/g, '')),
      answers,
    ]) {
      await show(page, `<section data-ubc-band class="band">${html}</section>`, { css: band })
      const colors = await page
        .locator('.band :is(li, li a, small, strong, summary, u, dt, dd, dd a)')
        .evaluateAll((all) =>
          all.map((el) => {
            let at: Element = el
            while (getComputedStyle(at).backgroundColor === 'rgba(0, 0, 0, 0)') at = at.parentElement!
            return {
              what: el.outerHTML,
              color: getComputedStyle(el).color,
              ground: getComputedStyle(at).backgroundColor,
            }
          }),
        )
      expect(colors.length).toBeGreaterThan(3)
      expect(colors.filter(({ color, ground }) => contrast(color, ground) < 4.5)).toEqual([])
    }
  }
})

test('the words below a wrong field have the bad colour, and the field says them', async ({ page }) => {
  await visit(page, 'examples/steps/problems.html')
  for (const [name, words] of [
    ['Your biology course', 'Write the number of a course, such as BIOL 230.'],
    ['Your grade in it, in percent', 'Write a number from 0 to 100.'],
  ] as const) {
    await expect(page.getByLabel(name)).toHaveAccessibleDescription(words)
    const bad = await page
      .locator('.steps strong')
      .first()
      .evaluate((el) => getComputedStyle(el).color)
    expect(await page.getByText(words).evaluate((el) => getComputedStyle(el).color)).toBe(bad)
  }
})
