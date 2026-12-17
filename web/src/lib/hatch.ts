import { jitter } from './markVariant'

/**
 * A quick pen hatch: one stroke zigzagging across a spot, its passes
 * running up and to the right the way a right hand crosses something
 * off, each a little further along than the last.
 *
 * For marks nobody drew: a Flashpoint bar's spaces can be any number, and
 * a Teamwork bar has up to nine on each track. The angle and the corners
 * wander a little, differently for every key, so twelve marks in a row
 * don't come out as twelve copies of one stamp; and being derived from
 * the key rather than random, a mark is the same for every viewer and
 * after every reconnect.
 *
 * `length` is how long each pass is and `spread` how far the passes
 * travel sideways between the first and the last.
 */
export function hatch(key: string, center: { x: number; y: number }, length: number, spread: number, passes: number): string {
  const angle = ((-52 + (jitter(`${key}:angle`) - 0.5) * 18) * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const points = Array.from({ length: passes + 1 }, (_, i) => {
    const along = (i % 2 === 0 ? -1 : 1) * (length / 2) * (0.86 + jitter(`${key}:${i}:along`) * 0.28)
    const across = (i / passes - 0.5) * spread + (jitter(`${key}:${i}:across`) - 0.5) * (spread / passes) * 0.5
    const x = center.x + along * cos - across * sin
    const y = center.y + along * sin + across * cos
    return `${x.toFixed(2)} ${y.toFixed(2)}`
  })
  return `M${points.join('L')}`
}
