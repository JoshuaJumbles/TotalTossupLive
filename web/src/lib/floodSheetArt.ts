import type { FloodIcon } from '@total-tossup-live/shared'
import type { FlashpointSheetArt } from '../components/FlashpointNightSheetScreen'
import floodScene from '../assets/flood/flood-scene.png'
import crown from '../assets/flood/symbols/crown.png'
import crownFill from '../assets/flood/symbols/crown-fill.png'
import knife from '../assets/flood/symbols/knife.png'
import knifeFill from '../assets/flood/symbols/knife-fill.png'

/** Flood's art bundle for the shared FlashpointNightSheetScreen. Whose
 * symbol is whose, the grid's numbers and the lock boxes are game config
 * (worker/src/families/floodData.ts and the Sheet in presets.ts), so
 * this file is just art, all of it out of
 * web/scripts/prep-flashpoint-assets.mjs. */
export const FLOOD_SHEET_ART: FlashpointSheetArt<FloodIcon> = {
  sceneImage: floodScene,
  symbols: {
    crown: { ink: crown, fill: crownFill },
    knife: { ink: knife, fill: knifeFill },
  },
  // Stacked in the top left, in the sky over the tower block: on one
  // line it would run into the giant's crown. The top right is demons.
  // A size down, or its second line sits on the block's roofline.
  label: { corner: 'left', lines: 2, size: 0.85 },
}
