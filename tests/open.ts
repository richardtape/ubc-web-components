import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import type { Frame, Page } from '@playwright/test'
import { extras } from '../src/extras.ts'

const root = new URL('../', import.meta.url)
const kinds: Record<string, string> = {
  html: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  svg: 'image/svg+xml',
  ts: 'text/javascript',
  png: 'image/png',
  jpg: 'image/jpeg',
  webp: 'image/webp',
}
export const policy = "default-src 'self'; style-src 'self'; script-src 'self'"

/** Waits until each extra in the page is there. The core loads its script after the page, so a test could look before it.
 * It says whether there is one. A new one draws in the next frame of its own page. */
export const extrasReady = (page: Page | Frame) =>
  page.evaluate(
    (tags) =>
      Promise.all(tags.filter((tag) => document.querySelector(tag)).map((tag) => customElements.whenDefined(tag))).then(
        (all) => all.length > 0,
      ),
    Object.keys(extras),
  )

/** The answer for one file of this repository, with the strict policy. /ui is dist/, as in an app. A .ts file goes out as JavaScript. */
export async function answerFor(
  path: string,
): Promise<{ status: number; body?: string | Buffer; headers?: Record<string, string> }> {
  const file = path.slice(1).replace(/^ui\//, 'dist/')
  const found = await readFile(new URL(file, root)).catch(() => null)
  if (!found) return { status: 404 }
  const body = file.endsWith('.ts') ? stripTypeScriptTypes(found.toString()) : found
  const type = kinds[file.split('.').at(-1) ?? ''] ?? 'application/octet-stream'
  return { status: 200, body, headers: { 'content-type': `${type}; charset=utf-8`, 'content-security-policy': policy } }
}

/** Opens a file of this repository as a page under the strict policy. It needs no server and no port.
 * `script: false` blocks every script. */
export async function open(page: Page, path: string, { script = true } = {}) {
  await page.route('http://ubc.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname
    if (!script && file.endsWith('.js')) return route.abort()
    return route.fulfill(await answerFor(file))
  })
  const answer = await page.goto(`http://ubc.test/${path}`)
  if (!answer?.ok()) throw new Error(`There is no file ${path}`)
}
