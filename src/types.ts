/// <reference lib="dom" preserve="true" />
// The types that an app imports from the package. It makes no script: ubc.js is for the page, and node.js is for the server.
import type { UbcApp } from './elements/app.ts'
import type { UbcCards } from './elements/cards.ts'
import type { UbcChart } from './elements/chart.ts'
import type { UbcChoice } from './elements/choice.ts'
import type { UbcMessage } from './elements/message.ts'
import type { UbcStage } from './elements/stage.ts'
import type { UbcTable } from './elements/table.ts'
import type { UbcUpload } from './elements/upload.ts'
import type { UbcWriting } from './elements/writing.ts'

export { assetsDir, joinCode } from './node.ts'
export type { CardItem } from './elements/cards.ts'
export type { ChartRow } from './elements/chart.ts'
export type { UnavailableChoice } from './elements/choice.ts'
export type { TableColumn, TableRow } from './elements/table.ts'
export type { UploadWords } from './elements/upload.ts'
export type { UbcApp, UbcCards, UbcChart, UbcChoice, UbcMessage, UbcStage, UbcTable, UbcUpload, UbcWriting }

declare global {
  interface HTMLElementTagNameMap {
    'ubc-app': UbcApp
    'ubc-cards': UbcCards
    'ubc-chart': UbcChart
    'ubc-choice': UbcChoice
    'ubc-message': UbcMessage
    'ubc-stage': UbcStage
    'ubc-table': UbcTable
    'ubc-upload': UbcUpload
    'ubc-writing': UbcWriting
  }
}
