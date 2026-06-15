const GOOGLE_FONTS_API_URL = 'https://www.googleapis.com/webfonts/v1/webfonts'
const GOOGLE_FONTS_METADATA_URL = 'https://fonts.google.com/metadata/fonts'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

interface GoogleWebFontList {
  items?: Array<{ family?: string }>
}

let cache: { families: string[]; expiresAt: number } | null = null

function sortFamilies(families: string[]): string[] {
  return [...families].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
}

async function fetchFromDeveloperApi(apiKey: string): Promise<string[]> {
  const url = new URL(GOOGLE_FONTS_API_URL)
  url.searchParams.set('key', apiKey)
  url.searchParams.set('sort', 'alpha')

  const response = await fetch(url)
  if (!response.ok) {
    const details = await response.text()
    console.warn(
      `[verse-cast] API Google Fonts indisponible (${response.status}). Repli sur le catalogue public.`,
      details.slice(0, 240),
    )
    return fetchFromMetadataEndpoint()
  }

  const json = (await response.json()) as GoogleWebFontList
  const families = (json.items ?? [])
    .map((item) => item.family?.trim() ?? '')
    .filter(Boolean)

  return sortFamilies(families)
}

async function fetchFromMetadataEndpoint(): Promise<string[]> {
  const response = await fetch(GOOGLE_FONTS_METADATA_URL)
  if (!response.ok) {
    throw new Error('Catalogue Google Fonts indisponible.')
  }

  const text = await response.text()
  const json = JSON.parse(text.replace(/^\)\]\}'\n?/, '')) as {
    familyMetadata?: Array<{ family?: string }>
    familyMetadataList?: Array<{ family?: string }>
  }

  const metadata = json.familyMetadataList ?? json.familyMetadata ?? []
  const families = metadata
    .map((item) => item.family?.trim() ?? '')
    .filter(Boolean)

  return sortFamilies(families)
}

export async function listGoogleFontFamilies(): Promise<string[]> {
  if (cache && cache.expiresAt > Date.now()) {
    return cache.families
  }

  const apiKey = process.env.GOOGLE_FONTS_API_KEY?.trim()
  const families = apiKey
    ? await fetchFromDeveloperApi(apiKey)
    : await fetchFromMetadataEndpoint()

  cache = { families, expiresAt: Date.now() + CACHE_TTL_MS }
  return families
}
