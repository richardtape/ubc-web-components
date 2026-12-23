import { expect, test, type Page } from '@playwright/test'
import { adjust, axe, background, checkExamples, listen, pass, settle, sideways, stopClock, visit, words } from './pages.ts'

const [saved, failed, empty, info] = ['saved', 'failed', 'empty', 'info'].map((name) => `examples/message/${name}.html`) as [string, string, string, string]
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
  message(page).evaluate((el, [words, kind]) => {
    if (kind) el.setAttribute('kind', kind)
    el.textContent = words!
  }, [words, kind] as const)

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
    for (const [kind, region] of [['failed', 'alert'], ['saved', 'status'], ['info', 'status'], ['empty', 'status']] as const) {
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
    await message(page).evaluate((el) => { (el.firstChild as Text).data = 'We lost the quiz.' })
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
      await page.evaluate((place) => { document.querySelector<HTMLElement>(place)!.hidden = false }, place)
      await pass(page, 300)
      await expect(urgent(page), place).toHaveText(/We could not send/)
    }
  })

  test('is said once: a page that changes its width does not say it again, and it does not stay twice in the page', async ({ page }) => {
    await start(page, failed)
    await page.evaluate(() => {
      const spoken: string[] = []
      Object.assign(window, { spoken })
      for (const each of document.querySelector('ubc-message')!.shadowRoot!.querySelectorAll('.voice'))
        new MutationObserver(() => { if (each.textContent) spoken.push(each.textContent) }).observe(each, { childList: true })
    })
    await page.setViewportSize({ width: 500, height: 700 })
    await pass(page, 10_000)
    expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken)).toEqual([])
    await expect(urgent(page)).toHaveText('')
    await expect(message(page)).toContainText('We could not send')
  })
})

test.describe('saved clears itself', () => {
  test('after 6 s, and the others stay', async ({ page }) => {
    await start(page, saved, 5800)
    await expect(message(page)).toBeVisible()
    await pass(page, 400)
    await expect(message(page)).toBeHidden()
    for (const path of [failed, info, empty]) {
      await start(page, path, 60_000)
      await expect(message(page)).toBeVisible()
    }
  })

  test('and shows again for the same words, with 6 s of its own', async ({ page }) => {
    await start(page, saved, 7000)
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
    await expect(message(page)).toBeHidden()
  })

  test('the clock stops while the focus is on it', async ({ page }) => {
    await start(page, saved, 1000)
    await message(page).evaluate((el: HTMLElement) => { el.tabIndex = -1; el.focus() })
    await pass(page, 60_000)
    await expect(message(page)).toBeVisible()
    await page.getByRole('button', { name: 'Save' }).focus()
    await pass(page, 7000)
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
    for (const come of [() => message(page).hover(), () => message(page).evaluate((el: HTMLElement) => { el.tabIndex = -1; el.focus() })]) {
      await start(page, saved, 1000)
      await page.clock.setSystemTime(await page.evaluate(() => Date.now()) + 20_000) // the timer does not run
      await come()
      await pass(page, 20_000)
      await expect(message(page), 'it is in use').toBeVisible()
      await page.mouse.move(0, 0)
      await page.getByRole('button', { name: 'Save' }).focus()
      await pass(page, 7000)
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
    await expect(message(page)).toBeHidden()
  })

  test('never when it holds a link, a button or another control', async ({ page }) => {
    for (const html of ['<a href="#undo">Undo</a>', '<button>Undo</button>', '<label>Name <input></label>', '<select><option>1</select>', '<textarea></textarea>', '<details><summary>More</summary>x</details>', '<span tabindex="0">x</span>', '<ubc-other></ubc-other>']) {
      await start(page, saved)
      await message(page).evaluate((el, html) => { el.innerHTML = `Saved. ${html}` }, html)
      await pass(page, 60_000)
      await expect(message(page), html).toBeVisible()
    }
    await start(page, saved)
    await pass(page, 3000)
    await message(page).evaluate((el) => el.append(Object.assign(document.createElement('button'), { textContent: 'Undo' })))
    await pass(page, 60_000)
    await expect(message(page), 'a button that came later').toBeVisible()
  })

  test('takes no space when it is gone', async ({ page }) => {
    await start(page, saved)
    const top = async () => (await page.locator('form').boundingBox())!.y
    const before = await top()
    await pass(page, 7000)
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
    await expect(message(page)).toBeHidden()
    expect(said).toEqual([])
  })
})

test.describe('how it looks', () => {
  test('each kind has a shape of its own, or no box, as well as its colour', async ({ page }) => {
    const shapes = new Set<string>()
    for (const [path, isShown] of [[saved, true], [failed, true], [info, true], [empty, false]] as const) {
      await visit(page, path)
      const shape = message(page).locator('svg')
      await expect(shape).toBeVisible({ visible: isShown })
      if (isShown) shapes.add((await shape.locator('path').getAttribute('d'))!)
      expect(await message(page).locator('.box').evaluate((el) => getComputedStyle(el).backgroundColor === 'rgba(0, 0, 0, 0)')).toBe(!isShown)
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
      return [getComputedStyle(root.querySelector('path')!).fill, getComputedStyle(root.querySelector('.box')!).backgroundColor]
    })
    expect(shape).not.toBe(box)
  })

  test('empty puts the next action first: large words, then a button', async ({ page }) => {
    await visit(page, empty)
    const all = await words(page)
    const size = (text: string) => all.find((each) => each.text === text)!.size
    expect(size('Write your first question')).toBeGreaterThan(size('A set holds the questions for one class. You can change it until the class starts.'))
    await expect(message(page).getByRole('heading', { name: 'Write your first question' })).toBeVisible()
    await expect(message(page).getByRole('button', { name: 'New question set' })).toBeVisible()
  })

  test('with no words there is no empty box, and it shows when words come', async ({ page }) => {
    await start(page, info)
    await say(page, ' ')
    await pass(page, 200)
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
    await message(page).evaluate((el: HTMLElement) => { el.dir = 'rtl'; el.textContent = 'لم نتمكن من إرسال إجابتك' })
    await settle(page)
    const [shape, box] = [(await message(page).locator('svg').boundingBox())!, (await message(page).locator('.box').boundingBox())!]
    expect(shape.x).toBeGreaterThan(box.x + box.width / 2)
    expect(await axe(page)).toEqual([])
  })

  test('an app adjusts it with named values', async ({ page }) => {
    await visit(page, info)
    await adjust(page, ':root { --ubc-message-background: rgb(1, 2, 3); --ubc-message-padding: 40px; --ubc-surface-radius: 12px }')
    expect(await message(page).locator('.box').evaluate((el) => {
      const { backgroundColor, paddingTop, borderTopLeftRadius } = getComputedStyle(el)
      return [backgroundColor, paddingTop, borderTopLeftRadius]
    })).toEqual(['rgb(1, 2, 3)', '40px', '12px'])
  })
})
