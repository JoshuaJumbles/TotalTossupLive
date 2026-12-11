import type { TruckGunnerIcon } from '@total-tossup-live/shared'
import type { FlashpointSheetArt } from '../components/FlashpointNightSheetScreen'
import truckgunnerScene from '../assets/truckgunner/truckgunner-scene.png'
import gun from '../assets/truckgunner/symbols/gun.png'
import gunFill from '../assets/truckgunner/symbols/gun-fill.png'
import demon from '../assets/truckgunner/symbols/demon.png'
import demonFill from '../assets/truckgunner/symbols/demon-fill.png'

/** Truck Gunner's art bundle for the shared FlashpointNightSheetScreen.
 * Whose symbol is whose, the grid's numbers and the lock boxes are game
 * config (worker/src/families/truckGunnerData.ts and the Sheet in
 * presets.ts), so this file is just art, all of it out of
 * web/scripts/prep-flashpoint-assets.mjs. */
export const TRUCKGUNNER_SHEET_ART: FlashpointSheetArt<TruckGunnerIcon> = {
  sceneImage: truckgunnerScene,
  symbols: {
    gun: { ink: gun, fill: gunFill },
    demon: { ink: demon, fill: demonFill },
  },
  // On one line in the top left, in the strip of sky above the gunner:
  // it ends short of the demon's raised hand and sits above the spent
  // shells. The top right has the demon's horns and shoulder in it.
  label: { corner: 'left', lines: 1 },
}
