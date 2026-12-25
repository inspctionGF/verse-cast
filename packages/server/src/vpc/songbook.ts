import { basename } from 'node:path'
import { asArray, asNumber, asRecord, asString, parseVpcJson, type VpcValue } from './json.js'
import { readVpcArchive } from './archive.js'

export interface VpcSong {
  title: string
  number: number
  author?: string
  copyright?: string
  lyrics: string
  arrangement: string[]
  linesPerSlide: number
}

export interface VpcSongbook {
  name: string
  abbreviation?: string
  description?: string
  language?: string
  sourceGuid?: string
  songs: VpcSong[]
}

const clean = (value: string | undefined): string | undefined => value?.replace(/\s+/g, ' ').trim() || undefined
const cleanText = (value: string | undefined): string =>
  (value ?? '').replace(/\r\n?/g, '\n').replace(/[\u200b-\u200d\ufeff]/g, '').trim()

const CHORUS_TAG = /chorus|refrain|ch(?:œ|oe)ur|refren/i

/** Le refrain est marqué « Chorus » dans certains recueils, par le nombre 1 dans d'autres. */
function isChorus(tag: VpcValue | undefined): boolean {
  if (typeof tag === 'string') return CHORUS_TAG.test(tag)
  return typeof tag === 'number' && tag > 0
}

function songAuthor(record: Record<string, VpcValue>): string | undefined {
  const names = [asString(record.Author), asString(record.Composer)]
    .map(clean)
    .filter((name): name is string => Boolean(name))
  return names.length > 0 ? [...new Set(names)].join(', ') : undefined
}

/**
 * Convertit les strophes du recueil en sections VerseCast : les refrains identiques
 * deviennent une seule section « Refrain », rejouée par l'ordre de passage.
 */
function buildLyrics(verses: Array<{ text: string; chorus: boolean }>): { lyrics: string; arrangement: string[] } {
  const sections = new Map<string, string>()
  const order: string[] = []
  const sectionByKey = new Map<string, string>()
  let coupletCount = 0
  let refrainCount = 0

  for (const { text, chorus } of verses) {
    const key = `${chorus ? 'refrain' : 'couplet'}:${text}`
    let name = sectionByKey.get(key)
    if (!name) {
      if (chorus) {
        refrainCount += 1
        name = refrainCount === 1 ? 'Refrain' : `Refrain ${refrainCount}`
      } else {
        coupletCount += 1
        name = `Couplet ${coupletCount}`
      }
      sectionByKey.set(key, name)
      sections.set(name, text)
    }
    order.push(name)
  }

  const lyrics = [...sections.entries()].map(([name, text]) => `[${name}]\n${text}`).join('\n\n')
  const defaultOrder = [...sections.keys()]
  const sameOrder = order.length === defaultOrder.length && order.every((name, index) => name === defaultOrder[index])
  return { lyrics, arrangement: sameOrder ? [] : order }
}

export function parseVpcSongbook(filename: string, buffer: Buffer): VpcSongbook {
  const root = asRecord(parseVpcJson(readVpcArchive(buffer)))
  if (!root) throw new Error('Ce fichier ne contient pas un recueil lisible.')
  const rawSongs = asArray(root.Songs)
  if (rawSongs.length === 0) throw new Error('Ce recueil ne contient aucun chant.')

  const songs: VpcSong[] = []
  const maxId = rawSongs.reduce<number>((maximum, raw) => {
    const id = asNumber(asRecord(raw)?.ID)
    return id && id > 0 ? Math.max(maximum, Math.trunc(id)) : maximum
  }, 0)
  let nextFallback = maxId + 1
  rawSongs.forEach((raw, index) => {
    const record = asRecord(raw)
    if (!record) return
    const verses = asArray(record.Verses).flatMap((rawVerse) => {
      const verse = asRecord(rawVerse)
      if (!verse) return []
      const text = cleanText(asString(verse.Text))
      if (!text) return []
      return [{ text, chorus: isChorus(verse.Tag) }]
    })
    if (verses.length === 0) return
    const { lyrics, arrangement } = buildLyrics(verses)
    const id = asNumber(record.ID)
    songs.push({
      title: clean(asString(record.Text)) ?? `Chant ${index + 1}`,
      // Les rares chants sans numéro (Chants d'espérance) viennent à la suite, sans écraser un numéro existant.
      number: id && id > 0 ? Math.trunc(id) : nextFallback++,
      author: songAuthor(record),
      copyright: clean(asString(record.Copyright)),
      lyrics,
      arrangement,
      linesPerSlide: 0,
    })
  })

  if (songs.length === 0) throw new Error('Ce recueil ne contient aucun chant lisible.')
  return {
    name: clean(asString(root.Text)) ?? basename(filename).replace(/\.[^.]+$/, ''),
    abbreviation: clean(asString(root.Abbreviation)),
    description: asString(root.Description)?.trim() || undefined,
    language: clean(asString(root.Language)),
    sourceGuid: clean(asString(root.Guid)),
    songs,
  }
}
