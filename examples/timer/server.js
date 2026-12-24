// The server's part of a timed quiz and of a clock for the class, for Express. Use `express.urlencoded({ extended: false })`
// before these routes, and set `request.person` from your sign-in: { name, isStaff }.
// It keeps everything in memory. Keep it in your database, and make each change there one atomic update.

const minute = 60_000
/** Answers that arrive this long after the end are still on time. */
const grace = 15_000

const clockTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', minute: '2-digit' })
/** "11:05 am", on the clock of the class. */
const timeInWords = (ms) => clockTime.format(ms).replace(/\s?([AP])M/, (_, half) => ` ${half.toLowerCase()}m`)
const iso = (ms) => new Date(ms).toISOString()

export function timerRoutes(app, { limit = 30 * minute, clock = Date.now } = {}) {
  /** The quiz of each person, by name. */
  const quizzes = new Map()
  /** The extra time of each person: 1.5 or 2 times the limit, or 0 for no limit. It is never sent to another person. */
  const factors = new Map()
  /** The clock for the class. It has `end` while it runs, and `left` while it is paused. */
  let room = { total: 5 * minute, left: 5 * minute, finish: 'large' }

  const quizOf = ({ name }) => {
    if (!quizzes.has(name)) quizzes.set(name, { opened: clock(), presses: 0, pressed: 0, answers: {}, sent: [] })
    return quizzes.get(name)
  }
  /** This person's own time. The end is worked out each time, so a change of extra time counts at once. */
  const timeOf = (person) => {
    const { opened, presses } = quizOf(person)
    const factor = factors.get(person.name) ?? 1
    if (!factor) return undefined // no limit
    const total = limit * factor + presses * 10 * minute
    return { total, end: opened + total }
  }
  /** What the class's clock says now, as `ubc-timer` takes it. */
  const roomTime = () => ({
    now: iso(clock()),
    ...(room.left === undefined ? { ends: iso(room.end) } : { left: room.left / 1000 }),
    total: room.total / 1000,
  })
  const roomPage = () => ({ ...roomTime(), finish: room.finish, endsAt: room.left === undefined ? timeInWords(room.end) : undefined })

  const signedIn = (request, response) => request.person ? true : void response.sendStatus(401)
  const staff = (request, response) => request.person?.isStaff ? true : void response.sendStatus(403)
  // A page with `now` in it is old the moment it is sent. No browser or proxy may keep it.
  const fresh = (response) => response.set('Cache-Control', 'no-store')

  app.get('/quiz/3', (request, response) => {
    if (!signedIn(request, response)) return
    const time = timeOf(request.person)
    const { answers, sent } = quizOf(request.person)
    fresh(response).render('quiz', {
      answers,
      sent,
      ...(time && { now: iso(clock()), ends: iso(time.end), total: time.total / 1000, endsAt: timeInWords(time.end) }),
    })
  })

  // Rule: 10 minutes more for each press, ten times or more. Two presses in one second count once. The words are kept.
  app.post('/quiz/3/more-time', (request, response) => {
    if (!signedIn(request, response)) return
    const quiz = quizOf(request.person)
    const time = timeOf(request.person)
    quiz.answers = request.body
    if (time && clock() <= time.end + grace && clock() - quiz.pressed >= 1000) {
      quiz.presses++
      quiz.pressed = clock()
    }
    response.redirect(303, '/quiz/3')
  })

  // Rule: the server's clock decides. Late answers are kept and marked, never thrown away.
  app.post('/quiz/3', (request, response) => {
    if (!signedIn(request, response)) return
    const quiz = quizOf(request.person)
    const time = timeOf(request.person)
    quiz.answers = request.body
    quiz.sent.push({ answers: request.body, late: !!time && clock() > time.end + grace })
    response.redirect(303, '/quiz/3')
  })

  app.get('/quiz/3/answers', (request, response) => {
    if (!staff(request, response)) return
    response.json(Object.fromEntries([...quizzes].map(([name, { sent }]) => [name, sent])))
  })

  // Rule: only staff give extra time, on a page that is never on the projector.
  app.post('/quiz/3/extra-time', (request, response) => {
    if (!staff(request, response)) return
    const factor = new Map([['1', 1], ['1.5', 1.5], ['2', 2], ['none', 0]]).get(request.body.time)
    if (factor === undefined) return response.sendStatus(400)
    factors.set(request.body.person, factor)
    response.redirect(303, '/presenter')
  })

  // The projector and the presenter see the class's time only: nothing about any one person.
  app.get('/room', (request, response) => fresh(response).render('projector', roomPage()))

  app.get('/presenter', (request, response) => {
    if (!staff(request, response)) return
    fresh(response).render('presenter', roomPage())
  })

  app.get('/time', (request, response) => fresh(response).json(roomTime()))

  // Rule: only staff start, pause, add and end.
  app.post('/room/clock', (request, response) => {
    if (!staff(request, response)) return
    const { do: action, minutes, finish } = request.body
    const now = clock()
    const isPaused = room.left !== undefined
    const left = isPaused ? room.left : Math.max(0, room.end - now)
    if (action === 'start' && minutes > 0) {
      room = { total: minutes * minute, end: now + minutes * minute, finish: finish === 'quiet' ? 'quiet' : 'large' }
    } else if (action === 'pause' && !isPaused && left) {
      room = { ...room, end: undefined, left }
    } else if (action === 'go' && isPaused) {
      room = { ...room, end: now + left, left: undefined }
    } else if (action === 'add') {
      const more = left + minute
      room = { ...room, total: Math.max(room.total, more), ...(isPaused ? { left: more } : { end: now + more }) }
    } else if (action === 'end') {
      room = { ...room, end: now, left: undefined }
    }
    response.redirect(303, '/presenter')
  })
}
