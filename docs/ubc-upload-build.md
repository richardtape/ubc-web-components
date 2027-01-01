# File upload: build with it `ubc-upload`

## The smallest example {#smallest}

### Files to hand in

[Example: Files to hand in](examples/upload/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lab 3, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Lab 3: sea ice</h1>
    <form method="post" action="/files" enctype="multipart/form-data">
      <ubc-upload max-files="5" max-mb="9" next="stored.html">
        <label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
          <input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
      </ubc-upload>
      <button>Send files</button>
    </form>
  </ubc-app>
</body>
</html>
```

No example on these pages has a server. So *Send files* and *Remove* show what a person sees when it goes wrong. [A server to copy](#example) shows how it works.

- Write the form, the label, the input and the button yourself. They work without the script.
- Write `enctype="multipart/form-data"` on the form. Without it, a page with no script sends only the names of the files.
- Say in the label what you take, how many files, and how large.
- `max-files` counts the stored files too. Write `multiple` on the input when it is more than one.
- `max-mb` is the limit of one file. One MB is 1,024 × 1,024 bytes.
- `accept` is a help for the person. It stops nobody, so the server checks the kind again.
- `next` is the page that opens when all files are stored. Without it, this page opens again.

The element sends the files itself. So a `submit` listener of your own hears nothing in this kind of form. Listen for `ubc-uploaded`, and call `preventDefault()` on it to stay on the page.

The other fields of this form go with each file, and also the name and value of the button.

A button with `formnovalidate` posts this form as usual, and its files have no `upload-id`. So a file whose answer was lost can come twice.

## Layouts {#layouts}

Write `layout` on `ubc-upload`. For the first three, the HTML stays the same, so you can change your mind with one word.

- `layout="list"`: a button, and one line for each file. This is the default. Use it for most pages.
- `layout="sheets"`: a large place to drop files, and a sheet for each one. Use it when the page does only this.
- `layout="line"`: one line for all files, and the list opens on request. Use it in a larger form.
- `layout="places"`: a place for each thing that you ask for. Use it when you know the parts, such as a report and its data.

A person can drop files in every layout, and can always use the button in its place. The button goes when there is no room for another file. In `line`, a file with a problem always shows, also when the list is closed.

### A list

[Example: A list](examples/upload/stored.html)

stored.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your stored files, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Lab 3: sea ice</h1>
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
  </ubc-app>
</body>
</html>
```

### Sheets

[Example: Sheets](examples/upload/sheets.html)

sheets.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lab 3 with sheets, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Lab 3: sea ice</h1>
    <form method="post" action="/files" enctype="multipart/form-data">
      <ubc-upload layout="sheets" max-files="5" max-mb="9" next="handed-in.html">
        <label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
          <input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
        <ul>
          <li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>
          <li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small> <button name="remove" value="b27c" formnovalidate>Remove</button></li>
        </ul>
      </ubc-upload>
      <button>Send files</button>
    </form>
  </ubc-app>
</body>
</html>
```

### One line

[Example: One line](examples/upload/line.html)

line.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lab 3 on one line, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Lab 3: sea ice</h1>
    <form method="post" action="/files" enctype="multipart/form-data">
      <ubc-upload layout="line" max-files="5" max-mb="9" next="handed-in.html">
        <label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
          <input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
        <ul>
          <li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>
          <li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small> <button name="remove" value="b27c" formnovalidate>Remove</button></li>
        </ul>
      </ubc-upload>
      <button>Send files</button>
    </form>
  </ubc-app>
</body>
</html>
```

### A place for each thing

[Example: A place for each thing](examples/upload/places.html)

places.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Lab 3 with a place for each file, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Lab 3: sea ice</h1>
    <p>Each file can have at most 9 MB.</p>
    <form method="post" action="/files" enctype="multipart/form-data">
      <ubc-upload layout="places" max-mb="9" next="handed-in.html">
        <div>
          <label>Your report <small>One PDF.</small>
            <input type="file" name="report" accept=".pdf"></label>
          <ul>
            <li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>
          </ul>
        </div>
        <div>
          <label>Photos of your calculations <small>Up to 3 photos.</small>
            <input type="file" name="photo" accept="image/*" multiple data-max-files="3"
              data-choose="Choose photos" data-more="Add a photo"></label>
          <ul>
            <li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small> <button name="remove" value="b27c" formnovalidate>Remove</button></li>
          </ul>
        </div>
        <div>
          <label>Your measurements <small>One CSV file.</small>
            <input type="file" name="measurements" accept=".csv"></label>
        </div>
      </ubc-upload>
      <button>Send files</button>
    </form>
  </ubc-app>
</body>
</html>
```

### A place for each file {#place}

Write one `<div>` for each place, with its own label, input and list.

```html
<label>Photos of your calculations <small>Up to 3 photos.</small>
<input type="file" name="photo" accept="image/*" multiple data-max-files="3"
```

- Give each input its own `name`. A file goes to the server with the name of its place.
- `accept`, `required` and `multiple` are for one place.
- `data-max-files` is the limit of one place. `max-files` is the limit of all places together.
- `data-choose` and `data-more` are the words of the button of one place, before and after the first file.
- A `<div>` with no input and no list is an introduction. It shows above the places. A `<p>` does the same.
- A `<div>` with a heading and a `<ul>`, and no input, is a place that is closed. With an empty list, it says “Nothing yet.”
- If `max-files` is smaller than the number of required places, nobody can fill them all. The console warns.
- More than one place always gives the layout `places`. If you write another one, the console warns.

### Change how it looks {#change}

Three named values change only this element. `--ubc-upload-width` is its width, `--ubc-upload-line` is the colour of the lines, and `--ubc-upload-name-weight` is the weight of the names. [The reference](ubc-upload-reference.md#own-values) lists them, and [The look](look.md) shows how to set them. `layout="sheets"` always takes all the width.

In a [band](ubc-app-build.md#bands), the element has the colour of the page behind it, so its words stay easy to read. The button of your form is outside the element. Look at it on the colour of your band.

## Data and events {#data}

Write the files that the server has in the HTML. Two events tell your script what happens.

- `ubc-files` comes when a person changed the list, or a file is stored. Its `files` are the files that are chosen, not refused, and not stored.
- `ubc-uploaded` comes when all files are stored. `preventDefault()` stops the last step: the move to `next`, or the larger form.

### The files that the server has {#stored}

Write them in a `<ul>` after the label, each time that you make the page.

```html
<ul>
<li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>

</ul>
```

- `data-file` is the `upload-id` that came with the file. With another id, the same file can show twice.
- The button has the name `remove`, and the same id as its value. Write `formnovalidate` on it.
- A file with no button cannot be removed. So the element also shows what a person handed in.
- A script can change this list at any time. A file in the list is stored.
- If a script draws the input again, it must do so in one step. When the page has no input for a moment, the chosen files are gone.

### After the files are handed in

[Example: After the files are handed in](examples/upload/handed-in.html)

handed-in.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Handed in, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Handed in</h1>
    <p>Thursday 14 January 2027 at 4:52 pm.<br>Lab 3: sea ice, 3 files.</p>
    <ubc-upload>
      <ul>
        <li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small></li>
        <li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small></li>
        <li data-file="c90e">measurements.csv <small>18 KB</small></li>
      </ul>
    </ubc-upload>
    <p>Your receipt is <strong>7F3K-22</strong>. You can come back to this page at any time.</p>
  </ubc-app>
</body>
</html>
```

With `max-files="1"`, a new file replaces the old one. The new file is stored first, and then the old one is removed. So a person never has nothing.

For that moment, your server has two files. Allow one more than the limit, or the change always fails. If the person leaves in that moment, both files stay. Then use the newer one.

### In a larger form {#form}

Write `to` with the address that takes the files. It must be on the same site. The form keeps its own `action`.

This example has no server. Choose a photo: it is sent at once, and the page says that it is not stored.

### A question with photos

[Example: A question with photos](examples/upload/in-a-form.html)

in-a-form.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Week 3, Lab reports</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Lab reports">
    <h1>Week 3: ice and heat</h1>
    <form method="post" action="/answer" enctype="multipart/form-data">
      <ubc-writing name="answer" max="800">
        <label for="answer">What did your measurement show?</label>
        <textarea id="answer" name="answer"></textarea>
      </ubc-writing>
      <ubc-upload to="/files" at-once layout="line" max-files="5" max-mb="9">
        <label>Photos of your work <small>Up to 5, each at most 9 MB. Each photo is sent when you choose it.</small>
          <input type="file" name="photo" accept="image/*" multiple></label>
        <ul>
          <li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small> <button name="remove" value="b27c" formaction="/files" formnovalidate>Remove</button></li>
        </ul>
      </ubc-upload>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

- One press of the button sends the files to `to`, one at a time. Then the form goes once.
- The form has no file in it. It has `upload-id` once for each stored file.
- Your server must check that each `upload-id` is a file of this person. Anyone can write an id in a form.
- If a file is not stored, the form does not go. The page stays, and says which file it is.
- *Try again* then sends only that file. The person presses the button of the form again. So the form never goes while a person still writes.
- A button with `formnovalidate`, such as *Save draft*, posts the form at once. The post has the ids of the stored files. The chosen files stay behind, and nothing tells the person. So say it near the button, or use `at-once`.
- In a dialog, write `formmethod="dialog"` or `formnovalidate` on *Cancel*. Else it sends the files.
- With more than one `ubc-upload` in a form, write `to` on each. The form goes once, when all of them are ready.
- If your script takes one of them away while files are sent, the form does not go. The person presses the button again.
- `ubc-uploaded` comes before the form goes. `preventDefault()` holds the form.
- Hidden fields go with each file, so a security token arrives. The words that the person wrote do not go with the files.
- If a script submits the form, use `requestSubmit()`. `form.submit()` tells nobody, so the chosen files stay behind.
- A disabled input or fieldset sends no file, and posts no `upload-id`.
- Write `formaction` on each *Remove* button, with the same address as `to`.

### When your script posts the form {#script}

Listen for `submit`, call `preventDefault()`, and send `new FormData(form)`. It has each `upload-id`, and no file.

If the page stays for the next answer, call `form.reset()` after your server has the first one. That takes away the files that went with it. Without it, the next post has their ids too.

### After Back {#back}

A person can send the form, and then go back. The page then shows only the files in your list. A file that the person stored from there before is not in it, when your list does not have it.

So a second post can have fewer `upload-id` than the first one. **Never read that as a wish to remove files.** Only a post with `remove` removes a file.

Send `Cache-Control: no-store` with the page. Then a browser normally asks for it again, and your list is fresh.

### Send each file at once {#at-once}

Write `at-once`, and each file goes when a person chooses it. The person waits less at the end.

- Say so in the label, before the person chooses, such as “Each photo is sent when you choose it.”
- Files then come from people who never press the last button. Do not treat such a file as handed in.
- Remove the files that no form took, such as after one day. Say on the page when you do that.

### Your own words {#words}

Set `words` in a script to change what the element says, also in another language. Write only the ones that you change.

For example, a chosen file says *Not sent yet*. To change that, write `upload.words = { ready: 'Waiting to upload' }`.

### A page in French

[Example: A page in French](examples/upload/words.html)

words.html:

```html
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Labo 3, Rapports de labo</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
  <script type="module" src="words.js"></script>
</head>
<body>
  <ubc-app name="Rapports de labo">
    <h1>Labo 3 : la glace de mer</h1>
    <form method="post" action="/files" enctype="multipart/form-data">
      <ubc-upload max-files="5" max-mb="9" next="handed-in.html">
        <label>Vos fichiers <small>PDF, photos ou CSV. Au plus 5 fichiers, de 9 Mo chacun.</small>
          <input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
      </ubc-upload>
      <button>Envoyer les fichiers</button>
    </form>
  </ubc-app>
</body>
</html>
```

words.js:

```js
// The words of this page are French, so the words of the element are too. A name in { } is filled in.
document.querySelector('ubc-upload').words = {
  choose: 'Choisir des fichiers',
  more: 'Ajouter des fichiers',
  none: 'Aucun fichier choisi.',
  remove: 'Retirer',
  again: 'Réessayer',
  ready: 'Pas encore envoyé',
  sending: 'Envoi, {percent} %',
  stored: 'Enregistré',
  notStored: 'Non enregistré.',
  notRemoved: 'Non retiré. Réessayez.',
  mayStay: 'Le serveur ne l’a pas confirmé. Il a peut-être ce fichier. Pour l’enlever de cette liste, choisissez encore Retirer.',
  tooLarge: 'Ce fichier est trop gros. Le maximum est de {max} Mo.',
  tooMany: 'Vous pouvez ajouter au plus {max} fichiers. Retirez-en un d’abord.',
  wrongKind: 'Cette page n’accepte pas ce type de fichier.',
  empty: 'Ce fichier est vide.',
  lost: 'La connexion est lente ou perdue, ou votre session est terminée. Votre fichier est encore ici.',
  server: 'Nous n’avons pas pu enregistrer ce fichier. Ouvrez une session dans un nouvel onglet, puis réessayez.',
}
```

A part in `{ }` is filled in, such as `{percent}` or `{max}`. A name that does not exist gives a warning in the console.

These are all the names:

- `choose`, `more`, `remove` and `again` are the buttons. `sheets` has `orChoose` too, and `line` has `add`.
- `ready`, `sending`, `stored` and `notStored` say where a file is.
- `none` and `nothing` say that there is no file yet. In `sheets` it is `drop`, or `photos` on a phone.
- `missing` asks for a file before the form can go. `full` says that there is no room for another.
- `tooLarge`, `wrongKind`, `empty`, `folder`, `changed` and `tooMany` say why a file is refused. `missed` is for a file that was dropped between two places.
- `lost` and `server` say that sending failed. `large` is for the answer 413.
- `notRemoved` is for a stored file that the server did not remove.
- `mayStay` is for a file that may be on the server, when the server does not answer a *Remove*. It asks the person to press again.
- `detailsKept` is for a photo that `clean-photos` could not clean. `keepOpen` asks the person to keep the page open.
- `start`, `progress` and `allStored` are what a screen reader hears while files are sent. `line` also shows the last two, with `sendingFile`, `stopped` and `files`.

One of your words replaces ours for one file and for many. So write words that are right for both. For the button of one input, `data-choose` and `data-more` are enough, in every layout.

[The reference](ubc-upload-reference.md#word-names) has each name with our words.

## What your server does {#server}

The page helps the person. It protects nothing, because anyone can send a post without it. So the server checks again.

### The answers {#answers}

- **201 means stored.** Send it only after the file is safe in your database.
- **204 means removed.**
- Nothing else means one of these. A sign-in page also answers 200, so 200 is a failure here.
- To refuse a file, answer 4xx with `{ "error": "words for the person" }`. The page shows these words as text, beside the file.
- Answer 413 for a file that is too large. The person cannot try that file again.
- Answer 303 to a page without the script. Then a reload sends nothing twice.

One address serves both kinds of page. A post from the script has `Accept: application/json`, and a post from the form does not.

### The name of a file {#ids}

With each file comes the field `upload-id`, before the file. It is the name of this file for all its tries. The element makes it: 32 letters and digits. [How it works](ubc-upload-reference.md#how) has the order of the fields in a post.

- The same person can send the same id again, because an answer can get lost. Answer 201 again, and store nothing.
- Always look for the person and the id together. An id from another person must not open their file, replace it, or say that it exists.
- In a database, put a unique index on the person and the id. Then two tries at the same moment make one copy.
- The index does not protect the number of files. Lock the row of the person first, such as with `select … for update`. Then check and write in that transaction, also for *Remove* and for the larger form. We did not test this advice: the example has no database.
- Without the script, a file has no id. Make one.

### Remove {#remove}

The post has the field `remove`, with the id. Answer 204 when the file is removed.

Answer 204 also when the id is gone, or is a file of another person. In that case, remove nothing. So a second try works after a lost answer, and nobody learns about the files of others.

Remember each id that a person removed, with the time, also when you had no such file. The file can still be on its way when the *Remove* arrives. Do not store a file whose post started before its *Remove*. Else a file comes back after the page said that it is gone.

### The checks {#checks}

- **The person** is signed in, and is in this class. The example does not check the class. Take the person from your sign-in, and never from a field.
- **The page** is yours. A page on another site can post a form as the person. Look at the header `Sec-Fetch-Site`: it must be `same-origin`.
- If a browser does not send that header, `Origin` must be your own address. A secret token in a hidden field also works, and the element sends it with each file.
- **The time.** The clock of the server decides if the work is still open. Use the time when the post started, because a large file can take minutes.
- So a post that starts just before the end can finish after it. The longest time for a post, 30 minutes in the example, is then extra time, for the words too.
- **The size**, while the file arrives. Stop at the limit, and do not wait for the end. Limit the whole post too.
- **The number** of files, and their total size, for each person.
- **Posts at the same time.** The example has no limit for them. Allow two or three open posts for each person, and answer 429 to more. Else one person can fill the memory or the database with files that never end.
- **The kind**, from the first bytes of the file. The name and the type that arrive are only words. A CSV has no such bytes, so check that it is text.
- The first bytes do not prove that a file is harmless. A file can start as a PDF and hold something else.

### Store a file, and give it back {#give}

- Make your own name for the stored file. Never use the name from the person as a path or an address.
- Give a file only to its person and to the staff of this class. For all others, answer 404, as for a file that does not exist.
- Send `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`. Else a file can run as a page of your app, with a script in it.
- Staff open files from other people. So never show a file inside a page, and never give it back without those two headers.
- Escape the name of a file in your HTML. It can hold a tag.

### When the sign-in ends {#sign-in}

For a post from the script, answer 401 with words. Do not send it to a sign-in page.

A sign-in on another site looks like a lost connection, because the browser hides that answer from the page. So the words for a lost connection also speak of the sign-in. After a person signs in again in a new tab, *Try again* works.

The address that takes files must never answer 307 or 308 with an address on another site. The browser then sends the file there, and the element cannot stop it.

The policy of your app can stop it. Send `Content-Security-Policy` with `connect-src 'self'`. `default-src 'self'` is enough, when there is no other `connect-src`.

Add `frame-ancestors 'self'` too. Else a page of another address can show your page in a frame, and trick a person into a press. If your app opens inside Canvas, name the address of Canvas there.

### What files tell about people {#privacy}

- A photo can hold where and when somebody took it, and with which phone. A document can hold the name of its author. Say on the page what you keep, who sees it, and until when.
- `clean-photos` removes the hidden details from each JPEG before it goes. When it cannot, the page says so beside the photo, and sends it. It is a kindness, and not a rule: a post without the script goes past it. If you must never store these details, remove them on the server.
- The name of a file can hold the name of a person. Do not show it to classmates, and do not write it in a log.
- Do not ask for a photo of a person, or of an identity card, when words are enough.
- On Manifest, keep the files in the database of the app, and not on the disk. Write each file there while it arrives. Use `max-mb="9"`, because a whole post can have at most 10 MB.

### A server to copy {#example}

This one needs only Node. `files.js` has the rules, `multipart.js` reads the post, and `server.js` starts it.

Your framework can have a parser of its own for a post with files. Use that in place of `multipart.js`, and give it the same limits. Make sure that it gives you each file while it arrives.

Change two things before you use it:

- **The sign-in.** The example believes any name in a cookie. Put your own sign-in there, and check the class.
- **The memory.** Write each piece to your database as it arrives, and remove the pieces when the post fails. If the server stops in the middle, pieces stay. So `clear` must remove those too.

Node ends each request after five minutes. That is too short for a large file from a slow phone, so `server.js` gives more. Look at the same limit in your proxy.

It takes PDF and photos. For another kind, add its first bytes to `kinds`.

[files.js](code/upload/files.js.txt): the whole file, 13,356 characters.

[multipart.js](code/upload/multipart.js.txt): the whole file, 3,130 characters.

[server.js](code/upload/server.js.txt): the whole file, 2,397 characters.

## When things go wrong {#wrong}

- **Too large, empty, or the wrong kind.** The page says so beside the file at once, and does not send it.
- **The connection breaks.** The file stays in the page, with *Try again*. When the browser is online again, the page tries once by itself.
- **The file changes** on the disk after a person chose it. The page asks the person to choose it again. In Firefox, a longer file comes in a post without its end. Never store a file from such a post.
- **The answer gets lost.** The next try has the same `upload-id`, so there is one copy.
- **One file fails.** The files that are stored stay stored, and do not go again. The page does not go to `next`, and a larger form does not go.
- **The person leaves** while a file is on its way. The browser asks first.
- **The server does not answer a *Remove*.** For a file that may be stored, the page says so. A second press takes it off the list. The server can still have it, so your server must clear files that no form took.
- **The person closes the page.** The files that are not stored are gone from the page. The stored ones are in your list the next time.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- A keyboard alone is enough to choose, remove, try again, open the list of `line`, and hand in. The focus is always in sight.
- A person can always use the button in place of a drop.
- Each *Remove* and each *Try again* names its file for a screen reader. Each bar has the name of its file.
- A button that can do nothing for a moment keeps the focus.
- The element says when sending starts, how many files are stored, and when all are stored. These are `start`, `progress` and `allStored` in [your own words](#words).
- Each state has words, so colour is never the only sign. In forced colours, the bar and the sheet have an edge.
- When a person asks for less motion, the bar jumps.
- Each button is 44 px high. At 320 px, and with text of 200%, nothing is cut.
- Our words are in English, and say so. The name of a file keeps its direction, also on a page from right to left.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The form, the label, the input and the list are ordinary HTML. So a person can hand in files when the script does not load.

- All files come in one post, together with the form. So a limit for the whole post is then a limit for all files together. Say that limit in a `<noscript>`.
- The element is not there to use `to`. So the address of the larger form must take files too.
- Enter in a text field presses the first submit button of the form. That can be a *Remove* button. So put a send button before the files, or have no text field of one line in that form.
- A *Remove* button brings the whole form. Keep the words that came with it, and show them again.
- Answer 303 to such a post. Then a reload sends nothing twice.
- A file then has no `upload-id`. Your server makes one.
- The page does not jump when the script comes. The room for the element is the same before and after.

## Limits {#limits}

- It is not for a file of more than about 100 MB. A try that breaks starts again from the first byte.
- It has no rule about late work, groups, or who sees a file. Those rules are in your app.
- The address in `to` must be on the same site.
- `accept` and `clean-photos` help the person, and stop nobody. So the server checks again.
- The words that the element adds are in English. [Your own words](#words) change them.
