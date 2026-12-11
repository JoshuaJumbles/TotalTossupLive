import type { EscapeIcon } from '@total-tossup-live/shared'
import type { FlashpointSheetArt } from '../components/FlashpointNightSheetScreen'
import escapeScene from '../assets/escape/escape-scene.png'
import claw from '../assets/escape/symbols/claw.png'
import clawFill from '../assets/escape/symbols/claw-fill.png'
import tooth from '../assets/escape/symbols/tooth.png'
import toothFill from '../assets/escape/symbols/tooth-fill.png'

/** Escape's art bundle for the shared FlashpointNightSheetScreen. Whose
 * symbol is whose, the grid's numbers and the lock boxes are game config
 * (worker/src/families/escapeData.ts and the Sheet in presets.ts), so
 * this file is just art, all of it out of
 * web/scripts/prep-flashpoint-assets.mjs. */
export const ESCAPE_SHEET_ART: FlashpointSheetArt<EscapeIcon> = {
  sceneImage: escapeScene,
  symbols: {
    claw: { ink: claw, fill: clawFill },
    tooth: { ink: tooth, fill: toothFill },
  },
  // On one line in the top left, across the demon's brow above its eye.
  // The top right is the portal.
  label: { corner: 'left', lines: 1 },
}
