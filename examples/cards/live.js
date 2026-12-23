const cards = document.querySelector('ubc-cards')
const answers = []
cards.items = answers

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
const timer = setInterval(() => {
  const [text, by] = written[answers.length]
  answers.push({ id: `q${answers.length + 1}`, text, by })
  cards.items = [...answers]
  if (answers.length === written.length) clearInterval(timer)
}, 2000)
