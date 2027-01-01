// The styles of an extra for the page around it. The fields of an extra stay in the page, and the styles in a shadow root do not reach them.

/** A sheet that this helper made has its text here. Each extra has its own copy of this file, so it is a shared symbol. */
const text = Symbol.for('ubc-sheet')
/** The last sheet that we made for each root, by its text. WebKit forgets the text on a sheet that no script holds, and then each
 * drawing would add the sheet again. The sheets go with their root, so a frame that is gone is not held. */
const held = new WeakMap<Document | ShadowRoot, Map<string, CSSStyleSheet>>()

/**
 * Adds these styles once to the page or the shadow root around the element, after the sheets that are there. They are in
 * the layer "ubc", so an ordinary rule of the app wins. Call it at each drawing, because the element can move to another
 * root or to a frame, and an app can write a new list of sheets.
 */
export function addSheet(near: Element, css: string): void {
  const root = near.getRootNode() as Document | ShadowRoot
  const { adoptedStyleSheets: sheets } = root
  const view = near.ownerDocument.defaultView
  // With no sheets, the element is in no page. A sheet belongs to one document, so a frame needs a sheet of its own.
  if (!sheets || !view || sheets.some((sheet) => (sheet as { [text]?: string })[text] === css)) return
  const sheet = new view.CSSStyleSheet()
  sheet.replaceSync(`@layer ubc { ${css} }`)
  sheets.push(Object.assign(sheet, { [text]: css }))
  if (!held.has(root)) held.set(root, new Map())
  held.get(root)!.set(css, sheet)
}
