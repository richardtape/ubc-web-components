// Whether the person hid the time. It is one choice for every timer of this visit, so it is at the top of this file, and not in an element.

const key = 'ubc-timer-hidden'
let isHidden = false

/** The browser can keep nothing for this page. Then the choice is only for this page. */
const inStorage = (use: (storage: Storage) => void) => {
  try {
    use(sessionStorage)
  } catch {
    // nothing is lost: `isHidden` still has the choice for this page
  }
}

/** Whether the person hid the time, in every timer of this visit. */
export const isTimeHidden = (): boolean => isHidden

/** Reads the choice that the person made on another page of this visit. */
export const readHidden = (): void =>
  inStorage((storage) => {
    isHidden = storage.getItem(key) !== null
  })

/** The person pressed *Hide the time* or *Show the time*. */
export function changeHidden(): void {
  isHidden = !isHidden
  inStorage((storage) => (isHidden ? storage.setItem(key, '1') : storage.removeItem(key)))
}
