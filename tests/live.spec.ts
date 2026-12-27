// A page whose data is new every second, while a person answers a question in the same page.
import { expect, test, type Page } from '@playwright/test'
import { listen, pass, settle, stopClock, visit } from './pages.ts'

type Live = Window & { update(): void; timer: number; asked: number }

const question = `
  <form action="own.html">
    <ubc-choice name="gas" required><fieldset>
      <legend>Which gas has the largest effect?</legend>
      <label><input type="radio" name="gas" value="water"> Water vapour</label>
      <label><input type="radio" name="gas" value="methane"> Methane</label>
      <label><input type="radio" name="gas" value="ozone"> Ozone</label>
    </fieldset></ubc-choice>
    <ubc-writing name="why" max="500"><label for="why">Why do you think so?</label><textarea id="why" name="why"></textarea></ubc-writing>
    <button>Send answer</button>
  </form>`
const results = `
  <ubc-message kind="saved" hidden>We saved the results.</ubc-message>
  <h2>Results</h2>
  <ubc-chart></ubc-chart>
  <h2>Reasons</h2>
  <ubc-cards unit="reasons"></ubc-cards>
  <h2>Groups</h2>
  <ubc-table sortable filter><table><caption>Groups</caption></table></ubc-table>`

/** Opens the page. New data then comes every second of the page's clock. */
async function start(page: Page, content: string, height = 700) {
  await stopClock(page)
  await visit(page, 'examples/app/smallest.html', 1000, height)
  await page.evaluate((content) => {
    document.querySelector('ubc-app')!.innerHTML = `<h1>Climate poll</h1>${content}`
    const live = window as unknown as Live
    const get = (name: string) => document.querySelector(name) as HTMLElement & Record<string, unknown>
    let turn = 0
    // Each part changes in each way that it can: new values, new and old records, another order.
    live.update = () => {
      turn++
      const groups = Array.from({ length: 6 }, (_, i) => ({
        id: i,
        group: `Group ${i + 1}`,
        answers: (turn * (i + 3)) % 17,
        ready: (turn + i) % 2 === 0,
        at: `2026-01-09 18:${String((turn + i) % 60).padStart(2, '0')}:00`,
      }))
      get('ubc-chart').rows = ['Water vapour', 'Methane', 'Ozone']
        .map((label, i) => ({ label, count: String(turn * (i + 1)) }))
        .sort((a, b) => ((turn + a.label.length) % 3) - ((turn + b.label.length) % 3))
      get('ubc-cards').items = Array.from({ length: Math.min(turn, 12) }, (_, i) => ({
        id: turn - i,
        text: `Reason ${turn - i} ${'and more words '.repeat((turn - i) % 5)}`,
        by: i % 2 ? 'Sam' : null,
        hidden: 0,
      }))
      if (turn === 1)
        get('ubc-table').columns = [
          { key: 'group', label: 'Group', name: true },
          { key: 'answers', label: 'Answers', number: true },
          { key: 'ready', label: 'Ready' },
          { key: 'at', label: 'Last answer' },
        ]
      get('ubc-table').rows = turn % 3 ? groups : groups.slice(1).reverse()
      if (turn % 4 === 0) get('ubc-message').textContent = `We saved the results at ${turn} s.`
      if (turn % 4 === 2) get('ubc-message').hidden = false
    }
    live.timer = window.setInterval(live.update, 1000)
    // Each drawing asks for a frame, so this finds an element that does not come to rest.
    live.asked = 0
    const ask = window.requestAnimationFrame
    window.requestAnimationFrame = (draw) => {
      live.asked++
      return ask(draw)
    }
  }, content)
  await pass(page, 100)
}

/** What the person has now. With `isSteady`, also where it is on the screen: new data that shows above a form pushes the form down, as in any page. */
const state = (page: Page, isSteady: boolean) =>
  page.evaluate((isSteady) => {
    const box = document.querySelector('textarea')!
    return {
      words: box.value,
      caret: [box.selectionStart, box.selectionEnd],
      hasFocus: document.activeElement === box,
      choice: new FormData(document.querySelector('form')!).get('gas'),
      ...(isSteady && { scroll: Math.round(scrollY), top: Math.round(box.getBoundingClientRect().top) }),
    }
  }, isSteady)

for (const [name, content, isSteady] of [
  ['below the question', question + results, true],
  ['above the question', results + question, false],
] as const)
  test(`a person writes while the data ${name} is new every second`, async ({ page }) => {
    test.slow()
    const said = listen(page)
    await start(page, content)
    await pass(page, 3000)
    await page.getByText('Methane', { exact: true }).and(page.locator('label')).click()
    const box = page.locator('textarea')
    await box.evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await box.click() // the pointer stays here, and not on the message
    await pass(page, 100)

    let words = ''
    for (const part of ['Methane is ', 'strong, ', 'and it goes ', 'away soon.\n', 'So I chose it']) {
      for (const letter of part) await page.keyboard.type(letter)
      words += part
      await settle(page)
      const before = await state(page, isSteady)
      await pass(page, 1000)
      expect(await state(page, isSteady), `after “${part}”`).toEqual({
        ...before,
        words,
        caret: [words.length, words.length],
        hasFocus: true,
        choice: 'methane',
      })
    }
    // The caret in the middle of the words, and then some words selected.
    for (let i = 0; i < 'So I chose it'.length; i++) await page.keyboard.press('ArrowLeft')
    await page.keyboard.type('Yes. ')
    const at = words.length - 'So I chose it'.length + 5
    words = words.replace('So I', 'Yes. So I')
    const middle = await state(page, isSteady)
    await pass(page, 5000)
    expect(await state(page, isSteady)).toEqual({
      ...middle,
      words,
      caret: [at, at],
      hasFocus: true,
      choice: 'methane',
    })
    await page.keyboard.down('Shift')
    for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight')
    await page.keyboard.up('Shift')
    await pass(page, 2000)
    expect(await state(page, isSteady)).toEqual({
      ...middle,
      words,
      caret: [at, at + 4],
      hasFocus: true,
      choice: 'methane',
    })

    // The data did change, and the page drew it.
    await expect(page.locator('ubc-cards li').first()).toContainText('Reason 15')
    await expect(page.locator('ubc-chart li').first()).toContainText(/\d/)
    await expect(page.locator('ubc-table tbody tr').first()).toContainText('Group')

    await page.evaluate(() => clearInterval((window as unknown as Live).timer))
    await pass(page, 10_000) // the last words for a screen reader go
    await page.keyboard.press('Shift') // and the saved message
    await pass(page, 100)
    await expect(page.locator('ubc-message')).toBeHidden()
    const asked = () => page.evaluate(() => (window as unknown as Live).asked)
    const before = await asked()
    expect(before).toBeGreaterThan(15)
    await pass(page, 10_000)
    expect(await asked(), 'the page does not come to rest').toBe(before)
    expect(await state(page, isSteady)).toMatchObject({ words, caret: [at, at + 4], hasFocus: true, choice: 'methane' })
    if (isSteady) expect((await state(page, true)).scroll, 'the page was scrolled all the time').toBeGreaterThan(0)
    expect(said).toEqual([])
  })
