import { spawn } from 'node:child_process'
import { expect, test } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import { makeQuiz } from '../examples/question/server.js'
import { startClass, type Route } from './class-server.ts'

// The rules of examples/question/server.js. Only one test here opens a page.
test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

/** What each line, blank and number needs. The key is the words that a person sees. */
const right: Record<string, string> = {
  Evaporation: '1', Condensation: '2', Precipitation: '3', Runoff: '4',
  Ribosome: 'Builds proteins', Nucleus: 'Stores the DNA', Chloroplast: 'Captures light', Mitochondrion: 'Releases energy from sugar',
  'Blank 1 of 2': 'less', 'Blank 2 of 2': 'rises', 'Your number': '3.2', Unit: 'km',
}
const order = ['Evaporation', 'Condensation', 'Precipitation', 'Runoff']
const lines = ['Ribosome', 'Nucleus', 'Chloroplast', 'Mitochondrion']
/** Words that only a person who sent an answer can see. */
const secret = /data-mark|data-answer|data-explains|Its place is|The answer is|lysosome|vapour, becomes|coffee to tea|320 000/

type Field = { name: string; words: string; values: string[] }
/** The fields of a page, as a person sees them. */
function fieldsOf(html: string): Field[] {
  return [...html.matchAll(/(?:<label for="([^"]+)">([^<]*)<\/label>\s*)?<(select|input)\b([^>]*)>((?:<option.*?<\/option>)*)/g)].map(([, id, label, , attributes, options]) => {
    const name = /\sname="([^"]*)"/.exec(attributes!)![1]!
    if (id !== undefined) expect(id, 'the label is for this field').toBe(name)
    return { name, words: label ?? /aria-label="([^"]*)"/.exec(attributes!)![1]!, values: [...options!.matchAll(/<option(?: value="([^"]*)")?[^>]*>([^<]*)/g)].map(([, value, words]) => value ?? words!).filter(Boolean) }
  })
}

async function start(options: { isExam?: () => boolean } = {}) {
  const quiz = makeQuiz(options)
  const route: Route = ({ request, response, person }) => quiz.answer(request, response, person)
  const server = await startClass({ routes: { 'GET /quiz': route, 'POST /quiz': route } })
  const headers = (person: string) => ({ 'sec-fetch-site': 'same-origin', ...(person && { cookie: `person=${person}` }) })
  const page = async (person = 'ada') => (await fetch(`${server.url}/quiz`, { headers: headers(person) })).text()
  const send = async (fields: string[][], person = 'ada', more: Record<string, string> = {}) => {
    const answer = await fetch(`${server.url}/quiz`, { method: 'POST', redirect: 'manual', headers: { ...headers(person), ...more }, body: new URLSearchParams(fields) })
    return { status: answer.status, location: answer.headers.get('location'), html: await answer.text() }
  }
  /** The right answers of this person, with some of them changed, by the words on the page. */
  const answers = async (person = 'ada', changes: Record<string, string> = {}) => fieldsOf(await page(person)).map(({ name, words }) => [name, changes[words] ?? right[words]!])
  return { ...server, headers, page, send, answers }
}
type Server = Awaited<ReturnType<typeof start>>
const withServer = (run: (server: Server) => Promise<void>, options = {}) => async () => {
  const server = await start(options)
  try { await run(server) } finally { await server.close() }
}

test('the server never sends the right answer before the question is sent', withServer(async (server) => {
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
}))

test('each order is as likely as the others, and nothing in the page goes with the right answer', withServer(async (server) => {
  test.slow()
  const draws = 2400
  const count = (all: Map<string, number>, key: string) => all.set(key, (all.get(key) ?? 0) + 1)
  const shown = new Map<string, number>(), byName = new Map<string, number>(), partner = new Map<string, number>(), partnerByName = new Map<string, number>()
  let beside = 0
  const sorted = (fields: Field[]) => fields.toSorted((a, b) => (a.name < b.name ? -1 : 1))
  for (let i = 0; i < draws; i++) {
    const fields = fieldsOf(await server.page(`person-${i}`))
    const steps = fields.filter(({ words }) => order.includes(words)), rows = fields.filter(({ words }) => lines.includes(words))
    count(shown, steps.map(({ words }) => words).join())
    count(byName, sorted(steps).map(({ words }) => words).join())
    for (const [at, { words, values }] of rows.entries()) {
      count(partner, `${words} ${values.indexOf(right[words]!)}`)
      if (values[at] === right[words]) beside++
    }
    for (const [at, { words, values }] of sorted(rows).entries()) count(partnerByName, `${at} ${values.indexOf(right[words]!)}`)
  }
  // More than 5 standard deviations on each side, so a fair shuffle does not fail by chance.
  const isEven = (all: Map<string, number>, kinds: number, total: number, what: string) => {
    expect(all.size, what).toBe(kinds)
    const mean = total / kinds, room = 5.5 * Math.sqrt(mean)
    for (const [key, times] of all) expect(Math.abs(times - mean), `${what}: ${key} came ${times} times`).toBeLessThan(room)
  }
  isEven(shown, 24, draws, 'the order of the lines, also the right one')
  isEven(byName, 24, draws, 'the lines in the order of their names')
  isEven(partner, 20, draws * 4, 'the place of the right partner in the list')
  isEven(partnerByName, 20, draws * 4, 'the same, by the name of the line')
  expect(Math.abs(beside - draws * 4 / 5), 'a line beside its partner').toBeLessThan(5.5 * Math.sqrt(draws * 4 / 5))
}))

test('a right answer goes to a page with its marks, and the page opens again after the post', withServer(async (server) => {
  expect(await server.send(await server.answers())).toMatchObject({ status: 303, location: '/quiz' })
  const html = await server.page()
  expect(html.match(/<fieldset disabled>/g)).toHaveLength(4)
  expect(html.match(/<small data-mark="right">/g)).toHaveLength(12)
  expect(html).not.toMatch(/data-answer|data-mark="(?:wrong|partly)"/)
  expect(html).toContain('data-explains="question"')
  expect(html).not.toContain('<form')
}))

test('a wrong part has the right answer beside it, and the question is partly right', withServer(async (server) => {
  await server.send(await server.answers('ada', { Precipitation: '4', Runoff: '3', Ribosome: 'Breaks down waste', 'Blank 2 of 2': 'falls', Unit: 'm' }))
  const html = await server.page()
  expect(html.match(/<p data-mark="partly">[^<]*/g)!.map((words) => words.split('>')[1])).toEqual(['Partly right. 2 of 4 lines are right.', 'Partly right. 3 of 4 lines are right.', 'Partly right. 1 of 2 blanks is right.', 'Partly right. 1 of 2 parts is right.'])
  expect([...html.matchAll(/<small data-answer="([^"]*)">([^<]*)/g)].map(([, value, words]) => `${value}: ${words}`).sort())
    .toEqual(['3: Its place is 3.', '4: Its place is 4.', 'Builds proteins: The answer is Builds proteins.', 'km: The answer is km.', 'rises: The answer is rises.'])
}))

test('a number is right as people write it, and near is right too', async () => {
  for (const [typed, isRight] of [['3.2', true], ['3,2', true], ['0.32 x 10^1', true], ['32e-1', true], ['3.21', true], ['3.4', false], ['-3.2', false], ['0', false]] as const) {
    const server = await start()
    try {
      expect((await server.send(await server.answers('ada', { 'Your number': typed }))).status, typed).toBe(303)
      const html = await server.page()
      expect(/<input[^>]*>\s*<small data-mark="(\w+)"/.exec(html)![1], typed).toBe(isRight ? 'right' : 'wrong')
      expect(html, 'the page never changes what a person typed').toContain(`value="${typed}"`)
    } finally { await server.close() }
  }
})

test('the server refuses a value that it did not offer, two lines with one place, and a second answer', withServer(async (server) => {
  const refused = async (fields: string[][], status: number, words: string | RegExp) => {
    const answer = await server.send(fields)
    expect(answer.status).toBe(status)
    expect(answer.html).toMatch(words)
    expect(answer.html, 'a refusal tells nothing').not.toMatch(secret)
    expect(await server.page(), 'and nothing is sent').toContain('<form')
  }
  const all = await server.answers()
  await refused(await server.answers('ada', { Runoff: '5' }), 400, 'Load the page again')
  await refused(await server.answers('ada', { Ribosome: 'Makes tea' }), 400, 'Load the page again')
  await refused(await server.answers('ada', { Unit: 'miles' }), 400, 'Load the page again')
  await refused([...all, all[0]!], 400, 'Load the page again') // one field twice
  await refused([...all, ['isRight', 'yes']], 400, 'Load the page again')
  await refused(await server.answers('bo'), 400, 'Load the page again') // the page of another person
  await refused(await server.answers('ada', { Runoff: '1' }), 422, 'Two lines have place 1.')
  await refused(await server.answers('ada', { Nucleus: 'Builds proteins' }), 422, '“Builds proteins” is the answer for two lines.')
  await refused(await server.answers('ada', { Runoff: '', Condensation: '' }), 422, 'Put all 4 lines in order. 2 are left.')
  await refused(await server.answers('ada', { Nucleus: '' }), 422, 'Choose an answer for each line. 1 is left.')
  await refused(await server.answers('ada', { 'Blank 1 of 2': '' }), 422, 'Fill each blank. 1 is left.')
  await refused(await server.answers('ada', { 'Your number': ' ' }), 422, 'Write a number.')
  await refused(await server.answers('ada', { Unit: '' }), 422, 'Choose a unit.')
  for (const [typed, words] of [['3,200', '3200 or 3.2'], ['12,500', '12500 or 12.5'], ['1,000', '1000 or 1'], ['-3,142', '-3142 or -3.142'], ['1,602 × 10⁻¹⁹', '1602 × 10⁻¹⁹ or 1.602 × 10⁻¹⁹'], ['3,200e3', '3200e3 or 3.2e3']])
    await refused(await server.answers('ada', { 'Your number': typed! }), 422, `Do you mean ${words}? Write it without a comma.`)
  await refused(await server.answers('ada', { 'Your number': '3.2 km' }), 422, 'Write only the number.')
  await refused(all.slice(1), 422, 'is left') // a field that did not come is a part with no answer

  expect((await server.send(await server.answers('ada', { Runoff: '3', Precipitation: '4' }))).status).toBe(303)
  const second = await server.send(all)
  expect(second.status).toBe(409)
  expect(second.html).toContain('You already sent your answers.')
  expect(await server.page(), 'the first answer stays').toContain('2 of 4 lines are right')
}))

test('a refused form keeps what the person wrote, as words', withServer(async (server) => {
  const { html } = await server.send(await server.answers('ada', { Runoff: '', 'Your number': '"><img src=x onerror=alert(1)>' }))
  expect(html).not.toContain('<img')
  expect(html).toContain('value="&#34;&#62;&#60;img src=x onerror=alert(1)&#62;"')
  expect(html.match(/ selected/g)).toHaveLength(10)
  expect(fieldsOf(html), 'the order stays').toEqual(fieldsOf(await server.page()))
}))

test('a post with no person, from another site, or with too many bytes changes nothing', withServer(async (server) => {
  const all = await server.answers()
  expect((await server.send(all, '')).status).toBe(401)
  expect((await server.send(all, 'ada', { 'sec-fetch-site': 'cross-site' })).status).toBe(403)
  expect((await server.send([...all, ['x', 'x'.repeat(30_000)]])).status).toBe(413)
  expect(await server.page()).toContain('<form')
}))

test('two people get their own order, and see only their own answer', withServer(async (server) => {
  const [ada, bo] = [await server.page('ada'), await server.page('bo')]
  expect(await server.page('ada'), 'a reload keeps the order').toBe(ada)
  expect(fieldsOf(ada).slice(0, 4)).not.toEqual(fieldsOf(bo).slice(0, 4))
  await server.send(await server.answers('ada', { 'Your number': '77.7' }), 'ada')
  expect(await server.page('ada')).toContain('77.7')
  expect(await server.page('bo'), 'the page of Bo is as before').toBe(bo)
}))

test('in an exam the answer page has no result', async () => {
  let isOver = false
  const server = await start({ isExam: () => !isOver })
  try {
    await server.send(await server.answers('ada', { Runoff: '3', Precipitation: '4', 'Your number': '77.7' }))
    const html = await server.page()
    expect(html).toContain('We have your answers')
    expect(html).toContain('value="77.7"')
    expect(html).not.toMatch(secret)
    expect(html).not.toMatch(/\bright\b|\bwrong\b/i)
    expect((await server.send(await server.answers())).html, 'a second try tells nothing').not.toMatch(secret)
    isOver = true
    expect(await server.page()).toContain('data-mark="partly"')
    expect(await server.page('bo'), 'who did not send sees no answer after the exam too').not.toMatch(secret)
  } finally { await server.close() }
})

test('a question can have two lines', async () => {
  const quiz = makeQuiz({ questions: [{ id: 'two', kind: 'order', ask: 'Which is first?', lines: ['a', 'b'] }] })
  const orders = new Set<string>()
  const server = await startClass({ routes: { 'GET /quiz': ({ request, response, person }) => quiz.answer(request, response, person) } })
  try {
    for (let i = 0; i < 40; i++) orders.add(fieldsOf(await (await fetch(`${server.url}/quiz`, { headers: { cookie: `person=p${i}` } })).text()).map(({ words }) => words).join())
  } finally { await server.close() }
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

test('server.js runs with Node alone, under a strict policy', async () => {
  const server = spawn(process.execPath, ['examples/question/server.js'], { env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] })
  try {
    const url = await new Promise<string>((done, fail) => {
      server.stdout.on('data', (words) => { const found = /http:\S+/.exec(String(words)); if (found) done(found[0]) })
      server.on('exit', (code) => fail(new Error(`It ended with ${code}`)))
    })
    const page = await fetch(url)
    expect(page.headers.get('content-security-policy')).toBe("default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
    expect(page.headers.get('cache-control')).toBe('private, no-store')
    expect(page.headers.get('set-cookie')).toMatch(/HttpOnly.*SameSite=Lax/i)
    expect(await page.text()).toContain('<ubc-question')
    expect((await fetch(new URL('/ui/theme.css', url))).status).toBe(200)
    expect((await fetch(new URL('/nothing', url))).status).toBe(404)
  } finally { server.kill() }
})
