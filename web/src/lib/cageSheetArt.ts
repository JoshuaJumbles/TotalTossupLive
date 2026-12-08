import type { CageIcon } from '@total-tossup-live/shared'
import type { CreationSheetArt } from '../components/CreationNightSheetScreen'
import { CAGE_FILL_ART } from './cageFillPaths'
import lock from '../assets/cage/symbols/lock.png'
import lightning from '../assets/cage/symbols/lightning.png'
import cageScene from '../assets/cage/cage-scene.png'

/** Icon key -> image src. Which side each belongs to and how many sit in
 * each grid cell are game config (worker/src/families/cageData.ts,
 * broadcast on ChannelSnapshot.sheetConfig), so this file is just art.
 *
 * All three images come out of web/scripts/prep-creation-assets.mjs, and
 * the fill strokes out of web/scripts/extract-fill-zones.mjs -- adding a
 * Creation Sheet is those two commands and a file like this one. */
const CAGE_ICON_SRC: Record<CageIcon, string> = {
  lock,
  lightning,
}

/** Cage's art bundle for the shared CreationNightSheetScreen. No "Night
 * N" label: the ring and its chains reach every edge of this scene, and
 * there's no open corner for one that doesn't sit on the drawing. */
export const CAGE_SHEET_ART: CreationSheetArt<CageIcon> = {
  sceneImage: cageScene,
  iconSrc: CAGE_ICON_SRC,
  fillArt: CAGE_FILL_ART,
}
