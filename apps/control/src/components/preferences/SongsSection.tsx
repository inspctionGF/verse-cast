import { useState } from 'react'
import { DEFAULT_SACRED_NAMES, type PastePreferences } from '@verse-cast/shared'
import { useAppPreferences } from '../../hooks/useAppPreferences'
import { useDialogs } from '../dialogs/DialogsProvider'
import { Switch } from '../regie/Switch'
import { NumberSetting, SettingGroup, SettingRow } from './layout'

const parseNames = (text: string) => [...new Set(text.split(/[\n,;]/).map((name) => name.trim().slice(0, 60)).filter(Boolean))].slice(0, 200)

/** Ce que VerseCast fait des chants : collage, défilement, licence. */
export function SongsSection() {
  const { preferences, error, save } = useAppPreferences()
  const { confirm } = useDialogs()
  const [names, setNames] = useState<string | null>(null)

  if (!preferences) return <p className="pf-hint">{error ?? 'Lecture des réglages…'}</p>
  const { paste, autoplay } = preferences
  const setPaste = (patch: Partial<PastePreferences>) => save({ paste: { ...paste, ...patch } })

  async function restoreNames() {
    if (await confirm({ title: 'Reprendre la liste de départ ?', message: 'Les mots que vous avez ajoutés seront retirés.', confirmLabel: 'Reprendre' })) {
      setNames(null)
      setPaste({ names: DEFAULT_SACRED_NAMES })
    }
  }

  return (
    <>
      {error ? (
        <p className="pf-error" role="alert">
          {error}
        </p>
      ) : null}
      <SettingGroup title="Paroles collées" hint="Appliqué quand vous collez des paroles dans l’éditeur. Les chants déjà enregistrés ne changent pas.">
        <SettingRow label="Ranger les paroles" hint="Reconnaît strophes, refrains, accords et crédits">
          <Switch checked={paste.tidy} label="Ranger les paroles collées" onChange={(tidy) => setPaste({ tidy })} />
        </SettingRow>
        <SettingRow label="Lignes par diapositive" hint="Une ligne vide commence toujours une nouvelle diapositive">
          <NumberSetting label="Lignes par diapositive" value={paste.lines} min={1} max={12} onSave={(lines) => setPaste({ lines })} />
        </SettingRow>
        <SettingRow label="Majuscule au début de chaque ligne">
          <Switch checked={paste.capitalizeLines} label="Majuscule au début de chaque ligne" onChange={(capitalizeLines) => setPaste({ capitalizeLines })} />
        </SettingRow>
        <SettingRow label="Majuscule aux noms sacrés" hint="« jésus » devient « Jésus », « bondye » devient « Bondye »">
          <Switch checked={paste.capitalizeNames} label="Majuscule aux noms sacrés" onChange={(capitalizeNames) => setPaste({ capitalizeNames })} />
        </SettingRow>
        {paste.capitalizeNames ? (
          <div className="pf-names">
            <label htmlFor="pf-names">Mots concernés, séparés par une virgule</label>
            <textarea
              id="pf-names"
              rows={4}
              value={names ?? paste.names.join(', ')}
              onChange={(event) => setNames(event.target.value)}
              onBlur={() => {
                if (names === null) return
                setPaste({ names: parseNames(names) })
                setNames(null)
              }}
            />
            <button type="button" className="rg-btn rg-btn-quiet" onClick={() => void restoreNames()}>
              Reprendre la liste de départ
            </button>
          </div>
        ) : null}
        <SettingRow label="Caractères simples" hint="Remplace les guillemets, tirets longs et points de suspension typographiques">
          <Switch checked={paste.plainCharacters} label="Caractères simples" onChange={(plainCharacters) => setPaste({ plainCharacters })} />
        </SettingRow>
      </SettingGroup>
      <SettingGroup title="Défilement automatique" hint="Valeurs proposées dans l’espace Direct, au-dessus des diapositives.">
        <SettingRow label="Secondes par diapositive">
          <NumberSetting label="Secondes par diapositive" value={autoplay.seconds} min={1} max={600} onSave={(seconds) => save({ autoplay: { ...autoplay, seconds } })} />
        </SettingRow>
        <SettingRow label="Recommencer à la fin">
          <Switch checked={autoplay.loop} label="Recommencer à la fin" onChange={(loop) => save({ autoplay: { ...autoplay, loop } })} />
        </SettingRow>
        <SettingRow label="Partir du début du chant" hint="Sinon, le défilement part de la diapositive choisie">
          <Switch checked={autoplay.fromStart} label="Partir du début du chant" onChange={(fromStart) => save({ autoplay: { ...autoplay, fromStart } })} />
        </SettingRow>
      </SettingGroup>
      <SettingGroup title="Licence">
        <SettingRow label="Licence CCLI de l’église" hint="Ajoutée aux crédits des chants dans tous les thèmes qui les affichent (Design, Crédits et CCLI)">
          <input
            className="pf-port"
            type="text"
            maxLength={30}
            aria-label="Numéro de licence CCLI de l’église"
            defaultValue={preferences.ccliLicense}
            onBlur={(event) => {
              const ccliLicense = event.target.value.trim()
              if (ccliLicense !== preferences.ccliLicense) save({ ccliLicense })
            }}
            onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
          />
        </SettingRow>
      </SettingGroup>
    </>
  )
}
