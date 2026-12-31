# Notes on a text `ubc-notes`

Notes that belong to exact words of a text, such as the comments of a reader on an essay. When the text changes, a note finds its words again, or says that they are gone.

Accessibility checks:

- [↻ **Automated** changed since 0.5.5](accessibility.md#check-ubc-notes)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-notes)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-notes)
- [↻ **Phone** changed since 0.5.0](accessibility.md#check-ubc-notes)

[Example: One note](examples/notes/smallest.html)

smallest.html:

```html
<ubc-notes>
  <article>
    <p>Cities stay warm at night because they store heat. During the day, roads and roofs take in sunlight.</p>
  </article>
  <ol>
    <li data-note="n1" data-at="39" data-before="stay warm at night because they " data-after=". During the day, roads and roof">
      <blockquote>store heat</blockquote>
      <p><b>Question</b> from Dr. Okafor</p>
      <p>Which property of the material matters here? Name it.</p>
    </li>
  </ol>
</ubc-notes>
```

It marks the words of each note in the text, and puts a button with a number after them. A press on a number opens its note.

## Use it when {#when}

- A reader comments on an essay, and each comment belongs to exact words.
- Students do a peer review or a close reading.
- A person makes notes on an interview.
- The writer can change the text after somebody wrote a note.

## Use something else when {#not}

- There is one comment on a whole piece of work. Use ordinary paragraphs.
- It is a conversation. Use [ubc-chat](ubc-chat.md). Nobody can answer a note.
- It is the source of a sentence. Use [ubc-cite](ubc-cite.md).
- The notes are on a picture. The element knows only words.

## What your app must provide {#need}

- The text in an `<article>`, and after it a list with one item for each note.
- A place to store four things with each note: its words, the characters before and after them, and their place.
- A server that decides who sees which note, and leaves out the others. The element shows every note that it gets.
- A form in the element, if people add notes. Without a form, nobody can add a note.
- A server that checks each new note, and takes its writer from your sign-in.
- The new notes of other people. The element does not show them by itself.

[A server to copy](ubc-notes-build.md#example) needs only Node.

## The other pages {#pages}

[Build with it](ubc-notes-build.md) has these parts:

- [The smallest example](ubc-notes-build.md#smallest)
- [Layouts](ubc-notes-build.md#layouts)
- [Data and events](ubc-notes-build.md#data)
- [What your server does](ubc-notes-build.md#server)
- [When things go wrong](ubc-notes-build.md#wrong)
- [Keyboard and screen reader](ubc-notes-build.md#keyboard)
- [Without the script](ubc-notes-build.md#no-script)
- [Limits](ubc-notes-build.md#limits)

[Reference](ubc-notes-reference.md) lists each setting, event, slot, part and named value.
