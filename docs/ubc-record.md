# Spoken answer `ubc-record`

A spoken answer: a student records, listens, records again, and sends it with your form. Use it for a language class, an oral answer or a spoken reflection.

Accessibility checks:

- [↻ **Automated** changed since 0.6.0](accessibility.md#check-ubc-record)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-record)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-record)
- [– **Phone** not yet](accessibility.md#check-ubc-record)

[Example: A question with a spoken answer](examples/record/smallest.html)

smallest.html:

```html
<form method="post" action="/answers" enctype="multipart/form-data">
  <ubc-record max-seconds="60" required>
    <label for="morning">Describe your morning in French</label>
    <input id="morning" type="file" name="morning" accept="audio/*">
  </ubc-record>
  <button>Send answer</button>
</form>
```

The recording goes into an ordinary file field. So your form posts it as a file that a person chose, and without the script a person can still choose one.

## Use it when {#when}

- A language class asks for a spoken answer.
- A student gives an oral answer, or a spoken reflection.
- People practise, and send the best recording.
- The recording goes with the other answers of your form.

## Use something else when {#not}

- Words are enough. Use [ubc-writing](ubc-writing.md). Not each person can speak in the place where they are.
- The file is large, or the connection is bad. Use [ubc-upload](ubc-upload.md). Here, the recording goes with the form, so there is no progress bar and no *Try again* for sending.
- You need video, or a recording that a person can cut. This element has neither.

## What your app must provide {#need}

- The form, the label, the file input and the button.
- A page over HTTPS that does not refuse the microphone. [What your page needs](ubc-record-build.md#page) says how.
- A server that takes the file, and checks the person, the kind and the size again.
- Words on the page that say who hears the recording, and how long you keep it.
- Another way to answer, for a person who cannot speak, or does not want to be recorded.

[A voice names a person](ubc-record-build.md#privacy) says what more you must do. [A server to copy](ubc-record-build.md#example) needs only Node.

## The other pages {#pages}

[Build with it](ubc-record-build.md) has these parts:

- [The smallest example](ubc-record-build.md#smallest)
- [Layouts](ubc-record-build.md#layouts)
- [Data and events](ubc-record-build.md#data)
- [What your server does](ubc-record-build.md#server)
- [When things go wrong](ubc-record-build.md#wrong)
- [Keyboard and screen reader](ubc-record-build.md#keyboard)
- [Without the script](ubc-record-build.md#no-script)
- [Limits](ubc-record-build.md#limits)

[Reference](ubc-record-reference.md) lists each setting, event, slot, part and named value.
