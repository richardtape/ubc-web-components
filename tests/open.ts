import { readFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import type { Page } from '@playwright/test'

const root = new URL('../', import.meta.url)
const kinds: Record<string, string> = { html: 'text/html', css: 'text/css', js: 'text/javascript', svg: 'image/svg+xml', ts: 'text/javascript' }
export const policy = "default-src 'self'; style-src 'self'; script-src 'self'"

/** Opens a file of this repository as a page under the strict policy. It needs no server and no port. /ui serves dist/, as in an app.
 * A .ts file is sent as JavaScript. `script: false` blocks every script. */
export async function open(page: Page, path: string, { script = true } = {}) {
  await page.route('http://ubc.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1).replace(/^ui\//, 'dist/')
    if (!script && file.endsWith('.js')) return route.abort()
    const found = await readFile(new URL(file, root)).catch(() => null)
    if (!found) return route.fulfill({ status: 404 })
    const body = file.endsWith('.ts') ? stripTypeScriptTypes(found.toString()) : found
    const type = kinds[file.split('.').at(-1) ?? ''] ?? 'application/octet-stream'
    return route.fulfill({ body, headers: { 'content-type': `${type}; charset=utf-8`, 'content-security-policy': policy } })
  })
  const answer = await page.goto(`http://ubc.test/${path}`)
  if (!answer?.ok()) throw new Error(`There is no file ${path}`)
}
