import express from 'express'
import { assetsDir } from 'ubc-web-components'

const app = express()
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

app.listen(process.env.PORT ?? 3000)
