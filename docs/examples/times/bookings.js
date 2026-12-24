// The rules of the bookings, and the page that shows them. server.js gives these to Express.
// Who may book, and how late a person may change or cancel, are rules of your app.

// Words that a person wrote can have a tag in them. Put each word through this before it goes in HTML.
const escape = (text) => String(text).replace(/[&<>"']/g, (mark) => `&#${mark.charCodeAt()};`)

/** `times` is a list of `{ id, starts, day, time, place, places }`. `starts` is an instant. The other words are shown as written. */
export function makeSheet(times) {
  // Person → { id, about }. One entry for each person, so one booking. It is empty again when the server starts.
  const booked = new Map()

  const left = (slot) => slot.places - [...booked.values()].filter(({ id }) => id === slot.id).length
  const isOver = (slot, now) => Date.parse(slot.starts) <= now.getTime()
  const slotOf = (person) => times.find((slot) => slot.id === booked.get(person)?.id)
  const words = (slot) => escape(`${slot.day}, ${slot.time}`)

  /** The page of one person. It never has the name of another person, or what that person wrote. */
  function page(person, now, { failed, about } = {}) {
    const held = slotOf(person)
    const mine = held && !isOver(held, now) ? held : undefined // a time that has started is not one to keep or cancel
    about ??= mine ? booked.get(person).about : '' // a new booking starts with an empty box
    let canPick = false
    const open = times.filter((slot) => !isOver(slot, now))
    const days = [...new Set(open.map((slot) => slot.day))].map((day) => {
      const slots = open.filter((slot) => slot.day === day)
      const taken = slots.filter((slot) => slot !== mine && left(slot) === 0)
      const shown = slots.filter((slot) => !taken.includes(slot))
      const free = shown.filter((slot) => slot !== mine).length
      canPick ||= free > 0
      // A taken time is words, not a choice. `autocomplete="off"`: the list changes, and a browser that goes back can choose by place.
      return `<fieldset>
  <legend>${escape(day)} <small>${free ? `${free} free` : taken.length === slots.length ? `All ${taken.length} taken` : 'No other time free'}</small></legend>
  ${shown.map((slot) => `<label><input type="radio" name="slot" autocomplete="off" value="${escape(slot.id)}"${slot === mine ? ' disabled' : ''}> ${escape(slot.time)} <small>${slot === mine ? 'Your time' : escape(slot.place)}</small></label>`).join('\n  ')}
  ${taken.length ? `<details><summary>${taken.length} taken</summary> <p>${taken.map((slot) => escape(slot.time)).join(', ')}</p></details>` : ''}
</fieldset>`
    })

    // Why a post was refused, and what the person can do now.
    const next = mine ? `You still have ${words(mine)}.` : !canPick ? 'No time is free now.' : failed === 409 ? 'Choose another time.' : ''
    const problem = failed === 409 ? 'That time is not free now.' : canPick ? 'Choose a time.' : ''

    const title = mine ? 'Move to another time' : 'Book a time with Dr. Lee'
    return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<!-- These two addresses are for this folder only. In your app, write /ui/theme.css and /ui/ubc.js. -->
<link rel="stylesheet" href="../../../dist/theme.css">
<script type="module" src="../../../dist/ubc.js"></script>
<ubc-app name="BIOL 112 office hours">
${failed ? `<ubc-message kind="failed">
  <p>${`${problem} ${next}`.trim()}</p>${!canPick && about ? `\n  <p>You wrote: ${escape(about)}</p>` : ''}
</ubc-message>` : ''}
${mine ? `<ubc-message>
  <p><strong>You have ${words(mine)}.</strong> ${escape(mine.place)}. You keep this time until you move.</p>
  <form method="post" action="/bookings/cancel"><button class="quiet" name="slot" value="${escape(mine.id)}">Cancel this booking</button></form>
</ubc-message>` : ''}
${held && !mine ? `<ubc-message>
  <p><strong>You had ${words(held)}.</strong> ${escape(held.place)}. That time has started.</p>
</ubc-message>` : ''}
${canPick ? `<form method="post" action="/bookings">
<ubc-choice name="slot" layout="tiles" required>
<fieldset>
<legend><h1>${title}</h1> <small>All times are Vancouver time.</small></legend>
${days.join('\n')}
</fieldset>
</ubc-choice>
<ubc-writing name="about" max="200">
  <label for="about">What would you like to talk about? <small>You can leave this empty.</small></label>
  <textarea id="about" name="about" rows="2">${escape(about)}</textarea>
</ubc-writing>
<button>${mine ? 'Move to this time' : 'Book this time'}</button>
</form>` : `${mine ? '' : `<h1>${title}</h1>\n`}<ubc-message kind="empty">
  <h2>${mine ? 'No other time is free' : 'No time is free'}</h2>
  <p>Ask in class for a new time.</p>
</ubc-message>`}
</ubc-app>`
  }

  return {
    held: (person) => slotOf(person),
    show: (person, now) => ({ status: 200, html: page(person, now) }),

    book(person, fields, now) {
      const slot = times.find(({ id }) => id === fields.slot)
      const about = String(fields.about ?? '').replace(/\r\n/g, '\n').slice(0, 200)
      // There is no `await` from this check to the write, so no other request can come between them.
      // In a database, the same rule is one write. Keep one document for each person and sheet:
      //   { _id: "<sheet>:<person>", slot: "<slot>", place: "<sheet>:<slot>:<n>", about }, with a unique index on `place`.
      // For n = 1 to `places`, write that document: replace it, or insert it when there is none.
      // A duplicate `place` means that the place is gone, so try the next n. A duplicate `_id` means that the
      // person wrote at the same moment, so try the same n again. A write that fails changes nothing,
      // so the old booking stays. After the last one, read the document: if it has this slot, the person has it.
      const canHave = slot && !isOver(slot, now) && (slotOf(person) === slot || left(slot) > 0)
      // The same post twice is not an error. The person has the time, so both answers show it.
      const status = fields.slot ? 409 : 400 // 400: the form came with no choice, as it can without the script
      if (!canHave) return { status, html: page(person, now, { failed: status, about }) }
      booked.set(person, { id: slot.id, about })
      return { status: 303 }
    },

    cancel(person, fields, now) {
      // An old tab can ask to cancel a time that the person left, or one that has started. Then nothing changes.
      // In a database, this is one delete that matches both `_id` and `slot`. A read and then a delete can remove a new booking.
      const held = slotOf(person)
      if (held && held.id === fields.slot && !isOver(held, now)) booked.delete(person)
      return { status: 303 }
    },
  }
}
