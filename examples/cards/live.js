const cards = document.querySelector('ubc-cards')
const count = document.querySelector('#count')
const pause = document.querySelector('#pause')
let answers = []

// Set `items` when your server has answered, and not before. The first list that has something in it is not
// announced to a screen reader. Each card after that is. Until then, the words in slot="empty" show.

// Your app gets each answer from its server. This page has no server, so one arrives every two seconds.
const written = [
  ['How sure are you?', 'Priya'],
  ['What would change your mind?', 'Mei-Ling'],
  ['Which number do you look at first in the morning?'],
  ['Is it too late to plant trees?', 'Tomás'],
  ['What do we still get wrong about clouds?', 'Sam'],
  ['How do you talk to people who do not believe you?', 'Noor'],
  ['Do you still fly?', 'Jordan'],
  ['What should I study next?'],
]
let next = 0
const timer = setInterval(() => {
  if (pause.textContent === 'Continue') return
  const [text, by] = written[next]
  next += 1
  // The newest is first. Eight short cards fit on a projector, so an app with more sends only the newest eight.
  answers = [{ id: `q${next}`, text, by }, ...answers].slice(0, 8)
  cards.items = answers
  count.textContent = next === 1 ? '1 question' : `${next} questions`
  if (next === written.length) clearInterval(timer)
}, 2000)

// People can stop anything that moves by itself.
pause.addEventListener('click', () => {
  pause.textContent = pause.textContent === 'Pause' ? 'Continue' : 'Pause'
})
