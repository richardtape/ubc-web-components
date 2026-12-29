# Long list `ubc-pick`

A person chooses one or several from a long list, such as people, courses or learning objectives.

## When to take it, and when not

- Take it for a long list, up to about 300 choices.
- For more than about 300 choices, such as all the students of a faculty, [let your server search](#server).
- For up to about 10 choices, use [ubc-choice](ubc-choice.md). A person sees them all at once there.

## The smallest example

### Learning objectives, in groups by week

[Example: Learning objectives, in groups by week](examples/pick/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Learning objectives, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Week 6 activity</h1>
    <form method="post" action="/activities/6">
      <ubc-pick name="objective" max="5" required unit="objectives">
        <fieldset>
          <legend>Learning objectives of this activity</legend>
          <fieldset>
            <legend>Week 1. Energy</legend>
            <label><input type="checkbox" name="objective" value="w1-1"> Balance the energy that Earth takes in and gives out</label>
            <label><input type="checkbox" name="objective" value="w1-2" checked> Explain the greenhouse effect</label>
            <label><input type="checkbox" name="objective" value="w1-3"> Read a diagram of energy flows</label>
            <label><input type="checkbox" name="objective" value="w1-4"> Define radiative forcing</label>
            <label><input type="checkbox" name="objective" value="w1-5"> Calculate the temperature of a planet without air</label>
          </fieldset>
          <fieldset>
            <legend>Week 2. Water and ice</legend>
            <label><input type="checkbox" name="objective" value="w2-1"> Describe the water cycle</label>
            <label><input type="checkbox" name="objective" value="w2-2"> Explain how ice cores record past air</label>
            <label><input type="checkbox" name="objective" value="w2-3"> Compare sea ice with ice on land</label>
            <label><input type="checkbox" name="objective" value="w2-4"> Explain why ice reflects sunlight</label>
            <label><input type="checkbox" name="objective" value="w2-5"> Say how clouds can warm and cool</label>
          </fieldset>
          <fieldset>
            <legend>Week 3. Oceans</legend>
            <label><input type="checkbox" name="objective" value="w3-1"> Trace the currents that carry heat</label>
            <label><input type="checkbox" name="objective" value="w3-2"> Explain why sea level rises</label>
            <label><input type="checkbox" name="objective" value="w3-3"> Describe ocean acidification</label>
            <label><input type="checkbox" name="objective" value="w3-4"> Compare El Niño with La Niña</label>
            <label><input type="checkbox" name="objective" value="w3-5"> Read a depth profile</label>
          </fieldset>
          <fieldset>
            <legend>Week 4. Carbon</legend>
            <label><input type="checkbox" name="objective" value="w4-1"> Follow carbon between air, land and sea</label>
            <label><input type="checkbox" name="objective" value="w4-2" checked> Read the Mauna Loa record</label>
            <label><input type="checkbox" name="objective" value="w4-3"> Compare natural and human sources of carbon</label>
            <label><input type="checkbox" name="objective" value="w4-4"> Estimate the carbon in a forest</label>
            <label><input type="checkbox" name="objective" value="w4-5"> Explain what a carbon budget is</label>
          </fieldset>
          <fieldset>
            <legend>Week 5. Cities</legend>
            <label><input type="checkbox" name="objective" value="w5-1"> Explain why cities stay warm at night</label>
            <label><input type="checkbox" name="objective" value="w5-2"> Measure how much sunlight a surface reflects</label>
            <label><input type="checkbox" name="objective" value="w5-3"> Compare ways to cool a street</label>
            <label><input type="checkbox" name="objective" value="w5-4"> Map heat in a neighbourhood</label>
          </fieldset>
          <fieldset>
            <legend>Week 6. Models</legend>
            <label><input type="checkbox" name="objective" value="w6-1"> Say what a climate model can and cannot do</label>
            <label><input type="checkbox" name="objective" value="w6-2"> Compare scenarios of emissions</label>
            <label><input type="checkbox" name="objective" value="w6-3"> Read a range of uncertainty</label>
            <label><input type="checkbox" name="objective" value="w6-4" checked> Explain a feedback</label>
            <label><input type="checkbox" name="objective" value="w6-5"> Tell weather from climate</label>
          </fieldset>
        </fieldset>
      </ubc-pick>
      <button>Save the activity</button>
    </form>
  </ubc-app>
</body>
</html>
```

## Which layout

Each layout uses the same HTML, so you can change it with one word: `layout="list"`.

- `sheet` shows what is chosen, and a button that opens the whole list. Take it for most pages, and for phones. It is the default.
- `list` shows the list at all times, with what is chosen. Take it when this choice is the main task of the page.
- `field` is one field, with a list below it. Take it in a form with other fields, for people who know the name.

## The list always in the page

Write `layout="list"`. What is chosen is beside the list. In a narrow place it is above the list.

### Courses, with the list always in the page

[Example: Courses, with the list always in the page](examples/pick/list.html)

list.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your courses, Science advising</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Science advising">
    <h1>Before we meet</h1>
    <form method="post" action="/advising/courses">
      <ubc-pick name="course" layout="list" max="8" required unit="courses">
        <fieldset>
          <legend>Courses you have finished</legend>
          <fieldset>
            <legend>Biology</legend>
            <label><input type="checkbox" name="course" value="biol-112"> BIOL 112 <small>Biology of the cell</small></label>
            <label><input type="checkbox" name="course" value="biol-121" checked> BIOL 121 <small>Genetics, evolution and ecology</small></label>
            <label><input type="checkbox" name="course" value="biol-200"> BIOL 200 <small>Fundamentals of cell biology</small></label>
            <label><input type="checkbox" name="course" value="biol-230"> BIOL 230 <small>Fundamentals of ecology</small></label>
            <label><input type="checkbox" name="course" value="biol-234"> BIOL 234 <small>Fundamentals of genetics</small></label>
          </fieldset>
          <fieldset>
            <legend>Chemistry</legend>
            <label><input type="checkbox" name="course" value="chem-121"> CHEM 121 <small>Structure and bonding</small></label>
            <label><input type="checkbox" name="course" value="chem-123"> CHEM 123 <small>Reactivity and thermodynamics</small></label>
            <label><input type="checkbox" name="course" value="chem-233"> CHEM 233 <small>Organic chemistry for the life sciences</small></label>
          </fieldset>
          <fieldset>
            <legend>Computer science</legend>
            <label><input type="checkbox" name="course" value="cpsc-103"> CPSC 103 <small>Introduction to systematic program design</small></label>
            <label><input type="checkbox" name="course" value="cpsc-110"> CPSC 110 <small>Computation, programs and programming</small></label>
            <label><input type="checkbox" name="course" value="cpsc-121"> CPSC 121 <small>Models of computation</small></label>
            <label><input type="checkbox" name="course" value="cpsc-210"> CPSC 210 <small>Software construction</small></label>
          </fieldset>
          <fieldset>
            <legend>Earth and ocean</legend>
            <label><input type="checkbox" name="course" value="eosc-112"> EOSC 112 <small>The fluid Earth: atmosphere and ocean</small></label>
            <label><input type="checkbox" name="course" value="eosc-114"> EOSC 114 <small>The catastrophic Earth: natural disasters</small></label>
            <label><input type="checkbox" name="course" value="eosc-270"> EOSC 270 <small>Marine ecosystems</small></label>
          </fieldset>
          <fieldset>
            <legend>Mathematics and statistics</legend>
            <label><input type="checkbox" name="course" value="math-100" checked> MATH 100 <small>Differential calculus</small></label>
            <label><input type="checkbox" name="course" value="math-101"> MATH 101 <small>Integral calculus</small></label>
            <label><input type="checkbox" name="course" value="math-221"> MATH 221 <small>Matrix algebra</small></label>
            <label><input type="checkbox" name="course" value="stat-200"> STAT 200 <small>Elementary statistics for applications</small></label>
            <label><input type="checkbox" name="course" value="stat-201"> STAT 201 <small>Statistical inference for data science</small></label>
          </fieldset>
          <fieldset>
            <legend>Writing</legend>
            <label><input type="checkbox" name="course" value="scie-113"> SCIE 113 <small>First-year seminar in science</small></label>
            <label><input type="checkbox" name="course" value="scie-300"> SCIE 300 <small>Communicating science</small></label>
            <label><input type="checkbox" name="course" value="wrds-150"> WRDS 150 <small>Writing and research in the disciplines</small></label>
          </fieldset>
        </fieldset>
      </ubc-pick>
      <button>Save your courses</button>
    </form>
  </ubc-app>
</body>
</html>
```

## The boxes stay yours

- The choices are ordinary checkboxes or radio buttons in your form. The form posts them, with the script and without it.
- Your app can add, remove, tick or close a box at any time. The element shows it.
- When two choices have the same words, write `<small>` in each label, such as an email address. The list of what is chosen shows it too.

## In one field

Write `layout="field"`. A person types in a field, and chooses from a list below it. What is chosen shows in the field.

### Readings for a talk, chosen in one field

[Example: Readings for a talk, chosen in one field](examples/pick/field.html)

field.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Readings for your talk, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Your talk in week 5</h1>
    <p>Choose the readings that your talk is about. Your group sees them before class.</p>
    <form method="post" action="/talks/5">
      <ubc-pick name="reading" layout="field" max="4" required unit="readings">
        <fieldset>
          <legend>Readings for your talk</legend>
          <fieldset>
            <legend>Week 1. How we know</legend>
            <label><input type="checkbox" name="reading" value="r1-1"> Introduction <small>A Short History of Warming, 14 pages</small></label>
            <label><input type="checkbox" name="reading" value="r1-2"> The first measurements of carbon dioxide <small>Article, 9 pages</small></label>
            <label><input type="checkbox" name="reading" value="r1-3"> What tree rings remember <small>Chapter, 22 pages</small></label>
            <label><input type="checkbox" name="reading" value="r1-4"> Reading a graph with two axes <small>Guide, 6 pages</small></label>
            <label><input type="checkbox" name="reading" value="r1-5"> Why scientists disagree in public <small>Article, 11 pages</small></label>
          </fieldset>
          <fieldset>
            <legend>Week 2. Ice</legend>
            <label><input type="checkbox" name="reading" value="r2-1"> Introduction <small>Ice and Time, 18 pages</small></label>
            <label><input type="checkbox" name="reading" value="r2-2"> A year at a drilling camp <small>Diary, 25 pages</small></label>
            <label><input type="checkbox" name="reading" value="r2-3" checked> Air bubbles as an archive <small>Article, 12 pages</small></label>
            <label><input type="checkbox" name="reading" value="r2-4"> How fast can an ice sheet go? <small>Review, 30 pages</small></label>
          </fieldset>
          <fieldset>
            <legend>Week 3. Oceans</legend>
            <label><input type="checkbox" name="reading" value="r3-1"> The slow memory of the sea <small>Chapter, 19 pages</small></label>
            <label><input type="checkbox" name="reading" value="r3-2"> Shells in a more acid ocean <small>Article, 8 pages</small></label>
            <label><input type="checkbox" name="reading" value="r3-3"> Tides, storms and a delta <small>Case study, 16 pages</small></label>
            <label><input type="checkbox" name="reading" value="r3-4"> Fishing towns after the cod <small>Interviews, 27 pages</small></label>
          </fieldset>
          <fieldset>
            <legend>Week 4. Living with it</legend>
            <label><input type="checkbox" name="reading" value="r4-1"> Shade as a public service <small>Article, 7 pages</small></label>
            <label><input type="checkbox" name="reading" value="r4-2" checked> Moving a village <small>Case study, 21 pages</small></label>
            <label><input type="checkbox" name="reading" value="r4-3"> Who pays for a sea wall? <small>Policy brief, 10 pages</small></label>
            <label><input type="checkbox" name="reading" value="r4-4"> Farming with less rain <small>Chapter, 24 pages</small></label>
            <label><input type="checkbox" name="reading" value="r4-5"> Résumé of the city heat plan <small>Report, 13 pages</small></label>
          </fieldset>
        </fieldset>
      </ubc-pick>
      <button>Save the readings</button>
    </form>
  </ubc-app>
</body>
</html>
```

A sentence of your app inside the fieldset does not show in this layout, so write it beside the element.

A part of your app with `overflow: hidden`, and that is no dialog, cuts off the list. Do not put the element in one.

## The search

- A person types words in any order. Each word must be in the label, in the legend of its group, or in the `<small>`.
- Capitals and accents do not matter: “resume” finds “Résumé”.
- What is chosen stays chosen, and the form posts it, also when the search does not show it.
- Write `unit="objectives"`, in the plural. The search then says “Search 29 objectives”.

## At most so many

Write `max="3"` on the element. At three, a press on another box does nothing, and words say why. Remove one, and the others are open again.

Your server checks the limit too, because a person can send a form without the script.

## A choice that nobody can take away

Write `checked disabled` on the box. What is chosen shows it, with no button to remove it. It does not count for `max` or `required`.

A browser does not post a box with `disabled`. So your server adds this choice at each save. Without that, the save drops it.

## A list that is too long for a page

Do not write 2,000 people in a page. Write only the ones that are chosen, and let your server search.

### A search of 2,000 made-up people

[Example: A search of 2,000 made-up people](examples/pick/people.html)

people.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your group, Climate Science 201</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="find.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>Your group</h1>
    <form method="post" action="/group">
      <ubc-pick name="person" layout="list" max="6" required unit="people">
        <div slot="find">
          <label for="words">Search people</label>
          <input id="words" type="search" name="words">
          <button class="quiet" name="action" value="find" formnovalidate>Search</button>
        </div>
        <fieldset>
          <legend>People in your group</legend>
          <p>The search shows at most 50 people. Type more of a name to see fewer.</p>
          <label><input type="checkbox" name="person" value="p1037" checked disabled> Priya Ahmed <small>Your teaching assistant</small></label>
          <label><input type="checkbox" name="person" value="p1941" checked> Sam Lee <small>Chemistry, year 1</small></label>
        </fieldset>
      </ubc-pick>
      <button>Save the group</button>
    </form>
  </ubc-app>
</body>
</html>
```

find.js:

```js
// The script of an app. ubc-pick says what a person types, and this asks the server.
async function find(words, signal) {
  const response = await fetch(`/people/find?${new URLSearchParams({ words })}`, { signal })
  if (!response.ok) throw new Error(`The server answered ${response.status}`) // the element says that the search failed
  return response.json() // a list of { value, label, note }
}

document.addEventListener('ubc-pick-find', ({ target, detail }) => {
  if (target.name !== 'person') return // another ubc-pick of the page, which searches its own boxes
  detail.answer(find(detail.words, detail.signal)) // at once, before any `await`
})
```

The element sends `ubc-pick-find` when a person stops typing for a quarter of a second. Your script asks the server, and gives the promise to `detail.answer`:

find.js:

```js
// The script of an app. ubc-pick says what a person types, and this asks the server.
async function find(words, signal) {
  const response = await fetch(`/people/find?${new URLSearchParams({ words })}`, { signal })
  if (!response.ok) throw new Error(`The server answered ${response.status}`) // the element says that the search failed
  return response.json() // a list of { value, label, note }
}

document.addEventListener('ubc-pick-find', ({ target, detail }) => {
  if (target.name !== 'person') return // another ubc-pick of the page, which searches its own boxes
  detail.answer(find(detail.words, detail.signal)) // at once, before any `await`
})
```

- Call `answer` in the listener, before any `await`. When nobody calls it, the element searches the boxes in the page.
- Each choice has a `value` and a `label`. It can also have a `note`, a `group` and a `lang`.
- Each choice becomes a real box in your form. What is chosen stays there, and posts, also when a newer answer does not have it.
- Give `detail.signal` to `fetch`. It stops the request when the person types more.
- When the promise fails, or takes 15 seconds, the element says so, with a button to try again. So make it fail when the answer is not good.
- For one person from a server, write `max="1"`. What is found has checkboxes, unless the page has radio buttons already.
- After Back, the page has again what the person added and took away. All else is as your server writes it now. With `cache-control: no-store`, Firefox forgets what was not saved.
- For that, your form needs an `id`. When it has none, the element gives it one.
- After a reload, some browsers forget each tick that is not saved. They do the same with your own boxes.
- Each `ubc-pick` in the page sends this event. So look at `target.name` first, or another list gets people too.

### With no script

Write an ordinary search inside the element, in one part with `slot="find"`. Your server then answers with the page, and with the boxes that it found.

```html
<div slot="find">
<label for="words">Search people</label>
<input id="words" type="search" name="words">
<button class="quiet" name="action" value="find" formnovalidate>Search</button>
</div>
```

When the script runs, this part does not show, and the form does not post it. It also tells the element that a server searches. Then the search says “Search people”, with no number.

### What your server must do

1. Look first at who is signed in. Nobody else gets a name.
2. Decide whom this person may find, such as the people of their own class.
3. Give at most 50, and write that in the page.
4. Check each value that the form posts with the same rule as the search. Else anyone can post a value, and read the name in your answer.
5. Check how many there are.
6. Add the [locked choices](#locked) yourself.
7. When you refuse a form, send the page again with what was chosen.

This server needs only Node. Its sign-in believes everyone, so put your own there:

server.js:

```js
// A person chooses the people of a group from 2,000. A page of this server works with no script.
// It holds the groups in memory, so they are gone when the server stops. Your app keeps them in its database.
import { randomUUID } from 'node:crypto'
import { readFileSync, readdirSync, realpathSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { assetsDir } from 'ubc-web-components'
import { people, search } from './people.js'

/** The most people that one search gives, and the most that a person can choose. */
const mostFound = 50
const mostChosen = 6
const byValue = new Map(people.map((each) => [each.value, each]))

/**
 * Whether `me` may see the name of this person. The search, the page and the check of a post all ask this one function. With a rule in the
 * search only, anyone could post a value and read the name in the answer. Your app has its own rule here, such as "in the same class".
 */
const mayFind = (me, person) => person.value === me || !person.isPrivate
const find = (me, words) => search(words.slice(0, 100)).filter((person) => mayFind(me, person))
/** The people with these values. It leaves out a value that is wrong, a person who is gone, and one whom `me` may not find. */
const peopleOf = (me, values) => values.map((value) => byValue.get(value)).filter((person) => person && mayFind(me, person))

/** Who is in each group, and nobody takes out: the teaching assistant. The page shows this box closed, and a browser does not post a closed box. */
const locked = [{ ...byValue.get('p1037'), note: 'Your teaching assistant' }]
const isLocked = (value) => locked.some((person) => person.value === value)

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** Whether the post comes from a page of this app. Without this check, a page on another site can post as the person. */
function isFromHere({ 'sec-fetch-site': site, origin, host }) {
  return site ? site === 'same-origin' : !!origin && origin.replace(/^https?:\/\//, '') === host // behind a proxy, compare with the address of your app
}

const page = (title, main) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="/find.js"></script>
</head>
<body>
  <ubc-app name="Climate Science 201">
    <h1>${title}</h1>
${main}
  </ubc-app>
</body>
</html>`

const problem = (status, title, words) => ({ status, html: page(title, `<p>${words}</p>\n<p><a href="/group">Back to your group</a></p>`) })

const signInPage = page('Sign in first', `<p>Only people of this class can see the names.</p>
<form method="post" action="/sign-in"><button>Sign in</button></form>`)

/** `state` is `checked`, `checked disabled` or nothing. */
const box = ({ value, label, note }, state = '') =>
  `<label><input type="checkbox" name="person" value="${escape(value)}"${state && ` ${state}`}> ${escape(label)} <small>${escape(note)}</small></label>`

/**
 * `chosen` is a list of people. `words` is what a person searched for with no script. `said` is a message of the page.
 * What is chosen is in the page always, so the next post has it again.
 */
function groupPage(me, { chosen, words = '', said = '' }) {
  const found = find(me, words).filter((person) => !chosen.includes(person) && !isLocked(person.value))
  const shown = found.slice(0, mostFound)
  const news = !words.trim() ? '' : !found.length ? `Nobody else has “${escape(words)}”. Try ${/\s/.test(words.trim()) ? 'one' : 'another'} word.`
    : found.length > shown.length ? `Here are ${shown.length} of ${found.length} people. Type more of a name to see fewer.` : `${found.length} found.`
  return page('Your group', `${said}
<form method="post" action="/group">
  <ubc-pick name="person" layout="list" max="${mostChosen}" required unit="people">
    <div slot="find">
      <label for="words">Search people</label>
      <input id="words" type="search" name="words" value="${escape(words)}" maxlength="100">
      <button class="quiet" name="action" value="find" formnovalidate>Search</button>
      ${news && `<p>${news}</p>`}
    </div>
    <fieldset>
      <legend>People in your group</legend>
      <p>The search shows at most ${mostFound} people. Type more of a name to see fewer.</p>
      ${[...locked.map((each) => box(each, 'checked disabled')), ...chosen.map((each) => box(each, 'checked')), ...shown.map((each) => box(each))].join('\n      ')}
    </fieldset>
  </ubc-pick>
  <button>Save the group</button>
</form>`)
}

/** The groups, by the person who made each one. `saved` has the first ones: `{ person: [value, …] }`. */
export function makeGroups(saved = {}) {
  const groups = new Map(Object.entries(saved))

  function post(person, fields) {
    // The server adds who is locked, and takes no word of the post for it.
    const values = [...new Set(fields.getAll('person'))].filter((value) => !isLocked(value))
    // Anyone can send any value and any number of them. So the server has each rule too.
    const chosen = peopleOf(person, values)
    // The button Search of a page with no script. Nothing is saved yet.
    if (fields.get('action') === 'find') return { status: 200, html: groupPage(person, { chosen, words: fields.get('words') ?? '' }) }
    // The same words for a person who is not there and for one who is private. So nobody learns which it is.
    const wrong = chosen.length < values.length ? 'We do not know one of these people. Look at the group, and save it again.'
      : !chosen.length ? 'Choose at least one.'
      : chosen.length > mostChosen ? `Choose at most ${mostChosen}. You have ${chosen.length}.` : ''
    if (wrong) return { status: 422, html: groupPage(person, { chosen, said: `<ubc-message kind="failed">${wrong}</ubc-message>` }) }
    groups.set(person, chosen.map(({ value }) => value))
    return { status: 303, location: '/group?done=save' }
  }

  return {
    /** The values of all who are in the group. */
    of: (person) => [...locked.map(({ value }) => value), ...groups.get(person) ?? []],

    /** `person` is who is signed in, and `fields` is a URLSearchParams. It gives `{ status, html, json, location }`. */
    answer(person, { method, path, query, headers, fields }) {
      // First who the person is. This comes before all else, so nobody else gets a name.
      if (!person) return path === '/people/find' ? { status: 401, json: { error: 'Sign in first' } } : { status: 401, html: signInPage }
      if (method === 'POST' && !isFromHere(headers)) return problem(403, 'This did not come from our page', 'Nothing has changed.')
      if (path === '/people/find' && method === 'GET') return { status: 200, json: find(person, query.get('words') ?? '').slice(0, mostFound).map(({ value, label, note }) => ({ value, label, note })) }
      if (path !== '/group') return problem(404, 'There is no such page', 'Perhaps the address is wrong.')
      if (method === 'POST') return post(person, fields)
      if (method !== 'GET') return problem(405, 'We cannot do that here', 'Nothing has changed.')
      const said = query.get('done') === 'save' ? '<ubc-message kind="saved">The group is saved.</ubc-message>' : ''
      return { status: 200, html: groupPage(person, { chosen: peopleOf(person, groups.get(person) ?? []), said }) }
    },
  }
}

/** Reads an ordinary form. A form of this app is short, so a long one is refused: then it gives undefined.
 * It reads a long one to its end, and keeps none of it, because a browser shows the answer only after it has sent everything. */
async function readForm(request) {
  let body = ''
  let isLong = false
  for await (const piece of request.setEncoding('utf8')) {
    if (!isLong) body += piece
    if (body.length > 10_000) [isLong, body] = [true, '']
  }
  return isLong ? undefined : new URLSearchParams(body)
}

/** The server, with the rules of `makeGroups`. */
export function makeServer(groups) {
  // The files of the elements, by their address. In Express, `express.static(assetsDir)` does this.
  const kinds = { '.css': 'text/css', '.js': 'text/javascript' }
  const ui = new Map(readdirSync(assetsDir).filter((name) => extname(name) in kinds).map((name) => [`/ui/${name}`, readFileSync(join(assetsDir, name))]))
  ui.set('/find.js', readFileSync(new URL('find.js', import.meta.url)))

  return createServer(async (request, response) => {
    // All of the work is in this `try`. A fault outside it, as when the database is away, ends the server for everyone.
    try {
      // The browser loads files from this app only, runs no script that is written in the HTML, and sends to this app only.
      response.setHeader('content-security-policy', "default-src 'self'; form-action 'self'; frame-ancestors 'self'; base-uri 'none'")
      const url = URL.parse(request.url, 'http://localhost')
      if (!url) return response.writeHead(400).end()
      if (ui.has(url.pathname)) return response.writeHead(200, { 'content-type': `${kinds[extname(url.pathname)]}; charset=utf-8` }).end(ui.get(url.pathname))

      // Put the sign-in of your app here. This stand-in believes any name, and proves nothing.
      if (url.pathname === '/sign-in' && request.method === 'POST' && isFromHere(request.headers)) {
        // Add `Secure` to the cookie when your app has https.
        return response.writeHead(303, { location: '/group', 'set-cookie': `person=${randomUUID()}; HttpOnly; SameSite=Lax; Path=/` }).end()
      }
      const person = /(?:^|; )person=([\w-]+)/.exec(request.headers.cookie ?? '')?.[1]

      let fields
      try {
        if (request.method === 'POST') fields = await readForm(request)
      } catch {
        return response.destroy() // the browser went away while it sent the form
      }
      const { status, html = '', json, location } = request.method === 'POST' && !fields
        ? problem(413, 'This is too long', 'Nothing has changed.')
        : groups.answer(person, { method: request.method, path: url.pathname, query: url.searchParams, headers: request.headers, fields })
      // `no-store`: the names are for this person, and nobody finds them in the cache of a shared computer.
      response.writeHead(status, { 'content-type': json ? 'application/json' : 'text/html; charset=utf-8', 'cache-control': 'no-store', ...(location && { location }) })
        .end(json ? JSON.stringify(json) : html)
    } catch (error) {
      // A fault of our own. The log has all of it, and the person learns only that it went wrong.
      console.error(error)
      if (response.headersSent) return response.destroy() // a part of the answer is on its way, so there can be no other
      const { status, html } = problem(500, 'Something went wrong', 'Go back, and look at your group.')
      response.writeHead(status, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }).end(html)
    }
  })
}

function start() {
  const server = makeServer(makeGroups())
  server.listen(process.env.PORT ?? 3000, () => console.log(`http://localhost:${server.address().port}/group`))
}

// Only `node server.js` starts it. An import, as in a test, gets the rules alone.
if (process.argv[1] && realpathSync(process.argv[1]) === import.meta.filename) start()
```

Your database takes the place of this file:

people.js:

```js
// 2,000 made-up people. A rule makes them from lists of names. In your app, they are in a database, and it does the search.
const first = `Aisha Alejandro Amara Anna Arjun Beatriz Chen Chloé Daniel Diego Elif Emma Fatima Finn Grace Hana Hiro Ibrahim Ines Isaac
  Jasper Jin Kai Kateryna Kwame Lars Leila Lucas Maya Mei Mohammed Nadia Ngozi Noah Olivia Omar Priya Quinn Rosa Ruth Sam Sofía Tariq
  Thandi Uma Viktor Wei Yara Yusuf Zoë`.split(/\s+/)
const last = `Ahmed Baker Bergström Campbell Chan Charlie Cohen Das Dubois Evans Fraser García Haddad Ito Joseph Kaur Kim Kowalski
  Lee Li MacDonald Mensah Nguyen Núñez Okafor Park Patel Raman Rossi Sato Schmidt Singh Tanaka Tremblay Wong Yilmaz`.split(/\s+/)
const programs = ['Anthropology', 'Biology', 'Chemistry', 'Computer science', 'Economics', 'Forestry', 'Geography', 'History', 'Mathematics', 'Physics', 'Statistics']

// After 1,800 people the names come again, with another program. So `note` tells two people with one name apart.
export const people = Array.from({ length: 2000 }, (_, i) => ({
  value: `p${1001 + i}`,
  label: `${first[i % first.length]} ${last[Math.floor(i / first.length) % last.length]}`,
  note: `${programs[(i * 7) % programs.length]}, year ${1 + (i % 4)}`,
  isPrivate: i % 23 === 7, // this person asked that nobody finds them
}))

/** Capitals and accents do not matter, as in the search of the element. */
const fold = (text) => text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')

/** The people who have all of the words in their name or their note, in any order. With no words, nobody. */
export function search(words) {
  const all = fold(words).split(/\s+/).filter(Boolean)
  return all.length ? people.filter(({ label, note }) => all.every((word) => fold(`${label} ${note}`).includes(word))) : []
}
```

## The page moves once

Before the script comes, the page shows the whole list. Then the element shows what is chosen first, so the page below can move.

## How it works

Chooses one or several from a long list, such as people, courses or learning objectives. The choices are ordinary checkboxes or radio buttons in your form, as in `ubc-choice`. Radio buttons mean one, and checkboxes mean several.

Put a fieldset inside, with the name of the list in its legend. For groups, put a fieldset with its own legend around each group, inside the first one. When two choices have the same words, tell them apart with `<small>` in the label.

**The search** finds the choices that have all the words, in any order, in the label, the group or the `<small>`. Capitals and accents do not matter. What is chosen stays chosen when the search does not show it.

**At most so many.** At `max`, the element closes the other boxes, and words say why. This is not as in `ubc-choice`, which closes nothing. The closed boxes have `aria-disabled`, and never `disabled`, so a person can still reach them. Write `disabled` yourself for a choice that nobody can take. Your server checks the limit too.

**A list that is too long for a page.** Write only what is chosen in the page, and let your server search. Listen to `ubc-pick-find`, and call `detail.answer(…)` in the listener at once, with a promise of `{ value, label, group?, note?, lang? }[]`. What it finds becomes real boxes in your form. For a page with no script, write a search field and its button inside, in one part with `slot="find"`. The element does not show that part, and the form does not post it.

The page can move when the script comes, because the element shows the list in another way.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name that the form posts. Give each input the same name. If one is different, the element changes it and warns. |
| `layout` | `"sheet" \| "list" \| "field"` | How the list shows. The default is `sheet`. |
| `max` | `number` | The most choices that a person can make, with checkboxes. |
| `required` | `boolean` | The form needs at least one choice. |
| `unit` | `string` | What the choices are, in the plural, such as `objectives`. The default is "choices". |

### Methods

| Name | What it does |
|---|---|
| `choices()` | All the choices, as they are in the page now: `{ input, label, group, note }`. |
| `chosen()` | What is chosen now, in the order in which the person chose. |
| `set()` | Chooses this input, or takes it away, as a press does: the input sends `click`, `input` and `change`. It returns false when it is closed, or at the most. |

### Events

Each event bubbles. Its data is in `event.detail`.

| Name | Type | When it happens |
|---|---|---|
| `ubc-pick-find` | `CustomEvent<PickFind>` | A person stopped typing in the search. Give `signal` to `fetch`, and give the promise of the choices to `answer`. When nobody calls `answer`, the element searches the boxes in the page. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A fieldset with a legend, and one `<label><input> words</label>` for each choice. |
| `error` | The element puts its own error here, so that it is always in sight. Your app writes nothing here. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-background` | The background of an input. | `var(--ubc-color-page)` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |
| `--ubc-button-background` | The background of a main button. | `var(--ubc-color-action)` |
| `--ubc-button-text` | The words on a main button. | `var(--ubc-color-on-action)` |
| `--ubc-button-weight` | The weight of the words on a button. | `700` |
| `--ubc-button-quiet-text` | The words on a quiet button. | `var(--ubc-color-text)` |
| `--ubc-surface-radius` | The corners of a dialog or a surface. | `var(--ubc-radius)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-bad`, `--ubc-text-s`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`
