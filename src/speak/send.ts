// Send waits while the words are not in the box.
import type { Desk, Send } from './desk.ts'

class SendOfSpeak implements Send {
  #desk: Pick<Desk, 'recording' | 'box' | 'below'>
  /** The buttons that send the form, and that wait now. */
  #held: Element[] | undefined

  constructor(desk: Desk) {
    this.#desk = desk
  }

  get isHeld(): boolean {
    return !!this.#held
  }

  hold(isOn: boolean): void {
    if (isOn === !!this.#held) return
    if (isOn) {
      this.#held = [...(this.#desk.box.textarea?.form?.elements ?? [])].filter(
        (each) => (each as HTMLButtonElement).type === 'submit' && !each.hasAttribute('aria-disabled'),
      )
      for (const button of this.#held) button.setAttribute('aria-disabled', 'true')
    } else {
      for (const button of this.#held!) button.removeAttribute('aria-disabled')
      this.#held = undefined
    }
  }

  onSubmit(event: Event): void {
    const { recording, below } = this.#desk
    const box = this.#desk.box.find()
    if (!box || event.target !== box.form) return
    if (!this.#held) {
      const { value } = box
      // The app can stop the form, because a check fails or its own request does. ubc-chat waits for a reply. Then the words and the sound stay.
      if (recording.hasRest)
        setTimeout(() => {
          if (box.value !== value || !event.defaultPrevented) recording.onLeave()
        })
      return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    below.write(
      recording.state === 'working'
        ? 'Wait for your words, or drop them. Then send.'
        : 'Still listening. Stop first. Then check your words, and send them.',
    )
  }
}

/** Makes what holds Send for one ubc-speak. */
export const makeSend = (desk: Desk): Send => new SendOfSpeak(desk)
