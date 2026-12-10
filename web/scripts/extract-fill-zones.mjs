// @ts-check
/**
 * Turns a Creation Sheet's "bucket map" into the ink that fills it: one
 * outline and one set of hatch strokes per zone, in the same generated
 * shape the mark animator already draws.
 *
 * A Creation Sheet is raster line art whose zones are closed by bold
 * black lines. Joshua's source for the zones is a copy of the Sheet with
 * every zone bucket-filled on its own layer -- humans' in blue, demons' in
 * red -- exported alone, at the Sheet's own canvas size. Two colours are
 * enough: the black line between two neighbours was never filled, so each
 * colour falls apart into its zones as connected areas. That also makes
 * the map check itself: a zone split by a stray line shows up as one too
 * many, and two that bled together as one too few, and either fails the
 * run against the Family's fixed count.
 *
 * The strokes are then checked against the line art itself: the run fails
 * if any of a zone's hatch would show outside that zone (see verify).
 *
 * The hatch is computed here rather than clipped at render time for three
 * reasons. The hand has to follow real strokes, and a clipped pattern's
 * lines run on across the whole bounding box; both platforms then draw
 * the same lines with no geometry code on the Swift side; and the settled
 * ink on a finished Sheet is a fixed thing, which is what a keepsake
 * wants. Nothing here is random at run time -- the wobble is seeded from
 * the Sheet and zone -- so a re-run reproduces the file byte for byte.
 *
 *   node web/scripts/extract-fill-zones.mjs            # every Sheet
 *   node web/scripts/extract-fill-zones.mjs cage       # just one
 *   node web/scripts/extract-fill-zones.mjs cage --preview out.png
 */
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import sharp from 'sharp'

const here = dirname(fileURLToPath(import.meta.url))
const asset = (p) => resolve(here, '../src/assets', p)
const lib = (p) => resolve(here, '../src/lib', p)

/** Every Creation Sheet has twelve zones a side (Joshua's rule for the
 * whole Family), which is what turns the map into its own check. */
const ZONES_PER_SIDE = 12

/** The space the strokes are written in. Every Sheet in the collection is
 * drawn on the same page, so this is the same box the Trifecta marks use
 * -- which keeps one stroke width and one pen speed meaning the same
 * thing across Families. */
const VIEW = { width: 1800, height: 1387.2 }

/** The raster the map is analysed at: a clean quarter of the 7500 x 5780
 * source, so nearest-neighbour sampling lands on whole source pixels and
 * no blended colour is ever invented at a zone's edge. */
const RASTER = { width: 1875, height: 1445 }
const UNITS_PER_PIXEL = VIEW.width / RASTER.width

/**
 * How the pen fills a zone. All lengths are in view units.
 *
 * `angle` is the direction of the strokes themselves, in degrees, with 0
 * pointing right and positive turning clockwise on screen. Each side gets
 * its own so the two read apart in black and white, not just in colour.
 */
const STYLE = {
  strokeWidth: 9,
  spacing: 19,
  angle: { humans: -52, demons: 38 },
  /** How far a stroke stops short of (or, negative, runs past) the edge
   * of the fill. The fill already ends at the ink, and the ink is drawn
   * over the hatch, so a little overrun tucks the round caps underneath
   * the line rather than leaving a white gap along it. */
  inset: -1.5,
  /** The wobble that keeps it from looking ruled: how unevenly the lines
   * are spaced (as a share of `spacing`), how far a line's ends stray
   * along its own length, and how far it bows off straight. */
  spacingJitter: 0.14,
  endJitter: 3.2,
  bow: 2.4,
  /** How far a line's two ends drift apart across its own direction, so
   * no two lines are quite parallel. */
  tilt: 2.4,
  /** A run shorter than this isn't worth lifting the pen for. */
  minRun: 5,
  /** How far outside the fill a zigzag's turn may cut before the pen
   * lifts instead. Zero would break a zigzag at every concave corner;
   * anything up to half the ink's own thickness still hides under it. */
  turnTolerance: 3,
  /** The longest turn the pen makes without lifting, as a multiple of
   * `spacing`. Where an edge runs nearly parallel to the strokes, the end
   * of one line and the start of the next can be a long way apart, and
   * joining them would draw a stray diagonal across the hatch. */
  maxTurn: 3,
}

const SHEETS = {
  cage: {
    map: asset('cage/zones/cage-zones.png'),
    scene: asset('cage/cage-scene.png'),
    shapes: asset('cage/zones/cage-zones.svg'),
    output: lib('cageFillPaths.ts'),
    exportName: 'CAGE_FILL_ART',
  },
  fireshield: {
    map: asset('fireshield/zones/fireshield-zones.png'),
    scene: asset('fireshield/fireshield-scene.png'),
    shapes: asset('fireshield/zones/fireshield-zones.svg'),
    output: lib('fireshieldFillPaths.ts'),
    exportName: 'FIRESHIELD_FILL_ART',
  },
  house: {
    map: asset('house/zones/house-zones.png'),
    scene: asset('house/house-scene.png'),
    shapes: asset('house/zones/house-zones.svg'),
    output: lib('houseFillPaths.ts'),
    exportName: 'HOUSE_FILL_ART',
  },
  mech: {
    map: asset('mech/zones/mech-zones.png'),
    scene: asset('mech/mech-scene.png'),
    shapes: asset('mech/zones/mech-zones.svg'),
    output: lib('mechFillPaths.ts'),
    exportName: 'MECH_FILL_ART',
  },
  firstaid: {
    map: asset('firstaid/zones/firstaid-zones.png'),
    scene: asset('firstaid/firstaid-scene.png'),
    shapes: asset('firstaid/zones/firstaid-zones.svg'),
    output: lib('firstaidFillPaths.ts'),
    exportName: 'FIRSTAID_FILL_ART',
    // The middle wrap of the chest bandage ends in a round cap that only
    // just kisses the bandage's right edge, and the two fills either side
    // of it, each grown outward to sit under the ink, meet in the sliver
    // beside the cap. This carries the line the last few pixels to the
    // edge. All of it lies under ink, so nothing drawn changes.
    cuts: [{ from: [725, 694], to: [765, 694] }],
  },
  familymagic: {
    map: asset('familymagic/zones/familymagic-zones.png'),
    scene: asset('familymagic/familymagic-scene.png'),
    shapes: asset('familymagic/zones/familymagic-zones.svg'),
    output: lib('familymagicFillPaths.ts'),
    exportName: 'FAMILYMAGIC_FILL_ART',
  },
}

/**
 * A Sheet may also carry `cuts`: short segments, in map-raster pixels,
 * along which the map is erased before its zones are counted. It is for
 * the one case the map can't settle itself -- two zones whose fills touch
 * where a line in the art stops a hair short -- and the fix that keeps
 * Joshua's exports as they are. A cut belongs where the line would have
 * gone, under ink, so it never shows.
 */
const CUT_WIDTH = 3

const SIDES = /** @type {const} */ (['humans', 'demons'])

// ---------------------------------------------------------------- raster

/** Which side's colour a pixel is, or 0 for neither. Generous on purpose:
 * "clearly blue" and "clearly red" rather than exact values, so the map
 * doesn't depend on a colour profile surviving an export. */
function classify(r, g, b, a) {
  if (a < 128) return 0
  if (b > 140 && r < 110 && g < 140) return 1
  if (r > 140 && b < 110 && g < 140) return 2
  return 0
}

async function loadMap(path, cuts = []) {
  const { data, info } = await sharp(path)
    .ensureAlpha()
    .resize(RASTER.width, RASTER.height, { kernel: 'nearest', fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const labels = new Uint8Array(RASTER.width * RASTER.height)
  for (let i = 0; i < labels.length; i++) {
    labels[i] = classify(data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3])
  }
  if (info.width !== RASTER.width || info.height !== RASTER.height) {
    throw new Error(`unexpected raster ${info.width}x${info.height}`)
  }
  for (const { from, to } of cuts) erase(labels, from, to)
  return labels
}

/** Clears the map within half of CUT_WIDTH of the segment from-to. */
function erase(labels, [x0, y0], [x1, y1]) {
  const reach = CUT_WIDTH / 2
  const dx = x1 - x0
  const dy = y1 - y0
  const lengthSquared = dx * dx + dy * dy || 1
  const left = Math.max(0, Math.floor(Math.min(x0, x1) - reach))
  const right = Math.min(RASTER.width - 1, Math.ceil(Math.max(x0, x1) + reach))
  const top = Math.max(0, Math.floor(Math.min(y0, y1) - reach))
  const bottom = Math.min(RASTER.height - 1, Math.ceil(Math.max(y0, y1) + reach))
  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / lengthSquared))
      if (Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy)) <= reach) labels[y * RASTER.width + x] = 0
    }
  }
}

/**
 * Splits one side's colour into its zones: 4-connected areas, so two
 * zones touching only at a corner stay two. Specks are dropped and
 * counted -- a stray click of the bucket shouldn't become a zone, but it
 * shouldn't pass silently either.
 */
function findZones(labels, sideLabel) {
  const { width: W, height: H } = RASTER
  const zoneOf = new Int32Array(W * H).fill(-1)
  const zones = []
  let specks = 0
  const stack = new Int32Array(W * H)
  for (let start = 0; start < W * H; start++) {
    if (labels[start] !== sideLabel || zoneOf[start] !== -1) continue
    const id = zones.length
    let top = 0
    stack[top++] = start
    zoneOf[start] = id
    const pixels = []
    while (top > 0) {
      const p = stack[--top]
      pixels.push(p)
      const x = p % W
      const y = (p - x) / W
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
        if (q < 0 || labels[q] !== sideLabel || zoneOf[q] !== -1) continue
        zoneOf[q] = id
        stack[top++] = q
      }
    }
    if (pixels.length < 150) {
      specks++
      for (const p of pixels) zoneOf[p] = -2
      continue
    }
    zones.push(describe(pixels))
  }
  return { zones, specks }
}

function describe(pixels) {
  const { width: W, height: H } = RASTER
  let minX = W, minY = H, maxX = 0, maxY = 0, sumX = 0, sumY = 0
  for (const p of pixels) {
    const x = p % W
    const y = (p - x) / W
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (y < minY) minY = y
    if (y > maxY) maxY = y
    sumX += x
    sumY += y
  }
  // A padded local mask: everything after this works in the zone's own
  // box, so no pass ever has to walk the whole page.
  const pad = 6
  const ox = minX - pad
  const oy = minY - pad
  const w = maxX - minX + 1 + pad * 2
  const h = maxY - minY + 1 + pad * 2
  const mask = new Uint8Array(w * h)
  for (const p of pixels) {
    const x = p % W
    const y = (p - x) / W
    mask[(y - oy) * w + (x - ox)] = 1
  }
  const depth = depthMap(mask, w, h)
  // The point furthest from any edge: where a label sits. The centroid
  // won't do -- a curled tentacle's centroid is outside the tentacle.
  let deepest = 0
  for (let i = 1; i < depth.length; i++) if (depth[i] > depth[deepest]) deepest = i
  return {
    area: pixels.length,
    centroid: { x: sumX / pixels.length + 0.5, y: sumY / pixels.length + 0.5 },
    heart: { x: (deepest % w) + ox + 0.5, y: Math.floor(deepest / w) + oy + 0.5 },
    ox, oy, w, h, mask, depth,
  }
}

/**
 * How deep inside the zone each pixel sits, as a signed distance in
 * pixels: positive inside, negative outside. A two-pass 3-4 chamfer,
 * which is within a few percent of the true distance and plenty for
 * deciding where a stroke may run.
 */
function depthMap(mask, w, h) {
  const run = (inside) => {
    const INF = 1e9
    const d = new Float32Array(w * h)
    for (let i = 0; i < w * h; i++) d[i] = (mask[i] === 1) === inside ? INF : 0
    const relax = (i, j, cost) => {
      if (d[j] + cost < d[i]) d[i] = d[j] + cost
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (d[i] === 0) continue
        if (x > 0) relax(i, i - 1, 3)
        if (y > 0) relax(i, i - w, 3)
        if (x > 0 && y > 0) relax(i, i - w - 1, 4)
        if (x < w - 1 && y > 0) relax(i, i - w + 1, 4)
      }
    }
    for (let y = h - 1; y >= 0; y--) {
      for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x
        if (d[i] === 0) continue
        if (x < w - 1) relax(i, i + 1, 3)
        if (y < h - 1) relax(i, i + w, 3)
        if (x < w - 1 && y < h - 1) relax(i, i + w + 1, 4)
        if (x > 0 && y < h - 1) relax(i, i + w - 1, 4)
      }
    }
    return d
  }
  const inner = run(true)
  const outer = run(false)
  const depth = new Float32Array(w * h)
  for (let i = 0; i < w * h; i++) depth[i] = mask[i] === 1 ? inner[i] / 3 - 0.5 : -(outer[i] / 3 - 0.5)
  return depth
}

/** Depth at a point in page pixels, bilinear, so a stroke's end lands
 * between pixel centres rather than snapping to them. Off the zone's own
 * box counts as well outside. */
function depthAt(zone, px, py) {
  const x = px - zone.ox - 0.5
  const y = py - zone.oy - 0.5
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  if (x0 < 0 || y0 < 0 || x0 >= zone.w - 1 || y0 >= zone.h - 1) return -99
  const fx = x - x0
  const fy = y - y0
  const d = zone.depth
  const i = y0 * zone.w + x0
  return (
    d[i] * (1 - fx) * (1 - fy) +
    d[i + 1] * fx * (1 - fy) +
    d[i + zone.w] * (1 - fx) * fy +
    d[i + zone.w + 1] * fx * fy
  )
}

// --------------------------------------------------------------- outline

/**
 * The zone's boundary as closed loops along pixel edges, holes included.
 * Every boundary edge is walked with the zone on its right, and at a
 * corner where two zone pixels meet diagonally the walk turns right --
 * staying on the pixel it was already on -- which is the choice that
 * agrees with the 4-connectivity the zones were found with.
 */
function traceLoops(zone) {
  const { w, h, mask } = zone
  const at = (x, y) => (x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] : 0)
  const key = (x, y) => y * (w + 1) + x
  /** start vertex -> outgoing edges, each [dx, dy]. */
  const out = new Map()
  const add = (x, y, dx, dy) => {
    const k = key(x, y)
    const list = out.get(k)
    if (list) list.push([dx, dy])
    else out.set(k, [[dx, dy]])
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!at(x, y)) continue
      if (!at(x, y - 1)) add(x, y, 1, 0)
      if (!at(x + 1, y)) add(x + 1, y, 0, 1)
      if (!at(x, y + 1)) add(x + 1, y + 1, -1, 0)
      if (!at(x - 1, y)) add(x, y + 1, 0, -1)
    }
  }
  const loops = []
  for (const [startKey, edges] of out) {
    while (edges.length > 0) {
      const sx = startKey % (w + 1)
      const sy = (startKey - sx) / (w + 1)
      let [dx, dy] = edges.pop()
      let x = sx
      let y = sy
      const loop = []
      for (;;) {
        loop.push([x, y])
        x += dx
        y += dy
        if (x === sx && y === sy) break
        const next = out.get(key(x, y))
        if (!next || next.length === 0) throw new Error('open boundary while tracing a zone')
        // Right turn first, then straight, then left.
        const order = [[-dy, dx], [dx, dy], [dy, -dx]]
        let chosen = -1
        for (const [ndx, ndy] of order) {
          chosen = next.findIndex(([ex, ey]) => ex === ndx && ey === ndy)
          if (chosen >= 0) break
        }
        if (chosen < 0) throw new Error('no way on while tracing a zone')
        ;[dx, dy] = next.splice(chosen, 1)[0]
      }
      loops.push(loop.map(([lx, ly]) => [lx + zone.ox, ly + zone.oy]))
    }
  }
  return loops
}

/** Ramer-Douglas-Peucker on a closed loop, split at its two most distant
 * points so neither half degenerates. */
function simplifyLoop(loop, epsilon) {
  if (loop.length < 8) return loop
  let far = 0
  let best = -1
  for (let i = 1; i < loop.length; i++) {
    const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2
    if (d > best) {
      best = d
      far = i
    }
  }
  const a = rdp(loop.slice(0, far + 1), epsilon)
  const b = rdp([...loop.slice(far), loop[0]], epsilon)
  return [...a.slice(0, -1), ...b.slice(0, -1)]
}

function rdp(points, epsilon) {
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [i0, i1] = stack.pop()
    const [x0, y0] = points[i0]
    const [x1, y1] = points[i1]
    const dx = x1 - x0
    const dy = y1 - y0
    const len = Math.hypot(dx, dy) || 1
    let worst = -1
    let index = -1
    for (let i = i0 + 1; i < i1; i++) {
      const d = Math.abs((points[i][0] - x0) * dy - (points[i][1] - y0) * dx) / len
      if (d > worst) {
        worst = d
        index = i
      }
    }
    if (worst > epsilon) {
      keep[index] = 1
      stack.push([i0, index], [index, i1])
    }
  }
  return points.filter((_, i) => keep[i])
}

// ----------------------------------------------------------------- hatch

/** FNV-1a into mulberry32: a small seeded generator, so the wobble is a
 * property of the Sheet and zone rather than of the run. */
function seeded(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  let state = h >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Fills one zone with strokes, in the order a pen would make them.
 *
 * Parallel lines are laid across the zone and cut to where they're inside
 * it. Neighbouring cuts that overlap are then chained into one zigzag --
 * down one line, a short turn at the edge, back along the next -- so the
 * pen only lifts where the shape forces it to: at the end of a limb, or
 * where a concave edge splits a line in two. That is how a zone gets
 * scribbled in by hand, and it's also far kinder to the animation, which
 * pays for every lift in travel time.
 *
 * Everything here is in page pixels until the very end.
 */
function hatch(zone, side, seedText) {
  const random = seeded(seedText)
  const px = (units) => units / UNITS_PER_PIXEL
  const theta = (STYLE.angle[side] * Math.PI) / 180
  const ux = Math.cos(theta)
  const uy = Math.sin(theta)
  const vx = -uy
  const vy = ux
  const spacing = px(STYLE.spacing)
  const inset = px(STYLE.inset)
  const step = 0.5

  // The zone's extent along the strokes (u) and across them (v).
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  for (const [cx, cy] of [
    [zone.ox, zone.oy],
    [zone.ox + zone.w, zone.oy],
    [zone.ox, zone.oy + zone.h],
    [zone.ox + zone.w, zone.oy + zone.h],
  ]) {
    const u = cx * ux + cy * uy
    const v = cx * vx + cy * vy
    if (u < minU) minU = u
    if (u > maxU) maxU = u
    if (v < minV) minV = v
    if (v > maxV) maxV = v
  }

  const point = (u, v) => [u * ux + v * vx, u * uy + v * vy]

  /** Each line's cuts: [{ line, v, u0, u1 }], u0 < u1. */
  const lines = []
  const first = minV + spacing * (0.35 + random() * 0.3)
  for (let n = 0, v0 = first; v0 < maxV; n++, v0 += spacing) {
    const v = v0 + (random() - 0.5) * 2 * STYLE.spacingJitter * spacing
    const runs = []
    let open = null
    for (let u = minU; u <= maxU + step; u += step) {
      const [x, y] = point(u, v)
      const inside = u <= maxU && depthAt(zone, x, y) >= inset
      if (inside && open === null) open = u
      if (!inside && open !== null) {
        if (u - step - open >= px(STYLE.minRun)) runs.push({ line: n, v, u0: open, u1: u - step })
        open = null
      }
    }
    lines.push(runs)
  }

  // Chain cuts on neighbouring lines that overlap, each cut taking at
  // most one partner either way, the widest overlap winning.
  const chains = []
  let previous = []
  for (const runs of lines) {
    const pairs = []
    for (const run of runs) {
      for (const before of previous) {
        const overlap = Math.min(run.u1, before.run.u1) - Math.max(run.u0, before.run.u0)
        if (overlap > 0) pairs.push({ overlap, run, before })
      }
    }
    pairs.sort((a, b) => b.overlap - a.overlap)
    const taken = new Set()
    const continued = new Set()
    const current = []
    for (const { run, before } of pairs) {
      if (taken.has(run) || continued.has(before)) continue
      taken.add(run)
      continued.add(before)
      before.chain.push(run)
      current.push({ run, chain: before.chain })
    }
    for (const run of runs) {
      if (taken.has(run)) continue
      const chain = [run]
      chains.push(chain)
      current.push({ run, chain })
    }
    previous = current
  }

  // Each chain becomes one or more zigzag strokes. The pen alternates
  // direction line by line; where the turn between two lines would cut
  // outside the zone, it lifts and starts a new stroke instead.
  // A turn has to stay inside the zone, and it has to hug the edge it
  // turns at. One that crosses open interior -- from the end of a line
  // against one edge to the start of the next against another -- would
  // lay a stray diagonal over the hatch, where a turn along the edge is
  // hidden against the ink.
  const tolerance = -px(STYLE.turnTolerance)
  const hug = spacing * 0.7
  const turnsCleanly = (a, b) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length > spacing * STYLE.maxTurn) return false
    const samples = Math.max(2, Math.ceil(length / 1.5))
    for (let i = 1; i < samples; i++) {
      const t = i / samples
      const depth = depthAt(zone, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
      if (depth < tolerance || depth > hug) return false
    }
    return true
  }

  /** A cut as the points the pen passes through, wobble applied. The ends
   * stray along the line, and a long cut bows very slightly off straight
   * at a few points along it -- within the tolerance the ink hides. */
  const penLine = (run) => {
    const endJitter = px(STYLE.endJitter)
    const bow = px(STYLE.bow)
    const u0 = run.u0 - (random() - 0.35) * endJitter
    const u1 = run.u1 + (random() - 0.35) * endJitter
    const length = u1 - u0
    const pieces = Math.max(1, Math.round(length / px(70)))
    const tilt = (random() - 0.5) * px(STYLE.tilt)
    const points = []
    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces
      const off = (i === 0 || i === pieces ? 0 : (random() - 0.5) * 2 * bow) + tilt * (t * 2 - 1)
      points.push(point(u0 + length * t, run.v + off))
    }
    return points
  }

  const strokes = []
  for (const chain of chains) {
    let forward = random() < 0.5
    let stroke = []
    for (const run of chain) {
      const line = penLine(run)
      if (!forward) line.reverse()
      if (stroke.length > 0 && !turnsCleanly(stroke[stroke.length - 1], line[0])) {
        strokes.push(stroke)
        stroke = []
      }
      stroke.push(...line)
      forward = !forward
    }
    if (stroke.length > 0) strokes.push(stroke)
  }

  return orderStrokes(strokes)
}

/** Nearest-end-first, from wherever the sweep began: the pen picks up
 * whichever unfinished part of the zone is closest to where it just
 * lifted, drawing it from whichever end is nearer. */
function orderStrokes(strokes) {
  if (strokes.length <= 1) return strokes
  const remaining = strokes.slice(1)
  const ordered = [strokes[0]]
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1]
    const [x, y] = last[last.length - 1]
    let best = 0
    let bestDistance = Infinity
    let reverse = false
    remaining.forEach((stroke, i) => {
      const head = Math.hypot(stroke[0][0] - x, stroke[0][1] - y)
      const tail = Math.hypot(stroke[stroke.length - 1][0] - x, stroke[stroke.length - 1][1] - y)
      if (head < bestDistance) {
        bestDistance = head
        best = i
        reverse = false
      }
      if (tail < bestDistance) {
        bestDistance = tail
        best = i
        reverse = true
      }
    })
    const [next] = remaining.splice(best, 1)
    ordered.push(reverse ? next.reverse() : next)
  }
  return ordered
}

// ---------------------------------------------------------------- output

const round = (n) => Math.round(n * 10) / 10
const fmt = (n) => `${round(n)}`

/** Points (page pixels) to a path in view units: an absolute move, then
 * relative lines -- the same small vocabulary the iOS parser reads, and
 * about half the bytes of absolute coordinates. Deltas are taken between
 * the *rounded* points so rounding can't accumulate along a long zigzag. */
function toPath(points, close = false) {
  const scaled = points.map(([x, y]) => [round(x * UNITS_PER_PIXEL), round(y * UNITS_PER_PIXEL)])
  let d = `M${fmt(scaled[0][0])},${fmt(scaled[0][1])}`
  let length = 0
  let run = ''
  for (let i = 1; i < scaled.length; i++) {
    const dx = round(scaled[i][0] - scaled[i - 1][0])
    const dy = round(scaled[i][1] - scaled[i - 1][1])
    if (dx === 0 && dy === 0) continue
    length += Math.hypot(dx, dy)
    run += `${run ? ' ' : ''}${fmt(dx)},${fmt(dy)}`
  }
  if (run) d += `l${run}`
  if (close) d += 'Z'
  return { d, length: Math.round(length * 100) / 100 }
}

/** Zones are numbered clockwise from twelve o'clock around the middle of
 * the page, per side. It's only a naming scheme -- fill order is the
 * engine's business -- but it has to be stable across re-exports of the
 * map, and "roughly where it is" survives a nudged edge where "the order
 * the flood fill happened to find it" wouldn't. */
function clockwise(zones) {
  const cx = RASTER.width / 2
  const cy = RASTER.height / 2
  const angle = (z) => {
    const a = Math.atan2(z.centroid.x - cx, -(z.centroid.y - cy))
    return a < 0 ? a + Math.PI * 2 : a
  }
  return [...zones].sort((a, b) => angle(a) - angle(b))
}

async function build(name, sheet) {
  const labels = await loadMap(sheet.map, sheet.cuts)
  const result = {}
  for (const [i, side] of SIDES.entries()) {
    const { zones, specks } = findZones(labels, i + 1)
    if (zones.length !== ZONES_PER_SIDE) {
      const sizes = zones.map((z) => `${z.area}px at ${Math.round(z.centroid.x)},${Math.round(z.centroid.y)}`).join('\n    ')
      throw new Error(
        `${name}: found ${zones.length} ${side} zones, expected ${ZONES_PER_SIDE}` +
          ` (${specks} speck(s) ignored).\n    ${sizes}\n` +
          `  More than ${ZONES_PER_SIDE} usually means a zone is split by a line; fewer, that two have bled together.`,
      )
    }
    result[side] = clockwise(zones).map((zone, index) => {
      const loops = traceLoops(zone).map((loop) => simplifyLoop(loop, 1.4))
      // Biggest loop first: that's the outer edge, and any others are
      // holes, which the evenodd rule the renderer uses then cuts out.
      loops.sort((a, b) => b.length - a.length)
      const outline = loops.map((loop) => toPath(loop, true).d).join('')
      const strokes = hatch(zone, side, `${name}:${side}:${index}`).map((points) => toPath(points))
      return {
        index,
        zone,
        outline,
        strokes,
        specks,
        centre: [round(zone.heart.x * UNITS_PER_PIXEL), round(zone.heart.y * UNITS_PER_PIXEL)],
      }
    })
  }
  return result
}

/**
 * Checks the one thing the eye is bad at: that no stroke shows anywhere
 * but inside its own zone.
 *
 * The hatch deliberately runs a little past the edge of the fill so its
 * ends tuck under the ink. How far is safe depends on things this script
 * doesn't control -- how thick the Sheet's lines are, and whether the
 * zone map was itself grown outward before it was filled (Joshua expands
 * his selections so they sit under the ink too). Each allowance is fine
 * alone, and together they still fit under Cage's lines, but on a Sheet
 * drawn with a thinner pen the two could add up to ink poking out the
 * far side of a line. So rather than reason about it, this draws every
 * zone's strokes over the real line art and looks.
 *
 * A stroke pixel the ink doesn't cover has to be in some patch of blank
 * paper. It should be the zone's own patch. If it's another, that's a
 * leak -- unless that patch lies wholly inside the zone's map, which
 * means it is a detail drawn inside the zone (a keyhole on a lock) that
 * was painted over on purpose.
 */
async function verify(name, sheet, result) {
  const { width: W, height: H } = RASTER
  const { data: scene } = await sharp(sheet.scene).ensureAlpha().resize(W, H, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true })
  const ink = new Uint8Array(W * H)
  for (let i = 0; i < W * H; i++) ink[i] = scene[i * 4 + 3] >= 128 ? 1 : 0

  // Every patch of blank paper, as 4-connected areas of not-ink.
  const paper = new Int32Array(W * H).fill(-1)
  const paperSize = []
  const stack = new Int32Array(W * H)
  for (let start = 0; start < W * H; start++) {
    if (ink[start] || paper[start] !== -1) continue
    const id = paperSize.length
    let top = 0
    let size = 0
    stack[top++] = start
    paper[start] = id
    while (top > 0) {
      const p = stack[--top]
      size++
      const x = p % W
      const y = (p - x) / W
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
        if (q < 0 || ink[q] || paper[q] !== -1) continue
        paper[q] = id
        stack[top++] = q
      }
    }
    paperSize.push(size)
  }

  const leaks = []
  for (const side of SIDES) {
    for (const z of result[side]) {
      const svg =
        `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${VIEW.width} ${VIEW.height}">` +
        z.strokes.map((st) => `<path d="${st.d}" fill="none" stroke="#000" stroke-width="${STYLE.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`).join('') +
        `</svg>`
      const { data: drawn } = await sharp(Buffer.from(svg)).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
      const shows = new Map()
      for (let i = 0; i < W * H; i++) {
        if (drawn[i * 4 + 3] < 128 || ink[i]) continue
        shows.set(paper[i], (shows.get(paper[i]) ?? 0) + 1)
      }
      if (shows.size === 0) {
        leaks.push(`${side} zone ${z.index}: none of its hatch is visible at all`)
        continue
      }
      const own = [...shows.entries()].sort((a, b) => b[1] - a[1])[0][0]

      // How much of each other patch the zone's own map covers.
      const covered = new Map()
      const zone = z.zone
      for (let y = 0; y < zone.h; y++) {
        for (let x = 0; x < zone.w; x++) {
          if (!zone.mask[y * zone.w + x]) continue
          const id = paper[(y + zone.oy) * W + (x + zone.ox)]
          if (id >= 0 && shows.has(id)) covered.set(id, (covered.get(id) ?? 0) + 1)
        }
      }
      let leaked = 0
      for (const [id, count] of shows) {
        if (id === own) continue
        if ((covered.get(id) ?? 0) >= paperSize[id]) continue // a detail inside the zone
        leaked += count
      }
      // A few pixels are antialiasing along the ink's own soft edge.
      if (leaked > 6) leaks.push(`${side} zone ${z.index} (${side === 'humans' ? 'H' : 'D'}${z.index + 1}): ${leaked}px of hatch shows outside the zone`)
    }
  }
  if (leaks.length > 0) {
    throw new Error(
      `${name}: the hatch shows outside its zones.\n    ${leaks.join('\n    ')}\n` +
        `  The strokes overrun the fill by STYLE.inset so they tuck under the ink; on this Sheet that is\n` +
        `  further than the lines are thick. Raise STYLE.inset, or fill the zone map without expanding it.`,
    )
  }
}

function emit(name, sheet, result) {
  const side = (s) =>
    result[s]
      .map((z) => {
        const strokes = z.strokes.map((st) => `      { length: ${st.length}, d: '${st.d}' },`).join('\n')
        return `    // ${z.index} -- ${s === 'humans' ? 'H' : 'D'}${z.index + 1} on the preview\n    [\n${strokes}\n    ],`
      })
      .join('\n')
  const body =
    `// GENERATED by web/scripts/extract-fill-zones.mjs -- do not edit by hand.\n` +
    `// Source: web/src/assets/${name}/zones/${name}-zones.png\n` +
    `// Re-run the script after any change to the zone map or to STYLE; the\n` +
    `// output is deterministic, so an unchanged map reproduces this file.\n` +
    `//\n` +
    `// A fill is a mark like any other -- an ordered list of pen strokes in\n` +
    `// the scene's own space -- which is why this is the same DrawnMarkSet\n` +
    `// the Trifecta Sheets' authored marks use, and why the same animator\n` +
    `// and the same iOS generator read it unchanged.\n` +
    `import type { DrawnMarkSet } from '../components/TrifectaMarks'\n\n` +
    `export const ${sheet.exportName}: DrawnMarkSet = {\n` +
    `  viewBox: { minX: 0, minY: 0, width: ${VIEW.width}, height: ${VIEW.height} },\n` +
    `  strokeWidth: ${STYLE.strokeWidth},\n` +
    `  marks: {\n  humans: [\n${side('humans')}\n  ],\n  demons: [\n${side('demons')}\n  ],\n  },\n}\n`
  writeFileSync(sheet.output, body)

  // The zones themselves as vector shapes, one named path each: not
  // loaded by the app, which only draws the hatch, but the form anything
  // else would want them in -- an editor, a print export, a hit test.
  const shapes = SIDES.flatMap((s) =>
    result[s].map(
      (z) => `  <path id="${s}-${z.index}" data-side="${s}" fill-rule="evenodd" fill="${s === 'humans' ? '#2f6fed' : '#e5402f'}" d="${z.outline}"/>`,
    ),
  ).join('\n')
  writeFileSync(
    sheet.shapes,
    `<!-- GENERATED by web/scripts/extract-fill-zones.mjs from ${name}-zones.png. Do not edit by hand. -->\n` +
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${VIEW.width} ${VIEW.height}">\n${shapes}\n</svg>\n`,
  )
}

/** A flat picture of the whole Sheet filled in, every zone numbered --
 * what Joshua reads tiers off, and what shows at a glance whether the
 * map was traced the way he meant. */
async function preview(sheet, result, path) {
  const colour = { humans: '#2f6fed', demons: '#e5402f' }
  const label = { humans: 'H', demons: 'D' }
  let hatchSvg = ''
  let labelSvg = ''
  for (const side of SIDES) {
    for (const z of result[side]) {
      hatchSvg += z.strokes
        .map((s) => `<path d="${s.d}" fill="none" stroke="${colour[side]}" stroke-width="${STYLE.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`)
        .join('')
      const [x, y] = z.centre
      labelSvg +=
        `<circle cx="${x}" cy="${y}" r="21" fill="#fff" stroke="${colour[side]}" stroke-width="3"/>` +
        `<text x="${x}" y="${y + 8}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="700" font-size="23" fill="#111">${label[side]}${z.index + 1}</text>`
    }
  }
  const svg = (inner) =>
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${RASTER.width}" height="${RASTER.height}" viewBox="0 0 ${VIEW.width} ${VIEW.height}">${inner}</svg>`,
    )
  const scene = await sharp(sheet.scene).resize(RASTER.width, RASTER.height, { fit: 'fill' }).png().toBuffer()
  await sharp({ create: { width: RASTER.width, height: RASTER.height, channels: 4, background: '#fbf8f1' } })
    .composite([
      { input: await sharp(svg(hatchSvg)).png().toBuffer() },
      { input: scene },
      ...(path.includes('plain') ? [] : [{ input: await sharp(svg(labelSvg)).png().toBuffer() }]),
    ])
    .png()
    .toFile(path)
}

const args = process.argv.slice(2)
const previewAt = args.includes('--preview') ? args[args.indexOf('--preview') + 1] : null
const wanted = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--preview')
for (const [name, sheet] of Object.entries(SHEETS)) {
  if (wanted.length > 0 && !wanted.includes(name)) continue
  const result = await build(name, sheet)
  await verify(name, sheet, result)
  emit(name, sheet, result)
  for (const side of SIDES) {
    const strokes = result[side].reduce((n, z) => n + z.strokes.length, 0)
    const lengths = result[side].map((z) => Math.round(z.strokes.reduce((n, s) => n + s.length, 0)))
    console.log(`${name} ${side}: ${result[side].length} zones, ${strokes} strokes, ink per zone ${lengths.join(' ')}`)
  }
  if (previewAt) {
    await preview(sheet, result, previewAt)
    console.log(`preview -> ${previewAt}`)
  }
}
