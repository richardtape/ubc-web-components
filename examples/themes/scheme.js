// Only for this exhibition: the address of a page can end in ?scheme=dark or ?scheme=light, and in &menu=open.
// A real page follows the computer of the person, and a projector page has its own scheme attribute.
const wanted = new URLSearchParams(location.search)
const scheme = wanted.get('scheme')
if (scheme === 'light' || scheme === 'dark') {
  document.documentElement.style.colorScheme = scheme
  addEventListener('DOMContentLoaded', () => document.querySelector('ubc-stage')?.setAttribute('scheme', scheme))
}
if (wanted.get('menu') === 'open')
  addEventListener('load', async () => {
    await customElements.whenDefined('ubc-app')
    // Two frames, so that the element has found out that its links need a menu.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const button = document.querySelector('ubc-app').shadowRoot.querySelector('button[aria-expanded="false"]')
      if (button?.checkVisibility()) button.click() // a wide window has no menu
    }))
  })
