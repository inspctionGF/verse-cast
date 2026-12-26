import { execFileSync } from 'node:child_process'

const PROCESS_NAMES = { win32: 'VerseCast NDI.exe', darwin: 'VerseCast NDI', linux: 'versecast-ndi' }

/** Vrai si l'application installée (et non la version de développement) est ouverte. */
export function isInstalledAppRunning() {
  const name = PROCESS_NAMES[process.platform]
  if (!name) return false
  try {
    if (process.platform === 'win32') {
      const output = execFileSync('tasklist', ['/FI', `IMAGENAME eq ${name}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8' })
      return output.toLowerCase().includes(`"${name.toLowerCase()}"`)
    }
    return execFileSync('ps', ['-A', '-o', 'comm='], { encoding: 'utf8' })
      .split('\n')
      .some((line) => line.trim().split('/').pop() === name)
  } catch {
    return false
  }
}
