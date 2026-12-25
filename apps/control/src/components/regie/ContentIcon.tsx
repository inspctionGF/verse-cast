import { BookOpen, Music } from 'lucide-react'

/** Repère commun à tous les modules : livre pour un verset, note pour un chant. */
export function ContentIcon({ song }: { song: boolean }) {
  const Icon = song ? Music : BookOpen
  return <Icon className="rg-icon-sm rg-content-icon" role="img" aria-label={song ? 'Chant' : 'Verset'} />
}
