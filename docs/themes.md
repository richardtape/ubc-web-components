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

[quiet-page.css](code/themes/quiet-page.css.txt): the whole file, 2,309 characters.

### Back row

[Example: Back row](examples/themes/back-row/projector.html)

[back-row.css](code/themes/back-row.css.txt): the whole file, 2,692 characters.

### Lab bench

[Example: Lab bench](examples/themes/lab-bench/projector.html)

[lab-bench.css](code/themes/lab-bench.css.txt): the whole file, 2,815 characters.

### Language class

[Example: Language class](examples/themes/language-class/projector.html)

[language-class.css](code/themes/language-class.css.txt): the whole file, 2,662 characters.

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
