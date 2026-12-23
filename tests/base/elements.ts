import { UbcElement, define, drawEach, setText } from '../../src/base.ts'

export type Row = { id: string; label: string }

const isRows = (value: unknown): value is Row[] =>
  Array.isArray(value) && value.every((row) => typeof row?.id === 'string' && typeof row.label === 'string')

/** Draws a list. Each row has an input, so a test can put the focus in it. */
export class TestTally extends UbcElement {
  static tag = 'test-tally'
  static observedAttributes = ['total', 'unit', 'sign-in']
  static styles = ':host { display: flex; color: rgb(1, 2, 3) } ul { block-size: 100px; overflow: auto } li { block-size: 40px }'

  renders = 0
  breaks = false
  #rows: Row[] = []
  #total = document.createElement('p')
  #list = document.createElement('ul')

  constructor() {
    super()
    this.shadowRoot.append(this.#total, this.#list, document.createElement('slot'))
  }

  get rows(): Row[] { return this.#rows }
  set rows(value: Row[]) {
    if (!isRows(value)) {
      this.warn('rows must be a list of { id: string, label: string }.')
      return
    }
    this.#rows = value
    this.changed()
  }

  press() { return this.send('ubc-press', { id: 'one' }) }

  protected render() {
    this.renders++
    if (this.breaks) throw new Error('broken on purpose')
    setText(this.#total, `${this.getAttribute('total')} ${this.getAttribute('unit')}`)
    drawEach(this.#list, this.#rows, (row) => row.id, (key) => {
      const item = document.createElement('li')
      item.dataset.key = key
      item.append(document.createElement('span'), document.createElement('input'))
      return item
    }, (item, row) => setText(item.querySelector('span')!, row.label))
  }
}

export class TestPlain extends UbcElement {
  static tag = 'test-plain'
  protected render() {}
}

define(TestTally, TestPlain)
