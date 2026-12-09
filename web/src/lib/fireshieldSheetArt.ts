import type { FireShieldIcon } from '@total-tossup-live/shared'
import type { CreationSheetArt } from '../components/CreationNightSheetScreen'
import { FIRESHIELD_FILL_ART } from './fireshieldFillPaths'
import shield from '../assets/fireshield/symbols/shield.png'
import fire from '../assets/fireshield/symbols/fire.png'
import fireshieldScene from '../assets/fireshield/fireshield-scene.png'

/** Icon key -> image src. See cageSheetArt.ts: this file is just art,
 * all of it out of web/scripts/prep-creation-assets.mjs and
 * web/scripts/extract-fill-zones.mjs. */
const FIRESHIELD_ICON_SRC: Record<FireShieldIcon, string> = {
  shield,
  fire,
}

/** FireShield's art bundle for the shared CreationNightSheetScreen. No
 * "Night N" label, as on Cage: smoke fills the top of this scene and the
 * shield its foot. */
export const FIRESHIELD_SHEET_ART: CreationSheetArt<FireShieldIcon> = {
  sceneImage: fireshieldScene,
  iconSrc: FIRESHIELD_ICON_SRC,
  fillArt: FIRESHIELD_FILL_ART,
}
