import type { Box } from '../lib/reorder'

/** Place où l'élément va se poser, dans une liste positionnée. */
export function DropSlot({ box, as: Tag = 'li' }: { box: Box | null; as?: 'li' | 'span' }) {
  return box ? <Tag className="rg-drop-slot" role="presentation" aria-hidden="true" style={{ width: box.width, height: box.height, translate: `${box.x}px ${box.y}px` }} /> : null
}
