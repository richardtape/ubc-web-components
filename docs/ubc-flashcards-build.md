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
            <div><p><strong>Water moves through a membrane</strong> to the side with more salt.</p></div>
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
- Give each `<li>` a `data-card` of its own.
- A card with no `<details>` has one side, and does not turn.
- Your app can add, move and remove cards at any time. The card that shows stays.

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
- Before the turn, nobody can press a choice. A card with one side shows its choices at once.
- Without `data-choices`, there are only the turn and the moves.

A screen reader says the `alt` of a picture in a question. So those words must not give the answer.

## Layouts {#layouts}

`layout="turn"` is the default. One card shows at a time, and it turns in its place.

### The answer beside the question {#beside}

With `layout="beside"`, nothing turns. The question stays, and the answer comes in a place of its own. That place is beside the question, or below it on a phone.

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

- Use it for long answers, for diagrams, and to compare the two sides.
- Before the answer shows, its place says “Think first. Then show the answer.” Your app can change these words, with the name `think`.
- A press on the card shows the answer. The button *Hide the answer* or Space hides it.
- The two sides are beside each other when the deck is 44em wide or more.
- Your app can change `layout` at any time. The card, its side and the choices stay.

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

`layout="piles"` is for sorting. It needs `data-choices`, because each choice is a pile.

- Each pile says how many cards it has. A person can press it after the turn, and the card goes there.
- Only the cards with no choice come. *8 left* takes the place of *Card 3 of 8*.
- *Next* goes past a card. That card comes again after the others.
- At the end, a person can go through one pile again, or through all cards.
- When your app writes `data-choice`, the card goes to that pile. Take it away, and the card comes back.
- When your app sets `current` to a card in a pile, that card comes out of its pile.

### A row to swipe {#strip}

With `layout="strip"`, the cards are in a row. Use it for cards with an order, such as the steps of a worked answer.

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
- A card that a person turned stays turned.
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

In `ubc-stage`, the words are as large as the card that shows allows. So they can have another size on the next card.

There, a diagram gets a part of the height of the window. So the words of a high flowchart are small. Give it `direction="right"`.

## Data and events {#data}

The cards are the HTML in the list. The element sends these events:

- `ubc-flip`: a person turned a card. Its `detail` is `{ id, side }`. The side is “front” or “back”.
- `ubc-card`: a person came to another card. Its `detail` is `{ id }`.
- `ubc-choose`: a person pressed a choice. Its `detail` is `{ id, value }`. Then the next card comes.
- `ubc-end`: a person pressed a choice, or *Next*, on the last card. It can come again when the person chooses again there. In piles it comes when a person sorted the last card that was left.
- `ubc-round`: in piles, a person goes through some cards again. Its `detail` is `{ ids }`. Those cards have no choice then. Take their `data-choice` away in the listener. If the old value stays, an app that writes only changed values does not write the same choice again.
- `ubc-refit`: another card shows, or a picture came. `ubc-stage` uses it.

The `detail` of `ubc-end` is `{ choices }`. It has `{ id, value }` for each card with a choice, in the order of the list. A choice that your app writes sends no event.

So in piles, an app that calls `preventDefault()` for each choice gets no `ubc-end`.

### Your app chooses the next card {#current}

Set `current` to the `data-card` of a card. You can also write it in the HTML, for the first card. No event comes.

- When your app knows the next card at once, set `current` in the listener of `ubc-choose`.
- When your server must answer first, call `preventDefault()`. Then nothing moves, and nothing counts. Write `data-choice` and set `current` when the answer is there.

To ask the same card again after a choice, set `current` to that card. It then shows its question.

The focus goes to the new question only when it was in the cards or on a choice.

### Choices that your app knows {#known}

Write `data-choice="know"` on an `<li>`. The last one to write wins: the person with a press, or your app. Take the attribute away, and the card has no choice.

### Your own words {#words}

Set `words` in a script to change what the element says, also in another language. Write only the ones that you change, such as `deck.words = { answer: 'Voir la réponse' }`. [The reference](ubc-flashcards-reference.md#word-names) has each name with our words.

## What your server does {#server}

This element sends nothing to a server. Your server writes the cards in the page. Your app sends each choice to it.

Two choices for one card can come, when a person goes back. Keep the last one.

## When things go wrong {#wrong}

- **A card has no `data-card`, or the name of another card.** The console warns, and the card still shows.
- **A question has several parts.** Only the first part shows, and the console warns. Put them in one `<div>`.
- **`current` names no card.** The console warns, and the card that shows stays.
- **`layout="piles"` has no choices.** The console warns, and the deck acts as `turn`.
- **A choice has no `value`.** The console warns, and nothing happens.
- **A person presses two times quickly.** The second click of a double click on a button does nothing. So it chooses nothing, and turns no card back.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- After a turn, the focus goes to the side that shows. It is a group with the name “Question” or “Answer”.
- After a move, the focus goes to the question of the new card.
- On a side with the focus, Space turns the card. The left and right arrows go to another card.
- After a turn, Tab goes to *Show the question* and then to the choices.
- After a choice on the last card, the focus stays on that choice.
- A screen reader and the Tab key do not find the side that nobody sees.
- With `layout="beside"`, a screen reader finds “Think first” at the place of the answer. After the press it finds both sides.
- A screen reader finds the number of each pile at any time. Before the turn, the pile is “dimmed” or “unavailable”.
- When no card is left in piles, the focus goes to the heading of the end.
- With less motion set on the device, a card changes sides at once. It goes to its pile with no flight.

## Without the script {#no-script}

The cards are a list. Each question has a closed answer below it, and a person can open it. The choices do not show.

When the script comes, one card takes the place of the list. So the page below moves up once.

On paper, each question has its answer below it, with the script and without it.

## Limits {#limits}

- The answer is in the page, so a person who looks for it finds it.
- The place is as high as the highest card, up to 34em. A higher card makes it grow while it shows.
- The element saves nothing. Your app does that.
- The element does not show which choice a card has. In piles, a person sees only the numbers.
- The words that the element adds are in English. [Your own words](#words) change them.
- Nobody has tried it on an old phone yet.
