# Change the look

A theme is one stylesheet that sets named values. It does not change an element, and it has no other rules.
The comment at the top of `theme.css` lists each value.

## Use your department's colours

1. Make a file with the name `department.css`. Copy these lines into it:

   ```css
   :root { --ubc-color-brand: #00703c }
   ```

2. Replace `#00703c` with your colour.
3. Add the file to each page, after `theme.css`:

   ```html
   <link rel="stylesheet" href="/ui/theme.css">
   <link rel="stylesheet" href="/department.css">
   ```

4. Install the browser tool that the check uses. Do this one time only:

   ```sh
   npm install --save-dev playwright-core
   ```

5. Run the check. It needs Chrome or Edge on the computer:

   ```sh
   npx ubc-check-theme department.css
   ```

6. If the check gives other values, use those values. Then run the check again.

We make the other colours from this one value, for light and for dark. They are the colours of the page, words, lines, links, buttons and charts.
Each one has the hue of your colour, at a lightness that is easy to read. So any sRGB colour is safe, such as `#00703c`. Do not use a colour from a wider range, such as `color(display-p3 0 1 0)`.

Links and buttons have exactly your colour where people can read it:

- On a light page, when your colour is dark enough. If it is not, they have a darker shade.
- On a dark page, when your colour is light enough. If it is not, they have a lighter shade.

Most colours are right for one of the two only. The check tells you which shade it uses, and why.
The colours for good, warning and bad news stay the same.

### If your colour is bright

A bright colour, such as `#8bc34a`, cannot be words or links on a white page. People cannot read it there.

1. Set `--ubc-color-brand` to your bright colour. We make the darker shades.
2. Put the bright colour in a place that holds dark words, such as the header:

   ```css
   :root {
     --ubc-color-brand: #8bc34a;
     --ubc-header-background: #8bc34a;
     --ubc-header-text: #142800;
   }
   ```

3. Run the check.

### If one part of a page has its own colour

A brand colour works in two places: on `:root`, and on an element with the attribute `data-ubc-brand`. In all other places it changes nothing.

1. Put the attribute `data-ubc-brand` on the part, such as a section or a stage:

   ```html
   <section data-ubc-brand class="biology">…</section>
   ```

2. Set the brand colour of that part in your stylesheet:

   ```css
   .biology { --ubc-color-brand: #00703c }
   ```

3. If you set a colour such as `--ubc-color-action` on `:root`, set it again for this part. The part does not take it from the page.
4. Put the same brand colour on `:root` in a separate stylesheet, and run the check on that one. The check sees `:root` only.

### If you have two colours

1. Set `--ubc-color-brand` to the colour for the words and the dark page.
2. Set `--ubc-color-action` to the colour for links, buttons and charts. Give one shade for light and one for dark:

   ```css
   :root {
     --ubc-color-brand: #00703c;
     --ubc-color-action: light-dark(#8a3b00, #ffb27a);
   }
   ```

3. Run the check. It gives the nearest shade of the same hue for each colour that fails.

## Make a theme

1. Make a stylesheet with one rule, `:root { }`.
2. Add it to the page, after `theme.css`.
3. Set the colours. Start with `--ubc-color-brand`.
4. Set the typeface with `--ubc-font`. Use typefaces that computers already have, because the page downloads nothing.
5. Set the sizes of the words: `--ubc-text-m`, `--ubc-text-l`, `--ubc-text-xl` and `--ubc-text-stage`. Use `rem` in each size.
6. Set the space with `--ubc-space-1` to `--ubc-space-6`.
7. Set the corners with `--ubc-radius`.
8. Look at a projector page, a laptop page and a phone page, in light and in dark.
9. If one part is not right, find its value in the list in `theme.css`. Set only that value.
10. Run the check:

    ```sh
    npx ubc-check-theme my-theme.css
    ```

Obey these rules:

- Put each value on `:root`. The check does not see values in other places.
- Give each colour as `light-dark(the light colour, the dark colour)`.
- Keep `--ubc-control-height` at `2.75rem` or more. A smaller control is hard to press.
- Write the unit when the list tells you to: `0px`, not `0`.

## What the check tells you

| The check says | Do this |
|---|---|
| `Every pair passes` | Stop. The colours are easy to read. |
| `FAIL: --ubc-color-brand is "#00703", and that is not a colour.` | Correct the value that it names. The check stops at a mistake, and measures nothing. |
| `FAIL light: …` or `FAIL dark: …` | Copy the values below the list of failures into your stylesheet. Run the check again. |
| `Or keep #8bc34a, and give it dark words` | Use one of the two ways, not both. |
| `In dark, links and buttons use …` | Nothing is wrong. We use a shade of your colour there. |
| `has no shade of this hue that passes` | Change the colour behind the words too. |
| `NOT CHECKED` | Move the value to `:root`. |

The check looks at colours only. Look at the pages to see the sizes and the space.

## Examples

These five themes show one app in different looks. Each is one stylesheet of named values. Copy the one that is nearest to what you want, and change it.

| Theme | What it is for | The values that do the most |
|---|---|---|
| `department.css` | The default look in green | `--ubc-color-brand` |
| `quiet-page.css` | A class where the question matters most | `--ubc-stage-columns`, `--ubc-heading-weight`, `--ubc-chart-bar-size` |
| `back-row.css` | A very large hall | `--ubc-font`, `--ubc-text-stage`, `--ubc-stage-title-background` |
| `lab-bench.css` | A lab, with the page beside other windows | `--ubc-text-m`, `--ubc-space-3`, `--ubc-table-first-row-background` |
| `language-class.css` | A class that talks | `--ubc-color-page`, `--ubc-choice-radius`, `--ubc-cards-background` |
