import { expect, test, type Page } from '@playwright/test'
import { open, policy } from './open.ts'

// A JPEG from a phone can say where it was taken. The test makes its own, with a place, a camera and a turn.

const model = 'SecretPhone 12'
const xmpPlace = 'SecretHarbour'
const iptcPlace = 'SecretStreet'
const latin = (words: string) => Buffer.from(words, 'latin1')

/** One part of a JPEG: its marker, its length, and what it holds. */
function segment(marker: number, body: Buffer): Buffer {
  const head = Buffer.from([0xff, marker, 0, 0])
  head.writeUInt16BE(body.length + 2, 2)
  return Buffer.concat([head, body])
}

/** An EXIF block with a model, a place and an orientation. Orientation 6 means: turn it 90° to the right. */
function exif(orientation: number): Buffer {
  const name = latin(`${model}\0`)
  const nameAt = 8 + 2 + 3 * 12 + 4
  const gpsAt = nameAt + name.length + (name.length % 2)
  const latitudeAt = gpsAt + 2 + 2 * 12 + 4
  const tiff = Buffer.alloc(latitudeAt + 3 * 8)
  tiff.write('II*\0', 0, 'latin1')
  tiff.writeUInt32LE(8, 4)
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    tiff.writeUInt16LE(tag, at)
    tiff.writeUInt16LE(type, at + 2)
    tiff.writeUInt32LE(count, at + 4)
    tiff.writeUInt32LE(value, at + 8)
  }
  tiff.writeUInt16LE(3, 8)
  entry(10, 0x0110, 2, name.length, nameAt) // Model
  entry(22, 0x0112, 3, 1, orientation)
  entry(34, 0x8825, 4, 1, gpsAt) // the place
  name.copy(tiff, nameAt)
  tiff.writeUInt16LE(2, gpsAt)
  entry(gpsAt + 2, 0x0001, 2, 2, 'N'.charCodeAt(0)) // north
  entry(gpsAt + 14, 0x0002, 5, 3, latitudeAt)
  for (const [index, number] of [49, 15, 36].entries()) {
    tiff.writeUInt32LE(number, latitudeAt + index * 8)
    tiff.writeUInt32LE(1, latitudeAt + index * 8 + 4)
  }
  return segment(0xe1, Buffer.concat([latin('Exif\0\0'), tiff]))
}

const xmp = segment(
  0xe1,
  latin(`http://ns.adobe.com/xap/1.0/\0<x:xmpmeta xmlns:x="adobe:ns:meta/"><place>${xmpPlace}</place></x:xmpmeta>`),
)
const iptc = segment(0xed, latin(`Photoshop 3.0\x008BIM\x04\x04\0\0\0\0\0\x11\x1c\x02\x5c\0\x0c${iptcPlace}\0`))

const withDetails = (jpeg: Buffer, orientation: number) =>
  Buffer.concat([jpeg.subarray(0, 2), exif(orientation), xmp, iptc, jpeg.subarray(2)])

/** A blue picture with a red corner at the top left, as a JPEG. */
async function picture(page: Page, width: number, height: number): Promise<Buffer> {
  const url = await page.evaluate(
    ([width, height]) => {
      const canvas = Object.assign(document.createElement('canvas'), { width, height })
      const paint = canvas.getContext('2d')!
      paint.fillStyle = '#0000ff'
      paint.fillRect(0, 0, width, height)
      paint.fillStyle = '#ff0000'
      paint.fillRect(0, 0, width / 4, height / 2)
      return canvas.toDataURL('image/jpeg', 0.95)
    },
    [width, height] as const,
  )
  return Buffer.from(url.split(',')[1]!, 'base64')
}

/** Calls cleanPhoto in the page, and says what came back. */
async function clean(page: Page, bytes: Buffer, name: string, type: string) {
  const result = await page.evaluate(
    async ({ base64, name, type }) => {
      const { cleanPhoto } = (await import('/src/clean-photo.ts' as string)) as typeof import('../src/clean-photo.ts')
      const before = new File([Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))], name, { type })
      const start = performance.now()
      const { file, cleaned } = await cleanPhoto(before)
      const ms = performance.now() - start
      const after = await new Promise<string>((done) => {
        const reader = new FileReader()
        reader.onload = () => done(String(reader.result).split(',')[1] ?? '')
        reader.readAsDataURL(file)
      })
      return { after, cleaned, ms, same: file === before, name: file.name, type: file.type }
    },
    { base64: bytes.toString('base64'), name, type },
  )
  return { ...result, bytes: Buffer.from(result.after, 'base64') }
}

/** The size of a JPEG as a browser shows it, and the colour in the middle of each corner. */
const look = (page: Page, bytes: Buffer) =>
  page.evaluate(async (base64) => {
    const image = new Image()
    image.src = URL.createObjectURL(
      new Blob([Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))], { type: 'image/jpeg' }),
    )
    await new Promise((done, fail) => Object.assign(image, { onload: done, onerror: fail }))
    const { naturalWidth: width, naturalHeight: height } = image
    const canvas = Object.assign(document.createElement('canvas'), { width, height })
    const paint = canvas.getContext('2d')!
    paint.drawImage(image, 0, 0)
    const colour = (x: number, y: number) => {
      const [red = 0, , blue = 0] = paint.getImageData(x, y, 1, 1).data
      return red > 180 && blue < 80 ? 'red' : blue > 180 && red < 80 ? 'blue' : `${red},${blue}`
    }
    return {
      width,
      height,
      corners: [colour(2, 2), colour(width - 3, 2), colour(2, height - 3), colour(width - 3, height - 3)],
    }
  }, bytes.toString('base64'))

test.beforeEach(async ({ page }) => {
  await open(page, 'tests/base/index.html')
})

test('the saved JPEG holds no EXIF, no XMP and no IPTC', async ({ page }) => {
  const before = withDetails(await picture(page, 40, 20), 1)
  for (const words of ['Exif', 'ns.adobe.com/xap', 'Photoshop 3.0', model, xmpPlace, iptcPlace])
    expect(before.includes(words), words).toBe(true)
  const got = await clean(page, before, 'IMG_1.JPG', 'image/jpeg')
  expect(got).toMatchObject({ cleaned: true, same: false, name: 'IMG_1.JPG', type: 'image/jpeg' })
  expect([...got.bytes.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff])
  for (const words of ['Exif', 'ns.adobe.com/xap', 'Photoshop 3.0', '8BIM\x04\x04', model, xmpPlace, iptcPlace])
    expect(got.bytes.includes(latin(words)), words).toBe(false)
})

test('the first bytes say that it is a JPEG, also with a wrong name and type', async ({ page }) => {
  const got = await clean(page, withDetails(await picture(page, 40, 20), 1), 'download', '')
  expect(got).toMatchObject({ cleaned: true, same: false, name: 'download', type: 'image/jpeg' })
  expect(got.bytes.includes(model)).toBe(false)
})

test('a photo turned on its side is upright: 40 × 20 with orientation 6 gives 20 × 40, and the red corner is where it must be', async ({
  page,
}) => {
  // The page may show only its own pictures, so the test looks at the result in a page without the policy.
  const got = await clean(page, withDetails(await picture(page, 40, 20), 6), 'side.jpg', 'image/jpeg')
  expect(got.cleaned).toBe(true)
  const other = await page.context().newPage()
  expect(await look(other, got.bytes)).toEqual({ width: 20, height: 40, corners: ['blue', 'red', 'blue', 'blue'] })
})

test('a PDF is the same File, and cleaned is true', async ({ page }) => {
  for (const [name, type, words] of [
    ['report.pdf', 'application/pdf', '%PDF-1.7\n'],
    ['notes.txt', 'text/plain', 'Exif'],
    ['empty', '', ''],
  ] as const)
    expect(await clean(page, latin(words), name, type), name).toMatchObject({ cleaned: true, same: true })
})

test('a broken JPEG and a HEIC are the same File, and cleaned is false', async ({ page }) => {
  const broken = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), latin(`not a picture ${model}`)])
  expect(await clean(page, broken, 'broken.jpg', 'image/jpeg'), 'broken').toMatchObject({ cleaned: false, same: true })
  expect(await clean(page, latin('not a picture'), 'named.jpeg', ''), 'only the name').toMatchObject({
    cleaned: false,
    same: true,
  })
  expect(await clean(page, Buffer.alloc(0), 'none.jpg', 'image/jpeg'), 'empty').toMatchObject({
    cleaned: false,
    same: true,
  })
  const heic = latin('\0\0\0\x18ftypheic\0\0\0\0mif1heic')
  expect(await clean(page, heic, 'IMG_2.HEIC', 'image/heic'), 'HEIC').toMatchObject({ cleaned: false, same: true })
  expect(await clean(page, heic, 'no-name', ''), 'HEIC by its bytes').toMatchObject({ cleaned: false, same: true })
})

test('a PNG, a WebP and a TIFF are the same File, and cleaned is false', async ({ page }) => {
  for (const [name, type, words] of [
    ['a.png', 'image/png', '\x89PNG\r\n\x1a\n'],
    ['b', '', '\x89PNG\r\n\x1a\n'],
    ['c.webp', 'image/webp', 'RIFF\0\0\0\0WEBPVP8 '],
    ['d', '', 'RIFF\0\0\0\0WEBPVP8 '],
    ['e.tif', 'image/tiff', 'II*\0'],
    ['f', '', 'MM\0*'],
    ['g.HEIF', '', 'x'],
    ['h.avif', '', 'x'],
  ] as const)
    expect(await clean(page, latin(words), name, type), name).toMatchObject({ cleaned: false, same: true })
  // These start in a similar way, and they are not photos.
  for (const [name, type, words] of [
    ['sound.wav', 'audio/wav', 'RIFF\0\0\0\0WAVEfmt '],
    ['film.mp4', 'video/mp4', '\0\0\0\x18ftypisom'],
  ] as const)
    expect(await clean(page, latin(words), name, type), name).toMatchObject({ cleaned: true, same: true })
})

test('it works under the strict policy, and a photo of 4000 × 3000 needs under 5 s', async ({ page }) => {
  const answer = await page.reload()
  expect(answer!.headers()['content-security-policy']).toBe(policy)
  await page.evaluate(() => {
    document.addEventListener(
      'securitypolicyviolation',
      (event) => (document.body.dataset.violation = event.violatedDirective),
    )
  })
  const got = await clean(page, withDetails(await picture(page, 4000, 3000), 6), 'large.jpg', 'image/jpeg')
  expect(got).toMatchObject({ cleaned: true, same: false })
  expect(got.ms).toBeLessThan(5000)
  expect(got.bytes.includes(model)).toBe(false)
  expect(await page.evaluate(() => document.body.dataset.violation)).toBeUndefined()
})

test('a canvas that draws nothing gives the same File, and cleaned is false', async ({ page }) => {
  const before = withDetails(await picture(page, 40, 20), 1)
  // As Safari on a phone does over its limit: no error, and an empty canvas. Only for one call.
  await page.evaluate(() => {
    const real = CanvasRenderingContext2D.prototype.drawImage
    CanvasRenderingContext2D.prototype.drawImage = function () {
      CanvasRenderingContext2D.prototype.drawImage = real
    }
  })
  expect(await clean(page, before, 'huge.jpg', 'image/jpeg')).toMatchObject({ cleaned: false, same: true })
  expect(await clean(page, before, 'next.jpg', 'image/jpeg'), 'the next one').toMatchObject({
    cleaned: true,
    same: false,
  })
})
