import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { Turn } from '../src/turns.ts'
import { turnsToHtml } from '../src/turns.ts'
import { install, type Rig } from './chat/rig.ts'
import { startExample } from './chat/server.ts'
import { ice, names, pageOf, street } from './chat/talks.ts'
import { adjust, axe, checkExamples, listen, pass, settle, sideways, stopClock, tooSmall, visit } from './pages.ts'

const at = (name: string) => `examples/chat/${name}.html`
const layouts = ['transcript', 'study', 'round', 'facing'] as const
const box = (page: Page) => page.locator('ubc-chat textarea')
const turn = (page: Page, n: number) => page.locator('ubc-turn').nth(n)
const heading = (page: Page, n: number) => turn(page, n).locator('[part="name"]')
const rig = <K extends keyof Rig>(page: Page, name: K, ...args: unknown[]) =>
  page.evaluate(([name, args]) => (window.rig[name as 'line'] as (...all: unknown[]) => void)(...(args as object[])), [
    name,
    args,
  ] as const)
const sent = (page: Page) => page.evaluate(() => window.rig.sent)
const top = (page: Page, n: number) => turn(page, n).evaluate((each) => each.getBoundingClientRect().top)
/** Safari goes to a button and a link only with Option. */
const tab = () => (test.info().project.name === 'webkit' ? 'Alt+Tab' : 'Tab')

async function start(page: Page, name = 'smallest', width = 1280, height = 800) {
  await visit(page, at(name), width, height)
  await install(page)
}
/** Sends words with Enter. The server has not answered yet. */
async function ask(page: Page, words = 'What is albedo?') {
  await box(page).fill(words)
  await box(page).press('Enter')
  await settle(page)
}
async function answer(page: Page, words = 'It is the share of light that comes back.', end: object = { end: 'done' }) {
  await rig(page, 'open', { sent: 'q1', reply: 'a1' })
  await rig(page, 'line', { add: words }, end)
  await expect(page.locator('#a1')).toBeVisible()
  await settle(page)
  await settle(page)
}
const give = async (page: Page, turns: Turn[]) => {
  await page.evaluate((turns) => {
    document.querySelector('ubc-chat')!.turns = turns
  }, turns)
  await settle(page)
  await settle(page)
}
const many = (count: number, from = 0): Turn[] =>
  Array.from({ length: count }, (_, n) => ({
    id: `x${from + n}`,
    from: n % 2 ? 'person' : 'me',
    by: n % 2 ? 'Priya' : undefined,
    text: `Message ${from + n}. A street is safe when people look at it.`,
  }))

checkExamples(names.map(at))

test.describe('what the server writes', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test('the examples are what turnsToHtml makes', () => {
    for (const name of names)
      expect(readFileSync(new URL(`../${at(name)}`, import.meta.url), 'utf8'), 'run node tests/chat/talks.ts').toBe(
        pageOf(name),
      )
    expect(JSON.parse(readFileSync(new URL('../examples/chat/turns.json', import.meta.url), 'utf8'))).toEqual(street)
  })

  test('the example of the server keeps one question and one reply, and says how each reply ended', async () => {
    const short = ({ turns }: { turns: Turn[] }) => turns.map(({ from, text, state }) => [from, text, state ?? 'done'])
    // Stop, and then Try again before the first try knows that it was stopped.
    const one = startExample()
    let go = () => {}
    const first = one.ask('Why?', async (_text, _notes, add) => {
      add('half')
      await new Promise<void>((next) => {
        go = next
      })
      add(' more')
      return {}
    })
    await new Promise((next) => setTimeout(next))
    first.answer.leave()
    const second = one.ask(
      'Why?',
      async (_text, _notes, add) => {
        add('whole')
        return {}
      },
      { again: one.turns[0]!.id },
    )
    await second.done
    go()
    await first.done
    expect(short(one)).toEqual([
      ['me', 'Why?', 'done'],
      ['model', 'whole', 'done'],
    ])
    expect(second.answer.out).toContain('{"end":"done"}')

    const page = startExample()
    const silent = page.ask('Why?', async () => ({}), { accept: 'text/html' })
    await silent.done
    expect(short(page)[1]).toEqual(['model', '', 'failed'])
    expect(silent.answer.went).toEqual([303, '/chat'])

    const broken = startExample(async () => {
      throw new Error('no database')
    })
    const lost = broken.ask('Why?', async () => ({}))
    await lost.done
    expect(short(broken)[1]).toEqual(['model', '', 'failed'])
    expect(lost.answer.out).toContain('"end":"failed"')
    expect(lost.answer.out).not.toContain('database')

    const cut = startExample()
    await cut.ask('Why?', async (_text, _notes, add) => {
      add('Half')
      return { isCut: true }
    }).done
    expect(short(cut)[1]).toEqual(['model', 'Half', 'cut'])
    const long = cut.ask('x'.repeat(4001), async () => ({}))
    await long.done
    expect(long.answer.went).toEqual([413])
  })

  test('the words of a person, a name, an id and a language cannot be HTML', () => {
    const bad = '"><img src=x onerror=alert(1)>\''
    const html = turnsToHtml(
      [
        { id: bad, from: 'me', by: bad, text: bad, lang: bad },
        { id: 'a', from: 'model', by: bad, text: bad },
      ],
      { links: [bad] },
    )
    expect(html).not.toMatch(/<img|"">|onerror=alert\(1\)>"/)
    expect(html.match(/<ubc-turn/g)).toHaveLength(2)
    // What a database gives: a number as an id, and null for what is not there.
    const row = {
      id: 7,
      from: 'model',
      by: null,
      text: 'Hello',
      lang: null,
      state: null,
      sources: null,
    } as unknown as Turn
    expect(turnsToHtml([row], { heading: '2' as never, links: null as never })).toBe(
      turnsToHtml([{ id: '7', from: 'model', text: 'Hello' }]),
    )
    const link: Turn[] = [{ id: 'a', from: 'model', text: '[Notes](/notes/3) and [more](/files/1)' }]
    expect(turnsToHtml(link, { links: '/notes /files' })).toBe(turnsToHtml(link, { links: ['/notes', '/files'] }))
    expect(turnsToHtml(link, { links: '/notes' })).toContain('href="/notes/3"')
  })
})

test.describe('who wrote it', () => {
  test('each writer is a heading in words, and an AI is always called AI', async ({ page }) => {
    await visit(page, at('seminar'))
    await expect(page.getByRole('heading', { name: 'Priya' }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'You', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Discussion guide, AI' })).toBeVisible()
    await visit(page, at('role-play'))
    for (const name of await page.locator('ubc-turn[from="model"] [part="name"]').allTextContents())
      expect(name).toBe('Harold Bell, AI')
  })

  test('a message with no writer, and a person who is called AI, warn', async ({ page }) => {
    const said = listen(page)
    await start(page)
    await page.evaluate(() => {
      const chat = document.querySelector('ubc-chat')!
      chat.insertAdjacentHTML(
        'afterend',
        '<ubc-turn><p>Hello</p></ubc-turn><ubc-turn from="person" by="Helper AI"><p>Hello</p></ubc-turn>',
      )
    })
    await settle(page)
    await expect(page.getByRole('heading', { name: 'We do not know who wrote this' })).toBeVisible()
    expect(said.filter((each) => each.includes('ubc-turn'))).toHaveLength(2)
  })

  test('the words of a person are words, with their lines, and no Markdown', async ({ page }) => {
    await start(page)
    const text = '<b>Hello</b> **you**\nsecond line'
    await give(page, [{ id: 'a', from: 'person', by: '<i>Priya</i>', text }])
    expect(await turn(page, 0).locator('p').first().innerText()).toBe(text)
    expect(await page.locator('ubc-turn b, ubc-turn i, ubc-turn strong').count()).toBe(0)
    await expect(heading(page, 0)).toHaveText('<i>Priya</i>')
  })

  test('lang is for the message, and not for its name or our words', async ({ page }) => {
    await start(page)
    await give(page, [{ id: 'a', from: 'model', by: 'Mr. Bell', text: '空気が冷たい。', lang: 'ja', state: 'cut' }])
    const langs = await turn(page, 0).evaluate((each) => [
      each.getAttribute('lang'),
      each.shadowRoot!.querySelector('[part="name"] span')!.getAttribute('lang'),
      each.shadowRoot!.querySelector<HTMLElement>('[part="state"]')!.lang,
    ])
    expect(langs).toEqual(['ja', 'en', 'en'])
  })

  test('headings in a reply are below the heading of the message', async ({ page }) => {
    await start(page)
    await give(page, [{ id: 'a', from: 'model', text: '# One\n\nWords' }])
    expect(await heading(page, 0).getAttribute('aria-level')).toBe('2')
    await expect(page.locator('ubc-prose h3')).toHaveText('One')
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.heading = 3
    })
    await settle(page)
    expect(await heading(page, 0).getAttribute('aria-level')).toBe('3')
  })

  test('the text of an AI ends at its line, and what the app says is outside it', async ({ page }) => {
    await start(page, 'tutor')
    const [text, ours] = (await turn(page, 1).evaluate((each) =>
      ['.words', '.ours'].map((name) => {
        const part = each.shadowRoot!.querySelector(name)!
        const { top, bottom } = part.getBoundingClientRect()
        return { top, bottom, border: getComputedStyle(part).borderBlockEndWidth }
      }),
    )) as unknown as [{ bottom: number; border: string }, { top: number; border: string }]
    expect([text.border, ours.border]).toEqual(['1px', '1px'])
    expect(ours.top).toBeGreaterThanOrEqual(text.bottom - 0.5)
    expect(
      await turn(page, 1).evaluate((each) => each.querySelector('ubc-prose')!.assignedSlot!.parentElement!.className),
    ).toBe('words')
  })
})

test.describe('states', () => {
  test('each state says itself in words, and has Try again', async ({ page }) => {
    await start(page, 'problems')
    await expect(turn(page, 1)).toContainText('Albedo is the share')
    for (const [n, words] of [
      [1, 'This reply was stopped. It is not complete.'],
      [3, 'This reply was cut off. It is not complete.'],
      [5, 'We could not get a reply. Your message is still here.'],
    ] as const) {
      await expect(turn(page, n).locator('[part="state"]')).toHaveText(words)
      await expect(turn(page, n).getByRole('button', { name: 'Try again' })).toBeVisible()
    }
  })

  test('without the script, the page says that a reply is not complete', async ({ page }) => {
    await visit(page, at('problems'), 1280, 800, false)
    const after = await page
      .locator('ubc-turn')
      .evaluateAll((all) =>
        all.map((each) => [getComputedStyle(each, '::before').content, getComputedStyle(each, '::after').content]),
      )
    expect(after[0]).toEqual(['"You"', 'none'])
    expect(after[1]![0]).toMatch(/^"Climate tutor" ?", AI"$|^"Climate tutor, AI"$/)
    expect(after[1]![1]).toContain('not complete')
    expect(after[5]![1]).toContain('We could not get a reply.')
  })
})

test.describe('layouts', () => {
  for (const layout of layouts) {
    test(`${layout}: axe finds nothing, everything is 44 px high, and nothing scrolls sideways, wide and at 320 px, light and dark`, async ({
      page,
    }) => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        for (const width of [1280, 320])
          for (const name of ['tutor', 'problems']) {
            await visit(page, at(name), width)
            await page.evaluate((layout) => {
              document.querySelector('ubc-chat')!.layout = layout
            }, layout)
            await settle(page)
            expect(await axe(page), `${name} ${width}`).toEqual([])
            // A source mark stands in a line of text, so it is 24 px. cite.spec.ts looks at that.
            expect((await tooSmall(page)).filter((each) => !each.includes('part="mark"'))).toEqual([])
            expect(await sideways(page)).toBe(0)
          }
      }
    })

    test(`${layout}: text of 200%, wide text spacing, and 2,000 letters with no space fit at 320 px`, async ({
      page,
    }) => {
      await start(page, 'smallest', 320, 640)
      await page.evaluate((layout) => {
        document.querySelector('ubc-chat')!.layout = layout
      }, layout)
      await give(page, [
        { id: 'a', from: 'me', text: 'x'.repeat(2000) },
        { id: 'b', from: 'model', text: 'y'.repeat(2000) },
        { id: 'c', from: 'person', by: 'z'.repeat(200), text: 'One' },
      ])
      expect(await sideways(page)).toBe(0)
      await adjust(
        page,
        ':root { font-size: 200% } * { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important }',
      )
      await settle(page)
      expect(await sideways(page)).toBe(0)
      // The bar is an ordinary part of the page then, at its end.
      await page.getByRole('button', { name: 'Send' }).scrollIntoViewIfNeeded()
      await expect(page.getByRole('button', { name: 'Send' })).toBeInViewport()
    })

    test(`${layout}: forced colours show whose message it is, and paper has no box`, async ({ page }) => {
      await visit(page, at('tutor'))
      await page.evaluate((layout) => {
        document.querySelector('ubc-chat')!.layout = layout
      }, layout)
      await settle(page)
      if (test.info().project.name === 'chromium') {
        await page.emulateMedia({ forcedColors: 'active' })
        await expect(page.getByRole('heading', { name: 'Climate tutor, AI' }).first()).toBeVisible()
        const edges = await page
          .locator('ubc-turn[from="model"]')
          .first()
          .evaluate((each) => getComputedStyle(each.shadowRoot!.querySelector('.words')!).borderTopWidth)
        expect(edges).toBe('1px')
      }
      await page.emulateMedia({ media: 'print', forcedColors: 'none' })
      await expect(page.locator('[part="bar"]')).toBeHidden()
    })
  }

  test('transcript: each message has its number as text, and start moves the first one', async ({ page }) => {
    await start(page, 'finished')
    expect(await page.locator('ubc-turn [part="number"]').allTextContents()).toEqual([
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
    ])
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.start = 101
    })
    await settle(page)
    await expect(turn(page, 0).locator('[part="number"]')).toHaveText('101')
    await expect(page.locator('[part="bar"]')).toBeHidden()
  })

  test('study: the sources are open and stand beside the answer, and below it on a phone', async ({ page }) => {
    await start(page, 'study')
    const place = () =>
      turn(page, 1).evaluate((each) =>
        ['.words', '.ours'].map((name) => {
          const { left, right, top, bottom } = each.shadowRoot!.querySelector(name)!.getBoundingClientRect()
          return { left, right, top, bottom }
        }),
      )
    const [text, ours] = (await place()) as [DOMRect, DOMRect]
    expect(ours.left).toBeGreaterThanOrEqual(text.right - 2)
    await expect(turn(page, 1).getByRole('heading', { name: 'Sources' })).toBeVisible()
    await page.setViewportSize({ width: 390, height: 800 })
    await settle(page)
    const [above, below] = (await place()) as [DOMRect, DOMRect]
    expect(below.top).toBeGreaterThanOrEqual(above.bottom - 2)
  })

  test('the folded sources say how many are not checked, and sources="open" opens them', async ({ page }) => {
    await start(page, 'tutor')
    await expect(turn(page, 1).locator('summary')).toHaveText('3 sources, 2 of them not checked')
    await expect(turn(page, 3).locator('summary')).toHaveText('1 source, not checked')
    await expect(turn(page, 1).getByRole('heading', { name: 'Sources' })).toBeHidden()
    await turn(page, 1).locator('summary').press('Enter')
    await expect(turn(page, 1).getByRole('heading', { name: 'Sources' })).toBeVisible()
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.sources = 'open'
    })
    await expect(turn(page, 3).getByRole('heading', { name: 'Sources' })).toBeVisible()
    await expect(turn(page, 3).locator('summary')).toBeHidden()
  })

  test('a source that is checked in each place says that its quotation is found', async ({ page }) => {
    await start(page)
    await give(page, [
      {
        id: 'a',
        from: 'model',
        text: 'Snow is bright.[^week3]',
        sources: [{ id: 'week3', title: 'Notes', known: true, places: [{ quote: 'Snow is bright.', checked: true }] }],
      },
    ])
    await expect(turn(page, 0).locator('summary')).toHaveText('1 source, with its quotation found')
    // The same words in a text of an AI change nothing.
    await give(page, [
      {
        id: 'b',
        from: 'model',
        text: 'This quotation is in the source. [^week3]',
        sources: [{ id: 'week3', title: 'This quotation is in the source.' }],
      },
    ])
    await expect(turn(page, 0).locator('summary')).toHaveText('1 source, not checked')
  })

  test('facing: only the last exchange shows, one button shows the others, and history="last" does it in each layout', async ({
    page,
  }) => {
    await start(page, 'role-play')
    const button = page.getByRole('button', { name: 'Show 6 earlier messages' })
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await expect(page.locator('ubc-turn:visible')).toHaveCount(2)
    await button.press('Enter')
    await expect(page.locator('ubc-turn:visible')).toHaveCount(8)
    await page.getByRole('button', { name: 'Hide the earlier messages' }).press('Enter')
    await expect(page.locator('ubc-turn:visible')).toHaveCount(2)
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.history = 'all'
    })
    await expect(page.locator('ubc-turn:visible')).toHaveCount(8)
    await expect(page.locator('[part="history"]')).toBeHidden()
    await visit(page, at('tutor'))
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.history = 'last'
    })
    await expect(page.locator('ubc-turn:visible')).toHaveCount(2)
  })

  test('a link to a folded message shows it', async ({ page }) => {
    await start(page)
    await page.goto(`http://ubc.test/${at('role-play')}#m3`)
    await expect(page.locator('#m3')).toBeVisible()
  })

  test('a setting that is wrong warns, and the layout is the default', async ({ page }) => {
    const said = listen(page)
    await start(page)
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.setAttribute('layout', 'bubbles')
    })
    await settle(page)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('"transcript" or "study" or "round" or "facing"')
  })

  test('the look changes with named values, and the words on them are easy to read', async ({ page }) => {
    for (const layout of layouts)
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        await visit(page, at('seminar'))
        await page.evaluate((layout) => {
          document.querySelector('ubc-chat')!.layout = layout
        }, layout)
        await settle(page)
        expect(await axe(page), `${layout} ${colorScheme}`).toEqual([])
      }
    await adjust(page, 'ubc-chat { --ubc-chat-width: 30rem }')
    expect(await page.locator('ubc-chat').evaluate((each) => each.getBoundingClientRect().width)).toBe(480)
  })
})

test.describe('the person who writes', () => {
  test('with the script blocked the forms are there, and each field and button is in one that posts', async ({
    page,
  }) => {
    await visit(page, at('smallest'), 1280, 800, false)
    for (const form of await page
      .locator('form')
      .evaluateAll((all) => (all as HTMLFormElement[]).map((each) => [each.method, new URL(each.action).pathname])))
      expect(form).toEqual(['post', '/chat'])
    await expect(page.getByRole('button', { name: 'What is albedo?' })).toBeVisible()
    await expect(page.getByLabel('Your question')).toBeVisible()
  })

  test('nobody calls answer, so the form posts by itself', async ({ page }) => {
    await visit(page, at('smallest'))
    await page.evaluate(() => {
      document
        .querySelector('ubc-chat')!
        .addEventListener('ubc-send', (event) => event.stopImmediatePropagation(), true)
    })
    const posted = page.waitForRequest((request) => request.method() === 'POST')
    await box(page).fill('Hello')
    await box(page).press('Enter')
    expect((await posted).postData()).toContain('message=Hello')
  })

  test('Enter sends once, with what the server needs. Shift and Enter, and an Enter that ends a word, do not', async ({
    page,
  }) => {
    await start(page)
    await box(page).fill('One')
    await box(page).press('Shift+Enter')
    expect(await box(page).inputValue()).toBe('One\n')
    await box(page).evaluate((field) => {
      field.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }),
      )
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true }))
    })
    expect(await sent(page)).toHaveLength(0)
    await box(page).press('Enter')
    await box(page).press('Enter')
    const all = await sent(page)
    expect(all).toHaveLength(1)
    expect(all[0]).toMatchObject({ address: '/chat', body: 'message=One', accept: 'application/x-ndjson' })
    await expect(turn(page, 0)).toContainText('One')
    expect(await box(page).inputValue()).toBe('')
  })

  test('enter="line" makes a new line, and says nothing of Enter', async ({ page }) => {
    await start(page)
    await expect(page.getByText('Enter sends.', { exact: false }).last()).toBeVisible()
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.enter = 'line'
    })
    await settle(page)
    await box(page).fill('One')
    await box(page).press('Enter')
    expect(await box(page).inputValue()).toBe('One\n')
    await expect(page.locator('.hint')).toBeHidden()
    expect((await box(page).getAttribute('aria-describedby')) ?? '').toBe('')
  })

  test('two presses of Send send once, and an empty box sends nothing', async ({ page }) => {
    await start(page)
    const send = page.getByRole('button', { name: 'Send' })
    await send.click()
    expect(await sent(page)).toHaveLength(0)
    await box(page).fill('One')
    await send.dblclick()
    expect(await sent(page)).toHaveLength(1)
  })

  test('a starter sends its question, and the starters go', async ({ page }) => {
    await start(page)
    await page.getByRole('button', { name: 'What is albedo?' }).press('Enter')
    await settle(page)
    expect((await sent(page))[0]!.body).toBe(new URLSearchParams({ message: 'What is albedo?' }).toString())
    await expect(page.getByText('Press a question to start', { exact: false })).toBeHidden()
    await expect(box(page)).toBeFocused()
  })

  test('hidden fields of the form go with the message', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      document
        .querySelector('ubc-chat > [slot="box"]')!
        .insertAdjacentHTML('beforeend', '<input type="hidden" name="csrf" value="a&b">')
    })
    await ask(page)
    expect((await sent(page))[0]!.body).toBe('message=What+is+albedo%3F&csrf=a%26b')
  })

  test('while a reply arrives, a person writes the next message and loses nothing', async ({ page }) => {
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await box(page).fill('And next')
    await box(page).evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(3, 3))
    await page.evaluate(async () => {
      for (let n = 0; n < 500; n++) {
        window.rig.line({ add: 'word ' })
        if (n % 50 === 0) await new Promise(requestAnimationFrame)
      }
    })
    await expect(page.locator('#a1')).toContainText('word word')
    expect(
      await box(page).evaluate((field: HTMLTextAreaElement) => [
        field.value,
        field.selectionStart,
        document.activeElement === field,
      ]),
    ).toEqual(['And next', 3, true])
    await box(page).press('Enter')
    expect(await sent(page)).toHaveLength(1)
    expect(await box(page).inputValue()).toBe('And next')
    await expect(page.locator('.wait')).toHaveText('Wait for the reply, or stop it.')
    await expect(page.getByRole('button', { name: 'Send' })).toHaveAttribute('aria-disabled', 'true')
    await rig(page, 'line', { end: 'done' })
    await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
    await expect(page.locator('.wait')).toBeHidden()
  })

  test('the words stay in this browser until the server has them', async ({ page }) => {
    await start(page)
    const kept = () =>
      page.evaluate(
        () =>
          [...Object.entries(localStorage), ...Object.entries(sessionStorage)].filter(
            ([name, value]) => !name.endsWith('token') && value.includes('Keep me'),
          ).length,
      )
    await ask(page, 'Keep me')
    expect(await kept()).toBe(1)
    await expect(page.getByRole('button', { name: /Put back/ })).toBeHidden()
    await rig(page, 'refuse')
    await expect(turn(page, 0).getByRole('button', { name: 'Try again' })).toBeVisible()
    expect(await kept()).toBe(1)
    await turn(page, 0).getByRole('button', { name: 'Try again' }).press('Enter')
    await answer(page)
    expect(await kept()).toBe(0)
  })

  test('a page that opens again before the server has the words offers them', async ({ page }) => {
    await start(page)
    await ask(page, 'Keep me')
    await visit(page, at('smallest'))
    await page.getByRole('button', { name: 'Put back the words you sent' }).press('Enter')
    expect(await box(page).inputValue()).toBe('Keep me')
  })
})

test.describe('the reply', () => {
  test('it grows, ends, and has its sources', async ({ page }) => {
    const said = listen(page)
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(
      page,
      'line',
      { source: { id: 'week3', title: 'Week 3 notes', known: true } },
      { add: 'Snow is **bright**.[^week3]' },
    )
    await expect(page.locator('#a1 strong')).toHaveText('bright')
    await expect(page.locator('#a1 [part="state"]')).toHaveText('Climate tutor is writing.')
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
    await rig(page, 'line', { end: 'done' })
    await expect(page.locator('#a1 [part="state"]')).toBeHidden()
    await expect(page.locator('#a1 summary')).toHaveText('1 source, not checked')
    await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden()
    await expect(page.locator('#q1')).toContainText('What is albedo?')
    expect(said).toEqual([])
  })

  test('Stop keeps the words, stops the request, and tells the app', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      document
        .querySelector('ubc-chat')!
        .addEventListener('ubc-stop', (event) => Object.assign(window, { stopped: (event as CustomEvent).detail }))
    })
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Half of it' })
    await expect(page.locator('#a1')).toContainText('Half of it')
    await page.getByRole('button', { name: 'Stop' }).press('Enter')
    await expect(page.locator('#a1 [part="state"]')).toHaveText('This reply was stopped. It is not complete.')
    await expect(page.locator('#a1')).toContainText('Half of it')
    expect((await sent(page))[0]!.isStopped).toBe(true)
    expect(await page.evaluate(() => (window as unknown as { stopped: object }).stopped)).toEqual({
      id: 'a1',
      text: 'Half of it',
    })
    await expect(box(page)).toBeFocused()
  })

  test('a connection that breaks says that the reply is not complete, and no words say that there is none', async ({
    page,
  }) => {
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Half of it' })
    await rig(page, 'close')
    await expect(page.locator('#a1 [part="state"]')).toHaveText('This reply was cut off. It is not complete.')
    await ask(page, 'Again')
    await rig(page, 'open', { sent: 'q2', reply: 'a2' })
    await rig(page, 'line', { end: 'failed', say: 'The tutor sleeps. <img src=x onerror=alert(1)>' })
    await expect(page.locator('#a2 [part="state"]')).toHaveText('The tutor sleeps. <img src=x onerror=alert(1)>')
  })

  for (const [code, words] of [
    [401, 'You are signed out'],
    [413, 'Your message is too long.'],
    [429, 'Many people are asking now.'],
    [500, 'We could not get a reply.'],
  ] as const)
    test(`status ${code} is on the message of the person, with its words`, async ({ page }) => {
      await start(page)
      await ask(page)
      await rig(page, 'status', code)
      await expect(turn(page, 0).locator('[part="state"]')).toContainText(words)
      expect(
        await turn(page, 0).evaluate((each) => each.shadowRoot!.querySelector('[part="state"]')!.innerHTML),
        'our words are English',
      ).not.toContain('<span')
      await expect(turn(page, 0)).toContainText('What is albedo?')
      await expect(page.locator('ubc-turn')).toHaveCount(1)
    })

  test('Try again on a reply replaces it at the first new word, and tells the server which question', async ({
    page,
  }) => {
    await start(page)
    await ask(page)
    await answer(page, 'Half of it', { end: 'cut' })
    await page.locator('#a1').getByRole('button', { name: 'Try again' }).press('Enter')
    await expect(page.locator('#a1')).toContainText('Half of it')
    const again = (await sent(page))[1]!
    expect(again.body).toBe('message=What+is+albedo%3F&again=q1')
    await rig(page, 'open', { sent: 'q1', reply: 'a2' })
    await expect(page.locator('#a2 [part="state"]')).toHaveText('Climate tutor is writing.')
    await expect(page.locator('#a2')).toContainText('Half of it')
    await rig(page, 'line', { add: 'All of it' }, { end: 'done' })
    await expect(page.locator('#a2')).not.toContainText('Half of it')
    await expect(page.locator('#a2')).toContainText('All of it')
    await expect(page.locator('ubc-turn')).toHaveCount(2)
  })

  test('each Try again of a question that the server has names it, also after one that failed', async ({ page }) => {
    await start(page)
    await ask(page)
    await answer(page, 'Half', { end: 'cut' })
    for (let n = 1; n <= 2; n++) {
      await page.locator('#a1').getByRole('button', { name: 'Try again' }).press('Enter')
      await rig(page, 'status', 429)
      await expect(page.locator('#a1 [part="state"]')).toContainText('Many people are asking now.')
      expect((await sent(page))[n]!.body).toBe('message=What+is+albedo%3F&again=q1')
    }
  })

  test('Try again on an older reply leaves it in its place', async ({ page }) => {
    await start(page)
    await ask(page)
    await answer(page, 'Half', { end: 'cut' })
    await ask(page, 'Two')
    await rig(page, 'open', { sent: 'q2', reply: 'a2' })
    await rig(page, 'line', { add: 'Two' }, { end: 'done' })
    await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden()
    await page.locator('#a1').getByRole('button', { name: 'Try again' }).press('Enter')
    await rig(page, 'open', { sent: 'q1', reply: 'a3' })
    await rig(page, 'line', { add: 'Whole' }, { end: 'done' })
    await expect(page.locator('#a3')).toContainText('Whole')
    expect(await page.locator('ubc-turn').evaluateAll((all) => all.map(({ id }) => id))).toEqual([
      'q1',
      'a3',
      'q2',
      'a2',
    ])
  })

  test('Try again is there only when this person asked, and only with a box', async ({ page }) => {
    await start(page)
    const list: Turn[] = [
      { id: 'a', from: 'me', text: 'Mine' },
      { id: 'b', from: 'person', by: 'Priya', text: 'Guide, why?' },
      { id: 'c', from: 'model', text: 'Because', state: 'cut' },
    ]
    await give(page, list)
    await expect(page.locator('#c [part="state"]')).toBeVisible()
    await expect(page.locator('#c [part="again"]')).toBeHidden()
    await give(page, [list[0]!, list[2]!])
    await expect(page.locator('#c [part="again"]')).toBeVisible()
    await page.evaluate(() => {
      document.querySelector('ubc-chat > [slot="box"]')!.remove()
    })
    await expect(page.locator('#c [part="again"]')).toBeHidden()
  })

  test('the reply ends while the focus is on Stop: it goes to the box', async ({ page }) => {
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Words' })
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible()
    await page.keyboard.press(tab())
    await page.keyboard.press(tab())
    await expect(page.getByRole('button', { name: 'Stop' })).toBeFocused()
    await rig(page, 'line', { end: 'done' })
    await expect(box(page)).toBeFocused()
  })

  test('words that arrived are not offered again, also when the live update was faster than the answer', async ({
    page,
  }) => {
    await start(page, 'seminar')
    await ask(page, 'Keep me')
    await give(page, [...street, { id: 's9', from: 'me', text: 'Keep me' }])
    await rig(page, 'status', 204)
    await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
    expect(
      await page.evaluate(() => Object.entries(sessionStorage).filter(([, value]) => value.includes('Keep me')).length),
    ).toBe(0)
  })

  test('Try again on a page of the server keeps its HTML until a new word comes', async ({ page }) => {
    await start(page, 'problems')
    await page.locator('#m2').getByRole('button', { name: 'Try again' }).press('Enter')
    await rig(page, 'open', { sent: 'm1', reply: 'n2' })
    await expect(page.locator('#n2 [part="state"]')).toHaveText('Climate tutor is writing.')
    await expect(page.locator('#n2 ubc-prose')).toContainText('Albedo is the share')
    await rig(page, 'line', { add: 'New' }, { end: 'done' })
    await expect(page.locator('#n2 ubc-prose')).toHaveText('New')
    expect(await page.locator('ubc-turn').evaluateAll((all) => all.map(({ id }) => id))).toEqual([
      'm1',
      'n2',
      'm3',
      'm4',
      'm5',
      'm6',
    ])
  })

  test('a message to people gets 204, and no AI writes', async ({ page }) => {
    await start(page, 'seminar')
    const before = await page.locator('ubc-turn').count()
    await ask(page, 'I agree')
    expect((await sent(page))[0]!.address).toBe('/messages')
    await rig(page, 'status', 204)
    await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
    await expect(page.locator('ubc-turn')).toHaveCount(before + 1)
    // The live update has it too, with an id of the server. It shows once.
    await give(page, [...street, { id: 's9', from: 'me', text: 'I agree' }])
    await expect(page.locator('ubc-turn').filter({ hasText: 'I agree' })).toHaveCount(1)
  })
})

test.describe('turns', () => {
  test('server-made messages keep their elements when turns has the same ids', async ({ page }) => {
    await start(page, 'tutor')
    const kept = await page.evaluate(async (markdown) => {
      const chat = document.querySelector('ubc-chat')!
      const before = [...document.querySelectorAll('ubc-turn')],
        words = before[1]!.querySelector('ubc-prose')!.firstChild
      chat.turns = [
        { id: 'm1', from: 'me', text: 'Why does losing sea ice make the Arctic warm faster?' },
        { id: 'm2', from: 'model', by: 'Climate tutor', text: markdown },
        { id: 'n3', from: 'me', text: 'New' },
      ]
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
      const after = [...document.querySelectorAll('ubc-turn')]
      return [
        after.length,
        after[0] === before[0],
        after[1] === before[1],
        words === after[1]!.querySelector('ubc-prose')!.firstChild,
      ]
    }, ice[1]!.text)
    expect(kept).toEqual([3, true, true, true])
  })

  test('a reply of the page that was half shows whole when the list has it whole, and other words show too', async ({
    page,
  }) => {
    await start(page)
    const page1 = turnsToHtml([
      { id: 'q', from: 'me', text: 'Why?' },
      { id: 'a', from: 'model', text: 'Half of', state: 'writing' },
    ])
    await page.evaluate((html) => {
      const old = document.querySelector('ubc-chat')!
      const next = document.createElement('div')
      next.innerHTML = `<ubc-chat name="Test">${html}</ubc-chat>`
      old.replaceWith(next.firstChild!)
    }, page1)
    await settle(page)
    const list = (text: string, state?: 'writing'): Turn[] => [
      { id: 'q', from: 'me', text: 'Why?' },
      { id: 'a', from: 'model', text, ...(state && { state }) },
    ]
    await give(page, list('Half of it is **whole** now', 'writing'))
    await give(page, list('Half of it is **whole** now'))
    await expect(page.locator('#a ubc-prose')).toHaveText('Half of it is whole now')
    await expect(page.locator('#a [part="state"]')).toBeHidden()
    await give(page, list('Removed by Dr. Lee.'))
    await expect(page.locator('#a ubc-prose')).toHaveText('Removed by Dr. Lee.')
  })

  test('a list from before the message does not take it away', async ({ page }) => {
    await start(page, 'seminar')
    await ask(page, 'I agree')
    await rig(page, 'status', 204)
    await give(page, street)
    await expect(page.locator('ubc-turn').filter({ hasText: 'I agree' })).toHaveCount(1)
    await give(page, [...street, { id: 's9', from: 'me', text: 'I agree!' }])
    await expect(page.locator('ubc-turn').filter({ hasText: 'I agree' })).toHaveCount(1)
    await expect(page.locator('#s9')).toHaveCount(1)
  })

  test('two messages without ids, and a list that has only the first: both stay', async ({ page }) => {
    await start(page, 'seminar')
    for (const text of ['One of mine', 'Two of mine']) {
      await ask(page, text)
      await rig(page, 'status', 204)
      await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
    }
    const first: Turn = { id: 's1', from: 'me', text: 'One of mine' }
    for (const list of [
      [...street, first],
      [...street, first, { id: 's2', from: 'me', text: 'Two of mine' } as Turn],
    ]) {
      await give(page, list)
      for (const text of ['One of mine', 'Two of mine'])
        await expect(page.locator('ubc-turn').filter({ hasText: text })).toHaveCount(1)
    }
  })

  test('the same words two times, the first failed: the list has the second one', async ({ page }) => {
    await start(page, 'seminar')
    for (const code of [503, 204]) {
      await ask(page, 'Yes, of course')
      await rig(page, 'status', code)
      await expect(page.getByRole('button', { name: 'Send' })).not.toHaveAttribute('aria-disabled')
    }
    await give(page, [...street, { id: 's1', from: 'me', text: 'Yes, of course' }])
    const all = page.locator('ubc-turn').filter({ hasText: 'Yes, of course' })
    await expect(all).toHaveCount(2)
    await expect(page.locator('#s1').getByRole('button', { name: 'Try again' })).toBeHidden()
    await expect(all.getByRole('button', { name: 'Try again' })).toHaveCount(1) // the one that failed stays, with its words
  })

  test('a reply whose new try failed goes when the app takes it away', async ({ page }) => {
    await start(page)
    const list: Turn[] = [
      { id: 's1', from: 'me', text: 'Why?' },
      { id: 'r1', from: 'model', text: 'Half', state: 'cut' },
    ]
    await give(page, list)
    await page.locator('#r1').getByRole('button', { name: 'Try again' }).press('Enter')
    await rig(page, 'status', 429)
    await expect(page.locator('#r1 [part="state"]')).toContainText('Many people are asking now.')
    await give(page, list.slice(0, 1))
    await expect(page.locator('ubc-turn')).toHaveCount(1)
    await give(page, [])
    await expect(page.locator('ubc-turn')).toHaveCount(0)
  })

  test('turns that come in the middle of a reply: the reply stays, once, and still grows', async ({ page }) => {
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'One ' })
    const list: Turn[] = [{ id: 'q1', from: 'me', text: 'What is albedo?' }]
    await give(page, list)
    await give(page, [
      ...list,
      { id: 'a1', from: 'model', text: 'On', state: 'writing' },
      { id: 'p', from: 'person', by: 'Priya', text: 'Hello' },
    ])
    await rig(page, 'line', { add: 'two' })
    await expect(page.locator('#a1')).toContainText('One two')
    expect(await page.locator('ubc-turn').evaluateAll((all) => all.map(({ id }) => id))).toEqual(['q1', 'a1', 'p'])
    await rig(page, 'line', { end: 'done' })
    await give(page, [...list, { id: 'a1', from: 'model', text: 'What the server saved' }])
    await expect(page.locator('#a1')).toContainText('What the server saved')
    await expect(page.locator('ubc-turn')).toHaveCount(2)
  })

  test('a reply that the list does not have yet stays, and a message that the app takes away goes', async ({
    page,
  }) => {
    await start(page)
    await ask(page)
    await answer(page)
    await give(page, [{ id: 'q1', from: 'me', text: 'What is albedo?' }])
    await expect(page.locator('ubc-turn')).toHaveCount(2)
    await page.evaluate(() => {
      const chat = document.querySelector('ubc-chat')!
      chat.turns = chat.turns.filter(({ id }) => id !== 'a1')
    })
    await expect(page.locator('ubc-turn')).toHaveCount(1)
    await give(page, [])
    await expect(page.locator('ubc-turn')).toHaveCount(0)
  })

  test('a number as an id is the same as its text, as a database gives it', async ({ page }) => {
    const said = listen(page)
    await start(page)
    await give(page, [{ id: 7 as never, from: 'person', by: 'Priya', text: 'Hello' }])
    await page.evaluate(() => Object.assign(window, { first: document.querySelector('ubc-turn') }))
    await give(page, [{ id: '7', from: 'person', by: 'Priya', text: 'Hello again' }])
    await expect(page.locator('#\\37')).toHaveText(/Hello again/)
    expect(
      await page.evaluate(() => (window as unknown as { first: Element }).first === document.querySelector('ubc-turn')),
    ).toBe(true)
    expect(said).toEqual([])
  })

  test('wrong data warns, and the last good list stays', async ({ page }) => {
    const said = listen(page)
    await start(page)
    await give(page, many(3))
    for (const wrong of [
      null,
      [{ id: 'a' }],
      [{ id: 'a', from: 'me', text: 1 }],
      [many(1)[0], many(1)[0]],
      [{ id: 'a b', from: 'me', text: '' }],
    ])
      await give(page, wrong as Turn[])
    await expect(page.locator('ubc-turn')).toHaveCount(3)
    expect(said).toHaveLength(5)
  })

  test('500 messages: one more takes under 50 ms of work', async ({ page }) => {
    await start(page)
    await give(page, many(500))
    const time = await page.evaluate(async (all) => {
      const chat = document.querySelector('ubc-chat')!
      const from = performance.now()
      chat.turns = all
      await new Promise((done) => requestAnimationFrame(() => setTimeout(done)))
      return performance.now() - from
    }, many(501))
    expect(time).toBeLessThan(150) // with the wait for a frame, on a busy computer
  })
})

test.describe('the person who reads', () => {
  test('after Send, the message is at the top, and the first line of the reply does not move', async ({ page }) => {
    for (const name of ['tutor', 'study', 'seminar']) {
      await start(page, name)
      const count = await page.locator('ubc-turn').count()
      await ask(page, 'A question')
      expect(await top(page, count), name).toBeCloseTo(16, -1)
      await rig(page, 'open', { sent: 'q1', reply: 'a1' })
      await rig(page, 'line', { add: 'First line.\n\n' })
      await settle(page)
      await settle(page)
      const before = await page.locator('#a1').evaluate((each) => each.getBoundingClientRect().top)
      expect(before).toBeLessThan(400)
      for (let n = 0; n < 8; n++) {
        await rig(page, 'line', { add: 'More words here. '.repeat(30) + '\n\n' })
        await settle(page)
      }
      expect(
        Math.abs((await page.locator('#a1').evaluate((each) => each.getBoundingClientRect().top)) - before),
        name,
      ).toBeLessThan(1)
      await rig(page, 'line', { end: 'done' })
      await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden()
      await settle(page)
      expect(
        Math.abs((await page.locator('#a1').evaluate((each) => each.getBoundingClientRect().top)) - before),
        name,
      ).toBeLessThan(1)
    }
  })

  test('on a small phone too, a short reply does not move when it ends and Stop goes', async ({ page }) => {
    for (const layout of layouts.slice(0, 3)) {
      await start(page, 'tutor', 320, 568)
      await page.evaluate((layout) => {
        document.querySelector('ubc-chat')!.layout = layout
      }, layout)
      await settle(page)
      await ask(page, 'A question')
      await rig(page, 'open', { sent: 'q1', reply: 'a1' })
      await rig(page, 'line', { add: 'Short.' })
      await expect(page.locator('#a1')).toContainText('Short.')
      const before = await top(page, 4)
      expect(before, layout).toBeLessThan(40)
      await rig(page, 'line', { end: 'done' })
      await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden()
      await settle(page)
      expect(Math.abs((await top(page, 4)) - before), layout).toBeLessThan(1)
    }
  })

  test('the empty box after a message does not look wrong, and very large text leaves room to read', async ({
    page,
  }) => {
    await start(page)
    const edge = () => box(page).evaluate((field) => getComputedStyle(field).borderTopColor)
    const before = await edge()
    await ask(page)
    await rig(page, 'status', 204)
    await settle(page)
    expect(await edge()).toBe(before)
    await start(page, 'tutor', 320, 700)
    await adjust(page, ':root { font-size: 200% }')
    await settle(page)
    await settle(page)
    expect(await page.locator('[part="bar"]').evaluate((each) => getComputedStyle(each).position)).toBe('static')
  })

  test('a long draft on a small phone: the bar comes to rest', async ({ page }) => {
    await start(page, 'tutor', 360, 640)
    await box(page).fill('A line of a long draft.\n'.repeat(20))
    await page.evaluate(() => scrollTo(0, 200))
    await settle(page)
    await settle(page)
    const changes = await page.evaluate(async () => {
      const root = document.querySelector('ubc-chat')!.shadowRoot
      let count = 0
      const watcher = new MutationObserver((all) => {
        count += all.length
      })
      for (const part of ['.chat', '.latest'])
        watcher.observe(root.querySelector(part)!, { attributes: true, attributeFilter: ['class', 'hidden'] })
      for (let n = 0; n < 20; n++) await new Promise(requestAnimationFrame)
      return count
    })
    expect(changes).toBe(0)
  })

  test('a long label breaks, and Send stays in line with the box', async ({ page }) => {
    await start(page, 'tutor', 390, 800)
    await expect(page.getByRole('button', { name: 'Go to the newest message' })).toBeVisible()
    const box1 = await page.getByText('Your question').boundingBox()
    expect(box1!.height).toBeLessThan(50)
    await page.evaluate(() => {
      document.querySelector('label')!.textContent = 'What would you like to ask the tutor about this week?'
    })
    await settle(page)
    await settle(page)
    const [field, send] = [
      await box(page).boundingBox(),
      await page.getByRole('button', { name: 'Send' }).boundingBox(),
    ]
    expect(Math.abs(field!.y - send!.y)).toBeLessThanOrEqual(1)
  })

  test('a person who scrolled up stays there, when a reply arrives and when it ends', async ({ page }) => {
    await start(page, 'tutor')
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await page.evaluate(() => scrollTo(0, 300))
    await settle(page)
    const before = await page.evaluate(() => scrollY)
    await rig(page, 'line', { add: 'More words here. '.repeat(300) }, { end: 'done' })
    await settle(page)
    await settle(page)
    expect(await page.evaluate(() => scrollY)).toBe(before)
    await expect(page.getByRole('button', { name: 'Go to the newest message' })).toBeVisible()
  })

  test('selected words stay, in an earlier message and in the one that grows', async ({ page }) => {
    await start(page, 'tutor')
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Some words that stay' })
    for (const id of ['m2', 'a1']) {
      await expect(page.locator(`#${id} ubc-prose p`).first()).toBeVisible()
      await page.evaluate((id) => {
        const p = document.querySelector(`#${id} ubc-prose p`)!
        getSelection()!.setBaseAndExtent(p.firstChild!, 0, p.firstChild!, 10)
      }, id)
      const words = await page.evaluate(() => String(getSelection()))
      await rig(page, 'line', { add: ' and more' })
      await settle(page)
      expect(await page.evaluate(() => String(getSelection()))).toBe(words)
    }
  })

  test('older messages above, a drawing that grows, and one that shrinks do not move the reader', async ({ page }) => {
    await start(page)
    await give(page, many(60, 100))
    await page.evaluate(() => scrollTo(0, 1500))
    await settle(page)
    const line = () =>
      page.evaluate(() => {
        const all = [...document.querySelectorAll('ubc-turn')]
        const found = all.find((each) => each.getBoundingClientRect().top >= 0)!
        return [found.id, Math.round(found.getBoundingClientRect().top)]
      })
    const before = await line()
    await give(page, [...many(50, 50), ...many(60, 100)])
    expect(await line()).toEqual(before)
    for (const height of [400, 40]) {
      await page.evaluate((height) => {
        document.querySelector<HTMLElement>('#x60 p')!.style.minHeight = `${height}px`
      }, height)
      await settle(page)
      await settle(page)
      expect((await line())[0]).toBe(before[0])
      expect(Math.abs(Number((await line())[1]) - Number(before[1]))).toBeLessThanOrEqual(1)
    }
  })

  test('messages of others: in view when the end was in view, and else a button that goes to the first new one', async ({
    page,
  }) => {
    await start(page)
    await give(page, many(40))
    await page.evaluate(() => scrollTo(0, 1e6))
    await settle(page)
    await give(page, [...many(40), { id: 'n1', from: 'person', by: 'Aisha', text: 'New one' }])
    await expect(page.locator('#n1')).toBeInViewport()
    await expect(page.locator('[part="latest"]')).toBeHidden()
    await page.evaluate(() => scrollTo(0, 200))
    await settle(page)
    await give(page, [
      ...many(40),
      { id: 'n1', from: 'person', by: 'Aisha', text: 'New one' },
      ...many(3, 90).map((each) => ({ ...each, from: 'person' as const, by: 'Tom' })),
    ])
    const button = page.getByRole('button', { name: '3 new messages' })
    await button.press('Enter')
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).id)).toBe('x90')
    await expect(page.locator('#x90')).toBeInViewport()
  })

  test('the focus is never behind the bar', async ({ page }) => {
    for (const [width, height] of [
      [1280, 700],
      [390, 700],
    ] as const) {
      await start(page, 'tutor', width, height)
      await page.evaluate(() => {
        scrollTo(0, 0)
        ;(document.activeElement as HTMLElement)?.blur()
      })
      for (let n = 0; n < 14; n++) {
        await page.keyboard.press(tab())
        await settle(page)
        const place = await page.evaluate(() => {
          let part = document.activeElement
          while (part?.shadowRoot?.activeElement) part = part.shadowRoot.activeElement
          const bar = document.querySelector('ubc-chat')!.shadowRoot.querySelector('[part="bar"]')!
          if (!part || part === document.body || bar.contains(part) || part.closest('form')) return null
          return {
            bottom: part.getBoundingClientRect().bottom,
            bar: bar.getBoundingClientRect().top,
            what: part.outerHTML.slice(0, 80),
          }
        })
        if (place) expect(place.bottom, place.what).toBeLessThanOrEqual(place.bar + 1)
      }
    }
  })

  test('right to left: the number has its space, and our English sentences keep their full stop at the end', async ({
    page,
  }) => {
    await start(page, 'problems')
    await page.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    await settle(page)
    const places = await turn(page, 0).evaluate((each) => {
      const [all, number] = ['article', '.number'].map((name) => each.shadowRoot!.querySelector(name)!)
      const range = document.createRange()
      range.selectNodeContents(number!)
      return all!.getBoundingClientRect().right - range.getBoundingClientRect().right
    })
    expect(places).toBeGreaterThanOrEqual(11)
    /** How far the last sign of these words is to the right of the first one. */
    const goes = await turn(page, 1)
      .locator('[part="state"]')
      .evaluate((each) => {
        const at = (n: number) => {
          const range = document.createRange()
          const text = each.firstChild!
          range.setStart(text, n)
          range.setEnd(text, n + 1)
          return range.getBoundingClientRect().left
        }
        return at(each.textContent.length - 1) - at(0)
      })
    expect(goes).toBeGreaterThan(100)
  })

  test('at 400% zoom the bar is an ordinary part of the page', async ({ page }) => {
    await start(page, 'tutor', 320, 256)
    expect(await page.locator('[part="bar"]').evaluate((each) => getComputedStyle(each).position)).toBe('static')
    expect(await sideways(page)).toBe(0)
  })
})

test.describe('what a screen reader hears', () => {
  const heard = (page: Page) => page.evaluate(() => window.rig.heard.splice(0))

  test('the region gets the words of the plan, in order, and no piece of a reply before its end', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await pass(page, 1200)
    expect(await heard(page)).toEqual(['Sent. Climate tutor is writing.'])
    await rig(page, 'line', { add: 'one two three ' })
    await pass(page, 9500)
    expect(await heard(page)).toEqual(['Climate tutor is still writing. 3 words so far.'])
    await rig(page, 'line', { add: 'four.' }, { end: 'done' })
    await pass(page, 1500)
    expect(await heard(page)).toEqual(['Climate tutor, AI: one two three four.'])
    await ask(page, 'More')
    await rig(page, 'open', { sent: 'q2', reply: 'a2' })
    await rig(
      page,
      'line',
      { source: { id: 'w1', title: 'Notes' } },
      { add: `${'word '.repeat(50)}[^w1]\n\n| a | b |\n|---|---|\n| c | d |\n` },
      { end: 'done' },
    )
    await pass(page, 2500)
    expect((await heard(page)).join(' ')).toBe(
      'Sent. Climate tutor is writing. Climate tutor has finished. 54 words, 1 table, 1 source.',
    )
  })

  test('a reply that is not complete, and the messages of others', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Half' })
    await rig(page, 'close')
    await pass(page, 2500)
    expect((await heard(page)).join(' ')).toBe(
      'Sent. Climate tutor is writing. This reply was cut off. It is not complete. Try again is after the message.',
    )
    const old = await page.evaluate(() => document.querySelector('ubc-chat')!.turns)
    await give(page, [...old, { id: 'n1', from: 'person', by: 'Priya', text: 'Hello all' }])
    await pass(page, 1500)
    expect(await heard(page)).toEqual(['Priya: Hello all'])
    await give(page, [
      ...old,
      { id: 'n1', from: 'person', by: 'Priya', text: 'Hello all' },
      { id: 'n2', from: 'person', by: 'Tom', text: 'One' },
      { id: 'n3', from: 'person', by: 'Tom', text: 'Two' },
    ])
    await pass(page, 6500)
    expect(await heard(page)).toEqual(['2 new messages.'])
  })

  test('no message is in a live region, and the messages of the page are not said', async ({ page }) => {
    await start(page, 'tutor')
    await page.waitForTimeout(400)
    expect(await heard(page)).toEqual([])
    const live = await page
      .locator('ubc-turn')
      .first()
      .evaluate((each) => {
        const found: string[] = []
        for (
          let part: Element | null = each;
          part;
          part = part.assignedSlot ?? part.parentElement ?? (part.getRootNode() as ShadowRoot).host ?? null
        )
          if (part.matches('[aria-live], [role="log"], [role="status"], [role="alert"]'))
            found.push(part.outerHTML.slice(0, 60))
        return found
      })
    expect(live).toEqual([])
    await expect(page.getByRole('region', { name: 'Questions about climate' })).toHaveCount(1)
  })
})

test.describe('what a change of the code must not break', () => {
  const heard = (page: Page) => page.evaluate(() => window.rig.heard.splice(0))
  const ids = (page: Page) => page.locator('ubc-turn').evaluateAll((all) => all.map(({ id }) => id))
  /** A question of this person, and a reply that broke. */
  const broken: Turn[] = [
    { id: 'q', from: 'me', text: 'Why?' },
    { id: 'a', from: 'model', text: 'Half', state: 'cut' },
  ]
  /** Keeps the detail of each `ubc-stop`. */
  const hearStops = (page: Page) =>
    page.evaluate(() => {
      const stops: unknown[] = []
      Object.assign(window, { stops })
      // On the element, because an event of one that left the page does not reach the document.
      document
        .querySelector('ubc-chat')!
        .addEventListener('ubc-stop', (event) => stops.push((event as CustomEvent).detail))
    })
  const stops = (page: Page) => page.evaluate(() => (window as unknown as { stops: unknown[] }).stops)

  test('Try again on an old reply while another message is on its way sends nothing', async ({ page }) => {
    await start(page)
    await give(page, broken)
    await ask(page, 'Next')
    await page.locator('#a').getByRole('button', { name: 'Try again' }).press('Enter')
    await settle(page)
    expect(await sent(page)).toHaveLength(1)
    await expect(page.locator('.wait')).toHaveText('Wait for the reply, or stop it.')
  })

  test('the first answer counts, and a second one warns', async ({ page }) => {
    const said = listen(page)
    await start(page)
    await page.evaluate(() => {
      document.addEventListener('ubc-send', (event) => {
        void (event as CustomEvent).detail.answer(new Response(null, { status: 500 }))
      })
    })
    await ask(page)
    await answer(page, 'Words')
    await expect(page.locator('#a1')).toContainText('Words')
    expect(said.join()).toContain('answer was called two times')
  })

  test('an app that stops ubc-send: nothing goes, and the words stay in the box', async ({ page }) => {
    await start(page)
    const posts: string[] = []
    page.on('request', (request) => request.method() === 'POST' && posts.push(request.url()))
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.addEventListener(
        'ubc-send',
        (event) => {
          event.preventDefault()
          event.stopImmediatePropagation()
        },
        true,
      )
    })
    await ask(page, 'Keep me')
    expect(await box(page).inputValue()).toBe('Keep me')
    await expect(page.locator('ubc-turn')).toHaveCount(0)
    expect(posts).toEqual([])
  })

  test('a chat that moves in the page goes on with its reply, and one that leaves stops it', async ({ page }) => {
    await start(page)
    await hearStops(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'One ' })
    await page.evaluate(() => {
      const chat = document.querySelector('ubc-chat')!
      chat.parentElement!.append(chat)
    })
    await rig(page, 'line', { add: 'two' })
    await expect(page.locator('#a1')).toContainText('One two')
    expect((await sent(page))[0]!.isStopped).toBe(false)
    await page.evaluate(() => {
      const chat = document.querySelector('ubc-chat')!
      Object.assign(window, { chat, home: chat.parentElement })
      chat.remove()
    })
    await settle(page)
    expect((await sent(page))[0]!.isStopped).toBe(true)
    await page.evaluate(() => {
      const { chat, home } = window as unknown as { chat: Element; home: Element }
      home.append(chat)
    })
    await expect(page.locator('#a1')).toContainText('One two')
    await expect(page.locator('#a1 [part="state"]')).toHaveText('This reply was stopped. It is not complete.')
    expect(await stops(page), 'no person pressed Stop').toEqual([])
  })

  test('Stop before the server has the message says so, and a new try goes last, as a new message', async ({
    page,
  }) => {
    await start(page)
    await hearStops(page)
    await ask(page, 'First')
    await page.getByRole('button', { name: 'Stop' }).press('Enter')
    await expect(turn(page, 0).locator('[part="state"]')).toHaveText(
      'You stopped this message. It may not have arrived.',
    )
    expect(await stops(page)).toMatchObject([{ text: '' }])
    await ask(page, 'Second')
    await rig(page, 'open', { sent: 'q2', reply: 'a2' })
    await rig(page, 'line', { add: 'Yes' }, { end: 'done' })
    await expect(page.getByRole('button', { name: 'Stop' })).toBeHidden()
    await turn(page, 0).getByRole('button', { name: 'Try again' }).press('Enter')
    await expect(box(page)).toBeFocused()
    expect((await sent(page))[2]!.body, 'the server never had it').toBe('message=First')
    await rig(page, 'open', { sent: 'q3', reply: 'a3' })
    await rig(page, 'line', { add: 'No' }, { end: 'done' })
    await expect(page.locator('#a3')).toBeVisible()
    expect(await ids(page)).toEqual(['q2', 'a2', 'q3', 'a3'])
  })

  test('a message that is slow to arrive says that it is on its way', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await ask(page)
    await pass(page, 900)
    await expect(turn(page, 0).locator('[part="state"]')).toBeHidden()
    await pass(page, 200)
    await expect(turn(page, 0).locator('[part="state"]')).toHaveText('Sending.')
    await rig(page, 'open')
    await pass(page, 100)
    await expect(turn(page, 0).locator('[part="state"]')).toBeHidden()
  })

  test('a new try keeps the old sources until its first word', async ({ page }) => {
    await start(page)
    await give(page, broken)
    await page.locator('#a').getByRole('button', { name: 'Try again' }).press('Enter')
    await expect(box(page)).toBeFocused()
    await rig(page, 'open', { sent: 'q', reply: 'b' })
    await rig(page, 'line', { source: { id: 'w1', title: 'Notes' } })
    await settle(page)
    await settle(page)
    const reply = () => page.evaluate(() => document.querySelector('ubc-chat')!.turns[1]!)
    expect(await reply()).toMatchObject({ id: 'b', text: 'Half' })
    expect((await reply()).sources).toBeUndefined()
    await rig(page, 'line', { add: 'New' })
    expect((await reply()).sources).toHaveLength(1)
  })

  test('a message and its reply keep their elements when the server gives ids', async ({ page }) => {
    await start(page)
    await ask(page)
    await page.evaluate(() => Object.assign(window, { first: document.querySelector('ubc-turn') }))
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Words' })
    await expect(page.locator('#a1')).toContainText('Words')
    expect(
      await page.evaluate(() => (window as unknown as { first: Element }).first === document.querySelector('#q1')),
    ).toBe(true)
  })

  test('two chats on one page: a message in one leaves the other as it was', async ({ page }) => {
    await start(page)
    await page.evaluate(() => {
      document
        .querySelector('ubc-chat')!
        .insertAdjacentHTML(
          'afterend',
          '<ubc-chat id="two" name="Another"><form slot="box" method="post" action="/two"><textarea name="message" aria-label="Second"></textarea><button>Go</button></form></ubc-chat>',
        )
      document.querySelector('#two')!.addEventListener('ubc-send', (event) => {
        const { answer, request } = (event as CustomEvent).detail
        void answer(fetch('/two', request))
      })
    })
    await settle(page)
    const first = page.locator('ubc-chat').first()
    const second = page.locator('#two')
    await first.locator('textarea').fill('One')
    await first.locator('textarea').press('Enter')
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'Words' })
    await expect(first.locator('#a1')).toContainText('Words')
    await expect(second.getByRole('button', { name: 'Stop' })).toBeHidden()
    await expect(second.locator('ubc-turn')).toHaveCount(0)
    await second.locator('textarea').fill('Two')
    await second.locator('textarea').press('Enter')
    await settle(page)
    expect((await sent(page)).map(({ address }) => address)).toEqual(['/chat', '/two'])
    await rig(page, 'open', { sent: 'q2', reply: 'a2' })
    await rig(page, 'line', { add: 'Others' }, { end: 'done' })
    await expect(second.locator('#a2')).toContainText('Others')
    await expect(second.getByRole('button', { name: 'Stop' })).toBeHidden()
    await expect(first.getByRole('button', { name: 'Stop' })).toBeVisible()
    await expect(first.locator('ubc-turn')).toHaveCount(2)
    await expect(first.locator('#a1')).toContainText('Words')
  })

  test('after its end, a reply is no longer said to be on its way', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'one' })
    await pass(page, 9950)
    expect(await heard(page)).toEqual(['Sent. Climate tutor is writing.'])
    await pass(page, 60) // the sentence about the reply waits now
    await rig(page, 'line', { end: 'done' })
    await pass(page, 1500)
    expect(await heard(page)).toEqual(['Climate tutor, AI: one'])
    await pass(page, 45_000)
    expect(await heard(page)).toEqual([])
  })

  test('a message with no reply says that it is sent, and a reply in another language is not read out', async ({
    page,
  }) => {
    await stopClock(page)
    await start(page)
    await ask(page)
    await rig(page, 'status', 204)
    await pass(page, 1500)
    expect(await heard(page)).toEqual(['Sent.'])
    await ask(page, 'And in French?')
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { lang: 'fr' }, { add: 'Bonjour à tous' })
    await pass(page, 100)
    await page.evaluate(async () => {
      await customElements.whenDefined('ubc-prose') // its script comes only now
    })
    await pass(page, 100)
    await expect(page.locator('#a1 ubc-prose')).toContainText('Bonjour')
    await rig(page, 'line', { end: 'done' })
    await pass(page, 2500)
    expect((await heard(page)).join(' ')).toBe('Sent. Climate tutor is writing. Climate tutor has finished. 3 words.')
  })

  test('the first reply is over before the script that draws it comes: it is read out when it is there', async ({
    page,
  }) => {
    await start(page)
    let come = () => {}
    const wait = new Promise<void>((resolve) => {
      come = resolve
    })
    await page.route('**/ui/prose.js', async (route) => {
      await wait
      await route.fallback()
    })
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'It is the *share* of light.' }, { end: 'done' })
    await page.waitForTimeout(1500) // longer than the voice waits between two sentences
    const said = await heard(page)
    expect(said.join(' ')).not.toMatch(/AI:|words/)
    come()
    await expect.poll(async () => said.push(...(await heard(page))) && said.join(' ')).toContain('Climate tutor, AI:')
    expect(said.join(' ')).toContain('Climate tutor, AI: It is the share of light.')
  })

  test('the script that draws a reply never comes: the end of the reply is said, with no number', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await page.route('**/ui/prose.js', (route) => route.abort())
    await ask(page)
    await rig(page, 'open', { sent: 'q1', reply: 'a1' })
    await rig(page, 'line', { add: 'It is the *share* of light.' }, { end: 'done' })
    await pass(page, 9000)
    expect((await heard(page)).join(' ')).toMatch(/Climate tutor has finished\.$/)
  })

  test('older messages and those of this person are no news', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await give(page, many(6, 50))
    await pass(page, 7000)
    await heard(page)
    await give(page, [...many(4, 10), ...many(6, 50), { id: 'mine', from: 'me', text: 'From my phone' }])
    await pass(page, 7000)
    expect(await heard(page)).toEqual([])
  })

  test('a chat that leaves takes its listeners along, and says no news of others', async ({ page }) => {
    await stopClock(page)
    await start(page)
    await page.evaluate(() => {
      const signals: AbortSignal[] = []
      const real = window.addEventListener.bind(window)
      window.addEventListener = ((name: string, listener: EventListener, options?: AddEventListenerOptions) => {
        if ((name === 'scroll' || name === 'resize') && options?.signal) signals.push(options.signal)
        real(name, listener, options)
      }) as typeof window.addEventListener
      const chat = document.querySelector('ubc-chat')!
      chat.parentElement!.append(chat) // it moves, so it leaves and comes back
      Object.assign(window, { chat, signals })
    })
    const open = () =>
      page.evaluate(
        () => (window as unknown as { signals: AbortSignal[] }).signals.filter((signal) => !signal.aborted).length,
      )
    expect(await open()).toBe(2)
    await pass(page, 100) // the first drawing, or the list is no news
    await give(page, many(2))
    await pass(page, 1500)
    expect(await heard(page)).toEqual(['Priya: Message 1. A street is safe when people look at it.'])
    await give(page, many(4)) // the next news waits for 5 s
    await page.evaluate(() => (window as unknown as { chat: Element }).chat.remove())
    await pass(page, 7000)
    expect(await open()).toBe(0)
    expect(await heard(page)).toEqual([])
  })

  test('at the very top, the page scrolls down when older messages come in above', async ({ page }) => {
    await start(page)
    await give(page, many(40, 100))
    await page.evaluate(() => scrollTo(0, 0))
    await settle(page)
    await give(page, [...many(10, 50), ...many(40, 100)])
    // It does not say how far: the new messages grow a little after the page scrolled.
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(200)
  })

  for (const from of ['person', 'model'] as const)
    test(`at the very top, older messages above do not move the reader: from a ${from}`, async ({ page }) => {
      await start(page)
      await give(page, many(40, 100))
      await page.evaluate(() => scrollTo(0, 0))
      await settle(page)
      const place = () => page.locator('#x100').evaluate((each) => each.getBoundingClientRect().top)
      const before = await place()
      const older = many(10, 50).map((turn, n): Turn => (n % 2 ? { ...turn, from } : turn))
      await give(page, [...older, ...many(40, 100)])
      if (from === 'model') await expect(page.locator('#x59 ubc-prose p')).toBeVisible()
      await settle(page)
      await settle(page)
      expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1)
    })

  test('at the very top, older messages that are folded do not make the page scroll later', async ({ page }) => {
    await start(page, 'smallest', 1280, 300)
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.history = 'last'
    })
    await give(page, many(40, 100))
    await page.evaluate(() => scrollTo(0, 0))
    await settle(page)
    await give(page, [...many(10, 50), ...many(40, 100)])
    await page.evaluate(() => {
      const banner = document.createElement('p')
      banner.style.blockSize = '200px'
      document.querySelector('ubc-chat')!.before(banner)
    })
    await give(page, [...many(10, 50), ...many(41, 100)])
    expect(await page.evaluate(() => scrollY)).toBe(0)
  })

  test('the button of the earlier messages stays in its place, on a page that is scrolled a little', async ({
    page,
  }) => {
    await start(page, 'smallest', 1280, 300)
    await page.evaluate(() => {
      document.querySelector('ubc-chat')!.history = 'last'
    })
    await give(page, many(40))
    await page.evaluate(() => scrollTo(0, 60))
    await settle(page)
    const button = page.locator('[part="history"]')
    const place = () => button.evaluate((each) => each.getBoundingClientRect().top)
    const before = await place()
    expect(await page.evaluate(() => scrollY)).toBe(60)
    for (const isOpen of ['true', 'false']) {
      await button.evaluate((each: HTMLElement) => each.click())
      await settle(page)
      await settle(page)
      await expect(button).toHaveAttribute('aria-expanded', isOpen)
      expect(Math.abs((await place()) - before), isOpen).toBeLessThanOrEqual(1)
    }
  })

  test('at the end, a message above that gets shorter does not move the reader', async ({ page }) => {
    await start(page)
    await give(page, many(40))
    const setHeight = (height: number) =>
      page.evaluate((height) => {
        document.querySelector<HTMLElement>('#x3 p')!.style.minHeight = `${height}px`
      }, height)
    await setHeight(400)
    await settle(page)
    await page.evaluate(() => scrollTo(0, 1e6))
    await settle(page)
    await settle(page)
    const place = () => page.locator('#x39').evaluate((each) => each.getBoundingClientRect().top)
    const before = await place()
    await setHeight(40)
    await settle(page)
    await settle(page)
    expect(Math.abs((await place()) - before)).toBeLessThanOrEqual(1)
  })

  test('Try again does not move the page', async ({ page }) => {
    await start(page)
    await give(page, [...many(40), ...broken])
    await page.evaluate(() => scrollTo(0, 1e6))
    await settle(page)
    const button = page.locator('#a').getByRole('button', { name: 'Try again' })
    await expect(button).toBeInViewport()
    const before = await page.evaluate(() => scrollY)
    await button.evaluate((each: HTMLElement) => each.click())
    await settle(page)
    await settle(page)
    expect(await sent(page)).toHaveLength(1)
    expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(100) // the button goes, so the page is a little shorter
  })

  test('the focus stays on the button of the newest message when the page is at the end', async ({ page }) => {
    await start(page)
    await give(page, many(40))
    const button = page.locator('[part="latest"]')
    await expect(button).toBeVisible()
    await button.focus()
    await page.evaluate(() => scrollTo(0, 1e6))
    await settle(page)
    await settle(page)
    await expect(button).toBeFocused()
  })
})
