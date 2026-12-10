import type { FamilyMagicIcon } from '@total-tossup-live/shared'
import type { CreationSheetArt } from '../components/CreationNightSheetScreen'
import { FAMILYMAGIC_FILL_ART } from './familymagicFillPaths'
import heart from '../assets/familymagic/symbols/heart.png'
import teeth from '../assets/familymagic/symbols/teeth.png'
import familymagicScene from '../assets/familymagic/familymagic-scene.png'

/** Icon key -> image src. See cageSheetArt.ts: this file is just art,
 * all of it out of web/scripts/prep-creation-assets.mjs and
 * web/scripts/extract-fill-zones.mjs. */
const FAMILYMAGIC_ICON_SRC: Record<FamilyMagicIcon, string> = {
  heart,
  teeth,
}

/** Family Magic's art bundle for the shared CreationNightSheetScreen. No
 * "Night N" label, as on the other Creation Sheets. */
export const FAMILYMAGIC_SHEET_ART: CreationSheetArt<FamilyMagicIcon> = {
  sceneImage: familymagicScene,
  iconSrc: FAMILYMAGIC_ICON_SRC,
  fillArt: FAMILYMAGIC_FILL_ART,
}
