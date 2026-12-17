import type { CoinFace, IncantationNightState, IncantationSheetConfig } from '@total-tossup-live/shared';
import { INCANTATION_ZONES, resolveIncantationRound } from '@total-tossup-live/shared';
import type { FamilyEngine } from './types';

/** A round's one marking gets five seconds rather than the usual three: it
 * fills a zone much bigger than other Families' marks, and watching it
 * drawn is most of what a Night of this has to show. */
const PAUSE_SCALE = 5 / 3;

/**
 * The Incantation Family -- one engine for every Sheet where each side
 * fills in its own large zones with something said, sung or thought.
 *
 * Every round is a best of three pairs of flips (see shared/incantation.ts)
 * and fills exactly one zone, so the first side to six wins. A pair matches
 * half the time, so every Sheet is exactly even.
 */
export const incantationEngine: FamilyEngine<IncantationNightState, IncantationSheetConfig> = {
  initNight() {
    return {
      familyId: 'incantation',
      currentRound: { roundIndex: 0, flips: [] },
      filled: { humans: 0, demons: 0 },
      lastRound: null,
    };
  },

  applyFlip(state, _config, face) {
    // Not meaningful here: only a pair has a winner, and neither face is
    // anyone's. The same placeholder the grid Families use.
    const flipWinner = face === 'heads' ? 'humans' : 'demons';
    const sequenceIndex = state.currentRound.flips.length;
    const flips = [...state.currentRound.flips, { sequenceIndex, face, winner: flipWinner } as const];
    const currentRound = { ...state.currentRound, flips };

    const { winner } = resolveIncantationRound(flips.map((flip) => flip.face as CoinFace));
    if (!winner) {
      return {
        state: { ...state, currentRound },
        flipWinner,
        roundClosed: false,
        roundWinner: null,
        nightWinner: null,
      };
    }

    const zone = state.filled[winner];
    const filled = { ...state.filled, [winner]: zone + 1 };
    return {
      state: { ...state, currentRound, filled, lastRound: { side: winner, zone } },
      flipWinner,
      roundClosed: true,
      roundWinner: winner,
      nightWinner: filled[winner] >= INCANTATION_ZONES ? winner : null,
      pauseScale: PAUSE_SCALE,
    };
  },

  startNextRound(state) {
    return {
      ...state,
      lastRound: null,
      currentRound: { roundIndex: state.currentRound.roundIndex + 1, flips: [] },
    };
  },
};
