import { expect, test, type Page, type Request } from '@playwright/test'
// @ts-expect-error -- plain JavaScript, as an app copies it
import { timerRoutes } from '../examples/timer/server.js'
import { startClass, type Route, type Visit } from './class-server.ts'
import { background, pass, stopClock } from './pages.ts'

const at = (time: string) => new Date(`2027-01-14T${time}Z`)
/** 10:35 in Vancouver, which stays at UTC-7 all year. A quiz that opens now ends at 11:05. */
const opening = at('17:35:00')

type Person = { id?: number; name: string; isStaff?: boolean }
/** By the name in the test cookie. Two students here have one name, and the sign-in of one person gives no id. */
const people: Record<string, Person> = {
  'Sam Ortiz': { id: 101, name: 'Sam Ortiz' },
  'Priya Raman': { id: 0, name: 'Priya Raman' },
  'Sam Ortiz (the other)': { id: 103, name: 'Sam Ortiz' },
  'Ada Lee': { id: 901, name: 'Ada Lee', isStaff: true },
  'No Id': { name: 'No Id' },
}

type Clock = { now: string; ends?: string; left?: number; total: number; words: string }
type Quiz = Clock & {
  answers: Record<string, string>
  onTime?: Record<string, string>
  late: boolean
  moreTime: boolean
  why?: string
}
type Room = Clock & { round: number; finish: string }

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const settings = ({ now, ends, left, total }: Clock) =>
  `now="${now}" ${ends ? `ends="${ends}"` : `left="${left}"`} total="${total}"`
const whole = (
  title: string,
  body: string,
  script = '',
) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script>${script}</head><body>${body}</body></html>`
const ask = '<script type="module" src="/examples/timer/ask.js"></script>'
/** What the server has of the sends: the words that were on time, and whether a send was late. */
function received({ onTime, late }: Quiz) {
  if (!onTime) return late ? '<p>Your answers are saved, and marked late.</p>' : ''
  const words =
    Object.values(onTime)
      .filter((each) => each.trim())
      .join(', ') || 'a blank quiz'
  return `<p>Your answers are saved. Received on time: ${escape(words)}.</p>${late ? '<p>A later send is marked late.</p>' : ''}`
}
const gases = [
  ['water', 'Water vapour'],
  ['ozone', 'Ozone'],
] as const

/** The pages of the app. Its rules are in examples/timer/server.js. Each page reads only its own part of the data. */
const views: Record<string, (data: Quiz & Room) => string> = {
  quiz: (quiz: Quiz) =>
    whole(
      'Weekly quiz',
      `<ubc-app name="Weekly quiz"><h1>Week 3: Climate feedbacks</h1>
    ${received(quiz)}
    ${quiz.why ? `<p role="status" data-why>${quiz.why}</p>` : ''}
    <form method="post" action="/quiz/3">
      <button hidden></button>
      ${
        quiz.ends
          ? `<ubc-timer data-time="/quiz/3/time" ${settings(quiz)}>
        <p data-words>${quiz.words}</p>
        ${quiz.moreTime ? '<button class="quiet" formaction="/quiz/3/more-time" formnovalidate data-ubc-more>Get 10 more minutes</button>' : ''}
        <p slot="up" hidden>Send your answers now. Everything you wrote is still here.</p>
      </ubc-timer>`
          : ''
      }
      <fieldset><legend>Which gas has the largest effect?</legend>
        ${gases.map(([value, words]) => `<label><input type="radio" name="gas" value="${value}" required${quiz.answers.gas === value ? ' checked' : ''}> ${words}</label>`).join('')}
      </fieldset>
      <label>One feedback that you can see <textarea name="example">${escape(quiz.answers.example ?? '')}</textarea></label>
      <button>Send answers</button>
    </form></ubc-app>`,
      `${ask}<script type="module" src="/examples/timer/stay.js"></script>`,
    ),
  projector: (room: Room) =>
    whole(
      'Projector',
      `<ubc-stage><h1 slot="title">Why can a warmer ocean hold less carbon dioxide?</h1>
    <ubc-timer slot="timer" data-time="/time" finish="${room.finish}" ${settings(room)}><p data-words>${room.words}</p></ubc-timer></ubc-stage>`,
      ask,
    ),
  presenter: (room: Room) =>
    whole(
      'Presenter',
      `<ubc-app name="Live poll"><h1>The class’s clock</h1>
    <ubc-timer exception="open" ${settings(room)}><p>The class sees this clock.</p>
      <form method="post" action="/room/clock"><button name="do" value="${room.ends ? 'pause' : 'go'}">${room.ends ? 'Pause' : 'Go on'}</button>
      <button name="do" value="add">Add a minute</button> <button name="do" value="end">End now</button></form>
    </ubc-timer></ubc-app>`,
    ),
}

type Handler = (
  request: { person?: Person; body: Record<string, string> },
  response: unknown,
  next: (error: unknown) => void,
) => unknown

/** As much of Express as examples/timer/server.js uses, on the routes of the class server. */
function likeExpress(routes: Record<string, Route>, clock: { now: Date }, passedOn: unknown[]) {
  const route = (method: string) => (path: string, handler: Handler) => {
    routes[`${method} ${path}`] = async ({ person, now, form, send }: Visit) => {
      const body = method === 'POST' ? Object.fromEntries(await form()) : {}
      const headers: Record<string, string> = {}
      let status = 200
      clock.now = now
      // As Express 4: what the handler returns is not looked at, so a rejected promise is caught by nobody.
      await new Promise<void>((done) => {
        const reply: Visit['send'] = (...answer) => {
          send(...answer)
          done()
        }
        handler(
          { person: person ? people[person] : undefined, body },
          {
            set(name: string, value: string) {
              headers[name.toLowerCase()] = value
              return this
            },
            status(code: number) {
              status = code
              return this
            },
            render(view: string, data: Quiz & Room) {
              reply(status, views[view]!(data), headers)
            },
            json(data: unknown) {
              reply(status, JSON.stringify(data), { ...headers, 'content-type': 'application/json' })
            },
            send(html: string) {
              reply(status, html, headers)
            },
            sendStatus(code: number) {
              reply(code, '', headers)
            },
            redirect(code: number, location: string) {
              reply(code, '', { ...headers, location })
            },
          },
          (error) => {
            passedOn.push(error)
            reply(500, '')
          },
        )
      })
    }
  }
  return { get: route('GET'), post: route('POST') }
}

async function startApp(options: { moreTime?: boolean; isStudent?: (id: string) => Promise<boolean> } = {}) {
  const routes: Record<string, Route> = {}
  const clock = { now: opening }
  // As a database answers: later, and with the id that the form gave as text.
  const isStudent = async (id: string) =>
    Object.values(people).some((each) => each.id !== undefined && !each.isStaff && String(each.id) === id)
  /** The errors that a route gave to Express. */
  const passedOn: unknown[] = []
  timerRoutes(likeExpress(routes, clock, passedOn), {
    fields: ['gas', 'example'],
    isStudent,
    ...options,
    clock: () => clock.now.getTime(),
  })
  const server = await startClass({ now: opening, routes })
  const as = (person: string) => ({ cookie: `person=${encodeURIComponent(person)}` })
  const read = async (path: string, person = 'Sam Ortiz') =>
    (await fetch(server.url + path, { headers: as(person) })).text()
  const post = (path: string, fields: Record<string, string> = {}, person = 'Sam Ortiz') =>
    fetch(server.url + path, {
      method: 'POST',
      headers: as(person),
      body: new URLSearchParams(fields),
      redirect: 'manual',
    })
  const endOf = async (person = 'Sam Ortiz') => /ends at (\d+:\d\d [ap]m)/.exec(await read('/quiz/3', person))![1]
  /** What staff see of one person's answers: each version, the first one first. */
  const savedOf = async (id = '101') =>
    (JSON.parse(await read('/quiz/3/answers', 'Ada Lee'))[id]?.saved ?? []).map(
      ({ answers, sent, late }: { answers: { example: string }; sent: boolean; late: boolean }) => [
        answers.example,
        sent,
        late,
      ],
    )
  return { ...server, read, post, endOf, savedOf, passedOn }
}
let app: Awaited<ReturnType<typeof startApp>>
test.beforeEach(async () => {
  app = await startApp()
})
test.afterEach(async () => {
  await app.close()
})

/** Opens a page of the app as this person. */
async function visitAs(page: Page, path: string, person = 'Sam Ortiz') {
  await page.context().addCookies([{ name: 'person', value: encodeURIComponent(person), url: app.url }])
  await page.goto(app.url + path)
}

const moreTime = (page: Page) => page.getByRole('button', { name: 'Get 10 more minutes' })
const words = (page: Page) => page.getByRole('textbox')

/** Ten presses, each a little later, so that each counts. */
async function pressTenTimes(page: Page) {
  await visitAs(page, '/quiz/3')
  await page.getByLabel('Ozone').check()
  await words(page).fill('Less snow on the mountains in spring <b>"and"</b> darker ground')
  const ends = ['11:15', '11:25', '11:35', '11:45', '11:55', '12:05 pm', '12:15 pm', '12:25 pm', '12:35 pm', '12:45 pm']
  for (const [i, end] of ends.entries()) {
    app.setNow(new Date(opening.getTime() + (i + 1) * 2000))
    await Promise.all([page.waitForEvent('load'), moreTime(page).click()])
    expect(await app.endOf()).toBe(end.includes('m') ? end : `${end} am`)
    await expect(words(page)).toHaveValue('Less snow on the mountains in spring <b>"and"</b> darker ground')
    await expect(page.getByLabel('Ozone')).toBeChecked()
  }
}

test.describe('the server’s rules, and the page without the script', () => {
  test.use({ javaScriptEnabled: false })

  test('the page says the end in words, and has the form', async ({ page }) => {
    await visitAs(page, '/quiz/3')
    await expect(page.getByText('Your time ends at 11:05 am.')).toBeVisible()
    await expect(moreTime(page)).toBeVisible()
    await expect(page.getByText('Send your answers now.')).toBeHidden()
  })

  test('ten presses each move the end by 10 minutes, and keep the words that the person wrote', async ({ page }) => {
    await pressTenTimes(page)
  })

  test('Enter on a choice sends the answers, and does not ask for more time', async ({ page }) => {
    await visitAs(page, '/quiz/3')
    await page.getByLabel('Ozone').check()
    await Promise.all([page.waitForEvent('load'), page.getByLabel('Ozone').press('Enter')])
    await expect(page.getByText('Your answers are saved.')).toBeVisible()
    expect(await app.endOf()).toBe('11:05 am')
  })

  test('two presses at once count once', async () => {
    await app.endOf()
    const both = await Promise.all([app.post('/quiz/3/more-time'), app.post('/quiz/3/more-time')])
    expect(both.map(({ status }) => status)).toEqual([303, 303])
    expect(await app.endOf()).toBe('11:15 am')
  })

  test('only staff pause, add, end and give extra time', async () => {
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    await app.endOf()
    const actions: Record<string, string>[] = [
      { do: 'pause' },
      { do: 'add' },
      { do: 'end' },
      { do: 'start', minutes: '60' },
    ]
    for (const fields of actions) expect((await app.post('/room/clock', fields)).status, fields.do).toBe(403)
    expect((await app.post('/quiz/3/extra-time', { person: '101', time: '2' })).status).toBe(403)
    expect(await app.endOf()).toBe('11:05 am')
    const time = JSON.parse(await app.read('/time'))
    expect(time.total).toBe(300)
    expect(Date.parse(time.ends) - Date.parse(time.now)).toBeGreaterThan(290_000)
    expect((await fetch(`${app.url}/quiz/3`)).status).toBe(401)
    expect((await app.post('/quiz/3', {}, 'Nobody')).status).toBe(401)
  })

  test('the presenter pauses, goes on, adds a minute and ends, with ordinary forms', async ({ page }) => {
    await app.post('/room/clock', { do: 'start', minutes: '5', finish: 'quiet' }, 'Ada Lee')
    app.setNow(at('17:35:48'))
    await visitAs(page, '/presenter', 'Ada Lee')
    const time = async () => JSON.parse(await app.read('/time'))
    const press = (name: string) => Promise.all([page.waitForEvent('load'), page.getByRole('button', { name }).click()])
    await press('Pause')
    const paused = await time()
    expect(paused.ends).toBeUndefined()
    expect(paused.left).toBeGreaterThan(245)
    expect(paused.left).toBeLessThan(253)
    await press('Add a minute')
    const added = await time()
    expect(added.left - paused.left).toBeCloseTo(60)
    expect(added.total).toBe(added.left)
    await press('Go on')
    expect(Date.parse((await time()).ends) - Date.parse((await time()).now)).toBeGreaterThan(300_000)
    await press('End now')
    const ended = await time()
    expect(Date.parse(ended.ends)).toBeLessThanOrEqual(Date.parse(ended.now))
    expect(await app.read('/room')).toContain('finish="quiet"')
  })

  test('answers that arrive up to 15 s late are on time, later ones are marked, and none is thrown away', async () => {
    await app.endOf()
    app.setNow(at('18:05:10'))
    await app.post('/quiz/3', { example: 'first' })
    expect(await app.read('/quiz/3')).toContain('Your answers are saved.')
    app.setNow(at('18:05:30'))
    await app.post('/quiz/3', { example: 'second' })
    const page = await app.read('/quiz/3')
    expect(page).toContain('Received on time: first.')
    expect(page).toContain('A later send is marked late.')
    expect(await app.savedOf()).toEqual([
      ['first', true, false],
      ['second', true, true],
    ])
    expect((await fetch(`${app.url}/quiz/3/answers`, { headers: { cookie: 'person=Sam%20Ortiz' } })).status).toBe(403)
  })

  test('a press after the end says why nothing changed, and keeps the words', async () => {
    await app.endOf()
    app.setNow(at('18:06:00'))
    const answer = await app.post('/quiz/3/more-time', { example: 'still here' })
    expect(answer.status).toBe(409)
    expect(await answer.text()).toContain('The time had ended, so no time was added.')
    expect(await app.endOf()).toBe('11:05 am')
    expect(await app.read('/quiz/3')).toContain('still here')
    expect(await app.savedOf()).toEqual([['still here', false, true]])
  })

  test('where the app gives no more time, the server refuses it, and still keeps the words', async () => {
    await app.close()
    app = await startApp({ moreTime: false })
    expect(await app.read('/quiz/3')).not.toContain('Get 10 more minutes')
    const answer = await app.post('/quiz/3/more-time', { example: 'from an old page' })
    expect(answer.status).toBe(409)
    expect(await answer.text()).toContain('This quiz has a fixed time, so no time was added.')
    expect(await app.endOf()).toBe('11:05 am')
    expect(await app.savedOf()).toEqual([['from an old page', false, false]])
  })

  test('a post with no words never replaces saved words, and staff see each version', async () => {
    await app.endOf()
    await app.post('/quiz/3/more-time', { example: 'first' })
    app.setNow(at('17:36:00'))
    await app.post('/quiz/3/more-time', { example: 'second' })
    // A form of its own inside the timer posts no field. An old, empty tab posts empty fields.
    const nothing: Record<string, string>[] = [{}, { example: '' }, { example: '  ' }]
    for (const [i, fields] of nothing.entries()) {
      app.setNow(new Date(at('17:37:00').getTime() + i * 2000))
      await app.post('/quiz/3/more-time', fields)
      await app.post('/quiz/3', fields)
    }
    expect(await app.read('/quiz/3')).toContain('>second</textarea>')
    // A blank press saves nothing. A blank quiz that is sent is kept, so that staff see that it was sent.
    expect(await app.savedOf()).toEqual([
      ['first', false, false],
      ['second', false, false],
      [undefined, true, false],
      ['', true, false],
      ['  ', true, false],
    ])
  })

  test('More time in an old, empty tab keeps the words from a newer one', async ({ page }) => {
    await visitAs(page, '/quiz/3')
    await app.post('/quiz/3/more-time', { example: 'from the newer tab' })
    app.setNow(at('17:36:00'))
    await Promise.all([page.waitForEvent('load'), moreTime(page).click()])
    await expect(words(page)).toHaveValue('from the newer tab')
  })

  test('a blank quiz that is sent: staff see that it was sent', async () => {
    await app.endOf()
    await app.post('/quiz/3', { example: '' })
    expect(await app.savedOf()).toEqual([['', true, false]])
    expect(await app.read('/quiz/3')).toContain('Your answers are saved.')
  })

  test('a late blank send does not hide what was received on time', async () => {
    await app.endOf()
    await app.post('/quiz/3', { example: 'on time' })
    app.setNow(at('18:06:00'))
    await app.post('/quiz/3', { example: '' })
    const page = await app.read('/quiz/3')
    expect(page).toContain('Received on time: on time.')
    expect(page).toContain('A later send is marked late.')
    expect(page).not.toContain('saved, and marked late')
  })

  test('a quiz that was sent only after the end says that it is late', async () => {
    await app.endOf()
    app.setNow(at('18:06:00'))
    await app.post('/quiz/3', { example: 'late' })
    const page = await app.read('/quiz/3')
    expect(page).toContain('Your answers are saved, and marked late.')
    expect(page).not.toContain('on time')
  })

  test('the routes do not start without the names of the quiz’s fields', () => {
    const app = { get() {}, post() {} }
    for (const fields of [undefined, [], 'gas'])
      expect(() => timerRoutes(app, { fields, isStudent: () => true }), String(fields)).toThrow(
        'timerRoutes needs `fields`',
      )
  })

  test('a field that is not in the list is not saved, and the console names it once', async () => {
    const said: string[] = []
    const { error } = console
    console.error = (...words: unknown[]) => {
      said.push(words.join(' '))
    }
    try {
      await app.endOf()
      for (let i = 0; i < 2; i++) await app.post('/quiz/3/more-time', { example: 'mine', forgotten: 'words' })
      await app.post('/quiz/3', { example: 'mine' })
    } finally {
      console.error = error
    }
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('"forgotten"')
    expect(said[0]).not.toContain('words')
  })

  test('when isStudent fails, Express gets the error, and the next request is answered', async () => {
    await app.close()
    app = await startApp({
      isStudent: async () => {
        throw new Error('the database is away')
      },
    })
    const failed = await app.post('/quiz/3/extra-time', { person: '101', time: '2' }, 'Ada Lee')
    expect(failed.status).toBe(500)
    expect(app.passedOn.map(String)).toEqual(['Error: the database is away'])
    expect(await app.endOf()).toBe('11:05 am')
  })

  test('only the quiz’s own fields are saved', async () => {
    await app.endOf()
    await app.post('/quiz/3/more-time', { _csrf: 'a1b2' })
    await app.post('/quiz/3/more-time', { _csrf: 'a1b2', example: 'mine', other: 'x' })
    const { saved } = JSON.parse(await app.read('/quiz/3/answers', 'Ada Lee'))['101']
    expect(saved.map(({ answers }: { answers: object }) => answers)).toEqual([{ example: 'mine' }])
  })

  test('a person with no id is not signed in', async () => {
    for (const path of ['/quiz/3', '/quiz/3/time'])
      expect((await fetch(app.url + path, { headers: { cookie: 'person=No%20Id' } })).status, path).toBe(401)
    for (const path of ['/quiz/3', '/quiz/3/more-time'])
      expect((await app.post(path, { example: 'x' }, 'No Id')).status, path).toBe(401)
    expect(JSON.parse(await app.read('/quiz/3/answers', 'Ada Lee'))).toEqual({})
  })

  test('a person who opens the address for more time goes to the quiz', async () => {
    const answer = await fetch(`${app.url}/quiz/3/more-time`, {
      headers: { cookie: 'person=Sam%20Ortiz' },
      redirect: 'manual',
    })
    expect([answer.status, answer.headers.get('location')]).toEqual([303, '/quiz/3'])
  })

  test('two students with one name have their own words and extra time', async () => {
    const other = 'Sam Ortiz (the other)'
    await app.endOf()
    await app.post('/quiz/3', { example: 'mine' })
    await app.post('/quiz/3/extra-time', { person: '101', time: '2' }, 'Ada Lee')
    expect(await app.endOf()).toBe('11:35 am')
    expect(await app.endOf(other)).toBe('11:05 am')
    expect(await app.read('/quiz/3', other)).not.toContain('mine')
    expect(await app.savedOf('103')).toEqual([])
  })

  test('extra time for a person who does not exist is refused, and staff see why', async () => {
    for (const person of ['999', 'Sam Ortiz', '901', '', 'undefined']) {
      const answer = await app.post('/quiz/3/extra-time', { person, time: '2' }, 'Ada Lee')
      expect(answer.status, person).toBe(400)
      expect(await answer.text()).toContain('There is no student with that id. Nothing changed.')
    }
  })

  test('a clock for the class takes 1 to 600 minutes', async () => {
    const start = (minutes: string) => app.post('/room/clock', { do: 'start', minutes }, 'Ada Lee')
    const total = async () => JSON.parse(await app.read('/time')).total
    for (const minutes of ['', '0', '0.5', '-1', '601', '1e9', 'Infinity', 'ten']) {
      const answer = await start(minutes)
      expect(answer.status, minutes).toBe(400)
      expect(await answer.text()).toContain('Write 1 to 600 minutes.')
      expect(await total(), minutes).toBe(300)
    }
    for (const minutes of [1, 600]) {
      expect((await start(String(minutes))).status).toBe(303)
      expect(await total()).toBe(minutes * 60)
    }
  })

  test('/quiz/3/time gives a person their own end, and /time gives the class’s clock', async () => {
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    await app.post('/quiz/3/extra-time', { person: '101', time: '2' }, 'Ada Lee')
    expect(JSON.parse(await app.read('/quiz/3/time')).total).toBe(3600)
    expect(JSON.parse(await app.read('/quiz/3/time', 'Priya Raman')).total).toBe(1800)
    expect(JSON.parse(await app.read('/time')).total).toBe(300)
    expect((await fetch(`${app.url}/quiz/3/time`)).status).toBe(401)
  })

  test('the page of a classmate and of the projector never hold another person’s end, or the word extra', async () => {
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    expect((await app.post('/quiz/3/extra-time', { person: '101', time: '2' }, 'Ada Lee')).status).toBe(303)
    const own = await app.read('/quiz/3')
    expect(own).toContain('ends at 11:35 am')
    expect(own).toContain('total="3600"')
    expect(own).not.toMatch(/extra/i)
    const others = [
      ['/quiz/3', 'Priya Raman'],
      ['/quiz/3/time', 'Priya Raman'],
      ['/time', 'Priya Raman'],
      ['/room', 'Ada Lee'],
      ['/presenter', 'Ada Lee'],
    ] as const
    for (const [path, person] of others) {
      const page = await app.read(path, person)
      expect(page).not.toMatch(/extra/i)
      expect(page).not.toContain('11:35')
      expect(page).not.toContain('18:35')
    }
    expect(await app.endOf('Priya Raman')).toBe('11:05 am')
  })

  test('the answers have the words for the end, the round, and `limit: null` for no limit', async () => {
    const answer = async (path: string) => JSON.parse(await app.read(path))
    expect((await answer('/quiz/3/time')).words).toBe('Your time ends at 11:05 am.')
    await app.post('/quiz/3/extra-time', { person: '101', time: 'none' }, 'Ada Lee')
    expect(await answer('/quiz/3/time')).toEqual({ limit: null })
    expect(await answer('/time')).toMatchObject({ words: 'The time is paused.', round: 0 })
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    expect(await answer('/time')).toMatchObject({ words: 'Talk until 10:40 am.', round: 1 })
    await app.post('/room/clock', { do: 'add' }, 'Ada Lee')
    expect(await answer('/time')).toMatchObject({ words: 'Talk until 10:41 am.', round: 1 })
  })

  test('a person with no limit has no timer', async () => {
    await app.post('/quiz/3/extra-time', { person: '101', time: 'none' }, 'Ada Lee')
    const quiz = await fetch(`${app.url}/quiz/3`, { headers: { cookie: 'person=Sam%20Ortiz' } })
    expect(await quiz.text()).not.toContain('<ubc-timer')
  })

  test('each answer with a time of the server says that no copy is kept', async () => {
    for (const path of ['/quiz/3', '/room', '/presenter', '/time', '/quiz/3/time', '/quiz/3/answers']) {
      const answer = await fetch(app.url + path, { headers: { cookie: 'person=Ada%20Lee' } })
      expect(answer.headers.get('cache-control'), path).toBe('no-store')
    }
  })
})

const examples = [
  'smallest',
  'projector',
  'chart',
  'alone',
  'line',
  'sentence',
  'paused',
  'quiz',
  'question',
  'presenter',
]

test.describe('each example, before the script loads', () => {
  test.use({ javaScriptEnabled: false })
  for (const name of examples)
    test(`timer/${name}.html shows its words`, async ({ page }) => {
      await page.goto(`${app.url}/examples/timer/${name}.html`)
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const timer = page.locator('ubc-timer')
      await expect(timer).toHaveCount(1)
      await expect(page.locator('[slot="up"]:visible')).toHaveCount(0)
      // The presenter has not started yet. Every other page says the time in words.
      if (name === 'presenter') await expect(page.getByRole('button', { name: 'Start the timer' })).toBeVisible()
      else await expect(timer.locator('p:not([slot])')).toBeVisible()
      if (name === 'quiz') await expect(moreTime(page)).toBeVisible()
    })
})

test.describe('the examples’ own scripts', () => {
  /** Sends the question from an element of our own, so that the answer shows what ask.js does. */
  const ask = (page: Page, from: string | null = '/time') =>
    page.evaluate((from) => {
      const asker = document.body.appendChild(document.createElement('div'))
      asker.id = 'asker'
      if (from) asker.dataset.time = from
      asker.dispatchEvent(new CustomEvent('ubc-time-ask', { bubbles: true, detail: {} }))
    }, from)
  const answered = (page: Page) =>
    page.evaluate(() => (document.querySelector('#asker') as HTMLElement & { time?: unknown }).time)

  test('ask.js asks the address that the timer names, so a quiz gets the person’s own end', async ({ page }) => {
    await app.post('/quiz/3/extra-time', { person: '101', time: '2' }, 'Ada Lee')
    await visitAs(page, '/quiz/3')
    await ask(page, '/quiz/3/time')
    await expect.poll(() => answered(page)).toMatchObject({ total: 3600 })
  })

  test('ask.js asks nothing for a timer that names no address', async ({ page }) => {
    await visitAs(page, '/room', 'Ada Lee')
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await ask(page, null)
    await page.waitForTimeout(300)
    expect(requests).toEqual([])
  })

  test('ask.js sets `time` to what /time answers', async ({ page }) => {
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    await visitAs(page, '/room', 'Ada Lee')
    await ask(page)
    await expect.poll(() => answered(page)).toMatchObject({ total: 300 })
  })

  for (const [what, answer] of [
    ['an error', { status: 500, body: '{"total":1}' }],
    ['a page', { status: 200, body: '<h1>Sign in</h1>' }],
    ['nothing', undefined],
  ] as const)
    test(`ask.js that gets ${what} changes nothing`, async ({ page }) => {
      const thrown: string[] = []
      page.on('pageerror', (error) => thrown.push(error.message))
      await visitAs(page, '/room', 'Ada Lee')
      await page.route('**/time', (route) => (answer ? route.fulfill(answer) : route.abort()))
      const isTime = (request: Request) => request.url().endsWith('/time')
      const done = answer ? page.waitForEvent('requestfinished', isTime) : page.waitForEvent('requestfailed', isTime)
      await ask(page)
      await done
      await page.waitForTimeout(100)
      expect(await answered(page)).toBeUndefined()
      expect(thrown).toEqual([])
    })

  test('presenter.html’s own forms start, pause and go on in the app', async ({ page }) => {
    await visitAs(page, '/examples/timer/presenter.html', 'Ada Lee')
    // presenter.js keeps each form in the page. So the test sends to the app what the form would send.
    await page.evaluate(() => {
      const posts: unknown[] = []
      Object.assign(window, { posts })
      addEventListener(
        'submit',
        (event) => {
          const form = event.target as HTMLFormElement
          posts.push([form.getAttribute('action'), Object.fromEntries(new FormData(form, event.submitter))])
        },
        true,
      )
    })
    const press = async (name: string) => {
      await page.getByRole('button', { name }).click()
      const [action, fields] = await page.evaluate(
        () => (window as unknown as { posts: [string, Record<string, string>][] }).posts.pop()!,
      )
      expect((await app.post(action, fields, 'Ada Lee')).status, name).toBe(303)
      return JSON.parse(await app.read('/time'))
    }
    await page.getByRole('spinbutton', { name: 'Minutes to talk' }).fill('3')
    expect((await press('Start the timer')).total).toBe(180)
    expect((await press('Pause')).ends).toBeUndefined()
    expect((await press('Go on')).ends).toBeDefined()
    expect((await press('Pause')).ends).toBeUndefined()
  })

  test('presenter.html starts the timer, pauses it and goes on', async ({ page }) => {
    await page.goto(`${app.url}/examples/timer/presenter.html`)
    await expect(page.locator('ubc-timer')).toBeHidden()
    await page.getByRole('spinbutton', { name: 'Minutes to talk' }).fill('3')
    await page.getByRole('button', { name: 'Start the timer' }).click()
    await expect(page.locator('ubc-timer')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Start the timer' })).toBeHidden()
    // Nothing was added, on any day: the page has no date in it.
    await expect(page.locator('ubc-timer .words')).toHaveText('left')
    await expect(page.locator('ubc-timer').getByRole('timer')).toHaveText(/^(3:00|2:5\d)$/)
    expect(await (await page.request.get(page.url())).text()).not.toMatch(/\d{4}-\d\d-\d\d/)
    await expect(page.getByRole('button', { name: 'Pause' })).toBeFocused()
    await page.getByRole('button', { name: 'Pause' }).click()
    await page.getByRole('button', { name: 'Go on' }).click()
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible()
    expect(page.url()).toContain('presenter.html')
  })
})

test.describe('with the element', () => {
  const isIn = (page: Page, state: string) =>
    page.waitForFunction((state) => document.querySelector('ubc-timer')!.matches(`:state(${state})`), state)

  test('ten presses with the script move the end, and keep the words', async ({ page }) => {
    await pressTenTimes(page)
  })

  test('at the end nothing is sent, and the form and its fields are as they were', async ({ page }) => {
    await app.endOf()
    app.setNow(at('18:04:50'))
    await visitAs(page, '/quiz/3')
    await page.getByLabel('Ozone').check()
    await words(page).fill('half a sentence')
    const requests: string[] = []
    page.on('request', (request) => requests.push(`${request.method()} ${new URL(request.url()).pathname}`))
    expect(await page.locator('ubc-timer').evaluate((timer) => timer.matches(':state(up)'))).toBe(false)
    await isIn(page, 'up')
    await expect(page.getByText('Send your answers now.')).toBeVisible()
    await page.waitForTimeout(500)
    expect([...new Set(requests)]).toEqual(['GET /quiz/3/time']) // ask.js asks once more
    await expect(words(page)).toHaveValue('half a sentence')
    await expect(words(page)).toBeEditable()
    await expect(page.getByLabel('Ozone')).toBeChecked()
    await expect(page.getByRole('button', { name: 'Send answers' })).toBeEnabled()
  })

  test('pause, add and end by the presenter reach a projector page that asks /time', async ({ page }) => {
    app.setNow(at('17:35:00')) // the clock of the app runs, and a slow computer comes here half a second late
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    await visitAs(page, '/room', 'Ada Lee')
    test.setTimeout(60_000)
    const change = (action: string, fields = {}) => app.post('/room/clock', { do: action, ...fields }, 'Ada Lee')
    const soon = { timeout: 8000 } // ask.js asks every 5 s
    const words = page.locator('[data-words]')
    app.setNow(at('17:35:48.500')) // half a second from each figure, so that 4:12 is certain
    await change('pause')
    await isIn(page, 'paused')
    await expect(page.locator('ubc-timer')).toContainText('4:12')
    await change('add')
    await expect(page.locator('ubc-timer')).toContainText('5:12', soon)
    await change('go')
    await expect(words).toHaveText('Talk until 10:41 am.', soon)
    await expect(words).toBeVisible()
    await change('end')
    await isIn(page, 'up')
    // The next question, on the same page: the presenter chose another end, and nothing was "added".
    await change('start', { minutes: '3', finish: 'quiet' })
    await expect(page.locator('ubc-timer')).toContainText(/2:5\d/, soon)
    await expect(page.locator('ubc-timer')).toHaveAttribute('finish', 'quiet')
    await change('start', { minutes: '30' })
    await expect(page.locator('ubc-timer')).toContainText(/29:5\d/, soon)
    await expect(page.locator('ubc-timer .words')).toHaveText('left')
  })

  test('a minute that the presenter adds just before the end comes at the end', async ({ page }) => {
    await app.post('/room/clock', { do: 'start', minutes: '1' }, 'Ada Lee')
    app.setNow(new Date(at('17:36:00').getTime() - 1500))
    await visitAs(page, '/room', 'Ada Lee')
    await app.post('/room/clock', { do: 'add' }, 'Ada Lee')
    await expect(page.locator('ubc-timer')).toContainText(/0:5\d/, { timeout: 4000 })
  })

  test('extra time and no limit reach the open page of a student, with the words', async ({ page }) => {
    await visitAs(page, '/quiz/3')
    await words(page).fill('half a sentence')
    await app.post('/quiz/3/extra-time', { person: '101', time: '2' }, 'Ada Lee')
    await expect(page.getByText('Your time ends at 11:35 am.')).toBeVisible({ timeout: 8000 })
    await expect(page.locator('ubc-timer')).toContainText(/59:\d\d/)
    await app.post('/quiz/3/extra-time', { person: '101', time: 'none' }, 'Ada Lee')
    await expect(page.locator('ubc-timer')).toHaveCount(0, { timeout: 8000 })
    await expect(words(page)).toHaveValue('half a sentence')
  })

  test('after a question that fails, ask.js tries again', async ({ page }) => {
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    await visitAs(page, '/room', 'Ada Lee')
    await app.post('/room/clock', { do: 'pause' }, 'Ada Lee')
    let tries = 0
    await page.route('**/time', (route) => (++tries < 3 ? route.abort() : route.continue()))
    await page.evaluate(() => customElements.whenDefined('ubc-timer')) // before that, nobody hears that the network is back
    await page.evaluate(() => dispatchEvent(new Event('online')))
    await expect.poll(() => tries).toBe(3)
    await isIn(page, 'paused')
  })

  test('after a press that gave no time, the page stays at its top, where the reason is', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 })
    await app.endOf()
    app.setNow(at('18:06:00'))
    await visitAs(page, '/quiz/3')
    await page.evaluate(() => scrollTo({ top: 150, behavior: 'instant' }))
    await Promise.all([page.waitForEvent('load'), moreTime(page).evaluate((el: HTMLElement) => el.click())])
    await page.waitForTimeout(500)
    expect(await page.evaluate(() => scrollY)).toBe(0)
    await expect(page.getByText('The time had ended')).toBeInViewport({ ratio: 1 })
  })

  test.describe('how often a page asks', () => {
    /** The projector's page, with a stopped clock. `answer` is what the server says, and nothing is its real answer. `asked` counts. */
    async function openCounted(page: Page, answer?: { status: number; body?: string } | 'away') {
      await app.post('/room/clock', { do: 'start', minutes: '60' }, 'Ada Lee')
      await stopClock(page)
      const counted = { asked: 0, answer }
      await page.route('**/time', (route) => {
        counted.asked++
        return !counted.answer
          ? route.continue()
          : counted.answer === 'away'
            ? route.abort()
            : route.fulfill(counted.answer)
      })
      await visitAs(page, '/room', 'Ada Lee')
      await page.evaluate(() => customElements.whenDefined('ubc-timer').then(() => {}))
      return counted
    }
    /** Seconds pass, and each question gets its answer. */
    async function goOn(page: Page, seconds: number) {
      for (let i = 0; i < seconds; i++) {
        await pass(page, 1000)
        await page.waitForTimeout(20)
      }
    }

    test('each 5 s, not while nobody sees the page, and never for a timer that is gone', async ({ page }) => {
      test.setTimeout(60_000)
      const counted = await openCounted(page)
      await goOn(page, 60)
      expect(counted.asked).toBeGreaterThanOrEqual(8)
      expect(counted.asked).toBeLessThanOrEqual(13)
      await background(page, true)
      counted.asked = 0
      await page.evaluate(() => dispatchEvent(new Event('online')))
      await goOn(page, 20)
      expect(counted.asked).toBe(0)
      await background(page, false)
      await goOn(page, 1)
      expect(counted.asked).toBe(1)
      await page.locator('ubc-timer').evaluate((el) => el.remove())
      counted.asked = 0
      await goOn(page, 20)
      expect(counted.asked).toBe(0)
    })

    for (const [name, answer] of [
      ['fails', { status: 503 }],
      ['is away', 'away'],
      ['answers with a sign-in page', { status: 200, body: '<h1>Sign in</h1>' }],
    ] as const)
      test(`less and less often while the server ${name}, and as before when it is back`, async ({ page }) => {
        test.setTimeout(60_000)
        const counted = await openCounted(page, answer)
        await goOn(page, 60)
        expect(counted.asked).toBeGreaterThanOrEqual(2)
        expect(counted.asked).toBeLessThanOrEqual(5)
        counted.answer = undefined
        await page.evaluate(() => dispatchEvent(new Event('online')))
        await goOn(page, 1)
        counted.asked = 0
        await goOn(page, 20)
        expect(counted.asked).toBeGreaterThanOrEqual(2)
      })

    test('404 answers do not stop the questions for good', async ({ page }) => {
      test.setTimeout(90_000)
      const counted = await openCounted(page, { status: 404 })
      await goOn(page, 200) // a slow deploy
      expect(counted.asked).toBeGreaterThanOrEqual(5)
      expect(counted.asked).toBeLessThanOrEqual(12)
      counted.answer = undefined
      counted.asked = 0
      await goOn(page, 34)
      expect(counted.asked).toBeGreaterThanOrEqual(1)
    })

    test('a page that wakes behind a lock screen asks as soon as a person sees it', async ({ page }) => {
      test.setTimeout(60_000)
      const counted = await openCounted(page)
      await background(page, true)
      for (let i = 0; i < 4; i++) {
        await page.evaluate(() => dispatchEvent(new Event('online')))
        await goOn(page, 6)
      }
      await page.evaluate(() => dispatchEvent(new Event('online')))
      await goOn(page, 1)
      counted.asked = 0
      await background(page, false)
      await goOn(page, 2)
      expect(counted.asked).toBeGreaterThanOrEqual(1)
    })

    test('a class does not ask in one moment at the end', async ({ page }) => {
      await page.addInitScript(() => {
        Math.random = () => 0.9
      })
      const counted = await openCounted(page)
      await page
        .locator('ubc-timer')
        .evaluate((el) => el.dispatchEvent(new CustomEvent('ubc-time-up', { bubbles: true })))
      await goOn(page, 1)
      expect(counted.asked).toBe(0)
      await goOn(page, 1)
      expect(counted.asked).toBe(1)
    })
  })

  test('after more time the page comes back to where the person was, and to the button', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 600 })
    await visitAs(page, '/quiz/3')
    await page.evaluate(() => customElements.whenDefined('ubc-timer').then(() => {}))
    await page.evaluate(() => scrollTo({ top: 150, behavior: 'instant' }))
    await page.waitForTimeout(200)
    const place = await page.evaluate(() => scrollY)
    expect(place).toBeGreaterThan(50)
    await Promise.all([page.waitForEvent('load'), moreTime(page).evaluate((el: HTMLElement) => el.click())])
    await expect.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - place)).toBeLessThanOrEqual(2)
    await expect(moreTime(page)).toBeFocused()
  })

  test('ask.js that gets an error leaves the timer as it was', async ({ page }) => {
    await app.post('/room/clock', { do: 'start', minutes: '5' }, 'Ada Lee')
    app.setNow(at('17:35:48.500'))
    await app.post('/room/clock', { do: 'pause' }, 'Ada Lee')
    await visitAs(page, '/room', 'Ada Lee')
    // A failed answer that holds another time: a minute from now.
    const other = JSON.stringify({ now: '2027-01-14T17:36:00Z', ends: '2027-01-14T17:37:00Z', total: 60 })
    await page.route('**/time', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: other }))
    const done = page.waitForResponse('**/time')
    await page
      .locator('ubc-timer')
      .evaluate((timer) => timer.dispatchEvent(new CustomEvent('ubc-time-ask', { bubbles: true, detail: {} })))
    await (await done).finished()
    await page.waitForTimeout(200)
    await isIn(page, 'paused')
    await expect(page.locator('ubc-timer')).toContainText('4:12')
  })
})
