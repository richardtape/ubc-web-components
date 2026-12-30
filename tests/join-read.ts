// Reads the QR code in a screenshot, as a phone does, with two decoders that do not know each other.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Page } from '@playwright/test'
import jsqr from 'jsqr'
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader'

const require = createRequire(import.meta.url)
// Without this, the decoder asks another site for its own code.
prepareZXingModule({
  overrides: {
    wasmBinary: new Uint8Array(readFileSync(require.resolve('zxing-wasm/reader/zxing_reader.wasm'))).buffer,
  },
})
// The package is CommonJS, so its types and its value do not agree about `default`.
const readWithJsqr = jsqr.default ?? (jsqr as unknown as typeof jsqr.default)

/** What each decoder reads in the page as it looks now. */
export async function readCode(page: Page): Promise<{ jsqr: string | undefined; zxing: string | undefined }> {
  const png = await page.screenshot()
  // The page of the test has a policy that blocks this, so another page takes the picture apart.
  const other = await page.context().newPage()
  const { data, width, height } = await other.evaluate(async (text) => {
    const picture = await createImageBitmap(
      new Blob([Uint8Array.from(atob(text), (each) => each.charCodeAt(0))], { type: 'image/png' }),
    )
    const canvas = document.createElement('canvas')
    Object.assign(canvas, { width: picture.width, height: picture.height })
    const context = canvas.getContext('2d')!
    context.drawImage(picture, 0, 0)
    const bytes = context.getImageData(0, 0, picture.width, picture.height).data
    let all = ''
    for (let at = 0; at < bytes.length; at += 32768) all += String.fromCharCode(...bytes.subarray(at, at + 32768))
    return { data: btoa(all), width: picture.width, height: picture.height }
  }, png.toString('base64'))
  await other.close()
  const [found] = await readBarcodes(new Uint8Array(png), { formats: ['QRCode'] })
  return {
    jsqr: readWithJsqr(new Uint8ClampedArray(Buffer.from(data, 'base64')), width, height)?.data,
    zxing: found?.text,
  }
}
