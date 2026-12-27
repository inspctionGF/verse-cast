import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { readBackgroundSettings, writeBackgroundSettings } from '../src/background-settings.js'

test('les réglages d’arrière-plan se gardent, un fichier absent ou abîmé rend ceux par défaut', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'verse-cast-fond-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const path = join(dir, 'sous-dossier', 'desktop-settings.json')
  const defaults = { closeToTray: false, startHidden: true, softwareRendering: false }
  assert.deepEqual(readBackgroundSettings(path), defaults)
  writeBackgroundSettings(path, { closeToTray: true, startHidden: false, softwareRendering: true })
  assert.deepEqual(readBackgroundSettings(path), { closeToTray: true, startHidden: false, softwareRendering: true })
  for (const broken of ['{', 'null', '{"closeToTray":"oui"}']) {
    writeFileSync(path, broken)
    assert.deepEqual(readBackgroundSettings(path), defaults)
  }
})
