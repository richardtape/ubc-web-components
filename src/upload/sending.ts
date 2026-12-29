// One run of ubc-upload: the files go to the server one after another, and a Remove asks the server.
// Only this part knows if a file is on its way, if sending is held, and if the one try by itself is still there.
/*
 * One press, from start to end:
 * 1. `onSubmit` in form.ts hears it. When nothing waits, the browser posts the form itself. Else the event stops there, and
 *    `press.isOn` is true. All uploads of the form share that press.
 * 2. `sendAll` here marks each file as `asked`. With `at-once`, `add` in list.ts does that, and there is no press.
 * 3. `goOn` in form.ts waits for all of them. `goThrough` here is the run of one upload: it asks `nextStep` in rows.ts what
 *    comes next, again and again. It sends one file, or waits for a Remove.
 * 4. `settle` in rows.ts puts each answer in its row. Without a clear answer, sending is held, and the others wait.
 * 5. When all is stored, `goOn` opens `next`, or submits the larger form again. That submit comes to `onSubmit` too, and goes.
 * 6. When something is wrong, the focus goes to that file. In a larger form, the press ends there: an answer never goes by itself.
 * A lost connection gets one more try by itself: `online` here, also when it came too early, while a request still hung.
 */
import type { Desk, Sending } from './desk.ts'
import {
  askFor,
  canLeave,
  failSending,
  isAllStored,
  isKept,
  megabyte,
  nextStep,
  unask,
  settle,
  startRow,
  stopRow,
  waits,
  type Answer,
  type Row,
} from './rows.ts'

/** The parts that the sending talks to. */
type Needs = Pick<Desk, 'host' | 'server' | 'page' | 'voice' | 'draw' | 'list' | 'form'>

class SendingOfUpload implements Sending {
  #desk: Needs
  /** The run that goes on now. */
  #run: Promise<boolean> | undefined
  /** The file that is on its way. `ended` is done when its post has its answer, or stopped. */
  #now: { row: Row; stop: AbortController; ended: Promise<void> } | undefined
  /** Each Remove that waits for the server. */
  #removals = new Set<Promise<void>>()
  /** After a lost connection it tries once by itself. A press gives it one more. */
  #mayTryAlone = false
  /** Sending stopped, and the others wait. */
  #isHeld = false
  /** The connection came back while a request still hung. */
  #isBack = false

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get isRunning(): boolean {
    return Boolean(this.#run)
  }

  get isPosting(): boolean {
    return Boolean(this.#now)
  }

  start(): void {
    if (!this.#desk.list.counted.some((row) => row.state === 'ready' && row.asked)) return
    this.#isHeld = false
    this.#mayTryAlone = true
    void this.#desk.form.goOn()
  }

  resume(): void {
    if (this.#desk.host.isOn('at-once') && !this.#run && !this.#isHeld) this.start()
  }

  sendAll(): Promise<boolean> {
    const { host, list, draw, form } = this.#desk
    host.refresh()
    this.#mayTryAlone = true
    form.keepAddress()
    for (const row of list.counted) {
      if (isKept(row)) row.note = ''
      if (waits(row, list.rows)) this.#ask(row)
    }
    draw.draw() // while another file is on its way, nothing else draws, and the press would seem to do nothing
    return this.goThrough()
  }

  goThrough(): Promise<boolean> {
    return (this.#run ??= this.#sendEach()
      .catch((error: unknown) => {
        console.error(error) // a mistake of ours must not keep the form for ever, or leave a file that is "Sending"
        failSending(this.#desk.list.rows)
        this.#isHeld = true
        this.#desk.host.changed()
        return false
      })
      .finally(() => {
        this.#run = undefined
      }))
  }

  remove(row: Row): Promise<void> | void {
    const { host, list } = this.#desk
    if (row.leaving) return
    if (canLeave(row)) {
      list.drop(row)
      if (row.tried) void this.#postRemove(row) // the second Remove waits for nothing, and the server can answer again by now
      host.refresh()
      return this.#goOnWithout()
    }
    Object.assign(row, { leaving: true, note: '' })
    const now = this.#now?.row === row ? this.#now : undefined
    // When all bytes are sent, the server can be storing them now. A Remove that comes first would find nothing.
    if (now && row.percent < 100) this.stop(row, 'ready')
    const removal = this.#askToRemove(row, now?.ended).finally(() => this.#removals.delete(removal))
    this.#removals.add(removal)
    host.refresh()
    return removal
  }

  stop(row: Row, state: 'ready' | 'failed'): void {
    stopRow(row, state)
    this.#now?.stop.abort()
  }

  letGo(row: Row): void {
    if (this.#now?.row === row) this.#now.stop.abort()
  }

  tryAgain(row: Row): void {
    const { host, list, draw, form } = this.#desk
    if (row.state !== 'failed' || !waits(row, list.counted) || !list.counted.includes(row)) return
    this.#mayTryAlone = row.retried = true
    this.#ask(row)
    draw.draw() // as in `sendAll`
    this.#sayStart() // it can wait for a long time
    form.goOnFrom(host.focused())
    draw.keepInSight() // the line is not as high while its file is sent
  }

  online(): void {
    if (this.#run) this.#isBack = true
    else if (this.#tryAlone()) this.#desk.form.goOnFrom(undefined)
  }

  /** The same id goes with each file at the next press, so there is no second copy. */
  leave(): void {
    this.#now?.stop.abort()
    unask(this.#desk.list.rows)
    this.#mayTryAlone = this.#isHeld = this.#isBack = false
  }

  #ask(row: Row): void {
    this.#isHeld = false
    askFor(row)
  }

  async #sendEach(): Promise<boolean> {
    const { host, list, voice } = this.#desk
    this.#isBack = false
    const didSend = await this.#takeSteps()
    if (!host.isConnected) return false
    for (const row of list.rows) row.retried = false
    host.refresh()
    const rows = list.counted
    const isDone = isAllStored(rows)
    if (didSend && isDone && rows.length) voice.allStored(rows.length)
    return isDone
  }

  /** One step after another, until nothing is left to do. It is true when it sent a file. */
  async #takeSteps(): Promise<boolean> {
    const { host, list, voice } = this.#desk
    let [isStart, didSend] = [true, false]
    const pause = () => {
      host.askBeforeLeaving(false)
      voice.stopProgress()
    }
    try {
      while (host.isConnected) {
        // a press can come at any time, so it looks again after each step
        const step = nextStep(list.counted, this.#removals, this.#isHeld)
        if (step?.send) {
          if (isStart) this.#sayStart()
          host.askBeforeLeaving(true)
          didSend = true
          isStart = this.#isHeld = !(await this.#sendOne(step.send))
          continue
        }
        pause()
        if (step?.wait) await step.wait
        else if (step?.remove) await this.remove(step.remove)
        else if (!this.#isBack || !this.#tryAlone()) break
      }
    } finally {
      pause()
    }
    return didSend
  }

  #sayStart(): void {
    const { rows } = this.#desk.list
    const count = rows.filter((row) => row.state === 'ready' && row.asked && waits(row, rows)).length
    this.#desk.voice.started(count)
  }

  /** Sends one file. It is false when the others must wait: there is no connection, or the server does not say what is wrong with this file. */
  async #sendOne(row: Row): Promise<boolean> {
    const { host, list, voice, draw } = this.#desk
    const stop = new AbortController()
    let end = () => {}
    this.#now = {
      row,
      stop,
      ended: new Promise((done) => {
        end = done
      }),
    }
    const wasTried = row.tried
    startRow(row)
    draw.draw()
    const sent = await this.#post(row, row.file!, stop.signal).finally(() => {
      this.#now = undefined
      draw.draw() // when the person removed the file, nothing else draws until the server answers
      end()
    })
    if (!host.isConnected) return false
    if (!list.rows.includes(row)) return true // the person removed it
    // The app's list can have the file before its answer comes. The answer changes nothing then.
    const isStored = sent.ok || row.state === 'stored'
    if (!isStored && row.state !== 'sending') return true // it was stopped, and its state says why
    const goesOn = settle(row, isStored ? { ok: true } : sent, wasTried)
    if (!isStored && !row.leaving) voice.failed(row)
    host.refresh()
    if (isStored) host.tellFiles()
    return goesOn || Boolean(row.leaving) // nobody hears about a file that leaves, so the next one finds out
  }

  async #post(row: Row, chosen: File, signal: AbortSignal): Promise<Answer> {
    const { host, server, page, voice, draw, form } = this.#desk
    let file = chosen
    const stopped = new Promise<never>((done) => signal.addEventListener('abort', done as () => void)) // `isOver` says so first
    const isOver = () => signal.aborted || row.state !== 'sending' // stopped, or in the app's list by now
    // The browser sends no file that changed after it was chosen, and says only that the request failed. So we look first.
    // Firefox reads it, but a shorter file has no last byte. A longer one loses the end of its post there, and gets the words of `server`.
    const canRead = await Promise.race([
      chosen
        .slice(-1)
        .arrayBuffer()
        .then(
          ({ byteLength }) => byteLength > 0,
          () => false,
        ),
      stopped,
    ])
    if (isOver()) return { ok: false, why: 'lost' }
    if (!canRead) return { ok: false, why: 'changed' }
    if (host.isOn('clean-photos')) {
      const photo = await Promise.race([server.clean(file), stopped])
      if (isOver()) return { ok: false, why: 'lost' }
      file = photo.file
      row.note = photo.cleaned ? '' : 'detailsKept'
      draw.draw()
    }
    if (file.size > page.limit('max-mb') * megabyte) return { ok: false, why: 'tooLarge' } // a photo that is saved again can be larger
    const to = form.address
    if (server.isOurs(to)) row.tried = true
    return server.send({
      to,
      fields: form.fields(form.press.button),
      name: row.place.input.name || 'file',
      file,
      id: row.id,
      signal,
      onProgress: (percent) => {
        if (row.state !== 'sending') return
        row.percent = percent
        draw.draw()
        voice.progress(row)
      },
    })
  }

  /**
   * Only 204 means removed. Then the file is out of our list, also while the app's list still has it.
   * The request goes on when the element leaves the page. If it stopped, nobody would know if the file is still stored.
   */
  async #askToRemove(row: Row, sent: Promise<void> | undefined): Promise<void> {
    const { host, list, voice } = this.#desk
    await sent
    const isRemoved = await this.#postRemove(row)
    row.leaving = false
    if (isRemoved) list.forget(row)
    else {
      row.note = row.state === 'stored' ? 'notRemoved' : 'mayStay'
      voice.kept(row)
    }
    host.refresh()
    if (isRemoved) this.#goOnWithout()
  }

  /** A file is gone. With `at-once`, one that waited for its room, or behind it, goes now. */
  #goOnWithout(): void {
    this.#desk.host.tellFiles()
    if (this.#desk.host.isOn('at-once')) this.start()
  }

  #postRemove({ id, from }: Row): Promise<boolean> {
    const { server, form } = this.#desk
    return server.remove({ to: from ?? form.address, fields: form.fields(), id, signal: new AbortController().signal })
  }

  /** The one try by itself. It says whether there is something to send. */
  #tryAlone(): boolean {
    const { list } = this.#desk
    this.#isBack = false
    const lost = list.counted.filter((row) => row.state === 'failed' && row.why === 'lost' && waits(row, list.rows))
    if (!this.#mayTryAlone || !lost.length) return false
    this.#mayTryAlone = false
    for (const row of lost) this.#ask(row)
    return true
  }
}

/** Makes the sending of one upload. */
export const makeSending = (desk: Needs): Sending => new SendingOfUpload(desk)
