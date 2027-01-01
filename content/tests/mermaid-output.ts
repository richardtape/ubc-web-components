// What this version of Mermaid gives for two sources of each type: its model, and its SVG as it writes it. `diagram.spec.ts` compares
// them with the files in mermaid-output/, letter by letter. An update of Mermaid can change a drawing and break no other test, so here
// a person sees each change. When the changes are good, approve them:
//     node content/tests/mermaid-output.ts
import { mkdirSync, writeFileSync } from 'node:fs'
import { draw, read } from '../../src/content/mermaid.ts'
import { sources } from './diagram-list.ts'

const names: Record<string, string> = {
  'flowchart-1': 'marks',
  'flowchart-2': 'groups in groups',
  'sequence-1': 'feedback',
  'sequence-2': 'activations',
  'state-1': 'nested',
  'state-2': 'choice and fork',
  'class-1': 'animals',
  'class-2': 'relations',
  'er-1': 'orders',
  'er-2': 'every number',
}
export const files = Object.keys(names)

/** The text of one file, with a line for each tag. */
export async function outputOf(file: string): Promise<string> {
  const { source } = sources[names[file]!]!
  const found = await read(source)
  if ('mistake' in found) throw new Error(found.mistake)
  const { svg } = (await draw(found.own))!
  return `What Mermaid 13.0.0 gives. tests/mermaid-output.ts says why this file is here, and how to approve a change.

${source}

${JSON.stringify(found.model, null, 1)}

${svg.replace(/></g, '>\n<').replace(/;--_/g, ';\n--_')}
`
}
export const placeOf = (file: string) => new URL(`./mermaid-output/${file}.txt`, import.meta.url)

if (process.argv[1] === import.meta.filename) {
  mkdirSync(new URL('./mermaid-output/', import.meta.url), { recursive: true })
  for (const file of files) writeFileSync(placeOf(file), await outputOf(file))
}
