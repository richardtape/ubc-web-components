# Long list: build with it `ubc-pick`

## The smallest example {#smallest}

### Learning objectives, in groups by week

[Example: Learning objectives, in groups by week](examples/pick/smallest.html)

[smallest.html](code/pick/smallest.html.txt): the whole file, 4,552 characters.

- Put a fieldset inside, with the name of the list in its legend.
- For groups, put a fieldset with its own legend around each group, inside the first one.
- Radio buttons mean one, and checkboxes mean several.
- Give each input the `name` of the element. If one is different, the element changes it and warns.
- With `required`, the form needs at least one choice.

### The boxes stay yours {#boxes}

- The choices are ordinary checkboxes or radio buttons in your form. The form posts them, with the script and without it.
- Your app can add, remove, tick or close a box at any time. The element shows it.
- When two choices have the same words, write `<small>` in each label, such as an email address. The list of what is chosen shows it too.

## Layouts {#layouts}

Each layout uses the same HTML, so you can change it with one word: `layout="list"`.

- `sheet` shows what is chosen, and a button that opens the whole list. Take it for most pages, and for phones. It is the default.
- `list` shows the list at all times, with what is chosen. Take it when this choice is the main task of the page.
- `field` is one field, with a list below it. Take it in a form with other fields, for people who know the name.

[The smallest example](#smallest) has the layout `sheet`.

### The list always in the page {#list}

Write `layout="list"`. What is chosen is beside the list. In a narrow place it is above the list.

### Courses, with the list always in the page

[Example: Courses, with the list always in the page](examples/pick/list.html)

[list.html](code/pick/list.html.txt): the whole file, 4,322 characters.

### In one field {#field}

Write `layout="field"`. A person types in a field, and chooses from a list below it. What is chosen shows in the field.

### Readings for a talk, chosen in one field

[Example: Readings for a talk, chosen in one field](examples/pick/field.html)

[field.html](code/pick/field.html.txt): the whole file, 3,669 characters.

A sentence of your app inside the fieldset does not show in this layout, so write it beside the element.

A part of your app with `overflow: hidden`, and that is no dialog, cuts off the list. Do not put the element in one.

## Data and events {#data}

What is chosen is in the boxes, and the form posts it. The element has one event, `ubc-pick-find`, for [a search on your server](#find).

A script can read and change the choices with `choices()`, `chosen()` and `set()`. [The reference](ubc-pick-reference.md#methods) says what each one does.

### The search {#search}

- A person types words in any order. Each word must be in the label, in the legend of its group, or in the `<small>`.
- Capitals and accents do not matter: “resume” finds “Résumé”.
- What is chosen stays chosen, and the form posts it, also when the search does not show it.
- Write `unit="objectives"`, in the plural. The search then says “Search 29 objectives”.

### At most so many {#most}

Write `max="3"` on the element. At three, a press on another box does nothing, and words say why. Remove one, and the others are open again.

Your server checks the limit too, because a person can send a form without the script.

### A choice that nobody can take away {#locked}

Write `checked disabled` on the box. What is chosen shows it, with no button to remove it. It does not count for `max` or `required`.

A browser does not post a box with `disabled`. So your server adds this choice at each save. Without that, the save drops it.

### A search on your server {#find}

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

## What your server does {#server}

The server takes the post of the form, and checks it again. It checks [the limit](#most), and adds each [locked choice](#locked).

### A list that is too long for a page {#long}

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

[A search on your server](#find) has the script of the page. [A search with no script](#plain) has the part for a page where the script does not run.

### What your server must do {#rules}

1. Look first at who is signed in. Nobody else gets a name.
2. Decide whom this person may find, such as the people of their own class.
3. Give at most 50, and write that in the page.
4. Check each value that the form posts with the same rule as the search. Else anyone can post a value, and read the name in your answer.
5. Check how many there are.
6. Add the [locked choices](#locked) yourself.
7. When you refuse a form, send the page again with what was chosen.

This server needs only Node. Its sign-in believes everyone, so put your own there:

[server.js](code/pick/server.js.txt): the whole file, 11,502 characters.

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

## When things go wrong {#wrong}

- **Nothing is chosen, and the list is `required`.** The form stops, says why in the page, and moves the focus there.
- **A person presses another box at the limit.** The press does nothing, and words say why. [At most so many](#most) says more.
- **A script chooses more than the limit.** The form stops, and words say why.
- **The search finds nothing.** Words say so, and a button clears the search.
- **The search on your server fails, or is slow.** The element says so, with a button to try again. [A search on your server](#find) says when.
- **An answer to an old search comes late.** The element drops it.
- **The person goes back, or loads the page again.** [A search on your server](#find) says what the page then has.
- **The HTML has a mistake.** An unknown `layout` warns, and gives the default.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- In `sheet`, the focus goes to the search, stays inside the dialog, and comes back. *Done* and Escape keep the ticks.
- In `list`, the list scrolls in its own place by keyboard. A box with the focus is in sight there.
- In `list`, the Tab key goes the same way as the parts show. Enter in the search does not send the form.
- In `field`, Enter changes only what the person pointed at with words or keys.
- In `field`, Escape closes the list, and not the dialog around it. The next Escape closes the dialog.
- In `field`, a key of an input method for Japanese or Chinese chooses nothing and removes nothing.
- After *Remove* by keyboard, the focus goes to the next one, then to the last, then to the element.
- At the limit, the other boxes have `aria-disabled`, and never `disabled`. So a person can still reach them.
- In `sheet`, the dialog says the limit in sight, and to a screen reader.
- When two people have one name, the `<small>` tells them apart, also in what is chosen.
- A slow search on a server, one that fails, and one that finds nothing each say so in words.
- When `sheet` or `field` is open, each control has 44 px, wide and at 320 px, in light and in dark.
- In `list`, at 320 px with text of 200%, the search, a box and *Remove* are in reach.
- In each layout, at 320 px with text of 200%, no word of what is chosen is broken.
- In `sheet`, the keyboard of a phone does not cover *Done*.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The boxes are ordinary HTML in your form. So the form posts the same with the script and without it.

### The page moves once {#moves}

Before the script comes, the page shows the whole list. Then the element shows what is chosen first, so the page below can move.

### A search with no script {#plain}

Write an ordinary search inside the element, in one part with `slot="find"`. Your server then answers with the page, and with the boxes that it found.

```html
<div slot="find">
<label for="words">Search people</label>
<input id="words" type="search" name="words">
<button class="quiet" name="action" value="find" formnovalidate>Search</button>
</div>
```

When the script runs, this part does not show, and the form does not post it. It also tells the element that a server searches. Then the search says “Search people”, with no number.

## Limits {#limits}

- A page can have up to about 300 choices. For more, [your server searches](#long).
- `max` is for checkboxes. [Your server checks the limit too](#most).
- At the limit, the other boxes get `aria-disabled`. This is not as in [ubc-choice](ubc-choice.md), which closes nothing.
- A browser does not post [a locked choice](#locked). Your server adds it.
- `layout="field"` does not show a sentence of your app inside the fieldset. A part with `overflow: hidden` [cuts off its list](#field).
- The page can [move once](#moves), when the script comes.
- The words that the element adds are in English.
