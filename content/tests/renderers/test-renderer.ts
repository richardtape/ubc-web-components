import { escape } from '../../../src/content/safe.ts'
import type { Drawing, Kind, Mistake, Renderer } from '../../../src/content/draw.ts'

/** A renderer that a test controls with its source. `!style` gives a style attribute, and so on. Any other source draws its own words. */
export const testRenderer =
  (kind: Kind): Renderer =>
  async (source, { block }) => {
    // `!raw <b>` gives exactly this HTML, `!mistake a reason` a mistake, and `!slow 500 words` waits 500 ms.
    // `!tagged 2.2` is maths with \tag{2.2}, and `!bad-tagged 2.2` is wrong maths with it.
    const [, command, rest = ''] = /^!(raw|mistake|warning|slow|tagged|bad-tagged) (.*)$/s.exec(source) ?? []
    if (command === 'raw') return { html: rest }
    if (command === 'mistake') return { mistake: rest, line: 2 }
    if (command === 'warning') return { html: '<span>a</span>', warnings: [rest] }
    if (command === 'tagged') return { html: '<math><semantics><mi>t</mi></semantics></math>', number: rest }
    if (command === 'bad-tagged') return { mistake: 'a box has no closing bracket', number: rest }
    if (command === 'slow') await new Promise((done) => setTimeout(done, parseInt(rest)))
    const deep = (n: number): number => 1 + deep(n + 1)
    const special: Record<string, () => Drawing | Mistake> = {
      '!bad': () => ({ mistake: 'a box has no closing bracket', line: 2 }),
      '!bad-html': () => ({ mistake: '<img src=x onerror=a()>' }),
      '!throw': () => {
        throw new Error('secret of the library')
      },
      '!deep': () => ({ html: String(deep(0)) }),
      '!style': () => ({ html: '<span style="color:red">a</span>' }),
      '!script': () => ({ html: '<script>window.ran = true</script>' }),
      '!many': () => ({ html: '<span>a</span>'.repeat(10_001) }),
      '!nothing': () => ({ html: '' }),
      '!wrong': () => null as never,
      '!warn': () => ({
        html: '<span>a</span>',
        madeName: 'Two parts',
        words: '<ol><li>a</li></ol>',
        warnings: ['a colour was ignored'],
      }),
      '!named': () => ({
        html: '<span>a</span>',
        name: 'From <b>the source</b>',
        describe: 'Words\u202e in the source',
        words: '<ol><li>a</li></ol>',
      }),
      '!wide': () => ({
        html:
          kind === 'formula'
            ? `<math><semantics><mrow>${'<mi>wide</mi><mo>+</mo>'.repeat(80)}</mrow></semantics></math>`
            : '<svg viewBox="0 0 2000 40" width="2000" height="40"><path d="M0 20H2000"/></svg>',
        words: '<ol><li>a</li></ol>',
      }),
    }
    const own = Object.hasOwn(special, source) ? special[source] : undefined
    if (own) return own()
    if (kind === 'formula')
      return {
        html: `<math${block ? ' display="block"' : ''}><semantics><mrow><mtext>${escape(source)}</mtext></mrow></semantics></math>`,
      }
    return {
      html: `<svg viewBox="0 0 200 40" width="200" height="40"><text x="4" y="24">${escape(source.slice(0, 20))}</text></svg>`,
      madeName: 'Drawing, 1 part',
      words: `<ol><li>${escape(source)}</li></ol>`,
    }
  }
