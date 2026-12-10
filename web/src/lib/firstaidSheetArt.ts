import type { FirstAidIcon } from '@total-tossup-live/shared'
import type { CreationSheetArt } from '../components/CreationNightSheetScreen'
import { FIRSTAID_FILL_ART } from './firstaidFillPaths'
import hand from '../assets/firstaid/symbols/hand.png'
import blood from '../assets/firstaid/symbols/blood.png'
import firstaidScene from '../assets/firstaid/firstaid-scene.png'

/** Icon key -> image src. See cageSheetArt.ts: this file is just art,
 * all of it out of web/scripts/prep-creation-assets.mjs and
 * web/scripts/extract-fill-zones.mjs. */
const FIRSTAID_ICON_SRC: Record<FirstAidIcon, string> = {
  hand,
  blood,
}

/** First Aid's art bundle for the shared CreationNightSheetScreen. No
 * "Night N" label, as on the other Creation Sheets. */
export const FIRSTAID_SHEET_ART: CreationSheetArt<FirstAidIcon> = {
  sceneImage: firstaidScene,
  iconSrc: FIRSTAID_ICON_SRC,
  fillArt: FIRSTAID_FILL_ART,
}
