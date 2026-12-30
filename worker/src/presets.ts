import type { AmbushIcon, ArmWrestleIcon, BarricadeIcon, BombSquadIcon, CageIcon, CreationSheetConfig, DemonKingIcon, FamilyMagicIcon, FlashpointSheetConfig, JoustIcon, MazeSheetConfig, MoshpitEntity, MoshpitSheetConfig, FireShieldIcon, FirstAidIcon, HouseIcon, MechIcon, NightmareIcon, RoyaltyStrength, RpfSheetConfig, Side, TentaclePitIcon, BestOfSheetConfig, CloudFightIcon, GamePhase, InfernoIcon, KingHumanIcon, PortalIcon, RiverSharkIcon, RooftopIcon, Sheet, TeamworkSheetConfig, TrifectaSheetConfig, TruckGunnerIcon, EscapeIcon, FloodIcon } from '@total-tossup-live/shared';
import { isValidContainerSize, PHASE_DURATIONS_MS } from '@total-tossup-live/shared';
import { KINGHUMAN_ARRANGEMENT, KINGHUMAN_TARGETS } from './families/kingHumanData';
import { AMBUSH_ARRANGEMENT, AMBUSH_TARGETS } from './families/ambushData';
import { BOMBSQUAD_ARRANGEMENT, BOMBSQUAD_TARGETS } from './families/bombSquadData';
import { TENTACLEPIT_ARRANGEMENT, TENTACLEPIT_TARGETS } from './families/tentaclePitData';
import { DEMONKING_ARRANGEMENT, DEMONKING_TARGETS } from './families/demonKingData';
import { NIGHTMARE_ARRANGEMENT, NIGHTMARE_TARGETS } from './families/nightmareData';
import { rpfLineup } from './families/rpfData';
import { TARGETS_PER_SIDE } from './families/trifecta';
import { CAGE_ARRANGEMENT, CAGE_ZONES } from './families/cageData';
import { FIRESHIELD_ARRANGEMENT, FIRESHIELD_ZONES } from './families/fireShieldData';
import { HOUSE_ARRANGEMENT, HOUSE_ZONES } from './families/houseData';
import { MECH_ARRANGEMENT, MECH_ZONES } from './families/mechData';
import { FIRSTAID_ARRANGEMENT, FIRSTAID_ZONES } from './families/firstAidData';
import { FAMILYMAGIC_ARRANGEMENT, FAMILYMAGIC_ZONES } from './families/familyMagicData';
import { CELL_COUNTS_PER_SIDE, ZONES_PER_SIDE } from './families/creation';
import { ARMWRESTLE_ARRANGEMENT, ARMWRESTLE_BAR_LENGTH, ARMWRESTLE_LOCK_BOXES } from './families/armWrestleData';
import { ESCAPE_ARRANGEMENT, ESCAPE_BAR_LENGTH, ESCAPE_LOCK_BOXES } from './families/escapeData';
import { FLOOD_ARRANGEMENT, FLOOD_BAR_LENGTH, FLOOD_LOCK_BOXES } from './families/floodData';
import { JOUST_ARRANGEMENT, JOUST_BAR_LENGTH, JOUST_LOCK_BOXES } from './families/joustData';
import {
  TRUCKGUNNER_ARRANGEMENT,
  TRUCKGUNNER_BAR_LENGTH,
  TRUCKGUNNER_LOCK_BOXES,
} from './families/truckGunnerData';
import { assertFlashpointSheet } from './families/flashpoint';
import { assertMazeSheet } from './families/maze';
import { assertMoshpitSheet } from './families/moshpit';
import { MOSHPIT8_ENTITIES, MOSHPIT8_ROOMS } from './families/moshpit8Data';
import { MOSHPIT11_ENTITIES, MOSHPIT11_ROOMS } from './families/moshpit11Data';
import { MOSHPIT12_ENTITIES, MOSHPIT12_ROOMS } from './families/moshpit12Data';
import { MOSHPIT13_ENTITIES, MOSHPIT13_ROOMS } from './families/moshpit13Data';
import { MOSHPIT14_ENTITIES, MOSHPIT14_ROOMS } from './families/moshpit14Data';
import { MOSHPIT15_ENTITIES, MOSHPIT15_ROOMS } from './families/moshpit15Data';
import { MOSHPIT16_ENTITIES, MOSHPIT16_ROOMS } from './families/moshpit16Data';
import { FIRESTORM_MARKS, FIRESTORM_TARGET } from './families/firestormData';
import { CLAWBOSS_MARKS, CLAWBOSS_TARGET } from './families/clawBossData';
import { BARRICADE_ARRANGEMENT } from './families/barricadeData';
import { CLOUDFIGHT_ARRANGEMENT } from './families/cloudFightData';
import { INFERNO_ARRANGEMENT } from './families/infernoData';
import { ROOFTOP_ARRANGEMENT } from './families/rooftopData';
import { RIVERSHARK_ARRANGEMENT } from './families/riverSharkData';
import { PORTAL_ARRANGEMENT } from './families/portalData';

/**
 * Everything that varies per channel: container sizes, the Sheets each
 * Night in a Week rotates through, how long each phase's pause runs, and
 * whether a Season starts itself (autoStart) or waits in the 'standby'
 * phase for a person to click Start. A channel's preset is decided once,
 * by its id, at bootstrap — see presetFor() — and re-derived identically
 * from the snapshot's channelId on every subsequent read, so nothing needs
 * to persist the preset choice itself.
 */
export interface ChannelPreset {
  nightsPerWeek: number;
  weeksPerSeason: number;
  /** Rotated by Night number — see sheetForNight() — unless `shuffled`.
   * A single-entry array (today's behavior) just reuses that one Sheet
   * for every Night. */
  sheets: Sheet[];
  /** true: Nights draw from the Sheets as a shuffled playlist instead of
   * in the order listed -- every Sheet once before any repeats, carrying
   * on through Weeks and Seasons. See playlist.ts. For a channel whose
   * Sheets are a pool; left off where the order is the design, as with
   * the battle channel's escalating Nights. */
  shuffled?: boolean;
  phaseDurationsMs: Record<GamePhase, number>;
  /** true (main only): bootstrap and every completed Season roll straight
   * into the next season_launch, exactly like today. false: land in
   * 'standby' instead — no alarm scheduled, so an idle channel costs
   * nothing — until POST /channels/:id/start. Exists because an
   * always-on, always-fast testing channel is real ongoing Durable
   * Object cost for nobody watching; see the incident that prompted this. */
  autoStart: boolean;
}

/** Which Sheet plays on a given Night — 1-indexed nightNumber, wrapping via
 * modulo so a preset with fewer Sheets than nightsPerWeek just repeats
 * them (e.g. one Sheet defined so far reuses it for every Night, same as
 * before per-Night rotation existed at all). */
export function sheetForNight(preset: ChannelPreset, nightNumber: number): Sheet {
  return preset.sheets[(nightNumber - 1) % preset.sheets.length];
}

const BATTLE_NIGHT_ORDINALS = ['One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'] as const;

// Escalating race-to targets across the Battle Nights — same 5-flip,
// first-to-3 round shape throughout. Only the Night target grows, raising
// the stakes/length as the Week goes on. targetRoundPoints just sizes the
// unit grid (unitCrossOrder) — unlike nightsPerWeek/weeksPerSeason it isn't
// a "container" in the tie-proof sense, so it doesn't need
// isValidContainerSize. Night Seven repeats Night Six's own target rather
// than continuing the escalation — Josh's own call, a placeholder until a
// real seventh Battle Sheet design exists, same spirit as TEAMWORK_PRESET
// repeating Rooftop for its own seventh Night below.
const BATTLE_NIGHT_TARGETS = [3, 5, 7, 9, 11, 13, 13] as const;

function battleNightSheet(nightNumber: number, targetRoundPoints: number): Sheet {
  const config: BestOfSheetConfig = { familyId: 'bestof', roundSize: 5, roundWinThreshold: 3, targetRoundPoints };
  return {
    id: `battle-night-${nightNumber}`,
    familyId: 'bestof',
    name: `Battle: Night ${BATTLE_NIGHT_ORDINALS[nightNumber - 1]}`,
    style: 'battle',
    config,
  };
}

/** All seven Battle Sheets — a visual (unit-grid + coin-row) reskin of the
 * exact same bestof mechanics, nothing new engine-side. Nights Two through
 * Six reuse Night One's shape (BattleSheet1-6 in Figma), just a bigger
 * target each time; Night Seven reuses Night Six's own target outright
 * (see BATTLE_NIGHT_TARGETS' own doc comment). BATTLE_PRESET rotates
 * through these; the main channel did too until it moved to the other
 * Families' Sheets (see MAIN_SHEETS). */
export const BATTLE_NIGHT_SHEETS: Sheet[] = BATTLE_NIGHT_TARGETS.map((target, i) =>
  battleNightSheet(i + 1, target),
);

const DEBUG_SHEET_CONFIG: BestOfSheetConfig = {
  familyId: 'bestof',
  roundSize: 3,
  roundWinThreshold: 2,
  targetRoundPoints: 3,
};

/** Fast enough to watch a full season cycle in well under a minute, while
 * still exercising every phase transition (round_resolved does fire —
 * roundSize > 1 — rather than trivially collapsing every flip into an
 * instant night/week/season win). Nights/weeks per container is 3
 * (best-of-3, race to 2) rather than 1 specifically so the "multiple
 * nights in a week" / "multiple weeks in a season" behavior is actually
 * observable, not skipped entirely — the smallest odd size bigger than 1,
 * now that best-of scoring only accepts odd container sizes at all (see
 * shared/src/scoring.ts's own isValidContainerSize; the old triangular
 * scoring's 2 doesn't validate anymore). Deliberately kept on the plain
 * 'simple' visual, distinct from BATTLE_PRESET's Battle
 * Sheets — debug is for hammering the state machine fast, not for
 * evaluating a visual. autoStart is false: waits in standby until someone
 * clicks Start, and returns there after each completed season rather than
 * looping forever unattended. */
export const DEBUG_PRESET: ChannelPreset = {
  nightsPerWeek: 3,
  weeksPerSeason: 3,
  sheets: [
    {
      id: 'debug-bestof-fast',
      familyId: 'bestof',
      name: 'Debug: Best of 3 (fast)',
      style: 'simple',
      config: DEBUG_SHEET_CONFIG,
    },
  ],
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: 500,
    round_resolved: 1_000,
    night_won: 1_500,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** A preview channel, distinct from both debug and (now) production: debug
 * is for hammering the state machine fast, battle is for evaluating a
 * Battle Sheet change at a natural, watchable pace without waiting on a
 * full 7-week Season — so this reuses real phase durations, not debug's
 * fast ones. autoStart is false for the same reason as debug: a preview
 * channel shouldn't cost anything while nobody's previewing it.
 * nightsPerWeek: 7 + weeksPerSeason: 1 (both valid odd container sizes)
 * means one Season is a single Week's own best-of-7 race through the
 * Battle Sheets rotation before returning to standby — best-of's own
 * early-stop means that race can (and often will) end before all seven
 * get played, same as it would live; a clean, complete preview loop
 * either way rather than repeating Night One or cutting the rotation
 * short. */
export const BATTLE_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 1,
  sheets: BATTLE_NIGHT_SHEETS,
  phaseDurationsMs: PHASE_DURATIONS_MS,
  autoStart: false,
};

/** Barricade — the first Sheet for the Teamwork Family (see
 * families/teamwork.ts for the real win math this config feeds). Style
 * 'barricade' renders two static Figma exports plus the live SymbolGrid/
 * TeamworkBars rather than a unit grid. Demons only have an action track
 * (knife) -- no defense, so their own target is fixed at 5 and never
 * pushed back. Humans have both: medkit as their own fixed action track,
 * planks as their defense track, which is what pushes knife's target out. */
function barricadeSheet(): Sheet {
  const config: TeamworkSheetConfig<BarricadeIcon> = {
    familyId: 'teamwork',
    arrangement: BARRICADE_ARRANGEMENT,
    humans: {
      action: { icons: ['medkit'], target: 6 },
      defense: { icons: ['planks'], target: 5 },
    },
    demons: {
      action: { icons: ['knife'], target: 5 },
    },
  };
  return {
    id: 'barricade-night-one',
    familyId: 'teamwork',
    name: 'Barricade: Night One',
    style: 'barricade',
    config,
  };
}

export const BARRICADE_SHEETS: Sheet[] = [barricadeSheet()];

/** CloudFight — the second Sheet for the Teamwork Family, and the first
 * to actually exercise the generic engine's multi-icon track support:
 * humans' own action track is split across jetpack and bow, sharing one
 * score but drawn on separate lanes (see shared/family.ts's
 * TeamworkTrackMarks doc comment). Humans only have an action track here
 * (roles flipped from Barricade -- no defense, so their own target is
 * fixed at 5 and never pushed back); demons have both, with snake as
 * their fixed action track and skull as their defense track, which is
 * what pushes jetpack/bow's combined target out. Same 5/6/5 targets as
 * Barricade -- confirmed against the real Figma coordinates, not
 * assumed. */
function cloudFightSheet(): Sheet {
  const config: TeamworkSheetConfig<CloudFightIcon> = {
    familyId: 'teamwork',
    arrangement: CLOUDFIGHT_ARRANGEMENT,
    humans: {
      action: { icons: ['jetpack', 'bow'], target: 5 },
    },
    demons: {
      action: { icons: ['snake'], target: 6 },
      defense: { icons: ['skull'], target: 5 },
    },
  };
  return {
    id: 'cloudfight-night-one',
    familyId: 'teamwork',
    name: 'CloudFight: Night One',
    style: 'cloudfight',
    config,
  };
}

export const CLOUDFIGHT_SHEETS: Sheet[] = [cloudFightSheet()];

/** A preview channel for CloudFight, isolated from Barricade's own
 * `teamwork` channel for now -- Josh's own call, while this Sheet is
 * still in development. Once every Teamwork Sheet exists, mixing them
 * into one rotation (a "playlist" pulling randomly from all of them per
 * Week) is the planned follow-up; not built yet. Same shape as
 * TEAMWORK_PRESET otherwise. */
export const CLOUDFIGHT_PRESET: ChannelPreset = {
  nightsPerWeek: 3,
  weeksPerSeason: 1,
  sheets: CLOUDFIGHT_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** Inferno — the third Sheet for the Teamwork Family, and a clean reskin
 * of Barricade's exact shape (see families/infernoData.ts's own doc
 * comment for the count confirmation): demons only have an action track
 * (fire), fixed at target 5, never pushed back; humans have both, water
 * as their own fixed action track (target 6) and shield as their defense
 * track (target 5), which is what pushes fire's target out. Same
 * 5/6/5 targets as Barricade -- confirmed against the real Figma bar
 * cell counts (6 water cells, 9 fire cells, 5 shield cells), not
 * assumed. */
function infernoSheet(): Sheet {
  const config: TeamworkSheetConfig<InfernoIcon> = {
    familyId: 'teamwork',
    arrangement: INFERNO_ARRANGEMENT,
    humans: {
      action: { icons: ['water'], target: 6 },
      defense: { icons: ['shield'], target: 5 },
    },
    demons: {
      action: { icons: ['fire'], target: 5 },
    },
  };
  return {
    id: 'inferno-night-one',
    familyId: 'teamwork',
    name: 'Inferno: Night One',
    style: 'inferno',
    config,
  };
}

export const INFERNO_SHEETS: Sheet[] = [infernoSheet()];

/** A preview channel for Inferno, isolated from the other Teamwork
 * channels for now -- same rationale as CLOUDFIGHT_PRESET's own doc
 * comment (a "playlist" mixing every Teamwork Sheet is the planned
 * follow-up once they all exist). Same shape otherwise. */
export const INFERNO_PRESET: ChannelPreset = {
  nightsPerWeek: 3,
  weeksPerSeason: 1,
  sheets: INFERNO_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** Rooftop — the fourth Sheet for the Teamwork Family, and the first to
 * exercise the engine's full symmetric shape: both sides have both
 * tracks. Humans' own action is split across spear+guns, sharing one
 * score (the same "handoff" mechanic as CloudFight's jetpack/bow),
 * defended by music; demons' own action is blast, defended by crystal.
 *
 * Both defense tracks carry `pushValue: 0.5` rather than the default 1 --
 * Rooftop's own action:defense icon ratio is 1:1 (unlike every other
 * Sheet's 2:1), so a full-value defense mark would fill too fast
 * relative to its own shorter distance-to-win. Each mark is worth half a
 * "defended point" instead -- two marks build one. Confirmed with Josh:
 * each side's action target is base 5, and can be pushed out to a
 * maximum of 9 (5 + 4, once the opposing defense track is fully built at
 * 8 marks -- floor(8 * 0.5) = 4). Each defense track's own target is 4
 * (the "possible defense value" -- 2 marks per point x 4 points = 8
 * marks to fully build), but wins outright one mark past that, at 9 --
 * see TeamworkTrackConfig's own doc comment and teamwork.ts's
 * `defenseWinMarks()` for the "wins when it exceeds the target" math
 * this drives. Both numbers hand-verified against Josh's own worked
 * example before writing any code. */
function rooftopSheet(): Sheet {
  const config: TeamworkSheetConfig<RooftopIcon> = {
    familyId: 'teamwork',
    arrangement: ROOFTOP_ARRANGEMENT,
    humans: {
      action: { icons: ['spear', 'guns'], target: 5 },
      defense: { icons: ['music'], target: 4, pushValue: 0.5 },
    },
    demons: {
      action: { icons: ['blast'], target: 5 },
      defense: { icons: ['crystal'], target: 4, pushValue: 0.5 },
    },
  };
  return {
    id: 'rooftop-night-one',
    familyId: 'teamwork',
    name: 'Rooftop: Night One',
    style: 'rooftop',
    config,
  };
}

export const ROOFTOP_SHEETS: Sheet[] = [rooftopSheet()];

/** A preview channel for Rooftop, isolated from the other Teamwork
 * channels for now -- same rationale as CLOUDFIGHT_PRESET/
 * INFERNO_PRESET's own doc comments. Same shape otherwise. */
export const ROOFTOP_PRESET: ChannelPreset = {
  nightsPerWeek: 3,
  weeksPerSeason: 1,
  sheets: ROOFTOP_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** RiverShark — the fifth Sheet for the Teamwork Family, another clean
 * reskin of Barricade's exact asymmetric shape (see riverSharkData.ts's
 * own doc comment for the count confirmation): demons only have an
 * action track (shark, target 5, no defense); humans have both, gun as
 * their own fixed action track (target 6) and oar as their defense track
 * (target 5), which pushes shark's target out. Same 5/6/5 targets as
 * Barricade/Inferno -- confirmed against the real Figma bar cell counts
 * (6 gun cells, 9 shark cells, 5 oar cells), not assumed. */
function riverSharkSheet(): Sheet {
  const config: TeamworkSheetConfig<RiverSharkIcon> = {
    familyId: 'teamwork',
    arrangement: RIVERSHARK_ARRANGEMENT,
    humans: {
      action: { icons: ['gun'], target: 6 },
      defense: { icons: ['oar'], target: 5 },
    },
    demons: {
      action: { icons: ['shark'], target: 5 },
    },
  };
  return {
    id: 'rivershark-night-one',
    familyId: 'teamwork',
    name: 'RiverShark: Night One',
    style: 'rivershark',
    config,
  };
}

export const RIVERSHARK_SHEETS: Sheet[] = [riverSharkSheet()];

/** A preview channel for RiverShark, isolated from the other Teamwork
 * channels for now -- same rationale as the other preview presets' own
 * doc comments. Same shape otherwise. */
export const RIVERSHARK_PRESET: ChannelPreset = {
  nightsPerWeek: 3,
  weeksPerSeason: 1,
  sheets: RIVERSHARK_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** Portal — the sixth and final Sheet for the Teamwork Family, and
 * CloudFight's own split-track shape with the split side flipped: demons'
 * own action is split across bat+chain, sharing one score (same "handoff"
 * mechanic, on demons' side this time), with no defense; humans have
 * both, book as their fixed action track (target 6) and ladder as their
 * defense track (target 5), which pushes bat/chain's combined target out.
 * Same 5/6/5 targets as every other simple/split Sheet -- confirmed
 * against the real Figma bar cell counts (6 book cells, 9 bat + 9 chain
 * cells sharing one combined score, 5 ladder cells) and the grid's own
 * icon ratio (each of the 4 icons in exactly 4 of 16 cells, so bat+chain
 * combined weigh 8 -- the same 8:4:4 shape as every other Sheet), not
 * assumed. */
function portalSheet(): Sheet {
  const config: TeamworkSheetConfig<PortalIcon> = {
    familyId: 'teamwork',
    arrangement: PORTAL_ARRANGEMENT,
    humans: {
      action: { icons: ['book'], target: 6 },
      defense: { icons: ['ladder'], target: 5 },
    },
    demons: {
      action: { icons: ['bat', 'chain'], target: 5 },
    },
  };
  return {
    id: 'portal-night-one',
    familyId: 'teamwork',
    name: 'Portal: Night One',
    style: 'portal',
    config,
  };
}

export const PORTAL_SHEETS: Sheet[] = [portalSheet()];

/** A preview channel for Portal, isolated from the other Teamwork
 * channels for now -- same rationale as the other preview presets' own
 * doc comments. Same shape otherwise. */
export const PORTAL_PRESET: ChannelPreset = {
  nightsPerWeek: 3,
  weeksPerSeason: 1,
  sheets: PORTAL_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** The Teamwork Family's own showcase channel — one Night each of all six
 * Sheets, back to back, so a single Season is a complete tour of the
 * whole set rather than one Sheet repeated, plus a seventh Night now that
 * best-of scoring needs an odd nightsPerWeek (see shared/src/scoring.ts's
 * own doc comment). Order is deliberate, not shuffled: the three plain
 * reskins up front (Barricade, Inferno, RiverShark), the two split-track
 * Sheets in the middle (CloudFight, Portal), Rooftop last — mirroring
 * Josh's own physical-sheet sequence, where he arranges simple-first and
 * lands on Rooftop's "boss fight" as the finale (see shared/family.ts's
 * TeamworkTrackConfig doc comment for why Rooftop's own mechanic earns
 * that spot). Night Seven just repeats Rooftop rather than inventing a
 * new placeholder Sheet — Josh's own call, a stand-in until his own
 * seventh-Sheet designs for every Family exist. nightsPerWeek: 7 +
 * weeksPerSeason: 1 (both valid odd container sizes) means one Season is
 * one Week's own best-of-7 race through the rotation, same convention as
 * BATTLE_PRESET's own doc comment (early-stop applies here too — a
 * Season can close before all seven Nights play). Real phase durations
 * (not debug's fast ones) and autoStart false, same rationale as every
 * other preview preset here. */
export const TEAMWORK_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 1,
  sheets: [
    barricadeSheet(),
    cloudFightSheet(),
    infernoSheet(),
    riverSharkSheet(),
    portalSheet(),
    rooftopSheet(),
    rooftopSheet(),
  ],
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/** KingHuman — the first Sheet for the Trifecta Family. The humans have
 * merged into one giant TriKing (the uniform side: one icon, always the
 * same effect, 13 symbols spread over 8 cells); the demons field three
 * forces (the Trifecta side: Big Flyer, Axe, Spitter), fewer symbols but
 * with the Trifecta tile to grow into. See families/trifecta.ts for the
 * win math and families/kingHumanData.ts for the transcribed grid and the
 * nine targets each side has to lose. Style 'kinghuman' is on a
 * numbers-only view for now -- the real Sheet art is the next step. */
function kingHumanSheet(): Sheet {
  const config: TrifectaSheetConfig<KingHumanIcon> = {
    familyId: 'trifecta',
    arrangement: KINGHUMAN_ARRANGEMENT,
    trifectaSide: 'demons',
    elements: ['bigflyer', 'axe', 'spitter'],
    uniformIcon: 'triking',
    targets: KINGHUMAN_TARGETS,
  };
  return {
    id: 'kinghuman',
    familyId: 'trifecta',
    name: 'KingHuman',
    style: 'kinghuman',
    config,
  };
}

/**
 * Ambush: three humans holding off a swarm of nine demons. The first
 * Trifecta Sheet to put the humans on the Trifecta side -- they field
 * hammer/guns/shotgun, the swarm is the uniform force -- which needed
 * nothing but config, since trifectaSide was always a field rather than
 * an assumption.
 *
 * The humans are three characters at three health each (two wounds then a
 * KO) rather than nine separate things, which also needed no engine
 * change: see families/ambushData.ts for how that falls out of ordinary
 * targets plus tiers.
 */
function ambushSheet(): Sheet {
  const config: TrifectaSheetConfig<AmbushIcon> = {
    familyId: 'trifecta',
    arrangement: AMBUSH_ARRANGEMENT,
    trifectaSide: 'humans',
    elements: ['hammer', 'guns', 'shotgun'],
    uniformIcon: 'demonface',
    targets: AMBUSH_TARGETS,
  };
  return {
    id: 'ambush',
    familyId: 'trifecta',
    name: 'Ambush',
    style: 'ambush',
    config,
  };
}
/**
 * Bomb Squad: a fortified human position -- six wall segments, two
 * launchers, and the Holder with the bomb -- against three sizes of
 * demon. Back to KingHuman's arrangement of roles after Ambush reversed
 * them, which is the point: which side fields the variety is config.
 */
function bombSquadSheet(): Sheet {
  const config: TrifectaSheetConfig<BombSquadIcon> = {
    familyId: 'trifecta',
    arrangement: BOMBSQUAD_ARRANGEMENT,
    trifectaSide: 'demons',
    elements: ['small', 'medium', 'large'],
    uniformIcon: 'bomb',
    targets: BOMBSQUAD_TARGETS,
  };
  return {
    id: 'bombsquad',
    familyId: 'trifecta',
    name: 'Bomb Squad',
    style: 'bombsquad',
    config,
  };
}
/**
 * Tentacle Pit: the crewed USS Tripod against a beast fielding nine
 * tentacles. Humans hold the variety again (drill, claw, gun), as in
 * Ambush.
 */
function tentaclePitSheet(): Sheet {
  const config: TrifectaSheetConfig<TentaclePitIcon> = {
    familyId: 'trifecta',
    arrangement: TENTACLEPIT_ARRANGEMENT,
    trifectaSide: 'humans',
    elements: ['drill', 'claw', 'gun'],
    uniformIcon: 'demonface',
    targets: TENTACLEPIT_TARGETS,
  };
  return {
    id: 'tentaclepit',
    familyId: 'trifecta',
    name: 'Tentacle Pit',
    style: 'tentaclepit',
    config,
  };
}
/**
 * Demon King: three fighters -- archer, swordsman, forkman -- against a
 * four-armed King. The first Sheet where both sides are a few bodies with
 * several hit points each rather than nine separate things.
 */
function demonKingSheet(): Sheet {
  const config: TrifectaSheetConfig<DemonKingIcon> = {
    familyId: 'trifecta',
    arrangement: DEMONKING_ARRANGEMENT,
    trifectaSide: 'humans',
    elements: ['bow', 'fork', 'swords'],
    uniformIcon: 'demonface',
    targets: DEMONKING_TARGETS,
  };
  return {
    id: 'demonking',
    familyId: 'trifecta',
    name: 'Demon King',
    style: 'demonking',
    config,
  };
}

/**
 * Nightmare: three wizards holding a shield against screaming skulls,
 * floating hands and spiral-faced demons.
 */
function nightmareSheet(): Sheet {
  const config: TrifectaSheetConfig<NightmareIcon> = {
    familyId: 'trifecta',
    arrangement: NIGHTMARE_ARRANGEMENT,
    trifectaSide: 'demons',
    elements: ['demon', 'scream', 'hand'],
    uniformIcon: 'star',
    targets: NIGHTMARE_TARGETS,
  };
  return {
    id: 'nightmare',
    familyId: 'trifecta',
    name: 'Nightmare',
    style: 'nightmare',
    config,
  };
}

/**
 * Newest Sheet first, so a freshly reset channel demos whatever is being
 * reviewed rather than making you sit through the back catalogue -- the
 * rotation is a playlist, not a release order. Joshua's call. The Sheets
 * are named plainly rather than by Night for the same reason: which Night
 * a Sheet lands on is this array's job, so baking it into the name just
 * goes stale on the next reorder.
 */
export const TRIFECTA_SHEETS: Sheet[] = [
  nightmareSheet(),
  demonKingSheet(),
  kingHumanSheet(),
  ambushSheet(),
  bombSquadSheet(),
  tentaclePitSheet(),
];

/** A preview channel for the Trifecta Family, isolated from the other
 * channels while the Family is still being built out -- same rationale as
 * every other per-Sheet preview preset here. More Trifecta Sheet designs
 * exist, so this rotation grows the same way TEAMWORK_PRESET's did.
 *
 * Seven Nights for six Sheets. Best-of scoring needs an odd container
 * size (a strict majority has to exist), so an even Sheet count can never
 * divide evenly -- seven covers all six with one repeat, and it is where
 * this is heading anyway, since Joshua is building each Family out to
 * seven Sheets to match the best-of-seven week. The repeat falls on the
 * first entry, which is the newest Sheet, so the one under review is the
 * one that comes round twice. */
export const TRIFECTA_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 1,
  sheets: TRIFECTA_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

// Trifecta's own invariant: nine destroyable targets a side, on every
// Sheet. That's what makes the Night's win condition symmetric and
// tie-proof, so it's worth asserting at boot rather than trusting a
// hand-transcribed targets list to have come out the right length.
for (const sheet of TRIFECTA_SHEETS) {
  const config = sheet.config as TrifectaSheetConfig;
  for (const side of ['humans', 'demons'] as const) {
    if (config.targets[side].length !== TARGETS_PER_SIDE) {
      throw new Error(
        `Trifecta Sheet "${sheet.id}" gives ${side} ${config.targets[side].length} targets — every Sheet must give both sides exactly ${TARGETS_PER_SIDE}, see families/trifecta.ts`,
      );
    }
  }
}

/* ---------------------------------------------------------------------
 * Rock Paper Flipper -- the fourth Family
 * ------------------------------------------------------------------ */

/**
 * One Night of Rock Paper Flipper, built from Joshua's own printed
 * booklet (FlipperTemplate_RockPaperFlipper.pdf). Across its six Nights
 * he varies three things, which is exactly what this takes as arguments:
 * how Royalty resolves against Rock/Paper/Scissors, how much health
 * everyone has, and which team holds the left of the ring. The character
 * order rotates too, which is what the two offsets do.
 *
 * The booklet also carries a per-Night tiebreaker rule ("Best of 3 /
 * Reverse on Triple" and so on). Joshua's own read is that it is
 * overcomplicated, so every Sheet here uses the single-coin tiebreaker he
 * asked to start with -- a fifth slot in the coin row. A richer
 * tiebreaking stage would be a field here rather than a rewrite.
 */
function rpfSheet(options: {
  id: string;
  name: string;
  royaltyStrength: RoyaltyStrength;
  rpsHealth: number;
  royaltyHealth: number;
  leftSide: Side;
  humanOffset: number;
  demonOffset: number;
}): Sheet {
  const config: RpfSheetConfig = {
    familyId: 'rpf',
    leftSide: options.leftSide,
    lineup: rpfLineup(options.humanOffset, options.demonOffset),
    rpsHealth: options.rpsHealth,
    royaltyHealth: options.royaltyHealth,
    royaltyStrength: options.royaltyStrength,
  };
  return { id: options.id, familyId: 'rpf', name: options.name, style: 'rpf', config };
}

/** The booklet's own six Nights, in its own order -- the printed artifact
 * is the reference, and Joshua keeps finished sheets as a keepsake, so
 * the sequence is worth preserving rather than reordering. The two health
 * levels are his "game length" settings: 1/3 for the shorter first half,
 * 2/4 for the longer second. */
export const RPF_SHEETS: Sheet[] = [
  rpfSheet({ id: 'rpf-one', name: 'Princelings are Powerful', royaltyStrength: 'powerful', rpsHealth: 1, royaltyHealth: 3, leftSide: 'humans', humanOffset: 0, demonOffset: 0 }),
  rpfSheet({ id: 'rpf-two', name: 'Princelings are Vulnerable', royaltyStrength: 'vulnerable', rpsHealth: 1, royaltyHealth: 3, leftSide: 'demons', humanOffset: 1, demonOffset: 1 }),
  rpfSheet({ id: 'rpf-three', name: 'Princelings are Scrappy', royaltyStrength: 'scrappy', rpsHealth: 1, royaltyHealth: 3, leftSide: 'humans', humanOffset: 2, demonOffset: 2 }),
  rpfSheet({ id: 'rpf-four', name: 'Princelings are Powerful', royaltyStrength: 'powerful', rpsHealth: 2, royaltyHealth: 4, leftSide: 'demons', humanOffset: 3, demonOffset: 3 }),
  rpfSheet({ id: 'rpf-five', name: 'Princelings are Vulnerable', royaltyStrength: 'vulnerable', rpsHealth: 2, royaltyHealth: 4, leftSide: 'humans', humanOffset: 0, demonOffset: 2 }),
  rpfSheet({ id: 'rpf-six', name: 'Princelings are Scrappy', royaltyStrength: 'scrappy', rpsHealth: 2, royaltyHealth: 4, leftSide: 'demons', humanOffset: 1, demonOffset: 3 }),
];

/** A preview channel for Rock Paper Flipper, isolated while the Family is
 * built out -- the same role every other per-Family preview preset plays.
 * Seven Nights covers all six Sheets with one repeat, which is where
 * every Family is heading for the best-of-seven week. */
export const RPF_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 1,
  sheets: RPF_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/**
 * Every Rock Paper Flipper Sheet must field exactly one Rock, one Paper,
 * one Scissors and one Royalty per side. That is the Family's invariant
 * rather than this roster's: the resolution table has no answer for a
 * side with two Royalty or no Rock, and a Night whose Royalty is missing
 * can never end. Checked at module load, like the Trifecta target counts.
 */
for (const sheet of RPF_SHEETS) {
  const config = sheet.config as RpfSheetConfig;
  for (const side of ['humans', 'demons'] as const) {
    const counts = { rock: 0, paper: 0, scissors: 0, royalty: 0 };
    for (const fighter of config.lineup[side]) counts[fighter.type] += 1;
    const wrong = Object.entries(counts).filter(([, n]) => n !== 1);
    if (config.lineup[side].length !== 4 || wrong.length > 0) {
      throw new Error(
        `Rock Paper Flipper Sheet "${sheet.id}" gives ${side} ${JSON.stringify(counts)} — every side must field exactly one of each type, see families/rockPaperFlipper.ts`,
      );
    }
  }
}

/** Cage -- the first Sheet for the Creation Family. The humans are
 * building a cage (eight ring sections and four lock halves) around a
 * creature the demons are bringing to life (four tentacles and eight
 * shards of body). See families/creation.ts for the win math. */
function cageSheet(): Sheet {
  const config: CreationSheetConfig<CageIcon> = {
    familyId: 'creation',
    icons: { humans: 'lock', demons: 'lightning' },
    arrangement: CAGE_ARRANGEMENT,
    zones: CAGE_ZONES,
  };
  return {
    id: 'cage',
    familyId: 'creation',
    name: 'Cage',
    style: 'cage',
    config,
  };
}

/** FireShield -- the humans raise a shield of twelve panels against the
 * demons' fire: nine flames, three of them with a smaller flame burning
 * inside, twelve zones in all. */
function fireShieldSheet(): Sheet {
  const config: CreationSheetConfig<FireShieldIcon> = {
    familyId: 'creation',
    icons: { humans: 'shield', demons: 'fire' },
    arrangement: FIRESHIELD_ARRANGEMENT,
    zones: FIRESHIELD_ZONES,
  };
  return {
    id: 'fireshield',
    familyId: 'creation',
    name: 'FireShield',
    style: 'fireshield',
    config,
  };
}


/** House -- the humans nail a house together out of twelve beams while
 * a creature of twelve segments, the demons', winds through its rooms. */
function houseSheet(): Sheet {
  const config: CreationSheetConfig<HouseIcon> = {
    familyId: 'creation',
    icons: { humans: 'nail', demons: 'spring' },
    arrangement: HOUSE_ARRANGEMENT,
    zones: HOUSE_ZONES,
  };
  return {
    id: 'house',
    familyId: 'creation',
    name: 'House',
    style: 'house',
    config,
  };
}


/** Mech -- the humans build a machine of twelve parts to meet the three
 * tentacles, four segments each, the demons are pulling through a
 * portal. */
function mechSheet(): Sheet {
  const config: CreationSheetConfig<MechIcon> = {
    familyId: 'creation',
    icons: { humans: 'wrench', demons: 'tentacles' },
    arrangement: MECH_ARRANGEMENT,
    zones: MECH_ZONES,
  };
  return {
    id: 'mech',
    familyId: 'creation',
    name: 'Mech',
    style: 'mech',
    config,
  };
}

/** First Aid -- the humans wind twelve wraps of bandage around a wounded
 * man's arm and chest while twelve drops of blood are still in the air. */
function firstAidSheet(): Sheet {
  const config: CreationSheetConfig<FirstAidIcon> = {
    familyId: 'creation',
    icons: { humans: 'hand', demons: 'blood' },
    arrangement: FIRSTAID_ARRANGEMENT,
    zones: FIRSTAID_ZONES,
  };
  return {
    id: 'firstaid',
    familyId: 'creation',
    name: 'First Aid',
    style: 'firstaid',
    config,
  };
}

/** Family Magic -- a family of three casts a twelve-part spell, orbs to
 * bolts to burst to beam, into a mouth of six teeth closing on them. */
function familyMagicSheet(): Sheet {
  const config: CreationSheetConfig<FamilyMagicIcon> = {
    familyId: 'creation',
    icons: { humans: 'heart', demons: 'teeth' },
    arrangement: FAMILYMAGIC_ARRANGEMENT,
    zones: FAMILYMAGIC_ZONES,
  };
  return {
    id: 'familymagic',
    familyId: 'creation',
    name: 'Family Magic',
    style: 'familymagic',
    config,
  };
}


/** A playlist, newest first, for the same reason TRIFECTA_SHEETS is: a
 * freshly reset channel should demo whatever is under review. */
export const CREATION_SHEETS: Sheet[] = [familyMagicSheet(), firstAidSheet(), mechSheet(), houseSheet(), fireShieldSheet(), cageSheet()];

/** A preview channel for the Creation Family, isolated while the Family
 * is built out -- the role every other per-Family preview preset plays.
 * Seven Nights from the start, since that is where every Family is
 * heading; the Sheets there are so far take the Nights in turn. */
export const CREATION_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 1,
  sheets: CREATION_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

/**
 * Creation's invariants, checked at module load like the Trifecta target
 * counts. Twelve zones a side is what the win condition counts to. The
 * other two are what keep a transcribed grid honest: every pair holds one
 * cell for each side, so a round is never decided before its last flip,
 * and each side's eight cells are the Family's fixed spread of counts.
 */
for (const sheet of CREATION_SHEETS) {
  const config = sheet.config as CreationSheetConfig;
  const pairs = Object.entries(config.arrangement);
  if (pairs.length !== 8) {
    throw new Error(`Creation Sheet "${sheet.id}" has ${pairs.length} grid pairs — the grid always has 8`);
  }
  for (const [index, pair] of pairs) {
    if (pair.o.side === pair.x.side) {
      throw new Error(
        `Creation Sheet "${sheet.id}" gives both cells of pair ${index} to ${pair.o.side} — every pair must hold one cell for each side, or the round is decided before its last flip`,
      );
    }
  }
  for (const side of ['humans', 'demons'] as const) {
    if (config.zones[side].length !== ZONES_PER_SIDE) {
      throw new Error(
        `Creation Sheet "${sheet.id}" gives ${side} ${config.zones[side].length} zones — every Sheet must give both sides exactly ${ZONES_PER_SIDE}, see families/creation.ts`,
      );
    }
    const counts = pairs
      .flatMap(([, pair]) => [pair.o, pair.x])
      .filter((cell) => cell.side === side)
      .map((cell) => cell.count)
      .sort((a, b) => a - b);
    if (counts.join() !== CELL_COUNTS_PER_SIDE.join()) {
      throw new Error(
        `Creation Sheet "${sheet.id}" gives ${side} cells of ${counts.join(', ')} — every Sheet has ${CELL_COUNTS_PER_SIDE.join(', ')} a side, see families/creation.ts`,
      );
    }
  }
}

/** Arm Wrestle -- a king and a demon lock hands over a table, each side
 * grinding its bar forward while the big numbers wait behind locks. */
function armWrestleSheet(): Sheet {
  const config: FlashpointSheetConfig<ArmWrestleIcon> = {
    familyId: 'flashpoint',
    icons: { humans: 'humanhand', demons: 'demonhand' },
    barLength: ARMWRESTLE_BAR_LENGTH,
    arrangement: ARMWRESTLE_ARRANGEMENT,
    lockBoxes: ARMWRESTLE_LOCK_BOXES,
  };
  return {
    id: 'armwrestle',
    familyId: 'flashpoint',
    name: 'Arm Wrestle',
    style: 'armwrestle',
    config,
  };
}

/** Joust -- a knight with a lance and a demon with a mace charge each
 * other on rhinos. The knight is on the left, so the humans' bar is the
 * upper one. */
function joustSheet(): Sheet {
  const config: FlashpointSheetConfig<JoustIcon> = {
    familyId: 'flashpoint',
    icons: { humans: 'lance', demons: 'mace' },
    barLength: JOUST_BAR_LENGTH,
    arrangement: JOUST_ARRANGEMENT,
    lockBoxes: JOUST_LOCK_BOXES,
  };
  return {
    id: 'joust',
    familyId: 'flashpoint',
    name: 'Joust',
    style: 'joust',
    config,
  };
}

/** Truck Gunner -- a gunner on the back of a pickup opens up on a giant
 * demon. The truck is on the left, so the humans' bar is the upper one,
 * which is what leaving leftSide out means. */
function truckGunnerSheet(): Sheet {
  const config: FlashpointSheetConfig<TruckGunnerIcon> = {
    familyId: 'flashpoint',
    icons: { humans: 'gun', demons: 'demon' },
    barLength: TRUCKGUNNER_BAR_LENGTH,
    arrangement: TRUCKGUNNER_ARRANGEMENT,
    lockBoxes: TRUCKGUNNER_LOCK_BOXES,
  };
  return {
    id: 'truckgunner',
    familyId: 'flashpoint',
    name: 'Truck Gunner',
    style: 'truckgunner',
    config,
  };
}

/** Escape -- a pod with grabbing arms flies out of a giant demon's
 * closing mouth toward a portal. The humans' bar is the upper one, as on
 * Joshua's page, though here it is the demon's mouth that fills the left
 * of the scene. */
function escapeSheet(): Sheet {
  const config: FlashpointSheetConfig<EscapeIcon> = {
    familyId: 'flashpoint',
    icons: { humans: 'claw', demons: 'tooth' },
    barLength: ESCAPE_BAR_LENGTH,
    arrangement: ESCAPE_ARRANGEMENT,
    lockBoxes: ESCAPE_LOCK_BOXES,
  };
  return {
    id: 'escape',
    familyId: 'flashpoint',
    name: 'Escape',
    style: 'escape',
    config,
  };
}

/** Flood -- a crowned giant stands in front of a tower block and holds
 * back a flood of knife-waving demons. The giant is on the left, so the
 * humans' bar is the upper one. */
function floodSheet(): Sheet {
  const config: FlashpointSheetConfig<FloodIcon> = {
    familyId: 'flashpoint',
    icons: { humans: 'crown', demons: 'knife' },
    barLength: FLOOD_BAR_LENGTH,
    arrangement: FLOOD_ARRANGEMENT,
    lockBoxes: FLOOD_LOCK_BOXES,
  };
  return {
    id: 'flood',
    familyId: 'flashpoint',
    name: 'Flood',
    style: 'flood',
    config,
  };
}

/** A playlist, newest first, like the other Families'. */
export const FLASHPOINT_SHEETS: Sheet[] = [
  floodSheet(),
  escapeSheet(),
  truckGunnerSheet(),
  joustSheet(),
  armWrestleSheet(),
];

/** A preview channel for the Flashpoint Family, isolated while the
 * Family is built out -- the role every other per-Family preview preset
 * plays, and the same Season shape as Creation's. */
export const FLASHPOINT_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 1,
  sheets: FLASHPOINT_SHEETS,
  phaseDurationsMs: {
    standby: 0,
    season_launch: 3_000,
    season_overview: 2_000,
    flipping: PHASE_DURATIONS_MS.flipping,
    round_resolved: PHASE_DURATIONS_MS.round_resolved,
    night_won: PHASE_DURATIONS_MS.night_won,
    week_won: 2_000,
    season_won: 3_000,
  },
  autoStart: false,
};

// Flashpoint's invariants, checked at module load like Creation's.
for (const sheet of FLASHPOINT_SHEETS) assertFlashpointSheet(sheet.id, sheet.config as FlashpointSheetConfig);

/* ---------------------------------------------------------------------
 * Maze
 * ------------------------------------------------------------------ */

/** Firestorm -- three fires race through a forest towards the
 * firefighters, who are putting the fires out before they get there. The
 * demons run the maze and the humans mark the fires off. */
function firestormSheet(): Sheet {
  const config: MazeSheetConfig = {
    familyId: 'maze',
    target: FIRESTORM_TARGET,
    progress: {
      humans: { kind: 'marks', zones: FIRESTORM_MARKS },
      demons: { kind: 'maze' },
    },
  };
  return {
    id: 'firestorm',
    familyId: 'maze',
    name: 'Firestorm',
    style: 'firestorm',
    config,
  };
}

/** Magic Spiral's two paths are 43 steps each, so ten points of four and a
 * last one of three. */
const MAGIC_SPIRAL_TARGET = 11;

/** Magic Spiral -- a wizard and a demon race through one maze, from
 * opposite corners, to the spellbook in the middle. Both sides run it. */
function magicSpiralSheet(): Sheet {
  const config: MazeSheetConfig = {
    familyId: 'maze',
    target: MAGIC_SPIRAL_TARGET,
    progress: {
      humans: { kind: 'maze' },
      demons: { kind: 'maze' },
    },
  };
  return {
    id: 'magicspiral',
    familyId: 'maze',
    name: 'Magic Spiral',
    style: 'magicspiral',
    config,
  };
}

/** Prison Escape's paths are 41 steps for the humans and 43 for the demons.
 * Both come to eleven points, so the race is even; only the length of the
 * last stretch differs. */
const PRISON_ESCAPE_TARGET = 11;

/** Prison Escape -- one prisoner is out and runs for the gates by way of
 * three others still in their cells, while a jailer comes round the outside
 * to head them off. Both sides run the maze. */
function prisonEscapeSheet(): Sheet {
  const config: MazeSheetConfig = {
    familyId: 'maze',
    target: PRISON_ESCAPE_TARGET,
    progress: {
      humans: { kind: 'maze' },
      demons: { kind: 'maze' },
    },
  };
  return {
    id: 'prisonescape',
    familyId: 'maze',
    name: 'Prison Escape',
    style: 'prisonescape',
    config,
  };
}

/** Car Chase's two paths are 44 steps each, eleven points exactly. */
const CAR_CHASE_TARGET = 11;

/** Car Chase -- a driver and a pack of demons race to someone a demon has
 * hold of, and the driver runs down eight more on the way. Both sides run
 * the maze. */
function carChaseSheet(): Sheet {
  const config: MazeSheetConfig = {
    familyId: 'maze',
    target: CAR_CHASE_TARGET,
    progress: {
      humans: { kind: 'maze' },
      demons: { kind: 'maze' },
    },
  };
  return {
    id: 'carchase',
    familyId: 'maze',
    name: 'Car Chase',
    style: 'carchase',
    config,
  };
}

/** Claw Boss -- four fighters work through a maze past four claws to
 * reach the demon they belong to, who is picking the fighters off as they
 * come. The humans run the maze and the demons mark the fighters off:
 * Firestorm's arrangement, the other way round. */
function clawBossSheet(): Sheet {
  const config: MazeSheetConfig = {
    familyId: 'maze',
    target: CLAWBOSS_TARGET,
    progress: {
      humans: { kind: 'maze' },
      demons: { kind: 'marks', zones: CLAWBOSS_MARKS },
    },
  };
  return {
    id: 'clawboss',
    familyId: 'maze',
    name: 'Claw Boss',
    style: 'clawboss',
    config,
  };
}

/** A playlist, newest first, like the other Families'. */
export const MAZE_SHEETS: Sheet[] = [clawBossSheet(), carChaseSheet(), prisonEscapeSheet(), magicSpiralSheet(), firestormSheet()];

/** A preview channel for the Maze Family, the same shape as
 * Flashpoint's. */
export const MAZE_PRESET: ChannelPreset = {
  ...FLASHPOINT_PRESET,
  sheets: MAZE_SHEETS,
};

for (const sheet of MAZE_SHEETS) assertMazeSheet(sheet.id, sheet.config as MazeSheetConfig);

/* ---------------------------------------------------------------------
 * Incantation
 * ------------------------------------------------------------------ */

/** An Incantation Sheet is its art and nothing else: every one plays by
 * the same rules, with nothing to set. */
function incantationSheet(id: Sheet['style'], name: string): Sheet {
  return { id, familyId: 'incantation', name, style: id, config: { familyId: 'incantation' } };
}

/** A playlist, newest first, like the other Families'.
 *
 * War Speech is two leaders rallying their sides before a battle: the
 * crowd answering each is its six zones, a face at a time.
 *
 * Split Mind is one person of two minds: calm thoughts down the human
 * half, stormy ones down the demon half. */
export const INCANTATION_SHEETS: Sheet[] = [
  incantationSheet('warspeech', 'War Speech'),
  incantationSheet('splitmind', 'Split Mind'),
];

/** A preview channel for the Incantation Family, the same shape as
 * Flashpoint's. */
export const INCANTATION_PRESET: ChannelPreset = {
  ...FLASHPOINT_PRESET,
  sheets: INCANTATION_SHEETS,
};

/* ---------------------------------------------------------------------
 * Moshpit
 * ------------------------------------------------------------------ */

/**
 * A Moshpit Sheet, from what web/scripts/prep-moshpit-assets.mjs wrote
 * for it. `number` is the one Joshua's sheet editor gave it, which is all
 * the name a Sheet has until he gives it a better one.
 *
 * Every Sheet ends on its first knockout (Joshua's call, 2026-12-26), and
 * is drawn to be even at that: the count is the dial that was left alone.
 */
function moshpitSheet(number: number, entities: MoshpitEntity[], rooms: number[]): Sheet {
  const id = `moshpit-${number}`;
  const config: MoshpitSheetConfig = { familyId: 'moshpit', entities, rooms, knockoutsToLose: 1 };
  // Checked here, as the Sheet is built, like the other Families' are at
  // module load.
  assertMoshpitSheet(id, config);
  return { id, familyId: 'moshpit', name: `Moshpit ${number}`, style: 'moshpit', config };
}

/** Listed in the order the editor numbered them; the channel shuffles
 * them (see MOSHPIT_PRESET). Five are drawn on the tall board, with
 * fighters hanging over the top and bottom of the grid; 12 and 16 are
 * the grid alone, and 12 is the one with two rooms. */
export const MOSHPIT_SHEETS: Sheet[] = [
  moshpitSheet(8, MOSHPIT8_ENTITIES, MOSHPIT8_ROOMS),
  moshpitSheet(11, MOSHPIT11_ENTITIES, MOSHPIT11_ROOMS),
  moshpitSheet(12, MOSHPIT12_ENTITIES, MOSHPIT12_ROOMS),
  moshpitSheet(13, MOSHPIT13_ENTITIES, MOSHPIT13_ROOMS),
  moshpitSheet(14, MOSHPIT14_ENTITIES, MOSHPIT14_ROOMS),
  moshpitSheet(15, MOSHPIT15_ENTITIES, MOSHPIT15_ROOMS),
  moshpitSheet(16, MOSHPIT16_ENTITIES, MOSHPIT16_ROOMS),
];

/** A preview channel for the Moshpit Family, the same shape as
 * Flashpoint's, but played as a shuffled playlist (Joshua's call,
 * 2026-12-28): the Sheets are a pool that keeps growing, with no Night
 * any of them belongs to. */
export const MOSHPIT_PRESET: ChannelPreset = {
  ...FLASHPOINT_PRESET,
  sheets: MOSHPIT_SHEETS,
  shuffled: true,
};

/**
 * Every Sheet the main channel can draw: each Family's, bar Battle's.
 *
 * Battle was the stand-in while the real Families were built (Joshua,
 * 2026-12-29) and keeps its own preview channel. A Family joins here by
 * adding its list, once the website and the iPhone app can both draw it,
 * which is why Ascension is not in yet.
 *
 * The Teamwork Sheets are named one by one because TEAMWORK_PRESET lists
 * Rooftop twice to fill its Week, and a playlist goes by Sheet id.
 */
export const MAIN_SHEETS: Sheet[] = [
  ...BARRICADE_SHEETS,
  ...CLOUDFIGHT_SHEETS,
  ...INFERNO_SHEETS,
  ...RIVERSHARK_SHEETS,
  ...PORTAL_SHEETS,
  ...ROOFTOP_SHEETS,
  ...TRIFECTA_SHEETS,
  ...RPF_SHEETS,
  ...CREATION_SHEETS,
  ...FLASHPOINT_SHEETS,
  ...MAZE_SHEETS,
  ...INCANTATION_SHEETS,
  ...MOSHPIT_SHEETS,
];

/**
 * The real thing: what totaltossup.live plays, running continuously and
 * starting itself. The one channel that is meant to be always on, so a
 * streak or a swing in the all-time record can build overnight with
 * nobody clicking Start.
 *
 * Seven Nights a Week and seven Weeks a Season, each a best-of race (see
 * shared/src/scoring.ts). Every Night is drawn from all the Families'
 * Sheets as one shuffled playlist: each Sheet comes up once before any
 * comes up again, running on through Weeks and Seasons (see playlist.ts).
 * It goes by Sheet and not by Family, so a Family with more Sheets is
 * seen more often.
 *
 * Defined down here, below every Family's Sheets, because it needs them
 * all.
 */
export const PRODUCTION_PRESET: ChannelPreset = {
  nightsPerWeek: 7,
  weeksPerSeason: 7,
  sheets: MAIN_SHEETS,
  shuffled: true,
  phaseDurationsMs: PHASE_DURATIONS_MS,
  autoStart: true,
};

{
  const ids = MAIN_SHEETS.map((sheet) => sheet.id);
  const twice = ids.filter((id, index) => ids.indexOf(id) !== index);
  if (twice.length > 0) throw new Error(`MAIN_SHEETS lists ${twice.join(', ')} more than once; its playlist goes by Sheet id`);
}

// Validated once at module load (effectively "at boot", since this runs on
// first import) rather than per-DO-instance-construction — these are fixed
// constants, not something that varies at runtime.
for (const [name, preset] of Object.entries({
  PRODUCTION_PRESET,
  DEBUG_PRESET,
  BATTLE_PRESET,
  TEAMWORK_PRESET,
  CLOUDFIGHT_PRESET,
  INFERNO_PRESET,
  ROOFTOP_PRESET,
  RIVERSHARK_PRESET,
  PORTAL_PRESET,
  TRIFECTA_PRESET,
  RPF_PRESET,
  CREATION_PRESET,
  FLASHPOINT_PRESET,
  MAZE_PRESET,
  INCANTATION_PRESET,
  MOSHPIT_PRESET,
})) {
  if (!isValidContainerSize(preset.nightsPerWeek) || !isValidContainerSize(preset.weeksPerSeason)) {
    throw new Error(
      `${name} has an invalid container size (nightsPerWeek=${preset.nightsPerWeek}, weeksPerSeason=${preset.weeksPerSeason}) — both must satisfy isValidContainerSize (any positive odd N), see shared/src/scoring.ts`,
    );
  }
}

/**
 * Which preset a channel uses, decided purely by its id. No new persisted
 * state — this is re-derived the same way on every call, so it's always in
 * sync with whatever the current code defines, even for an already-running
 * channel.
 */
const PRESETS_BY_CHANNEL: Record<string, ChannelPreset> = {
  main: PRODUCTION_PRESET,
  debug: DEBUG_PRESET,
  battle: BATTLE_PRESET,
  teamwork: TEAMWORK_PRESET,
  cloudfight: CLOUDFIGHT_PRESET,
  inferno: INFERNO_PRESET,
  rooftop: ROOFTOP_PRESET,
  rivershark: RIVERSHARK_PRESET,
  portal: PORTAL_PRESET,
  trifecta: TRIFECTA_PRESET,
  rpf: RPF_PRESET,
  creation: CREATION_PRESET,
  flashpoint: FLASHPOINT_PRESET,
  maze: MAZE_PRESET,
  incantation: INCANTATION_PRESET,
  moshpit: MOSHPIT_PRESET,
};

export function presetFor(channelId: string): ChannelPreset {
  // Unknown ids still land on the production preset, unchanged: minting a
  // Durable Object is just addressing a name, so a typo in a URL has
  // always quietly produced a working best-of-7 channel rather than an
  // error, and nothing depends on that being tightened.
  return PRESETS_BY_CHANNEL[channelId] ?? PRODUCTION_PRESET;
}

/**
 * What a client can be offered, derived from the presets rather than
 * written down beside them.
 *
 * The reason this is derived: until now the only list of channel ids was
 * the if-chain inside presetFor, so anything that wanted to *show* the
 * channels — a picker on a phone, say — would have had to keep a second
 * copy. One of those two lists would eventually lose a Family, and the
 * symptom would be a channel that works perfectly and is simply invisible.
 *
 * Deliberately carries no live status. Saying whether each channel is
 * playing would mean waking all eleven Durable Objects on every request,
 * which is real cost for a list that is almost always read to pick one
 * name out of. The status of the channel a client actually connects to
 * arrives on its first snapshot, a moment later and for free.
 */
export interface ChannelListing {
  id: string;
  /** Every Family this channel's rotation draws on. Usually one; an array
   * because nothing in the Sheet type says it has to be. */
  familyIds: string[];
  /** Distinct visual styles in the rotation — what a renderer has to
   * know how to draw before this channel looks like anything. */
  styles: string[];
  nightsPerWeek: number;
  weeksPerSeason: number;
  /** false means the channel is asleep until someone posts /start, which
   * a client has to be able to offer or the channel looks broken. */
  autoStart: boolean;
}

export function channelDirectory(): ChannelListing[] {
  return Object.entries(PRESETS_BY_CHANNEL).map(([id, preset]) => ({
    id,
    familyIds: [...new Set(preset.sheets.map((sheet) => sheet.familyId))],
    styles: [...new Set(preset.sheets.map((sheet) => sheet.style))],
    nightsPerWeek: preset.nightsPerWeek,
    weeksPerSeason: preset.weeksPerSeason,
    autoStart: preset.autoStart,
  }));
}
