import { BookOpen, Clapperboard, Megaphone, Music } from 'lucide-react'

import type { SlideCard } from '@verse-cast/shared'

/** Repère commun à tous les modules : livre pour un verset, note pour un chant, mégaphone pour une annonce. */
export function ContentIcon({ song, card }: { song: boolean; card?: SlideCard }) {
  const Icon = card ? (card.media ? Clapperboard : Megaphone) : song ? Music : BookOpen
  return <Icon className="rg-icon-sm rg-content-icon" role="img" aria-label={card ? (card.media ? 'Média' : 'Annonce') : song ? 'Chant' : 'Verset'} />
}
