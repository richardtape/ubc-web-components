// Words for a person who uses a screen reader. It needs nothing from the elements that use it.

/** The styles of a region: a screen reader finds it, and nobody sees it. */
export const voiceStyles = `
  .voice { position: absolute; inline-size: 1px; block-size: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }
`

export type Voice = {
  /** Put this in the shadow root when the element is made. A screen reader notices only words that come into a region it knows. */
  region: HTMLElement
  /** Says the words soon. Words that wait are replaced, so `words` is asked for only when it is time to say them. */
  say(words: () => string): void
  /** Forgets the words that wait, and empties the region. */
  stop(): void
}

/**
 * Makes a voice. "alert" interrupts, and "status" waits until the screen reader is silent.
 * It speaks at most once in each `gap` ms. The words go after 7 s, so a person who reads the page later does not find old news.
 */
export function makeVoice(role: 'alert' | 'status', gap = 0): Voice {
  const region = document.createElement('div')
  region.className = 'voice'
  region.role = role
  region.ariaLive = role === 'alert' ? 'assertive' : 'polite'
  let waiting: ReturnType<typeof setTimeout> | undefined
  let emptying: ReturnType<typeof setTimeout> | undefined
  let next = 0
  let latest = () => ''
  const speak = () => {
    if (waiting === undefined) return // it was stopped
    // A screen reader does not read a tab in the background. So the words wait until a person sees it.
    if (document.hidden) return document.addEventListener('visibilitychange', speak, { once: true })
    waiting = undefined
    next = Date.now() + gap
    region.textContent = latest()
    clearTimeout(emptying)
    emptying = setTimeout(() => { region.textContent = '' }, 7000)
  }
  return {
    region,
    say(words) {
      latest = words
      // The region must be in the page for a moment before its words, or a screen reader misses them.
      waiting ??= setTimeout(speak, Math.max(100, next - Date.now()))
    },
    stop() {
      clearTimeout(waiting)
      clearTimeout(emptying)
      waiting = undefined
      region.textContent = ''
    },
  }
}
