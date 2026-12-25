# Design: `ubc-question`

> **Status: Rich said yes on 2026-12-25:** *"approved, please use sub agents to build this, parallelizing as much as possible."*
> A fresh reader checked it as a builder on 2026-12-25. The gaps that they found are filled in.
> The drawings: https://claude.ai/artifact/JVGrsEisVikU3JpCPikUts

## What it is for
A quiz, a poll or an exam in any discipline asks more than "choose one". This element adds four kinds of question: put in order, match, fill the blank, and a number with its unit. `ubc-choice` stays for choosing, and `ubc-writing` for words. **When to take which:** take `ubc-choice` when a person picks from answers that you wrote, and `ubc-question` when they put in order, match, fill a blank or write a number. Developers and coding agents use it in many kinds of apps. So how it looks and works is ours, and marking is the app's.

## What Rich chose (2026-12-25)
| Question | Answer |
|---|---|
| Which design? | *"I like all of the question designs. Let's make a component that can handle all of those designs and allow the application developer to choose which one makes sense for them."* |
| In the core? | *"Yes, they should only load on pages that need them."* So it is an extra |
| Which courses? | *"all sorts of courses in all disciplines"*: short and long, with formulas and pictures, and without |
| After marking? | A mark on each line and the right answer beside a wrong one, by default. *"think an 'exam' mode where the answers ARE NOT shown until the end (the app can handle this logic, but the component needs to handle not showing the answer)"* |
| Where? | Phone, laptop and projector. Paper is *"an unlikely edge case"* |

## Approaches
1. **One element, with `kind` and `layout` (chosen by us, for Rich's "a component").** It is like `ubc-choice`, which has `kind` too. Fields, errors, marks and spoken words are written once.
2. An element for each kind, such as `ubc-order`. Four names to learn, and four sections in the guide.
3. An element for each look. A change of look would mean new HTML. Rich wants the developer to choose, so it must be one word.

## The looks
| `layout` | How a person answers | Use it when |
|---|---|---|
| `turns` (default, our choice) | One small question after another. The answer grows above it, and each part has *Change* | Phones, a projector, short choices |
| `lines` | A form with everything in sight. Lines move with up and down buttons | Exams, long texts, many questions on a page |
| `pieces` | Press a piece, and it goes to the next empty place | Short words, formulas, pictures |

The HTML is the same for each look, and each look takes all four kinds. So no pair of `kind` and `layout` is wrong, and a quiz can set one look for all. But some pairs look the same, and we build those once:

| Kind | `turns` | `lines` | `pieces` |
|---|---|---|---|
| `order`, `match` | Its own | Its own | Its own |
| `blank`, to choose | Choices below the sentence, one blank at a time | A list in the sentence | A row of words for each blank |
| `blank`, to type | One large field below the sentence | A field in the sentence | **As `lines`** |
| `number` | A large field, and units as choices | A field and its unit as one control | **As `turns`** |

An unknown `layout` gives a warning, and the default. No look needs a drag. In `lines`, a mouse or a finger can also drag a line by its number, as in the drawing. In `pieces`, only a mouse can, because a finger scrolls there.

## How a developer uses it
```html
<ubc-question kind="order" layout="turns" required>
  <fieldset>
    <legend><h2>Put the steps in order.</h2> <small>Start at the sea.</small></legend>
    <ol>
      <li><label for="w1">Condensation</label>
        <select id="w1" name="w1"><option value="">Place</option><option>1</option><option>2</option></select></li>
      …
    </ol>
  </fieldset>
</ubc-question>
```
| Kind | The HTML inside | It posts |
|---|---|---|
| `order` | An `<ol>`. Each line has a label and a list of places | The place of each line |
| `match` | A `<ul>`. Each line has a label and a list of partners | The partner of each line |
| `blank` | A paragraph. Each blank is an `<input>`, or a `<select>` to choose | Each blank |
| `number` | An `<input>`, and its unit as words, a `<select>` or a second `<input>` | The number as typed, and the unit |

- **Settings:** `kind`, `layout`, `required`, and `shared` for a match where two lines can have the same partner. Partners can be left over.
- **Formulas and pictures of partners:** a native list cannot show them. So each option has the name in words, and a list has the drawings: `<ul data-partners><li data-value="2">…</li></ul>`. `data-value` is the `value` of the option, never its place in the list, so a server can shuffle both.
- **A line that is a formula or a picture** has `data-name="Graph A"` on its `<li>`. Buttons, errors and spoken words use that name. No name may give the answer away.
- **The same partner twice, without `shared`,** is an error in words in `lines`, and the form stops. In `turns` and `pieces` it cannot happen. Say in the question if a partner can be used more than once.
- **With no script** each kind is an ordinary form and posts the same fields. Two lines can then have the same place or partner, so the server checks.

**A marked question**, as the server sends it. All the words are the app's own, and it reads well with no script:
```html
<fieldset disabled>
  <legend>…</legend>
  <p data-mark="partly">Partly right. 2 of 4 lines are right.</p>
  <ul>
    <li><label for="c1">Ribosome</label> <select id="c1" name="c1">…</select>
      <small data-mark="wrong">Not right.</small>
      <small data-answer="4">The answer is Builds proteins.</small></li>
  </ul>
  <div data-explains="question">…</div>
</fieldset>
```
- `data-mark` and `data-explains` are those of `ubc-choice`. A mark stands after its field: a line, a blank, the number or the unit. So a right number with a wrong unit has two marks.
- `data-answer` is new. It holds the right answer in words, with a formula or a picture if it needs one. With `order` and `match`, its value is the right `value`, so `pieces` can draw the right piece beside the wrong one. In an order the words name the place: *Its place is 4.*
- Without `data-answer`, the page shows only the mark. With no `data-mark` at all, it shows only what the person sent.

## The states
- **Not answered** is always clear. In `lines` the first order that a person sees is not an answer: they move a line, or tick *This order is my answer*.
- **A part is missing:** the form stops, the words say how many parts are left, and the focus goes to the first.
- **Sent, no result yet:** `<fieldset disabled>` and no marks. The person sees their own answer and nothing else. This is the exam.
- **Marked:** as in `ubc-choice`. The server writes the marks with `data-mark`, and the right answer only when it wants to show it. With no right answer in the HTML, the page shows only the marks.
- **A mark in a question that is still open** closes the question and warns the developer, as `ubc-choice` does.
- Back, a reload and a refused form keep the answer, because the real fields keep it.

## The number
The page never changes what a person typed, and posts it as it is. It shows how it reads `3e8` or `3 x 10^8`: *3 × 10⁸*. One function does this in the page and on the server: `readNumber`, from `ubc-web-components/node`. So both always agree. The app decides how near is right.

| Typed | Read as |
|---|---|
| `0.5`, `0,5`, `,5` | 0.5 |
| `3,14` | 3.14 |
| `0,125` | 0.125: a number with 0 before the comma is not in thousands |
| `1.000` | 1: a point is always a decimal point |
| `1 000`, `1,234.5`, `1.234,5`, `1,234,567` | 1000, 1234.5, 1234.5, 1234567 |
| `3e8`, `3 x 10^8`, `3·10⁸`, `−4` | The number |
| `1,000`, `3,142`, `12,500` | Unclear: 12,500 is 12500 in English and 12.5 in French. Also with a power of ten: `1,602 × 10⁻¹⁹` |
| `1/2`, `5 km`, `five` | Not a number |

- `readNumber` gives `{ number }` or `{ problem: 'unclear' }` or `{ problem: 'not a number' }`.
- Rich, on `12,500`: *"I think it's okay to reject it and ask the student to write the full number they want without a comma, to ensure we know what they mean."*
- Both problems stop the form, with words: *Do you mean 12500 or 12.5? Write it without a comma.* *Write only the number.* A person can then mend it, and no exam answer is read wrongly.
- When the time is up, an app can still take what is there: `form.submit()` asks for no check. The docs say so.
- A fraction or a word as the answer is a `blank`.

## What a server must do, and our docs say
Shuffle the lines and partners. Never put the right order in the HTML, an `id`, a `value` or a script. Check that each value is one that the page offered. Mark the answer, and send marks only after the answer. The docs have an example server.

## What it costs
In the drawings, the scripts are 4 to 6 KB for each look, and the styles about 3 KB, compressed. The looks can share the fields, the keyboard, the spoken words, the errors and the marks. The coordinator allows 17,000 bytes, about as much as the chat and the upload have. A page with a question loads all three looks. A page without one loads only a few styles.

If two looks and the shared part show that 17,000 is not enough, we stop before the third. We bring the size of each look, and the third can have a file of its own.

What the coordinator asks, and we agree:
- The styles of the looks are in the script, in `@layer ubc`, so one class of an app still wins. The fields stay in the page, so the script adds one stylesheet to the document. A small helper in `src/` does this, and `ubc-menu` uses it too. `theme.css` has only what shows before the script, without it, and on paper.
- The page does not jump when the script comes. Nothing above or at the top of the question moves. The styles before the script give each look about its later height. Where a look cannot keep it, what is below moves once, and the docs say how much. A test holds the script back and measures this.
- With no script, each kind is a complete form.

## Left out
Marking in the page. Points. A time limit: `ubc-timer`. One tray of words for several blanks. Tests for paper beyond "it prints and can be read".
