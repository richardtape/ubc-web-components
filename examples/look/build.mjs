// Writes the same three pages for each direction. Only the stylesheet differs.
import { writeFileSync, mkdirSync } from 'node:fs'
const here = new URL('.', import.meta.url)
const rows = [['Water vapour', 5], ['Carbon dioxide', 3], ['Methane', 1], ['Ozone', 1], ['Nitrogen', 0]]
const question = 'Which gas contributes most to Earth’s natural greenhouse effect?'
const bars = `<ul class="bars">${rows.map(([l, n]) => `
      <li data-n="${n}"><span class="label">${l}</span><span class="track"><span class="fill"></span></span><span class="n">${n}</span></li>`).join('')}
    </ul>`
const page = (dir, kind, title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title><link rel="stylesheet" href="../shared.css"><link rel="stylesheet" href="../${dir}.css"></head>
<body class="${kind}">${body}
</body></html>
`
const pages = {
  projector: ['Live poll, projector', `
  <main>
    <div class="ask"><h1>${question}</h1><p class="count">10 answers so far</p></div>
    ${bars}
  </main>
  <footer><p>Join at <strong>poll.example.ca</strong></p><p>Code <strong class="code">KMPT</strong></p></footer>`],
  presenter: ['Live poll, presenter', `
  <header><p class="app">Live poll</p><nav aria-label="Main"><a href="#">Question sets</a><a href="#">Reports</a></nav><p class="who">Ada Lee <a href="#">Sign out</a></p></header>
  <main>
    <section class="now">
      <h1>${question}</h1>
      <p class="count">Voting is open. 10 of 24 people have answered.</p>
      <p class="actions"><button>Close voting</button><button class="quiet">Next question</button><button class="quiet">Hide results</button></p>
      ${bars}
    </section>
    <aside>
      <section><h2>Join</h2><p>poll.example.ca</p><p class="code">KMPT</p><p><a href="#">Open the projector page</a></p></section>
      <section><h2>Questions</h2><ol class="order"><li>What did you find hard this week?</li><li aria-current="step">${question}</li><li>Rank these feedback loops</li><li>How sure are you?</li></ol></section>
    </aside>
  </main>`],
  phone: ['Live poll, your answer', `
  <header><p class="app">Live poll</p></header>
  <main><form>
    <fieldset><legend><h1>${question}</h1></legend>
      ${rows.map(([l], i) => `<label><input type="radio" name="q"${i === 1 ? ' checked' : ''}><span>${l}</span></label>`).join('\n      ')}
    </fieldset>
    <p class="note">You can change your answer until voting closes.</p>
    <button>Send answer</button>
  </form></main>`],
}
for (const dir of ['a', 'b', 'c']) {
  mkdirSync(new URL(`${dir}/`, here), { recursive: true })
  for (const [kind, [title, body]] of Object.entries(pages)) writeFileSync(new URL(`${dir}/${kind}.html`, here), page(dir, kind, title, body))
}
