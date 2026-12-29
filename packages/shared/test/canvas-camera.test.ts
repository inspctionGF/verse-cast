import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CANVAS_LAYOUTS, CANVAS_TEMPLATES, cameraArea, createTemplateCanvas, layoutElements, splitLayouts, withCameraSpace, withPageBackground, type CameraSpace } from '@verse-cast/shared'

const boxes = (design: ReturnType<typeof createTemplateCanvas>) => design.elements.map(({ name, x, width }) => [name, x, width])

test('aucun objet ne déborde sur la caméra, dans tous les onglets', () => {
  for (const id of ['classique', 'camera-droite', 'camera-gauche', 'colonnes']) {
    for (const side of ['left', 'right'] as const) {
      for (const share of ['third', 'half', 'twoThirds'] as const) {
        const camera: CameraSpace = { side, share }
        const area = cameraArea(camera)
        const design = withCameraSpace(createTemplateCanvas(id), camera)
        for (const layout of CANVAS_LAYOUTS) {
          const elements = layoutElements(design, layout)
          assert.equal(elements.filter(({ name }) => name === 'Panneau').length, 1, `${id} ${layout}`)
          for (const { name, x, width } of elements) assert.ok(x + width <= area.x + 1 || x >= area.x + area.width - 1, `${id} ${side} ${share} : ${name}`)
        }
      }
    }
  }
})

test('retirer l’espace caméra rend la page d’origine', () => {
  for (const design of [createTemplateCanvas('classique'), splitLayouts(createTemplateCanvas('classique'))]) {
    const there = withCameraSpace(withCameraSpace(design, { side: 'left', share: 'half' }), { side: 'right', share: 'half' })
    assert.deepEqual(boxes(withCameraSpace(there, null)), boxes(design))
  }
})

test('le panneau suit le fond de la page, sauf s’il a été changé', () => {
  const red = { type: 'solid', color: '#ff0000', opacity: 1 } as const
  const design = createTemplateCanvas('camera-droite')
  assert.deepEqual(withPageBackground(design, red).elements[0]!.fill, red)
  const own = { ...design, elements: design.elements.map((element) => (element.name === 'Panneau' ? { ...element, fill: { type: 'none' as const } } : element)) }
  assert.deepEqual(withPageBackground(own, red).elements[0]!.fill, { type: 'none' })
  assert.equal(CANVAS_TEMPLATES.filter(({ wholePage }) => wholePage).length, 2)
})
