// Extras are elements that not every page uses, so each has a script of its own. The core loads one when a page has its tag.

/** The one script of maths, molecules and diagrams, `src/content/content.ts`. It has a build of its own, content/scripts/build.ts. */
export const contentScript = 'content/content'

/** The script of each extra, by its tag. `timer` is `src/timer.ts`, built as `timer.js` beside `ubc.js`. Two tags can have one script. */
export const extras: Record<string, string> = {
  'ubc-cards': 'cards',
  'ubc-chart': 'chart',
  'ubc-message': 'message',
  'ubc-upload': 'upload',
  'ubc-prose': 'prose',
  'ubc-sources': 'prose',
  'ubc-cite': 'prose',
  'ubc-timer': 'timer',
  'ubc-chat': 'chat',
  'ubc-turn': 'chat',
  'ubc-question': 'question',
  'ubc-menu': 'menu',
  'ubc-notes': 'ubc-notes',
  'ubc-pick': 'pick',
  'ubc-plot': 'plot',
  'ubc-record': 'record',
  'ubc-speak': 'speak',
  'ubc-flashcards': 'flashcards',
  'ubc-formula': contentScript,
  'ubc-molecule': contentScript,
  'ubc-diagram': contentScript,
}

/** An element of an extra has this property: when it came into the page, by performance.now(), in ms. It is 0 for the first HTML of the page.
 * The script of the extra can come much later, and ubc-timer must know how much. Each script has its own copy of this file, so it is a shared symbol. */
export const came = Symbol.for('ubc-came')
/** The words that an element of an extra showed when the core first saw it, and no words when it was hidden. So ubc-message knows what is new since then. */
export const firstWords = Symbol.for('ubc-first-words')

/**
 * Loads the script of each tag that the page has, or gets later. A page asks only for what it uses, and once.
 * The script comes from the folder of this one, with the same query: `ubc.js?v=2` loads `timer.js?v=2`. Until then, what is inside the element shows, as without a script.
 * Limit: it does not look inside the shadow root of an element of the app. That app loads the script itself.
 */
export function loadExtras(files: Record<string, string>): void {
  const waiting = new Map(Object.entries(files))
  const { search } = new URL(import.meta.url)
  const loading = new Set<string>()
  const load = (tag: string, file: string) => {
    loading.add(tag)
    // It rejects only for a name that no element can have, and the keys of `files` are ours.
    void customElements.whenDefined(tag).then(() => waiting.delete(tag))
    if (customElements.get(tag)) return // the app loaded it
    import(new URL(`./${file}.js${search}`, import.meta.url).href).catch((error: unknown) => {
      console.warn(
        `<${tag}> needs ${file}.js, and it did not load or run. Serve the whole folder that has ubc.js. See the error:`,
        error,
      )
      addEventListener('online', () => load(tag, file), { once: true }) // a lost connection can be the reason
    })
  }
  const look = (root: ParentNode & Node, at: number) => {
    for (const [tag, file] of waiting) {
      const found = [...root.querySelectorAll(tag)]
      if (root instanceof Element && root.localName === tag) found.push(root)
      for (const each of found as (Element & { [came]?: number; [firstWords]?: string })[]) {
        each[came] ??= at
        // While the page loads, the rest of the words can still come.
        if (document.readyState !== 'loading') each[firstWords] ??= each.closest('[hidden]') ? '' : each.textContent
      }
      if (found.length && !loading.has(tag)) load(tag, file)
    }
  }
  look(document, 0)
  const watcher = new MutationObserver((records) => {
    for (const { addedNodes } of records)
      for (const node of addedNodes)
        if (node instanceof Element) look(node, document.readyState === 'loading' ? 0 : performance.now())
    if (!waiting.size) watcher.disconnect()
  })
  watcher.observe(document, { childList: true, subtree: true })
}
