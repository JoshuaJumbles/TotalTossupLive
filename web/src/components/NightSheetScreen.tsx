import type { BestOfNightState, BestOfSheetConfig, ChannelSnapshot } from '@total-tossup-live/shared'
import { CoinFlip } from './CoinFlip'
import { RoundTracker } from './RoundTracker'
import { PhaseBanner } from './PhaseBanner'
import { NightSheetFooter } from './NightSheetFooter'
import { BattleNightSheetScreen } from './BattleNightSheetScreen'
import { TeamworkNightSheetScreen } from './TeamworkNightSheetScreen'
import { BARRICADE_SHEET_ART } from '../lib/barricadeSheetArt'
import { CLOUDFIGHT_SHEET_ART } from '../lib/cloudFightSheetArt'
import { INFERNO_SHEET_ART } from '../lib/infernoSheetArt'
import { ROOFTOP_SHEET_ART } from '../lib/rooftopSheetArt'
import { RIVERSHARK_SHEET_ART } from '../lib/riverSharkSheetArt'
import { PORTAL_SHEET_ART } from '../lib/portalSheetArt'
import { TrifectaNightSheetScreen } from './TrifectaNightSheetScreen'
import { KINGHUMAN_SHEET_ART } from '../lib/kingHumanSheetArt'
import { AMBUSH_SHEET_ART } from '../lib/ambushSheetArt'
import { BOMBSQUAD_SHEET_ART } from '../lib/bombSquadSheetArt'
import { TENTACLEPIT_SHEET_ART } from '../lib/tentaclePitSheetArt'
import { DEMONKING_SHEET_ART } from '../lib/demonKingSheetArt'
import { NIGHTMARE_SHEET_ART } from '../lib/nightmareSheetArt'
import { RpfNightSheetScreen } from './RpfNightSheetScreen'
import { RPF_ARENA_ART } from '../lib/rpfSheetArt'
import { CreationNightSheetScreen } from './CreationNightSheetScreen'
import { CAGE_SHEET_ART } from '../lib/cageSheetArt'
import { FIRESHIELD_SHEET_ART } from '../lib/fireshieldSheetArt'
import { HOUSE_SHEET_ART } from '../lib/houseSheetArt'
import { MECH_SHEET_ART } from '../lib/mechSheetArt'
import { FIRSTAID_SHEET_ART } from '../lib/firstaidSheetArt'
import { FAMILYMAGIC_SHEET_ART } from '../lib/familymagicSheetArt'
import { FlashpointNightSheetScreen } from './FlashpointNightSheetScreen'
import { ARMWRESTLE_SHEET_ART } from '../lib/armwrestleSheetArt'
import { JOUST_SHEET_ART } from '../lib/joustSheetArt'
import { TRUCKGUNNER_SHEET_ART } from '../lib/truckgunnerSheetArt'
import { ESCAPE_SHEET_ART } from '../lib/escapeSheetArt'
import { FLOOD_SHEET_ART } from '../lib/floodSheetArt'
import { MazeNightSheetScreen } from './MazeNightSheetScreen'
import { FIRESTORM_SHEET_ART } from '../lib/firestormSheetArt'
import { MAGICSPIRAL_SHEET_ART } from '../lib/magicspiralSheetArt'
import { PRISONESCAPE_SHEET_ART } from '../lib/prisonescapeSheetArt'
import { CARCHASE_SHEET_ART } from '../lib/carchaseSheetArt'
import { CLAWBOSS_SHEET_ART } from '../lib/clawbossSheetArt'
import { SPLITMIND_SHEET_ART } from '../lib/splitmindSheetArt'
import { WARSPEECH_SHEET_ART } from '../lib/warspeechSheetArt'
import { IncantationNightSheetScreen } from './IncantationNightSheetScreen'
import { MoshpitNightSheetScreen } from './MoshpitNightSheetScreen'
import { MOSHPIT_SHEET_ART } from '../lib/moshpitSheetArt'

interface NightSheetScreenProps {
  snapshot: ChannelSnapshot
  progress: number
}

// Dispatches on sheetStyle FIRST, before narrowing by familyId — each
// visually-distinct style (battle, barricade, cloudfight, inferno,
// rooftop, rivershark, portal) reads whatever NightState/SheetConfig
// shape its own Family produces, so those checks have to come before any
// single-Family guard below them. Every Teamwork Sheet shares one
// generic TeamworkNightSheetScreen, each passing its own Sheet-specific
// `art` bundle (see that component's own doc comment) — all six planned
// Teamwork Sheets are now built; a future one still means a new `art`
// data file, not a new component. Only once no style matches do we fall
// through to the plain numeric view, which today is 'bestof'-only — a
// second Family landing here (rather than getting its own style) means
// widening this guard, not touching the dispatch order above it.
export function NightSheetScreen({ snapshot, progress }: NightSheetScreenProps) {
  // Battle renders full-bleed (Figma's NightScreen_iPhone) — no px-6 pb-6,
  // unlike every other screen below, which wants that breathing room.
  if (snapshot.sheetStyle === 'battle') {
    return <BattleNightSheetScreen snapshot={snapshot} />
  }

  if (snapshot.sheetStyle === 'barricade') {
    return <TeamworkNightSheetScreen snapshot={snapshot} art={BARRICADE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'cloudfight') {
    return <TeamworkNightSheetScreen snapshot={snapshot} art={CLOUDFIGHT_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'inferno') {
    return <TeamworkNightSheetScreen snapshot={snapshot} art={INFERNO_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'rooftop') {
    return <TeamworkNightSheetScreen snapshot={snapshot} art={ROOFTOP_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'rivershark') {
    return <TeamworkNightSheetScreen snapshot={snapshot} art={RIVERSHARK_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'portal') {
    return <TeamworkNightSheetScreen snapshot={snapshot} art={PORTAL_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'kinghuman') {
    return <TrifectaNightSheetScreen snapshot={snapshot} art={KINGHUMAN_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'ambush') {
    return <TrifectaNightSheetScreen snapshot={snapshot} art={AMBUSH_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'bombsquad') {
    return <TrifectaNightSheetScreen snapshot={snapshot} art={BOMBSQUAD_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'tentaclepit') {
    return <TrifectaNightSheetScreen snapshot={snapshot} art={TENTACLEPIT_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'demonking') {
    return <TrifectaNightSheetScreen snapshot={snapshot} art={DEMONKING_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'nightmare') {
    return <TrifectaNightSheetScreen snapshot={snapshot} art={NIGHTMARE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'rpf') {
    return <RpfNightSheetScreen snapshot={snapshot} art={RPF_ARENA_ART} />
  }

  if (snapshot.sheetStyle === 'cage') {
    return <CreationNightSheetScreen snapshot={snapshot} art={CAGE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'fireshield') {
    return <CreationNightSheetScreen snapshot={snapshot} art={FIRESHIELD_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'house') {
    return <CreationNightSheetScreen snapshot={snapshot} art={HOUSE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'mech') {
    return <CreationNightSheetScreen snapshot={snapshot} art={MECH_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'firstaid') {
    return <CreationNightSheetScreen snapshot={snapshot} art={FIRSTAID_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'familymagic') {
    return <CreationNightSheetScreen snapshot={snapshot} art={FAMILYMAGIC_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'armwrestle') {
    return <FlashpointNightSheetScreen snapshot={snapshot} art={ARMWRESTLE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'flood') {
    return <FlashpointNightSheetScreen snapshot={snapshot} art={FLOOD_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'escape') {
    return <FlashpointNightSheetScreen snapshot={snapshot} art={ESCAPE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'truckgunner') {
    return <FlashpointNightSheetScreen snapshot={snapshot} art={TRUCKGUNNER_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'joust') {
    return <FlashpointNightSheetScreen snapshot={snapshot} art={JOUST_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'firestorm') {
    return <MazeNightSheetScreen snapshot={snapshot} art={FIRESTORM_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'magicspiral') {
    return <MazeNightSheetScreen snapshot={snapshot} art={MAGICSPIRAL_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'prisonescape') {
    return <MazeNightSheetScreen snapshot={snapshot} art={PRISONESCAPE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'carchase') {
    return <MazeNightSheetScreen snapshot={snapshot} art={CARCHASE_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'clawboss') {
    return <MazeNightSheetScreen snapshot={snapshot} art={CLAWBOSS_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'splitmind') {
    return <IncantationNightSheetScreen snapshot={snapshot} art={SPLITMIND_SHEET_ART} />
  }

  if (snapshot.sheetStyle === 'warspeech') {
    return <IncantationNightSheetScreen snapshot={snapshot} art={WARSPEECH_SHEET_ART} />
  }

  // Every Moshpit Sheet shares the one style; its drawing goes by the
  // Sheet's id. One this build has no drawing for (a Sheet added to the
  // worker first) falls through to the message below.
  const moshpitArt = snapshot.sheetStyle === 'moshpit' ? MOSHPIT_SHEET_ART[snapshot.sheetId] : undefined
  if (moshpitArt) {
    return <MoshpitNightSheetScreen snapshot={snapshot} art={moshpitArt} />
  }

  if (snapshot.familyId !== 'bestof') {
    return <p className="px-6 pb-6 font-body text-fg">Unknown Family: {snapshot.familyId}</p>
  }

  const nightState = snapshot.nightState as BestOfNightState
  const sheetConfig = snapshot.sheetConfig as BestOfSheetConfig
  const lastFlip = nightState.currentRound.flips.at(-1) ?? null

  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-6 px-6 pb-6">
      <p className="font-display text-3xl uppercase text-fg sm:text-4xl">Night {snapshot.nightNumber}</p>

      <PhaseBanner phase={snapshot.phase} progress={progress} />

      <CoinFlip
        phase={snapshot.phase}
        phaseDurationMs={snapshot.phaseEndsAt - snapshot.phaseStartedAt}
        flipKey={snapshot.pendingFlip?.sequenceIndex ?? -1}
        lastFlip={lastFlip}
      />

      <RoundTracker nightState={nightState} sheetConfig={sheetConfig} />

      <NightSheetFooter snapshot={snapshot} />
    </div>
  )
}
