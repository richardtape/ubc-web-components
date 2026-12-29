# Your own colours

One value gives an app the colours of a department. A theme can change the whole look, and no element changes.

## Use your department's colours {#department}

1. Write a stylesheet, such as `own.css`, with this line.

```
:root {
```

2. Replace `#00703c` with the colour of your department.
3. Load the stylesheet after `theme.css`, on every page.

```html
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="own.css">
```

4. Install the tool that the check uses. Do this one time: `npm install --save-dev playwright-core`.
5. Run the check: `npx ubc-check-theme own.css`. It needs Chrome or Edge on the computer.
6. When the check gives other values, copy them into the stylesheet, and run it again.

### One colour, and round corners

[Example: One colour, and round corners](examples/theme/own.html)

own.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Our own colours</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="own.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Forest ecology" person="Ada Lee" sign-out="#sign-out">
    <h1>Plan your field day</h1>
    <p>This page has theme.css, and then a small stylesheet of its own.</p>
    <form action="own.html">
      <label>Your group <input name="group"></label>
      <button>Save</button>
      <button type="reset" class="quiet">Start again</button>
    </form>
  </ubc-app>
</body>
</html>
```

own.css:

```css
/* Load this after theme.css. The first value gives all of the colours, in light and in dark. The second one is the corners. */
:root {
  --ubc-color-brand: #00703c;
  --ubc-radius: 0.75rem;
}
```

We make the other colours from this one value, for light and for dark. They are the colours of the page, words, lines, links, buttons and charts.

Each one has the hue of your colour, at a lightness that is easy to read. So any sRGB colour is safe, such as `#00703c`. Do not use a colour from a wider range, such as `color(display-p3 0 1 0)`.

Links and buttons have exactly your colour where people can read it:

- On a light page, when your colour is dark enough. If it is not, they have a darker shade.
- On a dark page, when your colour is light enough. If it is not, they have a lighter shade.

Most colours are right for one of the two only. The check tells you which shade it uses, and why.

The colours for good news, warnings and bad news stay the same.

### Two colours {#two}

1. Set `--ubc-color-brand` to the colour for the words and the dark page.
2. Set `--ubc-color-action` to the colour for links, buttons and charts.
3. Give that one a shade for light and a shade for dark: `light-dark(#8a3b00, #ffb27a)`.
4. Run the check. For each colour that fails, it gives the nearest shade that passes.

## One part of a page with its own colour {#part}

A brand colour works in two places: on `:root`, and on an element with the attribute `data-ubc-brand`. In all other places it changes nothing.

1. Write `data-ubc-brand` on the part, such as a `<section>` or a `<ubc-stage>`.
2. Set `--ubc-color-brand` for that part in your stylesheet.
3. Put the same colour on `:root` in a separate stylesheet, and run the check on that one.

The check sees `:root` only, so it cannot check the part itself.

### Two departments on one page

[Example: Two departments on one page](examples/theme/part.html)

part.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Two departments on one page</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="part.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Open house">
    <h1>Two talks today</h1>
    <section data-ubc-brand class="biology">
      <h2>Biology: life in a drop of water</h2>
      <p>Room 2000, at 1 pm. <a href="#biology">Read about the talk</a>.</p>
      <p><button>Keep a seat in biology</button></p>
    </section>
    <section data-ubc-brand class="history">
      <h2>History: letters from the harbour</h2>
      <p>Room 1200, at 3 pm. <a href="#history">Read about the talk</a>.</p>
      <p><button>Keep a seat in history</button></p>
    </section>
  </ubc-app>
</body>
</html>
```

part.css:

```css
/* The page is blue. A part with the attribute data-ubc-brand has its own colour. */
.biology { --ubc-color-brand: #00703c }
.history { --ubc-color-brand: #8a1538 }
.biology, .history { padding: var(--ubc-space-4); margin-block-end: var(--ubc-space-4); border: 1px solid var(--ubc-color-line); border-radius: var(--ubc-radius) }
.biology h2, .history h2 { margin-block-start: 0 }
```

The part does not take a colour such as `--ubc-color-action` from `:root`. If you set one there, set it again for the part.

## A bright colour {#bright}

A bright colour, such as `#8bc34a`, cannot be words or links on a white page. People cannot read it there.

1. Set `--ubc-color-brand` to your bright colour. We make the darker shades.
2. Put the bright colour behind dark words, such as in the header.
3. Run the check.

### A bright header with dark words

[Example: A bright header with dark words](examples/theme/bright.html)

bright.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>A bright colour</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <link rel="stylesheet" href="bright.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Garden club" person="Ada Lee" sign-out="#sign-out">
    <a slot="nav" href="bright.html">Plots</a>
    <a slot="nav" href="#people">People</a>
    <h1>Choose a plot</h1>
    <p>Each plot is free until June. <a href="#rules">Read the rules</a> first.</p>
    <form action="bright.html">
      <label>Your name <input name="person"></label>
      <button>Take a plot</button>
      <button type="reset" class="quiet">Start again</button>
    </form>
  </ubc-app>
</body>
</html>
```

bright.css:

```css
/* A bright colour, in the place where it can be: behind dark words. Links and buttons get a darker shade of it on a light page. */
:root {
  --ubc-color-brand: #8bc34a;
  --ubc-header-background: #8bc34a;
  --ubc-header-text: #142800;
}
```

## A whole theme {#theme}

A theme is one stylesheet that sets named values in `:root`. It has no other rules. These four show one app in different looks.

[The same pages in six looks](examples/themes/index.html) has a projector, a presenter, a phone and a course site in each theme, in light and in dark.

### Quiet page

[Example: Quiet page](examples/themes/quiet-page/projector.html)

quiet-page.css:

```css
/* Quiet page. For any class where the question matters most, such as a small lecture or a tutorial.
   White, light letters, and one thin blue line for each answer. The question is beside its answers.
   These values do the most: the stage columns, the heading weight, and the size and room of a bar. */
:root {
  --ubc-color-page: light-dark(#ffffff, #001a38);
  --ubc-color-surface: light-dark(#f1f5fa, #0b2c50);
  --ubc-color-muted: light-dark(#52637a, #a9bdd4);
  --ubc-color-line: light-dark(#d5dde7, #2a4a70);
  --ubc-radius: 2px;

  --ubc-text-m: 1.0625rem;
  --ubc-text-stage: max(2.5rem, 0.5rem + min(4.25vw, 7.6vh));

  --ubc-heading-weight: 400;
  --ubc-heading-letter-spacing: -0.022em;
  --ubc-subheading-weight: 500;
  --ubc-button-weight: 500;
  --ubc-button-quiet-text: var(--ubc-color-action);
  --ubc-control-edge-width: 1px;

  --ubc-header-background: var(--ubc-color-page);
  --ubc-header-text: var(--ubc-color-text);
  --ubc-side-background: var(--ubc-color-page);
  --ubc-side-edge: var(--ubc-color-line);
  --ubc-side-current-background: transparent;
  --ubc-side-current-text: var(--ubc-color-action);
  --ubc-side-current-edge: var(--ubc-color-action);

  --ubc-stage-columns: minmax(0, 5fr) minmax(0, 6fr);
  --ubc-stage-padding: 7vh 5vw 0;
  --ubc-stage-gap: 3vh 7vw;
  --ubc-stage-aside-align: start;

  --ubc-chart-bar: var(--ubc-color-action);
  --ubc-chart-track: var(--ubc-color-line);
  --ubc-chart-edge: transparent;
  --ubc-chart-gap: 0.45em;
  --ubc-chart-radius: 0;
  --ubc-chart-bar-size: 0.35em;
  --ubc-chart-bar-room: 0.35em;
  --ubc-chart-words-align: end;
  --ubc-chart-words-inset: 0;
  --ubc-chart-label-weight: 400;
  --ubc-chart-count-weight: 400;

  --ubc-choice-background: transparent;
  --ubc-choice-radius: 0;
  --ubc-choice-gap: 0;
  --ubc-choice-padding: 0px;
  --ubc-choice-weight: 400;
  --ubc-choice-edge-width: 0 0 1px;
  --ubc-choice-chosen-background: transparent;
  --ubc-choice-chosen-text: var(--ubc-color-action);
  --ubc-choice-chosen-weight: 600;
  --ubc-choice-chosen-edge-width: 0 0 3px;

  --ubc-cards-weight: 400;
  --ubc-table-stripe: transparent;
  --ubc-table-line: var(--ubc-color-line);
  --ubc-table-inset: 0px;
  --ubc-table-first-row-weight: 500;
  --ubc-table-first-row-line-width: 1px;
  --ubc-table-first-column-weight: 400;
}
```

### Back row

[Example: Back row](examples/themes/back-row/projector.html)

back-row.css:

```css
/* Back row. For a very large hall, where the last row is forty metres away.
   It is made like a road sign: narrow, heavy letters, so that more of them fit at a larger size,
   and black on yellow for the one thing to read first.
   These values do the most: the font, the size of the question, and the band behind it. */
:root {
  --ubc-color-page: light-dark(#ffffff, #3a4149);
  --ubc-color-surface: light-dark(#eeefed, #4a525c);
  --ubc-color-text: light-dark(#111111, #ffffff);
  --ubc-color-muted: light-dark(#4a4a4a, #dde1e5);
  --ubc-color-line: light-dark(#bdbdbd, #6d7782);
  --ubc-color-control: light-dark(#5c5c5c, #bcc3cb);
  --ubc-color-action: light-dark(#111111, #ffcd00);
  --ubc-color-on-action: light-dark(#ffffff, #111111);
  --ubc-color-focus: light-dark(#0050c8, #8cc2ff);

  --ubc-font: "Avenir Next Condensed", "Roboto Condensed", "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif;
  --ubc-text-s: 1.0625rem;
  --ubc-text-m: 1.1875rem;
  --ubc-text-l: 1.75rem;
  --ubc-text-xl: clamp(2.5rem, 1.9rem + 2.4vw, 4rem);
  --ubc-text-stage: max(2.75rem, 1rem + min(6.6vw, 11.5vh));
  --ubc-line-height: 1.4;
  --ubc-radius: 0;

  --ubc-heading-letter-spacing: -0.012em;
  --ubc-control-height: 3.5rem;
  --ubc-control-edge-width: 3px;
  --ubc-button-weight: 800;

  --ubc-header-background: #ffcd00;
  --ubc-header-text: #111111;
  --ubc-side-background: var(--ubc-color-page);
  --ubc-side-edge: var(--ubc-color-text);
  --ubc-side-current-background: #ffcd00;
  --ubc-side-current-text: #111111;
  --ubc-side-current-edge: light-dark(#111111, #ffcd00);
  --ubc-footer-background: #111111;
  --ubc-footer-text: #ffffff;
  --ubc-footer-edge: #111111;

  --ubc-stage-gap: 4vh 5vw;
  --ubc-stage-title-background: #ffcd00;
  --ubc-stage-title-text: #111111;
  --ubc-stage-note-text: #111111;
  --ubc-stage-padding: 2.5vh 3vw 0;

  --ubc-chart-bar: light-dark(#111111, #ffcd00);
  --ubc-chart-track: light-dark(#d9d9d6, #5a646f);
  --ubc-chart-edge: transparent;
  --ubc-chart-bar-size: 0.3em;
  --ubc-chart-bar-room: 0.3em;
  --ubc-chart-gap: 0;
  --ubc-chart-words-align: end;
  --ubc-chart-words-inset: 0;
  --ubc-chart-label-weight: 700;

  --ubc-choice-background: transparent;
  --ubc-choice-gap: 0.5rem;
  --ubc-choice-weight: 700;
  --ubc-choice-edge-width: 3px;
  --ubc-choice-chosen-background: #ffcd00;
  --ubc-choice-chosen-text: #111111;
  --ubc-choice-chosen-edge: light-dark(#111111, #ffcd00);

  --ubc-cards-weight: 700;
  --ubc-cards-line: var(--ubc-color-text);
  --ubc-table-stripe: transparent;
  --ubc-table-line: var(--ubc-color-line);
  --ubc-table-inset: 0px;
  --ubc-table-first-row-line-width: 4px;
  --ubc-table-first-column-weight: 700;
}
```

### Lab bench

[Example: Lab bench](examples/themes/lab-bench/projector.html)

lab-bench.css:

```css
/* Lab bench. For a page that people use all through a lab, beside other windows on a laptop.
   Small letters that are easy to read, little space, and a table with rules, like a page of a lab book.
   The violet is the colour of the stain that the first lab in biology uses.
   These values do the most: the text sizes, the spaces, and the first row of a table.
   The fourth colour of a plot is a stronger violet in dark. Ours is hard to tell from the links. */
:root {
  --ubc-color-page: light-dark(#ffffff, #1b1530);
  --ubc-color-surface: light-dark(#f0edf7, #2a2247);
  --ubc-color-text: light-dark(#1e1733, #ffffff);
  --ubc-color-muted: light-dark(#585069, #bdb4d3);
  --ubc-color-line: light-dark(#cbc4dc, #4d4273);
  --ubc-color-control: light-dark(#766c8d, #978cb5);
  --ubc-color-action: light-dark(#5b2a9d, #c7a8ff);
  --ubc-color-on-action: light-dark(#ffffff, #1b1530);
  --ubc-plot-4: light-dark(#8a3ffc, #c95ffd);

  --ubc-font: Tahoma, "Segoe UI", Roboto, "DejaVu Sans Condensed", sans-serif;
  --ubc-text-s: 0.75rem;
  --ubc-text-m: 0.875rem;
  --ubc-text-l: 1.0625rem;
  --ubc-text-xl: 1.375rem;
  --ubc-text-stage: max(2.375rem, 0.75rem + min(3.2vw, 5.6vh));
  --ubc-space-3: 0.625rem;
  --ubc-space-4: 0.875rem;
  --ubc-space-5: 1.25rem;
  --ubc-space-6: 2rem;
  --ubc-line-height: 1.4;
  --ubc-radius: 2px;
  --ubc-page-width: 84rem;

  --ubc-heading-width: 48ch;
  --ubc-heading-weight: 700;
  --ubc-heading-letter-spacing: 0;
  --ubc-subheading-letter-spacing: 0;
  --ubc-control-height: 2.75rem;
  --ubc-control-edge-width: 1px;

  --ubc-header-background: light-dark(#5b2a9d, #3b2670);
  --ubc-header-text: #ffffff;
  --ubc-side-width: 13rem;
  --ubc-side-edge: var(--ubc-color-line);
  --ubc-side-current-background: light-dark(#e3dbf3, #3b2f63);
  --ubc-side-current-text: var(--ubc-color-action);
  --ubc-side-current-edge: var(--ubc-color-action);
  --ubc-aside-width: 15rem;

  --ubc-stage-columns: minmax(0, 1fr) minmax(0, 2fr);
  --ubc-stage-padding: 3.5vh 2.5vw 0;
  --ubc-stage-gap: 2vh 3vw;

  --ubc-chart-radius: 0;
  --ubc-chart-row-height: 2rem;
  --ubc-chart-gap: 2px;
  --ubc-chart-words-inset: 0.6em;
  --ubc-chart-label-weight: 400;
  --ubc-chart-count-weight: 700;

  --ubc-choice-background: transparent;
  --ubc-choice-gap: 0.25rem;
  --ubc-choice-padding: 0.75rem;
  --ubc-choice-weight: 400;

  --ubc-cards-column: 14em;
  --ubc-cards-weight: 400;
  --ubc-table-cell-padding: 0.375rem;
  --ubc-table-stripe: transparent;
  --ubc-table-line: var(--ubc-color-line);
  --ubc-table-first-row-background: light-dark(#e3dbf3, #3b2f63);
  --ubc-table-first-row-weight: 700;
  --ubc-table-first-row-line: var(--ubc-color-action);
  --ubc-table-first-column-text: var(--ubc-color-action);
  --ubc-table-first-column-weight: 400;
  --ubc-table-first-column-line-width: 1px;
}
```

### Language class

[Example: Language class](examples/themes/language-class/projector.html)

language-class.css:

```css
/* Language class. For a class that talks: conversation, reading aloud, short answers.
   Each answer is a speech bubble on a coloured wall. The letters have serifs, because a person who learns
   a language must tell I, l and 1 apart, and must see each accent.
   These values do the most: the page colour, the corners, and the background of cards and choices.
   One square corner makes the bubble: at the end for your own answer, and at the start for what others wrote.
   The third colour of a plot is a darker green in light, so that it shows on the coloured wall. */
:root {
  --ubc-color-page: light-dark(#bfe6e3, #0c3f44);
  --ubc-color-surface: light-dark(#ffffff, #155258);
  --ubc-color-text: light-dark(#052d31, #ffffff);
  --ubc-color-muted: light-dark(#2f5558, #b9dcdb);
  --ubc-color-line: light-dark(#8cc4c1, #2f7479);
  --ubc-color-control: light-dark(#467478, #86bcbd);
  --ubc-color-action: light-dark(#a3104f, #ffb3cf);
  --ubc-color-on-action: light-dark(#ffffff, #0c3f44);
  --ubc-color-focus: light-dark(#a3104f, #ffffff);
  --ubc-color-good: light-dark(#075c33, #8fe6b4);
  --ubc-color-warn: light-dark(#744000, #ffd27d);
  --ubc-color-bad: light-dark(#9c1812, #ffc2bb);
  --ubc-plot-3: light-dark(#098d78, #00a888);

  --ubc-font: Charter, "Bitstream Charter", "Iowan Old Style", Cambria, Georgia, serif;
  --ubc-text-s: 1rem;
  --ubc-text-m: 1.125rem;
  --ubc-text-l: 1.5rem;
  --ubc-text-xl: clamp(2rem, 1.7rem + 1.5vw, 3rem);
  --ubc-line-height: 1.6;
  --ubc-radius: 1.5rem;

  --ubc-heading-weight: 700;
  --ubc-heading-letter-spacing: -0.012em;
  --ubc-control-height: 3.25rem;
  --ubc-control-radius: 2rem;
  --ubc-control-background: light-dark(#ffffff, #0c3f44);

  --ubc-header-background: var(--ubc-color-page);
  --ubc-header-text: var(--ubc-color-text);
  --ubc-side-background: var(--ubc-color-page);
  --ubc-side-current-background: var(--ubc-color-action);
  --ubc-side-current-text: var(--ubc-color-on-action);
  --ubc-footer-edge: transparent;

  --ubc-stage-gap: 4.5vh 5vw;
  --ubc-chart-track: light-dark(#ffffff, #08292d);
  --ubc-chart-edge: transparent;
  --ubc-chart-radius: 10rem;
  --ubc-chart-bar-radius: 10rem;
  --ubc-chart-gap: 0.4em;
  --ubc-chart-words-inset: 1.1em;

  --ubc-choice-radius: 1.5rem 1.5rem 0.125rem 1.5rem;
  --ubc-choice-edge-width: 2px;
  --ubc-choice-padding: 1.25rem;

  --ubc-cards-background: var(--ubc-color-surface);
  --ubc-cards-padding: 1.1em;
  --ubc-cards-radius: 1.5rem 1.5rem 1.5rem 0.125rem;
  --ubc-cards-gap: 0.75em;
  --ubc-cards-line: transparent;
  --ubc-cards-weight: 400;

  --ubc-table-stripe: light-dark(#dff3f1, #155258);
  --ubc-table-first-row-line-width: 2px;
}
```

### The files to copy {#files}

The files are in `node_modules/ubc-web-components/docs/examples/themes/`. Copy the one that is nearest to what you want, and change it.

| File | What it is for | The values that do the most |
|---|---|---|
| [`department.css`](examples/themes/department.css) | Our own look in green | `--ubc-color-brand` |
| [`quiet-page.css`](examples/themes/quiet-page.css) | A class where the question matters most | `--ubc-stage-columns`, `--ubc-heading-weight`, `--ubc-chart-bar-size` |
| [`back-row.css`](examples/themes/back-row.css) | A very large hall | `--ubc-font`, `--ubc-text-stage`, `--ubc-stage-title-background` |
| [`lab-bench.css`](examples/themes/lab-bench.css) | A lab, with the page beside other windows | `--ubc-text-m`, `--ubc-space-3`, `--ubc-table-first-row-background` |
| [`language-class.css`](examples/themes/language-class.css) | A class that talks | `--ubc-color-page`, `--ubc-choice-radius`, `--ubc-cards-background` |

### Make your own theme {#make}

1. Write a stylesheet with one rule, `:root { }`.
2. Load it after `theme.css`, on every page.
3. Set the colours. Start with `--ubc-color-brand`.
4. Set the typeface with `--ubc-font`. Use typefaces that computers have already.
5. Set the sizes of the words, from `--ubc-text-s` to `--ubc-text-stage`. Use `rem` in each size.
6. Set the space, from `--ubc-space-1` to `--ubc-space-6`.
7. Set the corners with `--ubc-radius`.
8. Look at a projector page, a laptop page and a phone page, in light and in dark.
9. If one part is not right, find its value in [the look](look.md#layers). Set only that value.
10. Run the check on your stylesheet.

- Put each value on `:root`. The check does not see values in other places.
- Write a colour as `light-dark(the light colour, the dark colour)`. One colour alone is for both.
- Keep `--ubc-control-height` at `2.75rem` or more. A smaller control is hard to press.
- Write the unit when the list tells you to: `0px`, not `0`.

## What the check tells you {#check}

The check opens a real browser and measures each pair of colours, in light and in dark. It looks at colours only, so look at the pages for the sizes and the space.

| The check says | What to do |
|---|---|
| `Every pair passes` | Stop. The colours are easy to read. |
| `and that is not a colour` | Correct the value that it names. The check stops at a mistake, and measures nothing. |
| `It must be opaque` | Use the colour that it gives. It covers what is behind it. |
| `FAIL light` or `FAIL dark` | Copy the values below the failures into your stylesheet. Run the check again. |
| `Or keep #8bc34a, and give it dark words` | Use one of the two ways, not both. |
| `In dark, links and buttons use` | Nothing is wrong. We use a shade of your colour there. |
| `has no shade of this hue that passes` | Change the colour behind the words too. |
| `NOT CHECKED` | Move the value to `:root`. For one part of a page, use a separate stylesheet. |
