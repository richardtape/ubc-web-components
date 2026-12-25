import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { contentDir, drawIn, formula } from 'ubc-web-components-content'

const app = express()
app.use('/ui', express.static(assetsDir))
app.use('/ui/content', express.static(contentDir))

app.get('/interval.html', async (request, response) => {
  // Always write `await`. Put the HTML in the page as it is, and do not escape it.
  const interval = await formula('\\bar{x} \\pm t^{*} \\frac{s}{\\sqrt{n}}', { block: true, number: '2.2' })
  // drawIn() draws each element in a text, such as the HTML that your Markdown reader makes.
  const reading = await drawIn('<p>The mean is <ubc-formula>\\bar{x} = 6.8</ubc-formula> hours.</p>')

  response.send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>The interval</title>
<link rel="stylesheet" href="/ui/theme.css">
<link rel="stylesheet" href="/ui/content/content.css">
<script type="module" src="/ui/ubc.js"></script>
<script type="module" src="/ui/content/content.js"></script>
<h1>The interval</h1>
${reading}
${interval}`)
})

app.listen(process.env.PORT ?? 3000)
