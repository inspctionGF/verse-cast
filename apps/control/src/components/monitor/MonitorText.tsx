import type { VersePayload } from '@verse-cast/shared'
import { useFittedText } from '../../hooks/useFittedText'

interface MonitorTextProps {
  verses: VersePayload[]
}

/** Texte lu à distance : rien d'autre que les mots, à la plus grande taille possible. */
export function MonitorText({ verses }: MonitorTextProps) {
  const [first] = verses
  // Une annonce se met en page comme des paroles : ses lignes comptent.
  const isSong = Boolean(first?.song || first?.card)
  // La seconde langue suit toujours la première : même traduction = même colonne.
  const main = isSong ? verses.slice(0, 1) : verses.filter((verse) => verse.translationCode === first?.translationCode)
  const second = verses.filter((verse) => !main.includes(verse))
  const ref = useFittedText<HTMLDivElement>(verses.map((verse) => verse.translationCode + verse.text).join('|'), isSong)

  return (
    <div className="pm-text">
      <div ref={ref} data-song={isSong || undefined}>
        {main.map((verse, index) => (
          <p key={index}>
            {main.length > 1 ? <span className="pm-number">{verse.verse}</span> : null}
            {verse.text}
          </p>
        ))}
        {second.map((verse, index) => (
          <p key={index} className="pm-second">
            {verse.text}
          </p>
        ))}
      </div>
    </div>
  )
}
