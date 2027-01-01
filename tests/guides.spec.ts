// The checks of guide/, tried on extras that do not exist. So they are right for no extra, for one and for many.
import { expect, test } from '@playwright/test'
import type { ElementDoc } from '../scripts/manifest.ts'
import { lookFileOf, shortDefault } from '../scripts/docs/guides.ts'
import { faultsOfGuide, faultsOfSkill, titled } from './guides.ts'

test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')

const element = (tagName: string, more: Partial<ElementDoc> = {}): ElementDoc => ({
  name: 'Made',
  tagName,
  description: 'Made up.',
  attributes: [],
  members: [],
  events: [],
  slots: [],
  cssParts: [],
  cssProperties: [],
  ...more,
})
const pick = element('arts-pick', {
  attributes: [
    { name: 'unit', type: { text: 'string' } },
    { name: 'kind', type: { text: '"one"|"many"' } },
  ],
  members: [
    { kind: 'field', name: 'unit', attribute: 'unit' },
    { kind: 'field', name: 'kind', attribute: 'kind' },
    { kind: 'field', name: 'lines' },
    { kind: 'method', name: 'reset' },
  ],
  events: [{ name: 'arts-picked', type: { text: 'CustomEvent<{ text: string }>' } }],
  slots: [{ name: '' }, { name: 'empty' }],
})
/** The checks of these files of guide/, each as its text. */
const faultsOf = (texts: string[], ...rest: Tail<Parameters<typeof faultsOfGuide>>) =>
  faultsOfGuide(titled(texts), ...rest)
type Tail<T extends unknown[]> = T extends [unknown, ...infer Rest] ? Rest : never
const all = [element('ubc-chart'), pick]
const list = { 'arts-pick': 'pick' }
const good = `# arts-pick
Picks one line. Do not use it to give a grade. For numbers, use \`ubc-chart\`.

\`\`\`html
<arts-pick unit="group"></arts-pick>
\`\`\`

- \`unit\`: what a line is. \`kind="many"\`: more than one line.
- \`lines\`: the data. \`reset()\` starts again. \`slot="empty"\`: with no lines.
- \`arts-picked\`: the event. Its \`event.detail\` is \`{ text }\`.
`

test('no extra, one and many are right', () => {
  expect(faultsOf([], all.slice(0, 1), {})).toEqual([])
  expect(faultsOf([good], all, list)).toEqual([])
  const timer = '# ubc-timer\nShows the time. Do not use it for a date.\n\n```html\n<ubc-timer></ubc-timer>\n```\n'
  expect(faultsOf([good, timer], [...all, element('ubc-timer')], { ...list, 'ubc-timer': 'timer' })).toEqual([])
})

/** What is wrong, the texts with `---` between two files, the list of src/extras.ts, and what the only fault says: what to write, and where. */
const wrong: [string, string, Record<string, string>, RegExp][] = [
  ['an extra with no file', '', list, /no guide\/arts-pick\.md.*pages\/guide\/arts-pick\.md, then run `npm run docs`/],
  [
    'a file with no extra',
    `# arts-old\nOld.\n---\n${good}`,
    list,
    /title "arts-old", and src\/extras\.ts has no such extra/,
  ],
  [
    'a setting that the section does not name',
    good.replace('`unit`: what', 'What'),
    list,
    /does not name unit\. .*pages\/guide\/arts-pick\.md/,
  ],
  [
    'an event that the section does not name',
    good.replace('`arts-picked`: the event', 'The event'),
    list,
    /does not name arts-picked\./,
  ],
  [
    'a slot that the section does not name',
    good.replace('`slot="empty"`: with', 'With'),
    list,
    /does not name empty\./,
  ],
  [
    'a setting that does not exist',
    good.replace('`unit`: what', '`unit`, `size`: what'),
    list,
    /does not have size\. .*pages\/guide\/arts-pick\.md/,
  ],
  ['a value that does not exist', good.replace('kind="many"', 'kind="all"'), list, /does not have kind="all"\./],
  [
    'a slot that does not exist',
    good.replace('`reset()`', '`slot="full"` `reset()`'),
    list,
    /does not have slot="full"\./,
  ],
  [
    'a tag that does not exist',
    good.replace('<arts-pick unit="group"></arts-pick>', '<arts-picker></arts-picker>'),
    list,
    /names arts-picker, and there is no such element/,
  ],
  [
    'a named value that does not exist',
    good.replace('Picks one line.', 'Picks one line. Set --arts-pick-size.'),
    list,
    /names --arts-pick-size, and/,
  ],
  [
    'a section that is too long',
    good + 'More words. '.repeat(70),
    list,
    /guide\/arts-pick\.md has \d{4} characters, and 1000 is the most\. .*to pages\/arts-pick\.html/,
  ],
  ['a section with no example', good.replaceAll('```', ''), list, /there is no example.*pages\/guide\/arts-pick\.md/],
  [
    'a section that does not say when not to use it',
    good.replace('Do not use it to give a grade. ', ''),
    list,
    /when not to use it/,
  ],
  [
    'an extra with no element',
    good,
    { ...list, 'arts-none': 'none' },
    /src\/extras\.ts has "arts-none", and no file in src\/elements\//,
  ],
]
for (const [what, text, extras, says] of wrong)
  test(`${what} is a fault, and it says what to write and where`, () => {
    // The tag of a file with no extra is also a name that does not exist.
    const faults = faultsOf(text.split('---\n').filter(Boolean), all, extras)
    expect(
      faults.some((fault) => says.test(fault)),
      faults.join('\n'),
    ).toBe(true)
    expect(faults.length).toBeLessThanOrEqual(what === 'a file with no extra' ? 2 : 1)
  })

test('names of HTML are right, and `ubc-refit` is for the stage and not for an app', () => {
  const more = good.replace(
    '- `lines`',
    '- Put a `figure` with a `figcaption` and a `picture` in it, and write `aria-label` and `tabindex` on it.\n- `lines`',
  )
  const refits = { ...pick, events: [...pick.events, { name: 'ubc-refit', type: { text: 'CustomEvent<null>' } }] }
  expect(faultsOf([more], [all[0]!, refits], list)).toEqual([])
})

test('SKILL.md names each extra of ours, and says where the file of each element is', () => {
  const both = { 'ubc-timer': 'timer', 'ubc-upload': 'upload', 'arts-pick': 'pick' }
  const where = 'Read `guide/<tag>.md`.'
  expect(faultsOfSkill(`A timer: \`ubc-timer\`. A file: \`ubc-upload\`. ${where}`, both)).toEqual([])
  expect(faultsOfSkill('A chart.', { 'arts-pick': 'pick' })).toEqual([])
  expect(faultsOfSkill(`The extras: ${where}`, {})).toEqual([expect.stringContaining('Remove that')])
  expect(faultsOfSkill(`A timer: \`ubc-timers\`. A file: \`ubc-upload\`. ${where}`, both)).toEqual([
    expect.stringContaining('does not name ubc-timer. Write in SKILL.md'),
  ])
  expect(faultsOfSkill('`ubc-timer`, `ubc-upload`', both)).toEqual([expect.stringContaining('must say to read')])
})

test('a pattern is a file with no element: it is there, short, and has an example', () => {
  const join = '# Join code\nA room joins.\n\n```html\n<p class="join">KMPT</p>\n```\n'
  const faults = (texts: string[], names = ['Join code']) => faultsOf(texts, all, list, [], names)
  expect(faults([good, join])).toEqual([])
  expect(faults([good])).toEqual([expect.stringContaining('no guide/join-code.md')])
  expect(faults([good, join], [])).toEqual([expect.stringContaining('goes into `patterns` in tests/guides.ts')])
  expect(faults([good, join.replaceAll('```', '')])).toEqual([expect.stringContaining('there is no example')])
  expect(faults([good, `${join}${'More words. '.repeat(90)}`])).toEqual([expect.stringContaining('1000 is the most')])
})

test('the part about the script does not count for the length, because the build writes it', () => {
  expect(faultsOf([`${good}\n## More\n${'More words. '.repeat(90)}\n`], all, list)).toEqual([])
})

test('a tag of the wrong shape is a fault', () => {
  const [fault] = faultsOf([], [{ ...pick, tagName: 'artspick' }], { artspick: 'pick' })
  expect(fault).toContain('"artspick" is not a tag')
})

test('a look file has the recipe, the values that apps set most first, short defaults and the parts', () => {
  const own = [
    { name: '--arts-pick-gap', default: '1rem', description: 'The space.' },
    {
      name: '--arts-pick-bar',
      default: `light-dark(${'x'.repeat(60)}, var(--ubc-color-action))`,
      description: 'The bar.',
    },
  ]
  const withPart = { ...pick, cssParts: [{ name: 'row', description: 'A row.' }] }
  const made = lookFileOf(withPart, own, 'A recipe.', new Map([['--arts-pick-bar', 3]]))
  expect(made).toMatch(/^# The look of arts-pick\n/)
  expect(made.indexOf('A recipe.')).toBeGreaterThan(0)
  expect(made.indexOf('A recipe.')).toBeLessThan(made.indexOf('--arts-pick-bar'))
  expect(made.indexOf('--arts-pick-bar')).toBeLessThan(made.indexOf('--arts-pick-gap'))
  expect(made).toContain('from `--ubc-color-action`')
  expect(made).toContain('arts-pick::part(row)')
  // No value, no part and no recipe: it says so, and points to the look of the page.
  const empty = lookFileOf(pick, [], '', new Map())
  expect(empty).toContain('no values of its own')
  expect(empty).toContain('guide/look.md')
  expect(empty).not.toContain('::part(')
})

test('a short default stays, and a long one says where it comes from', () => {
  expect(shortDefault('var(--ubc-radius)')).toBe('`var(--ubc-radius)`')
  expect(shortDefault(`calc(${'1px + '.repeat(12)}var(--ubc-space-1))`)).toBe('from `--ubc-space-1`')
  expect(shortDefault('x'.repeat(61))).toBe('a formula')
})
