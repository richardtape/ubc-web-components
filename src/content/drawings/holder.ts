// What an element stands in, such as a label, a button or a stage.

/** What a person presses or chooses. Each takes its name from the words in it. */
export const controls = `label, button, a, summary, [role^=menuitem i], ${'button,tab,radio,checkbox,switch,option,treeitem,link'.replace(/\w+/g, '[role=$& i]')}`
/** And what names another thing: a group of choices, or the cells of a table. */
export const names = `${controls}, legend, th, [role$=header i]`
/** How the author wrote it, for a warning. */
export const tagOf = (holder: Element) => `<${holder.localName}${holder.role ? ` role="${holder.role}"` : ''}>`
/** The nearest element around `start` that `which` matches. It looks through shadow roots. */
export function holderOf(start: Element, which: string): Element | undefined {
  for (
    let each: Element | null = start;
    each;
    each = each.parentElement ?? each.assignedSlot ?? (each.getRootNode() as Partial<ShadowRoot>).host ?? null
  )
    if (each !== start && each.matches(which)) return each
  return
}
