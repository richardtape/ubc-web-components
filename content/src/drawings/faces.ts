// The faces of the maths font that a page has.
import { mathsFont } from '../styles.ts'
import { urlOf } from './load.ts'

/** The build writes the name of the file of the maths font here. It stands beside content.js. */
declare const FONT: string

/** The faces of the maths font that a page has. A shadow root cannot declare one, so they belong to the page: content.css has one, and an app
 * can have its own. When there is none, this adds ours. The browser asks for the file when maths uses it. */
function facesOf(page: Document): FontFace[] {
  const faces = [...page.fonts].filter((face) => face.family.replace(/["']/g, '') === mathsFont)
  if (faces.length || !page.defaultView) return faces
  const face = new page.defaultView.FontFace(mathsFont, `url("${urlOf(FONT)}")`, { display: 'swap' })
  page.fonts.add(face)
  return [face]
}
/** The faces that can still come. Nobody knows which one the browser takes, so it is each of them. */
export const lateFaces = (page: Document) => facesOf(page).filter((face) => face.status !== 'loaded')
