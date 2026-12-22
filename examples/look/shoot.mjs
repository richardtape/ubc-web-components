import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const out = new URL('shots/', import.meta.url); mkdirSync(out, { recursive: true })
const b = await chromium.launch()
for (const [kind, width, height] of [['projector', 1920, 1080], ['presenter', 1440, 900], ['phone', 390, 844]])
  for (const d of ['a', 'b', 'c']) {
    const p = await b.newPage({ viewport: { width, height } })
    await p.goto(new URL(`${d}/${kind}.html`, import.meta.url).href)
    await p.screenshot({ path: new URL(`${d}-${kind}.png`, out).pathname })
    const o = await p.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.scrollHeight])
    console.log(d, kind, o.join('x')); await p.close()
  }
await b.close()
