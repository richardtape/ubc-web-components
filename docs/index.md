# Web components for class apps

These elements make a class app look finished, and work for everyone. An app needs one stylesheet, one script and ordinary HTML.

### A projector page

[Example: A projector page](examples/stage/light.html)

light.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, projector</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-stage>
    <h1 slot="title">Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p slot="title">10 answers so far</p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <p slot="aside">Join at <strong>poll.example.ca</strong></p>
    <p slot="aside">Code <code>KMPT</code></p>
  </ubc-stage>
</body>
</html>
```

## Install and serve

1. Install the package: `npm install ubc-web-components`.
2. Serve its files at `/ui`. This is for an Express server.

```
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

3. Put these two lines in the `head` of each page.

```html
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
```

Keep `type="module"`. Without it, the browser stops the script, and no element works.

Now ordinary headings, buttons, forms and tables have the look, and the elements work. [A whole app](app.md) has every file of a small class poll.

## Which element

- **[ubc-app](ubc-app.md)**: The frame around your pages.
- **[ubc-stage](ubc-stage.md)**: A page for a projector.
- **[ubc-chart](ubc-chart.md)**: Bars that compare how many people gave each answer.
- **[ubc-cards](ubc-cards.md)**: What people wrote, as a list of cards.
- **[ubc-table](ubc-table.md)**: A table that people can sort, search and read on a phone.
- **[ubc-message](ubc-message.md)**: What the page says to a person: it is saved, it failed, or there is nothing here yet.
- **[ubc-choice](ubc-choice.md)**: A question that a person answers with a choice: one answer, more than one, or a rating.
- **[ubc-writing](ubc-writing.md)**: An answer in the words of the person.
- **[ubc-chat](ubc-chat.md)**: A conversation with an AI, between people, or both.
- **[ubc-cite](ubc-cite.md)**: The number after a sentence that has a source.
- **[ubc-menu](ubc-menu.md)**: A button that opens a short list of actions about one thing, such as a file, a post or a booking.
- **[ubc-notes](ubc-notes.md)**: Notes that belong to exact words of a text, such as the comments of a reader on an essay.
- **[ubc-pick](ubc-pick.md)**: A person chooses one or several from a long list, such as people, courses or learning objectives.
- **[ubc-plot](ubc-plot.md)**: Draws numbers as a line, a scatter, a histogram or a box plot.
- **[ubc-prose](ubc-prose.md)**: Long text that an AI or a person wrote in Markdown, made safe to show.
- **[ubc-question](ubc-question.md)**: More than a choice: put in order, match, fill the blank, or write a number with its unit.
- **[ubc-record](ubc-record.md)**: A spoken answer: a student records, listens, records again, and sends it with your form.
- **[ubc-sources](ubc-sources.md)**: What your app says about a text from an AI: its sources, what you checked, and that a long text was cut.
- **[ubc-speak](ubc-speak.md)**: A button in the box of ubc-writing: a person speaks, and your app writes the words down.
- **[ubc-timer](ubc-timer.md)**: A clock for a class activity or a quiz, with the same rules for everyone.
- **[ubc-turn](ubc-turn.md)**: One message of a conversation, with the name of its writer.
- **[ubc-upload](ubc-upload.md)**: Takes files from people, also from a phone with a bad connection.

[Conversations](chat.md) has every file of a chat with an AI. [Safe text](safe-text.md) says how to show what an AI or a student wrote.

### Parts of a class app

Some jobs need a setting of an element, and some HTML around it. Each has a page of its own.

- [Join code](join.md): a room joins from phones, with a picture to scan and a code to type.
- [Times to book](times.md): students choose a time for office hours or a presentation.
- [A quiz and its server](question-server.md): a server to copy, which shuffles, checks and marks questions, also in an exam with an end.
- [Steps](steps.md): where a person is in a task of several pages, such as an application.
- [Maths and chemical equations](formula.md): a page shows LaTeX as real maths. It needs a second package.
- [Molecules](molecule.md): a page draws a molecule from SMILES, and says it in words. It needs the same second package.
- [Diagrams](diagrams.md): a flowchart, a sequence, states, classes or a database, drawn from text, with the same facts in words.

For other things, use ordinary HTML. [Buttons, forms, tables and dialogs](look.md#html) already have the look.

## Elements that few pages need

An extra is an element with a script of its own. Write its tag, and `ubc.js` loads that script. The guide for AI agents, `EXTRAS.md`, lists the extras of this version.

- [ubc-chat](ubc-chat.md): a conversation with an AI, between people, or both.
- [ubc-prose](ubc-prose.md): the text of an AI or a student, shown safely, with its sources.
- [ubc-upload](ubc-upload.md): people hand in files, also over a bad connection.
- [ubc-timer](ubc-timer.md): a fair clock for an activity or a quiz.
- [ubc-question](ubc-question.md): put in order, match, fill the blank, or a number with its unit.
- [ubc-record](ubc-record.md): a student records an answer, listens to it, and sends it with a form.
- [ubc-menu](ubc-menu.md): a button that opens the actions of one thing, such as a file. It asks before Delete.
- [ubc-notes](ubc-notes.md): notes on exact words of a text, such as the comments of a reader on an essay.
- [ubc-pick](ubc-pick.md): people choose one or several from a long list, such as courses or people.
- [ubc-plot](ubc-plot.md): a line, scatter, histogram or box plot of your numbers, with the numbers as a table.
- [ubc-speak](ubc-speak.md): a person speaks, and the words come into the box of `ubc-writing`.

- Serve the whole folder, because each script is in it.
- Set its data and add listeners at any time. The element keeps them until its script is there.
- Before you call a method, write `await customElements.whenDefined('…')`, with the tag. If the script does not load, that line waits for ever.
- When a tag is in the shadow root of an element of your own, load the script yourself. `ubc.js` does not look there.
- After an update, a browser can still have the old `ubc.js`. Then only the words inside a new extra show. Load the page again.
- To make an update sure, change the address: `ubc.js?v=2`. The scripts of the extras get the same ending.

## Your own colours

One value gives an app the colours of your department. [Your own colours](themes.md) tells how, and shows four themes to copy.

## Give data to an element

A setting, such as `unit`, is an attribute in the HTML. In a script, it is also a property: `chart.unit = 'votes'`. The setting `sign-in` is the property `signIn`.

Data is a property only, and a script sets it. The names are not the same for each element:

- `ubc-chart` has `rows`: a list of `{ label, count }`.
- `ubc-cards` has `items`: a list of `{ id, text, by, lang, hidden }`.
- `ubc-table` has `columns` and `rows`.
- `ubc-chat` has `turns`: a list of `{ id, from, by, text, lang, state, sources }`.
- `ubc-notes` has `notes`: a list of `{ id, quote, before, after, at, by, kind, text, lang }`.
- `ubc-plot` has `data`: `{ series: [{ name, points }] }`, or `values` in place of `points`.

smallest.js:

```js
// In your app, this list comes from your server.
document.querySelector('ubc-cards').items = [
  { id: 'a1', text: 'Dark roads and roofs hold the heat.', by: 'Priya' },
  { id: 'a2', text: 'There are fewer trees.' },
]
```

When the data changes, set the whole list again. The element changes only what is new, and people keep their place. Do not change the old list. The element has its own copy.

The elements show data as words, never as HTML. HTML that your server writes is different: [your server must escape](app.md#escape) the words of people.

## Types

For TypeScript, import a type by its name from the package, such as `import type { ChartRow } from 'ubc-web-components'`. Then `document.querySelector('ubc-chart')` has the right type too.

## What you get

- There is no framework, and nothing to build.
- Each page works on a phone, on a laptop and on a projector, in light and in dark.
- Each page works with a keyboard. We made each part for a screen reader too, but no person has tried it with a real one yet. [Accessibility](accessibility.md) says what we tested, and what your app must do.
- The words and the forms work when the script does not load.
- Nothing comes from another site. The strict policy `default-src 'self'` allows all of it.

## Changes, and a copy for agents

[Changes](changes.md) says what each release changed, and what a version number means.

Each page has a copy as Markdown, for an agent that reads text. [llms.txt](llms.txt) names each copy.

## Limits of this version

- The words that an element adds are in English, such as “Sign out” and “No answers yet”. They say so with `lang="en"`. Your own words can be in any language.
- The elements need a current Chrome, Edge, Firefox or Safari. Safari also works in the two versions before it.
