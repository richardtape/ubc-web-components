import { spawn } from 'node:child_process'
import { request as ask } from 'node:http'
import { expect, test } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import { makeQuiz } from '../examples/question/server.js'
import { startClass, type Route } from './class-server.ts'

// The rules of examples/question/server.js. Only one test here opens a page.
test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

/** What each line, blank and number needs. The key is the words that a person sees. */
const right: Record<string, string> = {
  Evaporation: '1',
  Condensation: '2',
  Precipitation: '3',
  Runoff: '4',
  Ribosome: 'Builds proteins',
  Nucleus: 'Stores the DNA',
  Chloroplast: 'Captures light',
  Mitochondrion: 'Releases energy from sugar',
  'Blank 1 of 2': 'less',
  'Blank 2 of 2': 'rises',
  'Your number': '3.2',
  Unit: 'km',
}
const order = ['Evaporation', 'Condensation', 'Precipitation', 'Runoff']
const lines = ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion']
/** Words that only a person who sent an answer can see. */
const secret =
  /data-mark|data-answer|data-explains|Its place is|The answer is|lysosome|vapour, becomes|coffee to tea|320\s000/

type Field = { name: string; words: string; values: string[] }
/** The fields of a page, as a person sees them. */
function fieldsOf(html: string): Field[] {
  return [
    ...html.matchAll(
      /(?:<label for="([^"]+)">([^<]*)<\/label>\s*)?<(select|input)\b([^>]*)>((?:<option.*?<\/option>)*)/g,
    ),
  ].map(([, id, label, , attributes, options]) => {
    const name = /\sname="([^"]*)"/.exec(attributes!)![1]!
    if (id !== undefined) expect(id, 'the label is for this field').toBe(name)
    return {
      name,
      words: label ?? /aria-label="([^"]*)"/.exec(attributes!)![1]!,
      values: [...options!.matchAll(/<option(?: value="([^"]*)")?[^>]*>([^<]*)/g)]
        .map(([, value, words]) => value ?? words!)
        .filter(Boolean),
    }
  })
}

type Options = { questions?: object[]; endsAt?: number | string | Date; now?: () => number; timeZone?: string }
async function start(options: Options = {}) {
  const quiz = makeQuiz(options)
  const route: Route = ({ request, response, person }) => quiz.answer(request, response, person)
  const server = await startClass({ routes: { 'GET /quiz': route, 'POST /quiz': route } })
  const headers = (person: string) => ({
    'sec-fetch-site': 'same-origin',
    ...(person && { cookie: `person=${person}` }),
  })
  const page = async (person = 'ada') => (await fetch(`${server.url}/quiz`, { headers: headers(person) })).text()
  const send = async (fields: string[][], person = 'ada', more: Record<string, string> = {}) => {
    const answer = await fetch(`${server.url}/quiz`, {
      method: 'POST',
      redirect: 'manual',
      headers: { ...headers(person), ...more },
      body: new URLSearchParams(fields),
    })
    return { status: answer.status, location: answer.headers.get('location'), html: await answer.text() }
  }
  /** The right answers of this person, with some of them changed, by the words on the page. */
  const answers = async (person = 'ada', changes: Record<string, string> = {}) =>
    fieldsOf(await page(person)).map(({ name, words }) => [name, changes[words] ?? right[words]!])
  return { ...server, headers, page, send, answers }
}
type Server = Awaited<ReturnType<typeof start>>
const withServer =
  (run: (server: Server) => Promise<void>, options = {}) =>
  async () => {
    const server = await start(options)
    try {
      await run(server)
    } finally {
      await server.close()
    }
  }

test(
  'the server never sends the right answer before the question is sent',
  withServer(async (server) => {
    const names = new Map<string, Set<string>>()
    const fixed = new Set<string>()
    for (let i = 0; i < 300; i++) {
      const html = await server.page(`person-${i}`)
      expect(html).not.toMatch(secret)
      const fields = fieldsOf(html)
      expect(fields.map(({ words }) => words).sort()).toEqual(Object.keys(right).sort())
      const rows = fields.filter(({ words }) => lines.includes(words))
      for (const { values } of rows) expect(values, 'each line has the same partners').toEqual(rows[0]!.values)
      for (const { words, values, name } of fields) {
        if (order.includes(words)) expect(values).toEqual(['1', '2', '3', '4'])
        if (order.includes(words) || lines.includes(words)) names.set(words, (names.get(words) ?? new Set()).add(name))
      }
      fixed.add(JSON.stringify(fields.filter(({ words }) => !order.includes(words) && !lines.includes(words))))
    }
    // The name of a line is new for each person. So two people who compare learn nothing, and an old page never fills the wrong line.
    for (const [words, all] of names) expect(all.size, words).toBe(300)
    expect(fixed.size, 'the blanks and the number are the same for everyone').toBe(1)
  }),
)

test(
  'each order is as likely as the others, and nothing in the page goes with the right answer',
  withServer(async (server) => {
    test.slow()
    const draws = 2400
    const count = (all: Map<string, number>, key: string) => all.set(key, (all.get(key) ?? 0) + 1)
    const shown = new Map<string, number>(),
      byName = new Map<string, number>(),
      partner = new Map<string, number>(),
      partnerByName = new Map<string, number>()
    let beside = 0
    const sorted = (fields: Field[]) => fields.toSorted((a, b) => (a.name < b.name ? -1 : 1))
    for (let i = 0; i < draws; i++) {
      const fields = fieldsOf(await server.page(`person-${i}`))
      const steps = fields.filter(({ words }) => order.includes(words)),
        rows = fields.filter(({ words }) => lines.includes(words))
      count(shown, steps.map(({ words }) => words).join())
      count(
        byName,
        sorted(steps)
          .map(({ words }) => words)
          .join(),
      )
      for (const [at, { words, values }] of rows.entries()) {
        count(partner, `${words} ${values.indexOf(right[words]!)}`)
        if (values[at] === right[words]) beside++
      }
      for (const [at, { words, values }] of sorted(rows).entries())
        count(partnerByName, `${at} ${values.indexOf(right[words]!)}`)
    }
    // More than 5 standard deviations on each side, so a fair shuffle does not fail by chance.
    const isEven = (all: Map<string, number>, kinds: number, total: number, what: string) => {
      expect(all.size, what).toBe(kinds)
      const mean = total / kinds,
        room = 5.5 * Math.sqrt(mean)
      for (const [key, times] of all)
        expect(Math.abs(times - mean), `${what}: ${key} came ${times} times`).toBeLessThan(room)
    }
    isEven(shown, 24, draws, 'the order of the lines, also the right one')
    isEven(byName, 24, draws, 'the lines in the order of their names')
    isEven(partner, 20, draws * 4, 'the place of the right partner in the list')
    isEven(partnerByName, 20, draws * 4, 'the same, by the name of the line')
    expect(Math.abs(beside - (draws * 4) / 5), 'a line beside its partner').toBeLessThan(
      5.5 * Math.sqrt((draws * 4) / 5),
    )
  }),
)

test(
  'a right answer goes to a page with its marks, and the page opens again after the post',
  withServer(async (server) => {
    expect(await server.send(await server.answers())).toMatchObject({ status: 303, location: '/quiz' })
    const html = await server.page()
    expect(html.match(/<fieldset disabled>/g)).toHaveLength(4)
    expect(html.match(/<small data-mark="right">/g)).toHaveLength(12)
    expect(html).not.toMatch(/data-answer|data-mark="(?:wrong|partly)"/)
    expect(html).toContain('data-explains="question"')
    expect(html).not.toContain('<form')
  }),
)

test(
  'a wrong part has the right answer beside it, and the question is partly right',
  withServer(async (server) => {
    await server.send(
      await server.answers('ada', {
        Precipitation: '4',
        Runoff: '3',
        Ribosome: 'Breaks down waste',
        'Blank 2 of 2': 'falls',
        Unit: 'm',
      }),
    )
    const html = await server.page()
    expect(html.match(/<p data-mark="partly">[^<]*/g)!.map((words) => words.split('>')[1])).toEqual([
      'Partly right. 2 of 4 lines are right.',
      'Partly right. 3 of 4 lines are right.',
      'Partly right. 1 of 2 blanks is right.',
      'Partly right. 1 of 2 parts is right.',
    ])
    expect(
      [...html.matchAll(/<small data-answer="([^"]*)">([^<]*)/g)]
        .map(([, value, words]) => `${value}: ${words}`)
        .sort(),
    ).toEqual([
      '3: Its place is 3.',
      '4: Its place is 4.',
      'Builds proteins: The answer is Builds proteins.',
      'km: The answer is km.',
      'rises: The answer is rises.',
    ])
  }),
)

test('a number is right as people write it, and near is right too', async () => {
  for (const [typed, isRight] of [
    ['3.2', true],
    ['3,2', true],
    ['0.32 x 10^1', true],
    ['32e-1', true],
    ['3.21', true],
    ['3.4', false],
    ['-3.2', false],
    ['0', false],
  ] as const) {
    const server = await start()
    try {
      expect((await server.send(await server.answers('ada', { 'Your number': typed }))).status, typed).toBe(303)
      const html = await server.page()
      expect(/<input[^>]*>\s*<small data-mark="(\w+)"/.exec(html)![1], typed).toBe(isRight ? 'right' : 'wrong')
      expect(html, 'the page never changes what a person typed').toContain(`value="${typed}"`)
    } finally {
      await server.close()
    }
  }
})

test(
  'the server refuses a value that it did not offer, two lines with one place, and a second answer',
  withServer(async (server) => {
    const refused = async (fields: string[][], status: number, words: string | RegExp) => {
      const answer = await server.send(fields)
      expect(answer.status).toBe(status)
      expect(answer.html).toMatch(words)
      expect(answer.html, 'a refusal tells nothing').not.toMatch(secret)
      expect(await server.page(), 'and nothing is sent').toContain('<form')
    }
    const all = await server.answers()
    await refused(
      await server.answers('ada', { Runoff: '5' }),
      400,
      'Your answers did not arrive, because the page was old',
    )
    await refused(
      await server.answers('ada', { Ribosome: 'Makes tea' }),
      400,
      'Your answers did not arrive, because the page was old',
    )
    await refused(
      await server.answers('ada', { Unit: 'miles' }),
      400,
      'Your answers did not arrive, because the page was old',
    )
    await refused([...all, all[0]!], 400, 'Your answers did not arrive, because the page was old') // one field twice
    await refused([...all, ['isRight', 'yes']], 400, 'Your answers did not arrive, because the page was old')
    await refused(await server.answers('bo'), 400, 'Your answers did not arrive, because the page was old') // the page of another person
    await refused(await server.answers('ada', { Runoff: '1' }), 422, 'Two lines have place 1.')
    await refused(
      await server.answers('ada', { Nucleus: 'Builds proteins' }),
      422,
      'You chose “Builds proteins” for two lines. Choose another for one of them.',
    )
    await refused(
      await server.answers('ada', { Runoff: '', Condensation: '' }),
      422,
      'Put all 4 lines in order. 2 are left.',
    )
    await refused(await server.answers('ada', { Nucleus: '' }), 422, 'Choose an answer for each line. 1 is left.')
    await refused(await server.answers('ada', { 'Blank 1 of 2': '' }), 422, 'Fill each blank. 1 is left.')
    await refused(await server.answers('ada', { 'Your number': ' ' }), 422, 'Write a number.')
    await refused(await server.answers('ada', { Unit: '' }), 422, 'Choose a unit.')
    for (const [typed, words] of [
      ['3,200', '3200 or 3.2'],
      ['12,500', '12500 or 12.5'],
      ['1,000', '1000 or 1'],
      ['-3,142', '-3142 or -3.142'],
      ['1,602 × 10⁻¹⁹', '1602 × 10⁻¹⁹ or 1.602 × 10⁻¹⁹'],
      ['3,200e3', '3200e3 or 3.2e3'],
    ])
      await refused(
        await server.answers('ada', { 'Your number': typed! }),
        422,
        `Do you mean ${words}? Write it without a comma.`,
      )
    await refused(await server.answers('ada', { 'Your number': '3.2 km' }), 422, 'Write only the number.')
    await refused(all.slice(1), 422, 'is left') // a field that did not come is a part with no answer

    expect((await server.send(await server.answers('ada', { Runoff: '3', Precipitation: '4' }))).status).toBe(303)
    const second = await server.send(all)
    expect(second.status).toBe(409)
    expect(second.html).toContain('You already sent your answers.')
    expect(await server.page(), 'the first answer stays').toContain('2 of 4 lines are right')
  }),
)

test(
  'a refused form keeps what the person wrote, as words',
  withServer(async (server) => {
    const { html } = await server.send(
      await server.answers('ada', { Runoff: '', 'Your number': '"><img src=x onerror=alert(1)>' }),
    )
    expect(html).not.toContain('<img')
    expect(html).toContain('value="&#34;&#62;&#60;img src=x onerror=alert(1)&#62;"')
    expect(html.match(/ selected/g)).toHaveLength(10)
    expect(fieldsOf(html), 'the order stays').toEqual(fieldsOf(await server.page()))
  }),
)

test(
  'a post with no person, from another site, or with too many bytes changes nothing',
  withServer(async (server) => {
    const all = await server.answers()
    expect((await server.send(all, '')).status).toBe(401)
    expect((await server.send(all, 'ada', { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
    for (const size of [30_000, 1_000_000]) {
      const long = await server.send([...all, ['x', 'x'.repeat(size)]])
      expect(long.status, `${size} bytes`).toBe(413)
      expect(long.html, 'the person gets the page').toContain('This is too long')
    }
    expect(await server.page()).toContain('<form')
  }),
)

test(
  'two people get their own order, and see only their own answer',
  withServer(async (server) => {
    const [ada, bo] = [await server.page('ada'), await server.page('bo')]
    expect(await server.page('ada'), 'a reload keeps the order').toBe(ada)
    expect(fieldsOf(ada).slice(0, 4)).not.toEqual(fieldsOf(bo).slice(0, 4))
    await server.send(await server.answers('ada', { 'Your number': '77.7' }), 'ada')
    expect(await server.page('ada')).toContain('77.7')
    expect(await server.page('bo'), 'the page of Bo is as before').toBe(bo)
  }),
)

test('in an exam nobody sees a result before its end, and nobody sends after it', async () => {
  const ends = Date.parse('2027-04-12T22:00:00Z')
  let time = ends - 60_000
  const server = await start({ endsAt: ends, now: () => time })
  try {
    await server.send(await server.answers('ada', { Runoff: '3', Precipitation: '4', 'Your number': '77.7' }))
    // Bo wrote something and forgot a part. Cy only opened the page.
    expect((await server.send(await server.answers('bo', { Unit: '', 'Your number': '55.5' }), 'bo')).status).toBe(422)
    const [late, cy] = [await server.answers('bo', { 'Your number': '66.6' }), await server.answers('cy')]
    time = ends - 1
    const html = await server.page()
    expect(html).toContain('We have your answers')
    expect(html).toContain('value="77.7"')
    expect(html).not.toMatch(secret)
    expect(html).not.toMatch(/\bright\b|\bwrong\b/i)
    expect((await server.send(await server.answers())).html, 'a second try tells nothing').not.toMatch(secret)

    time = ends
    expect(await server.page()).toContain('data-mark="partly"')
    for (const [person, fields] of [
      ['bo', late],
      ['cy', cy],
    ] as const) {
      const answer = await server.send(fields, person)
      expect(answer.status, person).toBe(409)
      expect(answer.html).toContain(
        'The exam is closed. Your answers came too late, and they were not sent. This page shows what you wrote.',
      )
      expect(answer.html, 'the words of this post').toContain(person === 'bo' ? 'value="66.6"' : 'value="3.2"')
      expect(answer.html.match(/ selected/g)).toHaveLength(11)
      for (const page of [answer.html, await server.page(person)]) {
        expect(page).toContain('You did not send your answers')
        expect(page).not.toMatch(/<form|data-mark="|<fieldset>/)
        expect(page).not.toMatch(secret)
      }
    }
    expect(await server.page('bo'), 'what Bo wrote is there, and the late post changed nothing').toContain(
      'value="55.5"',
    )
    const stranger = await server.send(late, 'new')
    expect(stranger.html, 'the page of another person: nothing of it shows').toContain(
      'The exam is closed. Your answers came too late, and they were not sent.',
    )
    expect(stranger.html).not.toMatch(/what you wrote|66\.6/)
    expect((await server.send(await server.answers())).html, 'Ada sent in time').toContain(
      'The exam is closed. You sent your answers before.',
    )
  } finally {
    await server.close()
  }
})

test('an open exam says that it is one, and when it ends, on the clock of the class', async () => {
  const endsAt = '2027-04-12T22:00:00Z',
    now = () => Date.parse('2027-04-12T20:00:00Z')
  for (const [timeZone, words] of [
    [undefined, 'Monday, April 12 at 3:00 pm, Vancouver time'],
    ['America/St_Johns', 'Monday, April 12 at 7:30 pm, St Johns time'],
    ['Asia/Tokyo', 'Tuesday, April 13 at 7:00 am, Tokyo time'],
  ] as const) {
    const server = await start({ endsAt, now, ...(timeZone && { timeZone }) })
    try {
      expect(await server.page()).toContain(
        `<p>This is an exam. It ends on <time datetime="2027-04-12T22:00:00.000Z">${words}</time>. Send your answers before that.</p>`,
      )
    } finally {
      await server.close()
    }
  }
  const practice = await start()
  try {
    expect(await practice.page()).not.toContain('exam')
  } finally {
    await practice.close()
  }
})

test('a post that starts before the end and arrives after it is late', async () => {
  let time = 0
  const server = await start({ endsAt: 1000, now: () => time })
  try {
    const body = new URLSearchParams(await server.answers()).toString()
    const { hostname, port } = new URL(server.url)
    const status = await new Promise<number>((done, fail) => {
      const post = ask(
        {
          hostname,
          port,
          path: '/quiz',
          method: 'POST',
          headers: { ...server.headers('ada'), 'content-length': body.length },
        },
        (response) => {
          response.resume()
          done(response.statusCode!)
        },
      )
      post.on('error', fail).write(body.slice(0, -5))
      setTimeout(() => {
        time = 1000
        post.end(body.slice(-5))
      }, 100)
    })
    expect(status).toBe(409)
  } finally {
    await server.close()
  }
})

test('an end that is not a full time stops the server at its start', () => {
  for (const endsAt of [
    '',
    'soon',
    '2027-04-12',
    '2027-04-12T15:00',
    '2027-02-30T15:00Z',
    '2027-04-12T25:00Z',
    null,
    true,
    {},
    Number.NaN,
    Infinity,
  ])
    expect(() => makeQuiz({ endsAt }), String(endsAt)).toThrow('needs a full time with its zone')
  for (const endsAt of ['2027-04-12T15:00:00-07:00', '2028-02-29T23:59Z', '2027-04-12T15:00:00.000Z', new Date(0)])
    expect(() => makeQuiz({ endsAt }), String(endsAt)).not.toThrow()
})

/** Sends these values to a quiz of one question, in the order of its fields, and gives what the server says. */
async function tryOne(question: object, values: string[]) {
  const server = await start({ questions: [{ id: 'q', ask: 'Which?', ...question }] })
  try {
    const open = await server.page()
    const names = fieldsOf(open).map(({ name }) => name)
    const { status, html } = await server.send(names.map((name, i) => [name, values[i]!]))
    return {
      open,
      status,
      html: status === 303 ? await server.page() : html,
      marks:
        status === 303 ? [...(await server.page()).matchAll(/<small data-mark="(\w+)"/g)].map(([, mark]) => mark) : [],
    }
  } finally {
    await server.close()
  }
}

test('a blank for words takes each right answer, and no care for capitals and spaces at the ends', async () => {
  const french = {
    kind: 'blank',
    text: ['Hier, nous ', ' au marché, et j’', ' des pommes.'],
    blanks: [{ right: ['sommes allés', 'sommes allées'] }, { right: 'ai acheté' }],
  }
  const { open } = await tryOne(french, ['', ''])
  expect(open).toContain('<input aria-label="Blank 1 of 2"')
  expect(open, 'a phone shows letters').not.toContain('inputmode')
  expect(open).not.toMatch(/allé|acheté/)
  expect((await tryOne(french, [' Sommes Allées ', 'AI ACHETÉ'])).marks).toEqual(['right', 'right'])
  expect((await tryOne(french, ['sommes alle\u0301s', 'ai acheté'])).marks, 'an accent of its own').toEqual([
    'right',
    'right',
  ])
  const { marks, html } = await tryOne(french, ['avons allé', 'ai acheté'])
  expect(marks).toEqual(['wrong', 'right'])
  expect(html, 'it shows the first right answer').toContain(
    '<small data-answer="sommes allés">The answer is sommes allés.</small>',
  )
})

test('typed words: the kind of apostrophe and more spaces do not count, and a raised digit does', async () => {
  const is = async (right: string, typed: string) =>
    (await tryOne({ kind: 'blank', text: ['', ''], blanks: [{ right }] }, [typed])).marks[0] === 'right'
  for (const typed of ["l'eau", 'l‘eau', 'L’EAU', 'l`eau', 'l\u02bceau'])
    expect(await is('l’eau', typed), typed).toBe(true)
  expect(await is("l'eau", 'l’eau')).toBe(true)
  expect(await is('leau', 'l’eau')).toBe(false)
  for (const typed of ['sommes  allés', 'sommes\u00a0allés', '\tsommes   allés '])
    expect(await is('sommes allés', typed), typed).toBe(true)
  expect(await is('sommes allés', 'sommesallés')).toBe(false)
  for (const [right, typed] of [
    ['10²', '102'],
    ['102', '10²'],
    ['½', '1/2'],
  ] as const)
    expect(await is(right, typed), `${typed} for ${right}`).toBe(false)
  expect(await is('10²', '10²')).toBe(true)
  expect(await is('CO₂', 'co2'), 'keyboards have no lowered digits').toBe(true)
  expect(await is('C6H12O6', 'C₆H₁₂O₆')).toBe(true)
})

test('typed units: the ways to write one power or one dot are the same', async () => {
  const is = async (right: string, typed: string) =>
    (await tryOne({ kind: 'number', units: 'typed', right: [[1, right]] }, ['1', typed])).marks[1] === 'right'
  for (const [right, ...all] of [
    ['m²', 'm2', 'm^2', 'm ^ 2'],
    ['m s⁻¹', 'm s-1', 'm s^-1', 'm s−1', 'm  s⁻¹'],
    ['N·m', 'N⋅m', 'N • m', 'N*m', 'N · m'],
    ['m/s²', 'm/s^2', 'm / s2'],
    ['Ω', '\u2126'],
    ['°C', 'ºC', '˚C', '° C', '℃'],
    ['m/s', 'm∕s', 'm⁄s'],
    ['µm', 'μm'],
  ] as const)
    for (const typed of all) expect(await is(right, typed), `${typed} for ${right}`).toBe(true)
  for (const [right, typed] of [
    ['mW', 'MW'],
    ['m²', 'm3'],
    ['m s⁻¹', 'm s1'],
    ['m s⁻¹', 'ms-1'],
    ['N·m', 'Nm'],
  ] as const)
    expect(await is(right, typed), `${typed} for ${right}`).toBe(false)
})

test('a number at the edge of near is right, and one past it is not', async () => {
  const is = async (question: object, typed: string) =>
    (await tryOne({ kind: 'number', ...question }, [typed])).marks[0] === 'right'
  for (const [typed, isRight] of [
    ['3.232', true],
    ['3.168', true],
    ['3.23201', false],
    ['3.16799', false],
  ] as const)
    expect(await is({ right: 3.2, near: 0.01 }, typed), typed).toBe(isRight)
  for (const [typed, isRight] of [
    ['-3.232', true],
    ['-3.23201', false],
    ['3.2', false],
  ] as const)
    expect(await is({ right: -3.2, near: 0.01 }, typed), typed).toBe(isRight)
  for (const [typed, isRight] of [
    ['4.0097e-19', true],
    ['4.0098e-19', false],
  ] as const)
    expect(await is({ right: '3.97e-19', near: 0.01 }, typed), typed).toBe(isRight)
  for (const [typed, isRight] of [
    ['3.2', true],
    ['3.2000001', false],
    ['3.20', true],
  ] as const)
    expect(await is({ right: 3.2 }, typed), typed).toBe(isRight)
  for (const [typed, isRight] of [
    ['0', true],
    ['0.0000001', false],
  ] as const)
    expect(await is({ right: 0 }, typed), typed).toBe(isRight)
  for (const [typed, isRight] of [
    ['1099511627776', true],
    ['1099511627777', false],
  ] as const)
    expect(await is({ right: 2 ** 40 }, typed), typed).toBe(isRight)
})

test(
  'each true pair of a number and its unit is right',
  withServer(async (server) => {
    const cases = [
      ['3.2', 'km', 'right', 'right'],
      ['3200', 'm', 'right', 'right'],
      ['320000', 'cm', 'right', 'right'],
      ['3.2 x 10^5', 'cm', 'right', 'right'],
      ['3.2', 'm', 'right', 'wrong', 'km'],
      ['3200', 'km', 'right', 'wrong', 'm'], // the number is right, so its own unit is the answer
      ['5', 'm', 'wrong', 'right', '3200'],
      ['5', 'cm', 'wrong', 'right', '320000'], // no number is right, so the unit says which one it should be
    ]
    for (const [i, [number, unit, first, second, answer]] of cases.entries()) {
      const person = `p${i}`
      await server.send(await server.answers(person, { 'Your number': number!, Unit: unit! }), person)
      const html = (await server.page(person)).split('id="path"')[1]!
      expect(
        [...html.matchAll(/<small data-mark="(\w+)"/g)].map(([, mark]) => mark),
        `${number} ${unit}`,
      ).toEqual([first, second])
      expect(/data-answer="([^"]*)"/.exec(html)?.[1], `${number} ${unit}`).toBe(answer)
    }
  }),
)

test('a right answer that nobody can give stops the server at its start, with the question and the value', () => {
  const number = (more: object) => ({ id: 'path', kind: 'number', ask: 'Which?', ...more })
  const blank = (more: object) => ({ id: 'path', kind: 'blank', ask: 'Which?', text: ['', ''], blanks: [more] })
  for (const [question, value] of [
    [number({ right: '12,500' }), '"12,500"'],
    [number({ right: '3 × 10⁸ m' }), '"3 × 10⁸ m"'],
    [number({}), 'undefined'],
    [number({ right: [3, 'five'] }), '"five"'],
    [number({ right: [] }), 'no right answer'],
    [number({ right: 3, near: '1%' }), '"1%"'],
    [number({ right: 3, near: -1 }), '-1'],
    [number({ units: ['m', 'km'], right: [[3, 'miles']] }), '"miles"'],
    [number({ units: ['m', 'km'], right: [['3,200', 'm']] }), '"3,200"'],
    [number({ units: ['m', 'km'], right: 3 }), '3'],
    [number({ units: 'typed', right: [[3, ' ']] }), '" "'],
    [number({ units: 'typed', right: [3, 'J'] }), '3'],
    [number({ right: 0, near: 0.01 }), '0'],
    [number({ units: ['m', 'km'], right: [[0, 'm']], near: 0.01 }), '0'],
    // A browser sends the words of a choice without these spaces, and each value as text. So nobody could send these.
    [blank({ from: ['less ', 'more'], right: 'more' }), '"less "'],
    [blank({ from: ['a  lot', 'more'], right: 'more' }), '"a  lot"'],
    [blank({ from: ['a\nlot', 'more'], right: 'more' }), '"a\\nlot"'],
    [blank({ from: ['', 'more'], right: 'more' }), '""'],
    [blank({ from: [1, 2], right: 2 }), '1'],
    [blank({ from: ['1', '2'], right: 2 }), '2'],
    [number({ units: [' m', 'km'], right: [[3, 'km']] }), '" m"'],
    [number({ units: [], right: [[3, 'km']] }), '"km"'],
    [
      {
        id: 'path',
        kind: 'match',
        ask: 'Which?',
        lines: [
          ['a', 'x'],
          ['b', 'y '],
        ],
      },
      '"y "',
    ],
    [
      {
        id: 'path',
        kind: 'match',
        ask: 'Which?',
        lines: [
          ['a', 'x'],
          ['b', 'y'],
        ],
        others: [3],
      },
      '3',
    ],
    [
      {
        id: 'path',
        kind: 'match',
        ask: 'Which?',
        lines: [
          ['a', 'x'],
          ['b', 'x'],
        ],
      },
      '"x"',
    ], // two lines with one partner, and no `shared`
    [blank({ from: ['less', 'more'], right: 'les' }), '"les"'],
    [blank({ right: '' }), '""'],
    [blank({ right: [null] }), 'null'],
    [blank({ right: [2, 'two'] }), '"two"'],
  ] as const) {
    let said = ''
    try {
      makeQuiz({ questions: [question] })
    } catch (error) {
      said = (error as Error).message
    }
    expect(said, JSON.stringify(question)).toContain('The question "path"')
    expect(said).toContain(value)
  }
  for (const question of [
    blank({ from: ['3\u00a0km', 'more'], right: '3\u00a0km' }),
    {
      id: 'path',
      kind: 'match',
      shared: true,
      ask: 'Which?',
      lines: [
        ['a', 'x'],
        ['b', 'x'],
      ],
    },
  ])
    expect(() => makeQuiz({ questions: [question] })).not.toThrow()
  expect(() => makeQuiz()).not.toThrow()
})

test('a blank can be a number', async () => {
  const burn = { kind: 'blank', text: ['', ' H₂ + ', ' O₂'], blanks: [{ right: 2 }, { right: 1.5, near: 0.01 }] }
  expect((await tryOne(burn, ['2,0', '15e-1'])).marks).toEqual(['right', 'right'])
  expect((await tryOne(burn, ['3', '1.51'])).marks).toEqual(['wrong', 'right'])
  const refused = await tryOne(burn, ['two', '1'])
  expect(refused.status).toBe(422)
  expect(refused.html).toContain('Blank 1 of 2: Write only the number.')
  expect(refused.open.match(/inputmode="decimal"/g)).toHaveLength(2)
})

test('the unit of a number is given, chosen or typed', async () => {
  const given = await tryOne({ kind: 'number', right: 19.6, near: 0.03, unit: 'm/s' }, ['9.8'])
  expect(given.open).toMatch(/<input aria-label="Your number, in m\/s"[^>]*>\u00a0m\/s/)
  expect(given.marks).toEqual(['wrong'])
  expect(given.html).toContain('The answer is 19.6\u00a0m/s.')
  expect((await tryOne({ kind: 'number', right: 19.6, near: 0.03, unit: 'm/s' }, ['20'])).marks).toEqual(['right'])
  expect((await tryOne({ kind: 'number', right: [[3.2, 'km']], units: ['m', 'km'] }, ['3.2', 'm'])).marks).toEqual([
    'right',
    'wrong',
  ])

  const photon = {
    kind: 'number',
    right: [
      ['3.97\u00a0×\u00a010⁻¹⁹', 'J'],
      ['3.97\u00a0×\u00a010⁻¹⁹', 'joules'],
    ],
    near: 0.01,
    units: 'typed',
  }
  expect((await tryOne(photon, ['3.97 × 10⁻¹⁹', ' J '])).marks).toEqual(['right', 'right'])
  expect((await tryOne(photon, ['3.97e-19', 'joules'])).marks).toEqual(['right', 'right'])
  expect((await tryOne(photon, ['3.97e-19', 'j'])).marks, 'in a unit a capital counts: mW is not MW').toEqual([
    'right',
    'wrong',
  ])
  const wrong = await tryOne(photon, ['1', 'W'])
  expect(wrong.html).toContain('The answer is 3.97\u00a0×\u00a010⁻¹⁹.')
  expect(wrong.open, 'the keys of a phone must have e and ×').not.toContain('inputmode')
  expect((await tryOne(photon, ['1', ''])).html).toContain('Write the unit.')
  expect((await tryOne({ kind: 'number', right: 7 }, ['7'])).marks, 'a number with no unit').toEqual(['right'])
})

test('a quiz of one question says so', async () => {
  const { open } = await tryOne({ kind: 'number', right: 7 }, ['7'])
  expect(open).toContain('Answer the question. You can send it once.')
  expect(open).toContain('<button>Send answer</button>')
  expect(open).not.toContain('questions')
})

test(
  'no number of a question is alone at the end of a line',
  withServer(async (server) => {
    await server.send(await server.answers('ada', { 'Your number': '1' }))
    for (const html of [await server.page('bo'), await server.page()])
      expect(html.replace(/<[^>]*>/g, '|')).not.toMatch(/\d (?:cm|m|km|000)\b|[:×=] \d/)
  }),
)

test('a question can have two lines', async () => {
  const quiz = makeQuiz({ questions: [{ id: 'two', kind: 'order', ask: 'Which is first?', lines: ['a', 'b'] }] })
  const orders = new Set<string>()
  const server = await startClass({
    routes: { 'GET /quiz': ({ request, response, person }) => quiz.answer(request, response, person) },
  })
  try {
    for (let i = 0; i < 40; i++)
      orders.add(
        fieldsOf(await (await fetch(`${server.url}/quiz`, { headers: { cookie: `person=p${i}` } })).text())
          .map(({ words }) => words)
          .join(),
      )
  } finally {
    await server.close()
  }
  expect([...orders].sort()).toEqual(['a,b', 'b,a'])
})

test('a browser with no script answers, sends, and sees the marks', async ({ browser }) => {
  const server = await start()
  const context = await browser.newContext({ javaScriptEnabled: false })
  try {
    await context.addCookies([{ name: 'person', value: 'ada', url: server.url }])
    const page = await context.newPage()
    await page.goto(`${server.url}/quiz`)
    for (const [words, value] of Object.entries(right)) {
      const field = page.getByLabel(words, { exact: true })
      if (words === 'Your number') await field.fill(value)
      else if (words !== 'Unit') await field.selectOption(value)
    }
    await page.getByRole('button', { name: 'Send answers' }).click()
    await expect(page.getByText('Choose a unit.')).toBeVisible()
    await expect(page.getByLabel('Runoff')).toHaveValue('4')
    await page.getByLabel('Unit').selectOption('km')
    await page.getByRole('button', { name: 'Send answers' }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your results')
    await expect(page.locator('[data-mark="right"]')).toHaveCount(16)
  } finally {
    await context.close()
    await server.close()
  }
})

/** Starts the server as a person does, in a process of its own. `said` is what it writes in its log. */
async function run(args: string[], env: Record<string, string> = {}) {
  const server = spawn(process.execPath, args, {
    env: { ...process.env, PORT: '0', ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const log = { said: '' }
  server.stderr.on('data', (words) => {
    log.said += words
  })
  const url = await new Promise<string>((done, fail) => {
    server.stdout.on('data', (words) => {
      const found = /http:\S+/.exec(String(words))
      if (found) done(found[0])
    })
    server.on('exit', (code) => fail(new Error(`It ended with ${code}: ${log.said}`)))
  })
  const as = (person: string) => ({ cookie: `person=${person}`, 'sec-fetch-site': 'same-origin' })
  const get = (person: string) => fetch(url, { headers: as(person) })
  const send = async (person: string, value: (field: Field) => string) => {
    const fields = fieldsOf(await (await get(person)).text())
    return fetch(url, {
      method: 'POST',
      redirect: 'manual',
      headers: as(person),
      body: new URLSearchParams(fields.map((field) => [field.name, value(field)])),
    })
  }
  return { url, server, log, get, send }
}
const rightOf = ({ words }: Field) => right[words]!

test('no request stops the server, also when the marking of an answer fails', async () => {
  // The right answer goes after the start, as after a mistake in a database. The page can ask it, and only the marking fails.
  const code = `import { serve } from './examples/question/server.js'
    const right = ['ice']
    serve({ questions: [{ id: 'q', kind: 'blank', ask: 'Which?', text: ['It is ', '.'], blanks: [{ right }] }] })
    right[0] = null`
  const { url, server, log, get, send } = await run(['--input-type=module', '-e', code])
  try {
    expect((await send('ada', () => 'ice')).status).toBe(303)
    for (let i = 0; i < 2; i++) {
      const page = await get('ada')
      expect(page.status).toBe(500)
      expect(await page.text()).toContain('We could not do this. Try again.')
    }
    // A second post is refused, and its page would have marks too.
    expect(
      (
        await fetch(url, {
          method: 'POST',
          headers: { cookie: 'person=ada', 'sec-fetch-site': 'same-origin' },
          body: new URLSearchParams({ 'q-1': 'ice' }),
        })
      ).status,
    ).toBe(500)
    // A post that breaks in the middle.
    const { hostname, port } = new URL(url)
    await new Promise<void>((done) => {
      const post = ask({
        hostname,
        port,
        path: '/quiz',
        method: 'POST',
        headers: { cookie: 'person=bo', 'sec-fetch-site': 'same-origin', 'content-length': 900 },
      })
      post
        .on('error', () => {})
        .on('close', () => done())
        .write('q-1=')
      setTimeout(() => post.destroy(), 100)
    })
    const page = await get('bo')
    expect(page.status, 'others go on').toBe(200)
    expect(await page.text()).toContain('<form')
    expect(server.exitCode).toBe(null)
    expect(log.said, 'the log says what failed, and where').toMatch(/TypeError[\s\S]*server\.js/)
    expect(log.said, 'a person who closes the page is no fault').not.toMatch(/ECONNRESET|aborted/)
  } finally {
    server.kill()
  }
})

test('a sign-in that fails stops nothing, and is in the log, also with the code of a broken line', async () => {
  const code = `import { serve } from './examples/question/server.js'
    serve({ async signIn(request) {
      const person = /person=(\\w+)/.exec(request.headers.cookie)[1]
      if (person === 'ada') throw Object.assign(new Error('The database is gone'), { code: 'ECONNRESET' })
      return person
    } })`
  const { server, log, get } = await run(['--input-type=module', '-e', code])
  try {
    const page = await get('ada')
    expect(page.status).toBe(500)
    expect(await page.text()).toContain('We could not do this. Try again.')
    expect((await get('bo')).status).toBe(200)
    expect(server.exitCode).toBe(null)
    expect(log.said).toContain('The database is gone')
  } finally {
    server.kill()
  }
})

test('EXAM_ENDS makes it an exam, and one that is not a time stops the start', async () => {
  const { server, get, send } = await run(['examples/question/server.js'], {
    EXAM_ENDS: new Date(Date.now() + 60 * 60_000).toISOString(),
  })
  try {
    expect((await send('ada', rightOf)).status).toBe(303)
    const html = await (await get('ada')).text()
    expect(html).toContain('We have your answers')
    expect(html).not.toMatch(secret)
  } finally {
    server.kill()
  }
  await expect(run(['examples/question/server.js'], { EXAM_ENDS: 'tomorrow' })).rejects.toThrow(
    'EXAM_ENDS needs a full time with its zone',
  )
  const over = await run(['examples/question/server.js'], { EXAM_ENDS: new Date(Date.now() - 1000).toISOString() })
  try {
    expect((await over.send('ada', rightOf)).status).toBe(409)
  } finally {
    over.server.kill()
  }
})
test('a page that asks keeps its words after a reload, and a page with what a person sent is never stored', async () => {
  let time = Date.parse('2026-10-05T10:00:00-07:00')
  const cacheOf = async (server: Server, person: string, fields?: string[][]) => {
    const answer = await fetch(`${server.url}/quiz`, {
      headers: server.headers(person),
      ...(fields && { method: 'POST', redirect: 'manual' as const, body: new URLSearchParams(fields) }),
    })
    return `${answer.status} ${answer.headers.get('cache-control')}`
  }
  await withServer(async (server) => {
    expect(await cacheOf(server, 'ada')).toBe('200 private, no-cache')
    expect(await cacheOf(server, 'ada', await server.answers('ada', { Runoff: '' })), 'it asks again').toBe(
      '422 private, no-cache',
    )
    const answers = await server.answers()
    expect(await cacheOf(server, 'ada', answers)).toBe('303 private, no-store')
    expect(await cacheOf(server, 'ada'), 'the results').toBe('200 private, no-store')
    expect(await cacheOf(server, 'ada', answers), 'the results, with an error').toBe('409 private, no-store')
    expect(await cacheOf(server, 'ben'), 'a person who did not send yet').toBe('200 private, no-cache')
  })()
  await withServer(
    async (server) => {
      const late = await server.answers('ben')
      await server.send(await server.answers())
      expect(await cacheOf(server, 'ada'), 'the sent answers of an exam').toBe('200 private, no-store')
      expect(await cacheOf(server, 'ben')).toBe('200 private, no-cache')
      time += 3_600_000
      expect(await cacheOf(server, 'ben', late), 'the page shows what came too late').toBe('409 private, no-store')
      expect(await cacheOf(server, 'ada'), 'the results of an exam').toBe('200 private, no-store')
    },
    { endsAt: '2026-10-05T10:30:00-07:00', now: () => time },
  )()
})
test('server.js runs with Node alone, under a strict policy', async () => {
  const server = spawn(process.execPath, ['examples/question/server.js'], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  try {
    const url = await new Promise<string>((done, fail) => {
      server.stdout.on('data', (words) => {
        const found = /http:\S+/.exec(String(words))
        if (found) done(found[0])
      })
      server.on('exit', (code) => fail(new Error(`It ended with ${code}`)))
    })
    const page = await fetch(url)
    expect(page.headers.get('content-security-policy')).toBe(
      "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'",
    )
    expect(page.headers.get('cache-control')).toBe('private, no-cache')
    expect(page.headers.get('set-cookie')).toMatch(/HttpOnly.*SameSite=Lax/i)
    expect(await page.text()).toContain('<ubc-question')
    expect((await fetch(new URL('/ui/theme.css', url))).status).toBe(200)
    expect((await fetch(new URL('/nothing', url))).status).toBe(404)
  } finally {
    server.kill()
  }
})
