// Makes the HTML of the app ready for the element: its boxes, and its search for a page with no script.

/** Boxes that tell their element when a script ticks them. No event says it. */
const heard = new WeakSet<HTMLInputElement>()

/** What `agree` needs of the element. `tell` gets a box that a script ticked, and its element draws. */
type Ways = {
  warn: (text: string) => void
  tell: (input: HTMLInputElement) => void
}

/** Makes the boxes post what the element says, and hears when a script ticks one. `name` is the setting of the element. */
export function agree(name: string | null, inputs: readonly HTMLInputElement[], { warn, tell }: Ways): void {
  if (inputs.some((input) => !input.hasAttribute('value')))
    warn('has an input with no value, so the form posts "on". Give each input a value.')
  const others = inputs.filter((input) => (name ? input.name !== name : !input.name))
  if (others.length)
    warn(
      name
        ? `changed ${others.length} of its ${inputs.length} inputs to name="${name}". Write that in the HTML too: without the script, the form posts what is there.`
        : 'has an input with no name, so the form does not post it. Write name="…" on each input.',
    )
  if (name) for (const input of others) input.name = name
  for (const input of inputs) hear(input, tell)
}

/** Tells when a script ticks this box. A box can move to another element, so `tell` finds the element at that moment. */
function hear(input: HTMLInputElement, tell: Ways['tell']): void {
  if (heard.has(input)) return
  heard.add(input)
  // A framework can have a property of its own here, and it must go on.
  const before =
    Object.getOwnPropertyDescriptor(input, 'checked') ??
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'checked')!
  Object.defineProperty(input, 'checked', {
    configurable: true,
    enumerable: true,
    get: () => before.get!.call(input),
    set: (value: boolean) => {
      before.set!.call(input, value)
      tell(input)
    },
  })
}

/**
 * The search of a page with no script posts nothing now. Its field stays in the form: the browser knows a form by its first names, and
 * gives nothing back after Back when they changed. A closed button would stop Enter in the other fields, so it leaves the form.
 */
export function quietOldSearch(pick: Element): void {
  for (const part of pick.querySelectorAll<HTMLInputElement>('[slot="find"] input:enabled')) part.disabled = true
  for (const part of pick.querySelectorAll('[slot="find"] button:not([form=""])')) part.setAttribute('form', '')
}
