import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { makeSheet } from './bookings.js'

// Old time zone data gives wrong words. British Columbia stays 7 hours behind UTC all year from 2026. So this must be 11 am.
if (new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', hourCycle: 'h23' }).format(Date.parse('2027-01-15T18:00Z')) !== '11') throw new Error('The time zone data is old. Update Node.js.')

// Your app writes each word that a person reads. `starts` says when a time is over. To make `time` from `starts`:
// new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Vancouver' }).format(Date.parse(starts))
const slot = (id, starts, day, time, places = 1, place = 'Room 214') => ({ id, starts, day, time, place, places })
const sheet = makeSheet([
  slot('thu-1030', '2027-01-14T10:30-07:00', 'Thursday 14 January', '10:30 am'),
  slot('thu-1045', '2027-01-14T10:45-07:00', 'Thursday 14 January', '10:45 am'),
  slot('fri-1300', '2027-01-15T13:00-07:00', 'Friday 15 January', '1:00 pm', 3, 'Online'),
])

const app = express()
app.use((request, response, next) => {
  // The browser loads files from this app only, and runs no script that is written in the HTML.
  response.set('Content-Security-Policy', "default-src 'self'")
  next()
})
app.use('/ui', express.static(assetsDir))
app.use(express.urlencoded({ extended: false }))

// Put the sign-in of your app here. This stand-in gives each browser a random name, and proves nothing.
// `SameSite=Lax` stops a form on another site from posting as the person, but not one on another `ubc.ca` address.
// So a real app also checks that each post came from its own page.
app.use((request, response, next) => {
  response.set('Cache-Control', 'private, no-cache') // the page is for one person, and the list must be fresh
  request.person = request.get('cookie')?.match(/(?:^|; )person=([^;]+)/)?.[1]
  if (!request.person) {
    request.person = crypto.randomUUID()
    response.cookie('person', request.person, { httpOnly: true, sameSite: 'lax' })
  }
  next()
})

// After a post that works, the browser opens the page again (303). So a reload sends nothing twice.
const send = (response, { status, html }) => (status === 303 ? response.redirect(303, '/times') : response.status(status).send(html))

app.get('/times', (request, response) => send(response, sheet.show(request.person, new Date())))
app.post('/bookings', (request, response) => send(response, sheet.book(request.person, request.body ?? {}, new Date())))
app.post('/bookings/cancel', (request, response) => send(response, sheet.cancel(request.person, request.body ?? {}, new Date())))

app.listen(process.env.PORT ?? 3000)
