import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { createServer, type AddressInfo } from 'node:net'
import { test, type TestContext } from 'node:test'
import { createServerWatchdog } from '../src/server-watchdog.js'

async function freePort(): Promise<number> {
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  const { port } = server.address() as AddressInfo
  server.close()
  await once(server, 'close')
  return port
}

async function until(check: () => boolean | Promise<boolean>): Promise<void> {
  for (let index = 0; index < 200; index += 1) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  assert.fail('délai dépassé')
}

async function setup(t: TestContext, script: (port: number) => string) {
  const port = await freePort()
  const seen = { spawns: 0, recovered: 0, gaveUp: [] as number[], quitting: false }
  let child: ChildProcess | null = null
  const start = () => {
    seen.spawns += 1
    const current = spawn(process.execPath, ['-e', script(port)], { stdio: 'ignore' })
    child = current
    current.on('exit', (code) => {
      if (child === current) child = null
      watchdog.handleExit(code)
    })
  }
  const stop = () => {
    const current = child
    child = null
    current?.kill()
  }
  const isHealthy = () => fetch(`http://127.0.0.1:${port}`).then((response) => response.ok, () => false)
  const watchdog = createServerWatchdog({
    delaysMs: [10, 10, 10],
    healthAttempts: 100,
    healthIntervalMs: 50,
    stableMs: 60_000,
    spawn: start,
    kill: stop,
    isRunning: () => child !== null,
    isHealthy,
    isQuitting: () => seen.quitting,
    onRecovered: () => void (seen.recovered += 1),
    onGiveUp: (attempts) => void seen.gaveUp.push(attempts),
    log: () => {},
  })
  t.after(() => {
    watchdog.cancel()
    stop()
  })
  return { seen, start, isHealthy, crash: () => child?.kill('SIGKILL') }
}

const SERVER = (port: number) => `require('http').createServer((q, r) => r.end('ok')).listen(${port}, '127.0.0.1')`

test('un serveur tué est relancé et répond de nouveau', async (t) => {
  const { seen, start, isHealthy, crash } = await setup(t, SERVER)
  start()
  await until(isHealthy)
  crash()
  await until(() => seen.recovered === 1)
  assert.equal(await isHealthy(), true)
  assert.equal(seen.spawns, 2)
  assert.deepEqual(seen.gaveUp, [])
})

test('un serveur qui ne tient jamais fait abandonner après trois tentatives', async (t) => {
  const { seen, start } = await setup(t, () => 'process.exit(1)')
  start()
  await until(() => seen.gaveUp.length > 0)
  assert.deepEqual(seen.gaveUp, [3])
  assert.equal(seen.spawns, 4)
  assert.equal(seen.recovered, 0)
})

test('rien n’est relancé pendant la fermeture', async (t) => {
  const { seen, start, isHealthy, crash } = await setup(t, SERVER)
  start()
  await until(isHealthy)
  seen.quitting = true
  crash()
  await new Promise((resolve) => setTimeout(resolve, 300))
  assert.equal(seen.spawns, 1)
})
