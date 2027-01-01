# UBC Web Components

Web components for class apps at a university: a live poll, a weekly quiz, office-hour bookings, results on a projector. They make each page look finished and work for everyone.

- The elements improve ordinary HTML. The words and the forms work when the script does not load.
- One stylesheet gives the look to the elements, and to ordinary headings, forms, buttons and tables.
- There is no framework, no dependency and nothing to build.
- Each page works on a phone, a laptop and a projector, in light and dark, and with a keyboard.

The documentation is in `docs/`. Its first page, [docs/index.html](docs/index.html), lists every element and the parts of a class app, and `docs/examples/` has the files of each example. An AI agent starts with [SKILL.md](SKILL.md), and [GUIDE.md](GUIDE.md) has a section for each element. [EXTRAS.md](EXTRAS.md) has the extras: elements that few pages need.

Maths, molecules and diagrams are in a second package, `ubc-web-components-content`.

## Install and serve

1. Install the package.

```sh
npm install ubc-web-components
```

2. Serve its files at `/ui`. This is an Express server:

```js
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

3. Put the stylesheet and the script in the `head` of each page, as the example does. Keep `type="module"`: without it, no element works.

## An example

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Results, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>Which gas has the largest effect?</h1>
    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>12</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
        <tr><th scope="row">Methane</th><td>2</td></tr>
      </table>
    </ubc-chart>
  </ubc-app>
</body>
</html>
```

This page shows three bars, with a number on each. To change them, a script sets `rows` on the `ubc-chart` element.

## The elements

| Element | What it is |
|---|---|
| [ubc-app](docs/ubc-app.html) | The frame around your pages |
| [ubc-stage](docs/ubc-stage.html) | A page for a projector |
| [ubc-table](docs/ubc-table.html) | A table that people can sort, search and read on a phone |
| [ubc-choice](docs/ubc-choice.html) | A question that a person answers with a choice |
| [ubc-writing](docs/ubc-writing.html) | An answer in the words of the person |

These have a script of their own. `ubc.js` loads it only on a page that has the element.

| Element | What it is |
|---|---|
| [ubc-chart](docs/ubc-chart.html) | Bars that compare how many people gave each answer |
| [ubc-cards](docs/ubc-cards.html) | What people wrote, as a list of cards |
| [ubc-message](docs/ubc-message.html) | What the page says: it is saved, it failed, or there is nothing yet |
| [ubc-chat](docs/ubc-chat.html), [ubc-turn](docs/ubc-turn.html) | A conversation with an AI, between people, or both |
| [ubc-prose](docs/ubc-prose.html), [ubc-sources](docs/ubc-sources.html), [ubc-cite](docs/ubc-cite.html) | Text of an AI or a student, shown safely, with its sources |
| [ubc-upload](docs/ubc-upload.html) | Files that people hand in, also over a bad connection |
| [ubc-timer](docs/ubc-timer.html) | A fair clock for an activity or a quiz |
| [ubc-question](docs/ubc-question.html) | A question to put in order, match, fill in, or answer with a number |
| [ubc-record](docs/ubc-record.html) | A spoken answer that a student records and sends |
| [ubc-speak](docs/ubc-speak.html) | A microphone in `ubc-writing`: a person speaks, and the words come into the box |
| [ubc-notes](docs/ubc-notes.html) | Notes on exact words of a text |
| [ubc-plot](docs/ubc-plot.html) | A line, scatter, histogram or box plot, with its numbers as a table |
| [ubc-pick](docs/ubc-pick.html) | A search in a long list, to choose one or several |
| [ubc-flashcards](docs/ubc-flashcards.html) | Cards with a question and an answer, which a person turns |
| [ubc-menu](docs/ubc-menu.html) | A button that opens the actions of one thing, such as a file |

[Times to book](docs/times.html), [a join code](docs/join.html) and [steps](docs/steps.html) need only a setting or ordinary HTML.

## Read the documentation

The pages use the elements, so they need a web server. Any server of files is enough:

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory node_modules/ubc-web-components
```

Then open `http://127.0.0.1:8000/docs/`. The file `custom-elements.json` has the same reference for editors and other tools.

## Change the look

Add your own stylesheet after `theme.css`, and set named values in it. One value, `--ubc-color-brand`, gives the colours of a department.

```css
/* Load this after theme.css. The first value gives all of the colours, in light and in dark. The second one is the corners. */
:root {
  --ubc-color-brand: #00703c;
  --ubc-radius: 0.75rem;
}
```

Then check the colours. The check needs `playwright-core`, and Chrome or Edge.

```sh
npm install --save-dev playwright-core
npx ubc-check-theme own.css
```

[Your own colours](docs/themes.html) has the steps, and four example themes to copy.

## Accessibility

We test against WCAG 2.2 A and AA, and we do not claim conformance. No person has tried the elements with a real screen reader yet. [Accessibility](docs/accessibility.html) says what we tested, what we did not test, and what your app must do.

## Browsers

Current Chrome, Edge, Firefox and Safari, and the two versions of Safari before it. The words that the elements add are in English in this version.

## Make an element

Your faculty can make an extra component. In the repository, `CREATING.md` has the steps.

## Not an official site

The look uses the colours of UBC. It has no logo, because a class app must not say that it is an official UBC site.

## Licence

MIT. The copyright holder is The University of British Columbia, Learning Technology Innovation Centre. See [LICENSE](LICENSE).
