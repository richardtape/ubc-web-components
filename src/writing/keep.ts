// The draft and the copy of one box: when words are saved, when they go, and what the person can put back. The table in the comment of
// ubc-writing says what happens when. Words must never be lost here, so each new copy is written before the old draft is removed.
import {
  currentToken,
  keyOf,
  readCopy,
  readDraft,
  readToken,
  removeCopy,
  removeDraft,
  writeCopy,
  writeDraft,
} from '../draft.ts'
import type { UbcWriting } from '../elements/writing.ts'
import type { Desk, Keep, Offered } from './desk.ts'
import { fromServer, isSpoken, textareaOf } from './page.ts'

/** Which element keeps each draft. Two boxes on a page never keep the same one. All boxes of the page share this list. */
export const keepers: Map<string, UbcWriting> = new Map()

/** Kept words are compared in this form, on both sides. White space alone is never a different answer. */
const inOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

class KeepOfWriting implements Keep {
  #writing: UbcWriting
  #desk: Pick<Desk, 'host'>
  #key: string | undefined
  #opened: HTMLTextAreaElement | undefined
  /** `clear` was called before the box was ready. */
  #clearFirst = false
  /** The token when the box opened, or was last saved. If it is another one later, somebody signed out. */
  #token: string | null = null
  /** The form was sent, and the page is still open. */
  #sent: { event: SubmitEvent; key: string; text: string; token: string | null } | undefined
  /** What `#findOther` found just before the change that is on its way. After the change, the old words look like others. */
  #before: { other: string | undefined } | undefined
  /** The words that `take` gave to a script, and that no server has yet. */
  #taken: string | undefined

  constructor(writing: UbcWriting, desk: Desk) {
    this.#writing = writing
    this.#desk = desk
  }

  get opened(): HTMLTextAreaElement | undefined {
    return this.#opened
  }

  get #textarea(): HTMLTextAreaElement | null {
    return textareaOf(this.#writing)
  }

  open(): void {
    this.#open(true)
  }

  follow(): void {
    if (this.#opened) this.#open(false)
  }

  beforeInput(): void {
    // the address and the draft can be new, and an app can empty the box with no event
    this.follow()
    this.#before = { other: this.#findOther() }
    setTimeout(() => {
      this.#before = undefined
    }) // Delete at the end of the box changes nothing, so no `input` comes
  }

  leave(): void {
    if (this.#key !== undefined && keepers.get(this.#key) === this.#writing) keepers.delete(this.#key) // it takes the key again when it returns
  }

  clear(): void {
    this.follow()
    this.#sent = undefined // words on their way are not kept either
    this.#writing.querySelector('ubc-speak')?.dispatchEvent(new Event('sent')) // a sound that failed goes too
    this.#clearFirst = !this.#opened && this.#writing.hasAttribute('keep')
    const key = this.#findKey()
    if (key !== undefined)
      this.#store(() => {
        removeDraft(key)
        removeCopy(key)
      })
    this.#token = '' // no browser has this token, so the back button does not show the words
    this.#desk.host.refresh()
  }

  take(): () => void {
    const text = this.#textarea?.value ?? ''
    this.follow()
    const key = this.#key
    this.#sent = undefined
    if (key !== undefined && text.trim()) {
      this.#taken = text
      this.#store(() => {
        // the copy comes first: if it fails, the draft stays
        writeCopy(key, { kind: 'sent', text, at: Date.now() })
        removeDraft(key)
      })
    }
    if (this.#textarea) this.fill('')
    return () => {
      if (key === undefined) return
      this.#store(() => {
        if (readCopy(key)?.text === text) removeCopy(key)
      })
      if (this.#taken === text) this.#taken = undefined
      this.#desk.host.refresh()
    }
  }

  onSubmit(event: Event): void {
    const textarea = this.#textarea
    if (!textarea || event.target !== textarea.form) return
    this.#open(false)
    const key = this.#key
    const { submitter } = event as SubmitEvent
    const method = submitter?.getAttribute('formmethod') ?? textarea.form!.getAttribute('method')
    const posts = !textarea.matches(':disabled') && textarea.name !== '' && method?.toLowerCase() !== 'dialog'
    this.#sent =
      posts && key !== undefined
        ? { event: event as SubmitEvent, key, text: textarea.value, token: this.#token }
        : undefined
  }

  /** The page closes. If the form was sent, and no script stopped it later, the words are on their way. */
  onPageHide(): void {
    const sent = this.#sent
    this.#sent = undefined
    if (!sent || sent.event.defaultPrevented) return
    const { key, text, token } = sent
    this.#store(() => {
      // the copy comes first: if it fails, the draft stays
      if (token !== readToken()) return // storage was cleared, so a draft in it now is not from this person
      const draft = readDraft(key)
      if (text !== fromServer(this.#opened!)) {
        if (text.trim()) writeCopy(key, { kind: 'sent', text, at: Date.now() })
        if (draft && inOneLine(draft.text) === inOneLine(text)) removeDraft(key)
      } else if (draft && this.#isNew(draft.text)) {
        writeCopy(key, { kind: 'draft', text: draft.text, at: Date.now() })
        removeDraft(key)
      }
    })
  }

  /** The page comes back from the page cache with its old words. After a sign-out it opens again, as a new page. */
  onPageShow({ persisted }: PageTransitionEvent): void {
    const textarea = this.#opened
    if (!persisted || !textarea || !this.#store(() => this.#token !== readToken())) return
    textarea.value = textarea.defaultValue
    this.#letGo()
    this.open()
    this.fill(textarea.value) // so an app that listens knows
  }

  #findKey(): string | undefined {
    const keep = this.#writing.getAttribute('keep')
    const name = this.#writing.getAttribute('name') || this.#textarea?.name
    return keep === null || name === undefined ? undefined : keyOf(keep, name)
  }

  #letGo(): void {
    this.leave()
    this.#key = this.#opened = undefined
  }

  /** Finds the draft of this box, and puts it in the box if it may. If it cannot go there, it is offered. */
  #open(mayFill: boolean): void {
    const textarea = this.#textarea
    const key = textarea ? this.#findKey() : undefined
    if (!textarea || key === undefined) return this.#letGo()
    const keeper = keepers.get(key)
    if (keeper && keeper !== this.#writing && keeper.isConnected) {
      this.#letGo()
      return this.#desk.host.warn(
        `has the same name and the same keep="${this.#writing.getAttribute('keep')}" as another one on this page, so it keeps no draft. Give each its own keep.`,
      )
    }
    const isFirst = this.#opened === undefined
    const isSame = key === this.#key && textarea === this.#opened
    if (key !== this.#key) this.#letGo()
    keepers.set(key, this.#writing)
    if (isSame) return
    this.#key = key
    this.#opened = textarea
    if (this.#clearFirst) return this.clear()
    this.#start(key, textarea, isFirst, mayFill)
  }

  /** The box has a new key, or it is another textarea. `isFirst`: no words of this element were kept just before. */
  #start(key: string, textarea: HTMLTextAreaElement, isFirst: boolean, mayFill: boolean): void {
    this.#token = this.#store(currentToken) ?? null
    const from = fromServer(textarea)
    if (textarea.value !== from) {
      // When the key changed, the words in the box can belong to the old key. They are saved when the person writes more.
      if (isFirst) this.save()
      return
    }
    const draft = this.#store(() => readDraft(key))
    if (mayFill && draft?.from === from) this.fill(draft.text)
  }

  /** Whether a person can lose these words: the box does not have them, and does not begin with them. */
  #isNew(text: string): boolean {
    return !inOneLine(this.#textarea!.value).startsWith(inOneLine(text))
  }

  /** The words of the draft, if the box does not have them. */
  #findOther(): string | undefined {
    const key = this.#key
    const text = key === undefined ? undefined : this.#store(() => readDraft(key)?.text)
    return text !== undefined && this.#isNew(text) ? text : undefined
  }

  get offered(): Offered | undefined {
    const key = this.#key
    if (key === undefined || this.#textarea !== this.#opened) return undefined
    // While a person speaks, ubc-speak makes the box read-only for a moment. The offer stays then.
    if (this.#opened.matches(':disabled, :read-only') && !isSpoken(this.#writing)) return undefined
    const other = this.#findOther()
    const copy = this.#store(() => readCopy(key))
    if (copy && copy.text !== this.#taken && this.#isNew(copy.text)) return copy
    return other === undefined ? undefined : { kind: 'draft', text: other }
  }

  removeCopy(): void {
    this.#store(() => removeCopy(this.#key!))
  }

  removeDraft(): void {
    this.#store(() => removeDraft(this.#key!))
  }

  fill(text: string): void {
    this.#before = undefined // it was for a key, and this is not one
    const textarea = this.#textarea!
    textarea.value = text
    textarea.dispatchEvent(new Event('input', { bubbles: true })) // as when a person writes: an app can listen
  }

  save(): void {
    const key = this.#key
    const { other } = this.#before ?? { other: this.#findOther() } // a script and some tools send no `beforeinput`
    this.#before = undefined
    if (key === undefined || this.#textarea !== this.#opened) return
    const [text, from] = [this.#opened.value, fromServer(this.#opened)]
    this.#store(() => {
      if (text === from) {
        if (other === undefined) removeDraft(key)
        return
      }
      if (other !== undefined && this.#isNew(other)) writeCopy(key, { kind: 'draft', text: other, at: Date.now() }) // if this fails, the draft stays
      writeDraft(key, { text, from })
      this.#token = currentToken()
    })
  }

  /** Storage can be full, blocked or absent. Then there is no draft, and all else works. */
  #store<T>(use: () => T): T | undefined {
    try {
      return use()
    } catch {
      this.#desk.host.warn('cannot keep a draft: the storage of this browser is full or blocked.')
      return undefined
    }
  }
}

/** Makes what keeps the words of one ubc-writing. */
export const makeKeep = (writing: UbcWriting, desk: Desk): Keep => new KeepOfWriting(writing, desk)
