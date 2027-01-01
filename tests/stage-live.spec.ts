// A projector page that gets its answers while people answer: examples/stage/live.html. guide/ubc-stage.md gives it to an agent.
import { expect, test, type Page } from '@playwright/test'
import { pageScroll } from './look.ts'
import { checkExamples, pass, settle, stopClock, visit } from './pages.ts'

const path = 'examples/stage/live.html'
checkExamples([path])

/** Sends an event of the made-up server to the page, as an EventSource does. */
const send = (page: Page, type: 'message' | 'error', rows: unknown[] = []) =>
  page.evaluate(
    async ([type, data]) => {
      const { results } = (await import('/examples/stage/results.js' as string)) as { results: EventTarget }
      results.dispatchEvent(type === 'message' ? new MessageEvent(type, { data }) : new Event(type))
    },
    [type, JSON.stringify(rows)] as const,
  )
const bars = (page: Page) =>
  page.locator('ubc-chart').evaluate((chart) => (chart as unknown as { rows: { count: number }[] }).rows[0]?.count)

test('Pause holds the answers, and Continue shows the latest ones', async ({ page }) => {
  await visit(page, path)
  await page.getByRole('button', { name: 'Pause' }).click()
  const before = await bars(page)
  await send(page, 'message', [{ label: 'Examples', count: 99 }])
  await settle(page)
  expect(await bars(page)).toBe(before)
  await page.getByRole('button', { name: 'Continue' }).click()
  expect(await bars(page)).toBe(99)
})

test('a lost connection shows one message, which is said once, and goes when answers arrive', async ({ page }) => {
  await stopClock(page) // no made-up answer arrives by itself
  await visit(page, path)
  await pass(page, 1)
  await page.evaluate(() => {
    const said: string[] = []
    const voice = document.querySelector('ubc-message')!.shadowRoot.querySelector('[role="alert"]')!
    new MutationObserver(() => voice.textContent && said.push(voice.textContent)).observe(voice, {
      childList: true,
      subtree: true,
      characterData: true,
    })
    Object.assign(window, { said })
  })
  const message = page.getByText('New answers do not arrive now.').first()
  for (let turn = 0; turn < 3; turn++) {
    await send(page, 'error')
    await pass(page, 200)
  }
  await expect(message).toBeVisible()
  expect(await pageScroll(page)).toEqual([0, 0])
  const box = (await page.locator('ubc-message').boundingBox())!
  expect(box.y + box.height).toBeLessThanOrEqual(900)
  expect(await page.evaluate(() => (window as unknown as { said: string[] }).said.length)).toBe(1)
  await send(page, 'message', [{ label: 'Examples', count: 3 }])
  await expect(message).toBeHidden()
})
