// The rules for the files of people, and the page that takes them. server.js gives the requests to `answer`.
// It holds the files in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { Refused, readParts, textOf } from './multipart.js'

const MB = 1024 * 1024
/** `file` is the `max-mb` of the page, and `count` its `max-files`. With `max-files="1"`, write 2 for `count`: the new file comes before the old one goes. */
const most = { file: 9 * MB, post: 10 * MB, count: 5, person: 40 * MB }

const tooMany = `You can add at most ${most.count} files. Remove one first.`
const isId = /^[\w-]{8,64}$/

/** What the first bytes say. The name and the type that a browser sends are only words, and anyone can write them. */
const kinds = [
  { type: 'application/pdf', ends: ['pdf'], is: (bytes) => bytes.toString('latin1', 0, 5) === '%PDF-' },
  { type: 'image/jpeg', ends: ['jpg', 'jpeg'], is: (bytes) => bytes.toString('hex', 0, 3) === 'ffd8ff' },
  { type: 'image/png', ends: ['png'], is: (bytes) => bytes.toString('hex', 0, 8) === '89504e470d0a1a0a' },
  { type: 'image/heic', ends: ['heic', 'heif'], is: (bytes) => /^ftyp(hei[cmsx]|hev[cx]|mif1|msf1)$/.test(bytes.toString('latin1', 4, 12)) },
]

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)
const sizeOf = (bytes) => (bytes < MB ? `${Math.ceil(bytes / 1024)} KB` : `${(bytes / MB).toFixed(1)} MB`)

/** The name to show, and to give back. It has no folder, no control letter and no mark that turns the text around. A browser sends `"` as `%22`. */
function nameOf(name, { ends }) {
  const own = [...name.replaceAll('%22', '"').split(/[\\/]/).at(-1).replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, '')].slice(0, 200).join('') || 'file'
  return ends.some((end) => own.toLowerCase().endsWith(`.${end}`)) ? own : `${own}.${ends[0]}`
}

/** Reads one file, and stops as soon as it is too large or the wrong kind. */
async function readFile({ filename, data }) {
  const pieces = []
  let size = 0
  let kind
  for await (const piece of data) {
    if ((size += piece.length) > most.file) throw new Refused(413, `This file is too large. It can have at most ${most.file / MB} MB.`)
    pieces.push(piece) // your app writes each piece to its database here, and removes them if the post fails
    if (!kind && size >= 12) kind = kindOf(pieces)
  }
  if (!size) throw new Refused(422, 'This file is empty.')
  kind ??= kindOf(pieces)
  return { name: nameOf(filename, kind), type: kind.type, end: kind.ends[0], size, bytes: Buffer.concat(pieces) }
}

function kindOf(pieces) {
  const start = Buffer.concat(pieces)
  const kind = kinds.find(({ is }) => is(start))
  if (!kind) throw new Refused(415, 'Send a PDF or a photo: JPEG, PNG or HEIC.')
  return kind
}

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
function isFromHere({ 'sec-fetch-site': site, origin, host }) {
  return site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app
}

/** Reads what still arrives, because a browser reads the answer only after it has sent everything. False: that was too much. */
async function drain(request) {
  let left = 2 * most.post
  for await (const piece of request.iterator({ destroyOnReturn: false })) if ((left -= piece.length) < 0) return false
  return true
}

/** `closes` is an instant. `isStaff(person)` says who can open the files of everyone. */
export function makeFiles({ closes, now = () => new Date(), isStaff = () => false }) {
  const stored = new Map() // our own name → { key, id, person, name, type, end, size, bytes, at, isTaken }
  const work = new Map() // person → { words, isHandedIn, removed }. `removed` has the time of each Remove, by the id of the file.

  const filesOf = (person) => [...stored.values()].filter((file) => file.person === person)
  const workOf = (person) => work.get(person) ?? work.set(person, { words: '', isHandedIn: false, removed: new Map() }).get(person)

  /** Reads the whole post, then checks and stores in one step. A post that fails stores no file. */
  async function take(request, person, isForm) {
    const started = now()
    const mine = workOf(person)
    const ids = []
    const files = []
    let remove, words
    for await (const { name, filename, data } of readParts(request, most.post)) {
      if (ids.length + files.length > most.count) throw new Refused(422, tooMany)
      if (filename) {
        // The id comes before its file. Without the script there is none, and all files come in one post.
        // In the larger form, an id is that of a file that is stored, and never the name of a new one.
        const id = (isForm ? undefined : ids.pop()) ?? randomUUID()
        if (!isId.test(id)) throw new Refused(400, 'This file has no right id. Load the page again.')
        files.push({ id, ...(await readFile({ filename, data })) })
      } else {
        const value = await textOf(data)
        if (name === 'upload-id') ids.push(value)
        if (name === 'remove') remove = value
        if (name === 'answer') {
          words = value.replace(/\r\n/g, '\n').slice(0, 800)
          // A Remove without the script, or a post that is refused, brings the words too. Keep them as a draft, or the person loses them.
          if (!mine.isHandedIn && started < closes) mine.words = words
        }
      }
    }

    // There is no `await` from here on, so no other request can come between a check and its write.
    // In a database, start a transaction and lock the row of the person first (`select … for update`). Then check and write in it.
    // Without the lock, two posts can both count 4 files, and both store. Also put a unique index on the person and the id.
    // We did not test this advice with a database.
    const had = filesOf(person) // only the files of this person: an id of another person finds nothing
    const has = (id) => filesOf(person).some((file) => file.id === id)
    const why = mine.isHandedIn ? 'You already handed in this work.' : started >= closes ? 'Week 3 is closed. Ask Dr. Lee.' : ''

    if (remove !== undefined) {
      const file = had.find(({ id }) => id === remove)
      if (file && why) throw new Refused(403, why)
      if (file) stored.delete(file.key)
      if (isId.test(remove)) mine.removed.set(remove, now())
      return 204 // also when it is gone or not theirs, so a second try works, and it tells nothing
    }

    // An id that is here is a second try: store nothing. An id twice in one post is one file.
    const fresh = files.filter(({ id }, at) => !has(id) && files.findIndex((file) => file.id === id) === at)
    // The person removed it while it arrived. The page says that it is gone, so it must not come back.
    if (fresh.some(({ id }) => mine.removed.get(id) >= started)) throw new Refused(409, 'You removed this file.')
    if (fresh.length && why) throw new Refused(403, why)
    if (had.length + fresh.length > most.count) throw new Refused(422, tooMany)
    if ([...had, ...fresh].reduce((sum, { size }) => sum + size, 0) > most.person) throw new Refused(422, `Your files can have at most ${most.person / MB} MB together. Remove one first.`)
    if (isForm) {
      if (mine.isHandedIn) return 303 // the same post twice is not an error
      if (why) throw new Refused(403, why)
      if (!ids.every(has)) throw new Refused(422, 'One of your files is not here now. Look at your files, then send again.')
    } else if (!files.length) throw new Refused(422, 'Choose a file first.')
    for (const file of fresh) {
      const key = randomUUID() // our own name: the name from the person is never an address or a path
      stored.set(key, { ...file, key, person, at: started, isTaken: false })
    }
    if (!isForm) return 201

    // The larger form takes the files that it names, and those that came with it. Without the script it names none, and takes all.
    for (const file of filesOf(person)) file.isTaken = !ids.length || ids.includes(file.id) || fresh.some(({ id }) => id === file.id)
    mine.words = words ?? mine.words
    mine.isHandedIn = true
    return 303
  }

  /** The page of one person. It never has a file or a name of another person. */
  function page(person, failed) {
    const { words, isHandedIn } = workOf(person)
    const files = filesOf(person)
    return whole(isHandedIn ? `<h1>Handed in</h1>
<p>${escape(words)}</p>
<ul>
${files.filter(({ isTaken }) => isTaken).map(({ key, name, size }) => `<li><a href="/files/${key}">${escape(name)}</a> <small>${sizeOf(size)}</small></li>`).join('\n')}
</ul>` : `<h1>Week 3: ice and heat</h1>
<form method="post" action="/answer" enctype="multipart/form-data">
<ubc-writing name="answer" max="800">
  <label for="answer">What did your measurement show?</label>
  <textarea id="answer" name="answer">
${escape(words)}</textarea>
</ubc-writing>
<ubc-upload to="/files" layout="line" max-files="${most.count}" max-mb="${most.file / MB}">
  <label>Your files <small>PDF or photos, up to ${most.count}, each at most ${most.file / MB} MB. Only you and the staff can open them. A file that you do not hand in is removed after one day.</small>
    <input type="file" name="photo" accept=".pdf,image/*" multiple></label>
  <noscript><p>Send at most ${most.post / MB} MB at one time.</p></noscript>
  <ul>
${files.map(({ id, name, size }) => `<li data-file="${id}">${escape(name)} <small>${sizeOf(size)}</small> <button name="remove" value="${id}" formaction="/files" formnovalidate>Remove</button></li>`).join('\n')}
  </ul>
</ubc-upload>
<button>Send answer</button>
</form>`, failed)
  }

  /** Answers one request. `person` is who your sign-in says, and never a field of the form. */
  async function answer(request, response, person) {
    const isScript = request.headers.accept?.includes('application/json')
    const send = (status, body = '', headers = {}) => response.writeHead(status, { 'cache-control': 'private, no-store', 'content-type': isScript ? 'application/json' : 'text/html; charset=utf-8', ...headers }).end(body)
    const refuse = (status, words) => send(status, isScript ? JSON.stringify({ error: words }) : person ? page(person, words) : whole('<h1>Your files</h1>', words))
    try {
      // Never answer the script with a sign-in page. It cannot show one.
      if (!person) throw new Refused(401, 'You are signed out. Sign in again in a new tab. Then try again.')
      const [pathname] = request.url.split('?')

      if (request.method === 'POST' && ['/files', '/answer'].includes(pathname)) {
        if (!isFromHere(request.headers)) throw new Refused(403, 'This did not come from our page. Load the page again.')
        const status = await take(request, person, pathname === '/answer')
        if (!(await drain(request))) response.setHeader('connection', 'close')
        // 201 means stored, and 204 means removed. Without the script, 303 opens the page again, so a reload sends nothing twice.
        return isScript && status !== 303 ? send(status, status === 201 ? '{}' : '') : send(303, '', { location: '/week-3' })
      }
      if (request.method === 'GET' && pathname === '/week-3') return send(200, page(person))

      const file = request.method === 'GET' && stored.get(pathname.replace(/^\/files\//, ''))
      // The same answer for a file that is gone and for one that is not theirs.
      if (!file || (file.person !== person && !isStaff(person))) throw new Refused(404, 'There is no such page.')
      const name = encodeURIComponent(file.name).replace(/['()*]/g, (mark) => `%${mark.charCodeAt().toString(16).toUpperCase()}`)
      // `attachment` and `nosniff`: the browser saves the file. It never opens it as a page of your app, with a script in it.
      send(200, file.bytes, { 'content-type': file.type, 'content-disposition': `attachment; filename="file.${file.end}"; filename*=UTF-8''${name}`, 'x-content-type-options': 'nosniff' })
    } catch (error) {
      if (!(await drain(request).catch(() => false))) response.setHeader('connection', 'close')
      if (error instanceof Refused) return refuse(error.status, error.message)
      if (error.code !== 'ECONNRESET') console.error(error.message) // no name of a file or a person goes in a log
      refuse(500, 'We could not do this. Try again.')
    }
  }

  return {
    answer,
    /** Removes the files that came before this time, and that no form took. It also forgets each Remove from before it. */
    clear(time) {
      for (const { removed } of work.values()) for (const [id, at] of removed) if (at < time) removed.delete(id)
      for (const { key, at, isTaken } of stored.values()) if (!isTaken && at < time) stored.delete(key)
    },
  }
}

const whole = (main, failed) => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Week 3, Lab reports</title>
<!-- These two addresses are for this folder only. In your app, write /ui/theme.css and /ui/ubc.js. -->
<link rel="stylesheet" href="../../../dist/theme.css">
<script type="module" src="../../../dist/ubc.js"></script>
<ubc-app name="Lab reports">
${failed ? `<ubc-message kind="failed"><p>${escape(failed)}</p></ubc-message>` : ''}
${main}
</ubc-app>`
