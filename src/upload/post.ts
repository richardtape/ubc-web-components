// What goes in a post of ubc-upload: the fields that go with each file, and the post of the larger form at the end.

type Button = HTMLButtonElement | HTMLInputElement
/** What goes with each file: the other fields. A larger form gives only its hidden ones, such as a security token. */
export function fieldsOf(form: HTMLFormElement, isPart: boolean, button?: Button | null): [string, string][] {
  const isField = (entry: [string, FormDataEntryValue]): entry is [string, string] => typeof entry[1] === 'string'
  if (!isPart) return [...new FormData(form, button?.form === form ? button : null)].filter(isField)
  return [...form.elements].flatMap((field): [string, string][] =>
    field instanceof HTMLInputElement && field.type === 'hidden' && field.name && !field.matches(':disabled')
      ? [[field.name, field.value]]
      : [],
  )
}

/**
 * Submits the form again with the same button, so the browser checks the fields again. An app can disable the button or take
 * it away meanwhile. Then its name and value would be lost, so a copy takes its place for this moment.
 * A person who closed the dialog of the form meanwhile changed their mind.
 */
export function submitAgain(form: HTMLFormElement | null, button: Button | null = null): void {
  if (!form || form.closest('dialog:not([open])')) return
  let presser = button
  if (button && (button.form !== form || button.matches(':disabled'))) {
    presser = button.cloneNode() as Button
    presser.removeAttribute('form')
    presser.disabled = false
    presser.hidden = true
    form.append(presser)
  }
  form.requestSubmit(presser)
  if (presser !== button) presser!.remove()
}

/** Takes the files of these inputs out of a post, and puts the ids of stored files in. Another field can have the same name, and stays. */
export function changePost(data: FormData, inputs: readonly HTMLInputElement[], ids: readonly string[]): void {
  for (const { name, files } of inputs) {
    const own = [...(files ?? [])]
    const others = data
      .getAll(name)
      .filter(
        (value) =>
          typeof value === 'string' ||
          (value.name && !own.some((file) => file.name === value.name && file.size === value.size)),
      )
    data.delete(name)
    for (const other of others) data.append(name, other)
  }
  for (const id of ids) data.append('upload-id', id)
}
