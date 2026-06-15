import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const CACHE_TTL_MS = 5 * 60 * 1000

let cache: { fonts: string[]; expiresAt: number } | null = null

function normalizeFontNames(raw: string[]): string[] {
  const names = new Set<string>()
  for (const item of raw) {
    const trimmed = item.trim()
    if (!trimmed) continue
    names.add(trimmed)
  }
  return [...names].sort((a, b) => a.localeCompare(b, 'fr', { sensitivity: 'base' }))
}

async function listWindowsFonts(): Promise<string[]> {
  const script =
    'Add-Type -AssemblyName System.Drawing; (New-Object System.Drawing.Text.InstalledFontCollection).Families | ForEach-Object Name'
  const { stdout } = await execFileAsync(
    'powershell.exe',
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script],
    { maxBuffer: 16 * 1024 * 1024, windowsHide: true },
  )
  return stdout.split(/\r?\n/)
}

function parseFcList(stdout: string): string[] {
  const names = new Set<string>()
  for (const line of stdout.split('\n')) {
    const family = line.split(',')[0]?.trim()
    if (family) names.add(family)
  }
  return [...names]
}

async function listFcFonts(): Promise<string[]> {
  const { stdout } = await execFileAsync(
    'fc-list',
    [':family'],
    { maxBuffer: 16 * 1024 * 1024 },
  )
  return parseFcList(stdout)
}

async function listMacFontsFromProfiler(): Promise<string[]> {
  const { stdout } = await execFileAsync('system_profiler', ['SPFontsDataType'], {
    maxBuffer: 32 * 1024 * 1024,
  })
  const names = new Set<string>()
  for (const line of stdout.split('\n')) {
    const match = line.match(/^\s+Family:\s*(.+)$/)
    if (match?.[1]) names.add(match[1].trim())
  }
  return [...names]
}

async function listPlatformFonts(): Promise<string[]> {
  if (process.platform === 'win32') {
    return listWindowsFonts()
  }
  if (process.platform === 'darwin') {
    try {
      return await listFcFonts()
    } catch {
      return listMacFontsFromProfiler()
    }
  }
  try {
    return await listFcFonts()
  } catch {
    return []
  }
}

export async function listInstalledFonts(): Promise<string[]> {
  if (cache && cache.expiresAt > Date.now()) {
    return cache.fonts
  }

  try {
    const fonts = normalizeFontNames(await listPlatformFonts())
    cache = { fonts, expiresAt: Date.now() + CACHE_TTL_MS }
    return fonts
  } catch (error) {
    console.error('Impossible de lister les polices installées:', error)
    return cache?.fonts ?? []
  }
}
