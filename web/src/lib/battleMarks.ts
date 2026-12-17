import type { Side } from '@total-tossup-live/shared'
import type { PenMark } from '../components/PenMarks'
import { BATTLE_BURSTS } from './battleBursts'
import { variantOrder } from './markVariant'
import { blockSize, unitCenters } from './unitLayout'

/** How long one figure takes to cross off. */
export const BATTLE_MARK_MS = 1300

/** How much of a figure's box its mark covers, across its longer side. */
const MARK_REACH = 0.86
/** The pen's thickness: heavy enough to put a big figure out, without
 * turning a small one into a blob. */
const PEN = { base: 1.1, perSize: 0.042 }

export function battleMarkKey(side: Side, unit: number): string {
  return `${side}:${unit}`
}

/**
 * The marks on one side's crossed-off figures, in pixels.
 *
 * `offsetX` is where that side's block starts. The scribbles are shuffled
 * per side per Night and dealt out by unit, so neighbours never match,
 * and everyone watching sees the same ones.
 */
export function battleMarks(side: Side, total: number, size: number, offsetX: number, crossed: number[], seed: string): PenMark[] {
  const centers = unitCenters(total, side === 'demons')
  const deal = variantOrder(`${seed}:battle:${side}`, BATTLE_BURSTS.length)
  const width = PEN.base + size * PEN.perSize
  return crossed.flatMap((unit) => {
    const center = centers[unit]
    if (!center) return []
    const { d, box } = BATTLE_BURSTS[deal[unit % deal.length]]
    return {
      key: battleMarkKey(side, unit),
      d,
      // Crossed off by the other side, in its colour: the physical
      // game's own pen convention.
      by: side === 'humans' ? 'demons' : 'humans',
      width,
      place: {
        center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        at: { x: offsetX + center.x * size, y: center.y * size },
        scale: (size * MARK_REACH - width) / Math.max(box.width, box.height),
      },
    }
  })
}

/** Both blocks side by side with a gap between them, in pixels. */
export function battleFrame(total: number, size: number, gap: number): { width: number; height: number; demonsX: number } {
  const block = blockSize(total)
  return { width: block.width * size * 2 + gap, height: block.height * size, demonsX: block.width * size + gap }
}
