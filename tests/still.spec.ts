import { globSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { open } from './open.ts'

// An element that draws because of its own drawing never stops. That empties the battery of a phone, and in a page that
// is hidden, as when a person leaves it, it stops the page for ever. These two pages change by themselves.
const alive = ['examples/cards/live.html', 'examples/chart/live.html']
const pages = globSync('examples/*/*.html', { cwd: new URL('..', import.meta.url) }).filter((page) => !page.startsWith('examples/look/') && !alive.includes(page)).sort()

test('every example page comes to rest, and a person can leave it', async ({ page }) => {
  test.setTimeout(90_000)
  expect(pages.length).toBeGreaterThan(20)
  await page.addInitScript(() => {
    const ask = window.requestAnimationFrame
    window.requestAnimationFrame = (draw) => {
      document.documentElement.dataset.frames = String(Number(document.documentElement.dataset.frames ?? 0) + 1)
      return ask(draw)
    }
  })
  const restless: string[] = []
  for (const path of pages) {
    await open(page, path) // this also leaves the page before
    await page.waitForTimeout(250)
    const frames = () => page.evaluate(() => Number(document.documentElement.dataset.frames ?? 0))
    const before = await frames()
    await page.waitForTimeout(150)
    if ((await frames()) - before > 1) restless.push(path)
    await page.unroute('http://ubc.test/**')
  }
  expect(restless).toEqual([])
})
