// A server that a test holds in its hand: it answers when the test says so.
import type { Page } from '@playwright/test'

export type Rig = {
  sent: { address: string; body: string; accept: string; isStopped: boolean }[]
  /** The server answers with a reply that arrives. */
  open(ids?: { sent: string; reply: string }): void
  line(...data: object[]): void
  /** The connection ends, with no last line of its own. */
  close(): void
  /** The server answers with this status and no reply. */
  status(code: number): void
  /** There is no network. */
  refuse(): void
  heard: string[]
}
declare global {
  interface Window {
    rig: Rig
  }
}

export const install = (page: Page) =>
  page.evaluate(() => {
    let answer: (response: Response) => void
    let refuse: (error: Error) => void
    let stream: ReadableStreamDefaultController<Uint8Array>
    const encoder = new TextEncoder()
    const rig: Rig = {
      sent: [],
      heard: [],
      open(ids) {
        const headers = { 'content-type': 'application/x-ndjson' }
        answer(
          new Response(
            new ReadableStream<Uint8Array>({
              start(controller) {
                stream = controller
              },
            }),
            { headers },
          ),
        )
        if (ids) rig.line({ ids })
      },
      line(...data) {
        stream.enqueue(encoder.encode(data.map((each) => `${JSON.stringify(each)}\n`).join('')))
      },
      close() {
        stream.close()
      },
      status(code) {
        answer(new Response(null, { status: code }))
      },
      refuse() {
        refuse(new TypeError('no network'))
      },
    }
    window.rig = rig
    window.fetch = (address, { body, headers, signal } = {}) => {
      const each = {
        address: String(address),
        body: String(body),
        accept: (headers as Record<string, string>)['accept']!,
        isStopped: false,
      }
      rig.sent.push(each)
      signal!.addEventListener('abort', () => {
        each.isStopped = true
        refuse(new DOMException('stopped', 'AbortError'))
        try {
          stream.error(signal!.reason)
        } catch {
          /* it ended */
        }
      })
      return new Promise((go, stop) => {
        answer = go
        refuse = stop
      })
    }
    const region = document.querySelector('ubc-chat')!.shadowRoot!.querySelector('.voice')!
    new MutationObserver(() => {
      if (region.textContent) rig.heard.push(region.textContent)
    }).observe(region, { childList: true, characterData: true, subtree: true })
  })
