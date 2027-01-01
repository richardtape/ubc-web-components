// Makes what the build adds to guide/, the short files for an AI agent: the last part of the file of each element.
import { extras } from '../../src/extras.ts'
import type { ElementDoc } from '../manifest.ts'
import { buildHeadings } from './parts.ts'

/** The last part of the file of an element: how its script comes, and where more is. SKILL.md has what is the same for each script. */
export function moreOf({ tagName, members }: ElementDoc): string {
  const script = extras[tagName]
  const lines = [
    ...(script
      ? [`Its script is \`/ui/${script}.js\`, and \`ubc.js\` loads it. \`SKILL.md\` says how scripts come.`]
      : []),
    ...(script && members.some(({ kind }) => kind === 'method')
      ? [`Before you call a method, write \`await customElements.whenDefined('${tagName}')\`.`]
      : []),
    `Long examples and details: \`docs/${tagName}-build.md\`. Read one part of it: ${buildHeadings.map(({ id }) => `\`#${id}\``).join(', ')}.`,
  ]
  return `\n## More\n${lines.map((line) => `- ${line}\n`).join('')}`
}
