// Says which parts of a form a person types in.

/** Fields that a person types in, or that use Escape themselves. */
export const fields = 'textarea, select, input:not([type="checkbox"], [type="radio"], [type="submit"], [type="button"])'

/** A person typed in this field. Escape by habit must not take that out of sight. */
export const isTypedIn = (part: EventTarget | null): boolean =>
  part instanceof Element &&
  part.matches(fields) &&
  !part.matches('select, [type="hidden"]') &&
  !!(part as HTMLInputElement).value.trim()
