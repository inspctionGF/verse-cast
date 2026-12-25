import { ArrowBigRight, Circle, Diamond, Hexagon, Square, Star, Triangle, RectangleHorizontal, type LucideIcon } from 'lucide-react'
import type { CanvasShape } from '@verse-cast/shared'

export const CANVAS_SHAPES: ReadonlyArray<{ shape: CanvasShape; label: string; Icon: LucideIcon }> = [
  { shape: 'rect', label: 'Rectangle', Icon: Square },
  { shape: 'ellipse', label: 'Ellipse', Icon: Circle },
  { shape: 'triangle', label: 'Triangle', Icon: Triangle },
  { shape: 'diamond', label: 'Losange', Icon: Diamond },
  { shape: 'hexagon', label: 'Hexagone', Icon: Hexagon },
  { shape: 'star', label: 'Étoile', Icon: Star },
  { shape: 'arrow', label: 'Flèche', Icon: ArrowBigRight },
  { shape: 'slant', label: 'Bandeau incliné', Icon: RectangleHorizontal },
]
