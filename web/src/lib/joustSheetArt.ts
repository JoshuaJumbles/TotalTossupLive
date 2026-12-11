import type { JoustIcon } from '@total-tossup-live/shared'
import type { FlashpointSheetArt } from '../components/FlashpointNightSheetScreen'
import joustScene from '../assets/joust/joust-scene.png'
import lance from '../assets/joust/symbols/lance.png'
import lanceFill from '../assets/joust/symbols/lance-fill.png'
import mace from '../assets/joust/symbols/mace.png'
import maceFill from '../assets/joust/symbols/mace-fill.png'

/** Joust's art bundle for the shared FlashpointNightSheetScreen. Whose
 * weapon is whose, the grid's numbers, the lock boxes and which side is
 * on the left are game config (worker/src/families/joustData.ts and the
 * Sheet in presets.ts), so this file is just art, all of it out of
 * web/scripts/prep-flashpoint-assets.mjs. */
export const JOUST_SHEET_ART: FlashpointSheetArt<JoustIcon> = {
  sceneImage: joustScene,
  symbols: {
    lance: { ink: lance, fill: lanceFill },
    mace: { ink: mace, fill: maceFill },
  },
  // On one line in the top right: the sky above the knight is open, and
  // the top left has the mace and its swing lines in it.
  label: { corner: 'right', lines: 1 },
}
