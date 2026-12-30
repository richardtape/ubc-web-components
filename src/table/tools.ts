// The parts in the shadow root of ubc-table: the tools above the table, the box around it, and the words below it. They are made once. The other parts of the element change them.

const make = <K extends keyof HTMLElementTagNameMap>(tag: K) => document.createElement(tag)

/** Makes the parts of one table. */
export function makeTools() {
  const parts = {
    tools: make('div'),
    search: make('input'),
    /** The list of orders. It does the same as the buttons in the headings. */
    orders: make('select'),
    count: make('p'),
    download: make('a'),
    box: make('div'),
    none: make('p'),
    noneWords: make('span'),
    clear: make('button'),
    /** What a screen reader hears. */
    status: make('p'),
  }
  const { tools, search, orders, count, download, box, none, noneWords, clear, status } = parts
  search.type = 'search'
  search.autocomplete = 'off'
  for (const [name, part] of Object.entries({ tools, count, download, none })) {
    part.className = name
    part.part.add(name)
  }
  box.className = 'box'
  status.className = 'voice'
  status.setAttribute('role', 'status')
  clear.type = 'button'
  clear.textContent = 'Show all rows'
  for (const part of [clear, count, download]) part.lang = 'en'
  none.append(noneWords, clear)
  box.append(make('slot'))
  tools.append(field('search', 'Find in this table', search), field('sort', 'Sort by', orders), count, download)
  return parts
}

/** The parts of one table, by name. */
export type Tools = ReturnType<typeof makeTools>

function field(name: string, label: string, control: HTMLElement): HTMLElement {
  const [part, words] = [make('p'), make('label')]
  part.className = 'field'
  control.id = words.htmlFor = name
  control.part.add(name)
  words.textContent = label
  words.lang = 'en'
  part.append(words, control)
  return part
}
