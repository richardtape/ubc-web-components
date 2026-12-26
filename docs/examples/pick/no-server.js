// Only for the documentation, where there is no server. It searches the made-up people in the browser.
// Your app does not need this file.
import { search } from './people.js'

const real = window.fetch
window.fetch = async (address, options) => {
  const url = new URL(address, location.href)
  return url.pathname === '/people/find' ? Response.json(search(url.searchParams.get('words')).filter(({ isPrivate }) => !isPrivate).slice(0, 50)) : real(address, options)
}
