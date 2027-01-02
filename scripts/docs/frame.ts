// The frame of each page of the documentation: the list of all pages and the search at the side, then the content.
import type { Heading, Part } from './parts.ts'

/** One page in the list at the side. `tag` is there for the page of an element, and `find` has more words to find it by. */
export type Entry = { file: string; name: string; tag?: string; find?: string }
export type Group = { title: string; entries: Entry[] }
/** The list at the side: the first pages, then the groups. */
export type Menu = { first: Entry[]; groups: Group[]; version: string }
/** The pages of the element that this page belongs to, with the ids that each has. */
export type Family = { overview: string; parts: (Part & { ids: string[] })[] }

export type Page = {
  file: string
  title: string
  content: string
  menu: Menu
  family?: Family
  /** The headings for the list “On this page”. A page with none has no such list. */
  contents?: Heading[]
}

const current = ' aria-current="page"'

function entry({ file, name, tag, find }: Entry, page: Page): string {
  const isOverview = page.family?.overview === file
  const words = `${name}${tag ? ` <code>${tag}</code>` : ''}`
  const more = find ? ` data-find="${find}"` : ''
  // On a page of an element, the link to that page is in the list of its three pages.
  const state = isOverview ? ' class="here"' : file === page.file ? current : ''
  const parts = isOverview
    ? `\n<ul class="parts">\n${page
        .family!.parts.map(
          (part) => `<li><a href="${part.file}"${part.file === page.file ? current : ''}>${part.name}</a></li>`,
        )
        .join('\n')}\n</ul>\n`
    : ''
  return `<li><a href="${file}"${more}${state}>${words}</a>${parts}</li>`
}

const list = (entries: Entry[], page: Page, name = '') =>
  `<ul${name && ` class="${name}"`}>\n${entries.map((each) => entry(each, page)).join('\n')}\n</ul>`

/** The list “On this page”. An h3 is in the list of the h2 above it. */
function contentsOf(headings: Heading[]): string {
  let html = ''
  let isInner = false
  for (const { level, id, title } of headings) {
    const isSub = level === 3
    if (isSub !== isInner) html += isSub ? '\n<ul>\n' : '</li>\n</ul>\n</li>\n'
    else if (html) html += '</li>\n'
    isInner = isSub
    html += `<li><a href="#${id}">${title}</a>`
  }
  // No heading: the first heading of the content is the h1 of the page.
  return `<nav class="contents" aria-label="On this page">
<p>On this page</p>
<ul>
${html}${isInner ? '</li>\n</ul>\n' : ''}</li>
</ul>
</nav>
`
}

/**
 * Where the parts of the other pages of this element are, for moved.js: `file:id id;file:id id`.
 * A part that this page has too is not in it, so a link to it stays here.
 */
function movedOf(page: Page): string {
  if (!page.family) return ''
  const own = page.family.parts.find(({ file }) => file === page.file)?.ids ?? []
  const others = page.family.parts
    .filter(({ file }) => file !== page.file)
    .map(({ file, ids }) => `${file}:${ids.filter((id) => !own.includes(id)).join(' ')}`)
  return ` data-moved="${others.join(';')}"`
}

/** The ids of the frame. A page that has one of them in its content would send a link to the wrong place. */
export const frameIds = ['content', 'find-page', 'find-count', 'all-pages']

/** A whole page. The search is hidden until docs.js is there, because it does nothing without it. */
export const frame = (page: Page): string => `<!doctype html>
<html lang="en"${movedOf(page)}>
<head>
  <meta charset="utf-8">${page.family ? '\n  <script src="moved.js"></script>' : ''}
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${page.title}, UBC Web Components</title>
  <link rel="alternate" type="text/markdown" href="${page.file.replace(/\.html$/, '.md')}">
  <link rel="stylesheet" href="../dist/theme.css">
  <link rel="stylesheet" href="docs.css">
  <script type="module" src="../dist/ubc.js"></script>
  <script type="module" src="docs.js"></script>
</head>
<body>
<a class="skip" href="#content">Skip to the content</a>
<div class="bench">
<header class="side">
<p class="brand"><a href="index.html">UBC Web Components</a> <small>${page.menu.version}</small></p>
<div class="find" role="search" hidden>
<label for="find-page">Find</label>
<input id="find-page" type="search" placeholder="poll, files, feedback" autocomplete="off">
<p id="find-count" role="status"></p>
<button type="button" class="quiet" aria-expanded="false" aria-controls="all-pages">All pages</button>
</div>
<nav id="all-pages" aria-label="Pages">
${list(page.menu.first, page, 'first')}
${page.menu.groups.map(({ title, entries }) => `<h2>${title}</h2>\n${list(entries, page)}`).join('\n')}
</nav>
</header>
<main id="content">
${page.contents?.length ? contentsOf(page.contents) : ''}<article>
${page.content.trim()}
</article>
</main>
</div>
</body>
</html>
`

/**
 * The small page at an old address. `parts` are the pages of the element that took its place, and `newIds` are the parts that have another id now.
 * With a script, moved.js goes to the right part. With no script, the browser goes to the overview. The link is for a browser that does neither.
 */
export function leadTo(name: string, parts: Family['parts'], newIds: Record<string, string>): string {
  const ids = (own: string[]) => [
    ...own,
    ...Object.entries(newIds)
      .filter(([old, now]) => own.includes(now) && !parts.some((part) => part.ids.includes(old)))
      .map(([old, now]) => `${old}=${now}`),
  ]
  const moved = parts.map((part) => `${part.file}:${ids(part.ids).join(' ')}`).join(';')
  const overview = parts.find(({ kind }) => kind === 'overview')!.file
  return `<!doctype html>
<html lang="en" data-moved="${moved}" data-overview="${overview}">
<head>
  <meta charset="utf-8">
  <script src="moved.js"></script>
  <noscript><meta http-equiv="refresh" content="0; url=${overview}"></noscript>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${name}, UBC Web Components</title>
  <link rel="stylesheet" href="../dist/theme.css">
</head>
<body>
<main>
<h1>This page has a new address</h1>
<p><a href="${overview}">${name}</a></p>
</main>
</body>
</html>
`
}
