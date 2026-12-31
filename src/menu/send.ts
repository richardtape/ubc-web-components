// The form of an action: what it sends and where, and the sending after a yes.

// A field with the name `action` or `elements` hides that part of its form. So these come from the class, and no name can hide them.
const formParts = HTMLFormElement.prototype
const { addEventListener: addTo, removeEventListener: removeFrom } = EventTarget.prototype

/** Nobody can send it any more. */
export const isGone = (line: HTMLButtonElement): boolean =>
  !line.isConnected || !line.form || line.matches(':disabled, [aria-disabled="true"]')

/** The whole address, and how the form sends. The address of the page is a part of it, and a script can change that. */
export const addressOf = (line: HTMLButtonElement): unknown[] => [
  line.hasAttribute('formaction') ? line.formAction : line.form && Reflect.get(formParts, 'action', line.form),
  line.hasAttribute('formmethod') ? line.formMethod : line.form && Reflect.get(formParts, 'method', line.form),
]

/** What the fields of the form send. The app does not hear this look at them, because it can add something new each time. */
export function dataOf({ form }: HTMLButtonElement): unknown[] {
  if (!form) return []
  const quiet = (event: Event) => event.stopImmediatePropagation()
  const root = Node.prototype.getRootNode.call(form)
  root.addEventListener('formdata', quiet, true)
  try {
    return [...new FormData(form)].map(([name, value]) => [
      name,
      typeof value === 'string' ? value : value.name && [value.name, value.size, value.lastModified],
    ])
  } finally {
    root.removeEventListener('formdata', quiet, true)
  }
}

/** The form of the app sends it, as after a press on the line. `asked=yes` is only in the data of this one sending. */
export function sendIt(line: HTMLButtonElement, warn: (text: string) => void): void {
  if (!['submit', 'image'].includes(line.type)) return warn('asks for a button that sends no form. Leave out its type.')
  const add = ({ formData }: FormDataEvent) => {
    // A script of the app can send another action of this form while it hears `submit`.
    if (!line.name || formData.getAll(line.name).includes(line.value)) formData.set('asked', 'yes')
  }
  const form = line.form!
  addTo.call(form, 'formdata', add as EventListener)
  try {
    formParts.requestSubmit.call(form, line)
  } finally {
    removeFrom.call(form, 'formdata', add as EventListener)
  }
}
