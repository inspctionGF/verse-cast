import sharp from 'sharp'

const HEADER_BYTES = 6
const ENTRY_BYTES = 16
const BITMAP_HEADER_BYTES = 40

/** Image au format BMP d'une icône : lignes de bas en haut, puis un masque vide, car la transparence est dans l'image. */
async function bitmapOf(png) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const header = Buffer.alloc(BITMAP_HEADER_BYTES)
  header.writeUInt32LE(BITMAP_HEADER_BYTES, 0)
  header.writeInt32LE(width, 4)
  header.writeInt32LE(height * 2, 8)
  header.writeUInt16LE(1, 12)
  header.writeUInt16LE(32, 14)
  header.writeUInt32LE(width * height * 4, 20)
  const pixels = Buffer.alloc(width * height * 4)
  for (let row = 0; row < height; row += 1) {
    for (let column = 0; column < width; column += 1) {
      const from = (row * width + column) * 4
      const to = ((height - 1 - row) * width + column) * 4
      const [red, green, blue, alpha] = data.subarray(from, from + 4)
      pixels.set([blue, green, red, alpha], to)
    }
  }
  const mask = Buffer.alloc(Math.ceil(width / 32) * 4 * height)
  return { width, height, content: Buffer.concat([header, pixels, mask]) }
}

/** Réunit des PNG carrés dans un fichier .ico. */
export async function toIco(pngs) {
  const images = await Promise.all(pngs.map(bitmapOf))
  const directory = Buffer.alloc(HEADER_BYTES + ENTRY_BYTES * images.length)
  directory.writeUInt16LE(1, 2)
  directory.writeUInt16LE(images.length, 4)
  let offset = directory.length
  images.forEach(({ width, height, content }, index) => {
    const at = HEADER_BYTES + ENTRY_BYTES * index
    // 256 s'écrit 0 : la taille tient sur un octet.
    directory.writeUInt8(width % 256, at)
    directory.writeUInt8(height % 256, at + 1)
    directory.writeUInt16LE(1, at + 4)
    directory.writeUInt16LE(32, at + 6)
    directory.writeUInt32LE(content.length, at + 8)
    directory.writeUInt32LE(offset, at + 12)
    offset += content.length
  })
  return Buffer.concat([directory, ...images.map((image) => image.content)])
}
