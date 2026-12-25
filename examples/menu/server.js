// The files of a person, and what a person can do with them. A page of this server works with no script.
// It holds the files in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

const readers = ({ opened }) => (opened ? `${opened} ${opened === 1 ? 'student has' : 'students have'} opened it.` : 'Nobody has opened it yet.')
const question = ({ name }) => `Delete “${name}”?`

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
  <script type="module" src="/delete.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>${title}</h1>
${main}
  </ubc-app>
</body>
</html>`

const row = (file) => {
  const name = escape(file.name)
  const path = `/files/${escape(file.id)}`
  return `<tr>
  <th scope="row"><a href="${path}">${name}</a></th>
  <td>
    <form method="post" action="${path}">
      <ubc-menu about="${name}">
        <details>
          <summary>Actions</summary>
          <ul>
            <li><a href="${path}/rename">Rename</a></li>
            <li><button name="action" value="copy">Copy the link</button></li>
            <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
            <li><button name="action" value="delete" data-asks="${escape(question(file))}" data-note="${readers(file)}" data-yes="Delete" data-no="Keep it">Delete</button></li>
          </ul>
        </details>
      </ubc-menu>
    </form>
  </td>
</tr>`
}

const back = '<p><a href="/files">Back to your files</a></p>'
const problem = (status, title, words) => ({ status, html: page(title, `<p>${words}</p>\n${back}`) })

/** The page that asks. A person sees it when the element did not ask, as when its script does not load. Only its first button sends `asked=yes`. */
const askPage = (file) => page(escape(question(file)), `<p>${readers(file)}</p>
<form method="post" action="/files/${escape(file.id)}">
  <input type="hidden" name="asked" value="yes">
  <button class="danger" name="action" value="delete">Delete</button>
</form>
<form action="/files">
  <button class="quiet">Keep it</button>
</form>`)

const renamePage = (file, wrong = '') => page('Change the name', `${wrong && `<ubc-message kind="failed">${wrong}</ubc-message>`}
<form method="post" action="/files/${escape(file.id)}">
  <label>New name <input name="name" value="${escape(file.name)}" maxlength="200" required></label>
  <button name="action" value="rename">Save the name</button>
</form>
${back}`)

/** What the page says after an action. The address has only the name of the action, so nobody can put words of their own in the page. */
const done = new Map([['delete', 'The file is deleted.'], ['rename', 'The new name is saved.']])

/** `list` has the first files: `{ id, person, name, opened }`. */
export function makeFiles(list = []) {
  const files = new Map(list.map((file) => [file.id, { ...file }]))

  function show(person, query) {
    const own = [...files.values()].filter((file) => file.person === person)
    const words = done.get(query.get('done'))
    return { status: 200, html: page('Your files', `<ubc-message id="said" kind="saved"${words ? '' : ' hidden'}>${words ?? ''}</ubc-message>
${own.length ? `<ubc-table>
<table>
<thead><tr><th scope="col">File</th><th scope="col">Actions</th></tr></thead>
<tbody>
${own.map(row).join('\n')}
</tbody>
</table>
</ubc-table>` : '<p>You have no files.</p>'}`) }
  }

  function act(file, { action, asked, name = '' }, isScript) {
    if (action === 'delete') {
      // The element adds `asked=yes` only after a person said yes. Without it, ask. This is for a slip, and it is no proof of who asks.
      if (asked !== 'yes') return { status: 200, html: askPage(file) }
      files.delete(file.id)
      return isScript ? { status: 204 } : { status: 303, location: '/files?done=delete' }
    }
    if (action === 'rename') {
      const now = name.trim()
      if (!now || now.length > 200) return { status: 422, html: renamePage(file, 'Write a name of 1 to 200 letters.') }
      file.name = now
      return { status: 303, location: '/files?done=rename' }
    }
    // A server cannot copy, so with no script it shows the link. Your app can listen to `submit`, and copy it with a script.
    if (action === 'copy') return { status: 200, html: page('Copy the link', `<p>Hold this link, or press it with the right mouse button. Then choose to copy it.</p>\n<p><a href="/files/${escape(file.id)}">${escape(file.name)}</a></p>\n${back}`) }
    // The button is `disabled` in the page, but anyone can send this. So the server has the rule too.
    if (action === 'move') return problem(409, 'We did not move the file', 'Week 4 is closed.')
    return problem(400, 'We do not know this action', 'Nothing has changed.')
  }

  return {
    all: () => [...files.values()],
    add: (file) => files.set(file.id, file),

    /** `person` is who is signed in. It gives `{ status, html, location }`. */
    answer(person, { method, path, query, headers, fields }) {
      // First who the person is, then where the post comes from, then what they may do. `asked=yes` replaces none of these.
      if (!person) return problem(401, 'Sign in first', 'Nothing has changed.')
      if (method === 'POST' && !isFromHere(headers)) return problem(403, 'This did not come from our page', 'Nothing has changed.')
      if (path === '/files' && method === 'GET') return show(person, query)

      const [, id, rename] = /^\/files\/([\w-]+)(\/rename)?$/.exec(path) ?? []
      const file = files.get(id)
      // The same answer for a file of another person as for no file. So nobody learns which files there are.
      if (file?.person !== person) return problem(404, 'There is no such file', 'It can be deleted already.')
      if (method === 'POST' && !rename) return act(file, fields, headers.accept === 'application/json')
      if (method !== 'GET') return problem(405, 'We cannot do that here', 'Nothing has changed.')
      return { status: 200, html: rename ? renamePage(file) : page(escape(file.name), `<p>Your app shows the file here.</p>\n${back}`) }
    },
  }
}

/** Reads an ordinary form. A form of this app is short, so a long one is refused. */
async function readForm(request) {
  let body = ''
  for await (const piece of request.setEncoding('utf8').iterator({ destroyOnReturn: false })) if ((body += piece).length > 10_000) return undefined
  return Object.fromEntries(new URLSearchParams(body))
}

function start() {
  const files = makeFiles()

  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))
  ui.set('/delete.js', readFileSync(new URL('delete.js', import.meta.url)))

  const server = createServer(async (request, response) => {
    // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
    // No page of another address can show this one in a frame, so nobody can lead a person to press Delete there.
    response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
    const url = URL.parse(request.url, 'http://localhost')
    if (!url) return response.writeHead(400).end()
    if (ui.has(url.pathname)) return response.writeHead(200, { 'content-type': `${kinds[extname(url.pathname)]}; charset=utf-8` }).end(ui.get(url.pathname))

    // Put the sign-in of your app here. This stand-in believes any name, and proves nothing.
    // Only a page makes a new person. A post with no person is refused.
    let person = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]
    if (!person && request.method === 'GET') {
      person = randomUUID()
      response.setHeader('set-cookie', `person=${person}; HttpOnly; SameSite=Lax; Path=/`) // add `Secure` when your app has https
      for (const [name, opened] of [['Ice core data', 21], ['Lecture 5 slides', 48], ['Map of field sites', 0]]) files.add({ id: randomUUID(), person, name, opened })
    }

    try {
      const fields = request.method === 'POST' ? await readForm(request) : {}
      const { status, html = '', location } = fields
        ? files.answer(person, { method: request.method, path: url.pathname, query: url.searchParams, headers: request.headers, fields })
        : problem(413, 'This is too long', 'Nothing has changed.')
      // `no-store`: the page is for one person, and Back must not show a file that is gone.
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', ...(location && { location }), ...(status === 413 && { connection: 'close' }) }).end(html)
    } catch {
      response.destroy() // the browser went away while it sent the form
    }
  })
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/files`))
}

// Only `node server.js` starts it. An import, as in a test, gets the rules alone.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) start()
