const prose = document.querySelector('ubc-prose')
const ask = document.querySelector('#ask')

// The words and the sources are in the script only for the example. In your app, both come from your server.
const words = `The ice gets darker, and dark things keep more sunlight.[^week3] Puddles on the ice are dark too, so the melting makes itself faster.[^week3:2]

Wind and rain also break up thin ice.[^week5]`
const week3 = { id: 'week3', title: 'Week 3 notes: Ice and light', by: 'Dr. Lee', href: '/notes/3', known: true, places: [{ page: '14' }, { page: '16', quote: 'Ponds of meltwater are darker than the ice around them.', checked: true }] }
const week5 = { id: 'week5', title: 'Week 5 notes: Weather and lakes', by: 'Dr. Lee', href: '/notes/5', known: true, places: [{ page: '3' }] }

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

ask.addEventListener('click', async () => {
  ask.disabled = true
  await customElements.whenDefined('ubc-prose')
  prose.writing = true
  prose.text = ''
  // Send the sources first when you can. Then a mark opens as soon as it is there.
  prose.sources = [week3]
  for (const piece of words.match(/\S+\s*/g)) {
    prose.add(piece)
    await wait(40)
  }
  // This one comes late. Until now its mark is a plain number, and nothing moves when the source is there.
  await wait(600)
  prose.sources = [week3, week5]
  prose.writing = false
  ask.disabled = false
})
