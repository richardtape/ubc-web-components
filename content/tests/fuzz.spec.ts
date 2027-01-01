import { expect, test } from '@playwright/test'
import { notAllowed } from '../../src/content/safe.ts'

// Random HTML from pieces that attackers use. What `notAllowed` accepts goes to a real browser, which must find nothing bad in it,
// and must write the same tree again. The seed is fixed, so a failure comes back.
const pieces =
  `<p> </p> <p <svg> </svg> <math> </math> <title> </title> <desc> </desc> <mtext> </mtext> <mi> </mi> <annotation> </annotation> <text> </text> <g> </g> <path/> <br> <br/> <b> </b>
  <details> </details> <summary> </summary> <table> </table> <tr> </tr> <td> </td> <li> </li> <style> </style> <script> </script> <img <a <foreignObject> </foreignObject> <annotation-xml <mglyph> <!-- --> <![CDATA[ ]]> <?x > < / /> " ' = &lt; &gt; &amp; &quot; &#60; &#x3c; & ;
  class="a" style="x:y" onclick="a()" onload=a() href="/x" xlink:href="#a" fill="url(#a)" fill="url(//e.example)" aria-label="http://e.example" title="a xmlns="http://www.w3.org/2000/svg" xmlns="x" id="a" words`.split(
    /\s+/,
  )

test('a browser finds nothing bad in what notAllowed accepts', async ({ page }) => {
  let seed = 20261223
  const random = (most: number) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
    return Math.floor((seed / 2 ** 32) * most)
  }
  const accepted: string[] = []
  const pick = () => pieces[random(pieces.length)]!
  for (let i = 0; i < 150_000; i++) {
    // Half of the texts are pairs of tags with something between them, or almost none would be accepted.
    let html = ''
    for (let n = random(5) + 1; n > 0; n--) {
      const tag = /^<(\w+)>$/.exec(pick())?.[1]
      html +=
        tag && random(2)
          ? `<${tag}${random(3) ? '' : ` ${pick()}`}>${html || pick()}</${tag}>`
          : `${pick()}${random(2) ? ' ' : ''}`
    }
    if (!notAllowed(html).length) accepted.push(html)
  }
  expect(accepted.length).toBeGreaterThan(1500)
  const wrong = await page.evaluate(
    (all) =>
      all.filter((html) => {
        const { body } = new DOMParser().parseFromString(`<!doctype html><body>${html}`, 'text/html')
        return (
          [...body.querySelectorAll('*')].some(
            (each) =>
              /^(script|style|img|a|iframe|foreignobject|annotation-xml|mglyph|object|embed|link|meta|base|form)$/i.test(
                each.localName,
              ) ||
              [...each.attributes].some(
                ({ name, value }) =>
                  /^(on|style|href|src|xlink)/i.test(name) ||
                  (!/^(xmlns|aria-label)$/.test(name) && /http|\/\//.test(value)),
              ),
          ) ||
          html.includes('<!--') ||
          body.querySelectorAll('*').length < (html.match(/<[a-z]/g) ?? []).length
        )
      }),
    accepted,
  )
  expect(wrong).toEqual([])
})
