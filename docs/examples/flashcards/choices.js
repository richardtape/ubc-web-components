// Shows what ubc-flashcards tells an app: one line for each event. Your app keeps the choices in its own way.
const heard = document.getElementById('heard')

for (const name of ['ubc-flip', 'ubc-card', 'ubc-choose', 'ubc-end'])
  document.querySelector('ubc-flashcards').addEventListener(name, ({ detail }) => {
    const line = document.createElement('li')
    const words = document.createElement('code')
    words.textContent = `${name} ${JSON.stringify(detail)}`
    line.append(words)
    heard.append(line)
  })
