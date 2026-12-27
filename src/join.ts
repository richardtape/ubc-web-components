// A QR code for an address, drawn on the app's server. ubc.js never loads this file.
// It follows ISO/IEC 18004: byte mode, level M (a phone reads it with about 15% of it hidden), versions 1 to 10.

/** For each version from 1 to 10: the bytes that repair one block, and the number of blocks. */
const repairBytes = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26]
const blockCounts = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5]
/** All the bytes that a version holds, to repair and to read. */
const allBytes = [26, 44, 70, 100, 134, 172, 196, 242, 292, 346]
const quiet = 4

/** The bytes to read in a version. */
const roomIn = (version: number) => allBytes[version - 1]! - repairBytes[version - 1]! * blockCounts[version - 1]!
/** The mode takes 4 bits. The length takes 8, and 16 in version 10. Then 4 bits end the text. */
const longest = (version: number) => roomIn(version) - (version < 10 ? 2 : 3)

const masks: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

// Arithmetic in the field of 256 numbers that the standard uses, with the polynomial 0x11d.
function multiply(a: number, b: number): number {
  let product = 0
  for (; b; b >>= 1) {
    if (b & 1) product ^= a
    a = (a << 1) ^ (a & 0x80 ? 0x11d : 0)
  }
  return product
}

/** The factors of the polynomial that makes `count` repair bytes. The first factor is 1, and is left out. */
function factorsFor(count: number): number[] {
  const factors = [...Array<number>(count - 1).fill(0), 1]
  for (let i = 0, root = 1; i < count; i++, root = multiply(root, 2))
    for (let j = 0; j < count; j++) factors[j] = multiply(factors[j]!, root) ^ (factors[j + 1] ?? 0)
  return factors
}

function repairFor(block: number[], factors: number[]): number[] {
  const rest = factors.map(() => 0)
  for (const byte of block) {
    const factor = byte ^ rest.shift()!
    rest.push(0)
    factors.forEach((each, i) => (rest[i]! ^= multiply(each, factor)))
  }
  return rest
}

/** The bytes in the order in which the code holds them. */
function bytesFor(text: Uint8Array, version: number): number[] {
  const long = version > 9
  const nibbles = [
    4,
    ...(long ? [text.length >> 12, (text.length >> 8) & 15] : []),
    (text.length >> 4) & 15,
    text.length & 15,
  ]
  for (const byte of text) nibbles.push(byte >> 4, byte & 15)
  nibbles.push(0)
  const data: number[] = []
  for (let i = 0; i < nibbles.length; i += 2) data.push((nibbles[i]! << 4) | nibbles[i + 1]!)
  for (let i = 0; data.length < roomIn(version); i++) data.push(i % 2 ? 0x11 : 0xec)

  // The last blocks are one byte longer when the bytes do not divide equally.
  const count = blockCounts[version - 1]!
  const factors = factorsFor(repairBytes[version - 1]!)
  const short = Math.floor(data.length / count)
  const firstLong = count - (data.length % count)
  const blocks = Array.from({ length: count }, (_, i) =>
    data.slice(i * short + Math.max(0, i - firstLong), (i + 1) * short + Math.max(0, i + 1 - firstLong)),
  )
  const repairs = blocks.map((block) => repairFor(block, factors))
  const mixed = (parts: number[][]) => parts.at(-1)!.flatMap((_, i) => parts.flatMap((part) => part[i] ?? []))
  return [...mixed(blocks), ...mixed(repairs)]
}

/** Adds the bits that let a phone repair a short number: the rest of a division by `by`. */
function withCheck(value: number, bits: number, by: number): number {
  let rest = value << bits
  for (let bit = 31 - Math.clz32(rest); bit >= bits; bit--) if ((rest >> bit) & 1) rest ^= by << (bit - bits)
  return (value << bits) | rest
}

/** How hard a mask is to read. The standard gives the four rules. Less is better. */
function penalty(dark: boolean[][]): number {
  const size = dark.length
  const rows = dark.map((row) => row.map(Number).join(''))
  const columns = dark.map((_, x) => dark.map((row) => Number(row[x])).join(''))
  let sum = 0
  for (const line of [...rows, ...columns]) {
    for (const [run] of line.matchAll(/0{5,}|1{5,}/g)) sum += run.length - 2
    sum += 40 * [...line.matchAll(/(?=10111010000|00001011101)/g)].length // looks like a corner
  }
  for (let y = 1; y < size; y++)
    for (let x = 1; x < size; x++)
      if (dark[y]![x] === dark[y]![x - 1] && dark[y]![x] === dark[y - 1]![x] && dark[y]![x] === dark[y - 1]![x - 1])
        sum += 3
  const share = dark.flat().filter(Boolean).length / size ** 2
  return sum + 10 * Math.floor(Math.abs(share * 100 - 50) / 5)
}

/** The squares of the code, a row at a time, with no quiet edge. `true` is dark. Without `mask`, it takes the one that is easiest to read. */
export function squaresOf(address: string, mask?: number): boolean[][] {
  const text = new TextEncoder().encode(address)
  const version = allBytes.findIndex((_, i) => text.length <= longest(i + 1)) + 1
  if (!version)
    throw new Error(
      `joinCode: the address is ${text.length} bytes long. The most is ${longest(10)}. Use a shorter address.`,
    )
  const size = 17 + 4 * version

  // First the squares that are the same for every text. The rest stay undefined until the text fills them.
  const fixed = Array.from({ length: size }, () => Array<boolean | undefined>(size).fill(undefined))
  const set = (x: number, y: number, isDark: boolean) => {
    if (x >= 0 && y >= 0 && x < size && y < size) fixed[y]![x] = isDark
  }
  /** Square rings around a middle: dark, then light where `light` says. */
  const rings = (middleX: number, middleY: number, radius: number, light: number[]) => {
    for (let dy = -radius; dy <= radius; dy++)
      for (let dx = -radius; dx <= radius; dx++)
        set(middleX + dx, middleY + dy, !light.includes(Math.max(Math.abs(dx), Math.abs(dy))))
  }
  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  const last = size - 7
  const middles = version === 1 ? [] : version < 7 ? [6, last] : [6, (6 + last) / 2, last]
  for (const x of middles)
    for (const y of middles)
      if (!(x === 6 && y === 6) && !(x === 6 && y === last) && !(x === last && y === 6)) rings(x, y, 2, [1])
  for (const [x, y] of [
    [3, 3],
    [size - 4, 3],
    [3, size - 4],
  ] as const)
    rings(x, y, 4, [2, 4])
  if (version > 6) {
    const bits = withCheck(version, 12, 0x1f25)
    for (let i = 0; i < 18; i++) {
      const [a, b, isDark] = [size - 11 + (i % 3), Math.floor(i / 3), ((bits >> i) & 1) === 1]
      set(a, b, isDark)
      set(b, a, isDark)
    }
  }
  /** The mask, and the level: M is 0. It is there twice. */
  const setMask = (which: number) => {
    const bits = withCheck(which, 10, 0x537) ^ 0x5412
    for (let i = 0; i < 15; i++) {
      const isDark = ((bits >> i) & 1) === 1
      if (i < 8) set(8, i < 6 ? i : i + 1, isDark)
      else set(i === 8 ? 7 : 14 - i, 8, isDark)
      if (i < 8) set(size - 1 - i, 8, isDark)
      else set(8, size - 15 + i, isDark)
    }
    set(8, size - 8, true)
  }
  setMask(0) // this keeps the places of its squares

  // The text goes up and down in columns of two, from the right.
  const bytes = bytesFor(text, version)
  const filled = fixed.map((row) => [...row])
  let bit = 0
  for (let right = size - 1, up = true; right > 0; right -= 2, up = !up) {
    if (right === 6) right = 5
    for (let i = 0; i < size; i++)
      for (const x of [right, right - 1]) {
        const y = up ? size - 1 - i : i
        if (fixed[y]![x] !== undefined) continue
        filled[y]![x] = (((bytes[bit >> 3] ?? 0) >> (7 - (bit & 7))) & 1) === 1
        bit++
      }
  }

  const withMask = (which: number) => {
    setMask(which)
    return fixed.map((row, y) => row.map((own, x) => own ?? filled[y]![x] !== masks[which]!(x, y)))
  }
  if (mask !== undefined) return withMask(mask)
  const all = masks.map((_, which) => withMask(which))
  const scores = all.map(penalty)
  return all[scores.indexOf(Math.min(...scores))]!
}

const entities: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }

/**
 * Draws a QR code for an address, as the text of an `<svg>`. Use it on the server, and put the text in the page.
 *
 * It is always black on its own white ground, with its quiet edge. Always show the address and the code in words beside it.
 * It throws an error when the label is empty, when the address is not a whole http or https address, or when the address is longer than 213 bytes.
 * A short address makes larger squares.
 * @param address - Where the code goes, such as `https://poll.example.ca/KMPT`.
 * @param label - What a screen reader says, such as `QR code for poll.example.ca, code KMPT`.
 */
export function joinCode(address: string, label: string): string {
  const url = /^\s*https?:\/\//i.test(address) && URL.canParse(address) ? new URL(address) : undefined
  if (!url) throw new Error('joinCode: the address must be a whole address that begins with http:// or https://.')
  if (!String(label ?? '').trim())
    throw new Error(
      'joinCode: give the picture a label. It is what a screen reader says, such as "QR code for poll.example.ca, code KMPT".',
    )
  // A phone does not know which alphabet the bytes are in. So other letters are written as a browser sends them.
  const squares = squaresOf(/^[\x21-\x7e]+$/.test(address) ? address : url.href)
  const size = squares.length + 2 * quiet
  const runs = squares
    .map((row, y) =>
      [
        ...row
          .map((isDark) => (isDark ? 1 : 0))
          .join('')
          .matchAll(/1+/g),
      ]
        .map(({ index, 0: run }) => `M${index + quiet} ${y + quiet}h${run.length}v1h-${run.length}z`)
        .join(''),
    )
    .join('')
  const name = String(label).replace(/[&<>"']/g, (letter) => entities[letter]!)
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${name}" shape-rendering="crispEdges">` +
    `<path fill="#fff" d="M0 0h${size}v${size}H0z"/><path fill="#000" d="${runs}"/></svg>`
  )
}
