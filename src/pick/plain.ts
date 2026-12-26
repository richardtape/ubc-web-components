// The plain layout of ubc-pick: what is chosen, and then the whole list. Each name of a layout has it until that layout has its own file.
import type { Layout } from '../elements/pick.ts'

export const styles = ''

export const layout: Layout = ({ host, root, title, error, chosen, slot, limit }) => {
  root.append(title, limit(), error, chosen, slot)
  return {
    get control() { return host.choices().find(({ input }) => input.checkVisibility())?.input },
  }
}
