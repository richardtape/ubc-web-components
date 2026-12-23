const cards = document.querySelector('ubc-cards')

let answers = [
  { id: 'a1', text: 'The ice melts, so less light is reflected, so it gets warmer, so more ice melts. I follow each step but I lose track of what started it.', by: 'Sam Okafor' },
  { id: 'a2', text: 'Why clouds can cool and warm at the same time', by: 'Priya Raman' },
  { id: 'a3', text: 'The units on the forcing graph' },
  { id: 'a4', text: 'This class is a waste of time', by: 'Jordan Ellis', hidden: true },
  { id: 'a5', text: 'I can say what positive feedback is, but not why it does not run away for ever.', by: 'Mei-Ling Chen' },
  { id: 'a6', text: 'لماذا يستغرق المحيط كل هذا الوقت ليسخن؟', by: 'ليلى حداد', lang: 'ar' },
  { id: 'a7', text: 'Nothing yet 🎉', by: 'Tomás García' },
]
cards.items = answers

// Pressing Hide or Show changes nothing by itself. Tell your server, then set `items` to what it answers.
// This page has no server, so it makes the change here.
cards.addEventListener('ubc-moderate', ({ detail }) => {
  answers = answers.map((answer) => (answer.id === detail.id ? { ...answer, hidden: detail.hidden } : answer))
  cards.items = answers
})
