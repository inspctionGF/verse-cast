import { z } from 'zod'

const contentPaneLayoutSchema = z.object({
  top: z.number().min(0).max(100),
  left: z.number().min(0).max(100),
  width: z.number().min(1).max(100),
  height: z.number().min(1).max(100),
  zIndex: z.number().optional(),
})

const contentPaneStyleSchema = z.object({
  fontSize: z.number().optional(),
  fontWeight: z.number().optional(),
  color: z.string().optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
  lineHeight: z.number().optional(),
  letterSpacing: z.number().optional(),
  textShadow: z.string().optional(),
  padding: z.number().optional(),
  opacity: z.number().min(0).max(1).optional(),
})

const verseContentBoxLayoutSchema = z.object({
  top: z.number().min(0).max(100),
  left: z.number().min(0).max(100),
  width: z.number().min(1).max(100),
  /** 0 = hauteur automatique (badge référence). */
  height: z.number().min(0).max(100),
  zIndex: z.number().optional(),
})

const verseContentBoxSchema = z.object({
  enabled: z.boolean().optional(),
  backgroundColor: z.string().optional(),
  backgroundOpacity: z.number().min(0).max(1).optional(),
  borderColor: z.string().optional(),
  borderWidth: z.number().min(0).max(16).optional(),
  borderRadius: z.number().min(0).max(999).optional(),
  paddingX: z.number().min(0).max(120).optional(),
  paddingY: z.number().min(0).max(120).optional(),
  backdropBlur: z.number().min(0).max(40).optional(),
  layout: verseContentBoxLayoutSchema.optional(),
})

const verseContainerSchema = verseContentBoxSchema.extend({
  contents: z
    .array(z.enum(['reference', 'verse-body', 'translation-badge']))
    .optional(),
  gap: z.number().min(0).max(80).optional(),
})

const contentPaneSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  type: z.enum([
    'reference',
    'verse-body',
    'translation-badge',
    'watermark',
    'static-text',
    'custom-html',
  ]),
  visible: z.boolean(),
  layout: contentPaneLayoutSchema,
  style: contentPaneStyleSchema.optional(),
  box: verseContentBoxSchema.optional(),
  staticText: z.string().optional(),
  customHtml: z.string().optional(),
  customCss: z.string().optional(),
  verseSlot: z.union([z.literal(0), z.literal(1), z.literal('all')]).optional(),
})

const backgroundVariantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  backgroundColor: z.string(),
  backgroundGradient: z.string().nullable().optional(),
  backgroundImage: z.string().nullable().optional(),
  backgroundImageFit: z.enum(['cover', 'contain', 'fill', 'none']).optional(),
  backgroundImageOpacity: z.number().min(0).max(1).optional(),
  lowerThirdBar: z.boolean().optional(),
  lowerThirdBarOpacity: z.number().min(0).max(1).optional(),
  lowerThirdBarColor: z.string().optional(),
  customCss: z.string().optional(),
})

const themeStyleSchema = z.object({
  fontFamily: z.string(),
  fontSize: z.number(),
  fontWeight: z.number(),
  lineHeight: z.number(),
  textColor: z.string(),
  referenceColor: z.string(),
  backgroundColor: z.string(),
  textShadow: z.string(),
  transitionMs: z.number(),
  transitionType: z.enum(['fade', 'slide']).optional(),
  backgroundGradient: z.string().nullable().optional(),
  backgroundImage: z.string().nullable().optional(),
  backgroundImageFit: z.enum(['cover', 'contain', 'fill', 'none']).optional(),
  backgroundImageOpacity: z.number().min(0).max(1).optional(),
  watermarkUrl: z.string().nullable().optional(),
  watermarkOpacity: z.number().min(0).max(1).optional(),
  textAlign: z.enum(['left', 'center', 'right']).optional(),
  watermarkPosition: z
    .enum(['top-left', 'top-right', 'bottom-left', 'bottom-right'])
    .optional(),
  outputTransparent: z.boolean().optional(),
  fontPreset: z
    .enum(['dm-sans', 'space-grotesk', 'jetbrains-mono', 'playfair', 'custom'])
    .optional(),
  versePlacement: z
    .enum([
      'center',
      'lower-third',
      'upper-third',
      'bottom-left',
      'bottom-right',
      'top-left',
      'top-right',
      'lower-bar',
    ])
    .optional(),
  contentMaxWidth: z.number().min(40).max(100).optional(),
  safePaddingX: z.number().min(0).max(200).optional(),
  safePaddingY: z.number().min(0).max(200).optional(),
  lowerThirdBar: z.boolean().optional(),
  lowerThirdBarOpacity: z.number().min(0).max(1).optional(),
  lowerThirdBarColor: z.string().optional(),
  referenceScale: z.number().min(0.4).max(1.5).optional(),
  letterSpacing: z.number().min(-0.05).max(0.3).optional(),
  textShadowOffsetX: z.number().min(-40).max(40).optional(),
  textShadowOffsetY: z.number().min(-40).max(40).optional(),
  textShadowBlur: z.number().min(0).max(80).optional(),
  textShadowOpacity: z.number().min(0).max(1).optional(),
  textShadowColor: z.string().optional(),
  showTranslationBadge: z.boolean().optional(),
  backgroundVariants: z.array(backgroundVariantSchema).optional(),
  activeBackgroundVariantId: z.string().optional(),
  contentPanes: z.array(contentPaneSchema).optional(),
  customCss: z.string().optional(),
  referenceBox: verseContentBoxSchema.optional(),
  verseBodyBox: verseContentBoxSchema.optional(),
  verseContainer: verseContainerSchema.optional(),
  italic: z.boolean().optional(),
  uppercase: z.boolean().optional(),
  outlineWidth: z.number().min(0).max(12).optional(),
  outlineColor: z.string().optional(),
  secondaryColor: z.string().nullable().optional(),
  secondaryScale: z.number().min(0.4).max(1.5).optional(),
  showReference: z.boolean().optional(),
  autoFit: z.boolean().optional(),
  songCredits: z
    .object({
      show: z.enum(['off', 'first', 'last', 'both', 'always']),
      align: z.enum(['left', 'center', 'right']),
      size: z.number().min(10).max(60),
      license: z.string().max(40).optional(),
    })
    .optional(),
})

export const themeConfigSchema = themeStyleSchema.extend({
  song: themeStyleSchema.omit({ outputTransparent: true }).nullable().optional(),
})

export const transitionSchema = z.enum(['cut', 'fade'])

export const songCueSchema = z.object({
  id: z.string().min(1),
  slide: z.number().int().min(0),
})

export const stageIdsBody = z.object({
  stageIds: z.array(z.string().min(1)).optional(),
})
