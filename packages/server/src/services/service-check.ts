import { isProjectable, type ServiceAgenda } from '@verse-cast/shared'
import { missingTargetMessage, resolveTarget } from '../display/resolve.js'

/** Éléments qui ne pourraient pas être projetés, avec la raison, rangés par identifiant. */
export function findServiceProblems({ items }: Pick<ServiceAgenda, 'items'>): Record<string, string> {
  return Object.fromEntries(
    items.flatMap((item) => (item.id && isProjectable(item) && !resolveTarget(item) ? [[item.id, missingTargetMessage(item)] as const] : [])),
  )
}
