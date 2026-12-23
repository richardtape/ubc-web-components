// A TypeScript app without the types of Node. A test compiles this file against the built types.
// When src/types.ts exports startReply, this can join app.ts and use the name of the package.
import { startReply, type Reply, type ReplyResponse } from '../../dist/reply.js'

declare const response: ReplyResponse
const reply: Reply = startReply(response, { ids: { sent: 'a', reply: 'b' }, lang: 'fr' })
reply.source({ id: 'week3', title: 'Notes', known: true, places: [{ page: '14', quote: 'Ice', checked: true }] })
const onChunk: (words: string) => void = reply.add
onChunk(reply.text)
const state: 'done' | 'cut' | 'failed' = reply.signal.aborted ? 'cut' : reply.end('cut')
reply.fail(state)

// @ts-expect-error A reply ends in one of two ways.
reply.end('length')
// @ts-expect-error A request is not a response.
startReply({ url: '/chat' })
