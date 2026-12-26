// A person chooses the people of a group from 2,000. A page of this server works with no script.
// It holds the groups in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'
import { people, search } from './people.js'

/** The most people that one search gives, and the most that a person can choose. */
const mostFound = 50
const mostChosen = 6
const byValue = new Map(people.map((each) => [each.value, each]))

/**
 * Whether `me` may see the name of this person. The search, the page and the check of a post all ask this one function. With a rule in the
 * search only, anyone could post a value and read the name in the answer. Your app has its own rule here, such as "in the same class".
 */
const mayFind = (me, person) => person.value === me || !person.isPrivate
const find = (me, words) => search(words.slice(0, 100)).filter((person) => mayFind(me, person))
/** The people with these values. It leaves out a value that is wrong, a person who is gone, and one whom `me` may not find. */
const peopleOf = (me, values) => values.map((value) => byValue.get(value)).filter((person) => person && mayFind(me, person))

/** Who is in each group, and nobody takes out: the teaching assistant. The page shows this box closed, and a browser does not post a closed box. */
const locked = [{ ...byValue.get('p1037'), note: 'Your teaching assistant' }]
const isLocked = (value) => locked.some((person) => person.value === value)

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
function isFromHere({ 'sec-fetch-site': site, origin, host }) {
  return site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app
}

const page = (title, main) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/find.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>${title}</h1>
${main}
  </ubc-app>
</body>
</html>`

const problem = (status, title, words) => ({ status, html: page(title, `<p>${words}</p>\n<p><a href="/group">Back to your group</a></p>`) })

const signInPage = page('Sign in first', `<p>Only people of this class can see the names.</p>
<form method="post" action="/sign-in"><button>Sign in</button></form>`)

/** `state` is `checked`, `checked disabled` or nothing. */
const box = ({ value, label, note }, state = '') =>
  `<label><input type="checkbox" name="person" value="${escape(value)}"${state && ` ${state}`}> ${escape(label)} <small>${escape(note)}</small></label>`

/**
 * `chosen` is a list of people. `words` is what a person searched for with no script. `said` is a message of the page.
 * What is chosen is in the page always, so the next post has it again.
 */
function groupPage(me, { chosen, words = '', said = '' }) {
  const found = find(me, words).filter((person) => !chosen.includes(person) && !isLocked(person.value))
  const shown = found.slice(0, mostFound)
  const news = !words.trim() ? '' : !found.length ? `Nobody else has “${escape(words)}”. Try ${/\s/.test(words.trim()) ? 'one' : 'another'} word.`
    : found.length > shown.length ? `Here are ${shown.length} of ${found.length} people. Type more of a name to see fewer.` : `${found.length} found.`
  return page('Your group', `${said}
<form method="post" action="/group">
  <ubc-pick name="person" layout="list" max="${mostChosen}" required unit="people">
    <div slot="find">
      <label for="words">Search people</label>
      <input id="words" type="search" name="words" value="${escape(words)}" maxlength="100">
      <button class="quiet" name="action" value="find" formnovalidate>Search</button>
      ${news && `<p>${news}</p>`}
    </div>
    <fieldset>
      <legend>People in your group</legend>
      <p>The search shows at most ${mostFound} people. Type more of a name to see fewer.</p>
      ${[...locked.map((each) => box(each, 'checked disabled')), ...chosen.map((each) => box(each, 'checked')), ...shown.map((each) => box(each))].join('\n      ')}
    </fieldset>
  </ubc-pick>
  <button>Save the group</button>
</form>`)
}

/** The groups, by the person who made each one. `saved` has the first ones: `{ person: [value, …] }`. */
export function makeGroups(saved = {}) {
  const groups = new Map(Object.entries(saved))

  function post(person, fields) {
    // The server adds who is locked, and takes no word of the post for it.
    const values = [...new Set(fields.getAll('person'))].filter((value) => !isLocked(value))
    // Anyone can send any value and any number of them. So the server has each rule too.
    const chosen = peopleOf(person, values)
    // The button Search of a page with no script. Nothing is saved yet.
    if (fields.get('action') === 'find') return { status: 200, html: groupPage(person, { chosen, words: fields.get('words') ?? '' }) }
    // The same words for a person who is not there and for one who is private. So nobody learns which it is.
    const wrong = chosen.length < values.length ? 'We do not know one of these people. Look at the group, and save it again.'
      : !chosen.length ? 'Choose at least one.'
      : chosen.length > mostChosen ? `Choose at most ${mostChosen}. You have ${chosen.length}.` : ''
    if (wrong) return { status: 422, html: groupPage(person, { chosen, said: `<ubc-message kind="failed">${wrong}</ubc-message>` }) }
    groups.set(person, chosen.map(({ value }) => value))
    return { status: 303, location: '/group?done=save' }
  }

  return {
    /** The values of all who are in the group. */
    of: (person) => [...locked.map(({ value }) => value), ...groups.get(person) ?? []],

    /** `person` is who is signed in, and `fields` is a URLSearchParams. It gives `{ status, html, json, location }`. */
    answer(person, { method, path, query, headers, fields }) {
      // First who the person is. This comes before all else, so nobody else gets a name.
      if (!person) return path === '/people/find' ? { status: 401, json: { error: 'Sign in first' } } : { status: 401, html: signInPage }
      if (method === 'POST' && !isFromHere(headers)) return problem(403, 'This did not come from our page', 'Nothing has changed.')
      if (path === '/people/find' && method === 'GET') return { status: 200, json: find(person, query.get('words') ?? '').slice(0, mostFound).map(({ value, label, note }) => ({ value, label, note })) }
      if (path !== '/group') return problem(404, 'There is no such page', 'Perhaps the address is wrong.')
      if (method === 'POST') return post(person, fields)
      if (method !== 'GET') return problem(405, 'We cannot do that here', 'Nothing has changed.')
      const said = query.get('done') === 'save' ? '<ubc-message kind="saved">The group is saved.</ubc-message>' : ''
      return { status: 200, html: groupPage(person, { chosen: peopleOf(person, groups.get(person) ?? []), said }) }
    },
  }
}

/** Reads an ordinary form. A form of this app is short, so a long one is refused: then it gives undefined.
 * It reads a long one to its end, and keeps none of it, because a browser shows the answer only after it has sent everything. */
async function readForm(request) {
  let body = ''
  let isLong = false
  for await (const piece of request.setEncoding('utf8')) {
    if (!isLong) body += piece
    if (body.length > 10_000) [isLong, body] = [true, '']
  }
  return isLong ? undefined : new URLSearchParams(body)
}

/** The server, with the rules of `makeGroups`. */
export function makeServer(groups) {
  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))
  ui.set('/find.js', readFileSync(new URL('find.js', import.meta.url)))

  return createServer(async (request, response) => {
    // All of the work is in this `try`. A fault outside it, as when the database is away, ends the server for everyone.
    try {
      // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
      response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
      const url = URL.parse(request.url, 'http://localhost')
      if (!url) return response.writeHead(400).end()
      if (ui.has(url.pathname)) return response.writeHead(200, { 'content-type': `${kinds[extname(url.pathname)]}; charset=utf-8` }).end(ui.get(url.pathname))

      // Put the sign-in of your app here. This stand-in believes any name, and proves nothing.
      if (url.pathname === '/sign-in' && request.method === 'POST' && isFromHere(request.headers)) {
        // Add `Secure` to the cookie when your app has https.
        return response.writeHead(303, { location: '/group', 'set-cookie': `person=${randomUUID()}; HttpOnly; SameSite=Lax; Path=/` }).end()
      }
      const person = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]

      let fields
      try {
        if (request.method === 'POST') fields = await readForm(request)
      } catch {
        return response.destroy() // the browser went away while it sent the form
      }
      const { status, html = '', json, location } = request.method === 'POST' && !fields
        ? problem(413, 'This is too long', 'Nothing has changed.')
        : groups.answer(person, { method: request.method, path: url.pathname, query: url.searchParams, headers: request.headers, fields })
      // `no-store`: the names are for this person, and nobody finds them in the cache of a shared computer.
      response.writeHead(status, { 'content-type': json ? 'application/json' : 'text/html; charset=utf-8', 'cache-control': 'no-store', ...(location && { location }) })
        .end(json ? JSON.stringify(json) : html)
    } catch (error) {
      // A fault of our own. The log has all of it, and the person learns only that it went wrong.
      console.error(error)
      if (response.headersSent) return response.destroy() // a part of the answer is on its way, so there can be no other
      const { status, html } = problem(500, 'Something went wrong', 'Go back, and look at your group.')
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html)
    }
  })
}

function start() {
  const server = makeServer(makeGroups())
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/group`))
}

// Only `node server.js` starts it. An import, as in a test, gets the rules alone.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) start()
