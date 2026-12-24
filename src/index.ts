// The script of a page. It is built as ubc.js. List each element here that most pages use. The others are in extras.ts.
import { define } from './base.ts'
import { UbcApp } from './elements/app.ts'
import { UbcCards } from './elements/cards.ts'
import { UbcChart } from './elements/chart.ts'
import { UbcChoice } from './elements/choice.ts'
import { UbcMessage } from './elements/message.ts'
import { UbcStage } from './elements/stage.ts'
import { UbcTable } from './elements/table.ts'
import { UbcWriting } from './elements/writing.ts'
import { extras, loadExtras } from './extras.ts'

define(UbcApp, UbcCards, UbcChart, UbcChoice, UbcMessage, UbcStage, UbcTable, UbcWriting)
loadExtras(extras)
