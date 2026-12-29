import { canvasId, CANVAS_LAYOUTS, CANVAS_VARIABLES, variablesIn, type CanvasDesign, type CanvasElement, type CanvasLayout, type CanvasWhen } from './canvas.js'

/** Arrangements où un ancien objet, commun à tous, pouvait paraître. */
const LAYOUTS_OF: Record<CanvasWhen, readonly CanvasLayout[]> = {
  always: CANVAS_LAYOUTS,
  content: ['short', 'long', 'dual'],
  first: ['short', 'long', 'dual'],
  last: ['short', 'long', 'dual'],
  single: ['short', 'long'],
  dual: ['dual'],
  empty: ['empty'],
}

const SECOND_LANGUAGE = new Set(['texte2', 'reference2', 'traduction2', 'traduction2_nom'])
/** Variables qui ont une valeur sans verset ni chant. */
const WITHOUT_CONTENT = new Set<string>(['suivant', ...CANVAS_VARIABLES.filter(({ group }) => group === 'Direct').map(({ name }) => name)])

/** Un cadre toujours vide dans cet arrangement n'y laisserait qu'un calque invisible. */
function canFill({ text, hideWhenEmpty }: CanvasElement, layout: CanvasLayout): boolean {
  const names = text ? variablesIn(text.content) : []
  if (!hideWhenEmpty || names.length === 0) return true
  if (layout === 'empty') return names.some((name) => WITHOUT_CONTENT.has(name))
  return layout === 'dual' || names.some((name) => !SECOND_LANGUAGE.has(name))
}

/** Donne à chaque arrangement ses propres objets. Un dessin déjà réparti revient tel quel. */
export function splitLayouts(design: CanvasDesign): CanvasDesign {
  if (design.elements.every((element) => element.layout)) return design
  return {
    ...design,
    elements: design.elements.flatMap((element) =>
      element.layout
        ? element
        : LAYOUTS_OF[element.when]
            .filter((layout) => canFill(element, layout))
            .map((layout, index) => ({ ...structuredClone(element), id: index === 0 ? element.id : `${element.id.slice(0, 50)}~${layout}`, layout })),
    ),
  }
}

export const layoutElements = (design: CanvasDesign, layout: CanvasLayout) => splitLayouts(design).elements.filter((element) => element.layout === layout)

/** Remplace les objets d'un seul arrangement ; les autres ne changent pas. */
export function withLayout(design: CanvasDesign, layout: CanvasLayout, elements: CanvasElement[]): CanvasDesign {
  return {
    ...design,
    elements: [...splitLayouts(design).elements.filter((element) => element.layout !== layout), ...elements.map((element) => (element.layout === layout ? element : { ...element, layout }))],
  }
}

/** Reprend les objets d'un autre arrangement, à leur place. */
export const copyLayout = (design: CanvasDesign, from: CanvasLayout, to: CanvasLayout): CanvasDesign =>
  withLayout(design, to, layoutElements(design, from).map((element) => ({ ...structuredClone(element), id: canvasId() })))

/** Le dessin prévoit quelque chose quand rien n'est à l'antenne. */
export const hasEmptyLayout = (design: CanvasDesign | null | undefined): boolean =>
  Boolean(design && layoutElements(design, 'empty').some((element) => element.visible && canFill(element, 'empty')))

const contentOf = ({ id: _id, layout: _layout, motion: _motion, when, ...element }: CanvasElement) => JSON.stringify({ ...element, when: when === 'first' || when === 'last' ? when : 'always' })

/** Objets identiques dans deux arrangements : à l'écran, ils doivent rester fixes au lieu de se fondre l'un dans l'autre. */
export function matchElements(leaving: CanvasElement[], arriving: CanvasElement[]): Map<string, CanvasElement> {
  const free = new Map<string, CanvasElement[]>()
  for (const element of arriving) free.set(contentOf(element), [...(free.get(contentOf(element)) ?? []), element])
  return new Map(
    leaving.flatMap((element) => {
      const twin = free.get(contentOf(element))?.shift()
      return twin ? [[element.id, twin] as const] : []
    }),
  )
}
