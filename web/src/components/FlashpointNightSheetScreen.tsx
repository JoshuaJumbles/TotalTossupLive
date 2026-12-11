import { useCallback, useMemo, useRef } from 'react'
import type { ChannelSnapshot, FlashpointNightState, FlashpointSheetConfig, Side } from '@total-tossup-live/shared'
import { BAND_HEIGHT, GRID_HEIGHT, SCENE_HEIGHT, SHEET_WIDTH, barMarkKey, lockMarkKey } from '../lib/flashpointLayout'
import { maskStyle } from '../lib/maskStyle'
import { ordinalWord } from '../lib/ordinal'
import { useFitSheetWidth } from '../lib/useFitSheetWidth'
import { useHandDrawing, type HandStroke } from '../lib/useHandDrawing'
import { CoinRow } from './CoinRow'
import { DrawingHand } from './DrawingHand'
import { FlashpointBars } from './FlashpointBars'
import { FlashpointGrid } from './FlashpointGrid'
import { NightSheetFooter } from './NightSheetFooter'
import { SheetArea } from './SheetArea'

const SHEET_ASPECT = SHEET_WIDTH / (SCENE_HEIGHT + BAND_HEIGHT + GRID_HEIGHT)

/** How long after a round lands the pen comes down: long enough to see
 * which cell it was first. */
const PEN_LEAD_MS = 450
/** How long one bar space takes to cross off. Deliberately brisk and the
 * same however many there are -- Joshua's rule for this Family is that a
 * single mark has to move quickly so that seven in a row still look good
 * -- so a bigger number takes longer overall, not longer per mark. */
const BAR_MARK_MS = 520
/** A lock's cross-off is one bigger, slower scribble: it is the round's
 * whole event. */
const LOCK_MARK_MS = 1100
/** However short the pause, the pen is done by this far through it. */
const PEN_DONE_BY = 0.8
/** What lifting the pen between two bar marks is worth, in the units a
 * mark's own length is measured in. Small: neighbouring spaces are a
 * hop apart. */
const LIFT_WEIGHT = 26

/** Everything that varies per Flashpoint Sheet and isn't rules: the
 * scene and the two symbols. Which symbol is whose, what each cell is
 * worth, where the lock boxes are and how long the bars run are game
 * config, broadcast on ChannelSnapshot.sheetConfig. */
export interface FlashpointSheetArt<TIcon extends string> {
  /** Line-only art, alpha channel only, tinted with the live scheme. */
  sceneImage: string
  /** Each symbol as ink and as its solid shape -- see
   * web/scripts/prep-flashpoint-assets.mjs. */
  symbols: Record<TIcon, { ink: string; fill: string }>
  /** Where "Night N" goes on the scene, if it has a corner for it.
   *
   * Joshua letters it one of two ways depending on the room a scene
   * leaves: on one line, or stacked on two ("Night" over the number),
   * which fits a tighter corner. It sits in a top corner and is aligned
   * to that side, so a right-hand label ends flush with the right edge.
   *
   * `size` scales the lettering for a corner that is a little too small
   * for it at full size -- 1 when left out. */
  label?: { corner: 'left' | 'right'; lines: 1 | 2; size?: number }
}

/** The label's size and how far it stands in from its corner, in the
 * Sheet's 409-wide units. A little smaller than the 24 the taller
 * scenes use: this scene is two-thirds their height. */
const LABEL = { fontSize: 21, insetX: 9, insetY: 7 }

interface FlashpointNightSheetScreenProps<TIcon extends string> {
  snapshot: ChannelSnapshot
  art: FlashpointSheetArt<TIcon>
}

/**
 * The shared screen for every Flashpoint Sheet -- the same skeleton as
 * the other grid Families' (SheetArea, then the fixed CoinFrame and
 * ScoreFrame), with a band between the scene and the grid for the two
 * bars the Night is actually played on.
 *
 * See worker/src/families/flashpoint.ts for the rules this renders: a
 * resolved cell marks its number of spaces on its own side's bar, unless
 * it is in a lock box that hasn't been opened, in which case the round
 * crosses off the lock and nothing else.
 *
 * One hand draws whatever the round did. Its two possible jobs are in
 * different layers (bar marks in the band, a lock's cross-off in the
 * grid), so this component owns the pen and the layers hand it their
 * paths.
 */
export function FlashpointNightSheetScreen<TIcon extends string>({ snapshot, art }: FlashpointNightSheetScreenProps<TIcon>) {
  const nightState = snapshot.nightState as FlashpointNightState
  const config = snapshot.sheetConfig as FlashpointSheetConfig<TIcon>
  const phaseDurationMs = snapshot.phaseEndsAt - snapshot.phaseStartedAt
  const revealedFaces = nightState.currentRound.flips.map((flip) => flip.face)
  // What the round did is drawn during whichever pause it came to rest
  // in. Not during 'flipping', where lastRound has been cleared anyway.
  const lastRound = snapshot.phase !== 'flipping' ? nightState.lastRound : null

  const { ref: sheetAreaRef, width } = useFitSheetWidth(SHEET_ASPECT)
  const scale = width / SHEET_WIDTH

  const drawingSide: Side | null = lastRound?.side ?? null
  const drawingBox = lastRound?.unlocked ?? null
  const drawingSpaces = useMemo(
    () => (lastRound && lastRound.unlocked === null ? { side: lastRound.side, spaces: lastRound.spaces } : null),
    [lastRound],
  )

  const strokes = useMemo<HandStroke[]>(() => {
    if (drawingBox !== null) return [{ key: lockMarkKey(drawingBox) }]
    if (drawingSpaces) return drawingSpaces.spaces.map((space) => ({ key: barMarkKey(drawingSpaces.side, space) }))
    return []
  }, [drawingBox, drawingSpaces])

  // Each mark takes its own fixed time, squeezed only if the pause is
  // too short to fit them all.
  const wanted = drawingBox !== null ? LOCK_MARK_MS : strokes.length * BAR_MARK_MS
  const penMs = Math.max(0, Math.min(wanted, phaseDurationMs * PEN_DONE_BY - PEN_LEAD_MS))

  const sheetRef = useRef<HTMLDivElement>(null)
  const handRef = useRef<HTMLDivElement>(null)
  const pathRefs = useRef(new Map<string, SVGPathElement>())
  const registerPath = useCallback((key: string, element: SVGPathElement | null) => {
    if (element) pathRefs.current.set(key, element)
    else pathRefs.current.delete(key)
  }, [])

  useHandDrawing({
    strokes,
    pathFor: (key) => pathRefs.current.get(key),
    handRef,
    startedAt: snapshot.phaseStartedAt + PEN_LEAD_MS,
    durationMs: strokes.length > 0 && penMs > 0 ? penMs : undefined,
    liftWeight: LIFT_WEIGHT,
    containerRef: sheetRef,
  })

  // Marks wobble differently every Night, and the same for everyone
  // watching it.
  const markSeed = `${snapshot.seasonNumber}:${snapshot.weekNumber}:${snapshot.nightNumber}`
  const symbols = {
    humans: art.symbols[config.icons.humans],
    demons: art.symbols[config.icons.demons],
  }
  const iconSrc = Object.fromEntries(
    (Object.keys(art.symbols) as TIcon[]).map((icon) => [icon, art.symbols[icon].ink]),
  ) as Record<TIcon, string>

  return (
    <div className="flex h-full w-full flex-col">
      <SheetArea>
        <div ref={sheetAreaRef} className="flex h-full w-full items-center justify-center">
          {width > 0 && (
            <div ref={sheetRef} className="relative flex flex-col" style={{ width }}>
              <div className="relative border-[3px] border-fg bg-bg" style={{ height: SCENE_HEIGHT * scale }}>
                {/* Covering, not containing: the box is the panel's shape
                    to within a pixel, and the art runs to every edge. */}
                <div className="absolute inset-0 bg-fg" style={{ ...maskStyle(art.sceneImage), WebkitMaskSize: 'cover', maskSize: 'cover' }} />
                {art.label && (
                  <p
                    className="absolute whitespace-nowrap font-display uppercase leading-[0.92] text-fg"
                    style={{
                      [art.label.corner]: LABEL.insetX * scale,
                      top: LABEL.insetY * scale,
                      textAlign: art.label.corner,
                      fontSize: LABEL.fontSize * (art.label.size ?? 1) * scale,
                      // A rim of paper around each letter, drawn under
                      // its ink: the scene runs behind the label, and
                      // this keeps it readable without boxing it in.
                      WebkitTextStroke: `${5 * scale}px var(--color-bg)`,
                      paintOrder: 'stroke fill',
                    }}
                  >
                    Night{art.label.lines === 2 ? <br /> : ' '}
                    {ordinalWord(snapshot.nightNumber)}
                  </p>
                )}
              </div>
              <div style={{ height: BAND_HEIGHT * scale }}>
                <FlashpointBars
                  barLength={config.barLength}
                  leftSide={config.leftSide ?? 'humans'}
                  nightState={nightState}
                  symbols={symbols}
                  markSeed={markSeed}
                  drawing={drawingSpaces}
                  registerPath={registerPath}
                />
              </div>
              <div style={{ height: GRID_HEIGHT * scale }}>
                <FlashpointGrid
                  config={config}
                  unlocked={nightState.unlocked}
                  iconSrc={iconSrc}
                  width={width}
                  revealedFaces={revealedFaces}
                  markSeed={markSeed}
                  drawingBox={drawingBox}
                  unlockDelayMs={PEN_LEAD_MS + penMs * 0.6}
                  registerPath={registerPath}
                />
              </div>
              {drawingSide && strokes.length > 0 && <DrawingHand ref={handRef} isRed={drawingSide === 'demons'} />}
            </div>
          )}
        </div>
      </SheetArea>

      {/* CoinFrame — fixed height, same convention as every other Sheet. */}
      <div className="flex h-[130px] shrink-0 flex-col items-center gap-1">
        <div className="w-full min-h-0 flex-1">
          <CoinRow
            slots={4}
            flips={nightState.currentRound.flips}
            isFlipping={snapshot.phase === 'flipping'}
            phaseDurationMs={phaseDurationMs}
            flipKey={snapshot.pendingFlip?.sequenceIndex ?? -1}
          />
        </div>
      </div>

      {/* ScoreFrame — fixed height, NightSheetFooter alone, centered. */}
      <div className="flex h-[152px] shrink-0 flex-col items-center justify-center gap-2 border-t-2 border-fg bg-card px-4">
        <NightSheetFooter snapshot={snapshot} />
      </div>
    </div>
  )
}
