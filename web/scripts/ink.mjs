// @ts-check
/**
 * Turning Joshua's exports into the form the app draws them in. Shared by
 * the per-Family prep scripts (prep-creation-assets.mjs,
 * prep-flashpoint-assets.mjs).
 */
import sharp from 'sharp'

/**
 * Every icon in the app is drawn as a mask and tinted with the live
 * colour scheme, so only its alpha matters. The symbols are exported
 * with their insides painted white, which as a mask would be a solid
 * silhouette. This keeps the ink and drops the paint: a pixel's opacity
 * becomes how dark it was, so grey ink stays as dim as it was drawn.
 *
 * @param {string | Buffer} path a file, or an image already in memory
 * @param {number} black the luminance to count as full-strength ink
 */
export async function inkOnly(path, black = 0) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < info.width * info.height; i++) {
    const strength = Math.min(1, (1 - luminanceAt(data, i)) / (1 - black))
    data[i * 4 + 3] = Math.round(data[i * 4 + 3] * strength)
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0
  }
  return sharp(data, { raw: info }).png({ compressionLevel: 9 })
}

export function luminanceAt(data, i) {
  return (data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114) / 255
}

/** The luminance of the ink most of a drawing is made of: the median over
 * its solid pixels, which the bold outlines dominate. */
export async function usualInk(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const solid = []
  for (let i = 0; i < info.width * info.height; i++) {
    if (data[i * 4 + 3] >= 250) solid.push(luminanceAt(data, i))
  }
  solid.sort((a, b) => a - b)
  return solid.length ? solid[solid.length >> 1] : 0
}

/**
 * The luminance of a drawing's ink when the drawing also carries paint:
 * the median over its solid, dark pixels. usualInk would be fooled here,
 * because most of a painted symbol's solid pixels are its white insides.
 */
export async function darkInk(image) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const dark = []
  for (let i = 0; i < info.width * info.height; i++) {
    if (data[i * 4 + 3] >= 250 && luminanceAt(data, i) < 0.5) dark.push(luminanceAt(data, i))
  }
  dark.sort((a, b) => a - b)
  return dark.length ? dark[dark.length >> 1] : 0
}

/**
 * The other half of a painted symbol: its whole shape, solid. Drawn in
 * the paper colour underneath the ink, it gives a symbol an opaque body
 * where one has to sit on top of something -- a lock over a box's frame,
 * a team's symbol over the bar band's dots.
 *
 * @param {string | Buffer} path a file, or an image already in memory
 */
export async function shapeOnly(path) {
  const { data, info } = await sharp(path).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  for (let i = 0; i < info.width * info.height; i++) {
    data[i * 4] = data[i * 4 + 1] = data[i * 4 + 2] = 0
  }
  return sharp(data, { raw: info }).png({ compressionLevel: 9 })
}
