import { readFile } from 'node:fs/promises'
import type { Page } from '@playwright/test'
import { policy } from '../../tests/open.ts'

const kinds: Record<string, string> = {
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  woff2: 'font/woff2',
}
type Settings = {
  script?: boolean
  core?: boolean
  block?: RegExp
  head?: string
  real?: boolean
  hash?: string
  before?: (path: string) => Promise<void> | undefined
}

/**
 * Opens a page of an app under the strict policy, with the core at /ui and this package at /ui/content.
 * It returns what the page asked for, what the console and the policy said, and the errors that nobody caught. `said` has these errors too. `block` breaks the requests that it matches. `real` uses the renderers of src/, and not those of the tests. `hash` is the end of the address, such as `#equation-2.2`. `before` can keep the answer to a path back, so a file comes late.
 */
export async function open(
  page: Page,
  body: string,
  { script = true, core = true, block, head = '', real = false, hash = '', before }: Settings = {},
) {
  const asked: string[] = []
  const said: string[] = []
  const errors: string[] = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => {
    said.push(String(error))
    errors.push(String(error))
  })
  await page.route('**/*', async (route) => {
    const { host, pathname } = new URL(route.request().url())
    if (host !== 'ubc.test') {
      asked.push(route.request().url())
      return route.abort()
    }
    if (pathname === '/')
      return route.fulfill({
        contentType: 'text/html; charset=utf-8',
        headers: { 'content-security-policy': policy },
        body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Test</title>
<link rel="stylesheet" href="/ui/theme.css"><link rel="stylesheet" href="/ui/content/content.css">${head}
${script && core ? '<script type="module" src="/ui/ubc.js"></script>' : ''}${script ? '<script type="module" src="/ui/content/content.js"></script>' : ''}</head><body><main>${body}</main></body></html>`,
      })
    if (pathname === '/favicon.ico') return route.fulfill({ status: 204 })
    asked.push(pathname)
    await before?.(pathname)
    if (block?.test(pathname)) return route.fulfill({ status: 404 })
    const file = pathname.startsWith('/ui/content/')
      ? `${real ? './real/dist' : './dist'}/content/${pathname.slice(12)}`
      : `../../dist/${pathname.slice(4)}`
    const found = await readFile(new URL(file, import.meta.url)).catch(() => undefined)
    return route.fulfill(found ? { body: found, contentType: kinds[file.split('.').at(-1)!]! } : { status: 404 })
  })
  // A page can wait with `load` for a file that a script asked for.
  await page.goto(`http://ubc.test/${hash}`, { waitUntil: before ? 'domcontentloaded' : 'load' })
  return { asked, said, errors }
}
