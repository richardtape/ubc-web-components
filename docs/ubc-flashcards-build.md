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

A screen reader says the `alt` of a picture in a question. So those words must not give the answer.

## Layouts {#layouts}

This element has one layout. One card shows at a time, and it turns in its place.

## Data and events {#data}

The cards are the HTML in the list. The element sends these events:

- `ubc-flip`: a person turned a card. Its `detail` is `{ id, side }`. The side is “front” or “back”.
- `ubc-card`: a person came to another card. Its `detail` is `{ id }`.
- `ubc-end`: a person pressed *Next* on the last card.

The `detail` of `ubc-end` is `{ choices }`. It has `{ id, value }` for each card with a `data-choice`.

## What your server does {#server}

This element sends nothing to a server. Your server writes the cards in the page.

## When things go wrong {#wrong}

- **A card has no `data-card`, or the name of another card.** The console warns, and the card still shows.
- **A question has several parts.** Only the first part shows, and the console warns. Put them in one `<div>`.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- After a turn, the focus goes to the side that shows. It is a group with the name “Question” or “Answer”.
- After a move, the focus goes to the question of the new card.
- On a side with the focus, Space turns the card. The left and right arrows go to another card.
- A screen reader and the Tab key do not find the side that nobody sees.
- With less motion set on the device, a card changes sides at once.

## Without the script {#no-script}

The cards are a list. Each question has a closed answer below it, and a person can open it.

When the script comes, one card takes the place of the list. So the page below moves up once.

On paper, each question has its answer below it, with the script and without it.

## Limits {#limits}

- The answer is in the page, so a person who looks for it finds it.
- The place is as high as the highest card, up to 34em. A higher card makes it grow while it shows.
- The element saves nothing. Your app does that.
- The words that the element adds are in English.
- Nobody has tried it on an old phone yet.
