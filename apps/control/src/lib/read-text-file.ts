import { readPptx } from '@verse-cast/shared'

/** Lit un fichier texte en UTF-8, ou en Windows-1252 pour les anciens fichiers accentués. */
async function readTextFile(file: File): Promise<string> {
  const bytes = await file.arrayBuffer()
  const [first, second] = new Uint8Array(bytes)
  if (first === 0xff && second === 0xfe) return new TextDecoder('utf-16le').decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('windows-1252').decode(bytes)
  }
}

/** Texte d'un fichier de chant. Word et PowerPoint sont convertis ici ; le serveur lit les autres formats. */
export async function readSongFile(file: File): Promise<string> {
  if (/\.pptx$/i.test(file.name)) return readPptx(await file.arrayBuffer())
  if (!file.name.toLowerCase().endsWith('.docx')) return readTextFile(file)
  const { default: mammoth } = await import('mammoth')
  const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
  // Chaque paragraphe Word est suivi de deux retours : un seul correspond à une ligne chantée.
  return value.split('\n\n').join('\n')
}
