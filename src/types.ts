/// <reference lib="dom" preserve="true" />
// The types that an app imports from the package. It makes no script: ubc.js and prose.js are for the page, and node.js is for the server.
import type { UbcApp } from './elements/app.ts'
import type { UbcCards } from './elements/cards.ts'
import type { UbcChart } from './elements/chart.ts'
import type { UbcChat } from './elements/chat.ts'
import type { UbcChoice } from './elements/choice.ts'
import type { UbcCite } from './elements/cite.ts'
import type { UbcDiagram } from './elements/diagram.ts'
import type { UbcFlashcards } from './elements/flashcards.ts'
import type { UbcFormula } from './elements/formula.ts'
import type { UbcMenu } from './elements/menu.ts'
import type { UbcMessage } from './elements/message.ts'
import type { UbcMolecule } from './elements/molecule.ts'
import type { UbcNotes } from './elements/notes.ts'
import type { UbcPick } from './elements/pick.ts'
import type { UbcPlot } from './elements/plot.ts'
import type { UbcProse } from './elements/prose.ts'
import type { UbcQuestion } from './elements/question.ts'
import type { UbcRecord } from './elements/record.ts'
import type { UbcSources } from './elements/sources.ts'
import type { UbcSpeak } from './elements/speak.ts'
import type { UbcStage } from './elements/stage.ts'
import type { UbcTable } from './elements/table.ts'
import type { UbcTimer } from './elements/timer.ts'
import type { UbcTurn } from './elements/turn.ts'
import type { UbcUpload } from './elements/upload.ts'
import type { UbcWriting } from './elements/writing.ts'

export {
  assetsDir,
  joinCode,
  markdownToHtml,
  notesToHtml,
  quoteIsIn,
  readNumber,
  startReply,
  turnsToHtml,
} from './node.ts'
export type { CardItem } from './elements/cards.ts'
export type { Send } from './elements/chat.ts'
export type { ChartRow } from './elements/chart.ts'
export type { UnavailableChoice } from './elements/choice.ts'
export type { Reading } from './number.ts'
export type { MenuAsk } from './elements/menu.ts'
export type { NoteItem } from './elements/notes.ts'
export type { NoteWords } from './notes/words.ts'
export type { Choice as PickChoice, FoundChoice, PickFind } from './elements/pick.ts'
export type { ProseOptions } from './markdown.ts'
export type { Reply, ReplyResponse } from './reply.ts'
export type { Place, Source } from './source.ts'
export type { Turn } from './turns.ts'
export type { RecordWords } from './record/words.ts'
export type { Heard, Speak } from './elements/speak.ts'
export type { TableColumn, TableRow } from './table/data.ts'
export type { TimerTime } from './elements/timer.ts'
export type { UploadWords } from './upload/words.ts'
export type {
  UbcApp,
  UbcCards,
  UbcChart,
  UbcChat,
  UbcChoice,
  UbcCite,
  UbcDiagram,
  UbcFlashcards,
  UbcFormula,
  UbcMenu,
  UbcMessage,
  UbcMolecule,
  UbcNotes,
  UbcPick,
  UbcPlot,
  UbcProse,
  UbcQuestion,
  UbcRecord,
  UbcSources,
  UbcSpeak,
  UbcStage,
  UbcTable,
  UbcTimer,
  UbcTurn,
  UbcUpload,
  UbcWriting,
}

declare global {
  interface HTMLElementTagNameMap {
    'ubc-app': UbcApp
    'ubc-cards': UbcCards
    'ubc-chart': UbcChart
    'ubc-chat': UbcChat
    'ubc-choice': UbcChoice
    'ubc-cite': UbcCite
    'ubc-diagram': UbcDiagram
    'ubc-flashcards': UbcFlashcards
    'ubc-formula': UbcFormula
    'ubc-menu': UbcMenu
    'ubc-message': UbcMessage
    'ubc-molecule': UbcMolecule
    'ubc-notes': UbcNotes
    'ubc-pick': UbcPick
    'ubc-plot': UbcPlot
    'ubc-prose': UbcProse
    'ubc-question': UbcQuestion
    'ubc-record': UbcRecord
    'ubc-sources': UbcSources
    'ubc-speak': UbcSpeak
    'ubc-stage': UbcStage
    'ubc-table': UbcTable
    'ubc-timer': UbcTimer
    'ubc-turn': UbcTurn
    'ubc-upload': UbcUpload
    'ubc-writing': UbcWriting
  }
}
