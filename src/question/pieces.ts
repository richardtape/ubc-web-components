// The look "pieces". This is a stand-in: it shows the fields as they are.
import { drawClosed } from './closed.ts'
import type { Look } from './model.ts'

export const styles = ``

export const look: Look = (question, face) => ({
  draw() { if (question.isClosed) drawClosed(question, face) },
  focus(part) { part.field.focus() },
})
