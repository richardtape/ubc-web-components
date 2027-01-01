import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { answerFor } from './open.ts'
import {
  adjust,
  axe,
  background,
  checkExamples,
  listen,
  pass,
  settle,
  sideways,
  stopClock,
  visit,
  words,
} from './pages.ts'

const [saved, failed, empty, info] = ['saved', 'failed', 'empty', 'info'].map(
  (name) => `examples/message/${name}.html`,
) as [string, string, string, string]
checkExamples([saved, failed, empty, info])

const message = (page: Page) => page.locator('ubc-message')
const polite = (page: Page) => message(page).getByRole('status')
const urgent = (page: Page) => message(page).getByRole('alert')

/** Opens a page with a stopped clock, and gives the script time to say what it has. */
const start = async (page: Page, path: string, wait = 200) => {
  await stopClock(page)
  await visit(page, path)
  await pass(page, wait)
}
const say = (page: Page, words: string, kind?: string) =>
  message(page).evaluate(
    (el, [words, kind]) => {
      if (kind) el.setAttribute('kind', kind)
      el.textContent = words!
    },
    [words, kind] as const,
  )

/** A press that has nothing to do with the message. */
const pressKey = async (page: Page) => {
  await page.keyboard.press('Shift')
  await settle(page)
}

test.describe('what a screen reader says', () => {
  test('failed at once and saved politely, when the page opens with it', async ({ page }) => {
    await start(page, failed)
    await expect(urgent(page)).toHaveText(/^Problem: We could not send your answer\. It is still here/)
    await expect(polite(page)).toHaveText('')
    await start(page, saved)
    await expect(polite(page)).toHaveText('We saved your question.')
    await expect(urgent(page)).toHaveText('')
  })

  test('the words come into a region that was there before them', async ({ page }) => {
    await start(page, failed, 40)
    await expect(urgent(page)).toHaveCount(1)
    await expect(urgent(page)).toHaveText('')
    await pass(page, 200)
    await expect(urgent(page)).not.toHaveText('')
  })

  test('info and empty are part of a page that opens, so they are not said then', async ({ page }) => {
    for (const path of [info, empty]) {
      await start(page, path)
      await expect(polite(page)).toHaveText('')
      await expect(urgent(page)).toHaveText('')
    }
  })

  test('a message that is added later', async ({ page }) => {
    await start(page, info)
    for (const [kind, region] of [
      ['failed', 'alert'],
      ['saved', 'status'],
      ['info', 'status'],
      ['empty', 'status'],
    ] as const) {
      await page.evaluate((kind) => {
        const next = document.createElement('ubc-message')
        next.setAttribute('kind', kind)
        next.textContent = `This is ${kind}.`
        document.querySelector('ubc-message')!.replaceWith(next)
      }, kind)
      await pass(page, 200)
      await expect(message(page).getByRole(region)).toHaveText(new RegExp(`This is ${kind}\\.$`))
    }
  })

  test('new words, or a new kind', async ({ page }) => {
    await start(page, info)
    await say(page, 'The quiz is closed.')
    await pass(page, 200)
    await expect(polite(page)).toHaveText('The quiz is closed.')
    await message(page).evaluate((el) => el.setAttribute('kind', 'failed'))
    await pass(page, 200)
    await expect(urgent(page)).toHaveText('Problem: The quiz is closed.')
    await expect(polite(page)).toHaveText('')
    await message(page).evaluate((el) => {
      ;(el.firstChild as Text).data = 'We lost the quiz.'
    })
    await pass(page, 200)
    await expect(urgent(page)).toHaveText('Problem: We lost the quiz.')
  })

  test('a message that was hidden, or in a part that was hidden, when it shows', async ({ page }) => {
    await start(page, failed)
    for (const place of ['ubc-message', 'section']) {
      await page.evaluate((place) => {
        const el = document.querySelector('ubc-message')!
        if (place === 'section' && !el.closest('section')) {
          const section = document.createElement('section')
          el.replaceWith(section)
          section.append(el)
        }
        document.querySelector<HTMLElement>(place)!.hidden = true
      }, place)
      await pass(page, 200)
      await expect(message(page).locator('.voice').first()).toHaveText('')
      await expect(message(page).locator('.voice').last()).toHaveText('')
      await page.evaluate((place) => {
        document.querySelector<HTMLElement>(place)!.hidden = false
      }, place)
      await pass(page, 300)
      await expect(urgent(page), place).toHaveText(/We could not send/)
    }
  })

  test('is said once: a page that changes its width does not say it again, and it does not stay twice in the page', async ({
    page,
  }) => {
    await start(page, failed)
    await page.evaluate(() => {
      const spoken: string[] = []
      Object.assign(window, { spoken })
      for (const each of document.querySelector('ubc-message')!.shadowRoot.querySelectorAll('.voice'))
        new MutationObserver(() => {
          if (each.textContent) spoken.push(each.textContent)
        }).observe(each, { childList: true })
    })
    await page.setViewportSize({ width: 500, height: 700 })
    await pass(page, 10_000)
    expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual([])
    await expect(urgent(page)).toHaveText('')
    await expect(message(page)).toContainText('We could not send')
  })
})

test.describe('saved clears itself', () => {
  test('at the first press after 6 s, and the others stay', async ({ page }) => {
    await start(page, saved, 5800)
    await pressKey(page)
    await expect(message(page), 'a press before its time does not count').toBeVisible()
    await pass(page, 60_000)
    await expect(message(page), 'a person who reads slowly has all the time').toBeVisible()
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    for (const path of [failed, info, empty]) {
      await start(page, path, 60_000)
      await pressKey(page)
      await expect(message(page)).toBeVisible()
    }
  })

  test('6 s after it came, for a person who presses keys all the time', async ({ page }) => {
    await start(page, saved, 0)
    await page.locator('input[name="question"]').focus()
    const seen: number[] = []
    for (let i = 1; i <= 80; i++) {
      await page.keyboard.press('x')
      await page.clock.runFor(100)
      if (await message(page).isVisible()) seen.push(i)
    }
    expect(seen.at(-1)).toBeGreaterThanOrEqual(58)
    expect(seen.at(-1)).toBeLessThanOrEqual(62)
    await expect(page.locator('input[name="question"]')).toHaveValue(/x{80}/)
  })

  test('a press that no other part of the page hears counts too', async ({ page }) => {
    await start(page, saved, 7000)
    await page.locator('input[name="question"]').evaluate((el) => {
      for (const name of ['keydown', 'pointerdown'])
        el.addEventListener(name, (event) => event.stopImmediatePropagation())
    })
    await page.locator('input[name="question"]').press('x')
    await settle(page)
    await expect(message(page)).toBeHidden()
  })

  test('a press of the pointer lands on what the person saw, and then the message goes', async ({ page }) => {
    await start(page, saved, 7000)
    await page.evaluate(() => {
      const log: string[] = []
      Object.assign(window, { log })
      document.querySelector('form')!.addEventListener(
        'submit',
        (event) => {
          event.preventDefault()
          event.stopImmediatePropagation()
          log.push('Save')
        },
        true,
      )
    })
    const box = (await page.getByRole('button', { name: 'Save' }).boundingBox())!
    await page.mouse.move(box.x + 10, box.y + box.height - 5)
    await page.mouse.down()
    await pass(page, 2000) // a slow press
    await expect(message(page)).toBeVisible()
    await page.mouse.up()
    expect(await page.evaluate(() => (window as unknown as { log: string[] }).log)).toEqual(['Save'])
    await pass(page, 500)
    await expect(message(page)).toBeHidden()
  })

  test('a press on the message does not take it away, and the next one somewhere else does', async ({ page }) => {
    await start(page, saved, 7000)
    await message(page).click()
    await pass(page, 1000)
    await expect(message(page)).toBeVisible()
    await page.locator('h1').click()
    await pass(page, 500)
    await expect(message(page)).toBeHidden()
  })

  test('a finger: a tap on the message, and then a tap somewhere else', async ({ browser, browserName }) => {
    test.skip(browserName === 'firefox', 'Playwright has no touch in Firefox')
    const context = await browser.newContext({ hasTouch: true })
    const page = await context.newPage()
    for (const wait of [3000, 7000]) {
      await start(page, saved, wait)
      await message(page).tap()
      await pass(page, 1000)
      await expect(message(page), `${wait}`).toBeVisible()
      await pass(page, 7000)
      await expect(message(page), `${wait}`).toBeVisible()
      await page.locator('h1').tap()
      await pass(page, 500)
      await expect(message(page), `${wait}`).toBeHidden()
    }
    await context.close()
  })

  test('a form that is sent again while the message waits: it shows for its own 6 s and is said', async ({ page }) => {
    await start(page, saved, 20_000)
    await page.getByRole('button', { name: 'Save' }).click() // the app says it again in this press
    await pass(page, 5500)
    await expect(message(page)).toBeVisible()
    await pass(page, 1000)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    await page.getByRole('button', { name: 'Save' }).press('Enter')
    await pass(page, 200)
    await expect(message(page)).toBeVisible()
    await expect(polite(page)).toHaveText('We saved your question.')
  })

  test('and shows again for the same words, with 6 s of its own', async ({ page }) => {
    await start(page, saved, 7000)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    await page.getByRole('button', { name: 'Save' }).click()
    await pass(page, 200)
    await expect(message(page)).toBeVisible()
    await expect(polite(page)).toHaveText('We saved your question.')
    await pass(page, 4000)
    await page.getByRole('button', { name: 'Save' }).click()
    await pass(page, 4000)
    await expect(message(page), 'the second message has its own 6 s').toBeVisible()
    await pass(page, 2200)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })

  test('the clock stops while the pointer is on it', async ({ page }) => {
    await start(page, saved, 3000)
    await message(page).hover()
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
    await page.mouse.move(0, 0)
    await pass(page, 2500)
    await expect(message(page), 'it goes on from where it stopped').toBeVisible()
    await pass(page, 1500)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })

  test('the clock stops while the focus is on it', async ({ page }) => {
    await start(page, saved, 1000)
    await message(page).evaluate((el: HTMLElement) => {
      el.tabIndex = -1
      el.focus()
    })
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
    await page.getByRole('button', { name: 'Save' }).focus()
    await pass(page, 7000)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })

  test('a pointer that is already there when the message comes stops it too', async ({ page, browserName }) => {
    await start(page, saved)
    const box = (await message(page).boundingBox())!
    await pass(page, 7000)
    await page.mouse.move(box.x + 20, box.y + 20)
    await say(page, 'We saved your question.')
    await pass(page, 100)
    if (browserName === 'webkit') await page.mouse.move(box.x + 21, box.y + 20) // WebKit finds what is under a pointer only when it moves
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
  })

  test('also when the pointer or the focus comes after the time is over, but before a late timer', async ({ page }) => {
    for (const come of [
      () => message(page).hover(),
      () =>
        message(page).evaluate((el: HTMLElement) => {
          el.tabIndex = -1
          el.focus()
        }),
    ]) {
      await start(page, saved, 1000)
      await page.clock.setSystemTime((await page.evaluate(() => Date.now())) + 20_000) // the timer does not run
      await come()
      await pass(page, 20_000)
      await expect(message(page), 'it is in use').toBeVisible()
      await page.mouse.move(0, 0)
      await page.getByRole('button', { name: 'Save' }).focus()
      await pass(page, 7000)
      await pressKey(page)
      await expect(message(page)).toBeHidden()
    }
  })

  test('only after it was seen: the clock does not run in a background tab', async ({ page }) => {
    await start(page, saved, 3000)
    await background(page, true)
    await pass(page, 60_000)
    await background(page, false)
    await pass(page, 2000)
    await expect(message(page), 'it goes on from where it stopped').toBeVisible()
    await pass(page, 2000)
    await pressKey(page)
    await expect(message(page)).toBeHidden()

    await background(page, true)
    await say(page, 'We saved it again.')
    await pass(page, 60_000)
    await expect(polite(page)).toHaveText('')
    await background(page, false)
    await pass(page, 5000)
    await expect(message(page), 'a message that came in the background has all of its time').toBeVisible()
    await expect(polite(page)).toHaveText('We saved it again.')
    await pass(page, 1500)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })

  test('never when it holds a link, a button or another control', async ({ page }) => {
    for (const html of [
      '<a href="#undo">Undo</a>',
      '<button>Undo</button>',
      '<label>Name <input></label>',
      '<select><option>1</select>',
      '<textarea></textarea>',
      '<details><summary>More</summary>x</details>',
      '<span tabindex="0">x</span>',
      '<ubc-other></ubc-other>',
    ]) {
      await start(page, saved)
      await message(page).evaluate((el, html) => {
        el.innerHTML = `Saved. ${html}`
      }, html)
      await pass(page, 60_000)
      await expect(message(page), html).toBeVisible()
    }
    await start(page, saved)
    await pass(page, 3000)
    await message(page).evaluate((el) =>
      el.append(Object.assign(document.createElement('button'), { textContent: 'Undo' })),
    )
    await pass(page, 60_000)
    await expect(message(page), 'a button that came later').toBeVisible()
  })

  test('takes no space when it is gone', async ({ page }) => {
    await start(page, saved)
    const top = async () => (await page.locator('form').boundingBox())!.y
    const before = await top()
    await pass(page, 7000)
    await pressKey(page)
    expect(await top()).toBeLessThan(before - 40)
    const cleared = await top()
    await message(page).evaluate((el) => el.remove())
    expect(await top()).toBe(cleared)
  })

  test('does nothing when the page took it away, and starts again when it comes back', async ({ page }) => {
    const said = listen(page)
    await start(page, saved, 3000)
    await page.evaluate(() => {
      const el = document.querySelector('ubc-message')!
      Object.assign(window, { el })
      el.remove()
    })
    await pass(page, 10_000)
    await page.evaluate(() => document.querySelector('form')!.before((window as unknown as { el: Element }).el))
    await pass(page, 5000)
    await expect(message(page)).toBeVisible()
    await pass(page, 1500)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    expect(said).toEqual([])
  })
})

test.describe('`hidden` shows a saved message again', () => {
  const show = (page: Page, isHidden = false) =>
    message(page).evaluate((el: HTMLElement, isHidden) => {
      el.hidden = isHidden
    }, isHidden)
  const isHidden = (page: Page) => message(page).evaluate((el: HTMLElement) => el.hidden)

  test('each time, with its words said again and all of its 6 s', async ({ page }) => {
    await start(page, saved, 7000)
    for (const way of ['the property', 'the attribute', 'on, then off']) {
      await pressKey(page)
      await expect(message(page), way).toBeHidden()
      expect(await isHidden(page), way).toBe(true)
      await pass(page, 100) // the drawing after it went
      await expect(message(page).locator('.voice').first()).toHaveText('')
      if (way === 'on, then off')
        await message(page).evaluate((el: HTMLElement) => {
          el.hidden = true
          el.hidden = false
        })
      else if (way === 'the attribute') await message(page).evaluate((el) => el.removeAttribute('hidden'))
      else await show(page)
      await pass(page, 200)
      await expect(message(page), way).toBeVisible()
      await expect(polite(page), way).toHaveText('We saved your question.')
      await pass(page, 5600)
      await expect(message(page), way).toBeVisible()
      await pass(page, 1500)
    }
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })

  test('new words, or the same words, still show it after it went', async ({ page }) => {
    await start(page, saved, 7000)
    for (const text of ['We saved your question.', 'We saved it again.']) {
      await pressKey(page)
      expect(await isHidden(page)).toBe(true)
      await say(page, text)
      await pass(page, 200)
      await expect(message(page)).toBeVisible()
      expect(await isHidden(page)).toBe(false)
      await expect(polite(page)).toHaveText(text)
      await pass(page, 7000)
    }
    await say(page, 'We could not save it.', 'failed')
    await pass(page, 7000)
    await expect(message(page), 'a problem stays').toBeVisible()
  })

  test('new words do not show a message that the app hid, before or after its time', async ({ page }) => {
    for (const wait of [1000, 7000]) {
      await start(page, saved, wait)
      await show(page, true)
      await pass(page, 200)
      await say(page, 'We saved it again.')
      await pass(page, 200)
      await pressKey(page)
      await expect(message(page), `${wait}`).toBeHidden()
      await show(page)
      await pass(page, 200)
      await expect(polite(page)).toHaveText('We saved it again.')
    }
  })

  /** Everything that a screen reader hears from now on. */
  const hear = (page: Page) =>
    message(page).evaluate((el) => {
      const spoken: string[] = []
      Object.assign(window, { spoken })
      for (const each of el.shadowRoot!.querySelectorAll('.voice'))
        new MutationObserver(() => {
          if (each.textContent) spoken.push(each.textContent)
        }).observe(each, { childList: true })
    })
  const spoken = (page: Page) => page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)

  test('while it shows, its 6 s start again and it is not said again', async ({ page }) => {
    await start(page, saved, 2000)
    await hear(page)
    for (let i = 0; i < 4; i++) {
      await show(page)
      await pass(page, 2000)
    }
    await expect(message(page)).toBeVisible()
    await pass(page, 3800)
    await pressKey(page)
    await expect(message(page), 'all of the 6 s').toBeVisible()
    await pass(page, 400)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    expect(await spoken(page)).toEqual([])
    await show(page)
    await pass(page, 200)
    expect(await spoken(page), 'after it went, it is news').toEqual(['We saved your question.'])
  })

  // An app hides the message before each try. A try can fail in the same frame, as with no network.
  for (const way of ['the property', 'the attribute'])
    for (const [when, ms] of [
      ['in one task', undefined],
      ['in one frame', 0],
      ['some frames later', 200],
    ] as const)
      test(`hidden, and shown again ${when} with ${way}: it is a new message, and it is said`, async ({ page }) => {
        for (const [path, words] of [
          [failed, /^Problem: We could not send/],
          [saved, /^We saved your question\.$/],
        ] as const) {
          await start(page, path, 5000)
          await hear(page)
          for (let i = 1; i <= 2; i++) {
            await message(page).evaluate(
              async (el: HTMLElement, [way, ms]) => {
                const set = (isHidden: boolean) => {
                  if (way === 'the property') el.hidden = isHidden
                  else el.toggleAttribute('hidden', isHidden)
                }
                set(true)
                if (ms === undefined) return set(false)
                if (ms === 0) await Promise.resolve()
                else
                  await new Promise((done) =>
                    (window as unknown as { realFrame: typeof requestAnimationFrame }).realFrame(done),
                  )
                set(false)
              },
              [way, ms] as const,
            )
            await pass(page, 200)
            await expect(message(page)).toBeVisible()
            expect(await spoken(page), `${path} ${i}`).toHaveLength(i)
            expect((await spoken(page)).at(-1)).toMatch(words)
            await pass(page, 5000) // a saved message has all of its time again
            await pressKey(page)
            await expect(message(page)).toBeVisible()
          }
        }
      })

  test('hidden again at once, it stays hidden, and nothing is said', async ({ page }) => {
    await start(page, failed, 5000)
    await hear(page)
    await message(page).evaluate((el: HTMLElement) => {
      el.hidden = true
      el.hidden = false
      el.hidden = true
    })
    await pass(page, 10_000)
    await expect(message(page)).toBeHidden()
    expect(await spoken(page)).toEqual([])
  })

  test('with the pointer on it, it stays, and has all of its 6 s after the pointer goes', async ({ page }) => {
    await start(page, saved, 3000)
    await message(page).hover()
    await show(page)
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
    await page.mouse.move(0, 0)
    await pass(page, 5800)
    await expect(message(page)).toBeVisible()
    await pass(page, 500)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })

  test('in a hidden tab, it waits until a person sees it', async ({ page }) => {
    for (const [wait, words] of [
      [3000, []],
      [7000, ['We saved your question.']],
    ] as const) {
      await start(page, saved, wait)
      await pressKey(page)
      await pass(page, 100)
      await hear(page)
      await background(page, true)
      await show(page)
      await pass(page, 60_000)
      expect(await spoken(page)).toEqual([])
      await background(page, false)
      await pass(page, 5800)
      await expect(message(page), `${wait}`).toBeVisible()
      expect(await spoken(page), 'only one that had gone is said').toEqual(words)
      await pass(page, 500)
      await pressKey(page)
      await expect(message(page)).toBeHidden()
    }
  })

  test('with a link in it, it stays, and is said only when it was hidden', async ({ page }) => {
    await start(page, saved)
    await message(page).evaluate((el) => {
      el.innerHTML = 'Saved. <a href="#undo">Undo</a>'
    })
    await pass(page, 200)
    await hear(page)
    await show(page)
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
    expect(await spoken(page)).toEqual([])
    await show(page, true)
    await pass(page, 200)
    await show(page)
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
    expect(await spoken(page)).toEqual(['Saved. Undo'])
  })

  test('a problem that shows is not said again when the app draws its page again', async ({ page }) => {
    await start(page, failed, 10_000)
    for (let i = 0; i < 3; i++) await show(page)
    await pass(page, 200)
    await expect(urgent(page)).toHaveText('')
    await expect(message(page)).toBeVisible()
  })

  test('a message that went comes to rest, and its own `hidden` does not bring it back', async ({ page }) => {
    await start(page, saved, 7000)
    await page.evaluate(() => {
      const ask = window.requestAnimationFrame
      Object.assign(window, { frames: 0 })
      window.requestAnimationFrame = (draw) => {
        ;(window as unknown as { frames: number }).frames++
        return ask(draw)
      }
    })
    await pass(page, 60_000)
    await show(page)
    await pass(page, 60_000)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    expect(await page.evaluate(() => (window as unknown as { frames: number }).frames)).toBeLessThan(6)
  })

  test('a part of the message that the app hides does not start it again', async ({ page }) => {
    await start(page, saved)
    await message(page).evaluate((el) => {
      el.innerHTML = 'Saved. <span>Twice.</span>'
    })
    await pass(page, 3000)
    await message(page).evaluate((el) => {
      el.querySelector('span')!.hidden = true
    })
    await pass(page, 3200)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
  })
})

test.describe('how it looks', () => {
  test('each kind has a shape of its own, or no box, as well as its colour', async ({ page }) => {
    const shapes = new Set<string>()
    for (const [path, isShown] of [
      [saved, true],
      [failed, true],
      [info, true],
      [empty, false],
    ] as const) {
      await visit(page, path)
      const shape = message(page).locator('svg')
      await expect(shape).toBeVisible({ visible: isShown })
      if (isShown) shapes.add((await shape.locator('path').getAttribute('d'))!)
      expect(
        await message(page)
          .locator('.box')
          .evaluate((el) => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)'),
      ).toBe(!isShown)
    }
    expect(shapes.size).toBe(3)
  })

  test('a problem is named for a person who cannot see the shape', async ({ page }) => {
    await visit(page, failed)
    await expect(message(page).getByRole('img', { name: 'Problem' })).toHaveCount(1)
    for (const path of [saved, info, empty]) {
      await visit(page, path)
      await expect(message(page).getByRole('img')).toHaveCount(0)
    }
  })

  test('the shapes stay in forced colours', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
    await visit(page, failed)
    const [shape, box] = await message(page).evaluate((el) => {
      const root = el.shadowRoot!
      return [
        getComputedStyle(root.querySelector('path')!).fill,
        getComputedStyle(root.querySelector('.box')!).backgroundColor,
      ]
    })
    expect(shape).not.toBe(box)
  })

  test('empty puts the next action first: large words, then a button', async ({ page }) => {
    await visit(page, empty)
    const all = await words(page)
    const size = (text: string) => all.find((each) => each.text === text)!.size
    expect(size('Write your first question')).toBeGreaterThan(
      size('A set holds the questions for one class. You can change it until the class starts.'),
    )
    await expect(message(page).getByRole('heading', { name: 'Write your first question' })).toBeVisible()
    await expect(message(page).getByRole('button', { name: 'New question set' })).toBeVisible()
  })

  test('with no words there is no empty box, and it shows when words come', async ({ page }) => {
    await start(page, info)
    await say(page, ' ')
    await pass(page, 200)
    await pressKey(page)
    await expect(message(page)).toBeHidden()
    await say(page, 'We saved it.', 'saved')
    await pass(page, 200)
    await expect(message(page)).toBeVisible()
    await expect(polite(page)).toHaveText('We saved it.')
  })

  test('a kind that it does not know warns, and shows as info', async ({ page }) => {
    const said = listen(page)
    await visit(page, info)
    const d = await message(page).locator('path').getAttribute('d')
    await message(page).evaluate((el) => el.setAttribute('kind', 'error'))
    await settle(page)
    expect(said).toHaveLength(1)
    expect(said[0]).toMatch(/kind is "empty", "saved", "failed" or "info"/)
    expect(await message(page).locator('path').getAttribute('d')).toBe(d)
    await message(page).evaluate((el) => el.removeAttribute('kind'))
    await settle(page)
    expect(said).toHaveLength(1)
  })

  test('it holds 2,000 characters with no space, at 320 px, and a language from the right', async ({ page }) => {
    for (const path of [saved, failed, info, empty]) {
      await visit(page, path, 320, 640)
      await say(page, 'w'.repeat(2000))
      await settle(page)
      expect(await sideways(page), path).toBe(0)
      expect((await words(page)).filter(({ left, right }) => left < 0 || right > 320)).toEqual([])
    }
    await visit(page, failed)
    await message(page).evaluate((el: HTMLElement) => {
      el.dir = 'rtl'
      el.textContent = 'لم نتمكن من إرسال إجابتك'
    })
    await settle(page)
    const [shape, box] = [
      (await message(page).locator('svg').boundingBox())!,
      (await message(page).locator('.box').boundingBox())!,
    ]
    expect(shape.x).toBeGreaterThan(box.x + box.width / 2)
    expect(await axe(page)).toEqual([])
  })

  test('an app adjusts it with named values', async ({ page }) => {
    await visit(page, info)
    await adjust(
      page,
      ':root { --ubc-message-background: rgb(1, 2, 3); --ubc-message-padding: 40px; --ubc-surface-radius: 12px }',
    )
    expect(
      await message(page)
        .locator('.box')
        .evaluate((el) => {
          const { backgroundColor, paddingTop, borderTopLeftRadius } = getComputedStyle(el)
          return [backgroundColor, paddingTop, borderTopLeftRadius]
        }),
    ).toEqual(['rgb(1, 2, 3)', '40px', '12px'])
  })
})

test('a message whose script comes late is silent only when it came with the page, and it is news when it comes back', async ({
  page,
  browserName,
}) => {
  let go = () => {}
  const wait = new Promise<void>((done) => (go = done))
  await page.addInitScript(() =>
    document.addEventListener('DOMContentLoaded', () => {
      // A framework draws the page here, before the page is complete.
      document
        .querySelector('ubc-app')!
        .insertAdjacentHTML('beforeend', '<ubc-message id="opens">Nothing yet.</ubc-message>')
    }),
  )
  await page.route('http://ubc.test/**', async (route) =>
    route.fulfill(await answerFor(new URL(route.request().url()).pathname)),
  )
  await page.route('**/ui/message.js', async (route) => {
    await wait
    await route.fallback()
  })
  // Firefox and WebKit wait for the script before the page is complete. Only in Chromium can it come later.
  if (browserName !== 'chromium') go()
  await page.goto('http://ubc.test/examples/app/smallest.html')
  await page.evaluate(() => {
    document
      .querySelector('ubc-app')!
      .insertAdjacentHTML('beforeend', '<ubc-message id="later">Ada joined.</ubc-message>')
  })
  go()
  await expect(page.locator('#later').getByRole('status')).toContainText('Ada joined.')
  await expect(page.locator('#opens').getByRole('status')).toHaveText('')
  await page.evaluate(() => {
    const message = document.querySelector('#opens')!
    message.remove()
    document.querySelector('ubc-app')!.append(message)
  })
  await expect(page.locator('#opens').getByRole('status')).toContainText('Nothing yet.')
})

test('a message of the page that an app shows or changes before its script comes is news', async ({ page }) => {
  let go = () => {}
  const wait = new Promise<void>((done) => (go = done))
  const html = (await readFile(new URL('../examples/app/smallest.html', import.meta.url), 'utf8')).replace(
    '</ubc-app>',
    `<ubc-message id="info" hidden>Nothing yet.</ubc-message>
     <section hidden><ubc-message id="inside" kind="empty">No results yet.</ubc-message></section>
     <ubc-message id="changed">Loading.</ubc-message><ubc-message id="same">Welcome.</ubc-message></ubc-app>`,
  )
  await page.route('http://ubc.test/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    if (pathname === '/ui/message.js') await wait
    return route.fulfill({ ...(await answerFor(pathname)), ...(pathname.endsWith('.html') && { body: html }) })
  })
  await page.goto('http://ubc.test/examples/app/smallest.html', { waitUntil: 'domcontentloaded' })
  await page.evaluate(() => {
    const find = (selector: string) => document.querySelector<HTMLElement>(selector)!
    find('#info').hidden = false
    find('section').hidden = false
    find('#changed').textContent = 'Three answers.'
  })
  go()
  for (const [id, words] of [
    ['info', 'Nothing yet.'],
    ['inside', 'No results yet.'],
    ['changed', 'Three answers.'],
  ])
    await expect(page.locator(`#${id}`).getByRole('status'), id).toContainText(words!)
  await expect(page.locator('#same').getByRole('status')).toHaveText('')
})
