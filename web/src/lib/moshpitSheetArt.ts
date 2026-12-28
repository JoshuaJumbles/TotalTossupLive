import type { MoshpitSheetArt } from '../components/MoshpitNightSheetScreen'
import { MOSHPIT8_SHEET_ART } from './moshpit8SheetArt'
import { MOSHPIT11_SHEET_ART } from './moshpit11SheetArt'
import { MOSHPIT12_SHEET_ART } from './moshpit12SheetArt'
import { MOSHPIT13_SHEET_ART } from './moshpit13SheetArt'
import { MOSHPIT14_SHEET_ART } from './moshpit14SheetArt'
import { MOSHPIT15_SHEET_ART } from './moshpit15SheetArt'
import { MOSHPIT16_SHEET_ART } from './moshpit16SheetArt'

/**
 * Every Moshpit Sheet's drawing, by the Sheet's id (see MOSHPIT_SHEETS in
 * worker/src/presets.ts).
 *
 * The other Families give each Sheet a style of its own to dispatch on.
 * Moshpit's Sheets come out of Joshua's sheet editor by the handful and
 * differ in nothing but a picture, so they share the one style and are
 * told apart here. A new Sheet is a line in this list and one in that.
 */
export const MOSHPIT_SHEET_ART: Record<string, MoshpitSheetArt> = {
  'moshpit-8': MOSHPIT8_SHEET_ART,
  'moshpit-11': MOSHPIT11_SHEET_ART,
  'moshpit-12': MOSHPIT12_SHEET_ART,
  'moshpit-13': MOSHPIT13_SHEET_ART,
  'moshpit-14': MOSHPIT14_SHEET_ART,
  'moshpit-15': MOSHPIT15_SHEET_ART,
  'moshpit-16': MOSHPIT16_SHEET_ART,
}
