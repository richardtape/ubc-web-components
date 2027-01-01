// The server's part of a timed quiz and of a clock for the class, for Express. Use `express.urlencoded({ extended: false })`
// before these routes, and set `request.person` from your sign-in: { id, name, isStaff }. All that is kept has the `id` as
// its key, as text, because two people can have one name. `isStudent(id)` gets the id as text, and it can be async. It says
// whether your app has a student with that id. `fields` must hold the name of each field of the quiz. Only those are saved,
// so do not put a form token in it.
// It keeps everything in memory. Keep it in your database, and make each change there one atomic update.

const minute = 60_000
/** Answers that arrive this long after the end are still on time. */
const grace = 15_000

const clockTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', minute: '2-digit' })
/** "11:05 am", on the clock of the class. */
const timeInWords = (ms) => clockTime.format(ms).replace(/\s?([AP])M/, (_, half) => ` ${half.toLowerCase()}m`)
const iso = (ms) => new Date(ms).toISOString()

export function timerRoutes(app, { isStudent, fields, limit = 30 * minute, moreTime = true, clock = Date.now }) {
  if (!Array.isArray(fields) || !fields.length) {
    throw new Error('timerRoutes needs `fields`, the names of your quiz\u2019s own fields, such as [\'gas\', \'ice\', \'example\'].')
  }
  /** Fields that came in a post and are not in `fields`. Each is said once, so that you see it at the first try. */
  const unknown = new Set()
  /** The quiz of each person, by id. */
  const quizzes = new Map()
  /** The extra time of each person: 1.5 or 2 times the limit, or 0 for no limit. It is never sent to another person. */
  const factors = new Map()
  /** The clock for the class. It has `end` while it runs, and `left` while it is paused. */
  let room = { round: 0, total: 5 * minute, left: 5 * minute, finish: 'large' }

  const quizOf = (person) => {
    const id = String(person.id)
    const { name } = person
    if (!quizzes.has(id)) quizzes.set(id, { name, opened: clock(), presses: 0, pressed: 0, saved: [] })
    return quizzes.get(id)
  }
  /** This person's own time. The end is worked out each time, so a change of extra time counts at once. */
  const timeOf = (person) => {
    const { opened, presses } = quizOf(person)
    const factor = factors.get(String(person.id)) ?? 1
    if (!factor) return undefined // no limit
    const total = limit * factor + presses * 10 * minute
    return { total, end: opened + total }
  }
  const isLate = (time) => !!time && clock() > time.end + grace
  const hasWords = ({ answers }) => Object.values(answers).flat().some((words) => words.trim())
  /** Each version with words is kept, and each quiz that is sent, also a blank one. A blank one takes no words away.
   *  `late` is fixed when the words are saved: extra time that is given later does not change it. */
  const save = (quiz, body, sent, late) => {
    for (const name of Object.keys(body)) {
      if (fields.includes(name) || unknown.has(name) || unknown.size >= 20) continue
      unknown.add(name)
      console.error(`timerRoutes: a post has the field ${JSON.stringify(name)}, which is not in \`fields\`. It is not saved.`)
    }
    const answers = Object.fromEntries(fields.filter((name) => Object.hasOwn(body, name)).map((name) => [name, body[name]]))
    if (sent || hasWords({ answers })) quiz.saved.push({ answers, sent, late })
  }
  /** A person's own time, as `ubc-timer` takes it, and the end in words. The page and `data-time` both use it, so the two always agree. */
  const ownTime = ({ end, total }) => ({ now: iso(clock()), ends: iso(end), total: total / 1000, words: `Your time ends at ${timeInWords(end)}.` })
  /** What the class's clock says now. `round` is another number after each start, so nobody hears that time was added. */
  const roomTime = () => ({
    now: iso(clock()),
    ...(room.left === undefined ? { ends: iso(room.end) } : { left: room.left / 1000 }),
    total: room.total / 1000,
    round: room.round,
    finish: room.finish,
    words: room.left === undefined ? `Talk until ${timeInWords(room.end)}.` : 'The time is paused.',
  })

  const signedIn = (request, response) => [undefined, null, ''].includes(request.person?.id) ? void response.sendStatus(401) : true
  const staff = (request, response) => request.person?.isStaff ? true : void response.sendStatus(403)
  // A page with `now` in it is old the moment it is sent. No browser or proxy may keep it.
  const fresh = (response) => response.set('Cache-Control', 'no-store')
  const json = (response, data) => fresh(response).json(data)

  /** The view gets `onTime`, the last answers that arrived on time, and `late`, true when a send was late.
   *  `why` says why a press changed nothing. */
  const showQuiz = (request, response, why) => {
    const time = timeOf(request.person)
    const { saved } = quizOf(request.person)
    const onTime = saved.filter((version) => version.sent && !version.late)
    fresh(response).render('quiz', {
      why,
      moreTime,
      answers: saved.findLast(hasWords)?.answers ?? {},
      onTime: (onTime.findLast(hasWords) ?? onTime.at(-1))?.answers,
      late: saved.some((version) => version.sent && version.late),
      ...(time && ownTime(time)),
    })
  }

  app.get('/quiz/3', (request, response) => {
    if (signedIn(request, response)) showQuiz(request, response)
  })

  // For `data-time` on the timer of the quiz. A person gets their own end, never the class's clock.
  app.get('/quiz/3/time', (request, response) => {
    if (!signedIn(request, response)) return
    const time = timeOf(request.person)
    json(response, time ? ownTime(time) : { limit: null })
  })

  // A person who opens the address of a press again goes to the quiz.
  app.get('/quiz/3/more-time', (request, response) => response.redirect(303, '/quiz/3'))

  // Rule: 10 minutes more for each press, ten times or more. Two presses in one second count once. The words are kept.
  app.post('/quiz/3/more-time', (request, response) => {
    if (!signedIn(request, response)) return
    const quiz = quizOf(request.person)
    const time = timeOf(request.person)
    save(quiz, request.body, false, isLate(time))
    if (time) {
      const why = !moreTime ? 'This quiz has a fixed time, so no time was added.'
        : isLate(time) ? 'The time had ended, so no time was added.' : undefined
      if (why) return showQuiz(request, response.status(409), why)
      if (clock() - quiz.pressed >= 1000) {
        quiz.presses++
        quiz.pressed = clock()
      }
    }
    response.redirect(303, '/quiz/3')
  })

  // Rule: the server's clock decides. Late answers are kept and marked, never thrown away.
  app.post('/quiz/3', (request, response) => {
    if (!signedIn(request, response)) return
    save(quizOf(request.person), request.body, true, isLate(timeOf(request.person)))
    response.redirect(303, '/quiz/3')
  })

  app.get('/quiz/3/answers', (request, response) => {
    if (!staff(request, response)) return
    // Words that were saved and never sent have `sent: false`.
    json(response, Object.fromEntries([...quizzes].map(([id, { name, saved }]) => [id, { name, saved }])))
  })

  // Rule: only staff give extra time, on a page that is never on the projector.
  app.post('/quiz/3/extra-time', async (request, response, next) => {
    if (!staff(request, response)) return
    const factor = new Map([['1', 1], ['1.5', 1.5], ['2', 2], ['none', 0]]).get(request.body.time)
    if (factor === undefined) return response.sendStatus(400)
    const person = String(request.body.person)
    // Express 4 does not catch a rejected promise, and Node then stops the whole app.
    try {
      if (!await isStudent(person)) return response.status(400).send('There is no student with that id. Nothing changed.')
      factors.set(person, factor)
      response.redirect(303, '/presenter')
    } catch (error) {
      next(error)
    }
  })

  // The projector and the presenter see the class's time only: nothing about any one person.
  app.get('/room', (request, response) => fresh(response).render('projector', roomTime()))

  app.get('/presenter', (request, response) => {
    if (!staff(request, response)) return
    fresh(response).render('presenter', roomTime())
  })

  // The class's clock, for `data-time` on the projector's timer.
  app.get('/time', (request, response) => json(response, roomTime()))

  // Rule: only staff start, pause, add and end.
  app.post('/room/clock', (request, response) => {
    if (!staff(request, response)) return
    const { do: action, minutes, finish } = request.body
    const now = clock()
    const isPaused = room.left !== undefined
    const left = isPaused ? room.left : Math.max(0, room.end - now)
    if (action === 'start') {
      const length = Number(minutes)
      if (!(length >= 1 && length <= 600)) return response.status(400).send('Write 1 to 600 minutes. Nothing changed.')
      room = { round: room.round + 1, total: length * minute, end: now + length * minute, finish: finish === 'quiet' ? 'quiet' : 'large' }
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
