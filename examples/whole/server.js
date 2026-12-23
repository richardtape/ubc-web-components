import express from 'express'
import { assetsDir } from 'ubc-web-components'

// Words that a person wrote, or an address, can have a tag in them. Put them through this before they go in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

const app = express()
app.use((request, response, next) => {
  // The browser loads files from this app only, and runs no script that is written in the HTML.
  response.set('Content-Security-Policy', "default-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.static('pages'))
app.use(express.urlencoded({ extended: false }))

// This list is empty again when the server starts.
// Keep the answers of a real app in a database.
const answers = []
const labels = { talk: 'Discussion', practice: 'Practice' }

app.post('/answers', (request, response) => {
  const { help, sure } = request.body ?? {}
  // A browser can send anything, so check each answer here.
  const isGood = Object.hasOwn(labels, help) && ['1', '2', '3'].includes(sure)
  if (!isGood) return response.redirect(303, '/phone.html')
  answers.push({ help, sure })
  response.redirect(303, '/sent.html')
})

app.get('/results.json', (request, response) => {
  const rows = Object.entries(labels).map(([value, label]) => {
    const count = answers.filter(({ help }) => help === value).length
    return { label, count }
  })
  response.json(rows)
})

// A wrong address comes here. The page shows it, so it is escaped.
app.use((request, response) => {
  response.status(404).send(`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>No such page</title>
<link rel="stylesheet" href="/ui/theme.css">
<h1>There is no such page</h1>
<p>We looked for ${escape(request.originalUrl)}</p>`)
})

app.listen(process.env.PORT ?? 3000)
