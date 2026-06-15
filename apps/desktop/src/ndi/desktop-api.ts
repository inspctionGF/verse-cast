import { app } from 'electron'
import { getNdiModuleInfo } from './module-info.js'

export async function reportNdiInfoToServer(apiBase: string): Promise<void> {
  const moduleInfo = getNdiModuleInfo()
  try {
    await fetch(`${apiBase}/api/ndi/info`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        installed: moduleInfo.installed,
        moduleVersion: moduleInfo.moduleVersion,
        appVersion: app.getVersion(),
        installPath: app.getPath('userData'),
      }),
    })
  } catch {
    // Serveur pas encore prêt.
  }
}

export async function applyNdiAutoStart(apiBase: string): Promise<boolean> {
  try {
    const response = await fetch(`${apiBase}/api/preferences`)
    if (!response.ok) return false
    const data = (await response.json()) as { preferences?: { ndiAutoStart?: boolean } }
    if (!data.preferences?.ndiAutoStart) return false

    await fetch(`${apiBase}/api/ndi`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: true }),
    })
    return true
  } catch {
    // Ignorer si le serveur n'est pas prêt.
    return false
  }
}

export function getDesktopNdiInfo() {
  const moduleInfo = getNdiModuleInfo()
  return {
    ...moduleInfo,
    appVersion: app.getVersion(),
    userDataPath: app.getPath('userData'),
    isDesktop: true,
  }
}
