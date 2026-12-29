import { z } from 'zod'
import { BEZIER_Y_RANGE, MAX_MOTION_BLUR_PX, MAX_MOTION_DELAY_MS, MAX_MOTION_DISTANCE, MAX_MOTION_MS, MOTION_SIDES, MAX_KEY_MS, MAX_KEYS_PER_TRACK, TRACK_PROPERTIES, MAX_BLUR, MAX_BLUR_PINS, CANVAS_BLENDS, CANVAS_LAYOUTS, MAX_CANVAS_ELEMENTS, MAX_MOTION_BLUR, normalizeSlideCard } from '@verse-cast/shared'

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

const blurAmount = z.number().min(0).max(MAX_BLUR)
const unit = z.number().min(0).max(1)
const adjustment = z.number().min(0).max(2)
const imageAdjust = z.object({ brightness: adjustment, contrast: adjustment, saturation: adjustment })
const imageBlur = z.discriminatedUnion('type', [
  z.object({ type: z.literal('gaussian'), amount: blurAmount }),
  z.object({ type: z.literal('motion'), amount: z.number().min(0).max(MAX_MOTION_BLUR), angle: z.number().min(-360).max(360) }),
  z.object({ type: z.literal('field'), pins: z.array(z.object({ x: unit, y: unit, amount: blurAmount })).min(1).max(MAX_BLUR_PINS) }),
  z.object({
    type: z.literal('tilt'),
    amount: blurAmount,
    x: unit,
    y: unit,
    angle: z.number().min(-360).max(360),
    band: z.number().min(0).max(4000),
    feather: z.number().min(0).max(4000),
  }),
])

const backgroundVariantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  backgroundColor: z.string(),
  backgroundGradient: z.string().nullable().optional(),
  backgroundImage: z.string().nullable().optional(),
  backgroundImageFit: z.enum(['cover', 'contain', 'fill', 'none']).optional(),
  backgroundImageOpacity: z.number().min(0).max(1).optional(),
  backgroundImageBlur: imageBlur.nullable().optional(),
  backgroundImageAdjust: imageAdjust.nullable().optional(),
  lowerThirdBar: z.boolean().optional(),
  lowerThirdBarOpacity: z.number().min(0).max(1).optional(),
  lowerThirdBarColor: z.string().optional(),
  customCss: z.string().optional(),
})

const hexColor = z.string().regex(/^#[\da-f]{6}$/i)
const ratio = z.number().min(0).max(1)
const edgeFade = z.discriminatedUnion('type', [
  z.object({ type: z.literal('sides'), top: unit, right: unit, bottom: unit, left: unit }),
  z.object({ type: z.literal('oval'), clear: unit }),
])
const canvasFill = z.discriminatedUnion('type', [
  z.object({ type: z.literal('none') }),
  z.object({ type: z.literal('solid'), color: hexColor, opacity: ratio }),
  z.object({ type: z.literal('gradient'), from: hexColor, to: hexColor, angle: z.number().min(-360).max(360), opacity: ratio }),
  z.object({ type: z.literal('image'), url: z.string().max(500), fit: z.enum(['cover', 'contain', 'fill']), opacity: ratio, imageBlur: imageBlur.nullable().optional(), adjust: imageAdjust.nullable().optional() }),
])
const canvasShadow = z
  .object({ x: z.number(), y: z.number(), blur: z.number().min(0).max(200), color: hexColor, opacity: ratio })
  .nullable()
const position = z.number().min(-4000).max(6000)

const curveY = z.number().min(BEZIER_Y_RANGE[0]).max(BEZIER_Y_RANGE[1])
export const bezierSchema = z.object({ type: z.literal('bezier'), x1: unit, y1: curveY, x2: unit, y2: curveY })
const easing = z.discriminatedUnion('type', [bezierSchema, z.object({ type: z.literal('elastic') }), z.object({ type: z.literal('bounce') })])
const motionMs = z.number().min(0).max(MAX_MOTION_MS)
const motionSide = z.enum(MOTION_SIDES)
const track = (value: z.ZodType<number | string>) =>
  z.array(z.object({ time: z.number().min(0).max(MAX_KEY_MS), value: value.nullable(), easing })).min(1).max(MAX_KEYS_PER_TRACK).optional()
const trackMotion = z.object({
  side: motionSide.optional(),
  tracks: z.object({
    ...Object.fromEntries(TRACK_PROPERTIES.map(({ id, min, max }) => [id, track(id === 'color' ? z.string().regex(/^#[\da-f]{6}$/i) : id === 'x' || id === 'y' ? z.number().min(-10000).max(10000) : z.number().min(min).max(max))])),
  }),
})
const effectMotion = z
  .object({
    effect: z.discriminatedUnion('type', [
      z.object({ type: z.literal('fade') }),
      z.object({ type: z.literal('slide'), side: motionSide, distance: z.number().min(0).max(MAX_MOTION_DISTANCE) }),
      z.object({ type: z.literal('scale'), from: z.number().min(0).max(3) }),
      z.object({ type: z.literal('wipe'), side: motionSide }),
      z.object({ type: z.literal('blur'), amount: z.number().min(0).max(MAX_MOTION_BLUR_PX) }),
    ]),
    duration: motionMs,
    delay: z.number().min(0).max(MAX_MOTION_DELAY_MS),
    easing,
  })
const objectMotion = z.union([effectMotion, trackMotion]).nullable()
const elementMotion = z.object({ in: objectMotion, out: objectMotion, change: trackMotion.nullable().optional() })
const designMotion = z.object({
  enabled: z.boolean(),
  change: z.object({ type: z.enum(['none', 'fade', 'slide']), duration: motionMs, easing: bezierSchema }).nullable(),
})

const canvasSchema = z.object({
  motion: z.object({ screen: designMotion.optional(), obs: designMotion.optional() }).nullable().optional(),
  camera: z.object({ side: z.enum(['left', 'right']), share: z.enum(['third', 'half', 'twoThirds']) }).nullable().optional(),
  background: canvasFill,
  longFrom: z.number().int().min(40).max(2000).optional(),
  elements: z
    .array(
      z.object({
        id: z.string().min(1).max(60),
        name: z.string().max(80),
        shape: z.enum(['rect', 'ellipse', 'triangle', 'diamond', 'hexagon', 'arrow', 'star', 'slant']),
        x: position,
        y: position,
        width: z.number().min(1).max(6000),
        height: z.number().min(1).max(6000),
        rotation: z.number().min(-360).max(360),
        opacity: ratio,
        blend: z.enum(CANVAS_BLENDS).optional(),
        visible: z.boolean(),
        locked: z.boolean(),
        layout: z.enum(CANVAS_LAYOUTS).optional(),
        when: z.enum(['content', 'always', 'empty', 'single', 'dual', 'first', 'last']),
        hideWhenEmpty: z.boolean(),
        fill: canvasFill,
        stroke: z.object({ color: hexColor, width: z.number().min(0).max(60) }),
        radius: z.number().min(0).max(1000),
        shadow: canvasShadow,
        blur: z.number().min(0).max(60),
        edgeFade: edgeFade.nullable().optional(),
        motion: z.object({ screen: elementMotion.optional(), obs: elementMotion.optional() }).nullable().optional(),
        text: z
          .object({
            content: z.string().max(4000),
            fontFamily: z.string().max(200),
            size: z.number().min(6).max(800),
            weight: z.number().min(100).max(900),
            italic: z.boolean(),
            underline: z.boolean(),
            casing: z.enum(['none', 'upper', 'lower', 'title']),
            color: hexColor,
            align: z.enum(['left', 'center', 'right', 'justify']),
            valign: z.enum(['top', 'middle', 'bottom']),
            lineHeight: z.number().min(0.5).max(4),
            letterSpacing: z.number().min(-0.2).max(1),
            padding: z.number().min(0).max(400),
            fit: z.enum(['none', 'shrink', 'fill']),
            outlineWidth: z.number().min(0).max(20),
            outlineColor: hexColor,
            shadow: canvasShadow,
            lineFill: z.object({ color: hexColor, opacity: ratio }).nullable(),
            lineLength: z.number().int().min(12).max(100).nullable().optional(),
            follow: z.object({ color: hexColor, mark: hexColor, scale: z.number().min(0.3).max(1) }).nullable().optional(),
          })
          .nullable(),
      }),
    )
    .max(MAX_CANVAS_ELEMENTS * CANVAS_LAYOUTS.length),
})

const themeStyleSchema = z.object({
  canvas: canvasSchema.nullable().optional(),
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
  backgroundImageBlur: imageBlur.nullable().optional(),
  backgroundImageAdjust: imageAdjust.nullable().optional(),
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

export const slideCardSchema = z.unknown().transform((value, context) => {
  const card = normalizeSlideCard(value)
  if (card) return card
  context.addIssue({ code: z.ZodIssueCode.custom, message: 'Annonce ou média vide.' })
  return z.NEVER
})

export const songCueSchema = z.object({
  id: z.string().min(1),
  slide: z.number().int().min(0),
})

export const stageIdsBody = z.object({
  stageIds: z.array(z.string().min(1)).optional(),
})
