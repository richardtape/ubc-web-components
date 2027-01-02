// What a TypeScript server writes when it imports only what draws. It has no types of a browser, and it does not skip the check of our types.
// A test compiles this file against the built types, by the name of the package. It is not in app.ts, because there the other import brings those types.
import { diagram, drawIn, formula, molecule } from 'ubc-web-components/content'

export const drawn: Promise<string>[] = [
  formula('x^2', { block: true }),
  molecule('CCO', { name: 'Ethanol' }),
  diagram('flowchart TD\n  A --> B', { name: 'One step' }),
  drawIn('<ubc-formula>x^2</ubc-formula>'),
]
