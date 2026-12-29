// One press of a form with uploads: all uploads of the form send, the page says what is missing or wrong, and the last step
// goes once. Only this part knows if a form waits for its files. Files that go with no press end here too, because a press
// can come while they go. It also says where the files go: that depends on the form. sending.ts has the map of one press.
import type { Desk, Form, Press } from './desk.ts'
import { changePost, submitAgain } from './post.ts'
import { isAllStored, isKept, isWrong, type Place, type Row } from './rows.ts'

const presses = new WeakMap<object, Press>()

/** The press of a form. An upload with no form has one of its own. */
function pressOf(form: object): Press {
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

/** Tells the app that the files of one upload are stored. It is false when the app stops the last step. */
function tellApp({ host, list }: Desk): boolean {
  const stored = list.counted.length
  return !stored || host.tellStored(stored)
}

class FormOfUpload implements Form {
  #desk: Desk
  #missing = new Set<Place>()
  /** It waits for the end of the files, and then does the last step. */
  #isGoingOn = false
  /** The press that this upload heard. */
  #mine: Press | undefined
  /** The `to` of the last press, for an app that takes it away before the end. */
  #to: string | null = null

  constructor(desk: Desk) {
    this.#desk = desk
  }

  get press(): Press {
    return pressOf(this.#desk.page.form ?? this)
  }

  get missing(): ReadonlySet<Place> {
    return this.#missing
  }

  get isSending(): boolean {
    return (this.press.isOn ? this.#group : [this.#desk]).some((each) => each.sending.isRunning)
  }

  get isPart(): boolean {
    return this.press.isPart || this.#group.some((each) => each.host.setting('to') !== null)
  }

  /** A form with no `action` posts to its own page. `form.action` can be a field with that name. */
  get address(): string {
    const { host, page } = this.#desk
    return host.setting('to') ?? ((this.press.isPart && this.#to) || page.form?.getAttribute('action') || host.address)
  }

  fields(button?: Press['button']): [string, string][] {
    const { form } = this.#desk.page
    return form ? this.#desk.server.fields(form, this.isPart, button) : []
  }

  checkSettings(): void {
    const { host, page, server } = this.#desk
    const to = this.address
    if (page.form || (host.setting('to') !== null && host.isOn('at-once'))) {
      if (!server.isOurs(to)) host.warn(`sends files only to this site, so it sends nothing to "${to}".`)
    } else if (page.hasInput) host.warn('is not in a form, so nothing sends the files. Put it in a <form>.')
    if (this.isPart && host.setting('to') === null)
      host.warn('has no to, and another one in its form has. Write to="…" on each.')
    const next = host.setting('next')
    if (next !== null && !server.isOurs(next))
      host.warn(`has next="${next}", and goes only to this site, so it shows this page again.`)
  }

  keepAddress(): void {
    this.#to = this.#desk.host.setting('to')
  }

  filled(place: Place): void {
    this.#missing.delete(place)
  }

  setMissing(places: Place[]): void {
    this.#missing = new Set(places)
  }

  endPress(): void {
    if (!this.isSending) this.press.isOn = false
  }

  focusMoved(from: Element, to: Element | undefined): void {
    if (this.press.from === from) this.press.from = to
  }

  async goOn(): Promise<void> {
    void this.#desk.sending.goThrough()
    if (this.#isGoingOn) return // a second press, and the first one still waits for the same files
    this.#isGoingOn = true
    const press = this.press
    let isPressed = press.isOn
    const all = () => ((isPressed = press.isOn) ? this.#group : [this.#desk])
    const went = await runAll<Desk>(
      all,
      (each) => each.sending.goThrough(),
      (each) => each.sending.isRunning,
      (each) => isAllStored(each.list.counted),
    )
    this.#isGoingOn = false
    this.#finish(press, isPressed, went)
    press.isPart = false
  }

  goOnFrom(from: Element | null | undefined): void {
    this.press.from = from
    void this.goOn()
  }

  onSubmit(event: SubmitEvent): void {
    const { host, page } = this.#desk
    host.refresh() // the app can have changed its page in this task
    const button = event.submitter as HTMLButtonElement | null
    if (!page.form || event.target !== page.form) return
    const press = this.press
    // A button that only closes a dialog is Cancel.
    if (button?.formNoValidate || button?.formMethod === 'dialog') {
      press.last = event
      return
    }
    const all = this.#group
    for (const each of all) each.host.refresh()
    const isPart = this.isPart
    if (!this.#mustWait(all, isPart)) {
      // our own second submit comes here too
      press.isOn = false
      press.last = event
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if (!isPart && button?.hasAttribute('formaction'))
      host.warn(
        'has a button with formaction in its form, and sends no files there. Write formnovalidate on a button that must post it as usual.',
      )
    if (this.#showMissing(true)) return
    Object.assign((this.#mine = press), { isOn: true, isPart, owner: this, button, from: host.focused() })
    for (const each of all) void each.sending.sendAll()
    void this.goOn()
  }

  onFormData(event: FormDataEvent): void {
    const { page, list } = this.#desk
    if (event.target !== page.form || !this.isPart) return
    const rows = list.counted.filter(({ state, leaving }) => state === 'stored' && !leaving)
    if (this.press.last) for (const row of rows) row.gone = true // without a submit, an app only saves a draft
    changePost(
      event.formData,
      page.places.map(({ input }) => input),
      rows.map(({ id }) => id),
    )
  }

  /** Takes away what is chosen. What the server has stays, until its form went: then the page is there for the next answer. */
  onReset(event: Event): void {
    const { host, page, list, sending } = this.#desk
    if (event.target !== page.form) return
    setTimeout(() => {
      // a listener of the app can still stop it
      if (event.defaultPrevented) return
      this.press.isOn = false
      this.#missing.clear()
      list.forgetGone()
      delete this.press.last
      for (const row of list.rows) row.asked = false // so that nothing goes while they leave
      for (const row of list.rows) if (row.state !== 'stored') void sending.remove(row)
      host.refresh()
    })
  }

  /** The page shows again after its form went. What was sent from here must not look handed in: only the app's list says so. */
  onReturn({ persisted }: PageTransitionEvent): void {
    const { last } = this.press
    if (!persisted || !last || last.defaultPrevented) return
    this.#desk.list.forgetGone()
    this.#desk.host.refresh()
  }

  leave(): void {
    if (this.#mine?.owner === this) this.#mine.isOn = false // it is out of its form now, and the form must not go by itself later
    this.press.isOn = false
  }

  /** All uploads in the form, in the order of the page. One press is for all of them. */
  get #group(): Desk[] {
    const { host, page } = this.#desk
    const { form } = page
    if (!form || !host.isConnected) return [this.#desk]
    return host.all().filter((each) => each.page.form === form)
  }

  /** The files of all uploads in the form. */
  get #allRows(): Row[] {
    return this.#group.flatMap((each) => each.list.counted)
  }

  /** A larger form waits for a file that is missing or not stored. A form of its own waits when a person can choose a file. */
  #mustWait(all: Desk[], isPart: boolean): boolean {
    if (isPart) return this.#findMissing().length > 0 || !isAllStored(this.#allRows)
    return all.some((each) => each.page.open.length)
  }

  /** The places that need a file, in all uploads of the form. A form of its own is there for its files, so an empty list is never enough. */
  #findMissing(): Place[] {
    const rows = this.#allRows
    const open = this.#group.flatMap((each) => each.page.open)
    const missing = open.filter(
      (place) => this.#desk.page.isRequired(place) && !rows.some((row) => row.place === place),
    )
    return missing.length || rows.length || this.isPart ? missing : open.slice(0, 1)
  }

  /** Says at each place that needs a file that there is none, and takes these words away where they are no longer true. */
  #showMissing(movesFocus: boolean): boolean {
    const { host, voice } = this.#desk
    const missing = this.#findMissing()
    const [first] = missing
    let choose: HTMLElement | undefined
    for (const each of this.#group) {
      each.form.setMissing(missing.filter((place) => each.page.places.includes(place)))
      each.host.refresh() // one that is new in the page has not read its places yet
      choose ??= first && each.draw.chooseOf(first)
    }
    if (!missing.length) return false
    this.press.isOn = false
    const hadFocus = host.focused() === choose
    if (movesFocus) choose!.focus()
    // A button that has the focus already is not read again. One that is hidden, because there is no room, cannot have it.
    if (hadFocus || host.focused() !== choose) voice.missing()
    return true
  }

  /** After the files of a press, or after files that went with no press. */
  #finish(press: Press, isPressed: boolean, went: boolean): void {
    if (!this.#desk.host.isConnected || isPressed !== press.isOn) return // another upload of the form did the rest
    if (!isPressed) return void (went && tellApp(this.#desk))
    // An app can take the only input away, and then nothing is missing and nothing is stored.
    const isEmpty = !this.#allRows.length
    const isPart = this.isPart
    if (!went || this.#findMissing().length || (isEmpty && !isPart)) this.#stay(press, isPart || isEmpty)
    else this.#lastStep(press, isPart)
  }

  /** Something is wrong, so the form stays. With `endsPress`, the form never goes by itself later: the person can write more in a larger form. */
  #stay(press: Press, endsPress: boolean): void {
    // A person who is somewhere else by now stays there, and hears what is wrong.
    const movesFocus = press.from !== undefined && [press.from, null].includes(this.#desk.host.focused())
    if (!this.#showMissing(movesFocus) && movesFocus) this.#showProblem()
    if (endsPress) press.isOn = false
  }

  /** All files are stored: the larger form goes, or the page moves to `next`. */
  #lastStep(press: Press, isPart: boolean): void {
    const { host, page, server } = this.#desk
    const { form } = page
    const uploads = this.#group
    const mayGo = uploads.map(tellApp).every(Boolean)
    if (!press.isOn) return // the app submitted the form itself
    press.isOn = false
    if (!mayGo) return
    if (isPart) return submitAgain(form, press.button)
    press.last = {}
    for (const row of this.#allRows) row.gone = true
    const next = uploads.map((each) => each.host.setting('next')).find((each) => each !== null && server.isOurs(each))
    host.open(next ?? undefined)
  }

  /** The focus goes to the first file that stops the last step. */
  #showProblem(): void {
    const group = this.#group
    // In the order that a person sees.
    const rows = group.flatMap((each) =>
      each.page.places.flatMap((place) => each.list.counted.filter((row) => row.place === place)),
    )
    const row = rows.find((each) => isWrong(each.state) || isKept(each)) ?? rows.find((each) => each.state !== 'stored')
    if (row) group.find((one) => one.list.rows.includes(row))!.draw.focusOn(row)
  }
}

/** Makes the part of one upload that works with its form. */
export const makeForm = (desk: Desk): Form => new FormOfUpload(desk)
