# File upload `ubc-upload`

Takes files from people, also from a phone with a bad connection. A person always sees which files the server has.

Accessibility checks:

- [↻ **Automated** changed since 0.5.0](accessibility.md#check-ubc-upload)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-upload)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-upload)
- [↻ **Phone** changed since 0.3.0](accessibility.md#check-ubc-upload)

[Example: Files that the server has](examples/upload/stored.html)

stored.html:

```html
<form method="post" action="/files" enctype="multipart/form-data">
  <ubc-upload max-files="5" max-mb="9" next="handed-in.html">
    <label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
      <input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
    <ul>
      <li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>
      <li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small> <button name="remove" value="b27c" formnovalidate>Remove</button></li>
      <li data-file="c90e">measurements.csv <small>18 KB</small> <button name="remove" value="c90e" formnovalidate>Remove</button></li>
    </ul>
  </ubc-upload>
  <button>Send files</button>
</form>
```

It sends each file alone, and says what happens to it. When the connection breaks, the file stays in the page, and a person can try again.

## Use it when {#when}

- Students hand in a report, photos or data.
- Some of them work from a phone with a bad connection.
- A person must always see which files the server has.

## Use something else when {#not}

- A file stays in the browser. Use an ordinary `<input type="file">`.
- Words are enough. Use [ubc-writing](ubc-writing.md). A photo of text is hard to read, and a screen reader cannot read it.
- A file has more than about 100 MB. A try that breaks starts again from the first byte.

## What your app must provide {#need}

- A server that stores each file, and answers 201 only when the file is safe.
- The list of the stored files, in the HTML of the page, each time that you make the page.
- The checks of the person, the size, the number and the kind. The page protects nothing.
- The rules about late work, groups, and who sees a file. The element has none.

[A server to copy](ubc-upload-build.md#example) needs only Node.

## The other pages {#pages}

[Build with it](ubc-upload-build.md) has these parts:

- [The smallest example](ubc-upload-build.md#smallest)
- [Layouts](ubc-upload-build.md#layouts)
- [Data and events](ubc-upload-build.md#data)
- [What your server does](ubc-upload-build.md#server)
- [When things go wrong](ubc-upload-build.md#wrong)
- [Keyboard and screen reader](ubc-upload-build.md#keyboard)
- [Without the script](ubc-upload-build.md#no-script)
- [Limits](ubc-upload-build.md#limits)

[Reference](ubc-upload-reference.md) lists each setting, event, slot, part and named value.
