# Flashcards: build with it `ubc-flashcards`

## The smallest example {#smallest}

### Three cards of a course

[Example: Three cards of a course](examples/flashcards/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cards for week 3, First-Year Review</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="First-Year Review">
    <h1>Cards for week 3</h1>
    <ubc-flashcards>
      <ol>
        <li data-card="osmosis">
          <div><p>What is osmosis?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Water moves through a membrane</strong> to the side with more dissolved in it.</p></div>
          </details>
        </li>
        <li data-card="supply">
          <div>
            <p>Which line is supply, A or B?</p>
            <img src="market.svg" width="360" height="240" alt="Price goes up, and quantity goes to the right. Line A goes up to the right. Line B goes down to the right.">
          </div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Line A.</strong> At a higher price, sellers offer more.</p></div>
          </details>
        </li>
        <li data-card="meiosis">
          <div><p>How does meiosis differ from mitosis?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div>
              <table>
                <thead>
                  <tr><td></td><th scope="col">Mitosis</th><th scope="col">Meiosis</th></tr>
                </thead>
                <tbody>
                  <tr><th scope="row">Divisions</th><td>One</td><td>Two</td></tr>
                  <tr><th scope="row">New cells</th><td>Two</td><td>Four</td></tr>
                  <tr><th scope="row">Makes</th><td>Body cells</td><td>Eggs and sperm</td></tr>
                </tbody>
              </table>
            </div>
          </details>
        </li>
      </ol>
    </ubc-flashcards>
  </ubc-app>
</body>
</html>
```

- The question is one `<div>`. The answer is in a `<details>` after it.
- A card with no `<details>` has one side, and does not turn.
- Your app can add, move and remove cards at any time. The card that shows stays.

**Do not give the answer away.** A screen reader says the `alt` of a picture in a question, and the `name` of a molecule or a diagram. Write “A common medicine”, and not “Aspirin”.

### Choices after the answer {#choices}

### Two choices, and what the app hears

[Example: Two choices, and what the app hears](examples/flashcards/choices.html)

choices.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Memory, Introduction to Psychology</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="choices.js"></script>
</head>
<body>
  <ubc-app name="Introduction to Psychology">
    <h1>Memory</h1>
    <ubc-flashcards>
      <ol>
        <li data-card="working">
          <div><p>What is working memory?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>What you hold in mind now</strong>, and work with, such as a phone number that you type.</p></div>
          </details>
        </li>
        <li data-card="spacing">
          <div><p>You study for two hours. Is one evening better, or four short ones?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Four short ones.</strong> This is the spacing effect.</p></div>
          </details>
        </li>
        <li data-card="hippocampus">
          <div><p>What does the hippocampus do?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>It helps to make new memories</strong> of facts and events.</p></div>
          </details>
        </li>
      </ol>
      <div data-choices>
        <button type="button" value="again">Review again</button>
        <button type="button" value="know">Know it</button>
      </div>
    </ubc-flashcards>
    <h2>What the app hears</h2>
    <ol id="heard"></ol>
  </ubc-app>
</body>
</html>
```

choices.js:

```js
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
```

- Put a `<div data-choices>` after the list, with as many buttons as you want.
- Give each button a `value`. The event has this value.
- Nobody can press a choice before the turn. A card with one side shows its choices at once.

## Layouts {#layouts}

The HTML of the cards is the same in each layout. Your app can change `layout` at any time: the card, its side and the choices stay.

| `layout` | What a person does | Use it for |
|---|---|---|
| `turn`, the default | Turns one card in its place | A self-test, or a projector |
| `beside` | Opens the answer beside the question, and nothing turns | Long answers, diagrams, comparing, or a projector |
| `piles` | Turns a card, and puts it in a pile | Sorting by what is known |
| `strip` | Swipes along a row of cards, and turns them | Cards with an order, such as the steps of a worked answer |

### The answer beside the question {#beside}

### The question stays when the answer comes

[Example: The question stays when the answer comes](examples/flashcards/beside.html)

beside.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Compare and explain, Introduction to Biology</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Introduction to Biology">
    <h1>Compare and explain</h1>
    <ubc-flashcards layout="beside">
      <ol>
        <li data-card="cells">
          <div>
            <p>How does a plant cell differ from an animal cell?</p>
            <p>Name three things.</p>
          </div>
          <details>
            <summary>Show the answer</summary>
            <div>
              <p>A plant cell has three things that an animal cell does not have:</p>
              <ul>
                <li><strong>A cell wall</strong>, which keeps its shape.</li>
                <li><strong>Chloroplasts</strong>, which make sugar with light.</li>
                <li><strong>One large vacuole</strong>, which holds water.</li>
              </ul>
            </div>
          </details>
        </li>
        <li data-card="enzyme">
          <div><p>An enzyme works well at 37 °C, and stops at 60 °C. Why?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div>
              <p><strong>The heat changes its shape.</strong></p>
              <p>An enzyme holds a molecule in one place, the active site. At 60 °C that place loses its form, so the molecule does not fit.</p>
              <p>When it is cool again, the shape does not always come back.</p>
            </div>
          </details>
        </li>
        <li data-card="osmosis">
          <div><p>What happens to a red blood cell in pure water?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>It takes in water, and it can burst.</strong> The cell has more salt inside than the water around it.</p></div>
          </details>
        </li>
      </ol>
    </ubc-flashcards>
  </ubc-app>
</body>
</html>
```

- In a deck that is narrower than 44em, as on a phone, the answer is below the question.
- Before the answer shows, its place says “Think first. Then show the answer.”
- A press on the card shows the answer, and does not hide it. The button *Hide the answer* or Space does that.

### Piles {#piles}

### Two piles, with one card sorted already

[Example: Two piles, with one card sorted already](examples/flashcards/piles.html)

piles.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Before the midterm, Introduction to Biology</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Introduction to Biology">
    <h1>Before the midterm</h1>
    <ubc-flashcards layout="piles">
      <ol>
        <li data-card="ribosome">
          <div><p>What does a ribosome make?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Protein.</strong> It reads the message in the RNA.</p></div>
          </details>
        </li>
        <li data-card="enzyme">
          <div><p>Why does an enzyme stop working at 80 °C?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>It loses its shape.</strong> Then the molecule that it works on no longer fits.</p></div>
          </details>
        </li>
        <li data-card="mitochondrion" data-choice="know">
          <div><p>Which part of a cell makes most of its ATP?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>The mitochondrion.</strong></p></div>
          </details>
        </li>
        <li data-card="diffusion">
          <div><p>How does diffusion differ from active transport?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Diffusion needs no energy.</strong> Active transport moves a substance to where there is more of it, and that takes energy.</p></div>
          </details>
        </li>
      </ol>
      <div data-choices>
        <button type="button" value="again">Review again</button>
        <button type="button" value="know">Know it</button>
      </div>
    </ubc-flashcards>
  </ubc-app>
</body>
</html>
```

Each choice is a pile, so this layout needs `data-choices`.

- Only the cards with no choice come. *3 left* takes the place of *Card 1 of 4*.
- *Next* goes past a card. That card comes again after the others.
- At the end, a person can go through one pile again, or through all cards.
- When your app writes `data-choice`, the card goes to that pile. Take it away, and the card comes back.
- When your app sets `current` to a card in a pile, that card comes out of its pile.

### A row to swipe {#strip}

### A worked answer in six cards, each with one side

[Example: A worked answer in six cards, each with one side](examples/flashcards/steps.html)

steps.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A confidence interval in steps, Introduction to Statistics</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Introduction to Statistics">
    <h1>A confidence interval, step by step</h1>
    <ubc-flashcards layout="strip">
      <ol>
        <li data-card="problem">
          <div>
            <p><strong>The problem</strong></p>
            <p>A random sample of 25 students has a mean mark of 72. The standard deviation of the sample is 10.</p>
            <p>Find a 95% confidence interval for the mean mark of all students.</p>
          </div>
        </li>
        <li data-card="method">
          <div>
            <p><strong>Step 1. Choose the method</strong></p>
            <p>We know the standard deviation of the sample only, not that of all students. So we use the <em>t</em> distribution.</p>
            <p>It has 25 − 1 = 24 degrees of freedom. The marks must be close to a normal distribution.</p>
          </div>
        </li>
        <li data-card="error">
          <div>
            <p><strong>Step 2. Find the standard error</strong></p>
            <p>Divide the standard deviation by the square root of the sample size.</p>
            <p>10 ÷ √25 = 10 ÷ 5 = 2</p>
          </div>
        </li>
        <li data-card="critical">
          <div>
            <p><strong>Step 3. Find the value of <em>t</em></strong></p>
            <p>For 95%, each tail has 2.5%. With 24 degrees of freedom, a table gives <em>t</em> = 2.064.</p>
          </div>
        </li>
        <li data-card="margin">
          <div>
            <p><strong>Step 4. Find the margin of error</strong></p>
            <p>Multiply the value of <em>t</em> by the standard error.</p>
            <p>2.064 × 2 = 4.128, or about 4.1</p>
          </div>
        </li>
        <li data-card="interval">
          <div>
            <p><strong>Step 5. Write the interval</strong></p>
            <p>72 − 4.1 = 67.9 and 72 + 4.1 = 76.1</p>
            <p>We are 95% confident that the mean mark of all students is between 67.9 and 76.1.</p>
          </div>
        </li>
      </ol>
    </ubc-flashcards>
  </ubc-app>
</body>
</html>
```

- A person swipes, or presses *Next*, or presses a card beside the middle. The card in the middle is the one that shows.
- The cards beside the middle are paler. They are only to see, so Tab and a screen reader do not find them.
- A card that a person turned stays turned, also when your app brings it back later. So use `turn` or `piles` for spaced review.
- After a swipe, `ubc-card` comes when the row is at rest. The focus moves only when it was in a card.
- The row takes all the width that you give it, and shows no scrollbar.
- With less motion set on the device, *Next* does not glide.

### On a projector {#projector}

### A class says the answer, and then the card turns

[Example: A class says the answer, and then the card turns](examples/flashcards/projector.html)

projector.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Say it to the person next to you, projector, First-Year Review</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Say your answer to the person next to you. Then we turn the card.</h1>

    <ubc-flashcards>
      <ol>
        <li data-card="osmosis">
          <div><p>What is osmosis?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Water moves through a membrane</strong> to the side with more dissolved in it.</p></div>
          </details>
        </li>
        <li data-card="supply">
          <div>
            <p>Which line is supply, A or B?</p>
            <img src="market.svg" width="360" height="240" alt="Price goes up, and quantity goes to the right. Line A goes up to the right. Line B goes down to the right.">
          </div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>Line A.</strong> At a higher price, sellers offer more.</p></div>
          </details>
        </li>
        <li data-card="meiosis">
          <div><p>How does meiosis differ from mitosis?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div>
              <table>
                <thead>
                  <tr><td></td><th scope="col">Mitosis</th><th scope="col">Meiosis</th></tr>
                </thead>
                <tbody>
                  <tr><th scope="row">Divisions</th><td>One</td><td>Two</td></tr>
                  <tr><th scope="row">New cells</th><td>Two</td><td>Four</td></tr>
                  <tr><th scope="row">Makes</th><td>Body cells</td><td>Eggs and sperm</td></tr>
                </tbody>
              </table>
            </div>
          </details>
        </li>
      </ol>
    </ubc-flashcards>
  </ubc-stage>
</body>
</html>
```

Put the deck in `ubc-stage`, with the layout `turn` or `beside`. The words are as large as the card that shows allows, so the next card can have another size.

A flowchart from top to bottom has small words there, because it gets only a part of the height. Give it `direction="right"`.

## Data and events {#data}

The cards are the HTML in the list. Only a person causes the first five events. What your app changes sends none of them.

| Event | `detail` | When |
|---|---|---|
| `ubc-flip` | `{ id, side }` | A person turned a card. `side` is the one that shows now: “front” or “back”. |
| `ubc-card` | `{ id }` | A person came to another card. |
| `ubc-choose` | `{ id, value }` | A person pressed a choice. Then the next card comes. |
| `ubc-end` | `{ choices }` | A person pressed a choice, or *Next*, on the last card. In piles: a person sorted the last card that was left. |
| `ubc-round` | `{ ids }` | In piles, a person goes through these cards again. They have no choice now. |
| `ubc-refit` | None | Another card or layout shows, or a picture came. `ubc-stage` uses it. |

- `choices` has `{ id, value }` for each card with a choice, in the order of the list.
- `ubc-end` can come again, when the person chooses again on the last card.
- On `ubc-round`, take the `data-choice` of those cards away. An app that writes only what changed would else not write the same choice again.

### Choices that your app knows {#known}

Write `data-choice="know"` on an `<li>`, such as a choice from your server. The last one to write wins: the person with a press, or your app. Take the attribute away, and the card has no choice.

### Your app chooses the next card {#current}

Set `current` to the `data-card` of a card. You can also write it in the HTML, for the first card.

- When your app knows the next card at once, set `current` in the listener of `ubc-choose`.
- When your server must answer first, call `preventDefault()`. Then nothing moves, and nothing counts. Write `data-choice` and set `current` when the answer is there.
- When the card comes later than your answer, call `preventDefault()` too. Add the card first, and then set `current`.
- To ask the same card again after a choice, set `current` to that card. It then shows its question. In piles, it stays out of its pile.
- The focus goes to the new question only when it was in the cards or on a choice.
- An app that disables the button with the focus on the last card must move the focus itself.
- In piles, an app that calls `preventDefault()` for each choice gets no `ubc-end`.

### Spaced review {#spaced}

### Again brings a card back after two others

[Example: Again brings a card back after two others](examples/flashcards/spaced.html)

spaced.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cards for today, Introduction to Statistics</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="spaced.js"></script>
</head>
<body>
  <ubc-app name="Introduction to Statistics">
    <h1>Cards for today</h1>
    <p id="said" role="status">Left today: 4</p>
    <ubc-flashcards>
      <ol>
        <li data-card="median">
          <div><p>One value is very large. Which one changes more, the mean or the median?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>The mean.</strong> The median is only the value in the middle.</p></div>
          </details>
        </li>
        <li data-card="deviation">
          <div><p>What does a standard deviation measure?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>How far the values are from their mean</strong>, as a typical distance.</p></div>
          </details>
        </li>
        <li data-card="cause">
          <div><p>Ice cream sales and sunburns go up together. Does one cause the other?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>No.</strong> Sunny days raise both.</p></div>
          </details>
        </li>
        <li data-card="p-value">
          <div><p>A study gives p = 0.03. What does this number say?</p></div>
          <details>
            <summary>Show the answer</summary>
            <div><p><strong>If there were no effect</strong>, 3% of such studies would give a result this far from zero, or further.</p></div>
          </details>
        </li>
      </ol>
      <div data-choices>
        <button type="button" value="again">Again</button>
        <button type="button" value="hard">Hard</button>
        <button type="button" value="good">Good</button>
        <button type="button" value="easy">Easy</button>
      </div>
    </ubc-flashcards>
  </ubc-app>
</body>
</html>
```

spaced.js:

```js
// Spaced review: a person says how well they knew a card, the server saves it, and the app chooses the next card.
const deck = document.querySelector('ubc-flashcards')
const buttons = deck.querySelectorAll('[data-choices] button')
const said = document.getElementById('said')

/** The schedule: a card comes back after this many other cards. "good" and "easy" are not here, so the card is done for today. */
const backAfter = { again: 2, hard: 4 }
/** The cards that are left today, in their order. */
let left = [...deck.querySelectorAll('li[data-card]')].map((card) => card.dataset.card)

/** Your app sends the choice to its server here, and throws when the server did not save it. The server decides on which day the
 * card comes again. This example only waits. */
const save = (id, value) => new Promise((done) => setTimeout(done, 400))

deck.addEventListener('ubc-choose', async (event) => {
  event.preventDefault() // the answer stays until the choice is saved
  const { id, value } = event.detail
  said.textContent = 'Saving…'
  for (const button of buttons) button.disabled = true // so nobody chooses two times
  const isSaved = await save(id, value).then(() => true, () => false)
  for (const button of buttons) button.disabled = false
  if (!isSaved) {
    said.textContent = 'We could not save that. Choose again.'
    return
  }

  left = left.filter((each) => each !== id)
  if (value in backAfter) left.splice(backAfter[value], 0, id)
  deck.querySelector(`[data-card="${id}"]`).dataset.choice = value
  said.textContent = `Left today: ${left.length}`
  if (!left.length) finish()
  else if (deck.current === id) deck.current = left[0] // a person who pressed Next meanwhile stays there
})

/** No card is left. A heading takes the place of the deck, and the focus goes there. */
function finish() {
  const heading = document.createElement('h2')
  heading.textContent = 'You are done for today'
  heading.tabIndex = -1
  deck.replaceWith(heading)
  heading.focus()
}
```

Here the app keeps the cards that are left today, in a list. *Again* and *Hard* put a card back in that list, and the others take it out.

While the choice is on its way, the answer stays, the page says “Saving…”, and nobody can choose again. At the end, a heading takes the place of the deck.

### Your own words {#words}

Set `words` in a script to change what the element says, also in another language. Write only the ones that you change, such as `deck.words = { answer: 'Voir la réponse' }`. [The reference](ubc-flashcards-reference.md#word-names) has each name with our words.

## What your server does {#server}

This element sends nothing to a server. Your server writes the cards in the page, and your app sends each choice to it.

Two choices for one card can come, when a person goes back. Keep the last one.

## When things go wrong {#wrong}

In the first six, the console also warns.

- **A card has no `data-card`, or the name of another card.** The card still shows, with a name that we make.
- **A question has several parts.** Only the first part shows. Put them in one `<div>`.
- **`current` names no card.** The card that shows stays.
- **`layout="piles"` has no choices, or the name of a layout is wrong.** The deck acts as `turn`.
- **In piles, no button has the value of a `data-choice`.** The card is in no pile, and comes only when a person goes through all cards.
- **A choice has no `value`.** A press on it does nothing.
- **A person clicks two times quickly.** The second click on a button does nothing. So it chooses nothing, and hides no answer.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A screen reader and the Tab key do not find the answer before the turn. After it, they do not find the question, except in `beside`.
- After a turn, the focus goes to the side that shows. It is a group with the name “Question” or “Answer”.
- After a move, the focus goes to the question of the new card.
- On a side with the focus, Space turns the card. The left and right arrows go to another card.
- After a choice on the last card, the focus stays on that choice. In piles, it goes to the heading of the end.
- In `beside`, a screen reader finds “Think first” at the place of the answer.
- In piles, a screen reader finds the number of each pile at any time. Before the turn, the pile is “dimmed” or “unavailable”.
- With less motion set on the device, a card changes sides at once. It goes to its pile with no flight.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The cards are a list. Each question has a closed answer below it, and a person can open it. The choices do not show.

When the script comes, one card takes the place of the list. So the list gets shorter, and the page below moves up once.

On paper, each question has its answer below it, with the script and without it.

## Limits {#limits}

- No card scrolls inside itself. The place is as high as the highest card, up to 34em. A higher card makes it grow while it shows.
- On a phone, a table of three columns fits. A long word in it breaks. Give a wider table another form.
- The element does not show which choice a card has. In piles, a person sees only the numbers.
- The words that the element adds are in English, until you set [your own](#words).
- Nobody has tried it on an old phone yet.
