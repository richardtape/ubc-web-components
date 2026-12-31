// Makes the parts of ubc-app once, and puts them in each other. The drawings only change and move them.

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, properties = {}): HTMLElementTagNameMap[K] =>
  Object.assign(document.createElement(tag), properties)

const makeLines = () => make('span', { className: 'lines', ariaHidden: 'true' })

/** The button Menu, and what it opens. */
function makeMenuParts() {
  const count = make('span', { className: 'count' })
  const word = make('span')
  word.append('Menu', count)
  const button = make('button', { type: 'button', lang: 'en', ariaExpanded: 'false' })
  button.append(makeLines(), word)
  button.setAttribute('aria-controls', 'links')
  /** The part that opens. On a phone it holds the full name, the links and the person, in this order. */
  const list = make('div', { id: 'links', className: 'links' })
  const full = make('div', { className: 'full' })
  const links = make('slot', { name: 'nav' })
  list.append(full, links)
  const close = make('button', { type: 'button', lang: 'en' })
  close.append(makeLines(), 'Close')
  /** The menu that fills the screen. It holds `list` only when menu="full", on a phone. */
  const dialog = make('dialog', { ariaLabel: 'Menu' })
  /** The first part of the dialog: the name and Close. */
  const top = make('div')
  dialog.append(top)
  return { button, count, list, full, links, dialog, top, close }
}

/** The header: the name, the app's own thing, the links and the person. */
function makeHeader(button: HTMLElement, list: HTMLElement) {
  const nav = make('nav')
  nav.append(button, list)
  const name = make('span', { className: 'name' })
  const person = make('span', { className: 'person' })
  const sign = make('a', { lang: 'en' })
  const who = make('div', { className: 'who' })
  who.append(person, sign)
  const inBar = make('slot', { name: 'bar' })
  const thing = make('div')
  thing.append(inBar)
  const header = make('header')
  header.part.add('header')
  header.append(name, thing, nav, who)
  return { header, name, thing, inBar, nav, who, person, sign }
}

/** What is below the header: the content, the aside and the footer. The column comes before them. */
function makeBody() {
  const page = make('div', { className: 'page' })
  page.part.add('content')
  const content = make('div', { className: 'content', tabIndex: -1 })
  const main = make('slot')
  content.append(main)
  const aside = make('aside')
  const beside = make('slot', { name: 'aside' })
  aside.append(beside)
  const footer = make('footer')
  const below = make('slot', { name: 'footer' })
  footer.append(below)
  page.append(content, aside)
  const rest = make('div', { className: 'rest' })
  rest.append(page, footer)
  const body = make('div', { className: 'body' })
  body.append(rest)
  return { body, content, main, aside, beside, footer, below }
}

function makeSkip(content: HTMLElement): HTMLElement {
  const skip = make('a', { className: 'skip', lang: 'en', href: '#content', textContent: 'Skip to the content' })
  skip.addEventListener('click', (event) => {
    event.preventDefault() // an address cannot reach inside an element
    content.focus()
  })
  return skip
}

/** Makes the elements in the shadow root of one ubc-app. */
export function makeParts() {
  const menu = makeMenuParts()
  const header = makeHeader(menu.button, menu.list)
  const body = makeBody()
  const skip = makeSkip(body.content)
  const frame = make('div', { className: 'frame' })
  frame.append(header.header, body.body)
  const probe = make('div', { className: 'probe' })
  /** Its width is the least room for a column and its content. See looks.ts. */
  const room = make('div', { className: 'room' })
  probe.append(room)
  return { ...menu, ...header, ...body, skip, frame, probe, room }
}

/** The elements in the shadow root of one ubc-app. */
export type Parts = ReturnType<typeof makeParts>
