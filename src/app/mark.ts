// The mark on the link to this page: `aria-current="page"`. The links belong to the app, so this takes away only its own mark.
import type { Desk, Mark } from './desk.ts'

const withoutLastSlash = (path: string) => path.replace(/\/$/, '')

/** The link to the page that the person is on. A link with a query must match the query too. A link with a hash is to a part of a page. */
function linkToThisPage(links: HTMLAnchorElement[]): HTMLAnchorElement | undefined {
  const here = links.filter(
    (link) =>
      link.origin === location.origin &&
      !link.hash &&
      withoutLastSlash(link.pathname) === withoutLastSlash(location.pathname),
  )
  return here.find((link) => link.search === location.search) ?? here.find((link) => !link.search)
}

/** Makes the mark of one ubc-app. */
export function makeMark({ parts: { nav, body, list } }: Pick<Desk, 'parts'>): Mark {
  /** The link that this element marked. */
  let marked: HTMLAnchorElement | undefined
  /** The address of the marked link that the column showed last. */
  let shown: string | undefined

  function put(links: HTMLAnchorElement[]): void {
    const markedByApp = links.some(
      (link) => link.hasAttribute('aria-current') && !(link === marked && link.ariaCurrent === 'page'),
    )
    const here = markedByApp ? undefined : linkToThisPage(links)
    if (here === marked) return
    if (marked?.ariaCurrent === 'page') marked.removeAttribute('aria-current')
    here?.setAttribute('aria-current', 'page')
    marked = here
  }

  /** A tall column scrolls to the link to this page when the mark is new. Only the column scrolls, never the page. */
  function showInColumn(links: HTMLAnchorElement[]): void {
    const link =
      nav.parentElement === body ? links.find((each) => each.ariaCurrent && each.ariaCurrent !== 'false') : undefined
    if (link?.href === shown) return
    shown = link?.href
    if (!link) return
    const [column, mark] = [list.getBoundingClientRect(), link.getBoundingClientRect()]
    if (mark.top < column.top || mark.bottom > column.bottom)
      list.scrollTop += (mark.top + mark.bottom - column.top - column.bottom) / 2
  }

  return { put, showInColumn }
}
