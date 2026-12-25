import { parseSectionHeading } from './song-lyrics.js'

const decoder = new TextDecoder()

async function inflate(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** Lit les fichiers voulus d'une archive ZIP. */
async function readZip(data: ArrayBuffer, wanted: (name: string) => boolean): Promise<Map<string, string>> {
  const view = new DataView(data)
  let end = data.byteLength - 22
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end -= 1
  if (end < 0) throw new Error('PowerPoint illisible. S’il est protégé ou au format .ppt, enregistrez-le en .pptx.')

  const files = new Map<string, string>()
  let at = view.getUint32(end + 16, true)
  for (let count = view.getUint16(end + 10, true); count > 0; count -= 1) {
    const nameLength = view.getUint16(at + 28, true)
    const name = decoder.decode(new Uint8Array(data, at + 46, nameLength))
    if (wanted(name)) {
      const local = view.getUint32(at + 42, true)
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true)
      const raw = new Uint8Array(data, start, view.getUint32(at + 20, true))
      files.set(name, decoder.decode(view.getUint16(at + 10, true) === 0 ? raw : await inflate(raw)))
    }
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true)
  }
  return files
}

const unescapeXml = (text: string) =>
  text
    .replace(/&#x([\da-f]+);/gi, (_, hex: string) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')

interface SlideShape {
  isTitle: boolean
  lines: string[]
}

function readShapes(xml: string): SlideShape[] {
  return [...xml.matchAll(/<p:sp(?: [^>]*)?>[\s\S]*?<\/p:sp>/g)].flatMap(([shape]) => {
    const kind = /<p:ph\b[^>]*\btype="(\w+)"/.exec(shape)?.[1]
    // Numéro, date et pied de page ne se chantent pas.
    if (kind && /^(sldNum|dt|ftr|hdr)$/.test(kind)) return []
    const lines = [...shape.matchAll(/<a:p(?: [^>]*)?>([\s\S]*?)<\/a:p>/g)].flatMap(([, paragraph]) =>
      [...paragraph!.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\b/g)]
        .map(([, text]) => (text === undefined ? '\n' : unescapeXml(text)))
        .join('')
        .split(/\n|\v|_x000B_/),
    )
    const kept = lines.map((line) => line.replace(/\s+/g, ' ').trim()).filter(Boolean)
    return kept.length > 0 ? [{ isTitle: /title/i.test(kind ?? ''), lines: kept }] : []
  })
}

/** Convertit une présentation en chant : une diapositive PowerPoint donne une diapositive de paroles. */
export async function readPptx(data: ArrayBuffer): Promise<string> {
  const files = await readZip(data, (name) => /^ppt\/(presentation\.xml|_rels\/presentation\.xml\.rels|slides\/slide\d+\.xml)$/.test(name))
  const links = new Map(
    [...(files.get('ppt/_rels/presentation.xml.rels') ?? '').matchAll(/<Relationship\b[^>]*>/g)].map(([tag]) => [
      /\bId="([^"]+)"/.exec(tag)?.[1] ?? '',
      `ppt/${(/\bTarget="([^"]+)"/.exec(tag)?.[1] ?? '').replace(/^\/?(ppt\/)?/, '')}`,
    ]),
  )
  const slides = [...(files.get('ppt/presentation.xml') ?? '').matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)]
    .map(([, id]) => files.get(links.get(id!) ?? '') ?? '')
    .filter((xml) => xml && !/<p:sld\b[^>]*\bshow="0"/.test(xml))
    .map(readShapes)

  // Un titre répété d'une diapositive à l'autre est celui du chant, pas une parole.
  const titles = slides.flatMap((shapes) => shapes.filter((shape) => shape.isTitle).map((shape) => shape.lines.join('\n')))
  const isRepeated = (shape: SlideShape) => shape.isTitle && titles.filter((title) => title === shape.lines.join('\n')).length > 1

  const blocks = slides.flatMap((shapes) => {
    const lines = shapes.filter((shape) => !isRepeated(shape)).flatMap((shape) => shape.lines)
    if (lines.length === 0) return []
    const heading = lines.length > 1 ? parseSectionHeading(lines[0]!) : null
    const sung = (heading ? lines.slice(1) : lines).map((line) => (/^(\[|>|\\|\/\/)/.test(line) ? `\\${line}` : line))
    return [[...(heading ? [`[${heading}]`] : []), ...sung].join('\n')]
  })
  if (blocks.length === 0) throw new Error('Aucun texte trouvé : des paroles enregistrées en image ne peuvent pas être lues.')
  return ['#LDSONG 1', '', blocks.join('\n\n')].join('\n')
}
