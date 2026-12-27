// The list of what can come out of the reader, written a second time and by other means, so that it checks the code and does not repeat it.
// It runs in a page. A change to the reader never changes this file, unless the plan changes.

const fixed =
  (...values: string[]) =>
  (value: string) =>
    values.includes(value)
const like = (rule: RegExp) => (value: string) => rule.test(value)
const direction = fixed('ltr', 'rtl')
// The key of an app, or one of the element itself, which has a dot.
const id = like(/^(source|cite)-([\w-]{1,64}|prose\.\d+)-\d+$/)

type Rules = Record<string, (value: string, element: Element) => boolean>
const block: Rules = { dir: direction }
const drawing: Rules = {
  name: (value) =>
    value.length > 0 && value.length <= 200 && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\p{Cs}]|\s\s|^\s|\s$/u.test(value),
}

/** What the text of a model can have. Nothing in it is ours but the address after a link. */
const model: Record<string, Rules> = {
  ...Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'ul', 'blockquote'].map((tag) => [tag, block])),
  ...Object.fromEntries(
    ['br', 'hr', 'strong', 'em', 'del', 'code', 'table', 'thead', 'tbody', 'tr', 'td', 'wbr'].map((tag) => [tag, {}]),
  ),
  ol: { ...block, start: like(/^\d{1,3}$/) },
  li: { value: like(/^\d{1,3}$/) },
  pre: { 'data-language': like(/^[\w+#.-]{1,40}$/) },
  th: { scope: fixed('col') },
  div: {
    ...block,
    class: fixed('table-scroll ubc-simple'),
    role: fixed('region'),
    tabindex: fixed('0'),
    'aria-label': fixed('Table'),
  },
  bdi: block,
  small: { dir: fixed('ltr') },
  a: {
    id,
    href: (value) => /^(https?:\/\/|\/(?!\/)|#source-)/.test(value),
    rel: fixed('noopener noreferrer nofollow'),
    dir: fixed('ltr'),
  },
  'ubc-cite': { source: like(/^[\w.-]{1,64}$/), place: like(/^[1-9]\d{0,2}$/) },
  'ubc-formula': { block: fixed('') },
  'ubc-diagram': drawing,
  'ubc-molecule': drawing,
}
const back: Rules = {
  id,
  href: (value) => /^(https?:\/\/|\/(?!\/)|#(source|cite)-)/.test(value),
  rel: fixed('noopener noreferrer nofollow'),
  dir: fixed('ltr'),
  'aria-label': like(/^Back to mark \d+(, (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth))?$/),
  lang: fixed('en'),
}
/** A list of what the text cites: a heading, items with an id, places, and ways back. */
const list = {
  ...Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((tag) => [tag, { ...block, lang: fixed('en') }])),
  li: { id, 'data-source': like(/^[\w.-]{1,64}$/), value: like(/^\d{1,3}$/) },
  div: { ...model['div'], class: fixed('table-scroll ubc-simple', 'ubc-place'), 'data-place': like(/^[1-9]\d{0,2}$/) },
  span: { lang: fixed('en') },
  a: back,
}
/** The text of a person has the notes of that person too. */
const person: Record<string, Rules> = { ...model, ...list }
/** Our words about a text, outside it. */
const notes: Record<string, Rules> = {
  section: { class: fixed('ubc-notes'), 'aria-label': fixed('About this text, from this app') },
  ...list,
  div: { class: fixed('ubc-place'), 'data-place': like(/^[1-9]\d{0,2}$/) },
  a: { ...back, target: fixed('_blank') },
  p: { ...block, lang: fixed('en'), class: fixed('ubc-trust') },
  ol: {},
  wbr: {},
  blockquote: block,
  bdi: block,
  small: { dir: fixed('ltr') },
}
const lists = { model, person, notes }

/** Everything in a tree that is not on the list. `isAllowed` is the rule of the test for an address. */
export function wrong(
  root: ParentNode & Node,
  isAllowed: (address: string) => boolean = () => false,
  kind: keyof typeof lists = 'model',
): string[] {
  const tags = lists[kind]
  const found: string[] = []
  const walk = (node: Node, depth: number) => {
    let before: Node | undefined
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        if (!child.textContent) found.push('an empty text')
        if (before?.nodeType === 3) found.push('two texts side by side')
      } else if (child.nodeType !== 1) found.push(`a node of type ${child.nodeType}`)
      else {
        const element = child as Element
        const rules = Object.hasOwn(tags, element.localName) ? tags[element.localName] : undefined
        if (!rules || element.namespaceURI !== 'http://www.w3.org/1999/xhtml') found.push(`<${element.localName}>`)
        else
          for (const { name, value } of element.attributes)
            if (!Object.hasOwn(rules, name) || !rules[name]!(value, element))
              found.push(`${element.localName} ${name}="${value}"`)
        if (element.localName === 'a') {
          const address = element.getAttribute('href') ?? ''
          if (!address.startsWith('#') && !isAllowed(address)) found.push(`a link to ${address}`)
          if (element.parentElement?.closest('a')) found.push('a link in a link')
          if (!address.startsWith('#') && element.getAttribute('rel') !== 'noopener noreferrer nofollow')
            found.push('a link with no rel')
        }
        if (depth > 60) found.push('too deep')
        else walk(element, depth + 1)
      }
      before = child
    }
  }
  walk(root, 0)
  return [...new Set(found)]
}
