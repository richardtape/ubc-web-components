import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { contentDir, drawIn, molecule } from 'ubc-web-components-content'

const app = express()
app.use('/ui', express.static(assetsDir))
app.use('/ui/content', express.static(contentDir))

app.get('/molecules.html', async (request, response) => {
  // Always write `await`. Put the HTML in the page as it is, and do not escape it.
  const aspirin = await molecule('CC(=O)Oc1ccccc1C(=O)O', { name: 'Aspirin', look: 'board', mark: '2-4' })
  // drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
  const reading = await drawIn('<h2>In coffee</h2><ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>')

  response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>Two molecules</title>
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
<h1>Two molecules</h1>
${aspirin}
${reading}`)
})

app.listen(process.env.PORT ?? 3000)
