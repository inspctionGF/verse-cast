import { useEffect, useState } from 'react'
import { fetchTranslations } from '../../lib/api'
import { Combobox } from '../Combobox'
import { Switch } from '../regie/Switch'

export interface Languages {
  translation: string
  dual: boolean
  secondary: string
}

interface CompanionLanguagesProps {
  value: Languages
  onChange: (value: Languages) => void
}

/** Version des versets, et seconde langue à l'écran. */
export function CompanionLanguages({ value, onChange }: CompanionLanguagesProps) {
  const [translations, setTranslations] = useState<Array<{ code: string; name: string }>>([])
  useEffect(() => {
    fetchTranslations().then(setTranslations).catch(console.error)
  }, [])
  const options = translations.map((item) => ({ value: item.code, label: item.code, description: item.name }))

  return (
    <div className="cp-languages">
      <Combobox
        value={value.translation}
        options={options}
        ariaLabel="Version de la Bible"
        // Choisir la seconde version comme première les échange.
        onChange={(translation) => onChange({ ...value, translation, secondary: translation === value.secondary ? value.translation : value.secondary })}
      />
      {value.dual ? (
        <Combobox
          value={value.secondary}
          options={options.filter((item) => item.value !== value.translation)}
          ariaLabel="Seconde version"
          onChange={(secondary) => onChange({ ...value, secondary })}
        />
      ) : null}
      <span className="cp-toggle">
        <span>Deux langues</span>
        <Switch checked={value.dual} label="Afficher deux versions" onChange={(dual) => onChange({ ...value, dual })} />
      </span>
    </div>
  )
}
