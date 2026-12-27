import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planStageWindows } from '../src/stage-windows.js'

const stage = (displayIds: string[], openOnStart = false) => ({ id: 'main', electron: { openOnStart, displayIds } })
const plan = (...args: Parameters<typeof planStageWindows>) => planStageWindows(...args).map(({ mode, displayId }) => [mode, displayId])

test('une fenêtre par écran choisi', () => {
  assert.deepEqual(plan(stage(['1', '2', '3', '4']), ['0', '1', '2', '3', '4']), ['1', '2', '3', '4'].map((id) => ['projection', id]))
  assert.equal(new Set(planStageWindows(stage(['1', '2']), ['1', '2']).map((item) => item.key)).size, 2)
})

test('un écran débranché ne ferme que sa fenêtre et revient au rebranchement', () => {
  const chosen = stage(['1', '2'])
  assert.deepEqual(plan(chosen, ['0', '2']), [['projection', '2']])
  assert.deepEqual(plan(chosen, ['0', '1', '2']), [['projection', '1'], ['projection', '2']])
})

test('sans écran branché, seule une sortie ouverte au démarrage garde une fenêtre', () => {
  assert.deepEqual(plan(stage(['1']), ['0']), [])
  assert.deepEqual(plan(stage([], true), ['0']), [['background', null]])
  assert.deepEqual(plan(stage(['1']), ['1'], true), [['preview', null]])
})
