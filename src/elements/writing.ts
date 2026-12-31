import { UbcAnswer } from '../answer.ts'
import type { Setting } from '../base.ts'
import { removeEverything, removeOldCopies } from '../draft.ts'
import { makeCount } from '../writing/count.ts'
import type { Desk, Host } from '../writing/desk.ts'
import { makeFrame } from '../writing/frame.ts'
import { keepers, makeKeep } from '../writing/keep.ts'
import { writingStyles } from '../writing/looks.ts'
import { makeOffer } from '../writing/offer.ts'
import { maxOf, textareaOf } from '../writing/page.ts'
import { makeVoice } from '../writing/voice.ts'

try {
  removeOldCopies()
} catch {
  /* no storage, so no copies */
}

/**
 * An answer in a person's own words. It adds a count and a draft to the textarea inside it. That stays an ordinary
 * textarea: the form posts it, with the script and without it.
 *
 * **The count.** A character is what `maxlength` and `text.length` count, so an emoji is two or more. A form posts a
 * new line as two characters, so a server changes `\r\n` to `\n` before it counts. The element removes `maxlength`: it
 * cuts a long paste, and the person does not see that. All the words stay, and the form waits until they fit.
 *
 * **The draft.** `keep` keeps two things, for this address with its query, this `keep` and this `name`:
 * - the *draft*, in this browser: words that were not sent;
 * - one *copy*, in this tab, for one hour: the words that were sent, or an earlier draft. A newer copy replaces it.
 *   While the box has other words, two buttons offer to put the copy back or to remove it. The offer does not show the words.
 *
 * | When | The box | The draft | The copy |
 * |---|---|---|---|
 * | a person writes | | is saved | stays, or is the earlier draft that was on offer |
 * | a person puts words back | gets them | is these words | is the words that were in the box |
 * | the form is sent, and the page closes | | is removed, if only white space changed after that | is the sent words |
 * | the box was empty or not changed when the form was sent | | an earlier draft on offer is removed | stays, or is that draft |
 * | a script or the browser stops the form | | stays | stays |
 * | the page opens again | gets the draft | stays | is offered |
 * | the server sends other words | stays | stays, and is offered | stays |
 * | a person writes before the script loads | stays | is these words | is the old draft |
 * | `clear()` | stays | is removed | is removed |
 * | the form is reset | gets the server's words | is removed | is removed |
 * | `keep`, `name` or the address changes | gets the other draft, if it is empty | stays with its own key | stays with its own key |
 * | the back button shows the page after sign-out | opens again, with nothing of the first person | | |
 *
 * - The copy and its offer end after one hour, because other people can use the same computer. The words on offer are private.
 *   When the offer ends while one of its buttons has the focus, the focus goes to the box.
 * - A browser does not tell if sent words arrived. So the copy is offered after a good send too, if the box is empty.
 *   Show the words that the server has, and there is no offer.
 * - The sent words are worth more than an earlier draft, because the person chose to send them.
 * - A script that sends the words itself calls `clear()` after its server has them. `form.submit()` sends no event, so
 *   use `requestSubmit()`.
 *
 * **Sign-out on a computer that people share.** Write `autocomplete="off"` on the textarea, or the browser puts the
 * words back by itself when a person goes back. Load ubc.js on the page that the person sees after sign-out, and add
 * the script below. It removes every draft and copy of this site, and the page needs no box.
 *
 * `customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())`
 *
 * As a second protection, put the person in `keep`, such as `keep="week-3-4711"`. Then the next person has other drafts.
 *
 * **The tools.** Put a button of your app in `slot="tools"` or `slot="tools-end"`. Then one frame holds the words and the
 * tools. Write `type="button"` on each tool that does not send the form. A tool has words, or an icon with an `aria-label`.
 *
 * **What a person adds,** such as files, stands above the words in `<ul slot="added">`. Each line is
 * `<li><span>ice-core.csv</span><button type="button" aria-label="Remove ice-core.csv"></button></li>`. An empty button shows a cross. When a line comes, a
 * screen reader hears its first part, such as "ice-core.csv added". Your script removes a line, and then puts the focus on another part.
 *
 * | `layout` | What a person sees |
 * |---|---|
 * | `toolbar` | The words, and the tools below them |
 * | `line` | One row: tools, words, tools. Long words take the whole first row, and the tools go below |
 *
 * The count of `max` stands beside the tools. In `line`, it shows only near the limit, or when the words are long.
 * An error, the offer and the slot `below` stand below the frame.
 *
 * A script that changes the words must send an `input` event from the textarea, or the count and the draft are old.
 * @element ubc-writing
 * @attr {string} name - The name that the form posts. Give the textarea the same name. If it is different, the element changes it and warns.
 * @attr {number} max - The most characters. The person sees how many are left.
 * @attr {string} keep - Keeps a draft in this browser until the form is sent. Give each question its own `keep`.
 * @attr {"toolbar" | "line"} layout - Where the tools stand. The default is "toolbar". With no tools, it does nothing.
 * @slot - A label and its textarea. The textarea stands directly in the element when there are tools.
 * @slot box - The element puts the textarea here when there are tools. You do not write it.
 * @slot added - What a person added, such as files: a `<ul>` with a line for each. It stands in the frame, above the words.
 * @slot tools - Tools of your app, at the start of the toolbar.
 * @slot tools-end - Tools at the end of the toolbar, such as Send.
 * @slot below - Words below the frame.
 */
export class UbcWriting extends UbcAnswer {
  static tag = 'ubc-writing'
  static observedAttributes = ['name', 'max', 'keep', 'layout']
  // The settings, as properties. `define` makes them from the attributes.
  declare name: Setting
  declare max: Setting<number>
  declare keep: Setting
  declare layout: 'toolbar' | 'line' | null | undefined
  static styles = writingStyles
  /** All that this element does, in parts. `src/writing/desk.ts` says who owns what. */
  #desk = this.#makeDesk()
  #form: EventTarget | undefined

  constructor() {
    super()
    this.#putParts()
    this.addEventListener('fit', () => this.#desk.frame.fit()) // from ubc-speak: words come, and `input` comes only at their end
    this.addEventListener('beforeinput', () => this.#desk.keep.beforeInput())
    this.addEventListener('input', (event) => this.#onInput(event), true) // before the listeners of the base, so they see what is saved
  }

  connectedCallback(): void {
    super.connectedCallback()
    const root = this.getRootNode()
    this.#form = root === document ? window : root // first in line, so no script can hide the event from us
    this.#form.addEventListener('submit', this.#onSubmit, true)
    addEventListener('pagehide', this.#onPageHide)
    addEventListener('pageshow', this.#onPageShow)
    this.#desk.frame.arrive()
  }

  disconnectedCallback(): void {
    super.disconnectedCallback()
    this.#form?.removeEventListener('submit', this.#onSubmit, true)
    removeEventListener('pagehide', this.#onPageHide)
    removeEventListener('pageshow', this.#onPageShow)
    const { frame, voice, offer, keep } = this.#desk
    frame.stop()
    voice.stop()
    offer.stop()
    keep.leave()
  }

  /**
   * Removes the draft and the copy of this box, for the present address and in this tab. The words stay in the box, and
   * the next key press saves them again. It never puts words in the box. For sign-out, use `clearAll`.
   */
  clear(): void {
    this.#desk.keep.clear()
  }

  /**
   * Takes the words out of the box, for a script that sends them, such as `ubc-chat`. The person can write the next words at once.
   * It returns a function. Call that when your server has the words. Until then, `keep` keeps them in this tab for one hour, so a
   * person who loads the page again can put them back. This page does not offer them, because your script has them.
   */
  take(): () => void {
    return this.#desk.keep.take()
  }

  /**
   * Removes every draft and every copy of this site from this browser. Call it when a person signs out, on any page.
   * What a person said to a `ubc-speak` on this page goes too, and its microphone goes off.
   * Words stay in a box that is open. An app that signs a person out without loading a page must empty its boxes too.
   */
  static clearAll(): void {
    dispatchEvent(new Event('ubc-forget')) // each ubc-speak hears it, also in a shadow root
    for (const writing of keepers.values()) writing.clear()
    try {
      removeEverything()
    } catch {
      /* no storage, so no drafts */
    }
  }

  protected controls(): HTMLTextAreaElement[] {
    const textarea = textareaOf(this)
    return textarea ? [textarea] : []
  }

  protected place(error: HTMLElement): void {
    this.#desk.frame.place(error)
  }

  protected wasReset(): void {
    this.querySelector('ubc-speak')?.dispatchEvent(new Event('forget')) // it lets its sound and its words go
    this.clear()
    this.#desk.frame.fit()
  }

  protected check(): void {
    const { keep, count, offer } = this.#desk
    const textarea = textareaOf(this)
    const max = maxOf(this)
    keep.follow() // the address can be new, and a press on Send must not fill the box
    count.part.hidden = !textarea || max === undefined
    offer.show()
    if (textarea) count.write(textarea, max)
  }

  protected render(): void {
    const { count, frame, keep } = this.#desk
    const textarea = textareaOf(this)
    if (!textarea) return this.warn('has nothing to write in. Put a <label> and a <textarea> inside it.')
    this.#checkTextarea(textarea)
    count.prepare(textarea)
    frame.arrange(textarea)
    keep.open()
    this.refresh()
    frame.fit()
  }

  /** Puts the name and `autocomplete` of the textarea right, and tells the developer. */
  #checkTextarea(textarea: HTMLTextAreaElement): void {
    const name = this.getAttribute('name')
    if (name && textarea.name !== name) {
      this.warn(
        `has a textarea with name="${textarea.name}", and changed it to name="${name}". Write that in the HTML too: without the script, the form posts what is there.`,
      )
      textarea.name = name
    }
    if (!textarea.name)
      this.warn('has a textarea with no name, so the form does not post the words. Write name="…" on both.')
    if (this.hasAttribute('keep') && !textarea.hasAttribute('autocomplete')) {
      this.warn(
        'has keep, so write autocomplete="off" on its textarea. Without it, the back button can show the words after a person signs out.',
      )
      textarea.autocomplete = 'off'
    }
  }

  // Each listener is one function for the whole life of the element, so the page has it once, and it can go again.
  #onSubmit = (event: Event) => this.#desk.keep.onSubmit(event)
  #onPageHide = () => this.#desk.keep.onPageHide()
  #onPageShow = (event: PageTransitionEvent) => this.#desk.keep.onPageShow(event)

  #onInput(event: Event): void {
    if (event.target !== textareaOf(this)) return
    const { keep, frame, voice, count } = this.#desk
    keep.open()
    keep.save()
    this.refresh()
    frame.fit()
    if (!event.isTrusted) return
    frame.showLastLine() // a script that changes the words does not move the page
    voice.say(() => (count.isNear ? count.part.textContent : ''), 1000)
  }

  #makeDesk(): Desk {
    // Each part reads another part only when it works, and all of them are here by then.
    const desk = { host: this.#makeHost() } as Desk
    desk.voice = makeVoice()
    desk.count = makeCount(this, desk)
    desk.frame = makeFrame(this, desk)
    desk.keep = makeKeep(this, desk)
    desk.offer = makeOffer(this, desk)
    return desk
  }

  /** What the parts need of the element. */
  #makeHost(): Host {
    const focused = () => this.focused
    return {
      get focused() {
        return focused()
      },
      warn: (text) => this.warn(text),
      refresh: () => this.refresh(),
    }
  }

  /** Puts each part in its place in the shadow root. */
  #putParts(): void {
    const { count, frame, offer, voice } = this.#desk
    const slot = (name: string) => Object.assign(document.createElement('slot'), { name })
    frame.part.append(slot('added'), slot('box'), slot('tools'), count.part, slot('tools-end'))
    this.shadowRoot.append(slot(''), frame.part, slot('below'), frame.end, offer.part, voice.region)
  }
}
