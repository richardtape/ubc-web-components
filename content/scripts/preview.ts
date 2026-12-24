// Shows the example pages at http://localhost:5186, or at the port in PORT. Only this computer can reach it.
// Build first: `npm run build`, then `node content/scripts/build.ts`. Then run `node content/scripts/preview.ts`, or `node content/scripts/preview.ts molecule`.
import { globSync, readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const policy = "default-src 'self'; style-src 'self'; script-src 'self'"
const html = 'text/html; charset=utf-8'
const types: Record<string, string> = { html, css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' }
/** Names of files and folders, with no name that begins with a dot. So no path leaves its folder. */
const plain = /^(?:[\w-]+(?:\.[\w-]+)*\/)*[\w-]+(?:\.[\w-]+)*$/

/** The first page: a link to each example, by its title. */
function list(pages: string, kind: string): string {
  const links = globSync('*.html', { cwd: pages }).sort().map((file) =>
    `<li><a href="/${file}">${/<title>(.*?)<\/title>/.exec(readFileSync(join(pages, file), 'utf8'))?.[1] ?? file}</a></li>`)
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Examples of ubc-${kind}</title><link rel="stylesheet" href="/ui/theme.css"></head>
<body><main><h1>Examples of ubc-${kind}</h1>
<ul>
${links.join('\n')}
</ul></main></body>
</html>
`
}

/** What the server says to one path. `dist` is the built package. A test gives its own. `kind` is the folder of examples. */
export async function answer(path: string, dist: string = join(root, 'dist'), kind = 'formula'): Promise<{ status: number; headers: Record<string, string>; body: string | Buffer }> {
  const pages = join(root, 'examples', kind)
  const [folder, name] = path.startsWith('/ui/content/') ? [join(dist, 'content'), path.slice(12)]
    : path.startsWith('/ui/') ? [join(root, '../dist'), path.slice(4)] : [pages, path.slice(1)]
  const body = path === '/' ? list(pages, kind) : plain.test(name) ? await readFile(join(folder, name)).catch(() => undefined) : undefined
  const type = path === '/' ? html : types[name.split('.').at(-1)!] ?? 'application/octet-stream'
  return {
    status: body === undefined ? 404 : 200,
    headers: { 'content-security-policy': policy, 'content-type': body === undefined ? types.txt! : type },
    body: body ?? 'There is no such file.',
  }
}

if (import.meta.main) {
  const port = Number(process.env.PORT ?? 5186)
  // These ports belong to other programs on this computer.
  if (port >= 7100 && port <= 7199) throw new Error('Do not use a port from 7100 to 7199.')
  createServer(async (request, response) => {
    // A form of an example posts to a page. The answer is that page: nothing is kept.
    const { status, headers, body } = await answer(new URL(request.url ?? '/', 'http://localhost').pathname, undefined, process.argv[2])
    response.writeHead(status, headers).end(body)
  }).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`))
}
