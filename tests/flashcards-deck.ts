// What the tests of ubc-flashcards share: a deck of their own, and what a person finds in it.
import { expect, type Page } from '@playwright/test'
import { settle, visit } from './pages.ts'

export const path = 'examples/flashcards/smallest.html'

export const deck = (page: Page) => page.locator('ubc-flashcards')
export const side = (page: Page, name: 'Question' | 'Answer') => deck(page).getByRole('group', { name, exact: true })
export const button = (page: Page, name: string) => deck(page).getByRole('button', { name, exact: true })
export const place = (page: Page, words: string) => expect(deck(page).getByText(words, { exact: true })).toBeVisible()

/** Adds a sheet after those of the page, as an app does. */
export const addStyles = (page: Page, css: string) =>
  page.evaluate((text) => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(text)
    document.adoptedStyleSheets.push(sheet)
  }, css)

export const cardOf = (id: string, question: string, answer?: string) =>
  `<li data-card="${id}"><div>${question}</div>${answer === undefined ? '' : `<details><summary>Show the answer</summary><div>${answer}</div></details>`}</li>`
export const three = ['a', 'b', 'c'].map((id) => cardOf(id, `<p>Question ${id}</p>`, `<p>Secret ${id}</p>`)).join('')

/** Opens a page with these cards in place of those of the example. `after` is the HTML after the list. */
export async function start(page: Page, cards = three, width = 1200, height = 900, after = '') {
  await visit(page, path, width, height)
  await deck(page).evaluate((old, html) => {
    const fresh = document.createElement('ubc-flashcards')
    fresh.innerHTML = html
    old.replaceWith(fresh)
  }, `<ol>${cards}</ol>${after}`)
  await settle(page)
}

/** What a screen reader gets. */
export const read = (page: Page) => deck(page).ariaSnapshot()

/** A double click of a person takes time. Without this, both clicks come at the same moment, and no guard has to last. */
export const slowly = { delay: 40 }

/** The turn is at its end. */
export const still = (page: Page) =>
  expect.poll(() => page.evaluate(() => document.getAnimations().length), { message: 'it turns' }).toBe(0)

/** An answer that a picture cannot miss. */
export const loud =
  'ubc-flashcards details, ubc-flashcards details * { background: #ff00ff !important; color: #ff00ff !important }'
/** An app that lets each thing move. */
export const slow = '* { transition: all 0.4s }'

/** How many points of the element have the loud colour of the answer. */
export async function loudPoints(page: Page): Promise<number> {
  const box = (await deck(page).boundingBox())!
  const clip = { x: box.x, y: box.y, width: Math.round(box.width), height: Math.round(box.height) }
  const shot = (await page.screenshot({ clip, animations: 'allow' })).toString('base64')
  return page.evaluate(async (text) => {
    const picture = await createImageBitmap(new Blob([Uint8Array.from(atob(text), (each) => each.charCodeAt(0))]))
    const canvas = new OffscreenCanvas(picture.width, picture.height).getContext('2d')!
    canvas.drawImage(picture, 0, 0)
    const { data } = canvas.getImageData(0, 0, picture.width, picture.height)
    let count = 0
    for (let at = 0; at < data.length; at += 4)
      if (data[at]! > 200 && data[at + 1]! < 90 && data[at + 2]! > 200) count++
    return count
  }, shot)
}
