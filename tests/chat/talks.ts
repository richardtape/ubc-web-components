// The conversations of the examples, and the pages that a server writes with them. `node tests/chat/talks.ts` writes the pages again.
import { writeFileSync } from 'node:fs'
import type { Source } from '../../src/source.ts'
import { turnsToHtml, type Turn } from '../../src/turns.ts'

const week3 = (...places: number[]): Source => ({
  id: 'week3',
  title: 'Week 3 notes: Ice and light',
  by: 'Dr. Lee',
  known: true,
  places: [
    { page: '14', quote: 'Fresh snow reflects 80 to 90% of the light that reaches it.', checked: true },
    { page: '15', quote: 'Open water reflects about 6% of sunlight, and takes in the rest.', checked: true },
    { page: '17' },
  ].filter((_, n) => places.includes(n + 1)),
})
const tutor = { from: 'model', by: 'Climate tutor' } as const

export const ice: Turn[] = [
  { id: 'm1', from: 'me', text: 'Why does losing sea ice make the Arctic warm faster?' },
  {
    id: 'm2',
    ...tutor,
    sources: [
      week3(1, 2),
      {
        id: 'reading4',
        title: 'Reading 4: Loops in the climate',
        by: 'Mei Tanaka and Sam Okafor',
        known: true,
        places: [{ page: '2 to 3' }],
      },
      {
        id: 'rantanen2022',
        title: 'The Arctic has warmed nearly four times faster than the globe since 1979',
        by: 'Mika Rantanen and others, 2022',
      },
    ],
    text: `Ice is bright and the sea is dark. That difference starts a loop, and the loop has a name: the **ice-albedo feedback**. *Albedo* is the share of sunlight that a surface sends back.

It goes round like this:

1. Warm air melts some of the sea ice.
2. Dark water opens where the bright ice was.
3. The water takes in sunlight that the ice sent back.
4. The water warms, and more ice melts.

The numbers show how large the difference is.[^week3][^week3:2]

| Surface | Sunlight sent back |
|---|---|
| Fresh snow on ice | 80 to 90% |
| Bare sea ice | 50 to 70% |
| Open sea | about 6% |

The loop needs sunlight. So it is strong in early summer, and weak in the dark winter.[^reading4] It is not the only reason that the Arctic warms fast. Since 1979 the Arctic has warmed nearly four times faster than the world as a whole.[^rantanen2022]`,
  },
  { id: 'm3', from: 'me', text: 'So is it the same as the greenhouse effect?' },
  {
    id: 'm4',
    ...tutor,
    sources: [week3(3)],
    text: `No. The greenhouse effect is about heat on its way **out**: some gases hold it back. The ice-albedo feedback is about sunlight on its way **in**: a darker surface keeps more of it.

They work together. Greenhouse gases start the warming, and the lost ice adds to it.[^week3]`,
  },
]
const wrong: Turn[] = [
  { id: 'm1', from: 'me', text: 'What is albedo?' },
  {
    id: 'm2',
    ...tutor,
    state: 'stopped',
    text: 'Albedo is the share of sunlight that a surface sends back. Fresh snow has a high albedo, and',
  },
  { id: 'm3', from: 'me', text: 'How much light does old ice send back?' },
  {
    id: 'm4',
    ...tutor,
    state: 'cut',
    text: 'Bare sea ice sends back about 50 to 70% of the light. In summer, ponds of meltwater lie on the ice. They are darker, so',
  },
  { id: 'm5', from: 'me', text: 'Does soot on the snow change it?' },
  { id: 'm6', ...tutor, state: 'failed', text: '' },
]
const bell: Turn[] = (
  [
    ['me', 'Good morning, Mr. Bell. I’m Sam, a student nurse. What brought you in today?'],
    ['model', 'My breathing. I get to the top of the stairs and I have to sit down. My daughter made me come.'],
    ['me', 'When did that start?'],
    ['model', 'Last week, maybe. No, before that. On Sunday I slept in my chair, because I couldn’t lie flat.'],
    ['me', 'Are you taking your medicines as usual?'],
    ['model', 'Most of them. I stopped the water pill. It had me up all night, and I was tired of it.'],
    ['me', 'I understand. What time of day did you take it?'],
    ['model', 'After supper. Nobody ever told me when.'],
  ] as const
).map(([from, text], n) => ({ id: `m${n + 1}`, from, text, ...(from === 'model' && { by: 'Harold Bell' }) }))
export const street: Turn[] = [
  { id: 'm1', from: 'person', by: 'Priya', text: 'My block has a hundred windows. At night nobody looks out of them.' },
  {
    id: 'm2',
    from: 'person',
    by: 'Tomás',
    text: 'I don’t think she only means windows. She wants shops, and people who stay late. My street has neither after six.',
  },
  { id: 'm3', from: 'me', text: 'So is it the people, or the shops that bring them?' },
  {
    id: 'm4',
    from: 'person',
    by: 'Aisha',
    text: 'The shops. My aunt has a corner store in Surrey. She knows which child belongs to whom.',
  },
  {
    id: 'm5',
    from: 'model',
    by: 'Discussion guide',
    text: 'Tomás and Aisha both name people with a reason to be there. Who is missing from that picture? Think of someone who is watched, but not looked after.',
  },
  {
    id: 'm6',
    from: 'person',
    by: 'Priya',
    text: 'My cousin, when he waits for the bus. People look at him as if he doesn’t belong.',
  },
  {
    id: 'm7',
    from: 'person',
    by: 'Tomás',
    text: 'That’s the part she leaves out. Being seen is not the same as being safe.',
  },
]

type Page = {
  app: string
  title: string
  about: string
  label?: string
  settings?: string
  turns?: Turn[]
  note?: string
  starters?: string[]
  script?: string
  by?: string
}
const climate = {
  app: 'Climate course',
  title: 'Questions about climate',
  about: 'Ask about weeks 1 to 4. The tutor answers from the course notes.',
  label: 'Your question',
  by: 'Climate tutor',
  note: 'Climate tutor is an AI, and AI can be wrong. Check what matters. Dr. Lee can read this conversation.',
}
const nurse = { app: 'Nursing practice', title: 'Interview with Harold Bell', by: 'Harold Bell' }
const pages: Record<string, Page> = {
  smallest: {
    ...climate,
    starters: ['What is albedo?', 'Why does sea ice matter so much?', 'Ask me three questions about week 3'],
  },
  tutor: { ...climate, turns: ice },
  study: { ...climate, turns: ice, settings: 'layout="study"' },
  'role-play': {
    ...nurse,
    about: 'He is 68. His daughter brought him in this morning. Find out why, and what changed at home.',
    label: 'What you say',
    note: 'AI can be wrong. Check what matters. Harold Bell is not a real person. Dr. Osei can read this talk.',
    turns: bell,
    settings: 'layout="facing"',
  },
  seminar: {
    app: 'Planning 211',
    title: 'Eyes on the street',
    about: 'Jane Jacobs says that a safe street has people who watch it. Is that true of your street?',
    label: 'What you think',
    note: 'The guide is an AI, and AI can be wrong. Check what matters. Your group and Dr. Roy can read this.',
    turns: street.slice(0, 5),
    settings: 'layout="round"',
    script: 'seminar.js',
  },
  finished: {
    ...nurse,
    about: 'Your talk of 14 January. In class, use the numbers: “What would you ask after line 6?”',
    turns: bell,
    script: '',
  },
  problems: { ...climate, turns: wrong },
}

const safe = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`)
/** A whole page, as a server writes it. */
export function pageOf(name: string): string {
  const { app, title, about, label, settings, turns = [], note, starters, script = 'ask.js', by } = pages[name]!
  const action = name === 'seminar' ? '/messages' : '/chat'
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${safe(title)}, ${safe(app)}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>${script && `\n  <script type="module" src="${script}"></script>`}
</head>
<body>
<ubc-app name="${safe(app)}" person="Sam Rivera">
<ubc-chat name="${safe(title)}"${by ? ` by="${safe(by)}"` : ''}${settings ? ` ${settings}` : ''}>
<div slot="top">
<h1>${safe(title)}</h1>
<p>${safe(about)}</p>
</div>
${turns.length ? `${turnsToHtml(turns)}\n` : ''}${
  starters
    ? `<form slot="starters" method="post" action="${action}">
<p>Press a question to start, or write your own.</p>
${starters.map((each) => `<button name="message" value="${safe(each)}" class="quiet">${safe(each)}</button>`).join('\n')}
</form>
`
    : ''
}${
  label
    ? `<form slot="box" method="post" action="${action}">
<ubc-writing name="message" keep="chat">
<label for="message">${label}</label>
<textarea id="message" name="message" rows="1" autocomplete="off" required></textarea>
</ubc-writing>
<button>Send</button>
</form>
<span slot="note">${safe(note!)}</span>
`
    : ''
}</ubc-chat>
</ubc-app>
</body>
</html>
`
}
export const names = Object.keys(pages)

if (import.meta.main) {
  for (const name of names) writeFileSync(new URL(`../../examples/chat/${name}.html`, import.meta.url), pageOf(name))
  writeFileSync(new URL('../../examples/chat/turns.json', import.meta.url), `${JSON.stringify(street, null, 2)}\n`)
}
