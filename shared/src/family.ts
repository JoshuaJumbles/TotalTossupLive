import type { ContainerScore, Side } from './scoring';

export type CoinFace = 'heads' | 'tails';

/** One coin flip. `face` and `winner` are null until the reveal moment
 * (phaseEndsAt of a 'flipping' phase) — the result is decided and logged
 * server-side immediately, but withheld from broadcast until then. */
export interface Flip {
  sequenceIndex: number;
  face: CoinFace | null;
  winner: Side | null;
}

/**
 * A Family is a rules engine identified by this id (implemented in code,
 * in the worker). A Sheet is a themed, data-driven configuration of a
 * Family — this is the base shape every Sheet's config extends.
 */
export interface SheetConfig {
  familyId: string;
}

/** The debug/practice Family: best-of-`roundSize` rounds (early stop at
 * `roundWinThreshold` flip-wins), race to `targetRoundPoints` round-wins
 * to take the Night. */
export interface BestOfSheetConfig extends SheetConfig {
  familyId: 'bestof';
  roundSize: number; // e.g. 5
  roundWinThreshold: number; // e.g. 3 (first to 3 of 5)
  targetRoundPoints: number; // e.g. 10
}

/** Barricade's own icon set -- knife (demons' action, no defense), medkit
 * (humans' action), planks (humans' defense). */
export type BarricadeIcon = 'knife' | 'medkit' | 'planks';

/** CloudFight's own icon set -- jetpack/bow (humans' action, split across
 * two lanes sharing one score -- see TeamworkTrackMarks' own doc
 * comment), snake (demons' action), skull (demons' defense). Roles are
 * flipped from Barricade's (humans have no defense here, demons do),
 * confirmed against the real Figma coordinates rather than assumed. */
export type CloudFightIcon = 'jetpack' | 'bow' | 'snake' | 'skull';

/** Inferno's own icon set -- fire (demons' action, no defense, same
 * shape as Barricade's knife), water (humans' action), shield (humans'
 * defense). A clean reskin of Barricade's exact asymmetric shape --
 * confirmed against the real Figma coordinates: fire appears in 8 of the
 * grid's 16 cells, water and shield each in 4, matching Barricade's own
 * 8:4:4 ratio exactly. */
export type InfernoIcon = 'fire' | 'water' | 'shield';

/** Rooftop's own icon set -- the finale Sheet, and the first genuinely
 * new shape: both sides have both tracks (spear/guns split -- same
 * "handoff" mechanic as CloudFight's own jetpack/bow -- and music for
 * humans' action/defense; blast and crystal for demons'). The grid's own
 * icon ratio is 1:1 between each side's action and defense (4 spear+guns,
 * 4 music, 4 blast, 4 crystal -- unlike every other Sheet's 2:1), which
 * is why both defense tracks here carry a fractional `pushValue` (see
 * TeamworkTrackConfig's own doc comment) rather than the default 1. */
export type RooftopIcon = 'spear' | 'guns' | 'music' | 'blast' | 'crystal';

/** RiverShark's own icon set -- shark (demons' action, no defense), gun
 * (humans' action), oar (humans' defense). Another clean reskin of
 * Barricade's exact asymmetric shape, same as Inferno -- confirmed
 * against the real Figma coordinates: shark appears in 8 of the grid's
 * 16 cells, gun and oar each in 4, matching the same 8:4:4 ratio. */
export type RiverSharkIcon = 'shark' | 'gun' | 'oar';

/** Portal's own icon set -- the last Teamwork Sheet, and CloudFight's
 * shape with the split side flipped: demons' own action is split across
 * bat+chain, sharing one score (the same "handoff" mechanic as
 * CloudFight's jetpack/bow, just on demons' side this time rather than
 * humans'), with no defense; humans have both, book as their own fixed
 * action track and ladder as their defense track. Confirmed against the
 * real Figma coordinates: bat and chain occupy the same 9 x-positions on
 * two separate rows (exactly CloudFight's own split-lane layout), and
 * each of the grid's 4 icons appears in exactly 4 of the 16 cells (bat+
 * chain combined = 8, book = 4, ladder = 4 -- the same 8:4:4 weighting
 * as every other Sheet, just split across two icons on the 8 side). */
export type PortalIcon = 'bat' | 'book' | 'chain' | 'ladder';

/**
 * The Teamwork Family: two humans working together against the demons --
 * still the same Humans v. Demons competitive shape every Family follows,
 * just a different flavor of it per Sheet (Barricade's own theme: one
 * tending wounds, one hammering the barricade shut). Every round is a
 * fixed 4-flip sequence that resolves to one grid cell (see
 * symbolGrid.ts's resolveGridCell) and therefore one icon; `arrangement`
 * says which icon sits on each of the grid's 8 pairs' O/X side.
 *
 * Each side (`humans`/`demons`) has a required `action` track and an
 * optional `defense` track -- "optional" is what makes this shape cover
 * every Sheet seen so far: Barricade and CloudFight are both the
 * asymmetric case where only one side has a `defense` (Barricade's
 * humans, via planks; CloudFight's demons, via skull), while a Sheet like
 * Rooftop (still ahead) gives *both* sides one. A side's own `action`
 * target isn't fixed, though -- it grows by however much value the
 * *other* side's `defense` track currently holds (see `pushValue` below),
 * so reaching your action target means outrunning whatever the opponent
 * has managed to build. A side wins the Night by either reaching its own
 * (possibly pushed-back) action target, or by fully building out its own
 * `defense` track -- which, being what's been doing the pushing, also
 * means the Night is over the moment it happens. See teamwork.ts's own
 * applyFlip for the actual arithmetic this drives.
 *
 * Each track can be fed by one or more grid icons -- most tracks checked
 * so far have exactly one, but a Sheet can split one track across several
 * icons sharing a single score while still drawing marks on separate
 * per-icon lanes (CloudFight's jetpack/bow "handoff" -- see
 * TeamworkNightState's own doc comment for how that's represented). */
export interface TeamworkTrackConfig<TIcon extends string> {
  icons: TIcon[];
  target: number;
  /** How much one mark on this track is worth when it pushes back the
   * *other* side's action target -- defaults to 1 (every mark is a full
   * point of pushback), only ever set below 1 on a defense track. Exists
   * for Rooftop (still ahead): its action:defense icon ratio is 1:1
   * rather than every other Sheet's 2:1, so defense would fill too fast
   * relative to its own shorter distance-to-win -- each mark there is
   * only worth 0.5, so two marks build one full "defended point," always
   * rounded down when computing pushback (see teamwork.ts's own
   * `pushback()`). A track's own win condition is unaffected by this --
   * see `defenseWinMarks()` for how a fractional pushValue changes how
   * many raw marks a defense track needs to win *by itself*, since
   * "half-built" doesn't round down the same way there. */
  pushValue?: number;
}

/** One side's own two tracks. `defense` is optional -- a side with none
 * simply never pushes the opponent's action target out, and can never
 * win by defense-completion; its `defense` marks in TeamworkSideState
 * just stay permanently empty. */
export interface TeamworkSideConfig<TIcon extends string> {
  action: TeamworkTrackConfig<TIcon>;
  defense?: TeamworkTrackConfig<TIcon>;
}

export interface TeamworkSheetConfig<TIcon extends string = string> extends SheetConfig {
  familyId: 'teamwork';
  arrangement: Record<number, { o: TIcon; x: TIcon }>;
  humans: TeamworkSideConfig<TIcon>;
  demons: TeamworkSideConfig<TIcon>;
}

/** One track's marks so far this Night, in order -- entry i is the icon
 * that claimed that track's (i+1)th slot. `.length` is the track's own
 * current count. For a track with only one possible icon every entry is
 * trivially the same value -- but keeping the shape uniform is what lets
 * one engine and one renderer handle both a single-icon track and a
 * multi-icon one (CloudFight's humans action track, split visually across
 * jetpack/bow lanes by which icon actually claimed each slot) with no
 * special-casing. */
export type TeamworkTrackMarks<TIcon extends string> = TIcon[];

/** One side's own marks so far -- `defense` is always a real (possibly
 * empty) array here even for a side whose SheetConfig has no `defense`
 * track at all, so the engine and renderer never need to null-check it. */
export interface TeamworkSideState<TIcon extends string> {
  action: TeamworkTrackMarks<TIcon>;
  defense: TeamworkTrackMarks<TIcon>;
}

/** currentRound.flips grows to exactly 4 per round (Teamwork's round size
 * isn't a tunable config knob like bestof's roundSize -- it's fixed by the
 * grid's own 4-bit address space). Both sides' tracks are cumulative
 * across the whole Night, same convention as BestOfNightState's
 * roundPoints. */
export interface TeamworkNightState<TIcon extends string = string> {
  familyId: 'teamwork';
  currentRound: { roundIndex: number; flips: Flip[] };
  humans: TeamworkSideState<TIcon>;
  demons: TeamworkSideState<TIcon>;
}

/** KingHuman's own icon set -- the first Trifecta Sheet. `triking` is the
 * humans' uniform giant (one icon whose cells always do the same thing);
 * bigflyer/axe/spitter are the demons' three forces, and are this Sheet's
 * `elements` -- the three that light up the Trifecta tile as each one
 * shows up in the action. */
export type KingHumanIcon = 'triking' | 'bigflyer' | 'axe' | 'spitter';

/** Ambush's icon set -- the second Trifecta Sheet, and the first to put
 * the humans on the Trifecta side. Three humans field hammer/guns/shotgun
 * as this Sheet's `elements`; `demonface` is the swarm's uniform symbol.
 * That the sides can swap roles with nothing but config is the point of
 * TrifectaSheetConfig.trifectaSide. */
export type AmbushIcon = 'demonface' | 'hammer' | 'guns' | 'shotgun';

/** Bomb Squad's icon set -- the third Trifecta Sheet, back to KingHuman's
 * arrangement of roles: the humans are the uniform force (one `bomb`
 * symbol) and the demons field the variety. small/medium/large are this
 * Sheet's `elements`, three sizes of demon rather than three different
 * creatures. */
export type BombSquadIcon = 'bomb' | 'small' | 'medium' | 'large';

/** Tentacle Pit's icon set -- the fourth Trifecta Sheet. The humans field
 * the variety again, as in Ambush: the USS Tripod's three tools
 * (drill/claw/gun) are this Sheet's `elements`, and `demonface` is the
 * tentacle beast's uniform symbol. */
export type TentaclePitIcon = 'demonface' | 'drill' | 'claw' | 'gun';

/** Demon King's icon set -- the fifth Trifecta Sheet. The humans field the
 * variety (bow/swords/fork, three fighters) against the King's uniform
 * `demonface`. */
export type DemonKingIcon = 'demonface' | 'bow' | 'swords' | 'fork';

/** Nightmare's icon set -- the sixth Trifecta Sheet. Three wizards behind
 * a shield (`star`, their uniform symbol) against a surreal onslaught:
 * screaming skulls, floating hands and spiral-faced demons are the
 * demons' three elements. */
export type NightmareIcon = 'star' | 'scream' | 'hand' | 'demon';

/**
 * The Trifecta Family: one side fields a uniform force whose symbol always
 * does the same thing, the other fields three distinct elements that start
 * weak and grow in power as each shows up. A round is the same fixed
 * 4-flip sequence resolving to one grid cell that the Teamwork Family
 * uses (see symbolGrid.ts's resolveGridCell) -- but a cell resolves to
 * *damage dealt to the other side's nine targets* rather than progress
 * along a track of one's own, which puts the marking closer to the bestof
 * Family's Battle Sheets, where a Night ends once one side's units are
 * all crossed off.
 *
 * Both sides always hold exactly nine targets (TARGETS_PER_SIDE in
 * families/trifecta.ts, asserted at config load), so the win condition is
 * symmetric and can't tie: damage only ever lands on one side per round,
 * and the first side to lose all nine loses the Night.
 */
export type TrifectaCell<TIcon extends string> =
  /** Deals one damage per symbol it holds (one or two on every Sheet so
   * far) and, on the Trifecta side, activates each element it names. */
  | { kind: 'symbols'; symbols: TIcon[] }
  /** The Trifecta tile: holds no symbols of its own and deals one damage
   * per element activated so far -- zero at the top of a Night, up to
   * three once all three have shown up. Two grid cells point at it, which
   * is the whole of what makes it a "double-wide" tile as far as the
   * engine is concerned; the grid's own 4-flip addressing is untouched.
   * Those two cells are always the X cell of one pair and the O cell of
   * the next, straddling the board's centre line, so each of those pairs
   * still keeps its other cell for the uniform side and the final flip
   * stays a real 50/50 (Joshua's own placement rule). */
  | { kind: 'trifecta' };

/**
 * One of a side's nine destroyable targets. The two sides order their
 * targets by different rules, and both are deliberately just data here --
 * the engine reads them rather than hardcoding either scheme:
 *
 * - The uniform side's targets carry a `tier`: lower tiers go first, so
 *   KingHuman's TriKing loses limbs before the torso space holding its
 *   human operators.
 * - The Trifecta side's targets carry an `element`: its nine are three
 *   groups of three, one per element, which is what will let a hit prefer
 *   the element it was actually scored against (an Axe pair losing to the
 *   TriKing takes an Axe demon off the board).
 *
 * Both fields are optional so a Sheet supplies only what its own side
 * needs; a target with neither is simply "next in config order."
 */
export interface TrifectaTarget<TIcon extends string> {
  tier?: number;
  element?: TIcon;
}

export interface TrifectaSheetConfig<TIcon extends string = string> extends SheetConfig {
  familyId: 'trifecta';
  arrangement: Record<number, { o: TrifectaCell<TIcon>; x: TrifectaCell<TIcon> }>;
  /** Which side fields the three-element force and owns the Trifecta tile;
   * the other side is the uniform one. Either side can take either role --
   * KingHuman happens to put the demons on the Trifecta side. */
  trifectaSide: Side;
  /** The Trifecta side's three elements, in the order the tile draws them. */
  elements: [TIcon, TIcon, TIcon];
  /** The uniform side's single icon. */
  uniformIcon: TIcon;
  /** Exactly nine per side -- losing all nine loses the Night. */
  targets: Record<Side, TrifectaTarget<TIcon>[]>;
}

/** currentRound.flips grows to exactly 4 per round, the same grid-driven
 * round size Teamwork uses. `destroyed` holds target indices (into the
 * matching config.targets array) in the order they were actually
 * destroyed rather than a bare count: a single round can destroy up to
 * three at once, and keeping the order is what lets a renderer animate
 * just this round's marks in sequence (`destroyed[side].slice(-n)`) and
 * what will let a hit choose *which* target it takes rather than always
 * the next one in line. */
export interface TrifectaNightState<TIcon extends string = string> {
  familyId: 'trifecta';
  currentRound: { roundIndex: number; flips: Flip[] };
  destroyed: Record<Side, number[]>;
  /** Which of the Trifecta side's elements have shown up so far, in the
   * order they first did. Its length is the tile's current damage. */
  activated: TIcon[];
  /** The order each side's own targets fall in, drawn once when the Night
   * begins: target indices grouped by tier (lowest first), shuffled
   * within each tier. That's what makes it "limbs before the torso, but
   * not always the same limb first" -- Joshua's own ask for priority
   * between sets with randomness still inside them. Fixed for the whole
   * Night rather than rolled per hit, so the engine stays a pure function
   * of its inputs (the shuffle itself comes from the coordinator; see
   * families/types.ts's Shuffle). A hit can still depart from this order
   * when it has a thematic reason to -- see trifecta.ts's chooseTargets. */
  crossOrder: Record<Side, number[]>;
  /** What the round that just closed actually did -- which side took the
   * damage and exactly which of its targets went, in the order they
   * should be drawn. Broadcast rather than left for the client to work
   * out by diffing snapshots, which would break on a reconnect mid-pause.
   * Null while a round is still in progress (startNextRound clears it),
   * and `targets` is empty for a round that dealt no damage at all -- the
   * unlit Trifecta tile's quiet beat. */
  lastRound: { side: Side; targets: number[] } | null;
}

/* ---------------------------------------------------------------------
 * Creation
 * ------------------------------------------------------------------ */

/** Cage's two grid symbols -- the first Creation Sheet. The humans are
 * building a cage (`lock`) around a creature the demons are bringing to
 * life (`lightning`). */
export type CageIcon = 'lock' | 'lightning';

/** FireShield's two grid symbols. The humans are raising a shield over
 * themselves, panel by panel (`shield`), against the fire the demons are
 * raining down on it (`fire`). */
export type FireShieldIcon = 'shield' | 'fire';

/** House's two grid symbols. The humans are nailing a house together,
 * beam by beam (`nail`), while a creature the demons have let loose
 * winds through its rooms, segment by segment (`spring`). */
export type HouseIcon = 'nail' | 'spring';

/** Mech's two grid symbols. The humans are building a machine, plate by
 * plate (`wrench`), to meet what the demons are pulling through a portal,
 * segment by segment (`tentacles`). */
export type MechIcon = 'wrench' | 'tentacles';

/** First Aid's two grid symbols. The humans are bandaging a wounded man,
 * wrap by wrap (`hand`), while the demons' side of it keeps flying, drop
 * by drop (`blood`). */
export type FirstAidIcon = 'hand' | 'blood';

/** Family Magic's two grid symbols. A family of three is casting a spell
 * together, piece by piece (`heart`), into a mouth the demons are
 * closing on them, tooth by tooth (`teeth`). */
export type FamilyMagicIcon = 'heart' | 'teeth';

/** One grid cell on a Creation Sheet: some number of copies of one side's
 * symbol, and that count is how many of its own zones that side fills in.
 * One to three on every Sheet. */
export interface CreationCell {
  side: Side;
  count: number;
}

/** One of a side's twelve zones. `tier` is the Family's "growing" theme
 * as data: lower tiers are filled first, so a creature can grow outward
 * from its core or a machine be built from the ground up, with the order
 * inside a tier still drawn fresh each Night. A zone with no tier is in
 * the first one. */
export interface CreationZone {
  tier?: number;
}

/**
 * The Creation Family: each side has a shape of its own and races to fill
 * it in. Which shape is whose is told by the drawing rather than by any
 * rule -- on Cage, the humans' cage against the demons' creature.
 *
 * A round is the same fixed 4-flip sequence resolving to one grid cell
 * that Teamwork and Trifecta use (see symbolGrid.ts's resolveGridCell).
 * The cell holds one to three copies of one side's symbol, and that side
 * fills that many of its own zones. This is the one Family where a side
 * marks its OWN half of the Sheet -- everywhere else a mark is damage
 * dealt to the opponent -- so the ink is the filler's colour, not the
 * other side's.
 *
 * Every Sheet gives each side exactly twelve zones (ZONES_PER_SIDE in
 * families/creation.ts, asserted at config load) and the same spread of
 * cells: one triple, three doubles and four singles a side. The first
 * side to fill all twelve wins the Night, and a cell worth more than a
 * side has left simply finishes the shape.
 */
export interface CreationSheetConfig<TIcon extends string = string> extends SheetConfig {
  familyId: 'creation';
  /** Each side's one symbol. */
  icons: Record<Side, TIcon>;
  arrangement: Record<number, { o: CreationCell; x: CreationCell }>;
  /** Exactly twelve per side, index-aligned with the Sheet's fill art. */
  zones: Record<Side, CreationZone[]>;
}

/** `filled` holds zone indices (into the matching config.zones array) in
 * the order they were actually filled, for the same reason Trifecta's
 * `destroyed` does: a round can fill up to three, and the order is what
 * lets a renderer draw just this round's in sequence. */
export interface CreationNightState {
  familyId: 'creation';
  currentRound: { roundIndex: number; flips: Flip[] };
  filled: Record<Side, number[]>;
  /** The order each side's zones get filled in, drawn once when the Night
   * begins: grouped by tier, lowest first, shuffled within each. Fixed
   * for the Night so the engine stays a pure function of its inputs. */
  fillOrder: Record<Side, number[]>;
  /** What the round that just closed did: which side filled, and exactly
   * which of its zones, in the order they should be drawn. Null while a
   * round is in progress. Every Creation cell fills at least one zone, so
   * unlike Trifecta's this is never an empty round. */
  lastRound: { side: Side; zones: number[] } | null;
}

/* ---------------------------------------------------------------------
 * Flashpoint
 * ------------------------------------------------------------------ */

/** Arm Wrestle's two grid symbols: the humans' open hand and the demons'
 * burning one, named as Joshua's exports are. */
export type ArmWrestleIcon = 'humanhand' | 'demonhand';

/** Joust's two grid symbols: the knight's lance and the demon's mace. */
export type JoustIcon = 'lance' | 'mace';

/** Truck Gunner's two grid symbols: the truck's gun and the demon's head. */
export type TruckGunnerIcon = 'gun' | 'demon';

/** Escape's two grid symbols: the pod's claw and the demon's tooth. */
export type EscapeIcon = 'claw' | 'tooth';

/** Flood's two grid symbols: the giant's crown and the demons' knife. */
export type FloodIcon = 'crown' | 'knife';

/** One grid cell on a Flashpoint Sheet: a number and the side it belongs
 * to. That side marks that many spaces on its own bar. */
export interface FlashpointCell {
  side: Side;
  value: number;
}

/** Where a cell sits in the grid: its pair, and which half of the pair. */
export interface FlashpointCellRef {
  pairIndex: number;
  half: 'o' | 'x';
}

/** A lock box: two cells of one side, one above the other, behind a
 * single lock. */
export interface FlashpointLockBox {
  cells: [FlashpointCellRef, FlashpointCellRef];
}

/**
 * The Flashpoint Family: each side has a bar and races to fill it.
 *
 * A round is the same fixed 4-flip sequence resolving to one grid cell
 * that Teamwork, Trifecta and Creation use (see symbolGrid.ts's
 * resolveGridCell). The cell holds a number and belongs to one side,
 * and that side marks that many spaces on its own bar. The first side
 * to fill its bar wins the Night, and a number bigger than the spaces a
 * side has left simply finishes it. The two bars are separate races --
 * nothing one side does pushes the other back.
 *
 * What makes the Family is the lock boxes. Some cells sit two to a box
 * behind a lock, and they are worth far more than the open ones. The
 * first round to land on either cell of a locked box crosses off its
 * lock and does nothing else; from then on both of its cells play like
 * any other. Joshua's theme for it is a slow grind against a power
 * move: opening a box is charging up, and it swings what the board is
 * worth to a side.
 */
export interface FlashpointSheetConfig<TIcon extends string = string> extends SheetConfig {
  familyId: 'flashpoint';
  /** Each side's one symbol. */
  icons: Record<Side, TIcon>;
  /** How many spaces each side's bar has. Data rather than a constant:
   * the bar is drawn by the clients, not baked into the art, so its
   * length is the one dial for how long a Night runs. */
  barLength: number;
  /** Which side is on the left of the scene. Its bar is the upper one,
   * counting from the left; the other side's is the lower, counting
   * from the right -- so each bar starts under its own fighter. Left out
   * means the humans, which is how every Sheet so far is drawn (Joust's
   * first panel had the demon there; its second swapped them). Layout
   * rather than rules, but broadcast so every client lays the bars out alike. */
  leftSide?: Side;
  arrangement: Record<number, { o: FlashpointCell; x: FlashpointCell }>;
  lockBoxes: FlashpointLockBox[];
}

export interface FlashpointNightState {
  familyId: 'flashpoint';
  currentRound: { roundIndex: number; flips: Flip[] };
  /** How many spaces of its bar each side has marked. */
  marked: Record<Side, number>;
  /** Indexes into config.lockBoxes, in the order they were opened. */
  unlocked: number[];
  /** What the round that just closed did, for the pause to draw. Either
   * it opened a box (`unlocked` is that box's index and `spaces` is
   * empty) or it marked the bar (`unlocked` is null and `spaces` holds
   * the 0-based spaces just marked, in order). Null while a round is in
   * progress. */
  lastRound: { side: Side; unlocked: number | null; spaces: number[] } | null;
}

/* ---------------------------------------------------------------------
 * Maze
 * ------------------------------------------------------------------ */

/**
 * How one side's points are drawn on a Maze Sheet.
 *
 * `maze`: the side walks a path with no forks to its End. The route is
 * art, not rules -- each client turns points into steps along it -- so
 * nothing about it is here.
 *
 * `marks`: the side crosses the other's characters off, one mark per
 * point. `zones` has exactly `target` entries, index-aligned with the
 * Sheet's mark art, and works like Creation's: lower tiers first,
 * shuffled within a tier.
 */
export type MazeProgress = { kind: 'maze' } | { kind: 'marks'; zones: CreationZone[] };

/**
 * The Maze Family: a race to `target` points, with no grid. Each round is
 * a best of five worth one to three points (see maze.ts's
 * resolveMazeRound). Either both sides run the maze, or one runs it and
 * the other marks its characters off -- which side does which is up to
 * the Sheet.
 */
export interface MazeSheetConfig extends SheetConfig {
  familyId: 'maze';
  /** Points either side needs. Per Sheet, because it is however many its
   * maze takes to finish, and mazes are drawn to fill the page rather
   * than to a length. One number for both sides, so every Sheet is even. */
  target: number;
  progress: Record<Side, MazeProgress>;
}

export interface MazeNightState {
  familyId: 'maze';
  /** Three to six flips a round: up to five, and a bonus. */
  currentRound: { roundIndex: number; flips: Flip[] };
  points: Record<Side, number>;
  /** The order a `marks` side's zones are crossed off in, drawn once when
   * the Night begins. Its first `points` entries are the ones done.
   * Empty for a side in the maze. */
  markOrder: Record<Side, number[]>;
  /** What the round that just closed did, for the pause to draw: which
   * side moved, the points it had before, and how many it gained -- never
   * past the target. Null while a round is in progress. */
  lastRound: { side: Side; from: number; gained: number } | null;
}

/* ---------------------------------------------------------------------
 * Incantation
 * ------------------------------------------------------------------ */

/**
 * The Incantation Family: each side fills in six large zones of its own
 * with something said, sung or thought, and the first to finish wins. No
 * grid. Each round is a best of three pairs of flips worth one zone (see
 * incantation.ts's resolveIncantationRound).
 *
 * Nothing varies between Sheets but the art, so there is nothing here to
 * set. What a zone looks like, and which comes first, is the art's.
 */
export interface IncantationSheetConfig extends SheetConfig {
  familyId: 'incantation';
}

export interface IncantationNightState {
  familyId: 'incantation';
  /** Four or six flips a round, read two at a time. */
  currentRound: { roundIndex: number; flips: Flip[] };
  /** How many of its zones each side has filled. They fill in the order
   * the Sheet's art numbers them, so a count is all there is to know. */
  filled: Record<Side, number>;
  /** What the round that just closed did, for the pause to draw: who won
   * it, and which of their zones it filled, counting from 0. Null while a
   * round is in progress. */
  lastRound: { side: Side; zone: number } | null;
}

/* ---------------------------------------------------------------------
 * Moshpit
 * ------------------------------------------------------------------ */

/** One fighter on a Moshpit Sheet. */
export interface MoshpitEntity {
  /** What Joshua's sheet editor calls it: the Hammer, the Behemoth. */
  name: string;
  side: Side;
  /** How many marks it makes when the flips land on it. */
  strength: number;
  /** The grid cells it stands on (see moshpit.ts's moshpitCell for how
   * they are numbered): one for most, four for a giant. Each of its cells
   * is hit and knocked out by itself, and it attacks at its full strength
   * from any of them that is still standing. */
  cells: number[];
  /** Squares of it that hang over the edge of the grid, on a Sheet drawn
   * with room round it: by row and column as the grid counts them, so a
   * row of -1 is just below the bottom row and 4 just above the top.
   * They are hit and knocked out like its cells, in the same room, but
   * no flips land there. Left out when it stands wholly on the grid. */
  overhang?: { row: number; column: number }[];
}

/**
 * The Moshpit Family: both sides share one four by four grid, and the
 * flips pick who swings.
 *
 * A round is four flips landing on one cell (see moshpit.ts's
 * moshpitCell). Whoever stands there attacks: it makes as many marks as
 * its strength on the other side's squares in the same room. A square is
 * a cell, or a part of a big fighter that hangs over the grid's edge
 * (see moshpit.ts's moshpitSquares). It takes two wounds and is knocked
 * out by the third mark, but nobody in a room is knocked out until every
 * one of that side's squares there has both its wounds; then they go
 * weakest first. A knocked-out cell still gets landed on, and then it is
 * a one-mark attack for the other side.
 *
 * A side loses the Night when `knockoutsToLose` of its squares are out.
 */
export interface MoshpitSheetConfig extends SheetConfig {
  familyId: 'moshpit';
  /** Every fighter on the Sheet. Between them they cover all sixteen
   * cells, each once. */
  entities: MoshpitEntity[];
  /** The room each of the sixteen cells is in, by cell number. Rooms are
   * numbered from 0, and a Sheet with no walls is one room. */
  rooms: number[];
  /** Knocked-out squares that lose a side the Night. 1 makes the first
   * knockout the end of it. */
  knockoutsToLose: number;
}

/** One mark of an attack. */
export interface MoshpitMark {
  /** The square it landed on, as moshpitSquares numbers them. */
  square: number;
  /** Which of that square's marks it is: 1 or 2 for a wound, 3 for the
   * knockout. */
  wound: number;
}

export interface MoshpitNightState {
  familyId: 'moshpit';
  /** Four flips a round. */
  currentRound: { roundIndex: number; flips: Flip[] };
  /** Marks on each square, as moshpitSquares numbers them (the sixteen
   * cells first): 0 to 2 wounds, or 3 for knocked out. */
  wounds: number[];
  /** A rank for each square, drawn once when the Night begins, that settles
   * who is hit first when the rules have no preference. Fixed for the
   * Night so the engine stays a pure function of its inputs. */
  tieBreak: number[];
  /** What the round that just closed did, for the pause to draw: the
   * cell the flips landed on, the side that attacked, how strong the
   * attack was and the marks it made, in order. The attacker is the
   * landed cell's own side unless that cell was knocked out, when it is
   * the other side's and worth 1. `marks` can be shorter than `strength`:
   * an attack stops when it wins the Night. Null while a round is in
   * progress. */
  lastRound: { cell: number; side: Side; strength: number; marks: MoshpitMark[] } | null;
}

/* ---------------------------------------------------------------------
 * Ascension
 * ------------------------------------------------------------------ */

/**
 * One panel of an Ascension Sheet, and where the flips lead from it.
 *
 * A fork is left on a pair of flips, read as a height: two heads take its
 * `high` edge, two tails its `low`, one of each its `mid`. A tie is left
 * on one flip, heads for `high`. A result ends the round: `points` for
 * `side`. Edges name the panel they lead to.
 */
export type AscensionNode =
  | { kind: 'fork'; high: string; mid: string; low: string }
  | { kind: 'tie'; high: string; low: string }
  | { kind: 'result'; side: Side; points: number };

/**
 * The Ascension Family: one traveller crosses a scene drawn as panels
 * joined by arrows, and where they end up scores.
 *
 * A round starts on the `start` panel and follows the flips from panel to
 * panel (see ascension.ts's walkAscension) until it reaches a result. On
 * every Sheet that is two pairs of flips, and a fifth flip when the second
 * pair lands on a tie.
 *
 * Each side has a bar of icons. A result worth N to one side crosses N off
 * the other side's bar, and a side with none left has lost the Night.
 */
export interface AscensionSheetConfig extends SheetConfig {
  familyId: 'ascension';
  /** Every panel, by a name the Sheet's art and marks share. */
  nodes: Record<string, AscensionNode>;
  /** The panel every round starts on. */
  start: string;
  /** How many icons each side's bar starts with. */
  icons: Record<Side, number>;
}

export interface AscensionNightState {
  familyId: 'ascension';
  /** Four or five flips a round. */
  currentRound: { roundIndex: number; flips: Flip[] };
  /** How many of its own icons each side has had crossed off. */
  crossed: Record<Side, number>;
  /** What the round that just closed did, for the pause to draw: the
   * panels the traveller crossed, start first and result last; the side
   * that scored and what the result is worth; and the other side's bar,
   * as how many icons were already crossed off it (`from`) and how many
   * this round crossed (`marks`). `marks` is less than `points` when the
   * bar ran out first. Null while a round is in progress. */
  lastRound: { route: string[]; side: Side; points: number; from: number; marks: number } | null;
}

/** Which screen component renders a Night playing this Sheet. 'simple' is
 * the plain numeric debug view; 'battle' is the unit-grid + coin-row
 * visual; 'barricade', 'cloudfight', 'inferno', 'rooftop', 'rivershark',
 * and 'portal' are Teamwork's own Sheets -- all six now planned are
 * built -- sharing both the same engine and the same generic screen
 * component (TeamworkNightSheetScreen, driven by a per-Sheet `art` data
 * bundle) -- this is the dispatch key, not the theme/art itself.
 * 'kinghuman' is the Trifecta Family's own first Sheet, currently on a
 * numbers-only view until its art lands. More styles arrive as more
 * visually-distinct Sheets do. 'moshpit' is every Moshpit Sheet: they
 * share one screen and differ only in a drawing, which a client picks by
 * the Sheet's id rather than by a style each. */
export type SheetStyle =
  | 'simple'
  | 'battle'
  | 'barricade'
  | 'cloudfight'
  | 'inferno'
  | 'rooftop'
  | 'rivershark'
  | 'portal'
  | 'kinghuman'
  | 'ambush'
  | 'bombsquad'
  | 'tentaclepit'
  | 'demonking'
  | 'nightmare'
  | 'rpf'
  | 'cage'
  | 'fireshield'
  | 'house'
  | 'mech'
  | 'firstaid'
  | 'familymagic'
  | 'armwrestle'
  | 'joust'
  | 'truckgunner'
  | 'escape'
  | 'flood'
  | 'firestorm'
  | 'magicspiral'
  | 'prisonescape'
  | 'carchase'
  | 'clawboss'
  | 'splitmind'
  | 'warspeech'
  | 'moshpit';

export interface Sheet {
  id: string;
  familyId: string;
  name: string;
  style: SheetStyle;
  config: SheetConfig;
}

/** One best-of-`roundSize` round in progress: flips resolved so far this
 * round (fully revealed, permanent record) and the running flip-win tally. */
export interface BestOfRoundState {
  roundIndex: number;
  flips: Flip[];
  flipWins: ContainerScore;
}

export interface BestOfNightState {
  familyId: 'bestof';
  roundPoints: ContainerScore; // race-to-target round-wins
  currentRound: BestOfRoundState;
  completedRounds: number;
}

/** Union of all Family-specific Night states carried on ChannelSnapshot. */
export type NightState =
  | BestOfNightState
  | TeamworkNightState
  | TrifectaNightState
  | RpfNightState
  | CreationNightState
  | FlashpointNightState
  | MazeNightState
  | IncantationNightState
  | MoshpitNightState
  | AscensionNightState;

/* ---------------------------------------------------------------------
 * Rock Paper Flipper
 * ------------------------------------------------------------------ */

/** What a fighter plays. `royalty` is the Princeling -- more health, and
 * the only one whose death ends the Night. */
export type RpfType = 'rock' | 'paper' | 'scissors' | 'royalty';

/**
 * How Royalty resolves against Rock/Paper/Scissors, which Joshua varies
 * per Sheet to shift the balance across a booklet: `powerful` beats all
 * three, `vulnerable` loses to all three, `scrappy` always ties (and so
 * always goes to a tiebreaker). Royalty against Royalty is a tie however
 * this is set.
 */
export type RoyaltyStrength = 'powerful' | 'vulnerable' | 'scrappy';

export interface RpfCharacter {
  /** Printed around the ring, as on the physical sheet. */
  name: string;
  type: RpfType;
  /** Key into the Sheet's own art bundle -- the drawing is art, the type
   * is rules, so they stay separate. */
  art: string;
}

/**
 * Rock Paper Flipper: two sides of four fighters -- one Rock, one Paper,
 * one Scissors, one Royalty -- facing each other around a ring. Four coin
 * flips pick one fighter from each side, and the matchup is resolved by
 * ordinary Rock/Paper/Scissors with Royalty as a wildcard whose strength
 * is set per Sheet. Exactly one damage lands every round, and the Night
 * ends when a Royalty's last health is marked off.
 */
export interface RpfSheetConfig extends SheetConfig {
  familyId: 'rpf';
  /** Which team holds the left half of the ring. Joshua swaps this
   * between Sheets, so it's config rather than a fixed convention. */
  leftSide: Side;
  /** Four fighters per side, index 0 at the BOTTOM of the arc running up
   * to 3 at the top -- the order the flips address them in. */
  lineup: Record<Side, RpfCharacter[]>;
  /** Health for the three Rock/Paper/Scissors fighters, and for Royalty.
   * Joshua's two booklet lengths are 1/3 and 2/4. */
  rpsHealth: number;
  royaltyHealth: number;
  royaltyStrength: RoyaltyStrength;
}

/** One resolved matchup -- who the flips picked, who struck, and where it
 * landed. Kept for every round of the Night, because the sequence of
 * these IS the map of the action the physical sheet builds up by hand. */
export interface RpfBout {
  /** Lineup index each side's flips selected. */
  picked: Record<Side, number>;
  /** The side that dealt the damage. */
  attacker: Side;
  /** Lineup index that actually took it. Usually the defender's picked
   * fighter, but a weak-spot hit lands on their Royalty instead. */
  defenderIndex: number;
  /** True when the defending side's picked fighter was already KO, so the
   * blow went through the hole in their line straight to Royalty. */
  weakSpot: boolean;
  /** True when a fifth flip was needed to break a tie. */
  tiebreak: boolean;
}

export interface RpfNightState {
  familyId: 'rpf';
  currentRound: { roundIndex: number; flips: Flip[] };
  /** Damage taken by each fighter, index-aligned with config.lineup. */
  damage: Record<Side, number[]>;
  /** Every bout so far, oldest first. */
  history: RpfBout[];
  /** The bout that just landed, for the pause to animate. Cleared when
   * the next round begins. */
  lastRound: RpfBout | null;
}
