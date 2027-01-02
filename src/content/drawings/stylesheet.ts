// Adds content.css to a page that has maths, a molecule or a diagram and not its stylesheet. It tells the developer what to write.
import { urlOf } from './load.ts'

/** How long a stylesheet can take before the page counts as having none, in ms. A policy can stop a <link>, and then no event comes. */
const mostWait = 10_000
/** content.css sets this on the page, so the rules count in any stylesheet: page-styles.ts writes it. */
const mark = '--_ubc-content'

/** The documents that we looked at, or look at now. */
const seen = new WeakSet<Document>()

/** Looks once for each document whether it has the rules of content.css. An app that puts a drawing into a shadow root of its own brings the rules itself. */
export function needStylesheet(element: Element): void {
  const page = element.ownerDocument
  if (seen.has(page) || !page.defaultView || element.getRootNode() !== page) return
  seen.add(page)
  void bring(page, page.defaultView, `<${element.localName}>`)
}

async function bring(page: Document, view: Window, tag: string): Promise<void> {
  const hasRules = () => view.getComputedStyle(page.documentElement).getPropertyValue(mark) !== ''
  if (hasRules()) return
  // A stylesheet of the app can have the rules too, and it can still be on its way.
  if (page.readyState !== 'complete') await new Promise((done) => view.addEventListener('load', done, { once: true }))
  const named = linkOf(page)
  if (named && !named.sheet) await settled(named)
  if (hasRules() || (named && hasLoaded(named))) return

  const address = new URL(urlOf('content.css'))
  const ours = address.origin === location.origin ? address.pathname : address.href
  const notThere = () =>
    console.warn(`${tag} needs ${ours}, and it did not load. Serve the whole folder that has ubc.js.`)
  if (named && withoutQuery(named.href) === address.href) return notThere()
  const why = named ? `its stylesheet, and ${named.href} did not load` : 'its stylesheet'
  console.warn(
    `${tag} needs ${why}. Write this in the <head>: <link rel="stylesheet" href="${ours}">. The script added it now, so the page can jump.`,
  )
  const link = page.createElement('link')
  link.rel = 'stylesheet'
  link.href = address.href
  link.addEventListener('error', notThere)
  page.head.append(link)
}

const withoutQuery = (address: string) => address.replace(/[?#].*/, '')

/** The <link> of the page for content.css, from any folder and with any query. */
const linkOf = (page: Document) =>
  [...page.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet" i]')].find((link) =>
    withoutQuery(link.href).endsWith('/content/content.css'),
  )

/** Waits until the stylesheet of this <link> came or failed. */
const settled = (link: HTMLLinkElement) =>
  new Promise((done) => {
    for (const type of ['load', 'error']) link.addEventListener(type, done, { once: true })
    setTimeout(done, mostWait)
  })

/** A stylesheet that failed has no rules. One that nobody can read failed too, or it is from another site. */
function hasLoaded(link: HTMLLinkElement): boolean {
  try {
    return !!link.sheet?.cssRules.length
  } catch {
    return false // the mark is not in the page, so our rules are not in this one
  }
}
