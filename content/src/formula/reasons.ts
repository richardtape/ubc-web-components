// The words that say why maths is refused or changed, and the reason for an error of Temml.
import { Wrong } from '../physics.ts'

/** A source that would grow too large: the count of its parts, of its letters and of the work of Temml. */
export const tooMany = 'it makes too many parts'

/** After `it `: a refusal, or a warning when the rest can be drawn. */
export const hides = 'has a "%" that hides the rest of its line. Write \\% for a per cent sign'

/** A `\\not` with no sign, or with a sign that loses its line. */
export const oneSign = 'a \\not goes before one sign'

/** The reason in plain words, or nothing when we do not know one. */
export function reasonOf(error: unknown, source: string): string {
  if (error instanceof Wrong) return error.mistake
  const message = String((error as Error | undefined)?.message ?? '').trim()
  if (message.startsWith('Too many expansions')) return tooMany
  const mark = /'(\$|\\[()[\]])'|(?:Mismatched|name:) (\\[()[\]])/.exec(message)
  if (mark) return `leave out the ${mark[1] === '$' ? '$ signs' : (mark[1] ?? mark[2])}`
  const command = /^(?:Unsupported function name|Undefined control sequence): (\\(?:[a-zA-Z@]+|[^]))/.exec(message)?.[1]
  if (command) return `it has ${command}, a command that we do not know`
  const braces = source.match(/%[^\n]*|\\[^]|[{}]/g) ?? []
  if (braces.filter((each) => each === '{').length > braces.filter((each) => each === '}').length)
    return 'a { has no closing }'
  if (message.startsWith("Expected '\\right'")) return 'a \\left has no \\right'
  if (/^(?:The (?:split|equation) environment accepts|Too many math in a row)/.test(message))
    return 'a row has too many columns'
  return ''
}
