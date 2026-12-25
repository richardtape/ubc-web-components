// The script of a page with a conversation. It is built as chat.js. The core loads prose.js by itself when a message has a text of an AI.
import { define } from './base.ts'
import { UbcChat } from './elements/chat.ts'
import { UbcTurn } from './elements/turn.ts'

define(UbcTurn, UbcChat)
