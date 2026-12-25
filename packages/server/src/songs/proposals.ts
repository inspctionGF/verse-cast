import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { z } from 'zod'
import type { SongProposal } from '@verse-cast/shared'
import { getProposalsPath } from '../paths.js'

export const proposalBody = z.object({
  title: z.string().trim().min(1).max(200),
  lyrics: z.string().trim().min(1).max(20_000),
  from: z.string().trim().max(60).default(''),
})

const MAX_PROPOSALS = 30

export function listProposals(): SongProposal[] {
  try {
    return JSON.parse(readFileSync(getProposalsPath(), 'utf8')) as SongProposal[]
  } catch {
    return []
  }
}

function write(proposals: SongProposal[]): void {
  const path = getProposalsPath()
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(`${path}.tmp`, JSON.stringify(proposals, null, 2), 'utf8')
  renameSync(`${path}.tmp`, path)
}

/** `null` : la régie n'a pas encore traité les précédents. */
export function addProposal(input: z.infer<typeof proposalBody>): SongProposal | null {
  const proposals = listProposals()
  if (proposals.length >= MAX_PROPOSALS) return null
  const proposal = { ...input, id: randomUUID(), createdAt: Date.now() }
  write([...proposals, proposal])
  return proposal
}

export function removeProposal(id: string): SongProposal[] {
  const proposals = listProposals().filter((proposal) => proposal.id !== id)
  write(proposals)
  return proposals
}
