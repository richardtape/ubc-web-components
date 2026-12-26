// Only for the documentation, where there is no server. It answers as a server that saved the note. Nothing is saved.
// Your app does not need this file.
const real = window.fetch
const list = [...document.querySelectorAll('[data-note]')].map((item) => {
  const { note: id, at, before, after } = item.dataset
  const [who, ...lines] = [...item.querySelectorAll('p')].map((line) => line.textContent)
  const [kind, by] = who.split(' from ')
  return { id, quote: item.querySelector('blockquote').textContent, at: Number(at), before, after, kind, by, text: lines.join('\n') }
})
window.fetch = async (address, options) => {
  if (String(address) !== '/essays/7/notes') return real(address, options)
  const { quote, note, before, after, at } = Object.fromEntries(options.body)
  list.push({ id: `new-${list.length}`, quote, at: Number(at), before, after, kind: 'Note', by: 'you', text: note })
  return Response.json(list, { status: 201 })
}
