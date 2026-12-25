import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type {
  BackgroundVariant,
  ThemeConfig,
  ThemeDraft,
  ThemePreset,
  VerseContainerContent,
  VerseContainerStyle,
  VerseContentBoxStyle,
  VersePlacement,
} from '@verse-cast/shared'
import {
  BACKGROUND_IMAGE_FIT_OPTIONS,
  DEFAULT_REFERENCE_BOX,
  DEFAULT_REFERENCE_BOX_LAYOUT,
  DEFAULT_THEME,
  DEFAULT_VERSE_CONTAINER,
  DEFAULT_VERSE_CONTAINER_LAYOUT,
  FONT_PRESET_OPTIONS,
  FONT_PICKER_INSTALLED_PREFIX,
  FONT_PICKER_GOOGLE_PREFIX,
  FONT_PICKER_MANUAL_VALUE,
  FONT_PICKER_PRESET_PREFIX,
  VERSE_PLACEMENT_OPTIONS,
  applyTextShadowParams,
  backgroundImageFileLabel,
  buildThemeSavePrompt,
  collapseBackgroundVariants,
  extractInstalledFontName,
  formatInstalledFontFamily,
  getActiveBackgroundVariant,
  getTextShadowParams,
  getVerseContainerContents,
  normalizeThemeConfig,
  resolveTextShadow,
  updateActiveVariantField,
  verseCastAssetUrl,
  verseContentBoxWithoutLayout,
  type ThemeSavePromptContext,
} from '@verse-cast/shared'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Box,
  Image,
  Layers,
  LayoutGrid,
  Palette,
  Play,
  Save,
  Sparkles,
  Tag,
  Timer,
  Type,
} from 'lucide-react'
import {
  previewTheme,
  previewStageTheme,
  persistThemeDraft,
  persistStageThemeDraft,
  fetchStageTheme,
  saveCustomTheme,
  setActiveTheme,
  setStageTheme,
  updateCustomTheme,
  uploadAsset,
} from '../lib/api'
import { useGoogleFonts } from '../hooks/useGoogleFonts'
import { useThemeWebFont } from '../hooks/useThemeWebFont'
import { Combobox } from './Combobox'
import { useDesignerThemePreviewOptional } from '../contexts/DesignerThemeContext'
import { ThemeSaveDialog } from './ThemeSaveDialog'
import { Toast, themeSyncStatusLabel, type ThemeSyncStatus } from './Toast'
import { DesignerBadgeControls } from './DesignerBadgeControls'
import { DesignerElementsPanel } from './DesignerElementsPanel'

interface ThemeEditorPanelProps {
  presets: ThemePreset[]
  activeThemeId: string
  themeDraft: ThemeDraft | null
  previewStageId?: string
  previewStageName?: string
  previewStageThemeId?: string
  previewStageRuntimeTheme?: ThemeConfig | null
  onSaved: () => void | Promise<void>
  onDraftChange: (theme: ThemeConfig | null) => void
  onPreviewTransition?: () => void
}

function DesignerSlider({
  label,
  value,
  min,
  max,
  step,
  unit = '',
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit?: string
  onChange: (value: number) => void
}) {
  return (
    <label className="vc-designer-slider">
      <div className="vc-designer-slider-head">
        <span>{label}</span>
        <span className="vc-designer-slider-value">
          {Number.isInteger(step) ? value : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="vc-designer-range"
      />
    </label>
  )
}

const PLACEMENT_PRESETS: Array<{ id: VersePlacement; hint: string }> = [
  { id: 'center', hint: 'Classique centré' },
  { id: 'lower-third', hint: 'Broadcast bas' },
  { id: 'upper-third', hint: 'Titre haut' },
  { id: 'bottom-left', hint: 'Coin bas G' },
  { id: 'bottom-right', hint: 'Coin bas D' },
  { id: 'lower-bar', hint: 'Bandeau pleine largeur' },
]

type DesignerFeatureId =
  | 'position'
  | 'typography'
  | 'reference-badge'
  | 'verse-container'
  | 'elements'
  | 'background'
  | 'shadows'
  | 'transition'

const DESIGNER_FEATURES: Array<{
  id: DesignerFeatureId
  label: string
  icon: typeof Palette
}> = [
  { id: 'position', label: 'Position', icon: Layers },
  { id: 'typography', label: 'Police', icon: Type },
  { id: 'reference-badge', label: 'Badge référence', icon: Tag },
  { id: 'verse-container', label: 'Conteneur', icon: Box },
  { id: 'elements', label: 'Éléments', icon: LayoutGrid },
  { id: 'background', label: 'Fond', icon: Image },
  { id: 'shadows', label: 'Ombres', icon: Sparkles },
  { id: 'transition', label: 'Transition', icon: Timer },
]

const DESIGNER_FEATURE_LABELS: Record<DesignerFeatureId, string> = {
  position: 'Position du verset',
  typography: 'Police & couleurs',
  'reference-badge': 'Badge référence',
  'verse-container': 'Conteneur verset',
  elements: 'Éléments de scène',
  background: 'Fond de scène',
  shadows: 'Ombres texte',
  transition: 'Transition',
}

const VERSE_CONTAINER_CONTENT_OPTIONS: Array<{ id: VerseContainerContent; label: string }> = [
  { id: 'reference', label: 'Référence biblique' },
  { id: 'verse-body', label: 'Corps du verset' },
  { id: 'translation-badge', label: 'Badge traduction' },
]

export function ThemeEditorPanel({
  presets,
  activeThemeId,
  themeDraft,
  previewStageId,
  previewStageName,
  previewStageThemeId,
  previewStageRuntimeTheme,
  onSaved,
  onDraftChange,
  onPreviewTransition,
}: ThemeEditorPanelProps) {
  const editingStageId = previewStageId
  const effectiveThemeId = previewStageThemeId ?? activeThemeId
  const [name, setName] = useState('')
  const [theme, setTheme] = useState<ThemeConfig>({ ...DEFAULT_THEME })
  const [busy, setBusy] = useState(false)
  const [syncStatus, setSyncStatus] = useState<ThemeSyncStatus>('saved')
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' | 'info' } | null>(
    null,
  )
  const [savePrompt, setSavePrompt] = useState<ThemeSavePromptContext | null>(null)
  const [activeFeatureId, setActiveFeatureId] = useState<DesignerFeatureId | null>('position')
  const [persistedTheme, setPersistedTheme] = useState<ThemeConfig | null>(null)
  const [persistedThemeLoading, setPersistedThemeLoading] = useState(false)
  const serverSyncTimerRef = useRef<number | undefined>(undefined)
  const previewBroadcastTimerRef = useRef<number | undefined>(undefined)
  const pendingPersistRef = useRef<{ theme: ThemeConfig; themeId: string; stageId?: string } | null>(
    null,
  )
  const baselineRef = useRef<string>('')
  const userEditedRef = useRef(false)
  const skipPersistOnUnmountRef = useRef(false)
  const mountedRef = useRef(true)

  const activePreset = useMemo(
    () => presets.find((preset) => preset.id === effectiveThemeId),
    [presets, effectiveThemeId],
  )

  const shadowParams = useMemo(() => getTextShadowParams(theme), [theme])
  const shadowPreview = useMemo(() => resolveTextShadow(theme), [theme])
  const activeBackground = useMemo(() => getActiveBackgroundVariant(theme), [theme])
  const designerThemePreview = useDesignerThemePreviewOptional()
  const { fonts: googleFonts, loading: googleFontsLoading } = useGoogleFonts()

  const fontPickerOptions = useMemo(() => {
    const builtIn = FONT_PRESET_OPTIONS.filter((item) => item.id !== 'custom').map((item) => ({
      value: `${FONT_PICKER_PRESET_PREFIX}${item.id}`,
      label: item.label,
      description: 'Intégrée',
    }))
    const catalog = googleFonts.map((family) => ({
      value: `${FONT_PICKER_GOOGLE_PREFIX}${encodeURIComponent(family)}`,
      label: family,
      description: 'Google Fonts',
    }))
    return [
      ...builtIn,
      ...(catalog.length > 0
        ? catalog
        : [
            {
              value: '__google_empty__',
              label: googleFontsLoading
                ? 'Chargement du catalogue…'
                : 'Catalogue Google Fonts indisponible',
              disabled: true,
            },
          ]),
      {
        value: FONT_PICKER_MANUAL_VALUE,
        label: 'Saisie libre',
        description: 'CSS personnalisé',
      },
    ]
  }, [googleFonts, googleFontsLoading])

  useThemeWebFont(theme)

  const fontPickerValue = useMemo(() => {
    const preset = theme.fontPreset ?? 'dm-sans'
    if (preset !== 'custom') {
      return `${FONT_PICKER_PRESET_PREFIX}${preset}`
    }
    const installedName = extractInstalledFontName(theme.fontFamily)
    if (installedName) {
      const match = googleFonts.find(
        (family) => family.localeCompare(installedName, 'fr', { sensitivity: 'base' }) === 0,
      )
      if (match) {
        return `${FONT_PICKER_GOOGLE_PREFIX}${encodeURIComponent(match)}`
      }
      const legacyInstalled = `${FONT_PICKER_INSTALLED_PREFIX}${encodeURIComponent(installedName)}`
      if (fontPickerOptions.some((option) => option.value === legacyInstalled)) {
        return legacyInstalled
      }
    }
    return FONT_PICKER_MANUAL_VALUE
  }, [theme.fontPreset, theme.fontFamily, googleFonts, fontPickerOptions])

  function handleFontPickerChange(value: string) {
    if (value.startsWith(FONT_PICKER_PRESET_PREFIX)) {
      updateField(
        'fontPreset',
        value.slice(FONT_PICKER_PRESET_PREFIX.length) as ThemeConfig['fontPreset'],
      )
      return
    }
    if (value.startsWith(FONT_PICKER_GOOGLE_PREFIX) || value.startsWith(FONT_PICKER_INSTALLED_PREFIX)) {
      const prefix =
        value.startsWith(FONT_PICKER_GOOGLE_PREFIX)
          ? FONT_PICKER_GOOGLE_PREFIX
          : FONT_PICKER_INSTALLED_PREFIX
      const family = decodeURIComponent(value.slice(prefix.length))
      publish({
        ...theme,
        fontPreset: 'custom',
        fontFamily: formatInstalledFontFamily(family),
      })
      return
    }
    if (value === FONT_PICKER_MANUAL_VALUE) {
      updateField('fontPreset', 'custom')
    }
  }

  const stageContextKey = `${previewStageId ?? 'global'}:${effectiveThemeId}`

  function syncPreviewTheme(next: ThemeConfig) {
    const normalized = normalizeThemeConfig(next)
    onDraftChange(normalized)
    designerThemePreview?.setPreviewTheme(normalized)
  }

  useEffect(() => {
    userEditedRef.current = false
    onDraftChange(null)
    designerThemePreview?.setPreviewTheme(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset à chaque changement de stage/thème
  }, [stageContextKey])

  useEffect(() => {
    if (!activePreset || !editingStageId) {
      setPersistedTheme(null)
      setPersistedThemeLoading(false)
      return
    }

    let cancelled = false
    setPersistedThemeLoading(true)

    fetchStageTheme(editingStageId, effectiveThemeId)
      .then((data) => {
        if (cancelled) return
        setPersistedTheme(normalizeThemeConfig(data.theme))
      })
      .catch(() => {
        if (!cancelled) setPersistedTheme(null)
      })
      .finally(() => {
        if (!cancelled) setPersistedThemeLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [activePreset, editingStageId, effectiveThemeId, stageContextKey])

  useEffect(() => {
    if (!activePreset) return
    if (editingStageId && persistedThemeLoading) return
    if (userEditedRef.current) return

    const fromDraft =
      !editingStageId && themeDraft?.themeId === effectiveThemeId
        ? { ...DEFAULT_THEME, ...themeDraft.theme }
        : null
    const fromPersisted = persistedTheme
    const fromRuntime =
      !fromPersisted && previewStageRuntimeTheme
        ? normalizeThemeConfig(previewStageRuntimeTheme)
        : null
    const next = fromPersisted ?? fromDraft ?? fromRuntime ?? { ...DEFAULT_THEME, ...activePreset.theme }
    const withShadow = applyTextShadowParams(next, getTextShadowParams(next))
    const collapsed = collapseBackgroundVariants(withShadow)
    setTheme(collapsed)
    setName(activePreset.builtin ? `${activePreset.name} (copie)` : activePreset.name)
    baselineRef.current = JSON.stringify(collapsed)
    syncPreviewTheme(collapsed)
    setSyncStatus(fromDraft || fromPersisted ? 'dirty' : 'saved')
    scheduleServerSync(collapsed, effectiveThemeId)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- recharger uniquement au changement de stage/thème
  }, [
    activePreset,
    effectiveThemeId,
    stageContextKey,
    editingStageId,
    persistedTheme,
    persistedThemeLoading,
    themeDraft,
  ])

  const onDraftChangeRef = useRef(onDraftChange)
  onDraftChangeRef.current = onDraftChange
  const clearPreviewThemeRef = useRef(designerThemePreview?.setPreviewTheme)
  clearPreviewThemeRef.current = designerThemePreview?.setPreviewTheme

  useEffect(() => {
    mountedRef.current = true

    function flushPendingPersist() {
      const pending = pendingPersistRef.current
      if (!pending) return
      const url = pending.stageId
        ? `/api/stages/${pending.stageId}/theme/draft`
        : '/api/themes/draft'
      void fetch(url, {
        method: 'POST',
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ theme: pending.theme, themeId: pending.themeId }),
      })
      pendingPersistRef.current = null
    }

    function handleBeforeUnload() {
      if (skipPersistOnUnmountRef.current) return
      flushPendingPersist()
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => {
      mountedRef.current = false
      window.removeEventListener('beforeunload', handleBeforeUnload)
      window.clearTimeout(serverSyncTimerRef.current)
      window.clearTimeout(previewBroadcastTimerRef.current)
      onDraftChangeRef.current(null)
      clearPreviewThemeRef.current?.(null)
      if (skipPersistOnUnmountRef.current) {
        pendingPersistRef.current = null
        return
      }
      flushPendingPersist()
    }
  }, [])

  function showToast(message: string, tone: 'success' | 'error' | 'info' = 'info') {
    setToast({ message, tone })
    window.setTimeout(() => setToast(null), 3200)
  }

  function cancelPendingPreviewWork() {
    window.clearTimeout(serverSyncTimerRef.current)
    window.clearTimeout(previewBroadcastTimerRef.current)
    pendingPersistRef.current = null
  }

  async function broadcastPreviewNow(next: ThemeConfig, themeId = effectiveThemeId) {
    if (editingStageId) {
      await previewStageTheme(editingStageId, next, themeId)
    } else {
      await previewTheme(next, themeId, previewStageId)
    }
  }

  function schedulePreviewBroadcast(next: ThemeConfig, themeId = effectiveThemeId) {
    window.clearTimeout(previewBroadcastTimerRef.current)
    if (!mountedRef.current) return
    previewBroadcastTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return
      void broadcastPreviewNow(next, themeId).catch(() => {})
    }, 100)
  }

  function schedulePersistDraft(next: ThemeConfig, themeId = effectiveThemeId) {
    window.clearTimeout(serverSyncTimerRef.current)
    if (!mountedRef.current) return
    setSyncStatus((current) => (current === 'saving' ? 'saving' : 'dirty'))
    serverSyncTimerRef.current = window.setTimeout(() => {
      if (!mountedRef.current) return
      setSyncStatus('syncing')
      void (async () => {
        try {
          await persistDraftNow(next, themeId)
          if (!mountedRef.current) return
          const dirty = JSON.stringify(next) !== baselineRef.current
          setSyncStatus(dirty ? 'dirty' : 'saved')
        } catch {
          if (!mountedRef.current) return
          setSyncStatus('error')
        }
      })()
    }, 450)
  }

  function scheduleServerSync(next: ThemeConfig, themeId = effectiveThemeId) {
    schedulePreviewBroadcast(next, themeId)
    schedulePersistDraft(next, themeId)
  }

  async function persistDraftNow(next: ThemeConfig, themeId = effectiveThemeId) {
    pendingPersistRef.current = {
      theme: next,
      themeId,
      stageId: editingStageId,
    }
    try {
      if (editingStageId) {
        await persistStageThemeDraft(editingStageId, next, themeId)
      } else {
        await persistThemeDraft(next, themeId)
      }
      pendingPersistRef.current = null
    } catch {
      setSyncStatus('error')
      showToast('Impossible d\'enregistrer les modifications.', 'error')
      throw new Error('persist failed')
    }
  }

  function publish(next: ThemeConfig) {
    skipPersistOnUnmountRef.current = false
    const normalized = normalizeThemeConfig(next)
    userEditedRef.current = true
    setTheme(normalized)
    syncPreviewTheme(normalized)
    scheduleServerSync(normalized)
  }

  function publishBackground(next: ThemeConfig) {
    publish(collapseBackgroundVariants(next))
  }

  function updateBackgroundField<K extends keyof BackgroundVariant>(
    field: K,
    value: BackgroundVariant[K],
  ) {
    publishBackground(updateActiveVariantField(theme, field, value))
  }

  function updateField<K extends keyof ThemeConfig>(key: K, value: ThemeConfig[K]) {
    publish(
      (() => {
        const next = { ...theme, [key]: value }
        if (key === 'fontPreset' && value !== 'custom') {
          const preset = FONT_PRESET_OPTIONS.find((item) => item.id === value)
          if (preset?.family) next.fontFamily = preset.family
        }
        return next
      })(),
    )
  }

  function updateReferenceBox(partial: Partial<VerseContentBoxStyle>) {
    const current =
      theme.referenceBox ??
      ({ ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX), enabled: false } as VerseContentBoxStyle)
    publish({ ...theme, referenceBox: { ...current, ...partial } })
  }

  function setReferenceBadgeEnabled(enabled: boolean) {
    if (enabled) {
      updateReferenceBox({
        ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX),
        enabled: true,
        layout: undefined,
      })
      return
    }
    updateReferenceBox({ enabled: false, layout: undefined })
  }

  function setReferenceFreePosition(enabled: boolean) {
    updateReferenceBox({
      layout: enabled ? { ...(theme.referenceBox?.layout ?? DEFAULT_REFERENCE_BOX_LAYOUT) } : undefined,
    })
  }

  const referenceBox =
    theme.referenceBox ??
    ({ ...verseContentBoxWithoutLayout(DEFAULT_REFERENCE_BOX), enabled: false } as VerseContentBoxStyle)
  const referenceBadgeEnabled = Boolean(referenceBox.enabled)
  const referenceFreePosition = referenceBadgeEnabled && Boolean(referenceBox.layout)

  function updateVerseContainer(partial: Partial<VerseContainerStyle>) {
    const current =
      theme.verseContainer ??
      ({ ...DEFAULT_VERSE_CONTAINER, enabled: false } as VerseContainerStyle)
    publish({ ...theme, verseContainer: { ...current, ...partial } })
  }

  function setVerseContainerEnabled(enabled: boolean) {
    if (enabled) {
      updateVerseContainer({
        ...DEFAULT_VERSE_CONTAINER,
        enabled: true,
        layout: undefined,
      })
      return
    }
    updateVerseContainer({ enabled: false, layout: undefined })
  }

  function setVerseContainerFreePosition(enabled: boolean) {
    updateVerseContainer({
      layout: enabled ? { ...(theme.verseContainer?.layout ?? DEFAULT_VERSE_CONTAINER_LAYOUT) } : undefined,
    })
  }

  function toggleVerseContainerContent(content: VerseContainerContent, checked: boolean) {
    const current = getVerseContainerContents(theme.verseContainer)
    const next = checked ? [...new Set([...current, content])] : current.filter((item) => item !== content)
    if (next.length === 0) return
    updateVerseContainer({ contents: next })
  }

  const verseContainer =
    theme.verseContainer ??
    ({ ...DEFAULT_VERSE_CONTAINER, enabled: false } as VerseContainerStyle)
  const verseContainerEnabled = Boolean(verseContainer.enabled)
  const verseContainerFreePosition = verseContainerEnabled && Boolean(verseContainer.layout)
  const verseContainerContents = getVerseContainerContents(verseContainer)

  function updateShadow(partial: Parameters<typeof applyTextShadowParams>[1]) {
    publish(applyTextShadowParams(theme, partial))
  }

  async function commitSave(
    trimmedName: string,
    mode: 'update' | 'create',
    themeId: string | null,
  ) {
    setBusy(true)
    setSyncStatus('saving')
    try {
      let nextThemeId = themeId
      const normalizedTheme = normalizeThemeConfig(collapseBackgroundVariants(theme))

      if (mode === 'update' && themeId) {
        await updateCustomTheme(themeId, trimmedName, normalizedTheme)
      } else {
        const result = await saveCustomTheme(trimmedName, normalizedTheme)
        nextThemeId = result.preset.id
      }

      if (!nextThemeId) {
        throw new Error('Identifiant de thème manquant.')
      }

      if (editingStageId) {
        await setStageTheme(editingStageId, nextThemeId, normalizedTheme)
      } else {
        await setActiveTheme(nextThemeId)
      }
      setTheme(normalizedTheme)
      setName(trimmedName)
      baselineRef.current = JSON.stringify(normalizedTheme)
      cancelPendingPreviewWork()
      skipPersistOnUnmountRef.current = true
      onDraftChange(null)
      designerThemePreview?.setPreviewTheme(null)
      setSyncStatus('saved')
      showToast(
        mode === 'update' ? 'Thème mis à jour.' : 'Nouveau thème enregistré.',
        'success',
      )
      await onSaved()
      setSavePrompt(null)
    } catch (error) {
      console.error(error)
      setSyncStatus('error')
      const message =
        error instanceof Error && error.message.includes('déjà ce nom')
          ? 'Ce nom de thème existe déjà. Choisissez un autre nom ou remplacez le thème existant.'
          : 'Échec de l\'enregistrement du thème.'
      showToast(message, 'error')
    } finally {
      setBusy(false)
    }
  }

  async function handleSave() {
    if (!name.trim() || busy) return
    setSavePrompt(buildThemeSavePrompt(presets, effectiveThemeId, name.trim()))
  }

  async function handleConfirmUpdate() {
    if (!savePrompt?.updateTargetId) return
    await commitSave(savePrompt.requestedName, 'update', savePrompt.updateTargetId)
  }

  async function handleConfirmOverwrite() {
    if (!savePrompt?.overwriteTargetId) return
    await commitSave(savePrompt.requestedName, 'update', savePrompt.overwriteTargetId)
  }

  async function handleConfirmCreate(newName: string) {
    await commitSave(newName, 'create', null)
  }

  async function handleBackgroundImageUpload(file: File | null) {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      showToast('Image trop volumineuse (maximum 5 Mo).', 'error')
      return
    }
    setBusy(true)
    try {
      const data = await readFileAsBase64(file)
      const result = await uploadAsset(file.name, data)
      publishBackground(updateActiveVariantField(theme, 'backgroundImage', result.url))
      showToast('Image de fond téléversée.', 'success')
    } catch (error) {
      console.error(error)
      showToast(
        error instanceof Error ? error.message : 'Impossible de téléverser l\'image.',
        'error',
      )
    } finally {
      setBusy(false)
    }
  }

  function readFileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result
        if (typeof result !== 'string') {
          reject(new Error('Lecture du fichier impossible.'))
          return
        }
        const base64 = result.split(',')[1]
        if (!base64) {
          reject(new Error('Lecture du fichier impossible.'))
          return
        }
        resolve(base64)
      }
      reader.onerror = () => reject(new Error('Lecture du fichier impossible.'))
      reader.readAsDataURL(file)
    })
  }

  const designerTitle =
    editingStageId && previewStageName
      ? `Studio Designer — ${previewStageName}`
      : 'Studio Designer'

  const saveThemeButton = (
    <button
      type="button"
      disabled={busy || !name.trim()}
      onClick={() => void handleSave()}
      className="vc-btn vc-btn-primary text-xs"
    >
      <Save className="h-3.5 w-3.5" strokeWidth={2} />
      Enregistrer le thème
    </button>
  )

  const designerHeader = (
    <div className="vc-designer-page-panel-header-row">
      <div className="vc-panel-title vc-designer-page-panel-title">
        <Palette className="h-4 w-4 text-[var(--vc-accent)]" strokeWidth={2} />
        {designerTitle}
      </div>
      <div className="vc-designer-page-panel-header-actions">
        <span className={`vc-theme-status vc-theme-status-${syncStatus}`}>
          {themeSyncStatusLabel(syncStatus)}
        </span>
        {activePreset && (
          <span className="vc-designer-page-preset-label">
            {activePreset.name}
            {editingStageId ? ' · par sortie' : ''}
          </span>
        )}
        {saveThemeButton}
      </div>
    </div>
  )

  const positionPanel = (
    <>
      <p className="vc-designer-hint">
        Placez le verset sur la scène (centre, tiers, coins).
      </p>
      <div className="vc-designer-chip-grid">
        {PLACEMENT_PRESETS.map((item) => (
          <button
            key={item.id}
            type="button"
            title={item.hint}
            onClick={() => updateField('versePlacement', item.id)}
            className={`vc-designer-chip${
              (theme.versePlacement ?? 'center') === item.id ? ' vc-designer-chip-active' : ''
            }`}
          >
            {VERSE_PLACEMENT_OPTIONS.find((opt) => opt.id === item.id)?.label ?? item.id}
          </button>
        ))}
      </div>

      <div className="vc-designer-grid-compact vc-designer-grid-compact-3">
        <DesignerSlider
          label="Largeur contenu"
          value={theme.contentMaxWidth ?? 88}
          min={40}
          max={100}
          step={1}
          unit="%"
          onChange={(value) => updateField('contentMaxWidth', value)}
        />
        <DesignerSlider
          label="Marge horizontale"
          value={theme.safePaddingX ?? 80}
          min={0}
          max={160}
          step={4}
          unit="px"
          onChange={(value) => updateField('safePaddingX', value)}
        />
        <DesignerSlider
          label="Marge verticale"
          value={theme.safePaddingY ?? 96}
          min={0}
          max={160}
          step={4}
          unit="px"
          onChange={(value) => updateField('safePaddingY', value)}
        />
      </div>

      <div className="vc-designer-field vc-designer-field-tools">
        <span>Alignement horizontal</span>
        <div className="vc-designer-align-row">
          {([
            ['left', AlignLeft],
            ['center', AlignCenter],
            ['right', AlignRight],
          ] as const).map(([value, Icon]) => (
            <button
              key={value}
              type="button"
              onClick={() => updateField('textAlign', value)}
              className={`vc-btn vc-btn-ghost vc-btn-icon${
                theme.textAlign === value || (!theme.textAlign && value === 'center')
                  ? ' border-[var(--vc-accent-border)] bg-[var(--vc-accent-muted)]'
                  : ''
              }`}
            >
              <Icon className="h-3.5 w-3.5" strokeWidth={2} />
            </button>
          ))}
        </div>
      </div>
    </>
  )

  const typographyPanel = (
    <>
      <div className="vc-designer-grid-compact vc-designer-grid-compact-3">
        <label className="vc-designer-field">
          <span>Police</span>
          <Combobox
            fullWidth
            searchable
            searchPlaceholder="Rechercher une police Google…"
            value={fontPickerValue}
            onChange={handleFontPickerChange}
            ariaLabel="Police du verset"
            placeholder={
              googleFontsLoading ? 'Chargement du catalogue…' : 'Choisir une police Google'
            }
            options={fontPickerOptions}
          />
        </label>

        <DesignerSlider
          label="Taille verset"
          value={theme.fontSize}
          min={32}
          max={80}
          step={1}
          unit="px"
          onChange={(value) => updateField('fontSize', value)}
        />
        <DesignerSlider
          label="Échelle référence"
          value={theme.referenceScale ?? 1}
          min={0.5}
          max={1.4}
          step={0.05}
          onChange={(value) => updateField('referenceScale', value)}
        />
        <DesignerSlider
          label="Graisse"
          value={theme.fontWeight}
          min={300}
          max={800}
          step={100}
          onChange={(value) => updateField('fontWeight', value)}
        />
        <DesignerSlider
          label="Interligne"
          value={theme.lineHeight}
          min={1}
          max={2}
          step={0.05}
          onChange={(value) => updateField('lineHeight', value)}
        />
        <DesignerSlider
          label="Espacement lettres"
          value={theme.letterSpacing ?? 0}
          min={-0.02}
          max={0.2}
          step={0.01}
          unit="em"
          onChange={(value) => updateField('letterSpacing', value)}
        />
        <label className="vc-designer-field">
          <span>Couleur texte</span>
          <input
            type="color"
            value={theme.textColor}
            onChange={(event) => updateField('textColor', event.target.value)}
            className="vc-designer-color"
          />
        </label>
        <label className="vc-designer-field">
          <span>Couleur référence</span>
          <input
            type="color"
            value={theme.referenceColor}
            onChange={(event) => updateField('referenceColor', event.target.value)}
            className="vc-designer-color"
          />
        </label>
      </div>

      {fontPickerValue === FONT_PICKER_MANUAL_VALUE ? (
        <label className="vc-designer-field">
          <span>Famille personnalisée (CSS)</span>
          <input
            value={theme.fontFamily}
            onChange={(event) => updateField('fontFamily', event.target.value)}
            className="vc-input py-2 text-xs"
            placeholder="'Ma Police', sans-serif"
          />
        </label>
      ) : null}
    </>
  )

  const referenceBadgePanel = (
    <>
      <p className="vc-designer-hint">
        Habillez la référence biblique comme un badge web : fond, bordure, coins arrondis et
        transparence. Le verset conserve sa position définie dans le panneau Position.
      </p>

      <DesignerBadgeControls
        box={referenceBox}
        enabled={referenceBadgeEnabled}
        onEnabledChange={setReferenceBadgeEnabled}
        onChange={updateReferenceBox}
        previewLabel="Jean 3:16"
        previewTextStyle={{
          color: theme.referenceColor,
          fontWeight: Math.min(800, theme.fontWeight + 100),
          letterSpacing: '0.04em',
        }}
      />

      {referenceBadgeEnabled ? (
        <>
          <label className="vc-designer-check">
            <input
              type="checkbox"
              checked={referenceFreePosition}
              onChange={(event) => setReferenceFreePosition(event.target.checked)}
            />
            <span>Position libre sur la scène (indépendante du verset)</span>
          </label>

          {referenceFreePosition ? (
            <div className="vc-designer-grid-compact vc-designer-grid-compact-3">
              <DesignerSlider
                label="Position haut"
                value={referenceBox.layout?.top ?? DEFAULT_REFERENCE_BOX_LAYOUT.top}
                min={0}
                max={90}
                step={1}
                unit="%"
                onChange={(value) =>
                  updateReferenceBox({
                    layout: {
                      ...(referenceBox.layout ?? DEFAULT_REFERENCE_BOX_LAYOUT),
                      top: value,
                    },
                  })
                }
              />
              <DesignerSlider
                label="Position gauche"
                value={referenceBox.layout?.left ?? DEFAULT_REFERENCE_BOX_LAYOUT.left}
                min={0}
                max={90}
                step={1}
                unit="%"
                onChange={(value) =>
                  updateReferenceBox({
                    layout: {
                      ...(referenceBox.layout ?? DEFAULT_REFERENCE_BOX_LAYOUT),
                      left: value,
                    },
                  })
                }
              />
              <DesignerSlider
                label="Largeur max."
                value={referenceBox.layout?.width ?? DEFAULT_REFERENCE_BOX_LAYOUT.width}
                min={10}
                max={100}
                step={1}
                unit="%"
                onChange={(value) =>
                  updateReferenceBox({
                    layout: {
                      ...(referenceBox.layout ?? DEFAULT_REFERENCE_BOX_LAYOUT),
                      width: value,
                    },
                  })
                }
              />
            </div>
          ) : (
            <p className="vc-designer-hint">
              Le badge épouse la référence et suit la position du verset définie dans le panneau
              Position.
            </p>
          )}
        </>
      ) : null}
    </>
  )

  const verseContainerPanel = (
    <>
      <p className="vc-designer-hint">
        Regroupez la référence, le texte du verset et éventuellement le badge de traduction dans un
        même conteneur visuel (fond, bordure, padding). Le badge référence interne reste configurable
        séparément.
      </p>

      <DesignerBadgeControls
        box={verseContainer}
        enabled={verseContainerEnabled}
        onEnabledChange={setVerseContainerEnabled}
        onChange={updateVerseContainer}
        previewLabel="Conteneur verset"
        previewTextStyle={{
          color: theme.textColor,
          fontWeight: theme.fontWeight,
          fontSize: '0.85rem',
        }}
      />

      {verseContainerEnabled ? (
        <>
          <div className="vc-designer-field">
            <span>Éléments inclus dans le conteneur</span>
            <div className="vc-designer-check-list">
              {VERSE_CONTAINER_CONTENT_OPTIONS.map((option) => (
                <label key={option.id} className="vc-designer-check">
                  <input
                    type="checkbox"
                    checked={verseContainerContents.includes(option.id)}
                    onChange={(event) =>
                      toggleVerseContainerContent(option.id, event.target.checked)
                    }
                  />
                  <span>{option.label}</span>
                </label>
              ))}
            </div>
          </div>

          <DesignerSlider
            label="Espacement interne"
            value={verseContainer.gap ?? DEFAULT_VERSE_CONTAINER.gap ?? 12}
            min={0}
            max={48}
            step={2}
            unit="px"
            onChange={(value) => updateVerseContainer({ gap: value })}
          />

          <label className="vc-designer-check">
            <input
              type="checkbox"
              checked={verseContainerFreePosition}
              onChange={(event) => setVerseContainerFreePosition(event.target.checked)}
            />
            <span>Position libre sur la scène (indépendante du panneau Position)</span>
          </label>

          {verseContainerFreePosition ? (
            <div className="vc-designer-grid-compact vc-designer-grid-compact-3">
              <DesignerSlider
                label="Position haut"
                value={verseContainer.layout?.top ?? DEFAULT_VERSE_CONTAINER_LAYOUT.top}
                min={0}
                max={90}
                step={1}
                unit="%"
                onChange={(value) =>
                  updateVerseContainer({
                    layout: {
                      ...(verseContainer.layout ?? DEFAULT_VERSE_CONTAINER_LAYOUT),
                      top: value,
                    },
                  })
                }
              />
              <DesignerSlider
                label="Position gauche"
                value={verseContainer.layout?.left ?? DEFAULT_VERSE_CONTAINER_LAYOUT.left}
                min={0}
                max={90}
                step={1}
                unit="%"
                onChange={(value) =>
                  updateVerseContainer({
                    layout: {
                      ...(verseContainer.layout ?? DEFAULT_VERSE_CONTAINER_LAYOUT),
                      left: value,
                    },
                  })
                }
              />
              <DesignerSlider
                label="Largeur max."
                value={verseContainer.layout?.width ?? DEFAULT_VERSE_CONTAINER_LAYOUT.width}
                min={10}
                max={100}
                step={1}
                unit="%"
                onChange={(value) =>
                  updateVerseContainer({
                    layout: {
                      ...(verseContainer.layout ?? DEFAULT_VERSE_CONTAINER_LAYOUT),
                      width: value,
                    },
                  })
                }
              />
            </div>
          ) : (
            <p className="vc-designer-hint">
              Le conteneur suit la position du verset définie dans le panneau Position.
            </p>
          )}
        </>
      ) : null}
    </>
  )

  const elementsPanel = <DesignerElementsPanel theme={theme} onThemeChange={publish} />

  const shadowsPanel = (
    <>
      <div className="vc-designer-shadow-row">
        <div className="vc-designer-shadow-preview" style={{ textShadow: shadowPreview }}>
          Aperçu ombre en direct
        </div>
        <code className="vc-designer-shadow-code">{shadowPreview}</code>
      </div>

      <div className="vc-designer-grid-compact vc-designer-grid-compact-4">
        <DesignerSlider
          label="Décalage X"
          value={shadowParams.offsetX}
          min={-30}
          max={30}
          step={1}
          unit="px"
          onChange={(value) => updateShadow({ offsetX: value })}
        />
        <DesignerSlider
          label="Décalage Y"
          value={shadowParams.offsetY}
          min={-30}
          max={30}
          step={1}
          unit="px"
          onChange={(value) => updateShadow({ offsetY: value })}
        />
        <DesignerSlider
          label="Flou"
          value={shadowParams.blur}
          min={0}
          max={64}
          step={1}
          unit="px"
          onChange={(value) => updateShadow({ blur: value })}
        />
        <DesignerSlider
          label="Opacité"
          value={shadowParams.opacity}
          min={0}
          max={1}
          step={0.05}
          onChange={(value) => updateShadow({ opacity: value })}
        />
      </div>

      <div className="vc-designer-grid-compact vc-designer-grid-compact-2">
        <label className="vc-designer-field">
          <span>Couleur ombre</span>
          <input
            type="color"
            value={shadowParams.color}
            onChange={(event) => updateShadow({ color: event.target.value })}
            className="vc-designer-color"
          />
        </label>
        <div className="vc-designer-preset-row vc-designer-preset-row-inline">
          <button
            type="button"
            className="vc-designer-preset-btn"
            onClick={() =>
              updateShadow({ offsetX: 0, offsetY: 2, blur: 24, opacity: 0.6, color: '#000000' })
            }
          >
            Douce
          </button>
          <button
            type="button"
            className="vc-designer-preset-btn"
            onClick={() =>
              updateShadow({
                offsetX: 0,
                offsetY: 4,
                blur: 32,
                opacity: 0.85,
                color: '#000000',
              })
            }
          >
            Lisibilité vidéo
          </button>
          <button
            type="button"
            className="vc-designer-preset-btn"
            onClick={() =>
              updateShadow({ offsetX: 2, offsetY: 2, blur: 0, opacity: 0.9, color: '#000000' })
            }
          >
            Contour dur
          </button>
          <button
            type="button"
            className="vc-designer-preset-btn"
            onClick={() =>
              updateShadow({ offsetX: 0, offsetY: 0, blur: 20, opacity: 0.75, color: '#000000' })
            }
          >
            Halo
          </button>
        </div>
      </div>
    </>
  )

  const backgroundPanel = (
    <>
      <p className="vc-designer-hint mb-2">
        Arrière-plan de la scène (couleur, dégradé ou image).
      </p>

      <div className="vc-designer-grid-compact">
        <label className="vc-designer-field">
          <span>Couleur de fond</span>
          <input
            type="color"
            value={activeBackground.backgroundColor}
            onChange={(event) => updateBackgroundField('backgroundColor', event.target.value)}
            className="vc-designer-color"
          />
        </label>
      </div>

      <label className="vc-designer-field">
        <span>Dégradé CSS (optionnel)</span>
        <input
          value={activeBackground.backgroundGradient ?? ''}
          onChange={(event) =>
            updateBackgroundField('backgroundGradient', event.target.value || null)
          }
          className="vc-input py-2 text-xs"
          placeholder="linear-gradient(180deg, #0f0f14 0%, #1a1a2e 100%)"
        />
      </label>

      <div className="vc-designer-background-block">
        <p className="vc-designer-subsection-title">
          <Image className="h-3.5 w-3.5 text-[var(--vc-accent)]" strokeWidth={2} />
          Image de fond
        </p>

        <label className="vc-designer-field">
          <span>Fichier image</span>
          <input
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(event) => {
              void handleBackgroundImageUpload(event.target.files?.[0] ?? null)
              event.currentTarget.value = ''
            }}
            className="w-full text-left text-[10px] text-[var(--vc-text-faint)]"
          />
        </label>

        {activeBackground.backgroundImage ? (
          <div className="vc-designer-background-active">
            <div className="vc-designer-background-preview">
              <img
                src={verseCastAssetUrl(activeBackground.backgroundImage)}
                alt="Aperçu de l'image de fond"
              />
            </div>
            <p className="vc-designer-background-name">
              {backgroundImageFileLabel(activeBackground.backgroundImage) ??
                activeBackground.backgroundImage}
            </p>
            <button
              type="button"
              className="vc-btn vc-btn-ghost text-[10px]"
              onClick={() => updateBackgroundField('backgroundImage', null)}
            >
              Retirer l&apos;image
            </button>
          </div>
        ) : (
          <p className="vc-designer-hint">Aucune image de fond.</p>
        )}

        <label
          className={`vc-designer-field${
            activeBackground.backgroundImage ? '' : ' vc-designer-field-disabled'
          }`}
        >
          <span>Ajustement de l&apos;image</span>
          <Combobox
            fullWidth
            value={activeBackground.backgroundImageFit ?? 'cover'}
            onChange={(next) => {
              if (!activeBackground.backgroundImage) return
              updateBackgroundField(
                'backgroundImageFit',
                next as BackgroundVariant['backgroundImageFit'],
              )
            }}
            ariaLabel="Ajustement de l'image de fond"
            options={BACKGROUND_IMAGE_FIT_OPTIONS.map((item) => ({
              value: item.id,
              label: item.label,
            }))}
          />
        </label>

        {activeBackground.backgroundImage ? (
          <DesignerSlider
            label="Opacité de l'image"
            value={activeBackground.backgroundImageOpacity ?? 1}
            min={0}
            max={1}
            step={0.05}
            onChange={(value) => updateBackgroundField('backgroundImageOpacity', value)}
          />
        ) : null}
      </div>
    </>
  )

  const transitionPanel = (
    <>
      <p className="vc-designer-hint">
        Animation lors du changement de verset à l&apos;antenne ou dans l&apos;aperçu designer.
        Réglez la durée sur 0 ms pour un changement instantané.
      </p>

      <DesignerSlider
        label="Durée transition"
        value={theme.transitionMs}
        min={0}
        max={800}
        step={50}
        unit="ms"
        onChange={(value) => updateField('transitionMs', value)}
      />

      <label className="vc-designer-field">
        <span>Type de transition</span>
        <Combobox
          fullWidth
          value={theme.transitionType ?? 'fade'}
          onChange={(next) => updateField('transitionType', next as 'fade' | 'slide')}
          ariaLabel="Type de transition"
          options={[
            { value: 'fade', label: 'Fondu' },
            { value: 'slide', label: 'Glissement' },
          ]}
        />
      </label>

      {onPreviewTransition ? (
        <button
          type="button"
          className="vc-btn vc-btn-primary text-xs"
          onClick={onPreviewTransition}
        >
          <Play className="h-3.5 w-3.5" strokeWidth={2} />
          Voir la transition
        </button>
      ) : null}
    </>
  )

  const featurePanels: Record<DesignerFeatureId, ReactNode> = {
    position: positionPanel,
    typography: typographyPanel,
    'reference-badge': referenceBadgePanel,
    'verse-container': verseContainerPanel,
    elements: elementsPanel,
    background: backgroundPanel,
    shadows: shadowsPanel,
    transition: transitionPanel,
  }

  const dialogs = (
    <>
      {toast && <Toast message={toast.message} tone={toast.tone} />}
      {savePrompt && (
        <ThemeSaveDialog
          open
          context={savePrompt}
          presets={presets}
          busy={busy}
          onConfirmUpdate={() => void handleConfirmUpdate()}
          onConfirmOverwrite={() => void handleConfirmOverwrite()}
          onConfirmCreate={(nextName) => void handleConfirmCreate(nextName)}
          onCancel={() => {
            if (busy) return
            setSavePrompt(null)
          }}
        />
      )}
    </>
  )

  return (
    <div className="vc-designer-page-panel vc-designer-page-panel-studio">
      {dialogs}
      <header className="vc-designer-page-panel-header">
        <div className="vc-designer-page-panel-lead">
          {designerHeader}
          <p className="vc-designer-page-panel-subtitle">
            Huit panneaux : position, police, badge référence, conteneur, éléments, fond, ombres et transition.
          </p>
          <label className="vc-designer-field vc-designer-field-inline vc-designer-page-theme-name">
            <span>Nom du thème</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="vc-input py-2 text-xs"
              placeholder="Dimanche matin"
            />
          </label>
        </div>
      </header>
      <div className="vc-designer-studio-shell">
        <nav className="vc-designer-feature-nav vc-scroll" aria-label="Fonctionnalités du designer">
          <ul className="vc-designer-feature-list">
            {DESIGNER_FEATURES.map((feature) => {
              const Icon = feature.icon
              const isActive = activeFeatureId === feature.id
              return (
                <li key={feature.id}>
                  <button
                    type="button"
                    className={`vc-designer-feature-btn${isActive ? ' vc-designer-feature-btn-active' : ''}`}
                    aria-current={isActive ? 'true' : undefined}
                    onClick={() =>
                      setActiveFeatureId((current) => (current === feature.id ? null : feature.id))
                    }
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    <span>{feature.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="vc-designer-feature-workspace">
          {activeFeatureId ? (
            <>
              <header className="vc-designer-feature-workspace-head">
                <h2 className="vc-designer-feature-workspace-title">
                  {DESIGNER_FEATURE_LABELS[activeFeatureId]}
                </h2>
                <button
                  type="button"
                  className="vc-btn vc-btn-ghost text-[10px]"
                  onClick={() => setActiveFeatureId(null)}
                >
                  Fermer
                </button>
              </header>
              <div className="vc-designer-feature-workspace-body vc-scroll">
                <div className="vc-designer-feature-form">{featurePanels[activeFeatureId]}</div>
              </div>
            </>
          ) : (
            <div className="vc-designer-feature-empty">
              <Palette
                className="h-8 w-8 text-[var(--vc-accent)]"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <p className="vc-designer-feature-empty-title">Sélectionnez une fonctionnalité</p>
              <p className="vc-designer-feature-empty-copy">
                Choisissez position, police, badge référence, éléments, fond, ombres ou transition
                dans la liste pour ouvrir le panneau correspondant.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
