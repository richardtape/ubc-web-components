# App frame: build with it `ubc-app`

## The smallest example {#smallest}

### A page with a name

[Example: A page with a name](examples/app/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Course notes</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Course notes">
    <h1>Week 3: Climate feedbacks</h1>
    <p>Read section 3.2 before the tutorial on Tuesday.</p>
  </ubc-app>
</body>
</html>
```

Write `ubc-app` around the content of the page, and give it the `name` of the app.

## Layouts {#layouts}

`layout` says where the links are. The parts below are the other things that a frame can have, and a page with no frame.

### Links at the top or at the side {#layout}

- Leave out `layout` for an app with a few pages. The links are in the header.
- Write `layout="side"` for a course site with many pages, or with links in groups. The links are in a column.
- For a page that asks a student one question, write no links. The question is then the only thing to do.

On a phone, both layouts put the links behind the Menu button. [On a phone](#phone) says more.

A group is one element with a heading and its links: `<div slot="nav"><h2>…</h2><ul>…</ul></div>`.

### A course site with links at the side and a footer

[Example: A course site with links at the side and a footer](examples/app/course.html)

[course.html](code/app/course.html.txt): the whole file, 2,367 characters.

### Something of your app in the bar {#bar}

Put `slot="bar"` on one short thing of your app: words, a link or a button. A join code, a count or a state is a good one.

- Put one thing there, and keep it short.
- Do not put there what a person can regret pressing by accident, such as “End session”. Put that in the content.
- A narrow phone has little room there. Use a few characters, and say in the content what they mean.

Write `bar-place` to choose where it is on a laptop. On a phone, it is always between the name and Menu.

- `name`, the default: beside the name. Use it for words about the app or the class.
- `person`: at the right, before the person. Use it for words about what the person does now.
- `end`: last in the bar. Use it for what a person must find at once.

Write `bar-look` to choose how much it stands out.

- `plain`, the default: words after a thin line. Use it for quiet facts.
- `filled`: a rounded shape. Use it for what changes while the person is on the page.
- `block`: a solid block as high as the bar. Use it for what a whole room must read, such as a join code.

A filled shape or a block has the two colours of the header, the other way round. To change them, set `--ubc-bar-background` and `--ubc-bar-text` together.

### A count in a filled shape, before the person

[Example: A count in a filled shape, before the person](examples/app/bar.html)

bar.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Question 2, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html" bar-place="person" bar-look="filled">
    <span slot="bar">2 of 5</span>
    <a slot="nav" href="bar.html">Live now</a>
    <a slot="nav" href="bar.html?page=past">Past sessions</a>

    <h1>What would help you most this week?</h1>
    <p>This is question 2 of 5. Choose one answer. You can change it until the presenter closes the question.</p>

    <form action="bar.html">
      <ubc-choice name="help" required>
        <fieldset>
          <legend>Your answer</legend>
          <label><input type="radio" name="help" value="examples"> More worked examples</label>
          <label><input type="radio" name="help" value="pace"> A slower pace</label>
          <label><input type="radio" name="help" value="groups"> Smaller lab groups</label>
        </fieldset>
      </ubc-choice>
      <button>Send my answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

### The menu on a phone {#menu}

Write `menu` to choose how the menu of a phone opens. All three close with Escape, and after a person follows a link.

- `over`, the default: it opens over the page, with the person last. Use it for most apps.
- `push`: it moves the page down, with the person first and the links in two columns. Use it for many links with short names.
- `full`: it fills the screen, with the whole name, large links and “You are here”. The person stays at the bottom. Use it for apps that people use on phones.

The button of `push` says how many links there are. A link with a long word has a line of its own.

`menu` changes only the menu of a phone. On a laptop, many links open a list from the Menu button.

### Twelve links in a menu that moves the page down

[Example: Twelve links in a menu that moves the page down](examples/app/menus.html)

menus.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live now, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html" menu="push">
    <a slot="nav" href="menus.html">Live now</a>
    <a slot="nav" href="menus.html?page=sessions">Sessions</a>
    <a slot="nav" href="menus.html?page=past">Past sessions</a>
    <a slot="nav" href="menus.html?page=question-sets">Question sets</a>
    <a slot="nav" href="menus.html?page=students">Students</a>
    <a slot="nav" href="menus.html?page=groups">Groups</a>
    <a slot="nav" href="menus.html?page=grades">Grades</a>
    <a slot="nav" href="menus.html?page=reports">Reports</a>
    <a slot="nav" href="menus.html?page=messages">Messages</a>
    <a slot="nav" href="menus.html?page=files">Files</a>
    <a slot="nav" href="menus.html?page=settings">Settings</a>
    <a slot="nav" href="menus.html?page=help">Help</a>

    <h1>Live now</h1>
    <p>Question 2 of 5 is open in Climate and society. 63 of 104 people have answered.</p>
    <p><button>Show the answers</button></p>

    <h2>Later today</h2>
    <ul>
      <li>Ocean currents at 13:00, with 4 questions</li>
      <li>The tutorial review at 15:30, with 6 questions</li>
    </ul>
  </ubc-app>
</body>
</html>
```

### On a phone {#phone}

The bar of a phone is one line: the name, your thing and Menu. The links, the person, and “Sign in” or “Sign out” are in the menu.

- A window under 30rem, which is 480 px at the usual text size, always has this bar.
- A window from 30rem to 48rem has it when the parts of the bar do not fit on one line.
- With `layout="side"` and links, a window under 48rem has it when there is no room for the column.
- Larger text counts, so a person who makes text large can get this bar in a wider window.

A long name is cut when there is a Menu, and the open menu then starts with the full name. `full` always starts with it. A screen reader always says the full name.

With no links and nobody signed in, there is no Menu, and “Sign in” is in the bar. A signed-in person with no links has a Menu, with the name and “Sign out”.

When your thing is so wide that little room is left for the name, it goes to a second line. The console then warns.

The bar scrolls away with the page. Its least height is `--ubc-header-height`: 4rem, and 3.5rem for the bar of a phone.

On a phone, your links in the header take its colour, whatever your stylesheet says about links. Set `--ubc-header-text` to change it. If one link has its own background, set this value on that link, and not only `color`. Else its words can be white on white on a phone. The menu `full` has the colours of the page.

To change your own thing on a phone only, write `ubc-app:state(phone) > [slot="bar"]` in your stylesheet.

### Parts that run from edge to edge {#bands}

A band is a part of your content whose colour reaches both edges. There are two kinds, and a page can have both.

- `data-ubc-band`: the words stay in the column. Use it for a title, or to set one part of a page apart.
- `data-ubc-band="wide"`: the content uses the full width too. Use it for a wide table, a chart or a picture.

Without a change, a band has the quiet colour of the page. To change it, set `--ubc-band-background` and `--ubc-band-text` together, on a class of your own.

Choose two colours that are easy to read together, in light and in dark. Headings, words and links in the band have the colour of the words. `check-theme` reports a value on a class as not checked, so look at those colours yourself.

```
.deep {
--ubc-band-background: #0b4f46;
--ubc-band-text: #ffffff;
}
```

- `--ubc-band-padding` is the space above and below. `--ubc-band-inset` is the space at the sides of a wide band.
- Put a band directly in the content, or in your own `main`. In another part, such as a form or a grid, it is a plain box.
- Do not make your own `main` a grid or a row with bands side by side: one band covers the other. Put them in a part inside it.
- Your own `margin` on a band moves it only up and down. You cannot make a band narrower or centre it: put your own box inside it.
- With `layout="side"`, a band goes from the links to the edge of the window.
- With an aside, a band stays inside the content.
- Our elements, tables, steps and answers have the colour of the page behind them, also in a band.
- Maths in a line of text has the colour of your words there. Do not colour it with `\color`: those colours are for the page.
- A band that is first touches the header. A band that is last touches the footer, or the end of the content.
- On a phone, a band still reaches both edges.

### A home page with two bands and no links

[Example: A home page with two bands and no links](examples/app/bands.html)

[bands.html](code/app/bands.html.txt): the whole file, 2,680 characters.

[bands.css](code/app/bands.css.txt): the whole file, 2,224 characters.

### A presenter page with a block in the bar, a wide band and a full-screen menu

[Example: A presenter page with a block in the bar, a wide band and a full-screen menu](examples/app/run.html)

[run.html](code/app/run.html.txt): the whole file, 2,771 characters.

[bands.css](code/app/bands.css.txt): the whole file, 2,224 characters.

### Things beside the content {#aside}

Put `slot="aside"` on what helps with the page, but is not the main thing. When there is little room, it goes below the content.

- Do not put the main button in the aside. On a phone, the person sees it last.
- Write `<code class="join-code">KMPT</code>` in the aside for a large code that students type to join.
- Write `<nav slot="aside" aria-label="Questions">` for a list of links in the aside.
- Write `aside-name` to give the aside a better name than “Details” for a screen reader.

### A presenter with a join code and a list of questions

[Example: A presenter with a join code and a list of questions](examples/app/presenter.html)

presenter.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Live poll, the presenter’s page</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html" aside-name="This class">
    <a slot="nav" href="presenter.html">This class</a>
    <a slot="nav" href="presenter.html?page=question-sets">Question sets</a>
    <a slot="nav" href="presenter.html?page=reports">Reports</a>

    <h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1>
    <p>Voting is open. 10 of 24 people have answered.</p>
    <p><button>Close voting</button> <button class="quiet">Next question</button> <button class="quiet">Hide results</button></p>

    <ubc-chart>
      <table>
        <tr><th scope="row">Water vapour</th><td>5</td></tr>
        <tr><th scope="row">Carbon dioxide</th><td>3</td></tr>
        <tr><th scope="row">Methane</th><td>1</td></tr>
        <tr><th scope="row">Ozone</th><td>1</td></tr>
        <tr><th scope="row">Nitrogen</th><td>0</td></tr>
      </table>
    </ubc-chart>

    <div slot="aside">
      <h2>Join</h2>
      <p>poll.example.ca <code class="join-code">KMPT</code></p>
      <a href="../stage/light.html">Open the projector page</a>
    </div>
    <nav slot="aside" aria-label="Questions">
      <h2>Questions</h2>
      <ol>
        <li><a href="presenter.html?question=1">What did you find hard this week?</a></li>
        <li><a href="presenter.html" aria-current="page">Which gas contributes most to Earth’s natural greenhouse effect?</a></li>
        <li><a href="presenter.html?question=3">Rank these feedback loops</a></li>
        <li><a href="presenter.html?question=4">How sure are you?</a></li>
      </ol>
    </nav>
  </ubc-app>
</body>
</html>
```

### A footer {#footer}

Put `slot="footer"` on each paragraph or link of the footer. With none, there is no footer.

### All of the parts on one page

[Example: All of the parts on one page](examples/app/everything.html)

everything.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Discussion, Climate and society</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app layout="side" name="Climate and society" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html" aside-name="About this discussion">
    <div slot="nav">
      <a href="everything.html?page=week">This week</a>
      <a href="everything.html">Discussion</a>
      <a href="everything.html?page=grades">Grades</a>
    </div>
    <div slot="nav">
      <h2>Your groups</h2>
      <ul>
        <li><a href="everything.html?group=tutorial">Tuesday tutorial</a></li>
        <li><a href="everything.html?group=field-report">Field report, group 4</a></li>
      </ul>
    </div>

    <h1>What would you measure first?</h1>
    <p>You have one day on a glacier and one instrument. Say what you would measure, and why it matters most.</p>

    <form>
      <label for="answer">Your answer</label>
      <textarea id="answer" name="answer"></textarea>
      <button>Send my answer</button>
    </form>

    <h2>What others say</h2>
    <p>“The temperature of the air near the ice. It tells us how much melts in a day.”</p>
    <p>“How bright the surface is. Dark ice takes in more light, so it melts faster.”</p>

    <div slot="aside">
      <h2>How it works</h2>
      <p>Send your answer first. Then reply to two other people by Thursday.</p>
    </div>
    <div slot="aside">
      <h2>Your group</h2>
      <p>Sam Okafor, Mei Tanaka, Luis Romero and you.</p>
      <a href="everything.html?group=field-report">Open your group</a>
    </div>

    <p slot="footer">EOSC 340, winter term</p>
    <a slot="footer" href="everything.html?page=accessibility">Accessibility</a>
    <a slot="footer" href="everything.html?page=privacy">Privacy</a>
  </ubc-app>
</body>
</html>
```

### A page without ubc-app {#without}

A page can use `theme.css` and our elements with no frame. Then the page does what the frame did:

1. Write a skip link as the first thing in `body`.
2. Put the content in `<main id="content">`.
3. Hide the skip link until it has the focus, as `no-frame.css` does.
4. Load `ubc.js` when the page has one of our elements.

### A page with its own header, skip link and main part

[Example: A page with its own header, skip link and main part](examples/app/no-frame.html)

no-frame.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ask a question, Course notes</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="no-frame.css">
</head>
<body>
  <a class="skip" href="#content">Skip to the content</a>
  <header>
    <p><strong>Course notes</strong></p>
    <nav aria-label="Main">
      <a href="no-frame.html" aria-current="page">Ask a question</a>
      <a href="smallest.html">This week</a>
    </nav>
  </header>
  <main id="content" tabindex="-1">
    <h1>Ask a question</h1>
    <p>Your tutor reads each question before Tuesday’s tutorial.</p>
    <form action="no-frame.html">
      <label for="question">Your question</label>
      <textarea id="question" name="question" required></textarea>
      <button>Send my question</button>
    </form>
  </main>
</body>
</html>
```

no-frame.css:

```css
/* A page without ubc-app. Load this after theme.css. */

/* The skip link shows only when it has the focus. */
.skip { position: absolute; inset-block-start: 0.5rem; inset-inline-start: 0.5rem; display: inline-flex; align-items: center; min-block-size: 2.75rem; padding-inline: 1rem; background: var(--ubc-color-page) }
.skip:not(:focus) { inline-size: 1px; block-size: 1px; min-block-size: 0; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap }

header { display: flex; flex-wrap: wrap; align-items: center; column-gap: 2rem; margin-block-end: var(--ubc-space-5); border-block-end: 1px solid var(--ubc-color-line) }
header p { margin: 0 }
nav { display: flex; flex-wrap: wrap; column-gap: 1.5rem }
nav a { display: inline-flex; align-items: center; min-block-size: 2.75rem }
nav a[aria-current] { font-weight: 800; text-decoration-thickness: 3px }

/* The skip link puts the focus here. It is not a control, so it has no ring. */
main:focus { outline: none }
```

## Data and events {#data}

This element has no event, and no data that only a script can give. Its settings and its links are in the HTML.

A script can change a setting, the links and your thing in the bar while the page is open. The frame follows.

### Links to the main pages {#links}

Write each link as `<a slot="nav" href="…">`, as a child of `ubc-app`. The frame marks the link to the page that is open.

### The second page of an app, with its link marked

[Example: The second page of an app, with its link marked](examples/app/grades.html)

grades.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Grades, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html">
    <a slot="nav" href="signed-in.html">This week</a>
    <a slot="nav" href="grades.html">Grades</a>

    <h1>Your grades</h1>
    <p>Your best four of five quizzes count for 20% of the course.</p>

    <table>
      <thead>
        <tr><th scope="col">Quiz</th><th scope="col">Sent</th><th scope="col">Grade</th></tr>
      </thead>
      <tbody>
        <tr><th scope="row">Week 1: Energy balance</th><td>January 9</td><td>5 of 6</td></tr>
        <tr><th scope="row">Week 2: Greenhouse gases</th><td>January 16</td><td>4 of 6</td></tr>
        <tr><th scope="row">Week 3: Climate feedbacks</th><td>Not sent</td><td>Due Friday</td></tr>
      </tbody>
    </table>

    <h2>If a grade looks wrong</h2>
    <p>Write to your teaching assistant within one week. Say which question, and why.</p>
  </ubc-app>
</body>
</html>
```

The mark is `aria-current="page"`. An app that sets it on a link itself keeps its own mark. [The reference](ubc-app-reference.md#slots) says more about it.

When the links do not fit, the frame puts them behind a Menu button. It does this by itself, so do not write a menu of your own.

### Eight links, with a menu when there is little room

[Example: Eight links, with a menu when there is little room](examples/app/many-links.html)

many-links.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Trips, Field school</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Field school" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html">
    <a slot="nav" href="many-links.html">Trips</a>
    <a slot="nav" href="many-links.html?page=calendar">Calendar</a>
    <a slot="nav" href="many-links.html?page=groups">Groups</a>
    <a slot="nav" href="many-links.html?page=equipment">Equipment</a>
    <a slot="nav" href="many-links.html?page=safety">Safety</a>
    <a slot="nav" href="many-links.html?page=reports">Reports</a>
    <a slot="nav" href="many-links.html?page=people">People</a>
    <a slot="nav" href="many-links.html?page=help">Help</a>

    <h1>Choose your field trip</h1>
    <p>Each trip has room for 24 students. Choose one by Friday at 17:00. You can change it until then.</p>

    <h2>Trips with room</h2>
    <div class="table-scroll" role="region" aria-label="Trips with room" tabindex="0">
      <table>
        <thead>
          <tr><th scope="col">Trip</th><th scope="col">Date</th><th scope="col">Room for</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Glacier and moraine</th><td>May 4</td><td>6</td></tr>
          <tr><th scope="row">River delta</th><td>May 11</td><td>11</td></tr>
          <tr><th scope="row">Coastal rocks</th><td>May 18</td><td>3</td></tr>
        </tbody>
      </table>
    </div>
    <p><button>Choose a trip</button></p>

    <h2>What to bring</h2>
    <p>Wear boots, and bring a coat for rain. We lend each group a compass, a hand lens and a map.</p>
  </ubc-app>
</body>
</html>
```

## What your server does {#server}

This element sends nothing. Your server writes the settings of the frame in each page, and it does the sign-in.

### Who is signed in {#person}

Your server writes the name of the person in `person`. With no `person`, the frame shows the link to sign in, when the page has `sign-in`.

Escape the words of people in the HTML that your server writes. [The server of the whole app](app.md#escape) shows how.

An app with no sign-in leaves out `person`, `sign-in` and `sign-out`.

The frame only shows links. Your server does the sign-in, and it decides what each person can see.

### A person is signed in

[Example: A person is signed in](examples/app/signed-in.html)

signed-in.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>This week, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html">
    <a slot="nav" href="signed-in.html">This week</a>
    <a slot="nav" href="grades.html">Grades</a>

    <h1>Week 3: Climate feedbacks</h1>
    <p>Six questions, about ten minutes. Answer from memory first. You can change an answer until Friday at 17:00.</p>
    <p><button>Start the quiz</button></p>

    <h2>What it covers</h2>
    <ul>
      <li>Why water vapour makes warming stronger</li>
      <li>How ice and snow change the light that Earth reflects</li>
      <li>Which feedbacks take years, and which take centuries</li>
    </ul>

    <h2>Before you start</h2>
    <p>Read section 3.2 of the course notes. If a question is not clear, bring it to Tuesday’s tutorial in room 214.</p>
  </ubc-app>
</body>
</html>
```

### Nobody is signed in

[Example: Nobody is signed in](examples/app/signed-out.html)

signed-out.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz" sign-in="signed-in.html">
    <h1>A short quiz each week, to see what you remember</h1>
    <p>For students in EOSC 340. Each quiz has six questions and takes about ten minutes.</p>
    <p>Sign in with your university account to start. Week 3 closes on Friday at 17:00.</p>

    <h2>Is this for a grade?</h2>
    <p>Yes. Your best four of five quizzes count for 20% of the course.</p>
  </ubc-app>
</body>
</html>
```

## When things go wrong {#wrong}

- **The links do not fit.** The frame puts them behind a Menu button.
- **There is too much in the bar.** On a phone, your thing goes to a second line. The console warns, on a laptop too.
- **A setting has a value that the frame does not know, or an empty one.** The console warns, and the default applies. These are `layout`, `menu`, `bar-place` and `bar-look`.
- **Something in `slot="nav"` holds no link.** The console warns.
- **A person is signed in, and the page has no `sign-out`.** The frame shows the name, and no link that goes nowhere.
- **A band is inside a form or a grid.** It is a plain box. [Parts that run from edge to edge](#bands) says where to put it.
- **A [ubc-stage](ubc-stage.md) is inside the frame.** It does not work there, and the console warns.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- The keyboard goes to the skip link first, then through the header, then the content.
- With `layout="side"`, it goes through the header, the column, the content, the aside and the footer.
- The skip link shows when it has the focus, and moves the focus into the content.
- The focus is never hidden. Its ring is 3 to 1 on the header, the column, the menu and the footer.
- The link to the open page is marked in more ways than colour.
- The page has one main landmark, also when your page has a `main` of its own.
- The Menu button says whether the menu is open, and names what it controls.
- In the menu, Tab follows what a person sees. Escape closes it, and gives the focus back to the button.
- The menu closes when the focus leaves it. In `full`, the focus stays in the menu, and the page behind is not read.
- Each thing to press in the frame is at least 44 px high.
- Nothing scrolls sideways or is cut, with text of 200%, and with more space in the text.
- In forced colours, the button, its lines and the mark of the open page still show.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The links, your thing in the bar, the content, the aside and the footer are ordinary HTML. Without the script, they are readable, in the order of the page.

A band is then readable too, and reaches both edges.

## Limits {#limits}

- It is not for a projector page.
- The frame only shows links. It does no sign-in, and it hides nothing from a person.
- The bar has room for one short thing of your app.
- `menu` changes only the menu of a phone.
- You cannot make a band narrower or centre it.
- The frame has its own header, skip link and Menu button. Do not write your own.
