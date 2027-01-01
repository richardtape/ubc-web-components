# Documentation by need: the design

Status: Rich approved it on 2027-01-01. Nothing here is built.

## Why
An outside developer or agent should find what they need, and read only that. Today an agent builds an app that works, but it reads far too much on the way.

We gave three fresh agents only the npm package of 0.7.1 and a task. Each ran once.

| App | It read | `SKILL.md` and the guides that it opened |
|---|---|---|
| Express tutor | 166,000 characters | about 17,000 |
| Dashboard with its own design (React) | 193,000 | about 12,000 |
| Quiz (Flask) | 139,000 | about 21,000 |

The main pages of each app showed correctly in Chromium. We did not test sending the quiz or a photo.

**Goals**
- An agent knows from `SKILL.md` alone what to load, which guide to read, and where more is.
- To change the look of one element, an agent reads one short file.
- No agent needs a whole long page to get one fact.
- Each fact is still written once, and the build copies it.

**Not in this work:** Vite, React, JSX types, and servers without Node. Also no change of an element, a setting or the look, and no change of the HTML pages that a person reads, except links.

**It fails if** the files become more but the reading does not become less, or if an app gets worse because a fact is now harder to find.

## Approaches
| | What | For | Against |
|---|---|---|---|
| A | Mend the signposts in `SKILL.md` | Small | A change of the look still means the long pages |
| **B** | **A, and short files for each need** | One question, one short file | More files, which the build and tests must keep right |
| C | A command that prints one part | Exact | A tool to maintain, and agents find files well already |

Rich chose B, without the guide for Vite, React and servers without Node.

## The parts

### 1. `SKILL.md` says where everything is
- **What to load**, in its first lines: `theme.css` and `ubc.js`, and nothing more. `ubc.js` brings the script of each other element when the page has its tag.
- **How scripts come**, once. This is the part "Its script", which 18 guides repeat today.
- **Where to read next**, as a small table: an element, its look, the look of the whole page, a server, a long example.
- One clear warning: read a part of a page in `docs/` by its heading, and never the whole page. Do not read `custom-elements.json`.
- Its limit goes from 4,300 to 5,500 characters. An app with three extras still reads less, because each extra gets shorter by about 400.

### 2. Shorter guides for the elements
- The part "Its script" becomes one line: the name of the script, and that `SKILL.md` says how it comes. An element with a method keeps the line about `whenDefined`.
- The build adds one last line to each guide: its look file, and its page in `docs/` with the headings to choose from.
- These gaps stopped the agents, so the words get mended:

| Guide | What was missing |
|---|---|
| `SKILL.md`, on `ubc-table` | "No links in cells" reads as a ban. It means: for links or buttons in cells, write the `<table>` on the server |
| `ubc-menu` | How a menu goes in the row of a table |
| `ubc-chat` | `layout="study"` puts the sources beside the answer |
| `ubc-prose` | A source that your app marks `known` does not need its address in `links` |
| `ubc-timer` | A time limit needs a way to get more time, or `exception` |
| `ubc-question` | How a person chooses the unit of a number |
| `chat-server` | Where the whole server is: `docs/chat.md` |

The builder checks each fact in the code before it is written.

### 3. The look, in short files
- **`guide/look/<tag>.md`**, one for each element. The build makes it from the comments in the code: each named value of this element, what it sets, its default, and then the parts.
  - A long colour formula as a default becomes the name of the value that it comes from.
  - Above the table there can be a **recipe**: a few lines of CSS for one look, such as thin bars below the words. It comes from a file in `examples/` that is tested already, with the mark `part`. An element with no such example has no recipe. We invent none.
  - The values that an app changes most come first, so that an agent can stop early. The pages and themes in `examples/` show which ones those are.
  - At most 3,500 characters.
- **`guide/look.md`** for the whole page: how to load your own stylesheet, the base values, the shared values for headings, controls and tables, light and dark, and the command that checks the colours. At most 6,000 characters. `docs/look.md` has 50,000.
- It also says what has no value. Example: there is no value for the typeface of headings only, so write an ordinary rule for `h1, h2, h3`.

### 4. `guide/question-server.md`
What the element needs from any server, and no server to copy. At most 1,300 characters:

- the names and values that the form sends, also for a number with its unit
- what the server must check again, and that the right answers never go to the page before the person sent the quiz
- the HTML of the marks that the server sends back

An agent writes its own server from this. `docs/question-server.md` stays as a whole example for a person who wants one. The guide says that it is there, and that nobody needs it to use the element. We write no second, smaller server.

### 5. Shorter Markdown pages
- In the Markdown copies in `docs/`, code of more than 2,000 characters becomes a link to a file, with one line that says what it shows.
- The files are in a new folder, `docs/code/`, exactly as an app would copy them. The files in `docs/examples/` do not serve for this: some have a stand-in for a server, and the server files are not there.
- Example: `ubc-menu-build.md` has 78,000 characters, and 55,000 of them are in 11 such pieces.
- The HTML pages keep all their code.

### 6. `README.md`
The two tables of the elements become one link to the list in the docs. This saves about 3,000 characters. Agents open `README.md` and `SKILL.md` together, and `SKILL.md` has the list already.

### 7. `llms.txt`
- It names the guides first, and then the pages. An element has one line in place of three.
- The public site has it at its root too, where tools look for it. Today that address gives a 404.

## Tests
- Each element has its look file. It names every value and part of the element, and nothing that does not exist.
- Each file in `guide/` is under its limit. Each path that `SKILL.md` and a guide name is in the package.
- No guide repeats what `SKILL.md` says of scripts.
- No Markdown copy has code of more than 2,000 characters. Each link to `docs/code/` leads to a file that is the same as the code on the HTML page.
- The tests of today stay. Three of them change on purpose: the limit of `SKILL.md`, the list of files in `guide/`, and "the copy has the same code as its page".

**Then the real test: fresh agents again.** All three apps are now Express apps: the tutor, the dashboard with its own design, and the quiz.

- React and Flask are not our audience, so their numbers above are no fair comparison. Run the dashboard and the quiz on 0.7.1 first, as Express apps.
- Run each task twice, before and after, because one run can be luck. One tutor run on 0.7.1 is there already. That is 11 runs, at about US$0.70 each.
- **The target:** under 40,000 characters for each app, and the apps work as well as before. Our estimate is 30,000 to 41,000, so it is near. A working app comes first: when an app gets worse, the words come back, also when the number is then missed. We never cut a safety rule, a "Do not use it" line or a note on accessibility to reach it. This time also send the quiz, and upload a photo.
- What still stops an agent gets one round of mends.

## Risks
| Risk | What we do |
|---|---|
| An agent reads a guide without `SKILL.md`, and misses how scripts come | The one line in each guide says where it is |
| The look files and the code say different things | The build makes them, and a test compares |
| `CREATING.md` is near its limit of 15,200 characters | A new element gets its look file from the build. Only a recipe needs a line there |
| An agent reads the whole quiz server in any case, about 30,000 characters | The runs show it. Then mend what the guide did not say |
| The package grows by `docs/code/` | Measure it, and tell Rich the number |

## Order
1. The runs on 0.7.1, for the comparison.
2. `SKILL.md`, the guides of the elements, and `guide/question-server.md`.
3. The look files.
4. The Markdown copies, `README.md` and `llms.txt`.
5. The runs on the new package, and one round of mends.

The work is on a branch of its own, from `next`. The public docs change only with a release, and Rich decides when.

## Left to the builder
The exact words, which examples give a recipe, and the form of the table in `SKILL.md`.
