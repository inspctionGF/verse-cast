import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { sep } from 'node:path'
import { test } from 'node:test'
import { ANNOUNCEMENTS, TOUR } from '../src/components/onboarding/content.ts'
import { placeCard, type Side } from '../src/components/onboarding/placement.ts'

const card = { width: 320, height: 180 }
const viewport = { width: 1920, height: 1080 }

test('la bulle se place du côté demandé quand il y a la place', () => {
  const target = { left: 800, top: 400, width: 100, height: 100 }
  assert.deepEqual(placeCard(target, card, viewport, 'right'), { left: 912, top: 360 })
  assert.deepEqual(placeCard(target, card, viewport, 'top'), { left: 690, top: 208 })
})

test('la bulle change de côté et reste dans l’écran', () => {
  const corner = { left: 1800, top: 10, width: 110, height: 40 }
  assert.deepEqual(placeCard(corner, card, viewport, 'top'), { left: 1588, top: 62 })
})

test('la bulle ne sort jamais de l’écran, même sur un téléphone', () => {
  const phone = { width: 390, height: 844 }
  const targets = [
    null,
    { left: 0, top: 120, width: 390, height: 640 },
    { left: 0, top: 0, width: 390, height: 844 },
    { left: 330, top: 4, width: 50, height: 40 },
  ]
  for (const target of targets) {
    for (const side of ['top', 'right', 'bottom', 'left'] as Side[]) {
      const { left, top } = placeCard(target, card, phone, side)
      assert.ok(left >= 12 && left + card.width <= phone.width - 12, `gauche ${left}`)
      assert.ok(top >= 12 && top + card.height <= phone.height - 12, `haut ${top}`)
    }
  }
})

test('devant un grand panneau, la bulle déborde du côté le plus libre', () => {
  const panel = { left: 200, top: 50, width: 1420, height: 1000 }
  assert.equal(placeCard(panel, card, viewport, 'left').left, 1588)
})

test('la visite couvre chaque espace, et ses repères existent dans les pages', () => {
  const root = new URL('../src/', import.meta.url)
  const source = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => readFileSync(new URL(file.split(sep).join('/'), root), 'utf8'))
    .join(' ')
  const spaces = [...source.matchAll(/\{ id: '(\w+)', label: '[^']+', path: '([^']+)', icon/g)]
  assert.equal(spaces.length, 5)
  for (const [, id, path] of spaces) assert.equal(TOUR.chapters.find((chapter) => chapter.id === id)?.path, path, id)
  const steps = TOUR.chapters.flatMap((chapter) => chapter.steps)
  assert.equal(new Set(steps.map((step) => step.title)).size, steps.length, 'la reprise repère une étape par son titre')
  for (const { target } of steps) {
    const [, name] = target.match(/data-tour='([\w-]+)'/) ?? []
    if (name && !['preview', 'program'].includes(name)) assert.ok(source.includes(`data-tour="${name}"`), name)
    for (const [, className] of target.matchAll(/\.([\w-]+)/g)) assert.ok(source.includes(className), className)
  }
})

test('chaque annonce a un identifiant unique, une commande existante et son image', () => {
  const page = readFileSync(new URL('../src/pages/ControlPage.tsx', import.meta.url), 'utf8')
  const ids = [TOUR.id, ...ANNOUNCEMENTS.map((item) => item.id)]
  assert.equal(new Set(ids).size, ids.length)
  for (const { action, image } of ANNOUNCEMENTS) {
    assert.ok(page.includes(`{ id: '${action.command}',`), `commande ${action.command}`)
    if (image) assert.ok(existsSync(new URL(`../public${image.src}`, import.meta.url)), image.src)
  }
})
