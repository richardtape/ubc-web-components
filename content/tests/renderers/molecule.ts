import type { Renderer } from '../../../src/content/draw.ts'
import { testRenderer } from './test-renderer.ts'

const render = testRenderer('molecule')

/** As the others, and two more: `!facts {"atoms":3,"formula":"C","note":"…"}` returns these beside the drawing, and `!options` draws what the renderer got. */
const molecule: Renderer = async (source, options) => {
  const [, facts] = /^!facts (.*)$/s.exec(source) ?? []
  if (facts) return { ...(await render('C', options)), ...JSON.parse(facts) }
  if (source !== '!options') return render(source, options)
  const { mark, hydrogens, stereo, colors, brief } = options
  const words = [
    `mark ${mark}`,
    ...Object.entries({ hydrogens, stereo, colors, brief }).map(([name, value]) => `${name} ${value}`),
  ].join(', ')
  return {
    html: `<svg viewBox="0 0 900 40" width="900" height="40"><text x="4" y="24">${words}</text></svg>`,
    words: '<ol><li>a</li></ol>',
  }
}
export default molecule
