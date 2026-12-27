import { useEffect, useState } from 'react'
import { useVerseCastDesktop } from '../../hooks/useVerseCastDesktop'
import type { DesktopBackgroundState } from '../../verse-cast-desktop'
import { Switch } from '../regie/Switch'
import { SettingGroup, SettingRow } from './layout'

/** Démarrage avec le système et arrière-plan : seulement dans l'application de bureau. */
export function BackgroundGroup() {
  const desktop = useVerseCastDesktop()
  const [state, setState] = useState<DesktopBackgroundState | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    desktop?.getBackgroundState?.().then(setState, console.error)
  }, [desktop])

  if (!desktop || !state) return null

  const change = (patch: Partial<DesktopBackgroundState>) => {
    setFailed(false)
    desktop.setBackgroundState(patch).then(setState, () => setFailed(true))
  }
  const openLabel = desktop.platform === 'win32' ? 'Ouvrir avec Windows' : "Ouvrir au démarrage de l'ordinateur"

  return (
    <SettingGroup title="Démarrage et arrière-plan">
      {state.canOpenAtLogin ? (
        <SettingRow label={openLabel} hint="VerseCast se lance dès que vous ouvrez votre session">
          <Switch checked={state.openAtLogin} label={openLabel} onChange={(openAtLogin) => change({ openAtLogin })} />
        </SettingRow>
      ) : null}
      {state.openAtLogin ? (
        <SettingRow label="Démarrer en arrière-plan" hint="Sans fenêtre : seule l’icône près de l’horloge apparaît">
          <Switch checked={state.startHidden} label="Démarrer en arrière-plan" onChange={(startHidden) => change({ startHidden })} />
        </SettingRow>
      ) : null}
      <SettingRow label="Garder en arrière-plan à la fermeture" hint="La croix masque la régie et la diffusion continue. Pour quitter : clic droit sur l’icône près de l’horloge">
        <Switch checked={state.closeToTray} label="Garder en arrière-plan à la fermeture" onChange={(closeToTray) => change({ closeToTray })} />
      </SettingRow>
      <SettingRow label="Afficher sans la carte graphique" hint="Seulement si l’image scintille ou reste noire. Plus lent ; prend effet au prochain lancement">
        <Switch checked={state.softwareRendering ?? false} label="Afficher sans la carte graphique" onChange={(softwareRendering) => change({ softwareRendering })} />
      </SettingRow>
      {failed ? (
        <p className="pf-error" role="alert">
          Ce réglage n’a pas pu être enregistré.
        </p>
      ) : null}
    </SettingGroup>
  )
}
