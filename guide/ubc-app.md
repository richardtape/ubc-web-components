# ubc-app
The frame of a page for a phone or a laptop.

```html
<ubc-app name="Class poll" person="Ada Lee">
<a slot="nav" href="laptop.html">Results</a>
<h1>Results</h1>
…
</ubc-app>
```

- `name`: the app's name. `person`: who is signed in. Leave it out when nobody is.
- `sign-in`, `sign-out`: the addresses. With a `person`, only `sign-out` shows, and without one only `sign-in`.
- `layout="side"`: the links in a column on the left, for many pages.
- `aside-name`: names the aside for a screen reader.

Put `slot="nav"` on each main link, `slot="aside"` on things beside the content, `slot="footer"` on the footer. The frame marks the link to the open page.

- `slot="bar"`: one short thing in the bar, such as a code. Never one that a person can regret pressing.
- `bar-place`, in a wide window: `"name"` for words about the app, `"person"` for the person's work, `"end"` for what people look for.
- `bar-look`: `"plain"` for quiet facts, `"filled"` for what changes, `"block"` for what a room reads. Colours: `--ubc-bar-background`, `--ubc-bar-text`.
- A header link with its own background needs `--ubc-header-text` too. On a phone, its own text colour does not count.
- `menu`, in a narrow window: `"over"` for most apps, `"push"` for many short links, `"full"` for apps used on phones.
- `data-ubc-band` on a part of the content: its colour reaches both edges. `data-ubc-band="wide"` suits a wide table or chart. Set `--ubc-band-background` and `--ubc-band-text` together.

## More
- Its look: `guide/look/ubc-app.md`.
- Long examples and details: `docs/ubc-app-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.
