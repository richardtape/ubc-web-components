import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { startClass } from './class-server.ts'
import { extrasReady } from './open.ts'
import { adjust, axe, checkExamples, listen, settle, sideways, tooSmall, visit } from './pages.ts'

// A person adds a note to exact words of ubc-notes: by mouse, by touch and by keyboard.

const path = 'examples/notes/write.html'
checkExamples([path])

const layouts = ['margin', 'between', 'one'] as const
const essay = [
  'Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight. Dark materials such as asphalt reflect only a small part of it, so they become very hot.',
  'After sunset this heat comes out slowly. Tall buildings make the problem worse, because they block the view of the sky. Everybody knows that trees fix this.',
  'In the countryside the ground cools faster. Plants also use energy to turn water into vapour, and this keeps the air cooler in the day.',
].join(' ')
const paragraph = essay.slice(essay.indexOf('In the countryside'))
/** What a note on these words must post. */
const posted = (quote: string, note: string, at = essay.indexOf(quote)) => ({
  quote,
  note,
  before: essay.slice(Math.max(0, at - 32), at),
  after: essay.slice(at + quote.length, at + quote.length + 32),
  at: `${at}`,
})

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const box = (page: Page) => page.getByRole('textbox', { name: 'Your note' })
const form = (page: Page) => page.locator('ubc-notes form')
const quoted = (page: Page) => form(page).locator('blockquote')
const pick = (page: Page) => button(page, 'Add a note to these words')
/** Presses the button of the selection, and waits until the person can write. */
const begin = async (page: Page) => {
  await pick(page).click()
  await expect(box(page)).toBeFocused()
}
const lit = (page: Page) =>
  page.evaluate(() =>
    [...(CSS.highlights.get('ubc-note-lit') ?? [])].map((range) => (range as Range).toString()).join(''),
  )
const focused = (page: Page) => page.evaluate(() => document.activeElement!.textContent)

/** Selects from the start of the first words to the end of the last ones, as a finger does. */
const select = async (page: Page, from: string, to = from) => {
  await page.evaluate(
    ([from, to]) => {
      const find = (words: string) => {
        const all = document.createTreeWalker(document.querySelector('article')!, NodeFilter.SHOW_TEXT)
        while (all.nextNode())
          if (all.currentNode.textContent!.includes(words))
            return [all.currentNode, all.currentNode.textContent!.indexOf(words)] as const
        throw new Error(`no ${words}`)
      }
      const [[first, start], [last, end]] = [find(from!), find(to!)]
      getSelection()!.setBaseAndExtent(first, start, last, end + to!.length)
    },
    [from, to],
  )
  await settle(page)
}
/** A real drag with the mouse, from the first letter to the last one. */
const drag = async (page: Page, words: string) => {
  const [from, to] = await page.evaluate((words) => {
    const all = document.createTreeWalker(document.querySelector('article')!, NodeFilter.SHOW_TEXT)
    while (all.nextNode() && !all.currentNode.textContent!.includes(words));
    const at = all.currentNode.textContent!.indexOf(words)
    const range = document.createRange()
    range.setStart(all.currentNode, at)
    range.setEnd(all.currentNode, at + words.length)
    const boxes = [...range.getClientRects()]
    const [first, last] = [boxes[0]!, boxes.at(-1)!]
    return [
      [first.left + 1, first.top + first.height / 2],
      [last.right - 1, last.top + last.height / 2],
    ] as const
  }, words)
  await page.mouse.move(...from)
  await page.mouse.down()
  await page.mouse.move((from[0] + to[0]) / 2, to[1], { steps: 4 })
  await page.mouse.move(...to, { steps: 4 })
  await page.mouse.up()
}
const setLayout = async (page: Page, layout: string) => {
  await page.locator('ubc-notes').evaluate((notes, layout) => notes.setAttribute('layout', layout), layout)
  await settle(page)
}
/** Whether two boxes share a point. */
const covers = (page: Page) =>
  page.evaluate(() => {
    const button = document.querySelector('.ubc-notes-pick')!.getBoundingClientRect()
    return [...getSelection()!.getRangeAt(0).getClientRects()].some(
      (each) =>
        each.left < button.right && each.right > button.left && each.top < button.bottom && each.bottom > button.top,
    )
  })

/** The app: it stores what comes, and shows the page again. */
const start = async (page: Page, layout = 'margin') => {
  const notes: Record<string, string>[] = []
  const html = (await readFile(new URL(`../${path}`, import.meta.url), 'utf8')).replace(
    '<ubc-notes layout="margin"',
    `<ubc-notes layout="${layout}"`,
  )
  const server = await startClass({
    routes: {
      'GET /essays/7': ({ send }) => send(200, html),
      'POST /essays/7/notes': async ({ form, send }) => {
        notes.push(Object.fromEntries(await form()))
        send(303, '', { location: '/essays/7' })
      },
    },
  })
  await page.goto(`${server.url}/essays/7`)
  await extrasReady(page)
  await settle(page)
  return { notes, close: server.close }
}
const save = async (page: Page) => {
  await Promise.all([page.waitForEvent('load'), button(page, 'Save the note').click()])
}

for (const layout of layouts)
  test(`${layout}: with the mouse, a person selects words, and the note is posted with its place`, async ({ page }) => {
    const said = listen(page)
    const { notes, close } = await start(page, layout)
    await expect(pick(page)).toBeHidden()
    await drag(page, 'ore he') // it grows to whole words
    await expect(pick(page)).toBeVisible()
    await expect(form(page)).toBeHidden() // people select to copy too
    expect(await covers(page)).toBe(false)
    await begin(page)
    await expect(quoted(page)).toHaveText('store heat')
    await expect(page.getByLabel('The words that your note is about')).toBeHidden()
    await expect(pick(page)).toBeHidden()
    expect(await lit(page)).toBe('store heat')
    await page.keyboard.type('Which one?')
    await save(page)
    expect(notes).toEqual([posted('store heat', 'Which one?')])
    expect(said).toEqual([])
    await close()
  })

test.describe('on a phone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 700 } })
  test.skip(({ browserName }) => browserName === 'firefox', 'Playwright has no phone with Firefox')
  for (const layout of layouts)
    test(`${layout}: with a finger, the button stands at the bottom, and a selection that goes at the press loses nothing`, async ({
      page,
    }) => {
      const { notes, close } = await start(page, layout)
      await page.evaluate(() => {
        let count = 0
        new MutationObserver((all) => {
          count += all.length
          document.title = `${count}`
        }).observe(document.querySelector('ubc-notes')!, {
          subtree: true,
          childList: true,
          attributes: true,
          characterData: true,
        })
      })
      await select(page, 'the ground')
      await expect(pick(page)).toBeInViewport({ ratio: 1 })
      const changes = await page.title()
      await select(page, 'the ground cools') // the person moves a handle
      await select(page, 'the ground cools faster')
      expect(await page.title()).toBe(changes)
      expect(await covers(page)).toBe(false)
      // Safari on a phone takes the selection away before the click comes.
      await pick(page).evaluate((each) => {
        each.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }))
        getSelection()!.removeAllRanges()
      })
      await settle(page)
      await pick(page).tap()
      await expect(quoted(page)).toHaveText('the ground cools faster')
      await box(page).fill('How much?')
      await save(page)
      expect(notes).toEqual([posted('the ground cools faster', 'How much?')])
      await close()
    })
  test('the button goes to the top when the selected words are at the bottom', async ({ page }) => {
    await visit(page, path, 390, 700)
    await page.evaluate(() => {
      const last = document.querySelector('article p:last-of-type')!
      last.append(' The end.')
      document
        .querySelector('ubc-notes')!
        .after(Object.assign(document.createElement('p'), { textContent: 'More. '.repeat(900) }))
      scrollBy(0, last.getBoundingClientRect().bottom - innerHeight + 4)
    })
    await settle(page)
    await select(page, 'The end.')
    await expect(pick(page)).toBeInViewport({ ratio: 1 })
    expect(await covers(page)).toBe(false)
  })
})

for (const layout of layouts)
  test(`${layout}: with the keyboard alone, a person chooses a sentence, makes it shorter and posts it`, async ({
    page,
  }) => {
    const { notes, close } = await start(page, layout)
    await page.evaluate(() => {
      const region = document.querySelector('ubc-notes')!.shadowRoot.querySelector('[role="status"]')!
      new MutationObserver(() => {
        if (region.textContent) console.log(region.textContent)
      }).observe(region, { childList: true, characterData: true, subtree: true })
    })
    const said = listen(page)
    await button(page, 'Add a note').press('Enter')
    await expect(
      page.getByText('Choose the sentence that your note is about. You can make it shorter next.'),
    ).toBeVisible()
    await expect(button(page, 'Next sentence')).toBeFocused()
    expect(await lit(page)).toBe('Cities stay warm at night because they store heat.')
    await expect(button(page, 'Sentence before')).toBeDisabled()
    await expect.poll(() => said.at(-1)).toContain('Cities stay warm at night because they store heat.')
    for (let i = 0; i < 6; i++) await page.keyboard.press('Enter')
    await settle(page)
    await expect.poll(() => said.at(-1)).toContain('In the countryside the ground cools faster.')
    await button(page, 'Sentence before').press('Enter')
    await settle(page)
    expect(await lit(page)).toBe('Everybody knows that trees fix this.')
    await button(page, 'Choose this sentence').press('Enter')
    await expect(box(page)).toBeFocused()
    await page.keyboard.type('A source?')
    await button(page, 'Start one word later').press('Enter')
    await button(page, 'Start one word later').press('Enter')
    await expect(quoted(page)).toHaveText('that trees fix this.')
    await button(page, 'End one word earlier').press('Enter')
    await button(page, 'End one word earlier').press('Enter')
    await expect(quoted(page)).toHaveText('that trees')
    await expect(button(page, 'End one word earlier')).toBeFocused()
    await expect.poll(() => said.at(-1)).toBe('that trees')
    expect(await lit(page)).toBe('that trees')
    await expect(button(page, 'End one word earlier')).toBeEnabled()
    await button(page, 'End one word earlier').press('Enter')
    await expect(button(page, 'End one word earlier')).toBeDisabled()
    await button(page, 'End one word earlier').press('Enter')
    await expect(quoted(page)).toHaveText('that')
    await expect(box(page)).toHaveValue('A source?')
    await save(page)
    expect(notes).toEqual([posted('that', 'A source?', essay.indexOf('that trees'))])
    await close()
  })

for (const layout of layouts)
  test(`${layout}: while choosing, a press on a sentence takes it, and the marked sentence stays in sight below the row`, async ({
    page,
  }) => {
    await visit(page, path, 1280, 420)
    await setLayout(page, layout)
    await button(page, 'Add a note').click()
    for (let i = 0; i < 7; i++) {
      await button(page, 'Next sentence').click()
      await settle(page)
      const [top, bottom, row, height] = await page.evaluate(() => {
        const boxes = [...CSS.highlights.get('ubc-note-lit')!].map((range) => (range as Range).getBoundingClientRect())
        return [
          Math.min(...boxes.map((box) => box.top)),
          Math.max(...boxes.map((box) => box.bottom)),
          document.querySelector('.ubc-notes-bar')!.getBoundingClientRect().bottom,
          innerHeight,
        ]
      })
      expect(top).toBeGreaterThanOrEqual(row)
      expect(bottom).toBeLessThanOrEqual(height)
      await expect(button(page, 'Choose this sentence')).toBeInViewport({ ratio: 1 })
    }
    await expect(button(page, 'Next sentence')).toBeDisabled()
    await page
      .locator('article > p')
      .nth(2)
      .click({ position: { x: 60, y: 14 } })
    await expect(quoted(page)).toHaveText('In the countryside the ground cools faster.')
    await expect(box(page)).toBeFocused()
  })

test('the form stands beside its words, below their paragraph, or in the panel', async ({ page }) => {
  await visit(page, path, 1280)
  const places = () =>
    page.evaluate(() => {
      const [form, words, text] = [
        document.querySelector('ubc-notes form')!,
        [...CSS.highlights.get('ubc-note-lit')!][0] as Range,
        document.querySelector('article')!,
      ].map((each) => each.getBoundingClientRect())
      return { away: Math.abs(form!.top - words!.top), isBeside: form!.left > text!.right }
    })
  await select(page, 'Tall buildings')
  await begin(page)
  const { away, isBeside } = await places()
  expect(away).toBeLessThan(320) // the notes before it need room too
  expect(isBeside).toBe(true)
  await setLayout(page, 'between')
  await expect(page.locator('article > form + p')).toContainText('In the countryside')
  await expect(box(page)).toBeFocused()
  await setLayout(page, 'one')
  await expect(page.locator('.ubc-notes-panel').locator('form')).toBeVisible()
  await expect(box(page)).toBeFocused()
})

test('Escape and Stop end choosing, and the focus goes back', async ({ page }) => {
  await visit(page, path)
  for (const how of ['Escape', 'Stop']) {
    await button(page, 'Add a note').press('Enter')
    await expect(button(page, 'Next sentence')).toBeFocused()
    if (how === 'Escape') await page.keyboard.press('Escape')
    else await button(page, 'Stop').press('Enter')
    await expect(button(page, 'Add a note')).toBeFocused()
    expect(await lit(page)).toBe('')
  }
})

test('a person can reach the button of a selection with the keyboard', async ({ page, browserName }) => {
  await visit(page, path)
  await select(page, 'After sunset')
  for (let i = 0; i < 12 && (await focused(page)) !== 'Add a note to these words'; i++)
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab')
  await expect(pick(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(quoted(page)).toHaveText('After sunset')
})

test('a selection from one paragraph into the next is one note, with one space between', async ({ page }) => {
  const { notes, close } = await start(page)
  await select(page, 'very hot', 'After sunset')
  await begin(page)
  await box(page).fill('Two in one')
  await save(page)
  expect(notes).toEqual([posted('very hot. After sunset', 'Two in one')])
  await close()
})

for (const layout of layouts)
  test(`${layout}: three presses take the paragraph, and a drag that ends below the text takes the words to its end`, async ({
    page,
  }) => {
    await visit(page, path, 1280, 720)
    await setLayout(page, layout)
    const [x, y] = await page
      .locator('article > p')
      .last()
      .evaluate((p) => {
        const range = document.createRange()
        range.setStart(p.firstChild!, 18)
        range.setEnd(p.firstChild!, 22)
        const box = range.getBoundingClientRect()
        return [box.left + 2, box.top + box.height / 2] as const // on the space before "the"
      })
    await page.mouse.move(x, y)
    for (const clickCount of [1, 2, 3]) {
      await page.mouse.down({ clickCount })
      await page.waitForTimeout(50)
      await page.mouse.up({ clickCount })
      await page.waitForTimeout(130)
    }
    await begin(page)
    await expect(quoted(page)).toHaveText(paragraph)
    await button(page, 'Do not add it').click()
    await expect(form(page)).toBeHidden()
    const last = await page
      .locator('article > p')
      .last()
      .evaluate((p) => {
        p.scrollIntoView({ block: 'center' })
        return p.getBoundingClientRect().toJSON() as DOMRect
      })
    await page.mouse.move(last.x + 1, last.y + 12)
    await page.mouse.down()
    await page.mouse.move(last.x + 60, last.bottom + 10, { steps: 4 })
    await page.mouse.move(last.x + 200, last.bottom + 60, { steps: 6 })
    await page.waitForTimeout(100)
    await page.mouse.up()
    await begin(page)
    await expect(quoted(page)).toHaveText(paragraph)
  })

test('beside the text the form stands at its words, on top of the other notes, and moves none of them', async ({
  page,
}) => {
  await visit(page, path, 1280, 720)
  await page.evaluate(() => {
    const quotes = [
      'stay warm',
      'because they',
      'the day',
      'roads and',
      'take in',
      'Dark materials',
      'such as',
      'small part',
      'so they',
    ]
    document.querySelector('ubc-notes')!.notes = quotes.map((quote, id) => ({
      id,
      quote,
      by: 'Dr. Okafor',
      text: 'A remark that has some length, about two lines or more in a margin.',
    }))
  })
  await settle(page)
  const places = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('ubc-notes > ol > li')].map((each) => each.offsetTop),
    )
  const before = await places()
  await select(page, 'Tall buildings')
  await begin(page)
  await settle(page)
  expect(await places()).toEqual(before)
  const [away, wordsTop, over, room, isOnTop] = await page.evaluate(() => {
    const form = document.querySelector('ubc-notes form')!
    const box = form.getBoundingClientRect()
    const words = ([...CSS.highlights.get('ubc-note-lit')!][0] as Range).getBoundingClientRect()
    return [
      Math.abs(box.top - words.top),
      words.top,
      box.bottom - innerHeight,
      document.querySelector('ubc-notes')!.getBoundingClientRect().bottom - box.bottom,
      form.contains(document.elementFromPoint(box.left + 20, box.top + 20)),
    ]
  })
  expect(away).toBeLessThan(20)
  expect(wordsTop).toBeGreaterThanOrEqual(0)
  expect(over).toBeLessThanOrEqual(1)
  expect(room).toBeGreaterThanOrEqual(-1)
  expect(isOnTop).toBe(true)
})

for (const layout of ['margin', 'one'])
  test(`${layout}: on a phone, Save shows with no scroll, and in a low window a person can scroll to it`, async ({
    page,
  }) => {
    await visit(page, path, 390, 700)
    await setLayout(page, layout)
    await select(page, 'Tall buildings')
    await begin(page)
    await expect(button(page, 'Save the note')).toBeInViewport({ ratio: 1 })
    await expect(form(page).getByText('Your note on')).toBeInViewport({ ratio: 1 })
    const [later, earlier] = [
      (await button(page, 'Start one word later').boundingBox())!,
      (await button(page, 'End one word earlier').boundingBox())!,
    ]
    expect(earlier.y).toBe(later.y)
    expect(Math.min(later.height, earlier.height)).toBeGreaterThanOrEqual(44)
    const { height } = (await box(page).boundingBox())!
    await box(page).fill('A line of my note.\n'.repeat(6))
    expect((await box(page).boundingBox())!.height).toBeGreaterThan(height)
    await page.setViewportSize({ width: 390, height: 350 })
    await settle(page)
    await page.locator('.ubc-notes-panel > div').evaluate((panel) => {
      panel.scrollTop = panel.scrollHeight
    })
    await expect(button(page, 'Save the note')).toBeInViewport({ ratio: 1 })
  })

for (const layout of layouts)
  test(`${layout}: the app writes its text again while a person writes, and the words, the form and the focus stay`, async ({
    page,
  }) => {
    await visit(page, path)
    await setLayout(page, layout)
    await select(page, 'block the view')
    await begin(page)
    await page.keyboard.type('Which vew?')
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
    const gone = page.getByText('These words are not in the text now. Choose them again.')
    const write = async (change: [string, string]) => {
      await page.evaluate(([from, to]) => {
        const text = document.querySelector('article')!
        text.replaceChildren(
          ...[...text.querySelectorAll(':scope > p')].map((p) => {
            const copy = p.cloneNode(true) as Element
            for (const each of copy.querySelectorAll('[data-ubc-note]')) each.remove()
            return Object.assign(document.createElement('p'), { textContent: copy.textContent.replace(from, to) })
          }),
        )
      }, change)
      await settle(page)
    }
    await write(['Cities', 'All large cities'])
    await expect(box(page)).toBeFocused()
    await page.keyboard.type('i')
    await expect(box(page)).toHaveValue('Which view?')
    expect(await lit(page)).toBe('block the view')
    const values = () => form(page).evaluate((form) => Object.fromEntries(new FormData(form as HTMLFormElement)))
    expect((await values()).at).toBe(`${essay.indexOf('block the view') + 'All large '.length}`)

    await write(['they block the view of the sky', 'no wind comes'])
    await expect(gone).toBeVisible()
    await expect(box(page)).toHaveValue('Which view?')
    await expect(box(page)).toBeFocused()
    expect(await lit(page)).toBe('')
    await button(page, 'Choose the words again').click()
    await button(page, 'Stop').click()
    await button(page, 'Go on with your note').click()
    await expect(box(page)).toBeFocused()
    await expect(gone).toBeVisible()
    await select(page, 'no wind')
    await begin(page)
    await expect(quoted(page)).toHaveText('no wind')
    await expect(gone).toBeHidden()
    await expect(box(page)).toHaveValue('Which view?')
    expect((await values()).quote).toBe('no wind')

    // The app empties its text, and writes it a moment later.
    await page.evaluate(() => {
      const text = document.querySelector('article')!
      Object.assign(window, { old: [...text.children].filter((each) => each.localName === 'p') })
      text.replaceChildren()
    })
    await settle(page)
    await expect(box(page)).toHaveValue('Which view?')
    await expect(box(page)).toBeFocused()
    await page.evaluate(() =>
      document.querySelector('article')!.append(...(window as unknown as { old: Element[] }).old),
    )
    await settle(page)
    expect(await lit(page)).toBe('no wind')
    await expect(box(page)).toBeFocused()
  })

test('Escape does not close a field with words. "Do not add it" closes it, and the words wait for the next note', async ({
  page,
}) => {
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.press('Escape')
  await expect(form(page)).toBeHidden()
  await expect(button(page, 'Add a note')).toBeFocused()
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('Long work')
  await page.keyboard.press('Escape')
  await settle(page) // the form would close in the next frame
  await expect(form(page)).toBeVisible()
  await expect(box(page)).toBeFocused()
  // On a button of the form, Escape puts the note away as another note does, with its place.
  await button(page, 'Start one word later').press('Escape')
  await expect(form(page)).toBeHidden()
  await expect(button(page, 'Go on with your note')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(box(page)).toBeFocused()
  await expect(quoted(page)).toHaveText('store heat')
  await button(page, 'Do not add it').click()
  await expect(form(page)).toBeHidden()
  await expect(button(page, 'Add a note')).toBeFocused()
  await select(page, 'Tall buildings')
  await begin(page)
  await expect(quoted(page)).toHaveText('Tall buildings')
  await expect(box(page)).toHaveValue('Long work')
})

for (const layout of layouts)
  test(`${layout}: another note closes the form, and "Go on with your note" opens it again with its words and its place`, async ({
    page,
  }) => {
    await visit(page, path, 390, 700)
    await setLayout(page, layout)
    await select(page, 'store heat')
    await begin(page)
    await page.keyboard.type('Half a')
    await page.getByRole('button', { name: /^Note 4, on: / }).press('Enter')
    await expect(form(page)).toBeHidden()
    await expect(page.locator('[data-note="n4"]')).toBeFocused()
    await button(page, 'Go on with your note').click()
    await expect(quoted(page)).toHaveText('store heat')
    await expect(box(page)).toHaveValue('Half a')
    await expect(box(page)).toBeFocused()
  })

test('`form.reset()` closes the form, and the next note starts empty', async ({ page }) => {
  await visit(page, path)
  await page.evaluate(() => {
    document.querySelector('form')!.addEventListener('submit', (event) => {
      event.preventDefault()
      const form = event.target as HTMLFormElement
      const { note, ...rest } = Object.fromEntries(new FormData(form)) as Record<string, string>
      const notes = document.querySelector('ubc-notes')!
      notes.notes = [
        { id: 'new', quote: rest.quote!, before: rest.before!, after: rest.after!, at: Number(rest.at), text: note! },
      ]
      form.reset()
    })
  })
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('Which one?')
  await button(page, 'Save the note').click()
  await expect(form(page)).toBeHidden()
  await expect(button(page, 'Add a note')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Note 1, on: store heat' })).toBeVisible()
  await expect(page.locator('ubc-notes').getByText('1 note', { exact: true })).toBeVisible()
  await select(page, 'Tall buildings')
  await begin(page)
  await expect(box(page)).toHaveValue('')
  await expect(quoted(page)).toHaveText('Tall buildings')
})

for (const [words, isThere] of [
  ['heat', true],
  ['words from nowhere', false],
] as const)
  test(`a refused form opens again with its words: "${words}"`, async ({ page }) => {
    const html = (await readFile(new URL(`../${path}`, import.meta.url), 'utf8'))
      .replace('name="quote" required', `name="quote" required value="${words}"`)
      .replace(
        '<button>Save',
        `<input type="hidden" name="before" value="After sunset this "><input type="hidden" name="after" value=" comes out slowly"><input type="hidden" name="at" value="999"><button>Save`,
      )
      .replace('name="note" required></textarea>', 'name="note" required>My long words</textarea>')
    const server = await startClass({ routes: { 'GET /refused': ({ send }) => send(422, html) } })
    const said = listen(page)
    await page.goto(`${server.url}/refused`)
    await extrasReady(page)
    await settle(page)
    expect(said.filter((each) => !each.includes('422'))).toEqual([])
    await expect(box(page)).toBeVisible()
    await expect(box(page)).toHaveValue('My long words')
    await expect(quoted(page)).toHaveText(words)
    await expect(page.getByText('These words are not in the text now. Choose them again.')).toBeVisible({
      visible: !isThere,
    })
    const values = await form(page).evaluate((form) => [...new FormData(form as HTMLFormElement)])
    if (isThere)
      expect(values.sort()).toEqual(
        Object.entries(posted('heat', 'My long words', essay.indexOf('this heat') + 5)).sort(),
      )
    else expect(values.find(([name]) => name === 'quote')).toEqual(['quote', words])
    expect(values).toHaveLength(5)
    await server.close()
  })

test('the example that sends with a script takes the new note, also when a note has a form of its own', async ({
  page,
}) => {
  const list = [{ id: 'n9', quote: 'store heat', text: 'From the server', by: 'you' }]
  const server = await startClass({
    routes: {
      'POST /essays/7/notes': ({ response }) => {
        response.writeHead(201, { 'content-type': 'application/json' }).end(JSON.stringify(list))
      },
    },
  })
  const html = (await readFile(new URL('../examples/notes/send.html', import.meta.url), 'utf8')).replace(
    '</li>',
    '<form method="post" action="/delete"><button>Delete</button></form></li>',
  )
  await page.route('**/examples/notes/send.html', (route) => route.fulfill({ body: html, contentType: 'text/html' }))
  await page.goto(`${server.url}/examples/notes/send.html`)
  await extrasReady(page)
  await settle(page)
  await select(page, 'store heat')
  await pick(page).click()
  await box(page).fill('Mine')
  await button(page, 'Save the note').click()
  await expect(page.locator('#saved')).toBeVisible()
  await expect(page.getByText('From the server')).toHaveCount(1) // closed, below its paragraph
  await expect(box(page)).toBeHidden()
  expect(page.url()).toContain('send.html')
  await server.close()
})

test('a slow save keeps the words that a person writes meanwhile, and a second press sends nothing', async ({
  page,
}) => {
  const sent: string[] = []
  let answer = () => {}
  const server = await startClass({
    routes: {
      'POST /essays/7/notes': async ({ form, response }) => {
        sent.push((await form()).get('note')!)
        await new Promise<void>((done) => {
          answer = done
        })
        response.writeHead(201, { 'content-type': 'application/json' }).end('[]')
      },
    },
  })
  await page.goto(`${server.url}/examples/notes/send.html`)
  await extrasReady(page)
  await settle(page)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('First')
  const press = button(page, 'Save the note')
  await press.click()
  await expect(page.locator('#sending')).toHaveText('Saving your note…')
  await expect(press).toHaveAttribute('aria-disabled', 'true')
  await press.click({ force: true })
  await box(page).pressSequentially(' and more')
  answer()
  await expect(page.locator('#newer')).toBeVisible()
  await expect(box(page)).toHaveValue('First and more')
  await expect(press).not.toHaveAttribute('aria-disabled', 'true')
  expect(sent).toEqual(['First'])
  // With nothing new, the next one empties the form.
  await press.click()
  await expect.poll(() => sent.length).toBe(2)
  answer()
  await expect(page.locator('#saved')).toBeVisible()
  await expect(page.locator('#newer')).toBeHidden()
  await expect(box(page)).toBeHidden()
  await server.close()
})

test('a half-written note stays on its own words when a person selects others, and an empty one takes them', async ({
  page,
}) => {
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  await page.getByRole('button', { name: /^Note 4, on: / }).click()
  await select(page, 'Tall buildings')
  await begin(page)
  await expect(quoted(page)).toHaveText('Tall buildings')
  await page.keyboard.type('About buildings')
  await page.getByRole('button', { name: /^Note 4, on: / }).click()
  await select(page, 'cools faster')
  await begin(page)
  await expect(quoted(page)).toHaveText('Tall buildings')
  await expect(box(page)).toHaveValue('About buildings')
  await expect(form(page).getByText('This note is not finished.', { exact: true })).toBeVisible()
})

test('Escape leaves a note open while a field of the app in it has words', async ({ page }) => {
  await visit(page, path)
  await page.evaluate(() => {
    const reply = Object.assign(document.createElement('textarea'), { ariaLabel: 'Reply' })
    document.querySelector('[data-note="n1"]')!.append(reply)
  })
  const number = page.getByRole('button', { name: /^Note 1, on: / })
  await number.click()
  const reply = page.getByRole('textbox', { name: 'Reply' })
  await reply.fill('My reply')
  await reply.press('Escape')
  await settle(page)
  await expect(number).toHaveAttribute('aria-expanded', 'true')
  await expect(reply).toBeFocused()
  await reply.fill('')
  await reply.press('Escape')
  await expect(number).toHaveAttribute('aria-expanded', 'false')
})

test('with no form nobody can add a note', async ({ page }) => {
  await visit(page, 'examples/notes/margin.html')
  await expect(page.locator('ubc-notes').getByText('4 notes', { exact: true })).toBeVisible()
  await expect(button(page, 'Add a note')).toHaveCount(0)
  await select(page, 'store heat')
  await expect(pick(page)).toHaveCount(0)
})

test('the panel grows while a person writes on a phone, and their words in the text stay in sight', async ({
  page,
}) => {
  await visit(page, path, 390, 1000)
  await setLayout(page, 'one')
  await select(page, 'After sunset')
  await begin(page)
  const places = () =>
    page.evaluate(() => {
      const panel = document.querySelector('.ubc-notes-panel > div') as HTMLElement
      return {
        height: panel.offsetHeight,
        top: panel.getBoundingClientRect().top,
        words: ([...CSS.highlights.get('ubc-note-lit')!][0] as Range).getBoundingClientRect().bottom,
        room: parseFloat(getComputedStyle(document.documentElement).paddingBottom),
      }
    })
  // The words stand just above the panel.
  await page.evaluate(() =>
    scrollBy(
      0,
      ([...CSS.highlights.get('ubc-note-lit')!][0] as Range).getBoundingClientRect().bottom -
        document.querySelector('.ubc-notes-panel > div')!.getBoundingClientRect().top +
        4,
    ),
  )
  const before = await places()
  await box(page).fill('A line of my note.\n'.repeat(8))
  await settle(page)
  await settle(page)
  const after = await places()
  expect(after.height).toBeGreaterThan(before.height)
  expect(after.words).toBeLessThanOrEqual(after.top)
  expect(after.room).toBe(after.height)
})

test('`words` changes each of our words, and a wrong name warns', async ({ page }) => {
  const said = listen(page)
  await visit(page, path)
  await page.evaluate(() => {
    document.querySelector('ubc-notes')!.words = {
      add: 'Ajouter une note',
      count: '{count} remarques',
      number: 'Note {number}, sur : {quote}',
      nothing: 'x',
    } as never
  })
  await settle(page)
  await expect(button(page, 'Ajouter une note')).toBeVisible()
  await expect(page.getByText('4 remarques', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Note 1, sur : store heat' })).toBeVisible()
  expect(said).toEqual([expect.stringContaining('has no words with the name "nothing"')])
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`axe finds nothing while choosing and while writing, ${colorScheme}, and nothing goes off the side at 320 px`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    for (const layout of layouts)
      for (const [width, css] of [
        [1280, ''],
        [320, ''],
        [320, ':root { font-size: 200% }'],
      ] as const) {
        await visit(page, path, width, 640)
        await adjust(page, css)
        await setLayout(page, layout)
        await button(page, 'Add a note').press('Enter')
        await settle(page)
        expect(await sideways(page)).toBe(0)
        expect(await axe(page), 'choosing').toEqual([])
        await button(page, 'Choose this sentence').press('Enter')
        await expect(box(page)).toBeFocused()
        expect(await sideways(page)).toBe(0)
        expect(await axe(page), 'writing').toEqual([])
        expect((await tooSmall(page)).filter((each) => !each.includes('ubc-notes-number'))).toEqual([])
      }
  })

/** A second element with notes, after the first. */
const addOther = (page: Page) =>
  page.evaluate(() => {
    const other = document.createElement('ubc-notes')
    other.id = 'other'
    other.innerHTML =
      '<article><p>Snow melts in spring. Rivers rise then.</p></article><ol></ol>' +
      '<form slot="write"><label>Words <input name="quote"></label><label>Your thought <textarea name="note"></textarea></label><button>Keep</button></form>'
    document.querySelector('ubc-notes')!.after(other)
  })

test('two elements each keep their own note, their own words and their own choice', async ({ page }) => {
  await visit(page, path)
  await addOther(page)
  await settle(page)
  const [first, other] = [page.locator('ubc-notes').first(), page.locator('#other')]
  const thought = page.getByRole('textbox', { name: 'Your thought' })
  await select(page, 'store heat')
  await expect(other.locator('.ubc-notes-pick')).toBeHidden()
  await begin(page)
  await page.keyboard.type('First')
  await page.evaluate(() => {
    const words = document.querySelector('#other article p')!.firstChild!
    getSelection()!.setBaseAndExtent(words, 5, words, 10) // melts
  })
  await settle(page)
  await expect(first.locator('.ubc-notes-pick')).toBeHidden()
  await other.locator('.ubc-notes-pick').click()
  await expect(thought).toBeFocused()
  await page.keyboard.type('Second')
  await expect(box(page)).toHaveValue('First')
  await expect(quoted(page).first()).toHaveText('store heat')
  await expect(other.locator('blockquote')).toHaveText('melts')
  expect(await lit(page)).toBe('store heatmelts')
  // One closes, and the other one stays. Then one chooses, and the other one does not.
  await other.getByRole('button', { name: 'Do not add it' }).click()
  await expect(thought).toBeHidden()
  await expect(box(page)).toBeVisible()
  await other.getByRole('button', { name: 'Add a note', exact: true }).click()
  await expect(other).toHaveAttribute('data-ubc-choosing')
  await expect(first).not.toHaveAttribute('data-ubc-choosing')
  await other.evaluate((each) => each.remove())
  await settle(page)
  await expect(box(page)).toHaveValue('First')
  expect(await lit(page)).toBe('store heat')
})

for (const layout of layouts)
  test(`${layout}: a note that a person writes is still there when the element leaves the page and comes back`, async ({
    page,
  }) => {
    await visit(page, path)
    await setLayout(page, layout)
    await select(page, 'block the view')
    await begin(page)
    await page.keyboard.type('Which view?')
    const isHome = await page.evaluate(() => {
      const notes = document.querySelector('ubc-notes')!
      Object.assign(window, { notes })
      const { parentNode, nextSibling } = notes
      notes.remove()
      Object.assign(window, { putBack: () => parentNode!.insertBefore(notes, nextSibling) })
      return notes.querySelector('form')!.parentNode === notes
    })
    expect(isHome).toBe(true)
    await settle(page)
    await page.evaluate(() => {
      ;(window as unknown as { putBack(): void }).putBack()
    })
    await settle(page)
    await expect(box(page)).toHaveValue('Which view?')
    await expect(quoted(page)).toHaveText('block the view')
    expect(await lit(page)).toBe('block the view')
    await expect(form(page)).toHaveCount(1)
    await expect(button(page, 'Do not add it')).toHaveCount(1)
    // The selection and its button work once more, and only once.
    await button(page, 'Do not add it').click()
    await select(page, 'store heat')
    await begin(page)
    await expect(quoted(page)).toHaveText('store heat')
  })

test('another layout keeps the note that a person writes, with its words and the focus', async ({ page }) => {
  await visit(page, path)
  await select(page, 'block the view')
  await begin(page)
  await page.keyboard.type('Which vew?')
  for (const layout of ['one', 'between', 'margin']) {
    await setLayout(page, layout)
    await expect(box(page)).toBeFocused()
    await expect(box(page)).toHaveValue('Which vew?')
    await expect(quoted(page)).toHaveText('block the view')
    expect(await lit(page)).toBe('block the view')
  }
})

test('while a person writes, words that they select to copy do not change what the note is about', async ({ page }) => {
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('See')
  await select(page, 'Tall buildings')
  await expect(pick(page)).toBeHidden()
  await expect(quoted(page)).toHaveText('store heat')
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('Tall buildings')
})

test('a server that fails loses nothing: the form stays open with its words and what it is about', async ({ page }) => {
  const server = await startClass({
    routes: { 'POST /essays/7/notes': ({ response }) => void response.writeHead(500).end() },
  })
  await page.goto(`${server.url}/examples/notes/send.html`)
  await extrasReady(page)
  await settle(page)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('My work')
  await button(page, 'Save the note').click()
  await expect(page.locator('#failed')).toBeVisible()
  await expect(box(page)).toHaveValue('My work')
  await expect(quoted(page)).toHaveText('store heat')
  expect(await lit(page)).toBe('store heat')
  await server.close()
})

test('a reset that the app stopped keeps the note, and a reset takes the focus only from its own form', async ({
  page,
}) => {
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('Mine')
  const reset = (isStopped: boolean) =>
    page.evaluate((isStopped) => {
      const form = document.querySelector<HTMLFormElement>('form[slot="write"]')!
      if (isStopped) form.addEventListener('reset', (event) => event.preventDefault(), { once: true })
      form.reset()
    }, isStopped)
  await reset(true)
  await page.waitForTimeout(50)
  await settle(page)
  await expect(box(page)).toHaveValue('Mine')
  await expect(box(page)).toBeFocused()
  // The form of another part of the page, or of a note, is not this one.
  await page.evaluate(() => {
    const reply = document.createElement('form')
    document.querySelector('[data-note="n1"]')!.append(reply)
    reply.reset()
  })
  await page.waitForTimeout(50)
  await settle(page)
  await expect(box(page)).toHaveValue('Mine')
  await expect(box(page)).toBeVisible()
  // The answer came late, and the person is somewhere else.
  const number = page.getByRole('button', { name: /^Note 4, on: / })
  await number.focus()
  await reset(false)
  await expect(box(page)).toBeHidden()
  await expect(number).toBeFocused()
})

test('the app can take its form away right after a reset, and give a new one later', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.addInitScript(() =>
    // The form as the app wrote it, before the element puts its parts in.
    document.addEventListener('readystatechange', () => {
      const first = document.querySelector('form[slot="write"]')
      if (first && !('next' in window)) Object.assign(window, { next: first.cloneNode(true) })
    }),
  )
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  // The element waits a moment after a reset. The app draws its page in that time.
  await page.evaluate(async () => {
    const real = window.setTimeout
    window.setTimeout = ((act: () => void) => real(act, 200)) as typeof setTimeout
    const old = document.querySelector<HTMLFormElement>('form[slot="write"]')!
    old.reset()
    window.setTimeout = real
    old.remove()
    await new Promise((done) => real(done, 400))
  })
  expect(errors).toEqual([])
  await expect(form(page)).toHaveCount(0)

  await page.evaluate(() =>
    document.querySelector('ubc-notes')!.append((window as unknown as { next: HTMLFormElement }).next),
  )
  await settle(page)
  await select(page, 'Tall buildings')
  await begin(page)
  await expect(quoted(page)).toHaveText('Tall buildings')
  expect(errors).toEqual([])
})

test('the app puts a new form in the place of the old one, or takes it away', async ({ page }) => {
  const said = listen(page)
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('Old')
  await page.evaluate(() => {
    const now = document.createElement('form')
    now.slot = 'write'
    now.innerHTML = '<label>Your thought <textarea name="note"></textarea></label><button>Keep</button>'
    document.querySelector('ubc-notes form')!.replaceWith(now)
  })
  await settle(page)
  await expect(page.locator('ubc-notes form')).toHaveCount(1)
  await expect(page.locator('ubc-notes form')).toBeHidden()
  await select(page, 'Tall buildings')
  await pick(page).click()
  await expect(page.getByRole('textbox', { name: 'Your thought' })).toBeFocused()
  await expect(quoted(page)).toHaveText('Tall buildings')
  await page.locator('ubc-notes form').evaluate((form) => form.remove())
  await settle(page)
  await expect(page.locator('ubc-notes form')).toHaveCount(0)
  await expect(button(page, 'Add a note')).toHaveCount(0)
  expect(await lit(page)).toBe('')
  await select(page, 'store heat')
  await expect(pick(page)).toHaveCount(0)
  expect(said).toEqual([])
})

test('the button of a selection comes when the mouse lets go, and not for all of the page', async ({ page }) => {
  await visit(page, path)
  const [x, y] = await page
    .locator('article > p')
    .first()
    .evaluate((p) => {
      const { left, top } = p.getBoundingClientRect()
      return [left, top] as const
    })
  await page.mouse.move(x + 4, y + 10)
  await page.mouse.down()
  await page.mouse.move(x + 150, y + 10, { steps: 4 })
  await settle(page)
  await expect(pick(page)).toBeHidden()
  await page.mouse.up()
  await expect(pick(page)).toBeVisible()
  await page.evaluate(() => getSelection()!.selectAllChildren(document.body))
  await settle(page)
  await expect(pick(page)).toBeHidden()
})

test('while a person chooses again, a press on a link in the text takes the sentence, and their words stay', async ({
  page,
}) => {
  await visit(page, path)
  await select(page, 'store heat')
  await begin(page)
  await page.keyboard.type('Half a note')
  await page.evaluate(() => {
    const paragraph = document.querySelector('article')!.lastElementChild!
    const link = Object.assign(document.createElement('a'), { href: '/other', textContent: 'Read more here.' })
    paragraph.append(' ', link)
    // The words of the note are gone, so the person chooses again.
    const all = document.createTreeWalker(document.querySelector('article')!, NodeFilter.SHOW_TEXT)
    while (all.nextNode())
      all.currentNode.textContent = all.currentNode.textContent!.replace('they store heat', 'it is so')
  })
  await button(page, 'Choose the words again').click()
  const address = page.url()
  await page.getByRole('link', { name: 'Read more here.' }).click()
  await expect(quoted(page)).toHaveText('Read more here.')
  await expect(box(page)).toHaveValue('Half a note')
  expect(page.url()).toBe(address)
})
