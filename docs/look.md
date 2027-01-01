# The look

Named values give the look to every element and to ordinary HTML. Change one value, and everything that uses it changes.

## Change the look {#change}

1. Write a stylesheet of your own, such as `own.css`.
2. Set the values in `:root`.
3. Load your stylesheet after `theme.css`.
4. Check the colours: `npx ubc-check-theme own.css`.

own.css:

```css
/* Load this after theme.css. The first value gives all of the colours, in light and in dark. The second one is the corners. */
:root {
  --ubc-color-brand: #00703c;
  --ubc-radius: 0.75rem;
}
```

The check needs `playwright-core`. [Your own colours](themes.md) shows a page with these values, and has each step of the check.

Do not copy or edit `theme.css`. Your rules always win over it, because all of its rules are in the layer `ubc`.

Do not write a colour in your own rules. Write a named value, such as `var(--ubc-color-action)`. Then light and dark both work.

## The inside of an element {#inside}

**Never style the inside of an element. Set its `--ubc-` values.**

An element draws its own parts, with care for keyboards, phones and large text. A rule of yours on them can undo that.

This happened: an app wrote `display: flex` on `fieldset label`. The rule reached the labels of a rating, and moved its numbers out of place.

- To change how an element looks, set a value from its page, such as `--ubc-choice-radius`.
- To lay out your own labels, give them a class, and style the class.
- When no value does what you need, use a part. The page of the element lists its parts.

## Light and dark {#dark}

A page follows the light or dark setting of the computer. A colour can have two parts: `light-dark(the light colour, the dark colour)`.

- Write `color-scheme: light` in `:root` for a page that is always light.
- Write `<ubc-stage scheme="dark">` for a dark projector page. A stage is light without it.

## Ordinary HTML {#html}

These already have the look, with no class and no element of ours: headings, links, buttons, inputs, tables and dialogs. [Long text](#text) has it too.

- `<button>` is the main button. Use one on a page.
- `<button class="quiet">` is for each other thing to press.
- `<button class="danger">` is for what a person cannot undo.
- Put an input inside its `<label>`, or after it.
- Write `<p class="ubc-error">` below an input with a wrong answer. [Problems](steps.md#problems) has an example.
- Write `<div class="table-scroll" role="region" aria-label="Grades" tabindex="0">` around a table that is wider than a phone.

### A form, a table and a dialog

[Example: A form, a table and a dialog](examples/theme/index.html)

index.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Book an office hour</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main>
    <h1>Book an office hour with Dr. Lee</h1>
    <p>Each visit is 15 minutes, in person or online. Bring one question that you tried to answer. You can also <a href="#visits">change a visit that you booked</a>.</p>

    <form>
      <h2>Your visit</h2>
      <label>Your name <input type="text" name="name" autocomplete="name" required></label>
      <label>Day
        <select name="day">
          <option>Tuesday, January 12</option>
          <option>Thursday, January 14</option>
        </select>
      </label>
      <fieldset>
        <legend>How do you want to meet?</legend>
        <label><input type="radio" name="how" value="person" checked> In person, in room 214</label>
        <label><input type="radio" name="how" value="online"> Online</label>
      </fieldset>
      <label>What is your question? <textarea name="question" placeholder="I do not understand why the feedback is positive"></textarea></label>
      <label>How sure are you about this topic? Left is not sure, right is very sure. <input type="range" name="sure" min="1" max="5" value="2"></label>
      <fieldset>
        <legend>Before the visit</legend>
        <label><input type="checkbox" name="remind" checked> Send me a reminder the day before</label>
      </fieldset>
      <button>Book this visit</button>
      <button type="reset" class="quiet">Clear the form</button>
    </form>

    <h2 id="visits">Visits you booked</h2>
    <div class="table-scroll" role="region" aria-label="Visits you booked" tabindex="0">
      <table>
        <caption>Two visits this term</caption>
        <thead>
          <tr><th scope="col">Day</th><th scope="col">Time</th><th scope="col">Place</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">January 5</th><td>10:15</td><td>Room 214</td></tr>
          <tr><th scope="row">January 7</th><td>14:30</td><td>Online</td></tr>
        </tbody>
      </table>
    </div>

    <h2>Work from your group</h2>
    <div class="table-scroll" role="region" aria-label="Work from your group" tabindex="0">
      <table>
        <thead>
          <tr><th scope="col">Student</th><th scope="col">Submitted</th><th scope="col">Assignment</th><th scope="col">Grade</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Priya Raman</th><td>December 4</td><td>Climate feedback report</td><td>86</td></tr>
          <tr><th scope="row">Tomas Eklund</th><td>December 5</td><td>Greenhouse gas survey</td><td>79</td></tr>
        </tbody>
      </table>
    </div>

    <h3>If you cannot come</h3>
    <p>Cancel at least one hour before. Someone else can then take the time.</p>
    <button type="button" class="danger" command="show-modal" commandfor="cancel">Cancel a visit</button>

    <dialog id="cancel" aria-labelledby="cancel-title">
      <h2 id="cancel-title">Cancel your visit on January 7?</h2>
      <p>The time becomes free for other students.</p>
      <form method="dialog">
        <button class="danger">Cancel the visit</button>
        <button class="quiet" autofocus>Keep the visit</button>
      </form>
    </dialog>
  </main>
</body>
</html>
```

## Long text {#text}

Lists, quotations, code, pictures and small headings also have the look. Write ordinary HTML. The text needs no class around it.

- Write `<aside class="callout">` for something to notice. Start it with a few words in `<strong>` that say what it is.
- Write `<aside class="callout warn">` when it needs care. The words must say so, because a colour alone does not.
- Put a picture or a quotation in a `<figure>` to give it a `<figcaption>`.
- A list with a class, or in a `<nav>`, is yours: it has no space between its items. When your rule makes a row of another list, add `li { margin: 0 }`.
- When your rule gives `<pre>` a background, give it a `color` too.
- A picture with a width and a height keeps its own shape. To cut it to a square, set `block-size` and `object-fit` in your rule.
- Long lines in `<pre>` go to a new line. They do not scroll.
- For a page that is only for reading, make the words larger and the lines shorter. The example does it with named values.

### A weekly reading

[Example: A weekly reading](examples/prose/reading.html)

reading.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Why ice matters, Climate and society</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="page.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main>
    <h1>Why ice matters</h1>
    <p>Reading for week 3. It takes about ten minutes.</p>

    <p>Ice is bright, and the sea is dark. That one difference is a large part of why the Arctic warms faster than the rest of the planet. This week we follow the sunlight: where it lands, how much of it goes back to space, and what happens when the ice that sent it back is gone.</p>
    <p>You need two ideas from last week, the energy balance and the greenhouse effect. If either one feels unsure, <a href="#words">start with the words at the end</a>.</p>

    <aside class="callout">
      <p><strong>Before class</strong></p>
      <p>Bring one question that this reading did not answer. We start with those.</p>
    </aside>

    <h2>Bright ice, dark water</h2>
    <p>The share of sunlight that a surface reflects is its <strong>albedo</strong>. A perfect mirror has an albedo of 1. Fresh snow comes close to 0.9. The open sea is near 0.06, so it takes in almost all of the light that reaches it.</p>

    <figure>
      <img src="ice.svg" width="720" height="360" alt="Two equal beams of sunlight. One lands on snow and most of it goes back up. The other lands on open sea and only a thin line goes back.">
      <figcaption>The same sunlight on two surfaces. Each arrow is as wide as its share of the light.</figcaption>
    </figure>

    <p>So when sea ice melts, the surface does not change a little. It changes from one of the brightest on Earth to one of the darkest.</p>

    <div class="table-scroll" role="region" aria-label="How much light each surface reflects" tabindex="0">
      <table>
        <caption>Typical values. The height of the sun changes them too.</caption>
        <thead>
          <tr><th scope="col">Surface</th><th scope="col">Albedo</th><th scope="col">Light it reflects</th><th scope="col">What makes it darker</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Fresh snow</th><td>0.8 to 0.9</td><td>Most</td><td>Age, melting, dust and soot</td></tr>
          <tr><th scope="row">Bare sea ice</th><td>0.5 to 0.7</td><td>More than half</td><td>Ponds of meltwater</td></tr>
          <tr><th scope="row">Desert sand</th><td>0.4</td><td>Less than half</td><td>Rain</td></tr>
          <tr><th scope="row">Conifer forest</th><td>0.1</td><td>Little</td><td>It is dark already</td></tr>
          <tr><th scope="row">Open sea</th><td>0.06</td><td>Very little</td><td>It is dark already</td></tr>
        </tbody>
      </table>
    </div>

    <h2>The loop</h2>
    <p>A <strong>feedback</strong> is a change that comes back to its own cause. Ice gives us the clearest example:</p>
    <ol>
      <li>The air warms, and some sea ice melts.</li>
      <li>Dark water takes the place of bright ice.</li>
      <li>The water takes in more sunlight, and warms.</li>
      <li>Warm water melts more ice, so we are back at the start.</li>
    </ol>
    <p>We call this a positive feedback. <mark>Positive does not mean good. It means that the loop makes the first change larger.</mark> A negative feedback makes the first change smaller.</p>

    <h3>Other loops to know</h3>
    <ul>
      <li>Loops that make warming larger
        <ul>
          <li>Water vapour. Warm air can hold more of it, and it is a greenhouse gas.</li>
          <li>Frozen ground. When it thaws, microbes break down old plants, and that lets out two gases:
            <ul>
              <li>carbon dioxide, where the ground is dry</li>
              <li>methane, where it is wet</li>
            </ul>
          </li>
        </ul>
      </li>
      <li>Loops that make warming smaller
        <ul>
          <li>Heat to space. A warmer planet gives off more heat. This is the loop that keeps the climate stable.</li>
        </ul>
      </li>
    </ul>

    <h3>An old idea, well said</h3>
    <p>The physicist John Tyndall measured how water vapour holds heat in the 1860s. He wanted his readers to feel what it does for them every night:</p>
    <figure>
      <blockquote>Aqueous vapour is a blanket, more necessary to the vegetable life of England than clothing is to man. Remove for a single summer-night the aqueous vapour from the air which overspreads this country, and you would assuredly destroy every plant capable of being destroyed by a freezing temperature.</blockquote>
      <figcaption>John Tyndall, <cite>Heat Considered as a Mode of Motion</cite></figcaption>
    </figure>
    <p>When he writes <q>vegetable life</q>, he means all plants, and not only the ones that we eat.</p>

    <hr>

    <h2>Try it yourself</h2>
    <p>About 30% of all sunlight goes back to space, so the albedo of the whole Earth is 0.30. This short program finds the temperature that balances the rest. It leaves out the greenhouse effect.</p>
    <pre><code>sunlight = 1361   # watts per square metre
sigma = 5.67e-8   # the Stefan-Boltzmann constant

def temperature(albedo):
    absorbed = sunlight * (1 - albedo) / 4
    return (absorbed / sigma) ** 0.25

print(round(temperature(0.30), 1), "kelvin now, and", round(temperature(0.29), 1), "kelvin if the Earth were a little darker")</code></pre>
    <p>Paste it into a notebook and press <kbd>Shift</kbd> + <kbd>Enter</kbd>. Then change <code>0.29</code> to a value of your own. A change of only 0.01 in <code>albedo</code> moves the answer by almost one degree.</p>

    <aside class="callout warn">
      <p><strong>Take care with this number</strong></p>
      <p>The program says 254.6 kelvin, or about −19 °C. The real average is near 15 °C. The greenhouse effect makes the difference, so do not use this result as the temperature of the ground.</p>
    </aside>

    <h3>Questions for Thursday</h3>
    <p>We talk about these on <del>Tuesday</del> Thursday. The room is the same.</p>
    <h4>Question 1. Does melting sea ice raise the sea?</h4>
    <p>Say yes or no, and give your reason in two sentences.</p>
    <h5>A hint</h5>
    <p>Put an ice cube in a glass and fill the glass to the top. Watch what happens as the ice melts.</p>
    <h6>Still not sure?</h6>
    <p>Think about where the ice is before it melts. Floating ice already pushes water aside. Ice on land does not.</p>
    <h4>Question 2. Why is the effect small in winter?</h4>
    <p>Look again at the first step of the loop, and at what the Arctic does not have in December.</p>

    <h2 id="words">Words to know</h2>
    <dl>
      <dt>Albedo</dt>
      <dd>The share of sunlight that a surface reflects, from 0 to 1.</dd>
      <dt>Energy balance</dt>
      <dd>The state in which a planet gives off as much energy as it takes in. Its temperature then stays the same.</dd>
      <dt>Greenhouse effect</dt>
      <dd>Gases in the air take in heat from the ground and send part of it back. So the ground is warmer than sunlight alone would make it.</dd>
      <dt>Feedback</dt>
      <dd>A change that comes back to its own cause, and makes it larger or smaller.</dd>
    </dl>
  </main>
</body>
</html>
```

page.css:

```css
/* A page that is only for reading: one column in the middle, larger words, and more space between the lines.
   A line of 32em has about 68 letters. */
:root {
  --ubc-text-s: 1rem;
  --ubc-text-m: 1.125rem;
  --ubc-text-l: 1.625rem;
  --ubc-line-height: 1.6;
  --ubc-prose-width: 32em;
  --ubc-page-width: 32em;
}
```

### Comments on an assignment

[Example: Comments on an assignment](examples/prose/feedback.html)

feedback.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Comments on your first draft, Climate and society</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="page.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main>
    <h1>Comments on your first draft</h1>
    <p>For Mei Tanaka, from Dr. Lee. Assignment 1, <cite>Explain one feedback to a friend</cite>.</p>

    <p>Mei, this is a clear draft with a real idea in it. You chose the ice feedback, and you explain it with the frozen lake behind your grandmother’s house. I could see it. Keep that lake.</p>
    <p>The main thing to change is the order. Your best sentence is on the second page, and your reader needs it on the first.</p>

    <aside class="callout">
      <p><strong>What to do next</strong></p>
      <p>Change the three things below and send the second draft by Friday, January 29. You do not need to start again.</p>
    </aside>

    <h2>What works</h2>
    <ul>
      <li><strong>The example is yours.</strong> A friend who has never seen the Arctic can still picture dark water beside white ice.</li>
      <li><strong>You explain the word before you use it.</strong> Albedo arrives after the lake, when I already know why I need it.</li>
      <li><strong>You say what you left out.</strong> One honest line about clouds makes me trust the rest.</li>
    </ul>

    <h2>Three things to change</h2>

    <h3>Start with the loop</h3>
    <p>This is from your second page:</p>
    <blockquote>
      <p>The lake does not only melt because it is warm. It gets warm because it is melting.</p>
    </blockquote>
    <p>That is the whole assignment in two sentences. Move it to the top. Then use the lake to show that it is true.</p>

    <h3>Check what “positive” means</h3>
    <p>On page 3 you write that a positive feedback is <q>good news for the climate</q>. In everyday words that makes sense, but here <mark>positive means only that the change gets larger</mark>. A small edit is enough:</p>
    <blockquote>
      <p>This is a positive feedback, <del>so it is good news for the climate</del> which means that a little melting leads to more.</p>
    </blockquote>

    <h3>Show where the number comes from</h3>
    <p>You say that open water takes in <q>over 90%</q> of the sunlight. That is right, and a reader will want to check it. Do these in order:</p>
    <ol>
      <li>Find the number in the reading for week 3, or in a source of your own.</li>
      <li>Put the author and the year after the sentence, like this: <code>(Author, year)</code>.</li>
      <li>Add the full source to your list at the end.</li>
    </ol>

    <aside class="callout warn">
      <p><strong>One source is missing</strong></p>
      <p>The graph on page 2 has no source. Add one, or take the graph out. I cannot give a final grade to a draft with a picture that is not credited.</p>
    </aside>

    <h2>Where the draft is now</h2>
    <dl>
      <dt>The idea: strong</dt>
      <dd>The loop is correct, and it is complete.</dd>
      <dt>The explanation: nearly there</dt>
      <dd>It will be strong when the loop comes first.</dd>
      <dt>The sources: needs work</dt>
      <dd>Two numbers and one graph need a source.</dd>
    </dl>
    <p>If a comment here is not clear, come to my office hour on Tuesday at 14:00. Bring the draft, and we can move the paragraphs together.</p>
  </main>
</body>
</html>
```

page.css:

```css
/* A page that is only for reading: one column in the middle, larger words, and more space between the lines.
   A line of 32em has about 68 letters. */
:root {
  --ubc-text-s: 1rem;
  --ubc-text-m: 1.125rem;
  --ubc-text-l: 1.625rem;
  --ubc-line-height: 1.6;
  --ubc-prose-width: 32em;
  --ubc-page-width: 32em;
}
```

## Tables {#tables}

### Ordinary tables with their own look

[Example: Ordinary tables with their own look](examples/theme/tables.html)

tables.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tables</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="tables.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <main>
    <h1>Tables</h1>
    <p>Every table has striped rows. The first row and the first column can each look different. Three tables here change the default look with a few named values in <a href="tables.css">tables.css</a>.</p>

    <h2>The default, with both headings</h2>
    <p>A strong line is below the first row. The words in the first column are heavier than the words beside them.</p>
    <table>
      <caption>Your quizzes this term</caption>
      <thead>
        <tr><th scope="col">Quiz</th><th scope="col">Sent</th><th scope="col">Grade</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Energy balance</th><td>January 9</td><td>5 of 6</td></tr>
        <tr><th scope="row">Greenhouse gases</th><td>January 16</td><td>4 of 6</td></tr>
        <tr><th scope="row">Climate feedbacks</th><td>January 23</td><td>6 of 6</td></tr>
        <tr><th scope="row">Ice and oceans</th><td>January 30</td><td>5 of 6</td></tr>
        <tr><th scope="row">Carbon budgets</th><td>Not sent</td><td><a href="#long">Send it late</a></td></tr>
      </tbody>
    </table>

    <h2>A first row only</h2>
    <p>Use this when no cell is the name of its row. The first cells are ordinary cells, so they get no heading style.</p>
    <table>
      <caption>Questions from Tuesday’s lecture</caption>
      <thead>
        <tr><th scope="col">Question</th><th scope="col">Votes</th></tr>
      </thead>
      <tbody>
        <tr><td>Why does water vapour make warming stronger?</td><td>14</td></tr>
        <tr><td>Does a warmer ocean take up less carbon dioxide?</td><td>9</td></tr>
        <tr><td>How do we know the temperature 800,000 years ago?</td><td>7</td></tr>
        <tr><td>Is the 1.5 degree limit an average of many years?</td><td>3</td></tr>
      </tbody>
    </table>

    <h2>A first column only</h2>
    <p>Use this for facts about one thing. There is no first row of headings.</p>
    <table>
      <caption>Your field trip</caption>
      <tbody>
        <tr><th scope="row">Place</th><td>Lynn Canyon, north entrance</td></tr>
        <tr><th scope="row">Day</th><td>Saturday, February 7</td></tr>
        <tr><th scope="row">Bus</th><td>Leaves the bus loop at 8:15 and returns at 15:30</td></tr>
        <tr><th scope="row">Bring</th><td>Rain jacket, boots, lunch and your field notebook</td></tr>
      </tbody>
    </table>

    <h2>A strong first row and a tinted first column</h2>
    <p>Each heading has its own background and words. The corner belongs to the first row.</p>
    <table class="strong-headings">
      <caption>Tutorial rooms</caption>
      <thead>
        <tr><th scope="col">Section</th><th scope="col">Tuesday</th><th scope="col">Thursday</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">101</th><td>Room 214, 10:00</td><td>Room 214, 10:00</td></tr>
        <tr><th scope="row">102</th><td>Room 118, 13:00</td><td>Online, 13:00</td></tr>
        <tr><th scope="row">103</th><td>Room 305, 15:30</td><td>Room 305, 15:30</td></tr>
        <tr><th scope="row">104</th><td>Online, 17:00</td><td>Room 118, 17:00</td></tr>
      </tbody>
    </table>

    <h2>A line beside the first column, and no stripes</h2>
    <p>One value removes the stripes. One value draws the line.</p>
    <table class="line-beside">
      <caption>How sure the class is, from 1 to 5</caption>
      <thead>
        <tr><th scope="col">Topic</th><th scope="col">Before</th><th scope="col">After</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Energy balance</th><td>2.4</td><td>4.1</td></tr>
        <tr><th scope="row">Feedbacks</th><td>1.8</td><td>3.6</td></tr>
        <tr><th scope="row">Carbon budgets</th><td>2.1</td><td>3.2</td></tr>
      </tbody>
    </table>

    <h2>A quiet table, with thin lines and no stripes</h2>
    <p>The rows have thin lines, the words have regular weight, and the table starts at the edge of the text.</p>
    <table class="quiet-lines">
      <caption>Office hours</caption>
      <thead>
        <tr><th scope="col">Person</th><th scope="col">Day</th><th scope="col">Place</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Dr. Lee</th><td>Tuesday, 14:00</td><td>Room 214</td></tr>
        <tr><th scope="row">Ravi Menon</th><td>Wednesday, 11:00</td><td>Online</td></tr>
        <tr><th scope="row">Clara Dubois</th><td>Friday, 9:30</td><td>Room 118</td></tr>
      </tbody>
    </table>

    <h2 id="long">A long table that scrolls in its own box</h2>
    <p>On a small screen, scroll the table sideways. The page itself does not move.</p>
    <div class="table-scroll" role="region" aria-label="Quiz grades of each student" tabindex="0">
      <table>
        <caption>Quiz grades, out of 6</caption>
        <thead>
          <tr><th scope="col">Student</th><th scope="col">Program</th><th scope="col">Section</th><th scope="col">Week 1</th><th scope="col">Week 2</th><th scope="col">Week 3</th><th scope="col">Week 4</th><th scope="col">Week 5</th><th scope="col">Week 6</th><th scope="col">Average</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row"><a href="#long">Priya Raman</a></th><td>Geography</td><td>101</td><td>4</td><td>5</td><td>3</td><td>6</td><td>6</td><td>4</td><td>78%</td></tr>
          <tr><th scope="row"><a href="#long">Tomas Eklund</a></th><td>Earth science</td><td>102</td><td>3</td><td>3</td><td>6</td><td>5</td><td>3</td><td>4</td><td>67%</td></tr>
          <tr><th scope="row"><a href="#long">Mei Tanaka</a></th><td>Earth science</td><td>103</td><td>5</td><td>4</td><td>3</td><td>5</td><td>4</td><td>3</td><td>67%</td></tr>
          <tr><th scope="row"><a href="#long">Daniel Osei</a></th><td>Geography</td><td>101</td><td>5</td><td>4</td><td>4</td><td>5</td><td>5</td><td>5</td><td>78%</td></tr>
          <tr><th scope="row"><a href="#long">Sofia Marques</a></th><td>Earth science</td><td>102</td><td>5</td><td>6</td><td>4</td><td>4</td><td>4</td><td>6</td><td>81%</td></tr>
          <tr><th scope="row"><a href="#long">Liam Fraser</a></th><td>Biology</td><td>103</td><td>3</td><td>5</td><td>3</td><td>5</td><td>5</td><td>4</td><td>69%</td></tr>
          <tr><th scope="row"><a href="#long">Amira Haddad</a></th><td>Earth science</td><td>101</td><td>6</td><td>5</td><td>6</td><td>6</td><td>4</td><td>4</td><td>86%</td></tr>
          <tr><th scope="row"><a href="#long">Noah Tremblay</a></th><td>Biology</td><td>102</td><td>5</td><td>3</td><td>3</td><td>3</td><td>6</td><td>5</td><td>69%</td></tr>
          <tr><th scope="row"><a href="#long">Ines Castillo</a></th><td>Biology</td><td>103</td><td>5</td><td>4</td><td>4</td><td>3</td><td>6</td><td>4</td><td>72%</td></tr>
          <tr><th scope="row"><a href="#long">Jonah Weiss</a></th><td>Earth science</td><td>101</td><td>5</td><td>4</td><td>5</td><td>6</td><td>5</td><td>4</td><td>81%</td></tr>
          <tr><th scope="row"><a href="#long">Leila Farahani</a></th><td>Earth science</td><td>102</td><td>3</td><td>3</td><td>4</td><td>5</td><td>4</td><td>3</td><td>61%</td></tr>
          <tr><th scope="row"><a href="#long">Owen Clarke</a></th><td>Geography</td><td>103</td><td>4</td><td>5</td><td>6</td><td>3</td><td>3</td><td>5</td><td>72%</td></tr>
          <tr><th scope="row"><a href="#long">Grace Mbeki</a></th><td>Forestry</td><td>101</td><td>5</td><td>5</td><td>3</td><td>5</td><td>5</td><td>5</td><td>78%</td></tr>
          <tr><th scope="row"><a href="#long">Hugo Lindqvist</a></th><td>Forestry</td><td>102</td><td>6</td><td>3</td><td>5</td><td>4</td><td>6</td><td>5</td><td>81%</td></tr>
          <tr><th scope="row"><a href="#long">Anika Sharma</a></th><td>Geography</td><td>103</td><td>5</td><td>6</td><td>4</td><td>5</td><td>3</td><td>5</td><td>78%</td></tr>
          <tr><th scope="row"><a href="#long">Marcus Bell</a></th><td>Biology</td><td>101</td><td>6</td><td>4</td><td>5</td><td>5</td><td>5</td><td>3</td><td>78%</td></tr>
          <tr><th scope="row"><a href="#long">Yuna Park</a></th><td>Geography</td><td>102</td><td>4</td><td>6</td><td>4</td><td>3</td><td>3</td><td>3</td><td>64%</td></tr>
          <tr><th scope="row"><a href="#long">Elena Petrova</a></th><td>Geography</td><td>103</td><td>4</td><td>4</td><td>3</td><td>6</td><td>4</td><td>5</td><td>72%</td></tr>
          <tr><th scope="row"><a href="#long">Caleb Whitford</a></th><td>Forestry</td><td>101</td><td>3</td><td>5</td><td>6</td><td>4</td><td>6</td><td>4</td><td>78%</td></tr>
          <tr><th scope="row"><a href="#long">Zara Hussain</a></th><td>Biology</td><td>102</td><td>6</td><td>6</td><td>6</td><td>3</td><td>4</td><td>6</td><td>86%</td></tr>
        </tbody>
        <tfoot>
          <tr><th scope="row">Class average</th><td>All</td><td>All</td><td>4.6</td><td>4.5</td><td>4.3</td><td>4.5</td><td>4.5</td><td>4.3</td><td>75%</td></tr>
        </tfoot>
      </table>
    </div>
  </main>
</body>
</html>
```

tables.css:

```css
/* Three tables with a look of their own. Only named values change.
   To change every table of an app, set the values on :root. */
.strong-headings {
  --ubc-table-first-row-background: light-dark(#002145, #2b5a8e);
  --ubc-table-first-row-text: #ffffff;
  --ubc-table-first-row-line-width: 0px;
  --ubc-table-first-column-background: light-dark(#cfdff2, #163f6b);
}

.line-beside {
  --ubc-table-stripe: transparent;
  --ubc-table-first-column-line-width: 2px;
}

/* Direction B: white, regular weight, thin lines. */
.quiet-lines {
  --ubc-table-stripe: transparent;
  --ubc-table-line: var(--ubc-color-line);
  --ubc-table-inset: 0px;
  --ubc-table-first-row-weight: 500;
  --ubc-table-first-row-line-width: 1px;
  --ubc-table-first-column-weight: 400;
}
```

tables.css:

```css
/* Three tables with a look of their own. Only named values change.
   To change every table of an app, set the values on :root. */
.strong-headings {
  --ubc-table-first-row-background: light-dark(#002145, #2b5a8e);
  --ubc-table-first-row-text: #ffffff;
  --ubc-table-first-row-line-width: 0px;
  --ubc-table-first-column-background: light-dark(#cfdff2, #163f6b);
}

.line-beside {
  --ubc-table-stripe: transparent;
  --ubc-table-first-column-line-width: 2px;
}

/* Direction B: white, regular weight, thin lines. */
.quiet-lines {
  --ubc-table-stripe: transparent;
  --ubc-table-line: var(--ubc-color-line);
  --ubc-table-inset: 0px;
  --ubc-table-first-row-weight: 500;
  --ubc-table-first-row-line-width: 1px;
  --ubc-table-first-column-weight: 400;
}
```

## Three layers of values {#layers}

An element reads its own value first. When you did not set it, the element reads a shared value, and then a base value. So start with the base values.

The file [`theme-values.txt`](../dist/theme-values.txt) has the same lists as plain text. It is beside `theme.css` in the package.

### Base values {#base}

A change to one of these changes the whole page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-color-brand` | The colour of a department: the page, words, lines, controls, links and bars follow it. | `#0055b7` |
| `--ubc-color-good` | What is right or saved. | `light-dark(#0b6b3a, #7fdba6)` |
| `--ubc-color-warn` | What needs care. | `light-dark(#8a4b00, #ffca6b)` |
| `--ubc-color-bad` | What failed, and a danger button. | `light-dark(#b3261e, #ffb0a8)` |
| `--ubc-font` | The typeface of everything. | `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` |
| `--ubc-text-s` | Small words, such as a count. | `0.875rem` |
| `--ubc-text-m` | Ordinary words. | `1rem` |
| `--ubc-text-l` | H2, and a question. | `1.375rem` |
| `--ubc-text-xl` | H1. | `clamp(2rem, 1.675rem + 1.33vw, 2.875rem)` |
| `--ubc-text-stage` | The question on a projector. | `max(2.5rem, 1rem + min(4.4vw, 7.8vh))` |
| `--ubc-space-1` | Between a label and its input. | `0.25rem` |
| `--ubc-space-2` | Between two buttons. | `0.5rem` |
| `--ubc-space-3` | Between two paragraphs. | `1rem` |
| `--ubc-space-4` | Between two parts of a page. | `1.5rem` |
| `--ubc-space-5` | Above h2. | `2.5rem` |
| `--ubc-space-6` | At the end of the page. | `4rem` |
| `--ubc-radius` | The corners of controls and surfaces. | `0.25rem` |
| `--ubc-color-page` | The background of the page. We make it from `--ubc-color-brand`. | `light-dark(#ffffff, #002145)` |
| `--ubc-color-surface` | A quiet area on the page. We make it from `--ubc-color-brand`. | `light-dark(#e6edf5, #0c3059)` |
| `--ubc-color-text` | Words, and the background of the header on a light page. We make it from `--ubc-color-brand`. | `light-dark(#002145, #ffffff)` |
| `--ubc-color-muted` | Words that matter less. We make it from `--ubc-color-brand`. | `light-dark(#47586e, #b9cbe0)` |
| `--ubc-color-line` | A line between things, never the only sign of a control. We make it from `--ubc-color-brand`. | `light-dark(#c5d1df, #2f5078)` |
| `--ubc-color-control` | The edge of an input. We make it from `--ubc-color-brand`. | `light-dark(#5f7690, #8aa5c4)` |
| `--ubc-color-action` | Things to press, and links. We make it from `--ubc-color-brand`. | `light-dark(#0055b7, #8cc2ff)` |
| `--ubc-color-on-action` | Words on action, and on bad. We make it from `--ubc-color-brand`. | `light-dark(#ffffff, #002145)` |
| `--ubc-color-focus` | The ring around the thing that has the focus. | `var(--ubc-color-action)` |

### Shared values {#shared}

A change to one of these changes one kind of part, such as each heading or each control.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-page-width` | The widest that the content of a plain page becomes. | `64rem` |
| `--ubc-line-height` | The space between the lines of ordinary words, as a part of their size. | `1.5` |
| `--ubc-heading-width` | The widest that h1 becomes before it goes to a new line. | `24ch` |
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-heading-letter-spacing` | The letter spacing of h1. | `-0.028em` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-prose-width` | The widest that a line of text becomes: a paragraph, an item of a list, a quotation or code. | `68ch` |
| `--ubc-code-font` | The typeface of code and of keys. | `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` |
| `--ubc-code-background` | The background of a block of code, in \<pre>. Its words are --ubc-color-text. Code in a line has no background. | `var(--ubc-color-surface)` |
| `--ubc-quote-edge` | The line beside a quotation. | `var(--ubc-color-line)` |
| `--ubc-callout-background` | The background of a callout. | `var(--ubc-color-surface)` |
| `--ubc-callout-edge` | The thick line at the start of a callout. With class="callout warn" it is always --ubc-color-warn. | `var(--ubc-color-action)` |
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |
| `--ubc-surface-padding` | The space inside a dialog or a surface. | `var(--ubc-space-4)` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |
| `--ubc-table-stripe` | The background of every second row of a table. Use transparent for no stripes. | `var(--ubc-color-surface)` |
| `--ubc-table-cell-padding` | The space above and below the words of a cell. On a stage it follows the size of the words. | `0.75rem` |
| `--ubc-table-line` | The thin line below each row. | `transparent` |
| `--ubc-table-inset` | The space between the words and the two sides of a table. Use 0px when a table has no stripes. Write the unit: 0px, not 0. In a box that scrolls it is at least 6px. | `min(0.75em, 2vw)` |
| `--ubc-table-first-row-background` | The background of the first row, when its cells are headings. The corner is a part of the first row. | `transparent` |
| `--ubc-table-first-row-text` | The words, links and quiet buttons in the first row. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-weight` | The weight of the words in the first row. | `800` |
| `--ubc-table-first-row-line` | The line below the first row. With more than one row of headings, it is below the last one. | `var(--ubc-color-text)` |
| `--ubc-table-first-row-line-width` | The thickness of that line. | `max(2px, 0.06em)` |
| `--ubc-table-first-column-background` | The background of the first column, when its cells are headings. A stripe shows through it. | `transparent` |
| `--ubc-table-first-column-text` | The words, links and quiet buttons in the first column. | `var(--ubc-color-text)` |
| `--ubc-table-first-column-weight` | The weight of the words in the first column. | `650` |
| `--ubc-table-first-column-line-width` | The thickness of a line beside the first column. The line has the colour of the words there. | `0px` |
| `--ubc-table-scrolled-line` | The line beside the names of the rows, while other columns of ubc-table are under them. | `var(--ubc-color-control)` |
| `--ubc-answers-line` | The line between two answers of a list with the class "answers", and above and below the list. | `var(--ubc-color-line)` |
| `--ubc-answers-question-width` | The width of the questions, when the list has room for them beside the answers. | `12rem` |
| `--ubc-steps-line` | The line of each other step. | `var(--ubc-color-line)` |
| `--ubc-steps-done-line` | The line of a step with a link, and of each step before the current one. The layouts "sentence" and "place" do not use it. | `var(--ubc-color-text)` |
| `--ubc-steps-current-line` | The line of the current step. | `var(--ubc-color-text)` |
| `--ubc-steps-line-width` | The thickness of the line of a step. The layouts "sentence" and "place" use half of it. Write the unit. | `2px` |
| `--ubc-steps-current-line-width` | The thickness of the line of the current step. Keep it thicker than the others, because colour alone is not a sign. Write the unit. | `6px` |
| `--ubc-steps-side-width` | The width of the column of steps in the layout "side". | `15rem` |
| `--ubc-steps-side-gap` | The space between that column and the page. | `var(--ubc-space-6)` |

### Values of one element {#element}

A change to one of these changes one kind of element. The page of each element has them too.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-header-background` | The header of ubc-app. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-header-text` | The words, links and focus ring in the header. The links of the phone's menu have it too, but not in the menu "full". | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-header-height` | The least height of the header. On a phone the default is 3.5rem. The header grows when its words need more. | `4rem` |
| `--ubc-bar-background` | The app's own thing in the header, with bar-look="filled" or "block". | `var(--ubc-header-text, light-dark(var(--ubc-color-page), var(--ubc-color-text)))` |
| `--ubc-bar-text` | The words and the focus ring of that thing. | `var(--ubc-header-background, light-dark(var(--ubc-color-text), var(--ubc-color-surface)))` |
| `--ubc-side-width` | The width of the column of ubc-app layout="side". | `16rem` |
| `--ubc-side-background` | The background of the column. | `var(--ubc-color-surface)` |
| `--ubc-side-text` | The words, links and focus ring in the column. | `var(--ubc-color-text)` |
| `--ubc-side-edge` | The thin line between the column and the content. | `transparent` |
| `--ubc-side-current-background` | The link to this page, in the column and in a list of links in the aside. | `var(--ubc-color-text)` |
| `--ubc-side-current-text` | The words of that link. | `var(--ubc-color-page)` |
| `--ubc-side-current-edge` | The thick line at the start of that link. | `var(--ubc-side-current-background, var(--ubc-color-text))` |
| `--ubc-aside-width` | The width of the aside of ubc-app. | `18rem` |
| `--ubc-footer-background` | The footer of ubc-app. | `var(--ubc-color-page)` |
| `--ubc-footer-text` | The words, links and focus ring in the footer. | `var(--ubc-color-muted)` |
| `--ubc-footer-edge` | The thin line above the footer. | `var(--ubc-color-line)` |
| `--ubc-band-background` | The background of a band: a part of the content with data-ubc-band. Set the words with it. | `var(--ubc-color-surface)` |
| `--ubc-band-text` | The words, headings, links, quiet buttons and focus ring in a band. | `var(--ubc-color-text)` |
| `--ubc-band-padding` | The space above and below the content of a band. | `2.5rem` |
| `--ubc-band-inset` | The space at the two sides of data-ubc-band="wide". With 0px, a picture touches both edges. Write the unit. | `1.25rem` |
| `--ubc-stage-columns` | The columns of ubc-stage. One column puts the question above its answers. Two put it beside them. | `minmax(0, 1fr)` |
| `--ubc-stage-padding` | The space around the page of ubc-stage. In a small window it is always 1.5rem 1.25rem 0. | `4.5vh 4vw 0` |
| `--ubc-stage-gap` | The space between the question and its answers: first when it is above them, then when it is beside them. | `3.5vh 5vw` |
| `--ubc-stage-title-background` | A band behind the question, from the top of the window to 2.5vh below the words. Use it with one column, and with a gap of 4vh or more. | `transparent` |
| `--ubc-stage-title-text` | The words of the question. | `var(--ubc-color-text)` |
| `--ubc-stage-note-text` | The smaller line below the question. | `var(--ubc-color-muted)` |
| `--ubc-stage-side-width` | The width of the column at the side of ubc-stage, as a part of the window. With a clock in it, the column is 33% until you set this. | `23%` |
| `--ubc-stage-side-background` | The background of that column. | `var(--ubc-color-surface)` |
| `--ubc-stage-aside-align` | Where the parts of the line at the bottom are. Use start to put them together. | `space-between` |
| `--ubc-join-panel-background` | The panel behind the words of join-picture, on ubc-stage. | `light-dark(var(--ubc-color-text), var(--ubc-color-page))` |
| `--ubc-join-panel-text` | The words on that panel. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-join-code-text` | The large code of join-letters, on ubc-stage. | `light-dark(var(--ubc-color-action), var(--ubc-color-text))` |
| `--ubc-join-line-background` | The band of join-line, the code at the bottom of a question. It reaches the edges of the window. | `light-dark(var(--ubc-color-text), var(--ubc-color-surface))` |
| `--ubc-join-line-text` | The words on that band. | `light-dark(var(--ubc-color-page), var(--ubc-color-text))` |
| `--ubc-chart-bar` | The drawn part of a bar. It has the hue of the action colour, at a brightness that words are easy to read on. In xyz-d65, y is that brightness, so every hue is safe. | `light-dark(color(from oklch(from var(--ubc-color-action) 0.65 min(c * 0.85, 0.145) h) xyz-d65 calc(x * 0.2723 / y) 0.2723 calc(z * 0.2723 / y)), color(from oklch(from var(--ubc-color-action) 0.55 min(c * 1.5, 0.156) h) xyz-d65 calc(x * 0.164 / y) 0.164 calc(z * 0.164 / y)))` |
| `--ubc-chart-track` | The full length behind a bar. | `var(--ubc-color-page)` |
| `--ubc-chart-edge` | The thin edge of the track. | `var(--ubc-color-line)` |
| `--ubc-chart-bar-size` | The thickness of a bar, measured from the bottom of its row. 100% is a full band behind the words. | `100%` |
| `--ubc-chart-bar-room` | The height below the words that is kept for the bar. Make it more than the size to put a line below the words. | `0px` |
| `--ubc-chart-bar-radius` | The corners of the drawn part. | `0px` |
| `--ubc-chart-row-height` | The least height of a row. | `3rem` |
| `--ubc-chart-gap` | The space between two rows. | `max(0.3em, 0.5rem)` |
| `--ubc-chart-radius` | The corners of the track. | `var(--ubc-radius)` |
| `--ubc-chart-words-align` | Where the words are in a row that is taller than them. Use end for a line below the words. | `center` |
| `--ubc-chart-words-inset` | The space between the words and each end of the track. | `max(0.8em, 1rem)` |
| `--ubc-chart-label-weight` | The weight of a label. | `650` |
| `--ubc-chart-count-weight` | The weight of a number. | `800` |
| `--ubc-timer-size` | The size of the figures of ubc-timer, and of "Time is up". With the look clock, the large figures on a page are 4.8 times this. A sentence on a page is a little smaller than this. On a stage this does nothing: a clock and a line follow the window, and a sentence follows the size of the words there. | `1.875rem` |
| `--ubc-timer-weight` | The weight of the figures, as a number. In the last minute it is 100 more. The large figures of the look clock are lighter until then. On a stage this does nothing for a clock. | `750` |
| `--ubc-timer-background` | The background of the strip. With the look clock on a page it is the colour of the header, until you set this. A clock on a stage takes its colours from the theme. | `var(--ubc-color-page)` |
| `--ubc-timer-text` | The figures, the words, the button and the focus ring in the strip. With the look clock on a page they are light, until you set this. | `var(--ubc-color-text)` |
| `--ubc-timer-line` | The line that is as long as the time that is left. | `var(--ubc-color-action)` |
| `--ubc-timer-line-size` | The thickness of that line. On a stage it follows the window. In the last minute it is 1.5 times this. Use 0px for no line. Write the unit. | `0.5rem` |
| `--ubc-choice-background` | The background of a choice. In layout="sheet" the fallback is transparent. | `var(--ubc-color-surface)` |
| `--ubc-choice-edge` | The edge of a choice. | `var(--ubc-control-edge, var(--ubc-color-control))` |
| `--ubc-choice-edge-width` | Its thickness. Four values set each side: 0 0 1px 0 is a line below. In layout="sheet" the fallback is 0px. | `var(--ubc-control-edge-width, 2px)` |
| `--ubc-choice-radius` | The corners of a choice. In layout="sheet" the fallback is 0px. | `var(--ubc-control-radius, var(--ubc-radius))` |
| `--ubc-choice-chosen-background` | The background of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-text` | The words of the chosen choice. | `var(--ubc-color-on-action)` |
| `--ubc-choice-chosen-edge` | The edge of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-edge-width` | The thickness of that edge. In layout="sheet" the fallback is var(--ubc-choice-edge-width, 0px). | `var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))` |
| `--ubc-cards-column` | The least width of a column of ubc-cards. 100% always gives one column. | `17em` |
| `--ubc-cards-weight` | The weight of what people wrote. | `600` |
| `--ubc-cards-line` | The line above each card. | `var(--ubc-color-line)` |
| `--ubc-cards-background` | The background of each card. | `transparent` |
| `--ubc-cards-padding` | The space between the words of a card and its two sides. Write the unit. | `0px` |
| `--ubc-cards-radius` | The corners of a card. | `0px` |
| `--ubc-cards-gap` | The space between two cards: first above, then beside. | `0px 2em` |
| `--ubc-chat-width` | The widest that ubc-chat becomes. Without it, that is 60rem, 46rem for "round" and 64rem for "facing". | `var(--_chat-width, 60rem)` |
| `--ubc-chat-height` | The least height of ubc-chat with a box, so that the box is at the bottom of the window. Use 0px when it is one part of a page. Write the unit. | `calc(100dvh - 6.5rem)` |
| `--ubc-chat-bar-background` | The background of the bar with the box. Words of the page are on it. | `var(--ubc-color-page)` |
| `--ubc-turn-me-background` | The background of the messages of the person who looks at the page. Without it, that is a shade of --ubc-color-action for "round". | `var(--_turn-me, var(--ubc-color-surface))` |
| `--ubc-cite-text` | The number in a source mark. | `var(--ubc-color-action)` |
| `--ubc-cite-edge` | The edge of a source mark. Keep it 3 to 1 on the page. | `var(--ubc-color-control)` |
| `--ubc-message-background` | The background of ubc-message. The kind "failed" has the page colour and an edge. The kind "empty" has no box. | `var(--ubc-color-surface)` |
| `--ubc-message-padding` | The space inside it. | `var(--ubc-space-3)` |
| `--ubc-choice-padding` | The space between the edge of a choice and its words, at both ends of the line. A tile is small, so layout="tiles" uses a quarter of it, and layout="sheet" three quarters. Write the unit: 0px, not 0. | `1rem` |
| `--ubc-choice-gap` | The space between two choices. In layout="tiles" the space is 0.8 of it. In layout="sheet" the fallback is 0px. | `0.625rem` |
| `--ubc-choice-weight` | The weight of the words of a choice. | `600` |
| `--ubc-choice-chosen-weight` | The weight of the words of the chosen choice. | `var(--ubc-choice-weight, 600)` |
| `--ubc-upload-width` | The widest that ubc-upload becomes. layout="sheets" takes all the width. | `46rem` |
| `--ubc-upload-line` | The thin lines above and below each file. | `var(--ubc-color-line)` |
| `--ubc-upload-name-weight` | The weight of the name of a file. | `650` |
| `--ubc-plot-1` | The first colour of ubc-plot. Keep each of the four 3 to 1 on the page. | `var(--ubc-color-action)` |
| `--ubc-plot-2` | The second colour of ubc-plot. | `light-dark(#d4580a, #e76624)` |
| `--ubc-plot-3` | The third colour of ubc-plot. | `light-dark(#00a088, #00a888)` |
| `--ubc-plot-4` | The fourth colour of ubc-plot. | `light-dark(#8a3ffc, #c77dff)` |
| `--ubc-plot-bar` | The bars of a histogram and the boxes of a box plot. | `var(--ubc-plot-1, var(--ubc-color-action))` |
| `--ubc-plot-grid` | The thin lines behind the marks. | `var(--ubc-color-line)` |
| `--ubc-plot-line-width` | The thickness of a line. It follows the size of the words. | `calc(1.5px + 0.07em)` |
| `--ubc-plot-point-size` | The width of a point. It follows the size of the words. | `0.6em` |

### Values to read, and not to set {#given}

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-stage-size` | Read only. The size of the words in the content of ubc-stage. Outside a stage it has no value, so the fallback applies. | `var(--ubc-text-m)` |
| `--ubc-band-room` | Read only. The width of the page of ubc-app, from edge to edge. A band uses it. | `100%` |
| `--ubc-bar-line` | Read only. It is 0 when the app's thing is on the second line of a phone's bar. Then it has no thin line before it. | `1` |
| `--ubc-table-name-size` | Read only. The greatest width of the names of the rows in ubc-table with the attribute wide. | `none` |
| `--ubc-timer-room` | Read only. The height at the top of the page that the strip of ubc-timer covers, and a little more. The page keeps it free for what gets the focus. | `auto` |
| `--ubc-table-box-size` | Read only. The width of the box that a table scrolls in, for its caption. | `100%` |
