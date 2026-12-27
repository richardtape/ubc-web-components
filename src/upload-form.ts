// How ubc-upload works with its form: one press for all uploads in it, and the post of a larger form. A test needs no browser.

type Button = HTMLButtonElement | HTMLInputElement
/** What a person asked of a form. All uploads in it share this. */
export type Press = {
  /** The person pressed a button of the form, so the form goes on when all files are stored. For one file, `asked` in its row says that it goes. */
  isOn: boolean
  /** The upload that heard the press. It ends the press when it leaves the page. */
  owner?: object
  /** The form is a larger one, also when the app takes `to` away before the end. */
  isPart?: boolean
  button?: Button | null
  /** Where the focus was at the last press. It is undefined when the element tries by itself. */
  from?: Element | null | undefined
  /** The last submit since the page opened or was reset, or the move to `next`. */
  last?: { defaultPrevented?: boolean }
}
const presses = new WeakMap<Element, Press>()

export function pressOf(form: Element): Press {
  let press = presses.get(form)
  if (!press) presses.set(form, (press = { isOn: false }))
  return press
}

/**
 * Runs all uploads until none has anything to do. While one sends, a person can add, remove or try again in another, so it
 * looks again after each round. It is true when all files of all of them are stored.
 */
export async function runAll<T>(
  all: () => T[],
  run: (one: T) => Promise<boolean>,
  isBusy: (one: T) => boolean,
  isStored: (one: T) => boolean,
): Promise<boolean> {
  for (;;) {
    const went = (await Promise.all(all().map(run))).every(Boolean)
    if (!all().some(isBusy) && (!went || all().every(isStored))) return went
  }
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
