// A photo from a phone can say where it was taken, when, and with which camera. A JPEG that the browser saves again
// says none of this.

/** A kind of photo that we do not save again, by its first bytes, its type or its name. */
const startsAsPhoto = /^(\x89PNG|II\*\0|MM\0\*|RIFF[^]{4}WEBP|[^]{4}ftyp(hei[cxms]|hev[cx]|mif1|msf1|avi[fs]))/
const saysPhoto = /^image\/(p?jpeg|png|webp|tiff|hei[cf]|avif)|\.(jpe?g|png|webp|tiff?|hei[cf]|avif)$/i

/** Safari writes a new block of details in the JPEG: only the size and the colours, but nobody can see that from outside. So no such block stays: APP1 has EXIF and XMP, and APP13 has IPTC. */
async function withoutBlocks(saved: Blob): Promise<Blob[]> {
  const bytes = new DataView(await saved.arrayBuffer())
  const parts = [saved.slice(0, 2)]
  let at = 2
  for (let mark; (mark = bytes.getUint16(at)) >= 0xffe0 && mark <= 0xffef; ) {
    // these blocks come first, each with its length
    const end = at + 2 + bytes.getUint16(at + 2)
    if (mark !== 0xffe1 && mark !== 0xffed) parts.push(saved.slice(at, end))
    at = end
  }
  return [...parts, saved.slice(at)]
}

/**
 * Takes the hidden details out of a JPEG: it draws the photo the right way up, and saves it again with the same name.
 * The first bytes say that a file is a JPEG, so a wrong name does not matter.
 *
 * `cleaned` is false when the file can still hold such details: a photo of another kind, or one that the browser cannot
 * read or save. Then the file is the one that came in. A file that is not a photo comes back as it is, with `true`.
 */
export async function cleanPhoto(file: File): Promise<{ file: File; cleaned: boolean }> {
  try {
    const start = String.fromCharCode(...new Uint8Array(await file.slice(0, 12).arrayBuffer()))
    if (!start.startsWith('\xff\xd8\xff'))
      return { file, cleaned: !(startsAsPhoto.test(start) || saysPhoto.test(file.type) || saysPhoto.test(file.name)) }
    const photo = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const canvas = document.createElement('canvas')
    try {
      canvas.width = photo.width
      canvas.height = photo.height
      const paint = canvas.getContext('2d')
      if (!paint) return { file, cleaned: false }
      paint.drawImage(photo, 0, 0)
      // Over its limit, a phone can draw nothing with no error, and then save a blank JPEG. A drawn photo is solid.
      const blank = ([x, y]: [number, number]) => paint.getImageData(x, y, 1, 1).data[3] !== 255
      if (blank([canvas.width >> 1, canvas.height >> 1]) || blank([canvas.width - 1, canvas.height - 1]))
        return { file, cleaned: false }
      // A browser can also give nothing when the picture is too large for it.
      const saved = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.92))
      if (saved) return { file: new File(await withoutBlocks(saved), file.name, { type: 'image/jpeg' }), cleaned: true }
    } finally {
      photo.close()
      canvas.width = canvas.height = 0 // a phone has little room for pictures
    }
  } catch {
    // The browser cannot read it.
  }
  return { file, cleaned: false }
}
