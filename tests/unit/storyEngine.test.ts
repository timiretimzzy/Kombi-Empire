import { describe, expect, it } from 'vitest';
import { getChapterByNumber, HARARE_STORY_CHAPTERS } from '../../src/game/story/chapters';
import {
  getCharacterById,
  getRelationshipStandingLabel,
  HARARE_STORY_CAST,
} from '../../src/game/story/characters';
import {
  createInitialStoryState,
  evaluateStoryProgress,
  resolveStoryDecision,
} from '../../src/game/story/storyEngine';

describe('KE-D11 / ADR-013 Twelve-Month 4-Season Harare Story Engine & Character Relationships', () => {
  it('defines 8 original Harare characters and 12 complete monthly story chapters across 4 seasons', () => {
    expect(HARARE_STORY_CAST).toHaveLength(8);
    expect(HARARE_STORY_CHAPTERS).toHaveLength(12);

    for (let i = 1; i <= 12; i += 1) {
      const ch = getChapterByNumber(i);
      expect(ch.chapterNumber).toBe(i);
      expect(ch.objectives.length).toBeGreaterThanOrEqual(2);
      expect(ch.decision.choices.length).toBeGreaterThanOrEqual(2);
      expect(getCharacterById(ch.leadSpeakerId).id).toBe(ch.leadSpeakerId);
    }
    // Chapter 12 offers all 5 strategic legacy endings
    expect(getChapterByNumber(12).decision.choices).toHaveLength(5);
  });

  it('records meaningful player trade-off decisions, mutates character relationships, and blocks duplicate resolution', () => {
    const state = createInitialStoryState();
    const maiBefore = state.relationships.mai_rudo.score;
    const tariroBefore = state.relationships.tariro.score;

    const res = resolveStoryDecision({
      state,
      decisionId: 'dec_ch1_opening_stance',
      choiceId: 'ch1_fair_service',
      availableCash: 4500,
      currentDay: 1,
    });

    expect(res.ok).toBe(true);
    expect(res.reputationDelta).toBeGreaterThan(0);
    expect(state.relationships.mai_rudo.score).toBeGreaterThan(maiBefore);
    expect(state.relationships.mai_rudo.rememberedNotes.length).toBe(1);
    expect(state.relationships.tariro.score).toBeGreaterThan(tariroBefore);
    expect(state.resolvedDecisionIds).toContain('dec_ch1_opening_stance');

    // Duplicate resolution is strictly prevented
    const dup = resolveStoryDecision({
      state,
      decisionId: 'dec_ch1_opening_stance',
      choiceId: 'ch1_hustle_margin',
      availableCash: 4500,
      currentDay: 1,
    });
    expect(dup.ok).toBe(false);
  });

  it('progresses deterministically through all 6 chapters and grants zero duplicate rewards', () => {
    const state = createInitialStoryState();

    // Before decision & objectives, Chapter 1 does not advance
    const eval0 = evaluateStoryProgress(state, {
      journeysCompleted: 0,
      routesOwned: 3,
      fleetCount: 3,
      reputation: 64,
      rankLevel: 1,
      operationalStructures: 0,
      mechanicCount: 0,
      staffCount: 6,
      offscreenTripsCompleted: 0,
      districtsUnlocked: 6,
      currentDay: 1,
    });
    expect(eval0.chapterCompleted).toBeNull();
    expect(eval0.decisionPending).toBe(true);

    // Step through all 12 Chapters (Seasons 1 -> 4)
    const unlockedByStory: string[] = [];
    for (let chNum = 1; chNum <= 12; chNum += 1) {
      const ch = getChapterByNumber(chNum);
      const decRes = resolveStoryDecision({
        state,
        decisionId: ch.decision.id,
        choiceId: ch.decision.choices[0].id,
        availableCash: 25000,
        currentDay: chNum * 5,
      });
      expect(decRes.ok).toBe(true);

      const ev = evaluateStoryProgress(state, {
        journeysCompleted: 2000,
        routesOwned: 12,
        fleetCount: 15,
        reputation: 90,
        rankLevel: 3,
        operationalStructures: 6,
        mechanicCount: 2,
        staffCount: 20,
        offscreenTripsCompleted: 30,
        districtsUnlocked: 16,
        currentDay: chNum * 5,
      });
      expect(ev.chapterCompleted?.chapterNumber).toBe(chNum);
      expect(ev.cashReward).toBe(ch.rewardCash);
      unlockedByStory.push(...ev.unlockDistrictIds);
    }

    expect(state.storyCompleted).toBe(true);
    expect(state.claimedChapterIds).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(state.companyPhilosophy).not.toBe('undecided');
    expect(unlockedByStory).toContain('southerton');
    expect(unlockedByStory).toContain('borrowdale');

    // Re-evaluating after story completion never pays duplicate rewards
    const afterDone = evaluateStoryProgress(state, {
      journeysCompleted: 5000,
      routesOwned: 14,
      fleetCount: 25,
      reputation: 95,
      rankLevel: 3,
      operationalStructures: 6,
      mechanicCount: 3,
      staffCount: 30,
      offscreenTripsCompleted: 100,
      districtsUnlocked: 16,
      currentDay: 40,
    });
    expect(afterDone.chapterCompleted).toBeNull();
    expect(afterDone.cashReward).toBe(0);
    expect(getRelationshipStandingLabel(75)).toBe('Trusted Ally');
    expect(getRelationshipStandingLabel(-50)).toBe('Hostile Rival');
  });
});
