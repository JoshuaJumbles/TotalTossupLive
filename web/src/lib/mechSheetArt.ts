import type { MechIcon } from '@total-tossup-live/shared'
import type { CreationSheetArt } from '../components/CreationNightSheetScreen'
import { MECH_FILL_ART } from './mechFillPaths'
import wrench from '../assets/mech/symbols/wrench.png'
import tentacles from '../assets/mech/symbols/tentacles.png'
import mechScene from '../assets/mech/mech-scene.png'

/** Icon key -> image src. See cageSheetArt.ts: this file is just art,
 * all of it out of web/scripts/prep-creation-assets.mjs and
 * web/scripts/extract-fill-zones.mjs. */
const MECH_ICON_SRC: Record<MechIcon, string> = {
  wrench,
  tentacles,
}

/** Mech's art bundle for the shared CreationNightSheetScreen. No "Night
 * N" label, as on the other Creation Sheets. */
export const MECH_SHEET_ART: CreationSheetArt<MechIcon> = {
  sceneImage: mechScene,
  iconSrc: MECH_ICON_SRC,
  fillArt: MECH_FILL_ART,
}
