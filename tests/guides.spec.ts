// The checks of EXTRAS.md, tried on extras that do not exist. So they are right for no extra, for one and for many.
import { expect, test } from '@playwright/test'
import type { ElementDoc } from '../scripts/manifest.ts'
import { faultsOfExtras, faultsOfSkill } from './guides.ts'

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
const all = [element('ubc-chart'), pick]
const list = { 'arts-pick': 'pick' }
const good = `# Extras
Opening words.

## arts-pick
Picks one line. Do not use it to give a grade. For numbers, use \`ubc-chart\`.

\`\`\`html
<arts-pick unit="group"></arts-pick>
\`\`\`

- \`unit\`: what a line is. \`kind="many"\`: more than one line.
- \`lines\`: the data. \`reset()\` starts again. \`slot="empty"\`: with no lines.
- \`arts-picked\`: the event. Its \`event.detail\` is \`{ text }\`.
`

test('no extra, one and many are right', () => {
  expect(faultsOfExtras('# Extras\nThis version has no extras.\n', all.slice(0, 1), {})).toEqual([])
  expect(faultsOfExtras(good, all, list)).toEqual([])
  const timer = '\n## ubc-timer\nShows the time. Do not use it for a date.\n\n```html\n<ubc-timer></ubc-timer>\n```\n'
  expect(faultsOfExtras(good + timer, [...all, element('ubc-timer')], { ...list, 'ubc-timer': 'timer' })).toEqual([])
})

/** What is wrong, the text, the list of src/extras.ts, and what the only fault says: what to write, and where. */
const wrong: [string, string, Record<string, string>, RegExp][] = [
  [
    'an extra with no section',
    '# Extras\n',
    list,
    /no section "## arts-pick".*pages\/EXTRAS\.md, then run `npm run docs`/,
  ],
  [
    'a section with no extra',
    good.replace('## arts-pick', '## arts-old\nOld.\n\n## arts-pick'),
    list,
    /section "## arts-old", and src\/extras\.ts has no such extra/,
  ],
  [
    'a setting that the section does not name',
    good.replace('`unit`: what', 'What'),
    list,
    /does not name unit\. .*pages\/EXTRAS\.md/,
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
    /does not have size\. .*pages\/EXTRAS\.md/,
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
    good.replace('Opening words.', 'Set --arts-pick-size.'),
    list,
    /names --arts-pick-size, and/,
  ],
  [
    'a section that is too long',
    good + 'More words. '.repeat(70),
    list,
    /the section has \d{4} characters, and 1000 is the most\. Move words to pages\/arts-pick\.html/,
  ],
  ['a section with no example', good.replaceAll('```', ''), list, /there is no example.*pages\/EXTRAS\.md/],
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
    // The tag of a section with no extra is also a name that does not exist.
    const faults = faultsOfExtras(text, all, extras)
    expect(
      faults.some((fault) => says.test(fault)),
      faults.join('\n'),
    ).toBe(true)
    expect(faults.length).toBeLessThanOrEqual(what === 'a section with no extra' ? 2 : 1)
  })

test('names of HTML are right, and `ubc-refit` is for the stage and not for an app', () => {
  const more = good.replace(
    '- `lines`',
    '- Put a `figure` with a `figcaption` and a `picture` in it, and write `aria-label` and `tabindex` on it.\n- `lines`',
  )
  const refits = { ...pick, events: [...pick.events, { name: 'ubc-refit', type: { text: 'CustomEvent<null>' } }] }
  expect(faultsOfExtras(more, [all[0]!, refits], list)).toEqual([])
})

test('SKILL.md names each extra of ours, and says nothing of extras when there is none', () => {
  const both = { 'ubc-timer': 'timer', 'ubc-upload': 'upload', 'arts-pick': 'pick' }
  expect(faultsOfSkill('A timer: `ubc-timer`. A file: `ubc-upload`. `EXTRAS.md` has more.', both)).toEqual([])
  expect(faultsOfSkill('A chart.', { 'arts-pick': 'pick' })).toEqual([])
  expect(faultsOfSkill('`EXTRAS.md` has more.', {})).toEqual([expect.stringContaining('Remove that')])
  expect(faultsOfSkill('A timer: `ubc-timers`. A file: `ubc-upload`. `EXTRAS.md` has more.', both)).toEqual([
    expect.stringContaining('does not name ubc-timer. Write in SKILL.md'),
  ])
  expect(faultsOfSkill('`ubc-timer`, `ubc-upload`', both)).toEqual([expect.stringContaining('must name EXTRAS.md')])
})

test('a pattern is a section with no element: it is there, short, and has an example', () => {
  const join = '\n## Join code\nA room joins.\n\n```html\n<p class="join">KMPT</p>\n```\n'
  const faults = (text: string, names = ['Join code']) => faultsOfExtras(text, all, list, [], names)
  expect(faults(good + join)).toEqual([])
  expect(faults(good)).toEqual([expect.stringContaining('no section "## Join code"')])
  expect(faults(good + join, [])).toEqual([expect.stringContaining('goes into `patterns` in tests/guides.ts')])
  expect(faults(good + join.replaceAll('```', ''))).toEqual([expect.stringContaining('there is no example')])
  expect(faults(`${good}${join}${'More words. '.repeat(90)}`)).toEqual([expect.stringContaining('1000 is the most')])
})

test('EXTRAS.md as a whole has a limit', () => {
  expect(faultsOfExtras(`${'Word. '.repeat(4000)}\n${good}`, all, list)).toEqual([
    expect.stringContaining('24000 is the most'),
  ])
})

test('a tag of the wrong shape is a fault', () => {
  const [fault] = faultsOfExtras('', [{ ...pick, tagName: 'artspick' }], { artspick: 'pick' })
  expect(fault).toContain('"artspick" is not a tag')
})
