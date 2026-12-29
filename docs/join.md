# Join code

A whole room joins an activity from their phones, with a QR picture, an address and a short code.

It is not an element. Your server draws the picture with `joinCode`, and your page is ordinary HTML with classes.

## Which layout for which room {#which}

Choose by the room. Each place has its own choice, and one choice does not depend on another.

| Write | Where | For which room |
|---|---|---|
| `class="join"` | The wall, before the activity | A lecture hall of about 100 to 300 people. Most people scan. Its other name is `join-picture`. |
| `class="join join-letters"` | The wall, before the activity | Most people type, or use laptops. The code is very large. |
| `class="join join-both"` | The wall, before the activity | A classroom of up to about 80 people, or a topic that must be on the wall. |
| `slot="aside" class="join"` | The wall, during the question | The usual choice: one line across the bottom. Its other name is `join-line`. |
| `slot="aside" class="join join-corner"` | The wall, during the question | The quietest choice: a small picture and two lines of words. |
| `slot="side" class="join join-side"` | The wall, during the question | Late people must scan from farther away. The question has about a quarter less width. |
| `main class="join-large"` | The phone | A page with one very large box for the code. Use it in most apps. |
| No class | The phone | An ordinary page in [ubc-app](ubc-app.md), when the person needs help beside the box. |

During a question the code is small. Late people scan it from the front rows, and read the words from farther back.

## The smallest example {#smallest}

The server draws the picture for one address. The page shows the same address and code in words, beside the picture.

```
import { assetsDir, joinCode } from 'ubc-web-components'

const picture = joinCode(`${ADDRESS.origin}/${code}`, `QR code for ${ADDRESS.host}, code ${code}`)
const address = `<strong class="join-address">${escape(ADDRESS.host).replace(/[.-]/g, '$&<wbr>')}</strong>`
```

### The join page of a lecture hall

[Example: The join page of a lecture hall](examples/join/before.html)

before.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join the poll, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <div class="join">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <div class="join-words">
        <h1>Scan, or go to <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></h1>
        <p>and type the code <strong class="join-code">KMPT</strong></p>
        <p class="join-count"><strong>43</strong> have joined</p>
        <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
      </div>
    </div>
  </ubc-stage>
</body>
</html>
```

`joinCode(address, label)` gives the text of an `<svg>`. Put that text in your HTML.

- `address` is where a phone goes: a whole `http` or `https` address, of at most 213 bytes.
- `label` is what a screen reader says, such as `QR code for poll.example.ca, code KMPT`.
- It throws an error for another kind of address, for a long address, and for an empty label.
- Keep the address short, such as the code alone in the path. A long address makes smaller squares.
- Always show the address and the code as words too. A person cannot type a picture.
- The picture is black on its own white ground, also on a dark page. Do not change its colours.

Write the public address of the app, the one that a phone can open. Do not read it from the request or from `location`.

## The wall before the activity {#wall}

Put the picture first, then `.join-words`. In it are `.join-address` and `.join-code`.

The count in `.join-count` and the help in `.join-note` are ordinary words. Leave out what you do not want.

With `class="join"` alone, the page covers the whole window. Do not put a title or an `aside` in the same stage.

The page covers them, but the keyboard and a screen reader still reach them. For a title, use `join-both`.

The wall shows how many have joined, and never names. The presenter starts the first question.

Use a window of at least 1024 × 768 that is wider than it is high. Keep each part of the address to 25 letters.

A part ends at a dot or a hyphen. In a smaller or upright window, or with a longer part, the page can need a scroll.

### Very large letters, for people who type

[Example: Very large letters, for people who type](examples/join/letters.html)

letters.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join the poll, projector with large letters</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <div class="join join-letters">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <div class="join-words">
        <h1>Scan, or go to <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></h1>
        <p>and type the code <strong class="join-code">KMPT</strong></p>
        <p class="join-count"><strong>43</strong> have joined</p>
        <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
      </div>
    </div>
  </ubc-stage>
</body>
</html>
```

### A classroom, with a title

[Example: A classroom, with a title](examples/join/both.html)

both.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Climate feedbacks, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Climate feedbacks</h1>
    <p slot="title" class="join-count"><strong>43</strong> have joined</p>
    <div class="join join-both">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <div class="join-words">
        <p>Scan, or go to <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
        <p>and type the code <strong class="join-code">KMPT</strong></p>
        <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
      </div>
    </div>
  </ubc-stage>
</body>
</html>
```

### A dark room

[Example: A dark room](examples/join/dark.html)

dark.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join the poll, projector in a dark room</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage scheme="dark">
    <div class="join">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <div class="join-words">
        <h1>Scan, or go to <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></h1>
        <p>and type the code <strong class="join-code">KMPT</strong></p>
        <p class="join-count"><strong>43</strong> have joined</p>
        <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
      </div>
    </div>
  </ubc-stage>
</body>
</html>
```

### A long address

[Example: A long address](examples/join/long.html)

long.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join the poll, projector with a long address</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <div class="join">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 41 41" role="img" aria-label="QR code for climate-feedbacks.apps.example.ca, code KMPTRW" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h41v41H0z"/><path fill="#000" d="M4 4h7v1h-7zM17 4h2v1h-2zM20 4h8v1h-8zM30 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h2v1h-2zM17 5h3v1h-3zM21 5h1v1h-1zM25 5h1v1h-1zM30 5h1v1h-1zM36 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h4v1h-4zM17 6h1v1h-1zM19 6h1v1h-1zM21 6h3v1h-3zM25 6h1v1h-1zM28 6h1v1h-1zM30 6h1v1h-1zM32 6h3v1h-3zM36 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM15 7h2v1h-2zM18 7h3v1h-3zM24 7h3v1h-3zM30 7h1v1h-1zM32 7h3v1h-3zM36 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h3v1h-3zM16 8h1v1h-1zM19 8h1v1h-1zM22 8h1v1h-1zM25 8h2v1h-2zM30 8h1v1h-1zM32 8h3v1h-3zM36 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM15 9h1v1h-1zM17 9h1v1h-1zM19 9h2v1h-2zM22 9h1v1h-1zM24 9h3v1h-3zM30 9h1v1h-1zM36 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM30 10h7v1h-7zM12 11h2v1h-2zM16 11h1v1h-1zM18 11h2v1h-2zM25 11h1v1h-1zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM16 12h2v1h-2zM19 12h3v1h-3zM26 12h3v1h-3zM30 12h5v1h-5zM4 13h1v1h-1zM6 13h1v1h-1zM11 13h1v1h-1zM13 13h2v1h-2zM20 13h1v1h-1zM22 13h4v1h-4zM27 13h1v1h-1zM30 13h2v1h-2zM33 13h2v1h-2zM36 13h1v1h-1zM7 14h1v1h-1zM9 14h3v1h-3zM13 14h1v1h-1zM16 14h1v1h-1zM19 14h1v1h-1zM22 14h1v1h-1zM25 14h2v1h-2zM29 14h2v1h-2zM32 14h1v1h-1zM34 14h2v1h-2zM4 15h2v1h-2zM7 15h1v1h-1zM9 15h1v1h-1zM12 15h3v1h-3zM18 15h2v1h-2zM24 15h2v1h-2zM30 15h1v1h-1zM32 15h3v1h-3zM4 16h4v1h-4zM10 16h2v1h-2zM14 16h2v1h-2zM19 16h1v1h-1zM22 16h1v1h-1zM25 16h5v1h-5zM31 16h3v1h-3zM36 16h1v1h-1zM4 17h1v1h-1zM6 17h4v1h-4zM11 17h1v1h-1zM13 17h2v1h-2zM16 17h5v1h-5zM24 17h3v1h-3zM30 17h2v1h-2zM34 17h3v1h-3zM4 18h2v1h-2zM7 18h1v1h-1zM10 18h2v1h-2zM13 18h4v1h-4zM21 18h3v1h-3zM25 18h2v1h-2zM29 18h2v1h-2zM33 18h3v1h-3zM4 19h1v1h-1zM6 19h2v1h-2zM9 19h1v1h-1zM13 19h1v1h-1zM15 19h1v1h-1zM18 19h1v1h-1zM20 19h1v1h-1zM23 19h8v1h-8zM33 19h2v1h-2zM4 20h1v1h-1zM6 20h1v1h-1zM8 20h4v1h-4zM13 20h1v1h-1zM15 20h1v1h-1zM17 20h1v1h-1zM20 20h2v1h-2zM23 20h1v1h-1zM27 20h3v1h-3zM31 20h2v1h-2zM36 20h1v1h-1zM4 21h3v1h-3zM8 21h2v1h-2zM11 21h2v1h-2zM14 21h2v1h-2zM17 21h2v1h-2zM20 21h6v1h-6zM27 21h1v1h-1zM30 21h2v1h-2zM33 21h4v1h-4zM5 22h2v1h-2zM8 22h3v1h-3zM13 22h5v1h-5zM19 22h3v1h-3zM24 22h1v1h-1zM31 22h2v1h-2zM34 22h2v1h-2zM4 23h1v1h-1zM6 23h2v1h-2zM9 23h1v1h-1zM12 23h8v1h-8zM21 23h2v1h-2zM24 23h2v1h-2zM28 23h8v1h-8zM6 24h2v1h-2zM9 24h7v1h-7zM17 24h1v1h-1zM19 24h2v1h-2zM24 24h6v1h-6zM31 24h3v1h-3zM35 24h1v1h-1zM4 25h1v1h-1zM6 25h1v1h-1zM9 25h1v1h-1zM11 25h6v1h-6zM19 25h1v1h-1zM21 25h2v1h-2zM26 25h1v1h-1zM30 25h1v1h-1zM33 25h1v1h-1zM36 25h1v1h-1zM4 26h1v1h-1zM7 26h1v1h-1zM10 26h1v1h-1zM14 26h3v1h-3zM19 26h4v1h-4zM24 26h3v1h-3zM31 26h1v1h-1zM33 26h3v1h-3zM4 27h1v1h-1zM6 27h1v1h-1zM9 27h1v1h-1zM11 27h2v1h-2zM14 27h1v1h-1zM16 27h2v1h-2zM19 27h1v1h-1zM25 27h3v1h-3zM29 27h2v1h-2zM32 27h3v1h-3zM4 28h1v1h-1zM6 28h2v1h-2zM10 28h1v1h-1zM12 28h4v1h-4zM18 28h2v1h-2zM21 28h1v1h-1zM26 28h8v1h-8zM12 29h1v1h-1zM17 29h1v1h-1zM20 29h1v1h-1zM23 29h3v1h-3zM28 29h1v1h-1zM32 29h1v1h-1zM34 29h1v1h-1zM36 29h1v1h-1zM4 30h7v1h-7zM18 30h2v1h-2zM22 30h1v1h-1zM24 30h1v1h-1zM26 30h3v1h-3zM30 30h1v1h-1zM32 30h1v1h-1zM34 30h2v1h-2zM4 31h1v1h-1zM10 31h1v1h-1zM12 31h1v1h-1zM14 31h2v1h-2zM17 31h2v1h-2zM20 31h1v1h-1zM24 31h5v1h-5zM32 31h3v1h-3zM36 31h1v1h-1zM4 32h1v1h-1zM6 32h3v1h-3zM10 32h1v1h-1zM12 32h2v1h-2zM15 32h3v1h-3zM22 32h1v1h-1zM25 32h1v1h-1zM28 32h6v1h-6zM35 32h2v1h-2zM4 33h1v1h-1zM6 33h3v1h-3zM10 33h1v1h-1zM12 33h2v1h-2zM15 33h2v1h-2zM18 33h3v1h-3zM24 33h2v1h-2zM28 33h2v1h-2zM32 33h1v1h-1zM34 33h3v1h-3zM4 34h1v1h-1zM6 34h3v1h-3zM10 34h1v1h-1zM12 34h3v1h-3zM21 34h3v1h-3zM26 34h2v1h-2zM30 34h2v1h-2zM34 34h1v1h-1zM4 35h1v1h-1zM10 35h1v1h-1zM13 35h1v1h-1zM15 35h3v1h-3zM20 35h1v1h-1zM23 35h3v1h-3zM32 35h3v1h-3zM4 36h7v1h-7zM12 36h3v1h-3zM16 36h2v1h-2zM21 36h3v1h-3zM26 36h1v1h-1zM28 36h2v1h-2zM31 36h1v1h-1zM35 36h1v1h-1z"/></svg>
      <div class="join-words">
        <h1>Scan, or go to <strong class="join-address">climate-<wbr>feedbacks.<wbr>apps.<wbr>example.<wbr>ca</strong></h1>
        <p>and type the code <strong class="join-code">KMPTRW</strong></p>
        <p class="join-count"><strong>43</strong> have joined</p>
        <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
      </div>
    </div>
  </ubc-stage>
</body>
</html>
```

## The wall during a question {#during}

Put the block in `slot="aside"` of a [ubc-stage](ubc-stage.md). It has the picture, then two paragraphs.

### One line across the bottom

[Example: One line across the bottom](examples/join/during.html)

during.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A question, with a line to join</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">43 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>22</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>13</td></tr>
        <tr><th scope="row">Methane</th><td>5</td></tr>
        <tr><th scope="row">Ozone</th><td>2</td></tr>
        <tr><th scope="row">Nitrogen</th><td>1</td></tr>
      </table>
    </ubc-chart>

    <div slot="aside" class="join">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <p>Join at <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
      <p>Code <strong class="join-code">KMPT</strong></p>
    </div>
  </ubc-stage>
</body>
</html>
```

### A small picture in the corner

[Example: A small picture in the corner](examples/join/corner.html)

corner.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A question, with a small code in the corner</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">43 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>22</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>13</td></tr>
        <tr><th scope="row">Methane</th><td>5</td></tr>
        <tr><th scope="row">Ozone</th><td>2</td></tr>
        <tr><th scope="row">Nitrogen</th><td>1</td></tr>
      </table>
    </ubc-chart>

    <div slot="aside" class="join join-corner">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <p>Join at <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
      <p>Code <strong class="join-code">KMPT</strong></p>
    </div>
  </ubc-stage>
</body>
</html>
```

For a column at the side, put the same block in `slot="side"`. When there is no room, the picture goes and the words stay.

Below a clock, the picture is beside the words, and smaller. A phone can read it from about 5 m.

In this column, keep each part of the address to 15 letters. Below a clock, keep it to 10. A longer part breaks in the middle.

These sizes are for the column as it is. With another `--ubc-stage-side-width`, the picture can go, so try your page.

### A column at the side

[Example: A column at the side](examples/join/side.html)

side.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A question, with the code at its side</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">43 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>22</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>13</td></tr>
        <tr><th scope="row">Methane</th><td>5</td></tr>
        <tr><th scope="row">Ozone</th><td>2</td></tr>
        <tr><th scope="row">Nitrogen</th><td>1</td></tr>
      </table>
    </ubc-chart>

    <div slot="side" class="join join-side">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll.example.ca, code KMPT" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000" d="M4 4h7v1h-7zM16 4h4v1h-4zM22 4h3v1h-3zM26 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h1v1h-1zM15 5h1v1h-1zM17 5h4v1h-4zM22 5h1v1h-1zM24 5h1v1h-1zM26 5h1v1h-1zM32 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h1v1h-1zM14 6h2v1h-2zM17 6h1v1h-1zM19 6h1v1h-1zM23 6h1v1h-1zM26 6h1v1h-1zM28 6h3v1h-3zM32 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM14 7h1v1h-1zM18 7h2v1h-2zM21 7h2v1h-2zM26 7h1v1h-1zM28 7h3v1h-3zM32 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h1v1h-1zM14 8h1v1h-1zM16 8h1v1h-1zM19 8h6v1h-6zM26 8h1v1h-1zM28 8h3v1h-3zM32 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h2v1h-2zM16 9h1v1h-1zM21 9h1v1h-1zM26 9h1v1h-1zM32 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h7v1h-7zM12 11h5v1h-5zM18 11h1v1h-1zM20 11h1v1h-1zM23 11h2v1h-2zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM15 12h1v1h-1zM20 12h1v1h-1zM23 12h1v1h-1zM26 12h5v1h-5zM5 13h1v1h-1zM7 13h1v1h-1zM9 13h1v1h-1zM11 13h2v1h-2zM15 13h5v1h-5zM21 13h3v1h-3zM25 13h2v1h-2zM28 13h1v1h-1zM32 13h1v1h-1zM6 14h1v1h-1zM8 14h1v1h-1zM10 14h1v1h-1zM12 14h1v1h-1zM14 14h1v1h-1zM16 14h7v1h-7zM24 14h1v1h-1zM26 14h1v1h-1zM28 14h1v1h-1zM4 15h1v1h-1zM7 15h2v1h-2zM11 15h5v1h-5zM17 15h1v1h-1zM19 15h1v1h-1zM24 15h4v1h-4zM29 15h1v1h-1zM31 15h1v1h-1zM10 16h2v1h-2zM16 16h1v1h-1zM18 16h2v1h-2zM29 16h2v1h-2zM4 17h1v1h-1zM6 17h2v1h-2zM11 17h1v1h-1zM13 17h1v1h-1zM16 17h1v1h-1zM19 17h10v1h-10zM32 17h1v1h-1zM4 18h4v1h-4zM10 18h2v1h-2zM16 18h1v1h-1zM28 18h3v1h-3zM4 19h1v1h-1zM7 19h1v1h-1zM9 19h1v1h-1zM13 19h2v1h-2zM18 19h1v1h-1zM20 19h1v1h-1zM24 19h1v1h-1zM27 19h1v1h-1zM31 19h1v1h-1zM10 20h1v1h-1zM12 20h5v1h-5zM20 20h1v1h-1zM23 20h1v1h-1zM29 20h2v1h-2zM4 21h4v1h-4zM11 21h1v1h-1zM13 21h1v1h-1zM16 21h4v1h-4zM23 21h2v1h-2zM26 21h3v1h-3zM30 21h1v1h-1zM32 21h1v1h-1zM4 22h1v1h-1zM6 22h1v1h-1zM8 22h7v1h-7zM16 22h5v1h-5zM22 22h1v1h-1zM25 22h3v1h-3zM30 22h1v1h-1zM4 23h1v1h-1zM7 23h2v1h-2zM12 23h2v1h-2zM15 23h3v1h-3zM19 23h1v1h-1zM22 23h1v1h-1zM25 23h1v1h-1zM27 23h1v1h-1zM31 23h1v1h-1zM4 24h1v1h-1zM6 24h1v1h-1zM8 24h8v1h-8zM18 24h2v1h-2zM24 24h5v1h-5zM30 24h3v1h-3zM12 25h3v1h-3zM16 25h1v1h-1zM19 25h2v1h-2zM23 25h2v1h-2zM28 25h5v1h-5zM4 26h7v1h-7zM13 26h1v1h-1zM16 26h1v1h-1zM23 26h2v1h-2zM26 26h1v1h-1zM28 26h3v1h-3zM4 27h1v1h-1zM10 27h1v1h-1zM12 27h1v1h-1zM15 27h1v1h-1zM18 27h1v1h-1zM20 27h1v1h-1zM22 27h3v1h-3zM28 27h1v1h-1zM31 27h1v1h-1zM4 28h1v1h-1zM6 28h3v1h-3zM10 28h1v1h-1zM12 28h5v1h-5zM20 28h1v1h-1zM22 28h1v1h-1zM24 28h5v1h-5zM30 28h1v1h-1zM32 28h1v1h-1zM4 29h1v1h-1zM6 29h3v1h-3zM10 29h1v1h-1zM12 29h1v1h-1zM15 29h1v1h-1zM18 29h2v1h-2zM21 29h3v1h-3zM29 29h2v1h-2zM4 30h1v1h-1zM6 30h3v1h-3zM10 30h1v1h-1zM12 30h1v1h-1zM14 30h1v1h-1zM18 30h4v1h-4zM23 30h9v1h-9zM4 31h1v1h-1zM10 31h1v1h-1zM14 31h2v1h-2zM19 31h1v1h-1zM21 31h2v1h-2zM24 31h2v1h-2zM28 31h2v1h-2zM31 31h1v1h-1zM4 32h7v1h-7zM12 32h1v1h-1zM14 32h2v1h-2zM17 32h3v1h-3zM23 32h1v1h-1zM28 32h3v1h-3z"/></svg>
      <p>Join at <strong class="join-address">poll.<wbr>example.<wbr>ca</strong></p>
      <p>Code <strong class="join-code">KMPT</strong></p>
    </div>
  </ubc-stage>
</body>
</html>
```

### A long address in a dark room

[Example: A long address in a dark room](examples/join/during-long.html)

during-long.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A question in a dark room, with a long address to join</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage scheme="dark">
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">43 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>22</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>13</td></tr>
        <tr><th scope="row">Methane</th><td>5</td></tr>
        <tr><th scope="row">Ozone</th><td>2</td></tr>
        <tr><th scope="row">Nitrogen</th><td>1</td></tr>
      </table>
    </ubc-chart>

    <div slot="aside" class="join">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 41 41" role="img" aria-label="QR code for climate-feedbacks.apps.example.ca, code KMPTRW" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h41v41H0z"/><path fill="#000" d="M4 4h7v1h-7zM17 4h2v1h-2zM20 4h8v1h-8zM30 4h7v1h-7zM4 5h1v1h-1zM10 5h1v1h-1zM13 5h2v1h-2zM17 5h3v1h-3zM21 5h1v1h-1zM25 5h1v1h-1zM30 5h1v1h-1zM36 5h1v1h-1zM4 6h1v1h-1zM6 6h3v1h-3zM10 6h1v1h-1zM12 6h4v1h-4zM17 6h1v1h-1zM19 6h1v1h-1zM21 6h3v1h-3zM25 6h1v1h-1zM28 6h1v1h-1zM30 6h1v1h-1zM32 6h3v1h-3zM36 6h1v1h-1zM4 7h1v1h-1zM6 7h3v1h-3zM10 7h1v1h-1zM12 7h1v1h-1zM15 7h2v1h-2zM18 7h3v1h-3zM24 7h3v1h-3zM30 7h1v1h-1zM32 7h3v1h-3zM36 7h1v1h-1zM4 8h1v1h-1zM6 8h3v1h-3zM10 8h1v1h-1zM12 8h3v1h-3zM16 8h1v1h-1zM19 8h1v1h-1zM22 8h1v1h-1zM25 8h2v1h-2zM30 8h1v1h-1zM32 8h3v1h-3zM36 8h1v1h-1zM4 9h1v1h-1zM10 9h1v1h-1zM12 9h1v1h-1zM15 9h1v1h-1zM17 9h1v1h-1zM19 9h2v1h-2zM22 9h1v1h-1zM24 9h3v1h-3zM30 9h1v1h-1zM36 9h1v1h-1zM4 10h7v1h-7zM12 10h1v1h-1zM14 10h1v1h-1zM16 10h1v1h-1zM18 10h1v1h-1zM20 10h1v1h-1zM22 10h1v1h-1zM24 10h1v1h-1zM26 10h1v1h-1zM28 10h1v1h-1zM30 10h7v1h-7zM12 11h2v1h-2zM16 11h1v1h-1zM18 11h2v1h-2zM25 11h1v1h-1zM4 12h1v1h-1zM6 12h5v1h-5zM13 12h1v1h-1zM16 12h2v1h-2zM19 12h3v1h-3zM26 12h3v1h-3zM30 12h5v1h-5zM4 13h1v1h-1zM6 13h1v1h-1zM11 13h1v1h-1zM13 13h2v1h-2zM20 13h1v1h-1zM22 13h4v1h-4zM27 13h1v1h-1zM30 13h2v1h-2zM33 13h2v1h-2zM36 13h1v1h-1zM7 14h1v1h-1zM9 14h3v1h-3zM13 14h1v1h-1zM16 14h1v1h-1zM19 14h1v1h-1zM22 14h1v1h-1zM25 14h2v1h-2zM29 14h2v1h-2zM32 14h1v1h-1zM34 14h2v1h-2zM4 15h2v1h-2zM7 15h1v1h-1zM9 15h1v1h-1zM12 15h3v1h-3zM18 15h2v1h-2zM24 15h2v1h-2zM30 15h1v1h-1zM32 15h3v1h-3zM4 16h4v1h-4zM10 16h2v1h-2zM14 16h2v1h-2zM19 16h1v1h-1zM22 16h1v1h-1zM25 16h5v1h-5zM31 16h3v1h-3zM36 16h1v1h-1zM4 17h1v1h-1zM6 17h4v1h-4zM11 17h1v1h-1zM13 17h2v1h-2zM16 17h5v1h-5zM24 17h3v1h-3zM30 17h2v1h-2zM34 17h3v1h-3zM4 18h2v1h-2zM7 18h1v1h-1zM10 18h2v1h-2zM13 18h4v1h-4zM21 18h3v1h-3zM25 18h2v1h-2zM29 18h2v1h-2zM33 18h3v1h-3zM4 19h1v1h-1zM6 19h2v1h-2zM9 19h1v1h-1zM13 19h1v1h-1zM15 19h1v1h-1zM18 19h1v1h-1zM20 19h1v1h-1zM23 19h8v1h-8zM33 19h2v1h-2zM4 20h1v1h-1zM6 20h1v1h-1zM8 20h4v1h-4zM13 20h1v1h-1zM15 20h1v1h-1zM17 20h1v1h-1zM20 20h2v1h-2zM23 20h1v1h-1zM27 20h3v1h-3zM31 20h2v1h-2zM36 20h1v1h-1zM4 21h3v1h-3zM8 21h2v1h-2zM11 21h2v1h-2zM14 21h2v1h-2zM17 21h2v1h-2zM20 21h6v1h-6zM27 21h1v1h-1zM30 21h2v1h-2zM33 21h4v1h-4zM5 22h2v1h-2zM8 22h3v1h-3zM13 22h5v1h-5zM19 22h3v1h-3zM24 22h1v1h-1zM31 22h2v1h-2zM34 22h2v1h-2zM4 23h1v1h-1zM6 23h2v1h-2zM9 23h1v1h-1zM12 23h8v1h-8zM21 23h2v1h-2zM24 23h2v1h-2zM28 23h8v1h-8zM6 24h2v1h-2zM9 24h7v1h-7zM17 24h1v1h-1zM19 24h2v1h-2zM24 24h6v1h-6zM31 24h3v1h-3zM35 24h1v1h-1zM4 25h1v1h-1zM6 25h1v1h-1zM9 25h1v1h-1zM11 25h6v1h-6zM19 25h1v1h-1zM21 25h2v1h-2zM26 25h1v1h-1zM30 25h1v1h-1zM33 25h1v1h-1zM36 25h1v1h-1zM4 26h1v1h-1zM7 26h1v1h-1zM10 26h1v1h-1zM14 26h3v1h-3zM19 26h4v1h-4zM24 26h3v1h-3zM31 26h1v1h-1zM33 26h3v1h-3zM4 27h1v1h-1zM6 27h1v1h-1zM9 27h1v1h-1zM11 27h2v1h-2zM14 27h1v1h-1zM16 27h2v1h-2zM19 27h1v1h-1zM25 27h3v1h-3zM29 27h2v1h-2zM32 27h3v1h-3zM4 28h1v1h-1zM6 28h2v1h-2zM10 28h1v1h-1zM12 28h4v1h-4zM18 28h2v1h-2zM21 28h1v1h-1zM26 28h8v1h-8zM12 29h1v1h-1zM17 29h1v1h-1zM20 29h1v1h-1zM23 29h3v1h-3zM28 29h1v1h-1zM32 29h1v1h-1zM34 29h1v1h-1zM36 29h1v1h-1zM4 30h7v1h-7zM18 30h2v1h-2zM22 30h1v1h-1zM24 30h1v1h-1zM26 30h3v1h-3zM30 30h1v1h-1zM32 30h1v1h-1zM34 30h2v1h-2zM4 31h1v1h-1zM10 31h1v1h-1zM12 31h1v1h-1zM14 31h2v1h-2zM17 31h2v1h-2zM20 31h1v1h-1zM24 31h5v1h-5zM32 31h3v1h-3zM36 31h1v1h-1zM4 32h1v1h-1zM6 32h3v1h-3zM10 32h1v1h-1zM12 32h2v1h-2zM15 32h3v1h-3zM22 32h1v1h-1zM25 32h1v1h-1zM28 32h6v1h-6zM35 32h2v1h-2zM4 33h1v1h-1zM6 33h3v1h-3zM10 33h1v1h-1zM12 33h2v1h-2zM15 33h2v1h-2zM18 33h3v1h-3zM24 33h2v1h-2zM28 33h2v1h-2zM32 33h1v1h-1zM34 33h3v1h-3zM4 34h1v1h-1zM6 34h3v1h-3zM10 34h1v1h-1zM12 34h3v1h-3zM21 34h3v1h-3zM26 34h2v1h-2zM30 34h2v1h-2zM34 34h1v1h-1zM4 35h1v1h-1zM10 35h1v1h-1zM13 35h1v1h-1zM15 35h3v1h-3zM20 35h1v1h-1zM23 35h3v1h-3zM32 35h3v1h-3zM4 36h7v1h-7zM12 36h3v1h-3zM16 36h2v1h-2zM21 36h3v1h-3zM26 36h1v1h-1zM28 36h2v1h-2zM31 36h1v1h-1zM35 36h1v1h-1z"/></svg>
      <p>Join at <strong class="join-address">climate-<wbr>feedbacks.<wbr>apps.<wbr>example.<wbr>ca</strong></p>
      <p>Code <strong class="join-code">KMPTRW</strong></p>
    </div>
  </ubc-stage>
</body>
</html>
```

## The phone {#phone}

The form posts the field `code` to `/join`. It is one box, so a person can paste the code.

Set `size` to the length of your codes. With `size="4"` the letters are larger.

Let `maxlength` be more, such as `12`, so that a code with spaces still fits.

### Type the code

[Example: Type the code](examples/join/type.html)

type.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join the poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main class="join-large">
    <form method="post" action="/join">
      <h1><label for="code">Type the code on the wall</label></h1>
      <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" size="4" maxlength="12" required>
      <button>Join</button>
    </form>
  </main>
</body>
</html>
```

### A wrong code

[Example: A wrong code](examples/join/wrong.html)

wrong.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Wrong code, Join the poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="wrong.js"></script>
</head>
<body>
  <main class="join-large">
    <form method="post" action="/join">
      <h1><label for="code">Type the code on the wall</label></h1>
      <p id="wrong" class="join-wrong">No open poll has the code KMPF. Check the letters on the wall. If they are right, the class may have ended.</p>
      <input id="code" name="code" value="KMPF" autocomplete="off" autocapitalize="characters" spellcheck="false" size="4" maxlength="12" required aria-invalid="true" aria-describedby="wrong">
      <button>Join</button>
    </form>
  </main>
</body>
</html>
```

wrong.js:

```js
// After a wrong code, the box has the focus, so that a screen reader says what was wrong. The letters are selected: the
// next letter replaces them, and they stay until then. The attribute autofocus puts the cursor before them instead.
// Without this script the box has no focus, and the title of the page says that the code was wrong.
const box = document.querySelector('input[aria-invalid="true"]')
box?.focus()
box?.select()
```

The message of a wrong code is tied to the box with `aria-describedby`. The letters that the person typed stay.

After joining, the page asks `/question.json`. The answer is `{ "open": false, "joined": true }` until the presenter starts.

Then `open` is `true`, and the page opens `/question`.

When `joined` is `false`, the browser is no longer in the class, and the page opens `/`. With no `joined`, the page stays.

### After joining

[Example: After joining](examples/join/in.html)

in.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>You are in, Class poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="in.js"></script>
</head>
<body>
  <main class="join-large join-in">
    <h1>You are in</h1>
    <p>Wait for the question. It appears here by itself.</p>
    <p id="now"><a href="/question">Look for the question</a></p>
  </main>
</body>
</html>
```

in.js:

```js
// Asks the app if the question is open. When it is, this page opens it. When the browser is no longer in the class, this
// page opens `/?ended`. An app that does not send `joined` keeps the page as it is.
// It asks nothing while the page is hidden, and one thing at a time. When the page is shown again, it asks at once.
// The page has a link to the question for when this script does not run. Here it runs, so the link goes.
document.getElementById('now')?.setAttribute('hidden', '')

let next
let isAsking = false

async function ask() {
  clearTimeout(next)
  if (isAsking || document.hidden) return
  isAsking = true
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('question.json', { cache: 'no-store', signal: limit.signal })
    if (answer.ok) {
      const { open, joined = true } = await answer.json()
      if (!joined) return location.assign('/?ended')
      if (open) return location.assign('/question')
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  isAsking = false
  if (!document.hidden) next = setTimeout(ask, 3000)
}

document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(next) : ask()))
// A person who comes back with the Back button can get this page as it was, with nothing running.
addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  isAsking = false
  ask()
})
ask()
```

### An ordinary page {#plain}

With no class, the two pages are ordinary pages of your app, with room for help.

### Join, in an ordinary page

[Example: Join, in an ordinary page](examples/join/plain.html)

plain.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join your class, Class poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Class poll">
    <h1>Join your class</h1>
    <p>The code is on the wall, near the address. Capital and small letters both work.</p>
    <form method="post" action="/join">
      <label for="code">Code from the wall</label>
      <input id="code" name="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="12" required>
      <button>Join</button>
    </form>
  </ubc-app>
</body>
</html>
```

### After joining, in an ordinary page

[Example: After joining, in an ordinary page](examples/join/plain-in.html)

plain-in.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>You are in, Class poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="in.js"></script>
</head>
<body>
  <ubc-app name="Class poll">
    <h1>You are in</h1>
    <p>Wait for the question. It appears here when your instructor starts.</p>
    <p>Keep this page open. If your phone goes to sleep, open it again: you are still in.</p>
    <p id="now"><a href="/question">Look for the question</a></p>
  </ubc-app>
</body>
</html>
```

in.js:

```js
// Asks the app if the question is open. When it is, this page opens it. When the browser is no longer in the class, this
// page opens `/?ended`. An app that does not send `joined` keeps the page as it is.
// It asks nothing while the page is hidden, and one thing at a time. When the page is shown again, it asks at once.
// The page has a link to the question for when this script does not run. Here it runs, so the link goes.
document.getElementById('now')?.setAttribute('hidden', '')

let next
let isAsking = false

async function ask() {
  clearTimeout(next)
  if (isAsking || document.hidden) return
  isAsking = true
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('question.json', { cache: 'no-store', signal: limit.signal })
    if (answer.ok) {
      const { open, joined = true } = await answer.json()
      if (!joined) return location.assign('/?ended')
      if (open) return location.assign('/question')
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  isAsking = false
  if (!document.hidden) next = setTimeout(ask, 3000)
}

document.addEventListener('visibilitychange', () => (document.hidden ? clearTimeout(next) : ask()))
// A person who comes back with the Back button can get this page as it was, with nothing running.
addEventListener('pageshow', (event) => {
  if (!event.persisted) return
  isAsking = false
  ask()
})
ask()
```

A person with no phone types the address on a laptop, or answers with a neighbour.

## Change the look {#look}

An ordinary rule with one class in your stylesheet wins, such as a rule for `.join-code`.

The colours follow your theme, but the picture stays black and white. [The look](look.md) tells about named values.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-join-panel-background` | The panel behind the words of join-picture, on ubc-stage. | `light-dark(var(--ubc-color-text), var(--ubc-color-page))` |
| `--ubc-join-panel-text` | The words on that panel. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-join-code-text` | The large code of join-letters, on ubc-stage. | `light-dark(var(--ubc-color-action), var(--ubc-color-text))` |
| `--ubc-join-line-background` | The band of join-line, the code at the bottom of a question. It reaches the edges of the window. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-join-line-text` | The words on that band. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |

## The server {#server}

This server runs one class at a time, and keeps everything in memory. Copy it, then use your sign-in and your database.

1. Install the packages: `npm install express ubc-web-components`.
2. Write `"type": "module"` in `package.json`.
3. Put `server.js` in the folder of the app, and `in.js`, `wall.js` and `wrong.js` in `pages`.
4. Set `PUBLIC_ADDRESS` to the address that phones open, with no path.
5. Start the server: `node server.js`. It prints the presenter link.
6. Open that link before you connect the projector. Then open a class and its wall page.

server.js:

```js
// The server of "Join code". A room joins from their phones with a QR picture, an address and a short code.
// It keeps everything in memory, so all of it is gone when the server starts again.
import { randomInt, randomUUID } from 'node:crypto'
import express from 'express'
import { assetsDir, joinCode } from 'ubc-web-components'

// The address that a phone can open, with no path. Set it, and never take it from a request.
const ADDRESS = new URL(process.env.PUBLIC_ADDRESS ?? 'http://localhost:3000')
// The letters of a code. O, I and L are not here, so no person mistakes them. There are no digits, so there is no 0 and no 1.
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ'
const CODE_LENGTH = 4 // 4, 5 or 6
const CLASS_LASTS = 3 * 60 * 60 * 1000 // then the code ends, also when the presenter forgets
const MOST_WRONG = 8 // wrong codes from one browser in one minute
const BEFORE = '' // the join page on the wall: '' or 'join-letters'
const DURING = '' // the code during the question: '' or 'join-corner'
const QUESTION = 'Which gas contributes most to Earth’s natural greenhouse effect?'

// Words that a person wrote, or an address, can have a tag in them. Put them through this before they go in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

// The class that is open. `people` holds one random name for each browser, and no name of a person.
let room
const current = () => (room && Date.now() < room.endsAt ? room : undefined)
const newCode = () => Array.from({ length: CODE_LENGTH }, () => LETTERS[randomInt(LETTERS.length)]).join('')

const COOKIE = { httpOnly: true, sameSite: 'lax', secure: ADDRESS.protocol === 'https:' }
const cookie = (request, name) => new RegExp(`(?:^|; *)${name}=([^;]*)`).exec(request.headers.cookie ?? '')?.[1]
// The browser sends this id back, so it can write anything there. Only the form of a UUID is kept.
const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/
function browserOf(request, response) {
  let id = cookie(request, 'browser')
  if (!UUID.test(id ?? '')) response.cookie('browser', (id = randomUUID()), COOKIE)
  return id
}
const hasJoined = (request) => current()?.people.has(cookie(request, 'browser')) === true

// The wall shows the code, so only staff may see it. Replace these lines with the sign-in of your app.
const staffKey = randomUUID()
const isStaff = (request) => cookie(request, 'staff') === staffKey
const staff = (request, response, next) =>
  isStaff(request) ? next() : response.status(403).send(html('Presenter only', '<h1>Presenter only</h1>\n<p>Open the presenter link that the server printed.</p>'))

// Wrong codes, for each browser. Never count by network address: a whole room can share one.
const wrong = new Map()
const mustWait = (id) => wrong.get(id)?.count >= MOST_WRONG && Date.now() < wrong.get(id).until
function countWrong(id) {
  const now = Date.now()
  // The counts are in the order in which their minute started, so those that are over come first.
  for (const [other, { until }] of wrong) {
    if (now < until) break
    wrong.delete(other)
  }
  let each = wrong.get(id)
  if (!each) wrong.set(id, (each = { count: 0, until: now + 60_000 }))
  each.count++
}

const html = (title, body, script) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>${script ? `\n  <script type="module" src="${script}"></script>` : ''}
</head>
<body>
${body}
</body>
</html>`

/** The phone page where a person types the code. It can have a message, and `isWrong` says that the code did not work. */
const typePage = (typed = '', message = '', isWrong = message !== '') => html(`${message ? (isWrong ? 'Wrong code, ' : 'Not joined, ') : ''}Join the poll`, `<main class="join-large">
  <form method="post" action="/join">
    <h1><label for="code">Type the code on the wall</label></h1>${message ? `\n    <p id="wrong" class="join-wrong">${escape(message)}</p>` : ''}
    <input id="code" name="code"${typed ? ` value="${escape(typed)}"` : ''} autocomplete="off" autocapitalize="characters" spellcheck="false" size="${CODE_LENGTH}" maxlength="12" required${isWrong ? ' aria-invalid="true"' : ''}${message ? ' aria-describedby="wrong"' : ''}>
    <button>Join</button>
  </form>
</main>`, isWrong ? 'wrong.js' : '')

function join(request, response, typed) {
  const id = browserOf(request, response)
  const code = String(typed ?? '').replace(/\s/g, '').toUpperCase()
  const shown = code.slice(0, 6)
  if (mustWait(id)) return response.status(429).send(typePage(shown, 'Too many wrong codes. Wait one minute, then try again.'))
  if (!code) return response.status(422).send(typePage('', 'Type the code on the wall.', false))
  if (code !== current()?.code) {
    countWrong(id)
    return response.status(422).send(typePage(shown, `No open poll has the code ${shown}. Check the letters on the wall. If they are right, the class may have ended.`))
  }
  room.people.add(id)
  response.redirect(303, '/in?new') // with no cookie there, the browser did not keep it
}

/** What the wall shows now. It changes when the presenter opens, starts or ends a class. */
const stateOfWall = () => (current() ? `${room.code} ${room.started}` : 'closed')

function wall() {
  if (!current()) return '<h1>No class is open</h1>'
  const { code, started, people } = room
  // The picture and the words say the same address. A long address can break after a dot or a hyphen.
  const picture = joinCode(`${ADDRESS.origin}/${code}`, `QR code for ${ADDRESS.host}, code ${code}`)
  const address = `<strong class="join-address">${escape(ADDRESS.host).replace(/[.-]/g, '$&<wbr>')}</strong>`
  if (started) return `<h1 slot="title">${escape(QUESTION)}</h1>
<p>Answer on your phone.</p>
<div slot="aside" class="join ${DURING}">
  ${picture}
  <p>Join at ${address}</p>
  <p>Code <strong class="join-code">${code}</strong></p>
</div>`
  return `<div class="join ${BEFORE}">
  ${picture}
  <div class="join-words">
    <h1>Scan, or go to ${address}</h1>
    <p>and type the code <strong class="join-code">${code}</strong></p>
    <p class="join-count"><strong>${people.size}</strong> ${people.size === 1 ? 'has' : 'have'} joined</p>
    <p class="join-note">No phone? Use a laptop, or answer with a neighbour.</p>
  </div>
</div>`
}

const app = express()
app.use((request, response, next) => {
  // The browser loads files from this app only, and runs no script or style that is written in the HTML.
  response.set('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.static('pages'))
app.use(express.urlencoded({ extended: false }))

// The phone.
app.get('/', (request, response) =>
  response.send(typePage('', 'again' in request.query ? 'This browser did not keep your place. Allow cookies, then type the code again.'
    : 'ended' in request.query ? 'You are not in a class now. The class may have ended.' : '', false)))
app.post('/join', (request, response) => join(request, response, request.body?.code))
app.get('/in', (request, response) => {
  // A browser that joined has the cookie. With no cookie here, it is most likely that the browser blocks cookies.
  if (!hasJoined(request)) return response.redirect(303, cookie(request, 'browser') ? '/?ended' : 'new' in request.query ? '/?again' : '/')
  response.send(html('You are in', `<main class="join-large join-in">
  <h1>You are in</h1>
  <p>Wait for the question. It appears here by itself.</p>
  <p id="now"><a href="/question">Look for the question</a></p>
</main>`, 'in.js'))
})
// `joined` is false when the class ended, a new class opened or the server started again. Then in.js goes to `/?ended`.
app.get('/question.json', (request, response) => {
  const joined = hasJoined(request)
  response.json({ open: joined && room.started, joined })
})
app.get('/question', (request, response) => {
  if (!hasJoined(request) || !room.started) return response.redirect(303, '/in')
  // Put the form of your question here.
  response.send(html('The question', `<ubc-app name="Class poll">
  <h1>${escape(QUESTION)}</h1>
  <p>The form of your question goes here.</p>
</ubc-app>`))
})

// The presenter. The link with the key sets a cookie, and then the key leaves the address bar.
app.get('/host', (request, response, next) => {
  if (request.query.key !== staffKey) return next()
  response.cookie('staff', staffKey, COOKIE)
  response.redirect(303, '/host')
}, staff, (request, response) => {
  const button = (action, words) => `<form method="post" action="/host/${action}"><button>${words}</button></form>`
  response.send(html('Presenter', `<ubc-app name="Class poll">
  <h1>Presenter</h1>
  ${current() ? `<p>The code is <strong>${room.code}</strong>. People who joined: ${room.people.size}.</p>
  <p><a href="/wall" target="_blank">Open the wall page for the projector</a></p>
  ${room.started ? '' : button('start', 'Start the question')}
  ${button('end', 'End the class')}` : button('open', 'Open a class')}
</ubc-app>`))
})
app.post('/host/open', staff, (request, response) => {
  room = { code: newCode(), endsAt: Date.now() + CLASS_LASTS, started: false, people: new Set() }
  wrong.clear()
  response.redirect(303, '/host')
})
app.post('/host/start', staff, (request, response) => {
  if (current()) room.started = true
  response.redirect(303, '/host')
})
app.post('/host/end', staff, (request, response) => {
  room = undefined
  response.redirect(303, '/host')
})

// The wall. It gets a count of people, and never names.
app.get('/wall', staff, (request, response) =>
  response.send(html('Join the poll, projector', `<ubc-stage data-page="${stateOfWall()}">\n${wall()}\n</ubc-stage>`, 'wall.js')))
app.get('/wall.json', staff, (request, response) => response.json({ count: current()?.people.size ?? 0, page: stateOfWall() }))

// The address in the picture, such as /KMPT. It is last, so that no other page is read as a code.
app.get('/:code', (request, response, next) => {
  if (!/^[a-z]{4,6}$/i.test(request.params.code)) return next()
  // HEAD only looks, as a link preview can. It does not join, and it is not a guess.
  if (request.method === 'HEAD') return response.end()
  join(request, response, request.params.code)
})

// The error page of express shows folders of the server. This one shows no paths.
app.use((error, request, response, next) => {
  if (response.headersSent) return next(error)
  const status = error.status ?? 500
  if (status >= 500) console.error(error)
  response.status(status).send(html('This did not work', '<main class="join-large">\n  <h1>This did not work</h1>\n  <p><a href="/">Type the code on the wall</a></p>\n</main>'))
})

app.listen(process.env.PORT ?? 3000, () => console.log(`Presenter: ${new URL(`/host?key=${staffKey}`, ADDRESS)}`))
```

wall.js:

```js
// These words are for an app in English. Write your own in the two texts after the number.
// The wall. It shows how many have joined, and loads the page again when the presenter opens, starts or ends a class.
const stage = document.querySelector('ubc-stage')

async function ask() {
  const limit = new AbortController()
  const late = setTimeout(() => limit.abort(), 10_000) // a request with no answer must not stop the next one
  try {
    const answer = await fetch('/wall.json', { signal: limit.signal })
    // The sign-in ended, or the server started again. The page that loads then says so, in place of an old code.
    if (answer.status === 403) return location.reload()
    if (answer.ok) {
      const { count, page } = await answer.json()
      if (page !== stage.dataset.page) return location.reload()
      const shown = stage.querySelector('.join-count strong')
      if (shown) {
        shown.textContent = count
        shown.parentElement.replaceChildren(shown, count === 1 ? ' has joined' : ' have joined')
      }
    }
  } catch {
    // The connection is gone for a moment. Ask again.
  } finally {
    clearTimeout(late)
  }
  setTimeout(ask, 3000)
}
ask()
```

## What the server checks {#checks}

- A code has 4 letters, and can have 5 or 6. It has no `0`, `O`, `1`, `I` or `L`.
- Capital and small letters both work, and spaces do not count.
- The code is open. It ends when the presenter ends the class, or after 3 hours. Each app decides this time.
- One browser has 8 wrong codes in one minute. Then it waits, also with a right code.
- The browser sends its own id in a cookie. The server keeps only an id with the form of a UUID.
- A browser that blocks cookies is told to allow them. Each right code from it still adds one to the count.
- Only staff see the wall page, because it shows the code.
- Words from a person go through `escape` in HTML. Cookies are `HttpOnly` and `SameSite=Lax`.

### What the limit of guesses stops {#guesses}

The limit is for each browser, with a cookie. It is never for each network address, because a whole room can share one.

- It stops a person who guesses in a browser, and a page that sends again and again.
- It does not stop a script that throws the cookie away. Such a script can try every code.
- 4 letters give 279,841 codes. At 100 tries each second, half of them take 23 minutes.
- 6 letters give about 148 million codes, so the same search takes much longer.
- Such a script can also join many times, so the count on the wall can be wrong.
- A request with `HEAD`, as some link previews send, does not join. A request with `GET` does.
- A script with new cookies makes the server keep more in memory. This server has no limit on that.

A code is not a secret. Anyone who sees a photo of the wall has it. Do not give anything private for a code alone.

When it matters who joins, ask each person to sign in.

### What your app must add {#yours}

- Use your sign-in for the presenter. The printed link is only for this example.
- A public app needs a limit on requests in front of it, such as in a proxy. A whole room can share one network address.
- `SameSite=Lax` does not stop a form from another app on a related domain. Check where each presenter form comes from.
- The count on the wall changes by itself, with no Pause button. If that is a problem, leave out the count.

## Who sees what {#who}

| Who | What they see of joining |
|---|---|
| The person | That they joined. |
| Classmates | Nothing. |
| Staff | What the app needs. |
| The projector | A count, and never names. |

## What is not measured {#not-measured}

The distances here are worked out, not measured. No one has tried these pages with a real phone and a real projector.

The sum is for a picture 4 m wide on the wall, and an address as short as `poll.example.ca/KMPT`.

| Layout | Height of the picture | A phone can read it from about |
|---|---|---|
| `join-picture` | All of it | 21 m, or farther when the phone zooms |
| `join-both` | 57% | 12 m |
| `join-letters` | 33% | 7 m |
| `join-side` | 34% | 7 m |
| `join-corner` | About 20% | 4 m |
| `join-line` | About 15% | 3 m |

Try it in your room before a class. Scan from the back row and from the middle, with an iPhone and an Android phone.

In a large hall, tell people the address and the code, and keep them on the wall.
