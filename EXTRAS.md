# Extras

An extra is an element that few pages need. It has a script of its own, so other pages do not load it. Read this after `SKILL.md`.

This version has `ubc-timer`.

When nothing here is right for your need, use ordinary HTML. `theme.css` gives it the look.

To use an extra, write its tag in the page. Write nothing more:

- `ubc.js` finds the tag and loads the script. It also finds a tag that a script adds later.
- Serve the whole folder that `assetsDir` gives. The script of the extra is in it.
- Until the script is there, the page shows what is inside the element. Write words there that people can use.
- You can set a setting or data at any time. The element keeps it until its script is there.
- Before you call a method, wait for the element: `customElements.whenDefined(tag).then(() => element.method())`.
- `ubc.js` does not find a tag in the shadow root of an element that you made. Then your page loads that script itself.
