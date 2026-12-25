// Extras are elements that few pages use, so each has a script of its own. The core loads one when a page has its tag.

/** The script of each extra, by its tag. `timer` is `src/timer.ts`, built as `timer.js` beside `ubc.js`. Two tags can have one script. */
export const extras: Record<string, string> = {
  'ubc-upload': 'upload',
  'ubc-prose': 'prose',
  'ubc-sources': 'prose',
  'ubc-cite': 'prose',
  'ubc-timer': 'timer',
  'ubc-chat': 'chat',
  'ubc-turn': 'chat',
}

/**
 * Loads the script of each tag that the page has, or gets later. A page asks only for what it uses, and once.
 * The script comes from the folder of this one, with the same query: `ubc.js?v=2` loads `timer.js?v=2`. Until then, what is inside the element shows, as without a script.
 * Limit: it does not look inside the shadow root of an element of the app. That app loads the script itself.
 */
export function loadExtras(files: Record<string, string>): void {
  const waiting = new Map(Object.entries(files))
  const { search } = new URL(import.meta.url)
  const load = (tag: string, file: string) => {
    waiting.delete(tag)
    if (customElements.get(tag)) return // the app loaded it
    import(new URL(`./${file}.js${search}`, import.meta.url).href).catch((error: unknown) => {
      console.warn(`<${tag}> needs ${file}.js, and it did not load or run. Serve the whole folder that has ubc.js. See the error:`, error)
      addEventListener('online', () => load(tag, file), { once: true }) // a lost connection can be the reason
    })
  }
  const look = (root: ParentNode & Node) => {
    for (const [tag, file] of waiting) if ((root instanceof Element && root.localName === tag) || root.querySelector(tag)) load(tag, file)
  }
  look(document)
  if (!waiting.size) return
  const watcher = new MutationObserver((records) => {
    for (const { addedNodes } of records) for (const node of addedNodes) if (node instanceof Element) look(node)
    if (!waiting.size) watcher.disconnect()
  })
  watcher.observe(document, { childList: true, subtree: true })
}
