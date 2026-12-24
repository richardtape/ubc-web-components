// The source files of Temml have no types. These are the parts that temml.ts uses.
declare module 'temml/src/parseTree.js' { export default function (source: string, settings: object): unknown }
declare module 'temml/src/buildMathML.js' { export default function (tree: unknown, source: string, style: object, settings: object): unknown }
declare module 'temml/src/Settings.js' { export default class { constructor(options: object); displayMode: boolean; maxSize: [number, number]; strict: boolean } }
declare module 'temml/src/Style.js' { export default class { constructor(options: object) } }
declare module 'temml/src/constants.js' { export const StyleLevel: { DISPLAY: number; TEXT: number } }
declare module 'temml/src/defineMacro.js' { export default function (name: string, body: unknown): void }
declare module 'temml/contrib/mhchem/mhchem.js' {}
declare module 'temml/contrib/physics/physics.js' {}
declare module 'temml/contrib/texvc/texvc.js' {}
