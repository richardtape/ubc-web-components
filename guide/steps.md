# Steps
Where a person is in a form of 3 to 7 pages, or in something sent. Not for one page or instructions.

```html
<div class="steps-page">
<nav aria-label="Steps">
<ol class="steps">
<li><a href="line.html">Your report</a> <small>Done</small></li>
<li aria-current="step">Your files</li>
<li>Check and hand in</li>
</ol>
</nav>
```

- Next, a `<div>` with the page. Its `h1` and `<title>` say “Step 2 of 3”.
- Link only steps that a person can open. A problem is `<strong>2 problems</strong>`.
- `data-ubc-layout` on the `ol`: `side`, `sentence` or `place`.
- `sentence`: the `nav` in `<details class="steps-fold">`, after `<summary>Next: Money. <u>See all 6 steps</u></summary>`.
- `place`: no `nav`. Each `li` has an `h2`, then a `<p>` and a Change link, or the form in the current one. Its `h2` says “Step 2 of 3”, and the `h1` names the task.
- Answers: `<dl class="answers">`, with `<div><dt>Title</dt><dd>…</dd><dd><a href="…" aria-label="Change title">Change</a></dd></div>`.
