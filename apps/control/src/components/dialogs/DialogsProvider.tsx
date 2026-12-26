import { createContext, lazy, Suspense, useCallback, useContext, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'

const MediaLibrary = lazy(() => import('./MediaLibrary').then((module) => ({ default: module.MediaLibrary })))

export interface ConfirmOptions {
  title: string
  message?: string
  confirmLabel: string
  /** `null` : simple information, sans choix. */
  cancelLabel?: string | null
  danger?: boolean
}

interface Dialogs {
  confirm: (options: ConfirmOptions) => Promise<boolean>
  /** Ouvre la médiathèque ; `null` si l'opérateur renonce. */
  pickImage: () => Promise<string | null>
}

interface Asked extends ConfirmOptions {
  id: number
  anchor: DOMRect | null
  resolve: (accepted: boolean) => void
}

const DialogsContext = createContext<Dialogs | null>(null)

export function useDialogs(): Dialogs {
  const dialogs = useContext(DialogsContext)
  if (!dialogs) throw new Error('useDialogs doit être utilisé dans DialogsProvider')
  return dialogs
}

/** Confirmations et médiathèque, appelées comme de simples fonctions depuis n'importe quel écran. */
export function DialogsProvider({ children }: { children: ReactNode }) {
  const [asked, setAsked] = useState<Asked | null>(null)
  const [picking, setPicking] = useState<{ resolve: (url: string | null) => void } | null>(null)
  const nextId = useRef(0)

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        // La question se pose à côté du bouton pressé ; sans bouton (clavier), au centre.
        const trigger = document.activeElement?.closest('button, a')
        const id = (nextId.current += 1)
        setAsked((current) => {
          current?.resolve(false)
          return { ...options, id, anchor: trigger?.getBoundingClientRect() ?? null, resolve }
        })
      }),
    [],
  )
  const pickImage = useCallback(() => new Promise<string | null>((resolve) => setPicking({ resolve })), [])
  const value = useMemo(() => ({ confirm, pickImage }), [confirm, pickImage])

  return (
    <DialogsContext.Provider value={value}>
      {children}
      {picking ? (
        <Suspense fallback={null}>
          <MediaLibrary
            onClose={(url) => {
              picking.resolve(url)
              setPicking(null)
            }}
          />
        </Suspense>
      ) : null}
      {asked ? (
        <ConfirmPopover
          key={asked.id}
          {...asked}
          onClose={(accepted) => {
            asked.resolve(accepted)
            setAsked(null)
          }}
        />
      ) : null}
    </DialogsContext.Provider>
  )
}

const GAP = 8

function ConfirmPopover({ title, message, confirmLabel, cancelLabel = 'Annuler', danger = false, anchor, onClose }: Asked & { onClose: (accepted: boolean) => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  // Transparent, et non masqué, le temps d'être placé : un élément masqué ne peut pas recevoir le focus.
  const [place, setPlace] = useState<CSSProperties>({ opacity: 0 })

  useLayoutEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    if (!anchor) {
      setPlace({})
      return
    }
    const { offsetWidth: width, offsetHeight: height } = dialog
    const below = anchor.bottom + GAP + height <= window.innerHeight
    setPlace({
      margin: 0,
      top: below ? anchor.bottom + GAP : Math.max(GAP, anchor.top - GAP - height),
      left: Math.min(Math.max(GAP, anchor.left + anchor.width / 2 - width / 2), window.innerWidth - width - GAP),
    })
  }, [anchor])

  return (
    <dialog
      ref={ref}
      className="rg-dialog rg-confirm"
      style={place}
      aria-labelledby="rg-confirm-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) event.currentTarget.close('')
      }}
      onClose={(event) => onClose(event.currentTarget.returnValue === 'oui')}
    >
      <form method="dialog">
        <h2 id="rg-confirm-title">{title}</h2>
        {message ? <p>{message}</p> : null}
        <div>
          {/* En premier : c'est lui qui reçoit le focus, Entrée ne supprime rien par surprise. */}
          {cancelLabel === null ? null : (
            <button type="submit" value="" className="rg-btn rg-btn-quiet">
              {cancelLabel}
            </button>
          )}
          <button type="submit" value="oui" className={`rg-btn${danger ? ' rg-btn-danger' : ''}`}>
            {confirmLabel}
          </button>
        </div>
      </form>
    </dialog>
  )
}
