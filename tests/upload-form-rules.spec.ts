// The form code of ubc-upload, in Node. The list, the sending and the form are the real parts of the element, wired as the element
// wires them, in a page of stand-ins with no looks: a form, an input and a server that the test answers for. It proves the order
// of things. What a browser does with a form is in upload-form.spec.ts.
import { expect, test } from '@playwright/test'
import type { Desk, Drawing, Host, Server } from '../src/upload/desk.ts'
import { makeForm, runAll } from '../src/upload/form.ts'
import { makeList } from '../src/upload/list.ts'
import type { Page } from '../src/upload/places.ts'
import { changePost } from '../src/upload/post.ts'
import { waits, type Place } from '../src/upload/rows.ts'
import { makeSending } from '../src/upload/sending.ts'
import type { Voices } from '../src/upload/voice.ts'
import { makeSentences } from '../src/upload/words.ts'

type Answer = { ok: boolean; why?: string; words?: string }
type Ask = { id: string; name: string; to: string; fields: [string, string][]; answer(answer: Answer): void }
type Removal = { id: string; answer(isRemoved: boolean): void }
type Told = { name: string; detail: object }

/** Turns of the event loop, so that all that can go on goes on. */
const turns = async () => {
  for (let turn = 0; turn < 20; turn++) await new Promise((done) => setImmediate(done))
}

class Input {
  type = 'file'
  name = 'file'
  accept = ''
  value = ''
  multiple = true
  hidden = false
  disabled = false
  isConnected = true
  autocomplete = ''
  attributes = new Set<string>()
  files: File[] = []
  labels = [{}]
  form: Form | null
  constructor(form: Form | null) {
    this.form = form
  }
  hasAttribute(name: string) {
    return this.attributes.has(name)
  }
  removeAttribute(name: string) {
    this.attributes.delete(name)
  }
  matches() {
    return this.disabled
  }
}

/** A button. `form` is what the browser would say. */
class Button {
  disabled = false
  hidden = false
  formNoValidate = false
  formMethod = ''
  removed = false
  form: Form | null = null
  value = ''
  constructor(form: Form | null, value = '') {
    Object.assign(this, { form, value })
  }
  matches() {
    return this.disabled
  }
  hasAttribute() {
    return false
  }
  removeAttribute() {}
  cloneNode() {
    return Object.assign(new Button(null, this.value), { disabled: this.disabled, copyOf: this })
  }
  remove() {
    this.form = null
    this.removed = true
  }
}

class Form {
  uploads: Upload[] = []
  elements: object[] = []
  isDialogClosed = false
  isValid = true
  /** What the app hears, and what is posted: the button and the ids. */
  heard = 0
  prevents = false
  posts: { button: Button | null; ids: string[]; files: string[] }[] = []
  getAttribute() {
    return '/answer'
  }
  closest() {
    return this.isDialogClosed ? {} : null
  }
  append(button: Button) {
    button.form = this
  }
  requestSubmit(button: Button | null) {
    if (button && button.form !== this) throw new Error('NotFoundError')
    if (this.isValid) this.press(button)
  }
  /** The browser's own order: our listeners in the capture phase, the app's listener, then the entries of the post. */
  press(button: Button | null = null) {
    let [isStopped, isPrevented] = [false, this.prevents]
    const event = {
      target: this,
      submitter: button,
      get defaultPrevented() {
        return isPrevented
      },
      preventDefault: () => {
        isPrevented = true
      },
      stopImmediatePropagation: () => {
        isStopped = true
      },
    }
    for (const each of this.uploads) if (!isStopped) each.hear('submit', event)
    if (isStopped) return
    this.heard++
    if (isPrevented || button?.formMethod === 'dialog') return
    const formData = new FormData()
    for (const { input } of this.uploads) for (const file of input?.files ?? []) formData.append(input!.name, file)
    for (const each of this.uploads) each.hear('formdata', { target: this, formData })
    this.posts.push({
      button,
      ids: formData.getAll('upload-id') as string[],
      files: [...formData.values()].flatMap((value) => (typeof value === 'string' ? [] : [value.name])),
    })
  }
  reset(defaultPrevented = false) {
    for (const each of this.uploads) each.hear('reset', { target: this, defaultPrevented })
  }
}

/** One upload of the page: what a test does with it, and what it sees of it. */
class Upload {
  input: Input | undefined
  attributes = new Map<string, string>()
  events: Told[] = []
  warnings: string[] = []
  /** How often the focus went to a file that stops the last step, and to the button of a place that needs a file. */
  problems = 0
  asked = 0
  isConnected = true
  preventsUploaded = false
  /** The parts, as in the element. */
  desk!: Desk
  /** An event of the element. It is false when the app stops what comes next. */
  send(name: string, detail: object) {
    this.events.push({ name, detail })
    return !(name === 'ubc-uploaded' && this.preventsUploaded)
  }
  /** An event of the form comes to the element. */
  hear(name: 'submit' | 'formdata' | 'reset', event: object) {
    const { form } = this.desk
    if (name === 'submit') form.onSubmit(event as SubmitEvent)
    else if (name === 'formdata') form.onFormData(event as FormDataEvent)
    else form.onReset(event as Event)
  }
  choose(...names: string[]) {
    const { list, page } = this.desk
    list.add(
      page.places[0]!,
      names.map((name) => ({ name, file: new File(name.startsWith('empty') ? [] : [`words of ${name}`], name) })),
    )
  }
  #row(name: string) {
    return this.desk.list.rows.find((row) => row.name === name)!
  }
  /** Presses *Try again* or *Remove* of a file. */
  again(name: string) {
    this.desk.sending.tryAgain(this.#row(name))
  }
  remove(name: string) {
    void this.desk.sending.remove(this.#row(name))
  }
  state() {
    return this.desk.list.rows.map((row) => `${row.name} ${row.state}`)
  }
  /** One drawing, as `render` of the element does it. */
  begin() {
    const { host, form, sending } = this.desk
    host.refresh()
    form.checkSettings()
    sending.resume()
  }
  /** As in the element: it leaves when nobody puts it back at once. */
  disconnectedCallback() {
    queueMicrotask(() => {
      if (this.isConnected) return
      const { sending, form, voice } = this.desk
      sending.leave()
      form.leave()
      voice.stop()
    })
  }
}

const voice: Voices = {
  regions: [],
  added() {},
  started() {},
  progress() {},
  failed() {},
  kept() {},
  allStored() {},
  missing() {},
  missed() {},
  stopProgress() {},
  stop() {},
}

/** A page with one form, and as many uploads as there are lists of settings. */
function open(...settings: Record<string, string>[]) {
  const asks: Ask[] = []
  const removals: Removal[] = []
  const moves: string[] = []
  const form = new Form()
  const address = 'http://class.test/lab'
  let ids = 0
  const server: Server = {
    send: ({ id, file, to, fields, signal, onProgress }) =>
      new Promise<Answer>((done) => {
        signal.addEventListener('abort', () => done({ ok: false, why: 'lost' }))
        asks.push({
          id,
          name: file.name,
          to,
          fields: fields as [string, string][],
          answer: (answer) => {
            if (answer.ok) onProgress(100)
            done(answer)
          },
        })
      }) as ReturnType<Server['send']>,
    remove: ({ id }) => new Promise<boolean>((done) => removals.push({ id, answer: done })),
    clean: async (file) => ({ file, cleaned: true }),
    isOurs: () => true,
    newId: () => `id${++ids}`,
    fields: () => [], // the fields of a form need a browser
  }
  /** The page of one upload: its one input, in the one form. When the input is gone, a place stays that takes nothing. */
  const pageOf = (upload: Upload): Page => {
    let places: Place[] = []
    /** `max-files` of the upload, as the limit of its one place too. */
    const most = () => Number(upload.attributes.get('max-files') ?? Infinity)
    const gone = { isConnected: false, files: [], matches: () => false } as unknown as HTMLInputElement
    return {
      get places() {
        return places
      },
      layout: 'list',
      get open() {
        return places.filter(({ input }) => input.isConnected && !input.matches(':disabled'))
      },
      form: form as unknown as HTMLFormElement,
      get hasInput() {
        return Boolean(upload.input)
      },
      limit: (name) => (name === 'max-files' ? most() : Infinity),
      isRequired: ({ input }) => (input as unknown as Input).attributes.has('required'),
      read() {
        const input = upload.input as unknown as HTMLInputElement | undefined
        const old = places.find((place) => (input ? place.input === input : !place.max))
        const holder = upload as unknown as HTMLElement
        places = [old ?? { input: input ?? gone, label: holder, list: null, holder, max: input ? most() : 0 }]
      },
      stored: () => [],
      fill(all) {
        for (const { input } of places)
          if (input.isConnected)
            (input as unknown as Input).files = all.flatMap((row) =>
              row.place.input === input && waits(row, all) ? [row.file!] : [],
            )
      },
      keepFromEnter() {},
    }
  }
  /** No looks. The button of a place counts each time that the focus comes to it, and a file each time that the focus goes to its line. */
  const drawingOf = (upload: Upload): Drawing => ({
    parts: [],
    draw() {},
    drawSummary() {},
    showOver() {},
    placeAt: () => undefined,
    keepInSight() {},
    chooseOf: (place) =>
      place.holder === (upload as unknown) ? ({ focus: () => upload.asked++ } as unknown as HTMLElement) : undefined,
    focusOn: () => void upload.problems++,
  })
  const hostOf = (upload: Upload, refresh: () => void): Host => ({
    get isConnected() {
      return upload.isConnected
    },
    isDisabled: false,
    address,
    setting: (name) => upload.attributes.get(name) ?? null,
    isOn: (name) => upload.attributes.has(name),
    warn: (text) => void upload.warnings.push(text),
    changed() {},
    refresh,
    tellFiles: () => void upload.send('ubc-files', {}),
    tellStored: (stored) => upload.send('ubc-uploaded', { stored }),
    all: () => form.uploads.map((each) => each.desk),
    focused: () => null,
    askBeforeLeaving() {},
    open: (next) => void moves.push(next ?? address),
  })
  const uploads = settings.map((each) => {
    const upload = new Upload()
    upload.attributes = new Map(Object.entries(each).filter(([name]) => name !== 'required'))
    upload.input = new Input(form)
    if ('required' in each) upload.input.attributes.add('required')
    const page = pageOf(upload)
    // As `#refresh` and `#makeDesk` of the element.
    const refresh = () => {
      page.read()
      desk.list.read()
      page.fill(desk.list.rows)
      desk.draw.draw()
    }
    const sentences = makeSentences({ own: () => ({}), maxMb: () => Infinity, isPlaces: () => false })
    const desk = { host: hostOf(upload, refresh), server, page, sentences, voice, draw: drawingOf(upload) } as Desk
    desk.list = makeList(desk)
    desk.sending = makeSending(desk)
    desk.form = makeForm(desk)
    upload.desk = desk
    form.uploads.push(upload)
    return upload
  })
  for (const each of uploads) each.begin()
  const send = new Button(form, 'send')
  /** The server answers the oldest post of each file with that name. */
  const answer = async (name: string, what: Answer = { ok: true }) => {
    await turns() // it reads the file first
    const at = asks.findIndex((ask) => ask.name === name)
    if (at < 0) throw new Error(`Nothing asks for ${name}`)
    asks.splice(at, 1)[0]!.answer(what)
    await turns()
  }
  const uploaded = (each: Upload) =>
    each.events.flatMap(({ name, detail }) => (name === 'ubc-uploaded' ? [(detail as { stored: number }).stored] : []))
  return {
    form,
    asks,
    removals,
    moves,
    uploads,
    one: uploads[0]!,
    two: uploads[1]!,
    send,
    answer,
    uploaded,
    online: () => form.uploads.forEach((each) => each.desk.sending.online()),
    back: () => form.uploads.forEach((each) => each.desk.form.onReturn({ persisted: true } as PageTransitionEvent)),
  }
}
const to = { to: '/files' }
const lost: Answer = { ok: false, why: 'lost' }

test('`to`: one press sends the files, then the form once, with the ids in the order of the list and the same button', async () => {
  const { form, one, send, asks, answer, uploaded } = open(to)
  one.choose('1', '2')
  form.press(send)
  await turns()
  expect(asks.map(({ name, to }) => [name, to])).toEqual([['1', '/files']])
  await answer('1')
  expect([form.heard, form.posts.length]).toEqual([0, 0])
  await answer('2')
  expect(form.heard).toBe(1)
  expect(form.posts).toEqual([{ button: send, ids: ['id1', 'id2'], files: [] }])
  expect(uploaded(one)).toEqual([2])
})

test('`to`: with nothing to send the browser posts the form itself; a required input that is empty holds it', async () => {
  const { form, send } = open(to)
  form.press(send)
  expect([form.heard, form.posts.length]).toEqual([1, 1])

  const must = open({ ...to, required: '' })
  must.form.press(must.send)
  await turns()
  expect([must.form.heard, must.one.asked]).toEqual([0, 1])
})

test('a press while files are sent waits for them, and the form goes once', async () => {
  const { form, one, send, answer } = open(to)
  one.choose('1')
  form.press(send)
  form.press(send)
  await turns()
  form.press(send)
  one.choose('2') // it goes with the others
  await answer('1')
  expect(form.posts).toEqual([])
  await answer('2')
  expect(form.posts.map(({ ids }) => ids)).toEqual([['id1', 'id2']])
})

test('`to`: after a failure the form never goes by itself, only with a new press', async () => {
  for (const how of ['again', 'online'] as const) {
    const { form, one, send, answer, online } = open(to)
    one.choose('1')
    form.press(send)
    await answer('1', lost)
    expect([form.heard, one.problems]).toEqual([0, 1])
    if (how === 'again') one.again('1')
    else online()
    await answer('1')
    expect([one.state(), form.heard]).toEqual([['1 stored'], 0])
    form.press(send)
    expect(form.posts.map(({ ids }) => ids)).toEqual([['id1']])
  }
})

test('a refused file holds the form until it is removed', async () => {
  const { form, one, send, answer } = open(to)
  one.choose('1', 'empty')
  form.press(send)
  await answer('1')
  form.press(send)
  await turns()
  expect(form.heard).toBe(0)
  one.remove('empty')
  form.press(send)
  expect(form.posts.map(({ ids }) => ids)).toEqual([['id1']])
})

test('a Remove with no answer holds the form, and its file is not in it', async () => {
  const { form, one, send, answer, removals } = open(to)
  one.choose('1', '2')
  form.press(send)
  await answer('1')
  one.remove('1')
  await answer('2')
  expect(form.posts).toEqual([])
  removals[0]!.answer(true)
  await turns()
  expect(form.posts.map(({ ids }) => ids)).toEqual([['id2']])
})

test('formnovalidate and a button that closes a dialog go at once, with no new file', async () => {
  const { form, one, asks } = open(to)
  one.choose('1')
  form.press(Object.assign(new Button(form), { formNoValidate: true }))
  form.press(Object.assign(new Button(form), { formMethod: 'dialog' }))
  await turns()
  expect([form.heard, asks.length]).toEqual([2, 0])
  expect(form.posts.map(({ ids, files }) => ({ ids, files }))).toEqual([{ ids: [], files: [] }])
})

test('a button that is disabled or gone at the end still gives its name and value, and leaves nothing behind', async () => {
  for (const change of [{ disabled: true }, { form: null }]) {
    const { form, one, send, answer } = open(to)
    one.choose('1')
    form.press(send)
    Object.assign(send, change)
    await answer('1')
    const { button } = form.posts[0]!
    expect(button).toMatchObject({ value: 'send', disabled: false, removed: true, copyOf: send })
  }
})

test('a field that is empty at the second check, or a dialog that is closed: the form stays, and a new press works', async () => {
  for (const change of [{ isValid: false }, { isDialogClosed: true }]) {
    const { form, one, send, answer } = open(to)
    one.choose('1')
    form.press(send)
    Object.assign(form, change)
    await answer('1')
    expect(form.heard).toBe(0)
    Object.assign(form, { isValid: true, isDialogClosed: false })
    form.press(send)
    expect(form.posts.length).toBe(1)
  }
})

test('preventDefault on ubc-uploaded holds the form, and an app that submits it then gets one post', async () => {
  const { form, one, send, answer } = open(to)
  one.preventsUploaded = true
  one.choose('1')
  form.press(send)
  await answer('1')
  expect(form.heard).toBe(0)

  const app = open(to)
  const tell = app.one as unknown as { send(name: string, detail: object): boolean }
  const before = tell.send.bind(tell)
  tell.send = (name, detail) => {
    if (name === 'ubc-uploaded') app.form.requestSubmit(app.send)
    return before(name, detail)
  }
  app.one.choose('1')
  app.form.press(app.send)
  await app.answer('1')
  expect(app.form.posts.length).toBe(1)
})

test('two uploads with `to`: the form goes once, when both are done, also after a file that comes late', async () => {
  const { form, one, two, send, answer, uploaded } = open(to, to)
  one.choose('1')
  two.choose('2')
  form.press(send)
  await answer('1')
  one.choose('3') // the first is done, and the second still sends
  await answer('2')
  expect(form.posts).toEqual([])
  await answer('3')
  expect(form.posts).toEqual([{ button: send, ids: ['id1', 'id3', 'id2'], files: [] }])
  expect([uploaded(one), uploaded(two)]).toEqual([[2], [1]])
})

test('two uploads: a problem in one holds the form, and Try again while the other sends goes along', async () => {
  const { form, one, two, send, answer } = open(to, to)
  one.choose('1')
  two.choose('2')
  form.press(send)
  await answer('1', lost)
  one.again('1')
  await answer('2')
  expect(form.posts).toEqual([])
  await answer('1')
  expect(form.posts.map(({ ids }) => ids)).toEqual([['id1', 'id2']])

  const other = open(to, to)
  other.one.choose('1')
  other.two.choose('2')
  other.form.press(other.send)
  await other.answer('1')
  await other.answer('2', lost)
  expect([other.form.heard, other.one.problems + other.two.problems]).toEqual([0, 1])
})

test('two uploads in a form of its own: both send, and the page moves once; one empty list is no problem, two are', async () => {
  const { form, one, two, send, answer, moves } = open({}, { next: '/next' })
  form.press(send)
  await turns()
  expect([one.asked, two.asked, moves]).toEqual([1, 0, []])
  one.choose('1')
  two.choose('2')
  form.press(send)
  await answer('1')
  expect(moves).toEqual([])
  await answer('2')
  expect([moves, form.heard]).toEqual([['/next'], 0])

  const half = open({ next: '/next' }, {})
  half.two.choose('2')
  half.form.press(half.send)
  await half.answer('2')
  expect(half.moves).toEqual(['/next'])

  const must = open({ next: '/next' }, { required: '' })
  must.one.choose('1')
  must.form.press(must.send)
  await turns()
  expect([must.one.asked, must.two.asked, must.asks.length]).toEqual([0, 1, 0])
})

test('one of two has no `to`: it says so, and the form with the written answer still goes', async () => {
  const { form, one, two, send, answer, moves } = open(to, {})
  expect([one.warnings.length, two.warnings.length]).toEqual([0, 1])
  two.choose('2')
  form.press(send)
  await answer('2')
  expect([form.posts.map(({ ids, files }) => ({ ids, files })), moves]).toEqual([[{ ids: ['id1'], files: [] }], []])
})

test('two uploads: a Remove in one while the other sends is waited for, and a draft meanwhile does not name that file', async () => {
  const { form, one, two, send, answer, removals } = open(to, to)
  one.choose('1')
  two.choose('2')
  form.press(send)
  await answer('1')
  one.remove('1')
  form.press(Object.assign(new Button(form), { formNoValidate: true }))
  expect(form.posts.map(({ ids }) => ids)).toEqual([[]])
  await answer('2')
  expect(form.posts.length).toBe(1)
  removals[0]!.answer(true)
  await turns()
  expect(form.posts.map(({ ids }) => ids)).toEqual([[], ['id2']])
})

test('two uploads that send at once, then a press: one post, and each says once that it is done', async () => {
  const { form, one, two, send, answer, uploaded } = open({ ...to, 'at-once': '' }, { ...to, 'at-once': '' })
  one.choose('1')
  two.choose('2')
  form.press(send)
  await answer('1')
  await answer('2')
  expect([form.posts.length, uploaded(one), uploaded(two)]).toEqual([1, [1], [1]])
})

test('in a form of its own, an input that goes with its only file moves nothing', async () => {
  const { form, one, send, moves } = open({ next: '/next' })
  one.choose('1')
  form.press(send)
  one.input = undefined
  one.begin()
  await turns()
  expect([one.state(), moves]).toEqual([[], []])
})

test('one of two uploads leaves the page while it sends: the form waits for a new press', async () => {
  const { form, one, two, send, answer } = open(to, to)
  one.choose('1')
  two.choose('2')
  form.press(send)
  two.isConnected = false
  form.uploads.pop()
  two.disconnectedCallback()
  await answer('1')
  expect(form.posts).toEqual([])
  form.press(send)
  await turns()
  expect(form.posts.map(({ ids }) => ids)).toEqual([['id1']])
})

test('at-once: files go with no press, and the page stays; a press meanwhile waits', async () => {
  for (const settings of [{ 'at-once': '' }, { ...to, 'at-once': '' }]) {
    const { form, one, send, answer, moves, uploaded } = open(settings)
    one.choose('1')
    await answer('1')
    expect([one.state(), uploaded(one), moves, form.heard]).toEqual([['1 stored'], [1], [], 0])
    one.choose('2')
    form.press(send)
    await turns()
    expect([moves, form.heard]).toEqual([[], 0])
    await answer('2')
    expect('to' in settings ? form.posts.map(({ ids }) => ids) : moves).toEqual(
      'to' in settings ? [['id1', 'id2']] : ['http://class.test/lab'],
    )
  }
})

test('at-once in one of two: the other sends nothing before a press', async () => {
  const { one, two, asks, answer, uploaded } = open({ ...to, 'at-once': '' }, to)
  one.choose('1')
  two.choose('2')
  await turns()
  expect(asks.map(({ name }) => name)).toEqual(['1'])
  await answer('1')
  expect([asks.length, two.state(), uploaded(one), uploaded(two)]).toEqual([0, ['2 ready'], [1], []])
})

test('at-once after a lost connection: a new file starts the others again, and one try by itself', async () => {
  const { one, asks, answer, online } = open({ ...to, 'at-once': '' })
  one.choose('1', '2')
  await answer('1', lost)
  expect(asks).toEqual([])
  one.choose('3')
  await answer('2')
  await answer('3')
  expect(one.state()).toEqual(['1 failed', '2 stored', '3 stored'])
  online()
  await answer('1')
  expect(one.state()).toEqual(['1 stored', '2 stored', '3 stored'])
})

test('Back to a page that the browser kept: what was sent before the form went is gone; without that, it stays', async () => {
  for (const settings of [to, { next: '/next' }]) {
    const { form, one, send, answer, back } = open(settings)
    one.choose('1')
    back()
    form.press(send)
    await answer('1')
    back()
    expect(one.state()).toEqual([])
  }
  // The person only looked at another page, or a script of the app sends the form.
  const { form, one, send, answer, back } = open({ ...to, 'at-once': '' })
  one.choose('1')
  await answer('1')
  back()
  expect(one.state()).toEqual(['1 stored'])
  form.prevents = true
  form.press(send)
  back()
  expect(one.state()).toEqual(['1 stored'])
})

test('reset takes away what is chosen and keeps what is stored; it stops a press; a stopped reset does nothing', async () => {
  const { form, one, send, answer, removals } = open(to)
  one.choose('1', '2', '3')
  form.press(send)
  await answer('1')
  form.reset(true)
  await turns()
  expect(one.state().length).toBe(3)
  form.reset()
  await expect.poll(() => removals.length).toBe(1) // the server can have the file that was on its way
  expect(one.state()).toEqual(['1 stored', '2 ready'])
  removals[0]!.answer(true)
  await turns()
  expect([one.state(), form.heard]).toEqual([['1 stored'], 0])
})

test('a file that is removed while it is on its way is not sent again, when the server does not confirm the Remove', async () => {
  const { form, one, send, asks, answer, removals } = open(to)
  one.choose('1', '2')
  form.press(send)
  await turns()
  one.remove('1')
  await answer('2')
  removals[0]!.answer(false)
  await turns()
  // The one post of the file is the one that Remove stopped.
  expect([one.state(), asks.map(({ name }) => name), form.posts]).toEqual([['1 ready', '2 stored'], ['1'], []])
})

test('a file that is removed before its post begins never goes, and the next one goes on', async () => {
  const { form, one, send, asks, answer } = open(to)
  one.choose('1', '2')
  form.press(send)
  one.remove('1')
  await answer('2')
  expect([asks, form.posts.map(({ ids }) => ids)]).toEqual([[], [['id2']]])
})

test('with a limit of one, a file that the page refuses does not take the place of a good one', async () => {
  const { form, one, send, answer } = open({ ...to, 'max-files': '1' })
  one.choose('1')
  one.choose('empty')
  expect(one.state()).toEqual(['1 ready', 'empty refused'])
  form.press(send)
  await answer('1')
  expect(one.state()).toEqual(['1 stored', 'empty refused'])
})

test('in a form of its own, a required place that loses its file while the others are sent holds the page', async () => {
  const { form, one, two, send, answer, moves } = open({ required: '' }, {})
  one.choose('1')
  two.choose('2')
  form.press(send)
  one.remove('1')
  await answer('2')
  expect([moves, one.asked]).toEqual([[], 1])
})

test('one of two uploads leaves the page after its file is stored: the form waits for a new press', async () => {
  const { form, one, two, send, answer } = open(to, to)
  one.choose('1')
  two.choose('2')
  form.press(send)
  await answer('2')
  two.isConnected = false
  form.uploads.pop()
  two.disconnectedCallback()
  await answer('1')
  expect(form.posts).toEqual([])
  form.press(send)
  await turns()
  expect(form.posts.map(({ ids }) => ids)).toEqual([['id1']])
})

test('a draft that a script saves with no submit, then a reset: the stored file stays', async () => {
  const { form, one, answer } = open({ ...to, 'at-once': '' })
  one.choose('1')
  await answer('1')
  one.hear('formdata', { target: form, formData: new FormData() })
  form.reset()
  await turns()
  expect(one.state()).toEqual(['1 stored'])
})

test('at-once says once that all is stored: also after a second file that came meanwhile, and after a new drawing', async () => {
  const { one, answer, uploaded } = open({ 'at-once': '' })
  one.choose('1')
  await turns()
  one.choose('2')
  await answer('1')
  await answer('2')
  expect(uploaded(one)).toEqual([2])
  one.begin()
  one.begin()
  await turns()
  expect(uploaded(one)).toEqual([2])
})

test('Back after a submit that the app stopped and posted itself: the stored file stays', async () => {
  const { form, one, send, answer, back } = open(to)
  form.prevents = true
  one.choose('1')
  form.press(send)
  await answer('1')
  one.hear('formdata', { target: form, formData: new FormData() })
  back()
  expect([form.heard, one.state()]).toEqual([1, ['1 stored']])
})

test('online again: a file that the server refused with no words is not sent by itself', async () => {
  const { form, one, send, asks, answer, online } = open(to)
  one.choose('1')
  form.press(send)
  await answer('1', { ok: false, why: 'server' })
  online()
  await turns()
  expect([asks, one.state()]).toEqual([[], ['1 failed']])
})

test('the post loses only the files of the upload, and gets the ids', () => {
  const data = new FormData()
  const [own, other] = [new File(['a'], 'a.pdf'), new File(['bb'], 'b.pdf')]
  data.append('file', own)
  data.append('file', 'words')
  data.append('file', other)
  data.append('file', new File([], ''))
  data.append('answer', 'Ice')
  changePost(data, [{ name: 'file', files: [own] }] as unknown as HTMLInputElement[], ['x', 'y'])
  expect([...data].map(([name, value]) => [name, typeof value === 'string' ? value : value.name])).toEqual([
    ['answer', 'Ice'],
    ['file', 'words'],
    ['file', 'b.pdf'],
    ['upload-id', 'x'],
    ['upload-id', 'y'],
  ])
})

test('a run that fails ends, and does not go round for ever', async () => {
  let runs = 0
  expect(
    await runAll(
      () => [1, 2],
      async (one) => {
        runs++
        return one === 1
      },
      () => false,
      () => false,
    ),
  ).toBe(false)
  expect(runs).toBe(2)
})
