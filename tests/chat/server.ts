// Runs examples/chat/server.js with no network and no AI: its own code, with a small stand-in for express and for the three files of the app.
import { EventEmitter } from 'node:events'
import { readFileSync } from 'node:fs'
import { startReply } from '../../src/reply.ts'
import { turnsToHtml, type Turn } from '../../src/turns.ts'

type Model = (
  text: string,
  notes: unknown[],
  add: (words: string) => void,
  signal?: AbortSignal,
) => Promise<{ isCut?: boolean }>
class Answer extends EventEmitter {
  destroyed = false
  writableEnded = false
  out = ''
  went: unknown[] = []
  writeHead() {}
  write(text: string) {
    this.out += text
  }
  end(text: string) {
    this.write(text)
    this.writableEnded = true
    this.emit('close')
  }
  redirect(...to: unknown[]) {
    this.went = to
  }
  sendStatus(code: number) {
    this.went = [code]
  }
  /** The person presses Stop. */
  leave() {
    this.destroyed = true
    this.emit('close')
  }
}

export function startExample(notes: () => Promise<unknown[]> = async () => []) {
  const code = readFileSync(new URL('../../examples/chat/server.js', import.meta.url), 'utf8')
    .replace(/^import.*\n/gm, '')
    .replace(/^app\.listen.*/m, '')
  const given = {
    model: (async () => ({})) as Model,
    post: async (_request: object, _response: Answer): Promise<void> => {},
  }
  const express = Object.assign(
    () => ({
      use() {},
      get() {},
      post(_path: string, handler: typeof given.post) {
        given.post = handler
      },
    }),
    { static() {}, urlencoded() {} },
  )
  const turns = new Function(
    'express',
    'assetsDir',
    'quoteIsIn',
    'startReply',
    'turnsToHtml',
    'askModel',
    'findNotes',
    'page',
    `${code}\nreturn turns`,
  )(
    express,
    '',
    () => true,
    startReply,
    turnsToHtml,
    (...all: Parameters<Model>) => given.model(...all),
    notes,
    (html: string) => html,
  ) as Turn[]
  return {
    turns,
    ask(
      message: string,
      model: Model,
      { again, accept = 'application/x-ndjson' }: { again?: string; accept?: string } = {},
    ) {
      const answer = new Answer()
      given.model = model
      return { answer, done: given.post({ body: { message, again }, get: () => accept }, answer) }
    },
  }
}
