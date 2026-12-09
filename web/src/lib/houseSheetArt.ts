import type { HouseIcon } from '@total-tossup-live/shared'
import type { CreationSheetArt } from '../components/CreationNightSheetScreen'
import { HOUSE_FILL_ART } from './houseFillPaths'
import nail from '../assets/house/symbols/nail.png'
import spring from '../assets/house/symbols/spring.png'
import houseScene from '../assets/house/house-scene.png'

/** Icon key -> image src. See cageSheetArt.ts: this file is just art,
 * all of it out of web/scripts/prep-creation-assets.mjs and
 * web/scripts/extract-fill-zones.mjs. */
const HOUSE_ICON_SRC: Record<HouseIcon, string> = {
  nail,
  spring,
}

/** House's art bundle for the shared CreationNightSheetScreen. No "Night
 * N" label, as on the other Creation Sheets. */
export const HOUSE_SHEET_ART: CreationSheetArt<HouseIcon> = {
  sceneImage: houseScene,
  iconSrc: HOUSE_ICON_SRC,
  fillArt: HOUSE_FILL_ART,
}
