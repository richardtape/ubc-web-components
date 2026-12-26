// The layout "strip" of ubc-menu. This is a stub: it shows the panel below the button.
import type { Layout } from '../elements/menu.ts'
import { follow } from './place.ts'

export const styles = ''

export const layout: Layout = ({ button, panel, close }) => {
  let following: ReturnType<typeof follow> | undefined
  return {
    open() {
      panel.popover = 'manual'
      panel.showPopover()
      following = follow(button, panel, close)
    },
    changed: () => following?.place(),
    close() {
      following?.stop()
      panel.hidePopover()
    },
  }
}
