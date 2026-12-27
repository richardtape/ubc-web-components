import { globSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { open } from './open.ts'
import { visit } from './pages.ts'

// An element that draws because of its own drawing never stops. That empties the battery of a phone, and in a page that
// is hidden, as when a person leaves it, it stops the page for ever. These two pages change by themselves.
const alive = ['examples/cards/live.html', 'examples/chart/live.html']
const pages = globSync('examples/*/*.html', { cwd: new URL('..', import.meta.url) })
  .filter((page) => !page.startsWith('examples/look/') && !alive.includes(page))
  .sort()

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

// A framework sets every setting again each time it draws.
test('settings that are set again and again to the same value draw nothing, and say nothing', async ({ page }) => {
  await visit(page, 'examples/app/smallest.html')
  await page.evaluate(() => {
    document.querySelector('ubc-app')!.innerHTML = `<h1>Quiz</h1>
      <ubc-message kind="failed">We could not send it.</ubc-message>
      <ubc-chart><table><tr><th scope="row">Ozone</th><td>10</td></tr></table></ubc-chart>
      <ubc-cards><ul><li>Hello</li></ul></ubc-cards>
      <ubc-table><table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table></ubc-table>
      <form><ubc-choice><fieldset><legend>Which?</legend><label><input type="radio" name="gas" value="a"> A</label></fieldset></ubc-choice>
      <ubc-writing><label>Why? <textarea name="why" autocomplete="off"></textarea></label></ubc-writing></form>`
  })
  const set = () =>
    page.evaluate(() => {
      const all = {
        'ubc-app': { name: 'Quiz', person: 'Ada', signIn: null, signOut: '/out', layout: 'top' },
        'ubc-message': { kind: 'failed', hidden: false },
        'ubc-chart': { total: 20, unit: undefined },
        'ubc-cards': { moderate: false, unit: 'questions' },
        'ubc-table': { sortable: true, filter: true, wide: false },
        'ubc-choice': { name: 'gas', kind: 'one', required: true },
        'ubc-writing': { name: 'why', max: 500, keep: 'week-3' },
      }
      for (const [tag, props] of Object.entries(all)) Object.assign(document.querySelector(tag)!, props)
    })
  await set()
  await page.waitForTimeout(300) // the message is said
  await page.evaluate(() => {
    const seen = { frames: 0, changes: 0 }
    Object.assign(window, { seen })
    const ask = window.requestAnimationFrame
    window.requestAnimationFrame = (draw) => {
      seen.frames++
      return ask(draw)
    }
    const changes = new MutationObserver((records) => {
      seen.changes += records.length
    })
    changes.observe(document, { subtree: true, attributes: true, childList: true, characterData: true })
    for (const el of document.querySelectorAll('ubc-app, ubc-app *'))
      if (el.shadowRoot)
        changes.observe(el.shadowRoot, { subtree: true, attributes: true, childList: true, characterData: true })
  })
  for (let i = 0; i < 20; i++) await set()
  await page.waitForTimeout(200)
  expect(await page.evaluate(() => (window as unknown as { seen: object }).seen)).toEqual({ frames: 0, changes: 0 })
})
