// Makes the Markdown copy of a page of the documentation, for an agent that reads text.
// It knows the HTML that scripts/docs.ts and pages/ write, and no more: headings, paragraphs, lists, links, code, examples and tables.

type Part = { tag: string; attributes: Record<string, string>; children: (Part | string)[] }

/** The elements of HTML that have no end tag. */
const alone = new Set(['br', 'hr', 'img', 'input', 'link', 'meta', 'wbr', 'col', 'source', 'track'])

/** The HTML as a tree. Our pages are made by a program, so each start tag has its end tag. */
function parse(html: string): Part {
  const root: Part = { tag: '', attributes: {}, children: [] }
  const open = [root]
  for (const [piece, end, tag, rest = ''] of html.matchAll(
    /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:[^>"]|"[^"]*")*)>|[^<]+/g,
  )) {
    const inside = open.at(-1)!
    if (piece.startsWith('<!--')) continue
    if (!tag) inside.children.push(piece)
    else if (end) {
      const at = open.findLastIndex((part) => part.tag === tag)
      if (at > 0) open.length = at
    } else {
      const attributes = Object.fromEntries(
        [...rest.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, name, value = '']) => [name!, value]),
      )
      const part: Part = { tag, attributes, children: [] }
      inside.children.push(part)
      if (!alone.has(tag) && !rest.endsWith('/')) open.push(part)
    }
  }
  return root
}

const decode = (text: string) =>
  text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
/** All the text in a part, as it is written. */
const textOf = (part: Part | string): string =>
  typeof part === 'string' ? decode(part) : part.children.map(textOf).join('')
const isPart = (part: Part | string): part is Part => typeof part !== 'string'
const partsOf = (part: Part) => part.children.filter(isPart)
const hasClass = (part: Part, name: string) => (part.attributes.class ?? '').split(' ').includes(name)
/** Each part with this tag inside another one, at any depth. */
const find = (part: Part, tag: string): Part[] =>
  partsOf(part).flatMap((each) => (each.tag === tag ? [each] : find(each, tag)))

/** A link to another page of the docs leads to the copy of that page. An example stays a page. */
const addressOf = (href: string) => href.replace(/^([\w-]+)\.html(?=#|$)/, '$1.md')

/** Code in a line. Code that has the mark of code in it gets two marks. */
const codeSpan = (text: string) => (text.includes('`') ? `\`\` ${text} \`\`` : `\`${text}\``)

/** The words of a part in one line, with the marks of Markdown for code, strong words and links. */
function inline(part: Part | string): string {
  if (typeof part === 'string')
    return decode(part)
      .replace(/\s+/g, ' ')
      .replace(/([*<])/g, '\\$1')
  const inner = () => part.children.map(inline).join('')
  if (part.tag === 'code') return codeSpan(textOf(part))
  if (part.tag === 'br') return '<br>'
  if (part.tag === 'button' || part.tag === 'summary') return ''
  if (part.tag === 'strong' || (part.tag === 'b' && !('aria-hidden' in part.attributes))) return `**${inner().trim()}**`
  if (part.tag === 'em' || part.tag === 'i') return `*${inner().trim()}*`
  if (part.tag === 'a') return `[${inner().trim()}](${addressOf(part.attributes.href ?? '')})`
  return inner()
}
const line = (part: Part) => inline(part).trim()

/** Code in a block, with marks around it that the code does not have. */
function fence(code: string, kind: string): string {
  const marks = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map(([run]) => run.length + 1)))
  return `${marks}${kind}\n${code}\n${marks}`
}
/** What kind of code a piece with no file name is. */
const kindOf = (code: string) => (code.startsWith('<') ? 'html' : /^(?:npm|npx|git|node) /.test(code) ? 'sh' : '')

function list(part: Part, spaces: string): string {
  let number = Number(part.attributes.start ?? 1)
  return partsOf(part)
    .filter(({ tag }) => tag === 'li')
    .map((item) => {
      const mark = part.tag === 'ol' ? `${number++}. ` : '- '
      const isList = (each: Part | string): each is Part => isPart(each) && (each.tag === 'ul' || each.tag === 'ol')
      const words = item.children
        .filter((each) => !isList(each))
        .map(inline)
        .join('')
        .trim()
      const inner = item.children.filter(isList).map((each) => `\n${list(each, `${spaces}  `)}`)
      return `${spaces}${mark}${words}${inner.join('')}`
    })
    .join('\n')
}

/** The words of a cell in one line. A cell of the reference can hold paragraphs, a list or a small table. */
function cell(part: Part): string {
  const pieces = part.children.flatMap((each): string[] => {
    if (!isPart(each)) return [inline(each)]
    if (each.tag === 'ul' || each.tag === 'ol') return find(each, 'li').map((item) => `<br>- ${line(item)}`)
    if (each.tag === 'p') return [`${line(each)}<br>`]
    if (each.tag === 'ubc-table' || each.tag === 'table')
      return find(each, 'tr').map((row) => `<br>${partsOf(row).map(line).join(': ')}`)
    return [inline(each)]
  })
  return pieces
    .join('')
    .trim()
    .replace(/^(?:<br>)+|(?:<br>)+$/g, '')
    .replace(/(?:<br>){2,}/g, '<br>')
    .replace(/\|/g, '\\|')
}

function table(part: Part): string[] {
  // A row with an id is a part that a link can lead to, such as the checks of one element.
  const rows = find(part, 'tr').map((row) =>
    partsOf(row).map(
      (each, at) => `${at === 0 && row.attributes.id ? `<a id="${row.attributes.id}"></a>` : ''}${cell(each)}`,
    ),
  )
  const [head = [], ...body] = rows
  const caption = find(part, 'caption').map(line)
  const rowOf = (cells: string[]) => `| ${cells.join(' | ')} |`
  return [...caption, [rowOf(head), `|${head.map(() => '---').join('|')}|`, ...body.map(rowOf)].join('\n')]
}

/** Long code, by its text: the address of its file from docs/, and whether the page shows only a part of that file. */
export type LongCode = ReadonlyMap<string, { file: string; isPart: boolean }>

/** The link that stands for a long piece of code. Undefined for code that stays in the copy. */
function linkOf(part: Part, long: LongCode): string | undefined {
  const code = textOf((part.tag === 'pre' ? part : find(part, 'pre')[0]) ?? '')
  const found = long.get(code)
  if (!found) return
  const name = found.file
    .split('/')
    .at(-1)!
    .replace(/\.txt$/, '')
  const what = found.isPart
    ? 'the part that this page shows is in this file'
    : `the whole file, ${code.length.toLocaleString('en-US')} characters`
  return `[${name}](${found.file}): ${what}.`
}

/** The parts of a page, each as one block of Markdown. */
function blocks(part: Part, long: LongCode): string[] {
  return part.children.flatMap((each): string[] => {
    if (!isPart(each)) return each.trim() ? [inline(each).trim()] : []
    const { tag } = each
    // A link to a part of a copy must find the part. A heading says its id after its words, and another part has a mark before it.
    if (/^h[1-6]$/.test(tag))
      return [`${'#'.repeat(Number(tag[1]))} ${line(each)}${each.attributes.id ? ` {#${each.attributes.id}}` : ''}`]
    if (each.attributes.id && tag !== 'table' && tag !== 'iframe') {
      const { id, ...others } = each.attributes
      return [
        `<a id="${id}"></a>`,
        ...blocks({ tag: '', attributes: {}, children: [{ ...each, attributes: others }] }, long),
      ]
    }
    if (tag === 'p') {
      // The link "Open this example alone" is the link of the example again.
      if (hasClass(each, 'alone')) return []
      // The checks of an element are links in a row. In text they are a list, under the words that say what they are.
      if (hasClass(each, 'checks'))
        return [
          ...find(each, 'span').map(line),
          find(each, 'a')
            .map((link) => `- ${inline(link)}`)
            .join('\n'),
        ]
      return line(each) ? [line(each)] : []
    }
    if (tag === 'ul' || tag === 'ol') return [list(each, '')]
    const file = tag === 'pre' || (tag === 'figure' && hasClass(each, 'code')) ? linkOf(each, long) : undefined
    if (file) return [file]
    if (tag === 'pre') return [fence(textOf(each), kindOf(textOf(each)))]
    if (tag === 'figure' && hasClass(each, 'code')) {
      const name = find(each, 'span').map(textOf)[0] ?? ''
      return [`${name}:`, ...find(each, 'pre').map((code) => fence(textOf(code), name.split('.').at(-1) ?? ''))]
    }
    if (tag === 'iframe') return [`[${decode(each.attributes.title ?? 'Example')}](${each.attributes.src})`]
    if (tag === 'table') return table(each)
    if (tag === 'dl')
      return [
        find(each, 'dt')
          .map((name, at) => `- **${line(name)}**: ${line(find(each, 'dd')[at]!)}`)
          .join('\n'),
      ]
    if (tag === 'summary' || tag === 'button' || tag === 'figcaption') return []
    return blocks(each, long)
  })
}

/** The Markdown copy of the content of a page: what is between <article> and </article>. The code that `long` has becomes a link to its file. */
export const markdownOf = (html: string, long: LongCode = new Map()): string =>
  `${blocks(parse(html), long).join('\n\n')}\n`
