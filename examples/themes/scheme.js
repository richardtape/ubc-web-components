// Only for this exhibition: the address of a page can end in ?scheme=dark or ?scheme=light.
// A real page follows the computer of the person, and a projector page has its own scheme attribute.
const scheme = new URLSearchParams(location.search).get('scheme')
if (scheme === 'light' || scheme === 'dark') {
  document.documentElement.style.colorScheme = scheme
  addEventListener('DOMContentLoaded', () => document.querySelector('ubc-stage')?.setAttribute('scheme', scheme))
}
