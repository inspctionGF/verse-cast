import os from 'node:os'
import { existsSync } from 'node:fs'
import {
  buildVerseCastNetworkEndpoints,
  type NetworkAddressInfo,
  type NetworkInfo,
} from '@verse-cast/shared'
import { getControlDistPath, getRendererDistPath, isPackagedRuntime } from './paths.js'

function collectLanAddresses(): Array<{ interface: string; address: string }> {
  const found: Array<{ interface: string; address: string }> = []

  for (const [name, entries] of Object.entries(os.networkInterfaces())) {
    if (!entries) continue
    for (const entry of entries) {
      if (entry.family !== 'IPv4' || entry.internal) continue
      found.push({ interface: name, address: entry.address })
    }
  }

  // Un téléphone ne peut joindre que la vraie carte : les réseaux virtuels passent après, l'auto-attribué en dernier.
  const rank = ({ interface: name, address }: (typeof found)[number]) =>
    address.startsWith('169.254.') ? 2 : /vEthernet|WSL|Hyper-V|VirtualBox|VMware|docker|Tailscale|ZeroTier/i.test(name) ? 1 : 0
  return found.sort((a, b) => rank(a) - rank(b))
}

function isUnifiedNetworkMode(): boolean {
  if (process.env.VERSE_CAST_MULTI_DEV === '1') return false
  if (isPackagedRuntime()) return true
  return existsSync(getControlDistPath()) && existsSync(getRendererDistPath())
}

import { getStageRegistry } from './settings/stages.js'

export function getNetworkInfo(apiPort: number): NetworkInfo {
  const hostname = os.hostname()
  const unified = isUnifiedNetworkMode()
  const lanEntries = collectLanAddresses()
  const lanHost = lanEntries[0]?.address ?? '127.0.0.1'
  const stages = getStageRegistry().stages

  const primary = buildVerseCastNetworkEndpoints(lanHost, { unified, apiPort, stages })

  const addresses: NetworkAddressInfo[] = lanEntries.map(({ interface: iface, address }) => {
    const endpoints = buildVerseCastNetworkEndpoints(address, { unified, apiPort, stages })
    return {
      interface: iface,
      address,
      ...endpoints,
    }
  })

  return {
    hostname,
    port: apiPort,
    unified,
    lanHost,
    ...primary,
    addresses,
  }
}
