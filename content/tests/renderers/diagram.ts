import { testRenderer } from './test-renderer.ts'
import type { Renderer } from '../../../src/content/draw.ts'

const words = testRenderer('diagram')
const picture = (name: string, wide: number, box: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" class="ubc-dia-pic ${name}" viewBox="0 0 ${wide} 160" width="${wide}" height="160"><g class="ubc-dia-node${box}"><rect x="1" y="1" width="80" height="40" fill="var(--_dia-box)"/><text x="8" y="24">Valid?</text>` +
  `<g class="ubc-dia-number"><circle cx="80" cy="8" r="8"/><text x="80" y="12" font-size="10">1</text></g></g></svg>`

/** `!fixed` gives the form of the real renderer: two drawings, a list (the real one has `value` on each `li`), and a warning for a box that is not there. `!noted words` has a note for the reader too.
 * `!asked` draws the settings that it got. All others are as in test-renderer.ts. */
const diagram: Renderer = async (source, options) => {
  if (source === '!asked') return words(`${options.direction || 'none'} ${options.current || 'none'}`, options)
  const [, note] = /^!noted (.*)$/s.exec(source) ?? []
  if (source !== '!fixed' && note === undefined) return words(source, options)
  const { current } = options
  return {
    html:
      picture('ubc-dia-written ubc-dia-from-20', 320, current === 'A' ? ' ubc-dia-current' : '') +
      picture('ubc-dia-narrow ubc-dia-below-20', 160, current === 'A' ? ' ubc-dia-current' : ''),
    madeName: 'Flowchart, 1 box',
    words: '<ol class="ubc-dia-list"><li><b>Valid?</b>: nothing follows</li></ol>',
    ...(note && { note }),
    warnings: current && current !== 'A' ? [`has current="${current}", but no box has this id.`] : [],
  }
}
export default diagram
/** The real styles say the same. */
export const styles = ':host([look="key"]) { --_dia-open: 1 }'
