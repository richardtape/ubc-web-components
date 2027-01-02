# Start here

Web components that make a class app look finished, and work for everyone. Three steps give a page that works on a phone, a laptop and a projector.

## 1. Install {#install}

Install the package: `npm install ubc-web-components`.

## 2. Serve {#serve}

Serve its files at `/ui`. This is for an Express server.

```
import { assetsDir } from 'ubc-web-components'

app.use('/ui', express.static(assetsDir))
```

`assetsDir` is the folder of the package that has `theme.css`, `ubc.js` and the script of each extra. [A server to copy](ubc-upload-build.md#example) serves it with Node alone.

## 3. Load {#load}

Put these two lines in the `head` of each page.

```html
<link rel="stylesheet" href="/ui/theme.css">
<script type="module" src="/ui/ubc.js"></script>
```

Keep `type="module"`. Without it, the browser stops the script, and no element works.

A page with maths, a molecule or a diagram needs one line more, for `content.css`. [The smallest example](ubc-formula-build.md#smallest) of maths shows it.

Now ordinary headings, buttons, forms and tables have the look, and the elements work. [A whole app](app.md) has every file of a small class poll.

[Example: A bar chart](examples/chart/smallest.html)

smallest.html:

```html
<ubc-chart>
  <table>
    <tr><th scope="row">Water vapour</th><td>12</td></tr>
    <tr><th scope="row">Carbon dioxide</th><td>9</td></tr>
    <tr><th scope="row">Methane</th><td>2</td></tr>
  </table>
</ubc-chart>
```

## For an agent {#agent}

Give it [SKILL.md](../SKILL.md) from the package. It has the rules, and names the other guides.

Each page here has a copy as Markdown, for an agent that reads text. [llms.txt](llms.txt) names each copy.

## What is new, and what is checked {#changes}

[Changes](changes.md) says what each release changed, and what a version number means.

[Accessibility](accessibility.md) says what was checked for each element, and in which version. [Accessibility in your app](accessibility-app.md) lists what your app must do itself.

## Which element {#elements}

- **[App frame](ubc-app.md) `ubc-app`**: The frame around your pages.
- **[Projector page](ubc-stage.md) `ubc-stage`**: A page for a projector.
- **[Table](ubc-table.md) `ubc-table`**: A table that people can sort, search and read on a phone.
- **[Choice](ubc-choice.md) `ubc-choice`**: A question that a person answers with a choice: one answer, more than one, or a rating.
- **[Writing](ubc-writing.md) `ubc-writing`**: An answer in the words of the person.
- **[Cards](ubc-cards.md) `ubc-cards`**: What people wrote, as a list of cards.
- **[Bar chart](ubc-chart.md) `ubc-chart`**: Bars that compare how many people gave each answer.
- **[Conversation](ubc-chat.md) `ubc-chat`**: A conversation with an AI, between people, or both.
- **[Citation](ubc-cite.md) `ubc-cite`**: The number after a sentence that has a source.
- **[Diagrams](ubc-diagram.md) `ubc-diagram`**: Draws a diagram that is written in Mermaid.
- **[Flashcards](ubc-flashcards.md) `ubc-flashcards`**: A deck of cards that a person turns: first the question, and then the answer.
- **[Maths and chemical equations](ubc-formula.md) `ubc-formula`**: Shows maths and chemical equations that are written in LaTeX.
- **[Actions menu](ubc-menu.md) `ubc-menu`**: A button that opens a short list of actions about one thing, such as a file, a post or a booking.
- **[Message](ubc-message.md) `ubc-message`**: What the page says to a person: it is saved, it failed, or there is nothing here yet.
- **[Molecules](ubc-molecule.md) `ubc-molecule`**: Draws a molecule from SMILES, a line of text that says which atoms join.
- **[Notes on a text](ubc-notes.md) `ubc-notes`**: Notes that belong to exact words of a text, such as the comments of a reader on an essay.
- **[Long list](ubc-pick.md) `ubc-pick`**: A person chooses one or several from a long list, such as people, courses or learning objectives.
- **[Plot](ubc-plot.md) `ubc-plot`**: Draws numbers as a line, a scatter, a histogram or a box plot.
- **[AI text](ubc-prose.md) `ubc-prose`**: Long text that an AI or a person wrote in Markdown, made safe to show.
- **[Question](ubc-question.md) `ubc-question`**: More than a choice: put in order, match, fill the blank, or write a number with its unit.
- **[Spoken answer](ubc-record.md) `ubc-record`**: A spoken answer: a student records, listens, records again, and sends it with your form.
- **[Sources](ubc-sources.md) `ubc-sources`**: What your app says about a text from an AI: its sources, what you checked, and that a long text was cut.
- **[Dictation](ubc-speak.md) `ubc-speak`**: A button in the box of ubc-writing: a person speaks, and your app writes the words down.
- **[Timer](ubc-timer.md) `ubc-timer`**: A clock for a class activity or a quiz, with the same rules for everyone.
- **[Chat message](ubc-turn.md) `ubc-turn`**: One message of a conversation, with the name of its writer.
- **[File upload](ubc-upload.md) `ubc-upload`**: Takes files from people, also from a phone with a bad connection.

[Conversations](chat.md) has every file of a chat with an AI. [Safe text](safe-text.md) says how to show what an AI or a student wrote.

### Parts of a class app {#parts}

Some jobs need a setting of an element, and some HTML around it. Each has a page of its own.

- [Join code](join.md): a room joins from phones, with a picture to scan and a code to type.
- [Times to book](times.md): students choose a time for office hours or a presentation.
- [A quiz and its server](question-server.md): a server to copy, which shuffles, checks and marks questions, also in an exam with an end.
- [Steps](steps.md): where a person is in a task of several pages, such as an application.

For other things, use ordinary HTML. [Buttons, forms, tables and dialogs](look.md#html) already have the look.

## Elements with a script of their own {#extras}

An extra is an element with a script of its own. Write its tag, and `ubc.js` loads that script. For an AI agent, the folder `guide/` of the package has one short file for each element.

- Serve the whole folder, because each script is in it.
- The script comes a moment after `ubc.js`. On a page that always has the element, ask for it early, in the `<head>`: `<link rel="modulepreload" href="/ui/chart.js">`. Give it the same ending as `ubc.js`, such as `chart.js?v=2`.
- Set its data and add listeners at any time. The element keeps them until its script is there.
- Before you call a method, write `await customElements.whenDefined('…')`, with the tag. If the script does not load, that line waits for ever.
- When a tag is in the shadow root of an element of your own, load the script yourself: `<script type="module" src="/ui/chart.js"></script>`. `ubc.js` does not look there.
- After an update, a browser can still have the old `ubc.js`. Then only the words inside a new extra show. Load the page again.
- To make an update sure, change the address: `ubc.js?v=2`. The scripts of the extras get the same ending.

## Your own colours {#colours}

One value gives an app the colours of your department. [Your own colours](themes.md) tells how, and shows four themes to copy.

## Give data to an element {#data}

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

## Types {#types}

For TypeScript, import a type by its name from the package, such as `import type { ChartRow } from 'ubc-web-components'`. Then `document.querySelector('ubc-chart')` has the right type too.

## What you get {#promises}

- There is no framework, and nothing to build.
- Each page works on a phone, on a laptop and on a projector, in light and in dark.
- Each page works with a keyboard. We made each part for a screen reader too, but no person has tried it with a real one yet. [Accessibility](accessibility.md) says what we tested, and what your app must do.
- The words and the forms work when the script does not load.
- Nothing comes from another site. The strict policy `default-src 'self'` allows all of it.

## Limits of this version {#limits}

- The words that an element adds are in English, such as “Sign out” and “No answers yet”. They say so with `lang="en"`. Your own words can be in any language.
- The elements need a current Chrome, Edge, Firefox or Safari. Safari also works in the two versions before it.
