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
  // The <link> can still come, and a stylesheet of the app can have the rules too. No picture holds this back.
  if (page.readyState === 'loading')
    await new Promise((done) => page.addEventListener('DOMContentLoaded', done, { once: true }))
  const all = [...page.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet" i]')]
  await Promise.all(all.filter((link) => !link.sheet).map(settled))
  if (hasRules()) return

  const address = new URL(urlOf('content.css'))
  const ours = address.origin === location.origin ? address.pathname : address.href
  const failed = 'did not load, or it is an old one'
  const notThere = () => console.warn(`${tag} needs ${ours}, and it ${failed}. Serve the whole folder that has ubc.js.`)
  const named = all.map(({ href }) => withoutQuery(href)).find((href) => href.endsWith('/content/content.css'))
  if (named === address.href) return notThere()
  const why = named ? `its stylesheet, and ${named} ${failed}` : 'its stylesheet'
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

/** Waits until the stylesheet of this <link> came or failed. */
const settled = (link: HTMLLinkElement) =>
  new Promise((done) => {
    for (const type of ['load', 'error']) link.addEventListener(type, done, { once: true })
    setTimeout(done, mostWait)
  })
