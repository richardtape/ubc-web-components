// The script of a page. It is built as ubc.js. List each element of elements/ here.
import { define } from './base.ts'
import { UbcApp } from './elements/app.ts'
import { UbcChoice } from './elements/choice.ts'
import { UbcStage } from './elements/stage.ts'
import { UbcWriting } from './elements/writing.ts'

define(UbcApp, UbcStage)
define(UbcChoice, UbcWriting)
