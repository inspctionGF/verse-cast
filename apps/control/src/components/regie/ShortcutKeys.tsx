import { Fragment } from 'react'

/** Une alternative par groupe de touches ; dans un groupe, « + » lie les touches d'un accord. */
export function ShortcutKeys({ keys }: { keys: readonly string[] }) {
  return (
    <span className="rg-keycaps">
      {keys.map((chord) => (
        <span key={chord} className="rg-keycap-chord">
          {chord.split('+').map((key, index) => (
            <Fragment key={key}>
              {index > 0 ? <span className="rg-keycap-plus" aria-hidden="true">+</span> : null}
              <kbd className="rg-keycap">{key}</kbd>
            </Fragment>
          ))}
        </span>
      ))}
    </span>
  )
}
