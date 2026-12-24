import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { contentDir, diagram, drawIn } from 'ubc-web-components-content'

const app = express()
app.use('/ui', express.static(assetsDir))
app.use('/ui/content', express.static(contentDir))

app.get('/request.html', async (request, response) => {
  // Always write `await`. Put the HTML in the page as it is, and do not escape it.
  const figure = await diagram('flowchart TD\n  A([Request arrives]) --> B{Token valid?}', { name: 'The first check', look: 'key' })
  // drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
  const reading = await drawIn('<ubc-diagram name="The answer">flowchart LR\n  C[Read the list] --> D[Send the page]</ubc-diagram>')

  response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>A request</title>
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
<h1>A request</h1>
${figure}
${reading}`)
})

app.listen(process.env.PORT ?? 3000)
