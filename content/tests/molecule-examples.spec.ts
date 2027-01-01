// The example pages of examples/molecule/: their chemistry, their secrets, and the drawn pages under the policy.
import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Molecule } from 'openchemlib'
import { make as makePaper, folder as paperFolder } from '../review/for-a-chemist/make.ts'
import { folder as examples, make } from '../scripts/examples.ts'
import { answer } from '../scripts/preview.ts'
import type * as Content from '../../src/content/index.ts'

const folder = join(examples, 'molecule')
const sources = globSync('*.html', { cwd: join(folder, 'source') }).sort()
const read = (file: string) => readFileSync(join(folder, file), 'utf8')
type Written = { file: string; smiles: string; settings: Map<string, string> }
/** Each molecule of a source, as drawIn() finds it. */
const written: Written[] = sources.flatMap((file) =>
  [...read(`source/${file}`).matchAll(/<ubc-molecule((?: [a-z-]+(?:="[^"<>]*")?)*)>([^<]*)<\/ubc-molecule>/g)].map(
    ([, settings = '', smiles = '']) => ({
      file,
      smiles,
      settings: new Map(
        [...settings.matchAll(/ ([a-z-]+)(?:="([^"]*)")?/g)].map(([, name = '', value = '']) => [name, value]),
      ),
    }),
  ),
)

/** The formula and the letters of each molecule, from knowledge and not from the library. The letters are in the order of the alphabet. */
const known: Record<string, [formula: string, letters?: string]> = {
  'Cn1cnc2c1c(=O)n(C)c(=O)n2C': ['C8H10N4O2'], // caffeine
  'CC(=O)OCC[N+](C)(C)C': ['C7H16NO2'], // acetylcholine
  'CC(=O)Oc1ccccc1C(=O)O': ['C9H8O4'], // aspirin
  'COc1cc(C=O)ccc1O': ['C8H8O3'], // vanillin
  'CC(=O)Nc1ccc(O)cc1': ['C8H9NO2'], // acetaminophen
  'CCC=O': ['C3H6O'],
  'CC(C)=O': ['C3H6O'],
  'CC(C)O': ['C3H8O'],
  'COC(C)=O': ['C3H6O2'],
  'CC(=O)O': ['C2H4O2'],
  CCO: ['C2H6O'],
  CCN: ['C2H7N'],
  CCOCC: ['C4H10O'],
  'CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O': ['C13H18O2', 'S'], // dexibuprofen
  'C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C': ['C27H46O', 'RRRRSSSS'], // cholesterol
  'CC(O)C(=O)O': ['C3H6O3'],
  'C[C@H](O)C(=O)O': ['C3H6O3', 'S'], // lactic acid
  'C/C=C/C': ['C4H8', 'E'],
  'NCC(=O)O': ['C2H5NO2'],
  Cc1ccccc1: ['C7H8'],
  'CC(=O)[O-].[Na+]': ['C2H3NaO2'],
  'CN1CC[C@]23[C@@H]4[C@H]1CC5=C2C(=C(C=C5)O)O[C@H]3[C@H](C=C4)O': ['C17H19NO3', 'RRRSS'], // morphine
  'C[C@H](N)C(=O)O': ['C3H7NO2', 'S'], // L-alanine
  'CC1=CC[C@H](CC1=O)C(C)=C': ['C10H14O', 'R'], // (R)-carvone
  'O=C/C=C/c1ccccc1': ['C9H8O', 'E'], // cinnamaldehyde
  'CCCCCCCC/C=C\\CCCCCCCC(=O)O': ['C18H34O2', 'Z'], // oleic acid
  'C[C@@]12CC[C@@H](C1(C)C)CC2=O': ['C10H16O', 'RR'], // camphor
  'CC1=CN(C(=O)NC1=O)[C@H]2C[C@@H]([C@H](O2)CO)N=[N+]=[N-]': ['C10H13N5O4', 'RSS'], // zidovudine
}
/** The atoms of each element, so that the order of the elements in a formula does not matter. */
const atoms = (formula: string) =>
  Object.fromEntries(
    [...formula.matchAll(/([A-Z][a-z]?)(\d*)/g)].map(([, element, count]) => [element, Number(count || 1)]).sort(),
  )

/** The page that a chemist checks. It is ours, and in no package. */
const paper = readFileSync(join(paperFolder, 'source.html'), 'utf8')
const onPaper = [...paper.matchAll(/<ubc-molecule [^>]*>([^<]+)</g)].map(([, smiles = '']) => ({
  file: 'for-a-chemist',
  smiles,
}))

test('each SMILES is the molecule that the page says', () => {
  expect(written.length).toBeGreaterThan(30)
  for (const { file, smiles } of [...written, ...onPaper]) {
    if (file === 'wrong.html') continue
    expect(known[smiles], `${file}: ${smiles} is not in the list of this test`).toBeDefined()
    const [formula, letters = ''] = known[smiles]!
    const molecule = Molecule.fromSmiles(smiles)
    molecule.ensureHelperArrays(Molecule.cHelperCIP)
    expect(atoms(molecule.getMolecularFormula().formula), smiles).toEqual(atoms(formula))
    const found = [
      ...Array.from(
        { length: molecule.getAllAtoms() },
        (_, atom) => ['', 'R', 'S', '?'][molecule.getAtomCIPParity(atom)],
      ),
      ...Array.from(
        { length: molecule.getAllBonds() },
        (_, bond) => ['', 'E', 'Z', '?'][molecule.getBondCIPParity(bond)],
      ),
    ]
    expect(found.sort().join(''), smiles).toBe(letters)
  }
})

test('the page for a chemist has ten drawings, and each has its SMILES, its formula and a question', () => {
  const [questions = '', ...others] = paper.split('<section').slice(1).reverse()
  const sections = others.reverse()
  expect(sections).toHaveLength(10)
  expect(questions).toContain('Three questions')
  expect(questions.match(/type="radio"/g)).toHaveLength(6)
  expect(questions).not.toContain('<ubc-molecule')
  for (const section of sections) {
    const smiles = /<ubc-molecule [^>]*>([^<]+)</.exec(section)![1]!
    expect(section).toContain(`<dd><code>${smiles}</code></dd>`)
    const formula = /Formula that we expect<\/dt><dd>(.*?)<\/dd>/
      .exec(section)![1]!
      .replace(/<sup>.*?<\/sup>|<[^>]+>/g, '')
    expect(atoms(formula), smiles).toEqual(atoms(known[smiles]![0]))
    const letters = /Letters that we expect<\/dt><dd>(.*?)<\/dd>/.exec(section)![1]!
    expect(
      letters === 'None'
        ? ''
        : letters
            .replace(/[^RSEZ]/g, '')
            .split('')
            .sort()
            .join(''),
      smiles,
    ).toBe(known[smiles]![1] ?? '')
    expect(section, 'paper shows the list only when it is open').toMatch(/<ubc-molecule [^>]* open>/)
    expect(section.match(/type="radio"/g)).toHaveLength(2)
  }
})

test('the page for a chemist is one file, with no script and no request, and is made from its source as it is now', async () => {
  const { drawIn }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)
  const text = await makePaper(drawIn, fileURLToPath(new URL('./real/dist/content/content.css', import.meta.url)))
  expect(
    readFileSync(join(paperFolder, 'for-a-chemist.html'), 'utf8'),
    'It is old. Run node content/review/for-a-chemist/make.ts',
  ).toBe(text)
  expect(text).not.toMatch(
    /<script|<link|<img|<iframe|@import|@font-face|url\(|\s(?:src|href|action)=|\son\w+=|class="ubc-problem/,
  )
  expect(text.match(/<\/style>/g)).toHaveLength(1)
  expect(text.match(/<svg /g)).toHaveLength(10)
  expect(text.match(/<details [^>]*open=""/g)).toHaveLength(10)
})

test('one text with very many molecules does not hold a server for long', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
  const { drawIn }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)
  const count = (html: string) => html.split('<svg ').length - 1
  // A long page of ordinary molecules is whole.
  expect(count(await drawIn('<ubc-molecule name="Aspirin">CC(=O)Oc1ccccc1C(=O)O</ubc-molecule>'.repeat(50)))).toBe(50)
  // Each of these takes about as long as a drawing can.
  const slow = `<ubc-molecule name="a" hydrogens stereo>C${'[C@H]1CC[C@@H]1'.repeat(19)}O</ubc-molecule>`
  const start = performance.now()
  const html = await drawIn(slow.repeat(300))
  expect(performance.now() - start).toBeLessThan(15_000)
  expect(count(html)).toBeGreaterThan(5)
  expect(count(html)).toBeLessThan(30)
  expect(html.split('</ubc-molecule>')).toHaveLength(301)
})

test('each molecule has a name, and no page holds a style or a script in it', () => {
  for (const file of sources) {
    const text = read(`source/${file}`)
    expect(text.match(/<ubc-molecule\b/g) ?? [], `${file}: drawIn() finds each one`).toHaveLength(
      written.filter((each) => each.file === file).length,
    )
    expect(text, file).not.toMatch(/\sstyle=|<style|<script(?![^>]*\ssrc=)|\son\w+=|<p>\s*<ubc-molecule/)
  }
  for (const { file, smiles, settings } of written) expect(settings.get('name'), `${file}: ${smiles}`).toMatch(/\w/)
})

test('a page that still asks does not give the answer away', () => {
  /** What nobody may read in the page before the answer: the answer in other words. */
  const secrets: Record<string, RegExp> = {
    'question.html': /ester|vanillin|methoxy|aldehyde/i,
    'projector.html': /amide/i,
    'choices.html': /ketone|acetone|propanone|carbonyl|amine|\bbase\b/i,
  }
  for (const [file, secret] of Object.entries(secrets)) {
    const all = written.filter((each) => each.file === file)
    expect(all.length).toBeGreaterThan(0)
    for (const { settings } of all) {
      expect(settings.has('stereo'), file).toBe(false)
      expect(`${settings.get('name')} ${settings.get('describe') ?? ''}`, file).not.toMatch(secret)
    }
  }
  for (const { file, settings } of written)
    if (['choices.html', 'marked.html'].includes(file) && settings.has('brief')) {
      expect(settings.get('name')).toMatch(/^Molecule [A-D]$/)
      expect(settings.get('describe')).toMatch(/\w/)
      expect(settings.has('caption')).toBe(false)
    }
  // The formula is the answer there, so nothing may show it or count it.
  const second = written.find(({ smiles }) => smiles === 'COc1cc(C=O)ccc1O')!
  expect(second.settings.has('brief')).toBe(true)
  expect(second.settings.has('describe')).toBe(true)
  expect(second.settings.has('caption')).toBe(false)
})

test.describe('the drawn pages', () => {
  const dist = fileURLToPath(new URL('./real/dist', import.meta.url))

  async function open(page: Page, file: string) {
    const said: string[] = []
    page.on('console', (message) => said.push(message.text()))
    page.on('pageerror', (error) => said.push(String(error)))
    await page.route('**/*', async (route) => {
      const { host, pathname } = new URL(route.request().url())
      if (host !== 'ubc.test') {
        said.push(`asks for ${route.request().url()}`)
        return route.abort()
      }
      if (pathname === '/favicon.ico') return route.fulfill({ status: 204 })
      const { status, headers, body } = await answer(pathname, dist)
      return route.fulfill({ status, headers, body })
    })
    await page.goto(`http://ubc.test/molecule/${file}`)
    const count = file === 'arrives.html' ? 1 : written.filter((each) => each.file === file).length
    // In wrong.html, two of the three have a mistake.
    await expect(page.locator('ubc-molecule svg')).toHaveCount(file === 'wrong.html' ? 1 : count)
    await expect(page.locator('ubc-molecule .ubc-problem')).toHaveCount(file === 'wrong.html' ? 2 : 0)
    return said
  }

  test('each is as scripts/examples.ts makes it now', async () => {
    const { drawIn }: typeof Content = await import(new URL('./real/dist/index.js', import.meta.url).href)
    const made = new Map(
      [...(await make(drawIn))].flatMap(([file, text]) =>
        file.startsWith('molecule/') ? [[file.slice(9), text] as const] : [],
      ),
    )
    expect(globSync('*.html', { cwd: folder }).sort(), 'a page with no source').toEqual([...made.keys()])
    for (const [file, text] of made)
      expect(read(file), `${file} is old. Run node content/scripts/examples.ts`).toBe(text)
  })

  for (const file of sources)
    test(`${file} opens with no message under the policy, axe finds nothing, and it does not scroll sideways at 320 px`, async ({
      page,
    }) => {
      const said = await open(page, file)
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme })
        for (const [width, height] of [
          [1280, 720],
          [320, 640],
        ] as const) {
          await page.setViewportSize({ width, height })
          const { violations } = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
          expect(violations, `${colorScheme} ${width}`).toEqual([])
          expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}`).toBeLessThanOrEqual(width)
        }
      }
      // A server says a mistake to its own console, so the page says nothing.
      expect(said).toEqual([])
    })

  test('the look beside shows its short list from the server, with no script', () => {
    const lists = [...read('looks.html').matchAll(/<details ([^>]*)>/g)].map(([, attributes]) => attributes)
    expect(lists).toEqual([
      'class="ubc-words ubc-short"',
      'class="ubc-words ubc-short"',
      'class="ubc-words ubc-short" open=""',
    ])
  })

  test('the page that asks for a formula does not show it, and does not hold its SMILES', async () => {
    const text = read('question.html')
    const second = text.slice(text.indexOf('The molecule of question 2'), text.indexOf('name="formula" value="a"'))
    expect(second).toContain('<svg')
    expect(second).not.toMatch(/ubc-sum|<sub>|COc1cc|<ol/)
  })

  test('each choice selects by a click on its drawing', async ({ page }) => {
    await open(page, 'choices.html')
    const radios = page.getByRole('radio')
    await expect(radios).toHaveCount(8)
    for (let i = 0; i < 8; i++) {
      await page.locator('label svg').nth(i).click()
      await expect(radios.nth(i)).toBeChecked()
    }
  })
})
