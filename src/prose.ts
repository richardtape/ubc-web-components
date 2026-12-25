// The script of a page with long text. It is built as prose.js. It has its own copy of the base, so it needs no other file.
import { define } from './base.ts'
import { UbcCite } from './elements/cite.ts'
import { UbcProse } from './elements/prose.ts'
import { UbcSources } from './elements/sources.ts'

define(UbcProse, UbcSources, UbcCite)

// chat.js imports these from here, so do not take a name away. What this script does not use itself, chat.js has.
export { UbcElement, define } from './base.ts'
