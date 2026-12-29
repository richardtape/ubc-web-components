# App frame `ubc-app`

The frame around your pages. It gives each page the name of the app, the main links, and the sign-in or the sign-out link.

## When not to use it

- Do not use it on a projector page. Use [ubc-stage](ubc-stage.md), alone in the page.
- Do not write a `<header>` or a skip link of your own. The frame has them.
- A page can do without the frame. [A page without ubc-app](#without) shows what it then needs.

## The smallest example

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

## Who is signed in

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

## Links to the main pages

Write each link as `<a slot="nav" href="…">`, as a child of `ubc-app`. The frame marks the link to the page that is open.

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

## Links at the top or at the side

- Leave out `layout` for an app with a few pages. The links are in the header.
- Write `layout="side"` for a course site with many pages, or with links in groups. The links are in a column.
- For a page that asks a student one question, write no links. The question is then the only thing to do.

On a phone, both layouts put the links behind the Menu button. [On a phone](#phone) says more.

A group is one element with a heading and its links: `<div slot="nav"><h2>…</h2><ul>…</ul></div>`.

### A course site with links at the side and a footer

[Example: A course site with links at the side and a footer](examples/app/course.html)

course.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>This week, Climate and society</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app layout="side" name="Climate and society" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html">
    <div slot="nav">
      <a href="course.html">This week</a>
      <a href="course.html?page=calendar">Calendar</a>
      <a href="course.html?page=people">People</a>
    </div>
    <div slot="nav">
      <h2>Course work</h2>
      <ul>
        <li><a href="course.html?page=readings">Readings</a></li>
        <li><a href="course.html?page=quizzes">Weekly quizzes</a></li>
        <li><a href="course.html?page=field-report">Field report</a></li>
        <li><a href="course.html?page=grades">Grades</a></li>
      </ul>
    </div>
    <div slot="nav">
      <h2>Get help</h2>
      <ul>
        <li><a href="course.html?page=questions">Ask a question</a></li>
        <li><a href="course.html?page=office-hours">Office hours</a></li>
      </ul>
    </div>

    <h1>Week 3: Climate feedbacks</h1>
    <p>Some changes make warming stronger, and some make it weaker. This week you learn to tell which is which, and how fast each one works.</p>
    <p><button>Start the week 3 quiz</button></p>

    <h2>Before Tuesday</h2>
    <ul>
      <li>Read section 3.2 of the course notes, about 20 minutes.</li>
      <li>Choose the place for your field report.</li>
      <li>Bring one question to the tutorial in room 214.</li>
    </ul>

    <h2>Due soon</h2>
    <div class="table-scroll" role="region" aria-label="Due soon" tabindex="0">
      <table>
        <thead>
          <tr><th scope="col">Work</th><th scope="col">Due</th><th scope="col">Part of grade</th></tr>
        </thead>
        <tbody>
          <tr><th scope="row">Week 3 quiz</th><td>Friday at 17:00</td><td>4%</td></tr>
          <tr><th scope="row">Field report, first draft</th><td>February 6</td><td>10%</td></tr>
        </tbody>
      </table>
    </div>

    <p slot="footer">EOSC 340, winter term</p>
    <a slot="footer" href="course.html?page=accessibility">Accessibility</a>
    <a slot="footer" href="course.html?page=privacy">Privacy</a>
  </ubc-app>
</body>
</html>
```

## Something of your app in the bar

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

## The menu on a phone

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

## On a phone

The bar of a phone is one line: the name, your thing and Menu. The links, the person, and “Sign in” or “Sign out” are in the menu.

- A window under 30rem, which is 480 px at the usual text size, always has this bar.
- A window from 30rem to 48rem has it when the parts of the bar do not fit on one line.
- With `layout="side"` and links, a window under 48rem has it when there is no room for the column.
- Larger text counts, so a person who makes text large can get this bar in a wider window.

A long name is cut when there is a Menu, and the open menu then starts with the full name. `full` always starts with it. A screen reader always says the full name.

With no links and nobody signed in, there is no Menu, and “Sign in” is in the bar. A signed-in person with no links has a Menu, with the name and “Sign out”.

When your thing is so wide that little room is left for the name, it goes to a second line. The console then warns you.

The bar scrolls away with the page. Its least height is `--ubc-header-height`: 4rem, and 3.5rem for the bar of a phone.

On a phone, your links in the header take its colour, whatever your stylesheet says about links. Set `--ubc-header-text` to change it. If one link has its own background, set this value on that link, and not only `color`. Else its words can be white on white on a phone. The menu `full` has the colours of the page.

To change your own thing on a phone only, write `ubc-app:state(phone) > [slot="bar"]` in your stylesheet.

## Parts that run from edge to edge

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
- A band that is first touches the header. A band that is last touches the footer, or the end of the content.
- On a phone, a band still reaches both edges.

### A home page with two bands and no links

[Example: A home page with two bands and no links](examples/app/bands.html)

bands.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="bands.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" sign-in="signed-out.html">
    <section data-ubc-band class="deep welcome">
      <div>
        <h1>What does the room think?</h1>
        <p>Your presenter has a code on the big screen. Type it here to answer.</p>
        <form action="bar.html">
          <label>Join code <input name="code" autocomplete="off" required></label>
          <button>Join</button>
        </form>
      </div>
        <svg viewBox="0 60 520 320" role="img" aria-label="A drawing of rows of raised hands">
          <defs>
            <g id="hand"><rect x="10" y="40" width="46" height="400" rx="20"/><rect x="8" y="12" width="11" height="60" rx="5.5"/><rect x="21" y="0" width="11" height="60" rx="5.5"/><rect x="34" y="3" width="11" height="60" rx="5.5"/><rect x="47" y="14" width="11" height="60" rx="5.5"/><rect x="-4" y="44" width="34" height="13" rx="6.5" transform="rotate(38 10 50)"/></g>
          </defs>
            <g fill="#2f8f80">
              <use href="#hand" x="10" y="70"/><use href="#hand" x="106" y="92"/><use href="#hand" x="202" y="114"/><use href="#hand" x="298" y="81"/><use href="#hand" x="394" y="103"/><use href="#hand" x="490" y="70"/>
            </g>
            <g fill="#7fe0cc">
              <use href="#hand" x="-38" y="188"/><use href="#hand" x="58" y="155"/><use href="#hand" x="154" y="177"/><use href="#hand" x="250" y="199"/><use href="#hand" x="346" y="166"/><use href="#hand" x="442" y="188"/>
            </g>
            <g fill="#ffd24a">
              <use href="#hand" x="10" y="251"/><use href="#hand" x="106" y="273"/><use href="#hand" x="202" y="240"/><use href="#hand" x="298" y="262"/><use href="#hand" x="394" y="284"/><use href="#hand" x="490" y="251"/>
            </g>
        </svg>
    </section>

    <h2>For presenters</h2>
    <p>Write your questions before class. Open them one at a time, and hide an answer before the room sees it.</p>
    <p><a href="run.html">Run a session</a></p>

    <section data-ubc-band>
      <h2>What last week’s class asked for</h2>
      <ubc-chart>
        <table>
          <tr><th scope="row">More worked examples</th><td>29</td></tr>
          <tr><th scope="row">A slower pace</th><td>18</td></tr>
          <tr><th scope="row">Smaller lab groups</th><td>11</td></tr>
        </table>
      </ubc-chart>
    </section>
  </ubc-app>
</body>
</html>
```

bands.css:

```css
/* The look of a class poll, for bands.html and run.html. Load it after theme.css. */
:root {
  --ubc-color-brand: #0b6b5d;
  --ubc-color-page: light-dark(#fffaf0, #1d1a2b);
  --ubc-color-surface: light-dark(#f6ecd8, #2b2740);
  --ubc-color-text: light-dark(#2a1a3a, #fffbff);
  --ubc-color-muted: light-dark(#5e4f6c, #c9bfd8);
  --ubc-color-action: light-dark(#0b6b5d, #7fe0cc);
  --ubc-color-on-action: light-dark(#ffffff, #12221f);
  --ubc-radius: 0.75rem;
  --ubc-header-background: #0b4f46;
  --ubc-header-text: #ffffff;
  --ubc-bar-background: #ffd24a;
  --ubc-bar-text: #1c1c1c;
}

/* A dark band. Its background and its words are set together. */
.deep {
  --ubc-band-background: #0b4f46;
  --ubc-band-text: #ffffff;
}

/* A wide band in the colour of the page: only its width is different. */
.answers {
  --ubc-band-background: var(--ubc-color-page);
  --ubc-band-text: var(--ubc-color-text);
}

/* The first part of the home page: a large question, the join form and a drawing. */
.welcome {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3rem;
  align-items: center;
  --ubc-text-xl: clamp(2.5rem, 1.25rem + 4vw, 4.25rem);
  --ubc-heading-width: 12ch;
  --ubc-control-edge: #ffffff;
  --ubc-button-background: #ffd24a;
  --ubc-button-text: #1c1c1c;
}
.welcome form { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem }
.welcome label { max-inline-size: 100% }
.welcome input { inline-size: 12rem; max-inline-size: 100%; margin-block-end: 0 }
.welcome button { margin: 0 }
.welcome svg { display: block; inline-size: 100%; block-size: auto; align-self: end; margin-block-end: calc(-1 * var(--ubc-band-padding, 2.5rem)) }

/* The presenter's page: the answers and their themes side by side, then what comes next. */
.columns { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 2.5rem }
.columns h2 { margin-block-start: 0 }
.next { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem 1.5rem }
.next p { margin: 0 }
.next button { margin-block-end: 0 }
.next button:last-child { margin-inline-end: 0 }

@media (width < 48rem) {
  .welcome, .columns { grid-template-columns: minmax(0, 1fr); gap: 1.75rem }
}
```

### A presenter page with a block in the bar, a wide band and a full-screen menu

[Example: A presenter page with a block in the bar, a wide band and a full-screen menu](examples/app/run.html)

run.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Question 2, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="bands.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll" person="Ada Lee" sign-in="signed-out.html" sign-out="signed-out.html" bar-place="end" bar-look="block" menu="full">
    <span slot="bar"><strong translate="no">KMPT</strong></span>
    <a slot="nav" href="run.html">Live now</a>
    <a slot="nav" href="run.html?page=sessions">Sessions</a>

    <section data-ubc-band class="deep">
      <p>Question 2 of 5. People join with the code <strong translate="no">KMPT</strong>.</p>
      <h1>What would help you most this week?</h1>
      <p>63 of 104 people have answered.</p>
    </section>

    <section data-ubc-band="wide" class="answers">
      <div class="columns">
        <div>
          <h2 id="answers">Answers, newest first</h2>
          <ubc-table>
            <table aria-labelledby="answers">
              <thead>
                <tr><th scope="col">Answer</th><th scope="col">Theme</th><th scope="col">Sent</th><th scope="col">From</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">More worked examples, step by step</th><td>More worked examples</td><td>10:42</td><td>Person 63</td></tr>
                <tr><th scope="row">Going slower through the proofs</th><td>A slower pace</td><td>10:42</td><td>Person 62</td></tr>
                <tr><th scope="row">Smaller groups in the labs</th><td>Smaller lab groups</td><td>10:41</td><td>Person 61</td></tr>
                <tr><th scope="row">Recordings, so I can watch it again</th><td>No theme</td><td>10:41</td><td>Person 59</td></tr>
                <tr><th scope="row">A practice midterm</th><td>More worked examples</td><td>10:40</td><td>Person 58</td></tr>
              </tbody>
            </table>
          </ubc-table>
        </div>
        <div>
          <h2>What the room is saying</h2>
          <ubc-chart total="63">
            <table>
              <tr><th scope="row">More worked examples</th><td>29</td></tr>
              <tr><th scope="row">A slower pace</th><td>18</td></tr>
              <tr><th scope="row">Smaller lab groups</th><td>11</td></tr>
              <tr><th scope="row">No theme</th><td>5</td></tr>
            </table>
          </ubc-chart>
        </div>
      </div>
    </section>

    <section data-ubc-band class="next">
      <p>Next: <strong>Which topic needs another look?</strong></p>
      <p><button>Next question</button> <button class="quiet">End session</button></p>
    </section>
  </ubc-app>
</body>
</html>
```

bands.css:

```css
/* The look of a class poll, for bands.html and run.html. Load it after theme.css. */
:root {
  --ubc-color-brand: #0b6b5d;
  --ubc-color-page: light-dark(#fffaf0, #1d1a2b);
  --ubc-color-surface: light-dark(#f6ecd8, #2b2740);
  --ubc-color-text: light-dark(#2a1a3a, #fffbff);
  --ubc-color-muted: light-dark(#5e4f6c, #c9bfd8);
  --ubc-color-action: light-dark(#0b6b5d, #7fe0cc);
  --ubc-color-on-action: light-dark(#ffffff, #12221f);
  --ubc-radius: 0.75rem;
  --ubc-header-background: #0b4f46;
  --ubc-header-text: #ffffff;
  --ubc-bar-background: #ffd24a;
  --ubc-bar-text: #1c1c1c;
}

/* A dark band. Its background and its words are set together. */
.deep {
  --ubc-band-background: #0b4f46;
  --ubc-band-text: #ffffff;
}

/* A wide band in the colour of the page: only its width is different. */
.answers {
  --ubc-band-background: var(--ubc-color-page);
  --ubc-band-text: var(--ubc-color-text);
}

/* The first part of the home page: a large question, the join form and a drawing. */
.welcome {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3rem;
  align-items: center;
  --ubc-text-xl: clamp(2.5rem, 1.25rem + 4vw, 4.25rem);
  --ubc-heading-width: 12ch;
  --ubc-control-edge: #ffffff;
  --ubc-button-background: #ffd24a;
  --ubc-button-text: #1c1c1c;
}
.welcome form { display: flex; flex-wrap: wrap; align-items: end; gap: 0.75rem }
.welcome label { max-inline-size: 100% }
.welcome input { inline-size: 12rem; max-inline-size: 100%; margin-block-end: 0 }
.welcome button { margin: 0 }
.welcome svg { display: block; inline-size: 100%; block-size: auto; align-self: end; margin-block-end: calc(-1 * var(--ubc-band-padding, 2.5rem)) }

/* The presenter's page: the answers and their themes side by side, then what comes next. */
.columns { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 2.5rem }
.columns h2 { margin-block-start: 0 }
.next { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem 1.5rem }
.next p { margin: 0 }
.next button { margin-block-end: 0 }
.next button:last-child { margin-inline-end: 0 }

@media (width < 48rem) {
  .welcome, .columns { grid-template-columns: minmax(0, 1fr); gap: 1.75rem }
}
```

## A page without ubc-app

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

## Things beside the content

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

## A footer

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

## More examples

### Grades, Weekly quiz

[Example: Grades, Weekly quiz](examples/app/grades.html)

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

## How it works

The frame of an app: a header, a link that skips it, links to the main pages, and the content of the page. When the links do not fit, they go behind a button with the word "Menu". On a phone, the header is one line: the name, the app's own thing and Menu. The links and the person are in the menu.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.name = '…'`. The value `null` removes it.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name of the app. |
| `person` | `string` | The name of the person who is signed in. Leave it out, or empty, when nobody is. |
| `sign-in`, in a script `signIn` | `string` | The address of the page to sign in. The link shows when there is no `person`. |
| `sign-out`, in a script `signOut` | `string` | The address to sign out. The link shows when there is a `person`. |
| `layout` | `"top" \| "side"` | Where the links are. "side" puts them in a column on the left. The default is "top". |
| `bar-place`, in a script `barPlace` | `"name" \| "person" \| "end"` | Where the app's own thing is: beside the name, before the person, or last. On a phone it is always between the name and Menu. The default is "name". |
| `bar-look`, in a script `barLook` | `"plain" \| "filled" \| "block"` | How the app's own thing looks: words after a thin line, a rounded shape, or a block as high as the bar. The default is "plain". |
| `menu` | `"over" \| "push" \| "full"` | How the menu opens on a phone. "over" opens it over the page, with the person last. "push" moves the page down, with the person first and the links in two columns. "full" fills the screen. The default is "over". |
| `aside-name`, in a script `asideName` | `string` | The name of the aside, for a person who uses a screen reader. The default is "Details". |

### Slots

| Slot | What goes in it |
|---|---|
| No name | The content of the page. |
| `nav` | Links to the main pages: `<a slot="nav" href="…">`. A group of links is one element that holds a heading and links: `<div slot="nav"><h2>…</h2><ul>…</ul></div>`. The link to this page gets `aria-current="page"`, unless the app sets `aria-current` on a link itself. A link with a hash, such as `/#grades`, never gets it: the app sets it. |
| `bar` | One short thing of the app in the header: words, a link or a button, such as `<span slot="bar">87DDD381</span>`. |
| `aside` | Things beside the content. They go below the content when there is little room. `class="join-code"` on a paragraph or on a `<code>` makes a large code to join with. |
| `footer` | The footer. Nothing shows when the slot is empty. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-app

Each one changes only this element.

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

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-page-width` | The widest that the content of a plain page becomes. | `64rem` |
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-text-s`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-space-6`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-focus`

### Values to read, and not to set

An element sets these for the elements inside it.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-band-room` | Read only. The width of the page of ubc-app, from edge to edge. A band uses it. | `100%` |
| `--ubc-bar-line` | Read only. It is 0 when the app's thing is on the second line of a phone's bar. Then it has no thin line before it. | `1` |

### Parts

Use a part only when no named value does what you need. Write `ubc-app::part(header)` in your stylesheet.

| Part | What it is |
|---|---|
| `header` | The header. |
| `content` | The area around the content. |
