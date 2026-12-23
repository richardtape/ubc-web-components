import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { expect, test } from '@playwright/test'
import jsqr from 'jsqr'
import { encode } from 'uqr'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'
import { joinCode, squaresOf } from '../src/join.ts'

const require = createRequire(import.meta.url)
// Without this, the decoder asks another site for its own code.
prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'))).buffer } })
// The package is CommonJS, so its types and its value do not agree about `default`.
const readWithJsqr = ((jsqr as any).default ?? jsqr) as typeof jsqr.default

const letters = 'abcdefghijkmnpqrstuvwxyz23456789-_/?=&.~%'
/** An address of exactly this many bytes, with different letters for each `seed`. */
function addressOf(length: number, seed = length): string {
  let address = length < 14 ? 'http://' : 'https://poll.example.ca/'.slice(0, Math.max(12, length - 2))
  if (length < 14) address += 'a.b'
  for (let i = seed; address.length < length; i = (i * 31 + 7) % 10007) address += letters[i % letters.length]
  return address
}

/** Draws the svg that a page gets, a few pixels for each square. It reads only the text of the svg. */
function draw(svg: string, scale = 4) {
  const size = Number(/viewBox="0 0 (\d+) \1"/.exec(svg)![1])
  const width = size * scale
  const data = new Uint8ClampedArray(width * width * 4).fill(255)
  for (const [, x, y, run] of svg.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g))
    for (let py = Number(y) * scale; py < (Number(y) + 1) * scale; py++)
      for (let px = Number(x) * scale; px < (Number(x) + Number(run)) * scale; px++) data.fill(0, (py * width + px) * 4, (py * width + px) * 4 + 3)
  return { data, width, height: width, size }
}

const lengths = Array.from({ length: 204 }, (_, i) => i + 10)

test('jsqr and zxing both read every length from 10 to 213 bytes, and versions 1 to 10 all occur', async () => {
  test.setTimeout(120_000)
  const versions = new Set<number>()
  for (const length of lengths) {
    const address = addressOf(length)
    expect(address).toHaveLength(length)
    const picture = draw(joinCode(address, 'QR code'))
    const found = readWithJsqr(picture.data, picture.width, picture.height, { inversionAttempts: 'dontInvert' })
    expect(found?.data, `jsqr, ${length} bytes`).toBe(address)
    const [other, ...more] = await readBarcodes({ ...picture, colorSpace: 'srgb' } as ImageData, { formats: ['QRCode'], tryInvert: false, tryHarder: false })
    expect(more).toHaveLength(0)
    expect(other?.text, `zxing, ${length} bytes`).toBe(address)
    expect(other!.ecLevel).toBe('M')
    versions.add(found!.version)
    expect(picture.size).toBe(17 + 4 * found!.version + 8) // 4 quiet squares at each side
  }
  expect([...versions].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
})

test('the squares equal those of uqr for the same version and mask, 8 masks, 20 addresses', () => {
  const versions = new Set<number>()
  for (let i = 0; i < 20; i++) {
    const address = addressOf(14 + Math.round((i * 199) / 19), i + 1)
    const bytes = [...new TextEncoder().encode(address)]
    for (let mask = 0; mask < 8; mask++) {
      const theirs = encode(bytes, { ecc: 'M', boostEcc: false, maskPattern: mask, border: 0 })
      versions.add(theirs.version)
      expect(squaresOf(address, mask), `${address.length} bytes, mask ${mask}`).toEqual(theirs.data)
    }
  }
  expect(versions.size).toBe(10)
})

test('it chooses one of the eight masks, and the same one each time', () => {
  for (const length of [30, 90, 213]) {
    const address = addressOf(length)
    const chosen = JSON.stringify(squaresOf(address))
    expect(JSON.stringify(squaresOf(address))).toBe(chosen)
    expect([0, 1, 2, 3, 4, 5, 6, 7].filter((mask) => JSON.stringify(squaresOf(address, mask)) === chosen)).toHaveLength(1)
  }
})

test('the svg is black on its own white ground, says what it is, and has no style or script', () => {
  const svg = joinCode('https://poll.example.ca/KMPT', 'QR code for poll.example.ca, code KMPT')
  expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 37 37" role="img" aria-label="QR code for poll\.example\.ca, code KMPT"/)
  expect(svg).toContain('<path fill="#fff" d="M0 0h37v37H0z"/><path fill="#000"')
  expect(svg).not.toMatch(/style|script/)
})

test('a label with <img onerror> is words', () => {
  const svg = joinCode('https://poll.example.ca/KMPT', `"><img src=x onerror="alert(1)"> & 'more' &lt;`)
  expect(svg).toContain('aria-label="&quot;&gt;&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39;more&#39; &amp;lt;"')
  expect(svg.match(/</g)).toHaveLength(4) // svg, two paths, and the end of svg
})

test('only a whole http or https address is accepted', () => {
  for (const wrong of ['javascript:alert(1)', 'data:text/html,hello', 'mailto:a@example.ca', 'ftp://example.ca/a', 'poll.example.ca/KMPT', '/KMPT', 'https:poll.example.ca', 'https://', '', ' '])
    expect(() => joinCode(wrong, 'QR code'), wrong).toThrow(/http:\/\/ or https:\/\//)
  expect(() => joinCode(undefined as unknown as string, 'QR code')).toThrow(/http:\/\/ or https:\/\//)
  expect(() => joinCode('HTTP://EXAMPLE.CA/KMPT', 'QR code')).not.toThrow()
})

test('an address over 213 bytes is refused, with its length', () => {
  expect(() => joinCode(addressOf(213), 'QR code')).not.toThrow()
  expect(() => joinCode(addressOf(214), 'QR code')).toThrow(/214 bytes.*213/)
  // Each of these letters is 6 bytes in an address.
  expect(() => joinCode(`https://poll.example.ca/${'é'.repeat(40)}`, 'QR code')).toThrow(/264 bytes.*213/)
})

test('an address with other letters is written as a browser sends it', () => {
  const picture = draw(joinCode('https://poll.example.ca/été 1', 'QR code'))
  expect(readWithJsqr(picture.data, picture.width, picture.height)?.data).toBe('https://poll.example.ca/%C3%A9t%C3%A9%201')
})
