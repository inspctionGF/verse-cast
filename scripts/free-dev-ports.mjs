import { execSync } from 'node:child_process'
import net from 'node:net'

import { isInstalledAppRunning } from './installed-app.mjs'
import { VERSE_CAST_DEV_PORTS } from './ports.mjs'

const ownPid = process.pid
const MAX_ROUNDS = 5

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function killPid(pid) {
  if (!pid || !/^\d+$/.test(pid) || Number(pid) === ownPid) return false
  try {
    execSync(`taskkill /F /PID ${pid}`, { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

function listListeningPids(port) {
  const pids = new Set()

  try {
    const script = [
      `$p = Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue`,
      '| Select-Object -ExpandProperty OwningProcess -Unique',
    ].join(' ')

    const output = execSync(`powershell -NoProfile -Command "${script}"`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })

    for (const pid of output.trim().split(/\s+/).filter(Boolean)) {
      if (/^\d+$/.test(pid)) pids.add(pid)
    }
  } catch {
    // Aucun processus via PowerShell.
  }

  try {
    const output = execSync(`netstat -ano | findstr :${port} | findstr LISTENING`, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })

    for (const line of output.split('\n')) {
      const pid = line.trim().split(/\s+/).pop()
      if (pid && /^\d+$/.test(pid)) pids.add(pid)
    }
  } catch {
    // Aucun listener via netstat.
  }

  return [...pids]
}

function canBindPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, '0.0.0.0', () => {
      server.close(() => resolve(true))
    })
  })
}

async function freePort(port) {
  for (let round = 0; round < MAX_ROUNDS; round += 1) {
    const pids = listListeningPids(port)
    if (pids.length === 0 && (await canBindPort(port))) {
      return true
    }

    for (const pid of pids) {
      if (killPid(pid)) {
        console.log(`Port ${port} libéré (PID ${pid})`)
      }
    }

    await sleep(800)

    if (await canBindPort(port)) {
      return true
    }
  }

  return false
}

if (isInstalledAppRunning()) {
  console.error('VerseCast est ouvert sur cet ordinateur : le mode développement couperait ses sorties.')
  console.error('Quittez VerseCast, puis relancez la commande.')
  process.exit(1)
}

console.log('Libération des ports de développement VerseCast…')

const blocked = []

for (const port of VERSE_CAST_DEV_PORTS) {
  const ok = await freePort(port)
  if (!ok) {
    blocked.push(port)
    const remaining = listListeningPids(port)
    console.error(`Port ${port} toujours occupé (PID : ${remaining.join(', ') || 'inconnu'})`)
  }
}

if (blocked.length > 0) {
  console.error('')
  console.error('Impossible de libérer :', blocked.join(', '))
  console.error('Fermez les instances VerseCast / Electron / terminal dev, ou exécutez :')
  console.error(`  taskkill /F /PID ${listListeningPids(blocked[0]).join(' /PID ')}`)
  process.exit(1)
}

console.log('Ports prêts.')
