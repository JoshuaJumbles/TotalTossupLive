import type { ArmWrestleIcon } from '@total-tossup-live/shared'
import type { FlashpointSheetArt } from '../components/FlashpointNightSheetScreen'
import armWrestleScene from '../assets/armwrestle/armwrestle-scene.png'
import humanHand from '../assets/armwrestle/symbols/humanhand.png'
import humanHandFill from '../assets/armwrestle/symbols/humanhand-fill.png'
import demonHand from '../assets/armwrestle/symbols/demonhand.png'
import demonHandFill from '../assets/armwrestle/symbols/demonhand-fill.png'

/** Arm Wrestle's art bundle for the shared FlashpointNightSheetScreen.
 * Which hand is whose, the grid's numbers, the lock boxes and the bars'
 * length are game config (worker/src/families/armWrestleData.ts), so
 * this file is just art.
 *
 * All of it comes out of web/scripts/prep-flashpoint-assets.mjs -- adding
 * a Flashpoint Sheet is that one command and a file like this one. */
export const ARMWRESTLE_SHEET_ART: FlashpointSheetArt<ArmWrestleIcon> = {
  sceneImage: armWrestleScene,
  // Stacked in the top left, over the wall behind the king: the one
  // corner of this scene with nothing drawn in it but background.
  label: { corner: 'left', lines: 2 },
  symbols: {
    humanhand: { ink: humanHand, fill: humanHandFill },
    demonhand: { ink: demonHand, fill: demonHandFill },
  },
}
