# Design: `ubc-upload`

> **Status: Rich said yes on 2026-12-24, to the build, and to a merge without another look if it is like the drawings and all tests pass.** More bytes are allowed: agree them with the coordinator. It changes Task 3 of `2026-12-22-running-a-class.md`. Where the two differ, this page wins. The rules there for safety, retry and access still stand.
> The drawings: https://claude.ai/artifact/Wx1aCwnGdksrqFkCRGaFyX

## What it is for
An app takes files from people, often from a phone with a bad connection. A person always knows which files the server has. The component serves many kinds of apps: it holds no rule about deadlines, late work, groups or who sees a file.

## What Rich chose (2026-12-23 and 24)
| Question | Answer |
|---|---|
| Which design? | *"yes all of those are great, let's build a component that can handle all of those layouts and the developer can choose which one they want."* |
| Where does it work? | In a form of its own, and also as a field in a larger form |
| When may it send? | When the person presses the button. With a setting, when they choose the file |
| Who shows the stored files? | The component, in one list with the new ones |
| How many files? | Many, by default. Only with a limit of one does a new file replace the old one |

## Approaches
1. **One element, one setting for the layout (chosen).** Sending, retry and spoken words are written once. It costs size and tests.
2. An element for each layout. An agent must choose between four names, and a change of layout means new HTML.
3. One layout only. The smallest, but no layout suits both a page of its own and a small field.

## The layouts
| `layout` | What a person sees | Use it when |
|---|---|---|
| `list` (default) | A button, and one line for each file | Most pages |
| `sheets` | A large place to drop files. Each file is a sheet that fills. On a phone, small sheets with the words beside them | The page does only this |
| `line` | One box and one line for all files. The list opens on request. A file with a problem always shows | A field in a larger form |
| `places` | A place for each thing that the app asks for | The parts are known: a report, photos, data |

A person can drop files on any of them. The button is always there.

## How a developer uses it
A form of its own:
```html
<form method="post" action="/lab-3/files" enctype="multipart/form-data">
  <ubc-upload layout="list" max-files="5" max-mb="9" next="/lab-3/check">
    <label>Your files <small>PDF or photos, up to 5, each at most 9 MB.</small>
      <input type="file" name="file" accept=".pdf,image/*" multiple></label>
    <ul>
      <li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small>
        <button name="remove" value="a81f" formnovalidate>Remove</button></li>
    </ul>
  </ubc-upload>
  <button>Send files</button>
</form>
```
| Setting | Meaning |
|---|---|
| `layout` **(new)** | As above |
| `max-files`, `max-mb`, `next`, `clean-photos` | As in Task 3. Stored files count in `max-files` |
| `to` **(new)** | The component is a field in a larger form. Files go to this address, on the same site |
| `at-once` **(new)** | Each file is sent when a person chooses it. The app says so on the page, and clears files that nobody handed in |
| `words` **(new)**, a property | The app's own words for a button or a state, also in another language |

- **The `<ul>` is what the server has.** It shows without the script. A file with no *Remove* button cannot be removed, so the same component shows what was handed in.
- **`places`:** the app writes one `<div>` for each place, with its own label, input and list. `data-max-files` on an input is the limit of that place.

## What it does
- **In a form of its own**, each file goes in a post of its own, as in Task 3. When all are stored, the page goes to `next`.
- **In a larger form**, one press sends the files first, then the form once. The form then has `upload-id` for each stored file, and no file. Hidden fields go with each file, so a security token works. What the person wrote does not.
- **A file that is not stored stops the last step.** The page stays, the focus goes to that file, and words say what to do. So nobody hands in four files and believes that it was five.
- **Remove** of a stored file asks the server, with `remove` and the file's id. Only 204 means removed. After any other answer the file stays, and the line says so.
- **Only 201 means stored**, and *Try again* never makes a second copy.

## What is different from the plan
- Four layouts, `to`, `at-once`, `words`, and *Remove* for stored files.
- The rule "it sends only to its form's address, when a person presses the button" is wider. It also sends to `to`, and to the address of a *Remove* button. With `at-once`, choosing a file starts it. All stay on the same site.

## Steps
Each is test first. Sending comes before looks, because it is the hardest.
1. A test server that behaves badly: cuts the line, answers late, loses its answer, shows a sign-in page.
2. Sending, retry and *Remove*, with `list`. **Measure the size here, before the other layouts.**
3. A larger form, and `at-once`.
4. `line`, `sheets` and `places`, in worktrees side by side.
5. `clean-photos`.
6. Access, in each layout: keyboard, spoken words, 320 px, large text, forced colours, light and dark.
7. The documentation and whole-page examples, with what a server must check.
8. A fresh reviewer, three browsers, then Rich: photos from a real phone, with the Wi-Fi turned off half way.

## Left out
Changing the order of files. Small pictures. Going on from the middle of a file. A search for viruses. Sending after the page is closed. Any page for an instructor.

## Not known yet
**The size.** The limit is 8,000 bytes, with about 2,000 for the base. If it does not fit, Rich hears it after step 2 or 4, with what could go. Also a real iPhone, and a real screen reader.
