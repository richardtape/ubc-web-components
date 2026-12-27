# Report a fault in private

Some faults can harm people or their data. Tell us about such a fault in private, so nobody can use it before a mend is out. Do not open an issue or a pull request for it.

## How to report
Use the private report of GitHub.

1. Open the [Security tab](https://github.com/richardtape/ubc-web-components/security) of the repository.
2. Press "Report a vulnerability".
3. Fill in the form, and send it.

Only you and the people who look after the repository can read the report. We answer you there.

You may not see that button. Then open an issue that says only that you have a private report. Give no detail in it. We then open a private place for you.

## What a report holds
- The package and its version: `ubc-web-components` or `ubc-web-components-content`.
- The element or the function, such as `ubc-prose` or `markdownToHtml`.
- The browser and its version, or the version of Node for a function of a server.
- The smallest page or text that shows the fault, and the steps.
- What a person with bad intent can do with it, and to whom.
- Whether other people know about it already.

Use made-up data. Do not try a fault on the app of a real class, or with the data of real people.

## Which faults belong here
These are examples:

- Words from a person, an app or a server run as a script, or change the page in another way.
- Text that `markdownToHtml` or `ubc-prose` shows makes a dangerous link, or loads a file from another site.
- An element sends data to a site that is not the site of its page.
- An element shows or keeps the data of one person for another person.
- An element breaks the strict policy of a page: it needs an inline script or an inline style.
- A source in `ubc-formula`, `ubc-molecule` or `ubc-diagram` runs a script, or asks another site for a file.

Some things are the work of the app, and not a fault of ours. The server of an app checks who a person is, and what that person may do. The page of each element in `docs/` says what a server must do.

An ordinary fault goes to the [issues](https://github.com/richardtape/ubc-web-components/issues). [CONTRIBUTING.md](CONTRIBUTING.md) says how to mend one.

## Which versions get a mend
Only the newest release of each package gets a mend. The version is below 1.0, and we keep no older line. So the mend comes in a new release, and you update to it.

[CHANGELOG.md](CHANGELOG.md) names the newest release, and says what each release mended.

## What happens then
- We read the report, and try the fault.
- We tell you what we found, and what we plan.
- We mend it with a test that fails without the mend.
- The notes of the release say what the fault was, after the mend is out.

Please keep the fault private until then.
