import type { BrowserContext, Page } from '@playwright/test'
import type { serve } from './server.ts'

type Server = Awaited<ReturnType<typeof serve>>

/** What a page shows and what its browser keeps. `said` is the status region. `written` is the box after the last `sendThenType`. `drafts` and `copies` are by key. */
export type State = {
  path: string
  isCached: boolean
  box: string | null
  isOffered: boolean
  said: string
  key: string
  token: string | null
  written: string | null
  drafts: Record<string, string>
  copies: Record<string, { text: string; token: string | null }>
}
/** What a person or an app does. `press` presses a button of the box or of its form. `deleteNothing` is Delete at the end of the box. */
export type Step =
  | { do: 'type' | 'open' | 'replace' | 'push' | 'press' | 'sendThenType'; what: string }
  | { do: 'back' | 'erase' | 'deleteNothing' | 'wait' | 'clear' | 'signOut' | 'emptyStorage' }

/** Runs in each page. It asks the server what to do next, does it, and tells what the page then shows. */
function follow(tab: number) {
  if ('isFollowed' in window) return // Firefox runs this again when the page comes back from the cache
  Object.assign(window, { isFollowed: true })
  const box = () => document.querySelector('textarea')
  const buttons = () => [
    ...document.querySelectorAll('button'),
    ...(document.querySelector('ubc-writing')?.shadowRoot?.querySelectorAll('button') ?? []),
  ]
  let turnsLeft = 0 // a page that is in the cache has no turn
  // The name of a tab stays when the tab opens another page. It holds the place in the history.
  const place = () => {
    // of this page in the history. Back from the first page would leave the server.
    if (history.state === null) history.replaceState(Number(window.name) + 1, '')
    window.name = String(history.state)
    return history.state as number
  }
  const look = (isCached: boolean) => {
    place()
    const written = document.cookie
      .split('; ')
      .find((each) => each.startsWith(`written${tab}=`))
      ?.split('=')[1]
    const read = (storage: Storage) =>
      Object.fromEntries(
        Object.entries(storage)
          .filter(([key]) => key.startsWith('ubc-writing ['))
          .map(([key, value]) => [key, JSON.parse(value)]),
      )
    return {
      path: location.pathname + location.search,
      isCached,
      box: box()?.value ?? null,
      isOffered:
        document.querySelector('ubc-writing')?.shadowRoot?.querySelector<HTMLElement>('.offer')?.hidden === false,
      said: document.querySelector('ubc-writing')?.shadowRoot?.querySelector('[role="status"]')?.textContent ?? '',
      key: `ubc-writing ${JSON.stringify([location.pathname + location.search, 'k', 't'])}`,
      token: localStorage.getItem('ubc-writing token'),
      written: written ? decodeURIComponent(written) : null,
      drafts: Object.fromEntries(Object.entries(read(localStorage)).map(([key, { text }]) => [key, text])),
      copies: read(sessionStorage),
    }
  }
  /** The browser sends the same `input` event as for a key. Chromium leaves out the one before it. */
  const edit = (command: string, words?: string) => {
    box()!.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType: command, data: words ?? null }))
    document.execCommand(command, false, words)
  }
  const write = (words: string) => {
    box()!.focus()
    box()!.setSelectionRange(box()!.value.length, box()!.value.length)
    edit('insertText', words)
  }
  const turn = async (isCached = false) => {
    const mine = ++turnsLeft
    const answer = await fetch(`/turn?tab=${tab}`, { method: 'POST', body: JSON.stringify(look(isCached)) })
    const step = (await answer.json()) as Step
    if (step.do === 'type') write(step.what)
    if (step.do === 'erase') {
      box()!.focus()
      box()!.setSelectionRange(Math.max(0, box()!.value.length - 2), box()!.value.length)
      edit('delete')
    }
    // Chromium and Firefox send this event for the key, and no `input` after it.
    if (step.do === 'deleteNothing')
      box()!.dispatchEvent(new InputEvent('beforeinput', { bubbles: true, inputType: 'deleteContentForward' }))
    if (step.do === 'press')
      buttons()
        .find((button) => button.textContent!.startsWith(step.what))!
        .click()
    if (step.do === 'clear') (document.querySelector('ubc-writing') as HTMLElement & { clear(): void }).clear()
    if (step.do === 'signOut') (customElements.get('ubc-writing') as unknown as { clearAll(): void }).clearAll()
    if (step.do === 'emptyStorage') {
      localStorage.clear()
      sessionStorage.clear()
    }
    if (step.do === 'push') {
      history.pushState(place() + 1, '', step.what)
      box()!.value = '' // as an app that shows the next question, with no event
    }
    if (step.do === 'sendThenType') {
      buttons()
        .find((button) => button.textContent === 'Send')!
        .click()
      // In a cookie, because a tab does not keep a new name when it already waits for another page.
      const note = (words: string) => {
        document.cookie = `written${tab}=${encodeURIComponent(words)}`
      }
      note('')
      setTimeout(() => {
        write(step.what)
        note(box()!.value)
      }, 30)
    }
    const goesBack = step.do === 'back' && place() > 1
    if (goesBack) history.back()
    // A link to the page itself has no place of its own in the history.
    if (step.do === 'open' && step.what === location.pathname + location.search) location.reload()
    else if (step.do === 'open') location.assign(step.what)
    if (step.do === 'replace') {
      window.name = String(place() - 1)
      location.replace(step.what)
    }
    // These steps end in another page, or in `popstate`, and that takes the next turn.
    if (
      goesBack ||
      step.do === 'open' ||
      step.do === 'replace' ||
      step.do === 'sendThenType' ||
      (step.do === 'press' && step.what === 'Send')
    )
      return
    setTimeout(() => {
      if (mine === turnsLeft) void turn()
    }, 40)
  }
  addEventListener('pagehide', () => {
    turnsLeft++
  })
  addEventListener('popstate', () => {
    // the app shows another question in the same page
    if (box()) box()!.value = ''
    setTimeout(() => void turn(), 40)
  })
  addEventListener('pageshow', ({ persisted }) => {
    setTimeout(() => void turn(persisted), 60)
  })
  if (location.search.includes('early')) {
    // Words that the person wrote before the script loaded.
    const watch = new MutationObserver(() => {
      if (box()) {
        watch.disconnect()
        box()!.value = 'a1 early'
      }
    })
    watch.observe(document, { subtree: true, childList: true })
  }
}

/** A tab that the page itself controls. Playwright loses a page that comes back from the page cache, and this does not. */
export async function drive(
  context: BrowserContext,
  server: Server,
  tab: number,
): Promise<{ page: Page; state: State; step: (step: Step) => Promise<State> }> {
  const page = await context.newPage()
  await page.addInitScript(follow, tab)
  const first = server.nextTurn(tab)
  await page.goto(`${server.url}/other`)
  const self = {
    page,
    state: JSON.parse(await first) as State,
    step: async (step: Step) => {
      const next = server.nextTurn(tab)
      server.tell(tab, JSON.stringify(step))
      return (self.state = JSON.parse(await next) as State)
    },
  }
  return self
}
