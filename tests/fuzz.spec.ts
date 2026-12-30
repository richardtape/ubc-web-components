import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'

const script = join(import.meta.dirname, '../scripts/fuzz-markdown.ts')
/** Runs the program as a person does. What it printed has the seed, and the shortest text that fails. */
const fuzz = (...options: string[]) =>
  new Promise<{ code: number; said: string }>((done) => {
    execFile(process.execPath, [script, ...options], { maxBuffer: 1e8 }, (error, out, wrong) =>
      done({ code: error ? Number(error.code ?? 1) : 0, said: out + wrong }),
    )
  })
const seconds = (count: number) => String(count / 60)

// 20 s in all: 5 s in each browser, and 5 s in Node. Each run has another seed. To try a failure again, copy the last line of what it printed.
test('random texts in a browser: nothing comes out that must not', async ({ browserName }) => {
  test.setTimeout(240_000) // After a fault, the program makes the text shorter.
  const { code, said } = await fuzz('--browser', browserName, '--minutes', seconds(5))
  expect(code, said).toBe(0)
  expect(said).toMatch(/seed \d+, \w+: [\d,]+ texts in/)
})

test('random texts on the server: nothing comes out that must not', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'Node is the same for each browser')
  test.setTimeout(240_000)
  const { code, said } = await fuzz('--minutes', seconds(5))
  expect(code, said).toBe(0)
  expect(said).toMatch(/seed \d+, node: [\d,]+ texts in/)
})
