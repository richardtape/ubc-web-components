// The language of words. Our own words are in English, also in a page in another language. So the parts that hold them say
// so, or a screen reader reads them with the wrong voice. A part with our words and words of the page has a part for each.

/** Words that are not ours. `lang` is their language, when the app gave it. Without it, they have the language of the page. */
export type Theirs = { theirs: string; lang?: string | undefined }
/** Our words, as text, and the words of the page or of a person between them. */
export type Words = readonly (string | Theirs)[]

export const plain = (words: Words): string =>
  words.map((each) => (typeof each === 'string' ? each : each.theirs)).join('')

/** The language that the page gives to a part. It goes out of a shadow root to its element. Empty means that the page does not say. */
export function languageOf(part: Element): string {
  const holder = part.closest('[lang]')
  if (holder) return holder.getAttribute('lang')!
  const root = part.getRootNode()
  return root instanceof ShadowRoot ? languageOf(root.host) : ''
}

const written = new WeakMap<Element, string>()

/** Puts words in a part of an element, only when they are new. The part gets `lang="en"`, and each part that is not ours gets its own. */
export function setWords(part: HTMLElement, words: Words): void {
  const root = part.getRootNode()
  const language = root instanceof ShadowRoot ? languageOf(root.host) : languageOf(part)
  const now = JSON.stringify([language, words])
  if (written.get(part) === now && part.textContent === plain(words)) return
  written.set(part, now)
  part.lang = 'en'
  part.replaceChildren(
    ...words.map((each) =>
      typeof each === 'string'
        ? each
        : Object.assign(document.createElement('span'), { lang: each.lang ?? language, textContent: each.theirs }),
    ),
  )
  part.normalize() // two pieces of ours are one piece of text
}

/** Gives a part its language, or takes it away. */
export function setLanguage(part: Element, lang: string | null | undefined): void {
  if (!lang) part.removeAttribute('lang')
  else if (part.getAttribute('lang') !== lang) part.setAttribute('lang', lang)
}
