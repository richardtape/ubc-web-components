// The script of a page. It is built as ubc.js. List each element of elements/ here.
import { define } from './base.ts'
import { UbcApp } from './elements/app.ts'
import { UbcCards } from './elements/cards.ts'
import { UbcChart } from './elements/chart.ts'
import { UbcMessage } from './elements/message.ts'
import { UbcStage } from './elements/stage.ts'

define(UbcApp, UbcCards, UbcChart, UbcMessage, UbcStage)
