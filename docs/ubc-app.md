# App frame `ubc-app`

The frame around your pages. It gives each page the name of the app, the main links, and the sign-in or the sign-out link.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-app)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-app)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-app)
- [↻ **Phone** changed since 0.2.0](accessibility.md#check-ubc-app)

[Example: A page with two links, and a person who is signed in](examples/app/signed-in.html)

signed-in.html:

```html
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
```

Write it around the content of each page. When the links do not fit, the frame puts them behind a Menu button.

## Use it when {#when}

- Each page of your app needs the name of the app, the main links, and the sign-in or the sign-out link.
- People open the app on a phone and on a laptop.
- A course site has many pages, or links in groups. The links can be in a column.
- A page asks a student one question. The frame can have no links.

## Use something else when {#not}

- The page is for a projector. Use [ubc-stage](ubc-stage.md), alone in the page.
- You want a header of your own. A page can do without the frame. [A page without ubc-app](ubc-app-build.md#without) shows what it then needs.

## What your app must provide {#need}

- The name of the app, in `name`.
- Each link to a main page, as `<a slot="nav" href="…">`.
- The name of the person, in `person`. Your server writes it, and escapes it.
- The addresses in `sign-in` and `sign-out`. Your server does the sign-in, and it decides what each person can see.

Do not write a `<header>` or a skip link of your own. The frame has them.

## The other pages {#pages}

[Build with it](ubc-app-build.md) has these parts:

- [The smallest example](ubc-app-build.md#smallest)
- [Layouts](ubc-app-build.md#layouts)
- [Data and events](ubc-app-build.md#data)
- [What your server does](ubc-app-build.md#server)
- [When things go wrong](ubc-app-build.md#wrong)
- [Keyboard and screen reader](ubc-app-build.md#keyboard)
- [Without the script](ubc-app-build.md#no-script)
- [Limits](ubc-app-build.md#limits)

[Reference](ubc-app-reference.md) lists each setting, event, slot, part and named value.
