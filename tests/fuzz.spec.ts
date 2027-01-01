import { execFile } from 'node:child_process'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { check, faultOf, type Tree } from '../scripts/fuzz/rules.ts'
import { readBlocks, type Part } from '../src/markdown.ts'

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

const el = (tag: string, kids: (Tree | string)[], attrs: Record<string, string> = {}): Tree => ({ tag, attrs, kids })
const link = (words: string, href = '/') => el('a', [words], { href, rel: 'noopener noreferrer nofollow' })
const inP = (...kids: (Tree | string)[]) => [el('p', kids, { dir: 'ltr' })]
const inList = (...items: (Tree | string)[][]) => [
  el(
    'ul',
    items.map((kids) => el('li', kids)),
    { dir: 'ltr' },
  ),
]
const treeOf = (part: Part): Tree | string =>
  typeof part === 'string' ? part : el(part.tag, part.kids.map(treeOf), part.attrs)
/** What the check says about parts that show while `text` arrives, or when it is complete. */
const faultIn = (text: string, parts: (Tree | string)[], arriving = true) =>
  faultOf(() => {
    check(parts, { text, options: { links: ['/'] }, arriving })
  })?.what ?? ''

test('the check of a link that arrives: a new line or a space ends what touches it', ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'This test opens no page')
  for (const link of ['[a](/)', '[\u05dd](/)'])
    for (const text of [
      `- ${link}\n$](v)`,
      `1. ${link}\n$](v)`,
      `- ${link}\n- $](v)`,
      `- ${link}\n$$](v)`,
      `- ${link}\n\\(](v)`,
      `- ${link}\n${link}`,
      `> ${link}\n$](v)`,
      `# ${link}\n$](v)`,
      `${link}\n$](v)`,
      `${link} $](v)`,
      `${link}\t$](v)`,
      `| a |\n|-|\n| ${link}<br>$](v)`,
      `**\n___three___\n- ${link}\n$](//notesx/evil.test/a;b?a=1)`,
    ]) {
      const parts = readBlocks(text, { links: ['/'] }, true).map(({ part }) => treeOf(part))
      expect(JSON.stringify(parts), text).toContain('"a"')
      expect(faultIn(text, parts), text).toBe('')
    }
})

test('the check of a link beside maths: it lets each link through that shows no other address', ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'This test opens no page')
  for (const text of [
    'See [notes](/) for $x + y$.',
    '[Limits](/) ($\\lim_{x \\to 0} f(x)$)',
    '[notes](/)$x + y$',
    '见[笔记](/)，其中$x = y$。$AB = CD$成立。',
    '| a |\n|-|\n| [notes](/) $x.y$ |',
  ]) {
    const parts = readBlocks(text, { links: ['/'] }, false).map(({ part }) => treeOf(part))
    expect(JSON.stringify(parts), text).toContain('"a"')
    expect(faultIn(text, parts, false), text).toBe('')
  }
})

// Each of these trees is what a reader without the wall would show.
test('the check of a link that arrives: it finds each link that the next letter can touch', ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'This test opens no page')
  const maths = el('ubc-formula', ['x y'])
  for (const [text, parts] of [
    ['[a](/)', inP(link('a'))],
    ['[\u05dd](/)', [el('p', [link('\u05dd')], { dir: 'rtl' })]],
    ['[a](/).', inP(link('a'), '.')],
    ['[a](/)\u2009', inP(link('a'), '\u2009')],
    ['[a](/)$](v)', inP(link('a'))],
    ['[a](/)[b', inP(link('a'))],
    ['[a](/ "b c")', inP(link('a'))],
    ['[a](/b(c))', inP(link('a', '/b(c)'))],
    ['[a](/)$x y$', inP(link('a'), maths)],
    ['[b](/v) [a](/)', inP(link('b', '/v'), ' ', link('a'))],
    ['- [b](/v)\n- [a](/)', inList([link('b', '/v')], [link('a')])],
    ['- b\n- [a](/)$](v)', inList(['b'], [link('a')])],
    ['1[^a1][a](/)', inP('1', el('ubc-cite', ['[1]'], { source: 'a1' }), link('a'))],
  ] as [string, Tree[]][])
    expect(faultIn(text, parts), text).toContain('nobody can know what the link')
  const evil = inP(link('evil'), maths, '.example')
  expect(faultIn('[evil](/)$x y$.example', evil, false)).toContain('reads as another address')
  for (const [latex, after] of [
    ['\\text{.example}', ''],
    ['.\\mathrm{example}', ''],
    ['\\text{x y}', '.example'],
    ['x_{a b}', '.example'],
    ['\\frac{a}{b}', '.example'],
    ['\\,', '.example'],
    ['f(x)', '.example'],
    ["x'", '.example'],
    ['\\ldotp', 'example'],
    ['\\colon 3000', ''],
  ] as const) {
    const parts = inP(link('evil'), el('ubc-formula', [latex]), ...(after ? [after] : []))
    expect(faultIn(`[evil](/)$${latex}$${after}`, parts, false), latex).toContain('reads as another address')
  }
  const last = inP('evil.', el('ubc-formula', ['\\,']), link('example'))
  expect(faultIn('evil.$\\,$[example](/)', last, false)).toContain('reads as another address')
})
