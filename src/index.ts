// The script of a page. It is built as ubc.js. List each element of elements/ here.
import { define } from './base.ts'
import { UbcApp } from './elements/app.ts'
import { UbcChart } from './elements/chart.ts'
import { UbcStage } from './elements/stage.ts'
import { UbcTable } from './elements/table.ts'

define(UbcApp, UbcChart, UbcStage, UbcTable)
