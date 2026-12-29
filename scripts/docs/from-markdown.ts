// Makes the HTML of a page from one of our own Markdown files, such as CHANGELOG.md.
// It reads only what those files have: headings, paragraphs, lists of one level, code in a line, strong words and links.
// It is not for the words of other people: `markdownToHtml` in src/markdown.ts is.

const escape = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** The id of a heading, from its words: “0.5.0” is `v0-5-0`, because a version says little alone. */
const idOf = (title: string) => {
  const id = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return /^\d/.test(id) ? `v${id}` : id
}

/** The marks in a line: code, strong words, and a link. */
const inline = (text: string) =>
  text
    .split(/(`[^`]+`)/)
    .map((part) =>
      /^`[^`]+`$/.test(part)
        ? `<code>${escape(part.slice(1, -1))}</code>`
        : escape(part)
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>'),
    )
    .join('')

/** The HTML of a Markdown file. A heading is one level deeper with `deeper`, for a file whose `#` is the title of the page. */
export function htmlOf(markdown: string, { deeper = 0 } = {}): string {
  return markdown
    .trim()
    .split(/\n\s*\n|\n(?=#)|(?<=^#.*)\n/m)
    .map((part) => {
      const lines = part.split('\n')
      const [, marks, title] = /^(#+) (.+)$/.exec(part) ?? []
      if (marks && title) {
        const level = marks.length + deeper
        return `<h${level} id="${idOf(title)}">${inline(title)}</h${level}>`
      }
      // A paragraph can be the line before a list.
      const first = lines.findIndex((each) => /^(?:- |\d+\. )/.test(each))
      if (first < 0) return `<p>${inline(lines.join(' '))}</p>`
      const tag = lines[first]!.startsWith('- ') ? 'ul' : 'ol'
      const items = lines.slice(first).map((each) => `<li>${inline(each.replace(/^(?:- |\d+\. )/, ''))}</li>`)
      return `${first ? `<p>${inline(lines.slice(0, first).join(' '))}</p>\n` : ''}<${tag}>\n${items.join('\n')}\n</${tag}>`
    })
    .join('\n')
}
