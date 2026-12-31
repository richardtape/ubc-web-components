// The input of the page is hidden, so our buttons stand in for it: what the browser wants of the input goes to a button.
import type { Parts } from './parts.ts'

/** A person sends a form now, so the focus may move. A script can check the form at each key too, and then the person must stay. */
let isSending = false
for (const type of ['click', 'keydown', 'keypress'])
  addEventListener(
    type,
    (event) => {
      if (type !== 'click' && (event as KeyboardEvent).key !== 'Enter') return
      isSending = true
      setTimeout(() => {
        isSending = false
      })
    },
    true,
  )

/** Listens on the element, for as long as it lives. Call it once. */
export function standIn(record: HTMLElement, { host, form, layout, draw }: Parts): void {
  // The browser cannot show its message at a field that nobody sees, and it would hold the form with no word.
  record.addEventListener(
    'invalid',
    (event) => {
      const input = event.target as HTMLInputElement
      if (input !== form.input || !input.hidden) return
      event.preventDefault()
      const { button } = draw
      const first = ([...(input.form?.elements ?? [])] as HTMLInputElement[]).find(
        (each) =>
          each.willValidate && !each.validity.valid && (each.checkVisibility() || each.closest(record.localName)),
      )
      if (isSending && first === input)
        requestAnimationFrame(() => {
          button.focus()
          host.bringIntoView()
        })
    },
    true,
  )
  // The label of a hidden field would open the window to choose a file.
  record.addEventListener('click', (event) => {
    if (draw.hasFile || !(event.target as Element).closest('a, button, label')?.matches('label')) return
    event.preventDefault()
    layout.main.focus()
  })
}
