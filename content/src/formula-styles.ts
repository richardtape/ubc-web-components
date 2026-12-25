// All rules for maths, joined in one place: content.css has them, for the drawings of a server. A shadow root gets them in two parts,
// because content.js must stay small: `mathStyles` with the renderer of maths, and the looks with the draw file.
import { lookStyles } from './look-styles.ts'
import { mathStyles } from './math-styles.ts'
import type { Block } from './styles.ts'

/** `page` has the rules that are only for content.css. */
export const formulaBlock: Block & { page: string } = { ...lookStyles, parts: mathStyles + lookStyles.parts }
