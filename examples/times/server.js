import express from 'express'
import { assetsDir } from 'ubc-web-components'
import { makeSheet } from './bookings.js'

// Old time zone data gives wrong words. British Columbia stays 7 hours behind UTC all year from 2026. So this must be 11 am.
if (new Intl.DateTimeFormat('en-US', { timeZone: 'America/Vancouver', hour: 'numeric', hourCycle: 'h23' }).format(Date.parse('2027-01-15T18:00Z')) !== '11') throw new Error('The time zone data is old. Update Node.js.')

// These times are some days from now, so the example never ends. In your app, they come from your data.
// Your app writes each word that a person reads. `starts` says when a time is over.
const words = (starts, locale, parts) => new Intl.DateTimeFormat(locale, { timeZone: 'America/Vancouver', ...parts }).format(Date.parse(starts))
const slot = (id, days, clock, places = 1, place = 'Room 214') => {
  const date = words(new Date(Date.now() + days * 86_400_000).toISOString(), 'en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' })
  const starts = `${date}T${clock}-07:00`
  const day = words(starts, 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(',', '')
  const time = words(starts, 'en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s([AP])M/, (_, half) => ` ${half.toLowerCase()}m`)
  return { id, starts, day, time, place, places }
}
const sheet = makeSheet([
  slot('first-1030', 2, '10:30'),
  slot('first-1045', 2, '10:45'),
  slot('second-1300', 3, '13:00', 3, 'Online'),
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
