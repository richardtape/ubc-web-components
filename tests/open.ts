import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'

const root = new URL('../', import.meta.url)
const kinds: Record<string, string> = { html: 'text/html', css: 'text/css', js: 'text/javascript' }
const policy = "default-src 'self'; style-src 'self'; script-src 'self'"

/** Opens a file of this repository as a page under the strict policy. It needs no server and no port. */
export async function open(page: Page, path: string) {
  await page.route('http://ubc.test/**', async (route) => {
    const file = new URL(route.request().url()).pathname.slice(1)
    const body = await readFile(new URL(file, root)).catch(() => null)
    if (!body) return route.fulfill({ status: 404 })
    const type = kinds[file.split('.').at(-1) ?? ''] ?? 'application/octet-stream'
    return route.fulfill({ body, headers: { 'content-type': `${type}; charset=utf-8`, 'content-security-policy': policy } })
  })
  const answer = await page.goto(`http://ubc.test/${path}`)
  if (!answer?.ok()) throw new Error(`There is no file ${path}`)
}
