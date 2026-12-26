// The plain layout of ubc-pick: what is chosen, the search, and the whole list. Each name of a layout has it until that layout has its own file.
import type { Layout } from '../elements/pick.ts'

export const styles = ''

export const layout: Layout = ({ root, title, error, chosen, search, input, nothing, slot, limit }) => {
  root.append(title, limit(), error, chosen, search, nothing, slot)
  return { control: input }
}
