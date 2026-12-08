import { describe, expect, it } from 'vitest';
import {
  EMPTY_REVIEW, isReviewDue, noteLaunch, parseReviewState, recordAsked,
} from '../src/feedback/reviewPrompt';
import { COPY, FEEDBACK, FIREBASE, REVIEW_PROMPT } from '../src/feedback/config';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 1);
const ready = { ...EMPTY_REVIEW, launches: 1 };

describe('rating pop-up: when it is asked for', () => {
  it('ships with the studio numbers and never forced', () => {
    expect(REVIEW_PROMPT).toMatchObject({
      afterGamesCompleted: 15, minLaunches: 1, everyDays: 30, minSecondsAfterAd: 15, calmDelayMs: 800,
      debugForce: false,
    });
  });

  it('waits for the fifteenth finished game', () => {
    expect(isReviewDue(ready, 14, T0)).toBe(false);
    expect(isReviewDue(ready, 15, T0)).toBe(true);
  });

  it('may come on the first launch, but not before the app has launched', () => {
    expect(isReviewDue(EMPTY_REVIEW, 50, T0)).toBe(false);
    expect(isReviewDue(noteLaunch(EMPTY_REVIEW), 50, T0)).toBe(true);
  });

  it('asks at most once every 30 days', () => {
    const asked = recordAsked(ready, T0);
    expect(isReviewDue(asked, 30, T0)).toBe(false);
    expect(isReviewDue(asked, 30, T0 + 29 * DAY)).toBe(false);
    expect(isReviewDue(asked, 30, T0 + 30 * DAY)).toBe(true);
  });

  it('survives storage being missing, broken, or from the earlier prompt', () => {
    expect(parseReviewState(null)).toEqual(EMPTY_REVIEW);
    expect(parseReviewState('not json')).toEqual(EMPTY_REVIEW);
    expect(parseReviewState('{"launches":-3,"lastAskedAt":"soon"}')).toEqual(EMPTY_REVIEW);
    expect(parseReviewState('{"launches":4,"lastAskedAt":5,"nextAskAt":9,"done":true}')).toEqual({
      launches: 4, lastAskedAt: 5,
    });
  });
});

describe('feedback', () => {
  it('sends with the public client keys from the native config files', () => {
    expect(FIREBASE.projectId).toBe('border-hopper-5bc52');
    for (const key of Object.values(FIREBASE.apiKeys)) expect(key).toMatch(/^AIza[\w-]{35}$/);
    expect(FIREBASE.timeoutMs).toBeGreaterThan(0);
  });

  it('thanks within 5 seconds and keeps trying, asking for nothing but the message', () => {
    expect(FEEDBACK.maxLength).toBe(1000);
    expect(FEEDBACK.thanksWithinMs).toBe(5000);
    expect(FEEDBACK.retryDelaysMs.length).toBeGreaterThan(0);
    expect(Object.keys(COPY).some((k) => /email|error|fail|offline/i.test(k))).toBe(false);
  });
});

describe('"Enjoying the game?" (iOS)', () => {
  it('uses the studio wording and never asks for stars or a rating', () => {
    expect(COPY).toMatchObject({
      askTitle: 'Enjoying the game?', askYes: 'Yes', askNo: 'Not really',
      notReallyTitle: 'What could we do better?',
      notReallyLine: 'This goes straight to us, not to the app store.',
    });
    expect(COPY.askLine).toContain('{games}');
    expect(Object.values(COPY).some((v) => /star|rate us|★/i.test(v))).toBe(false);
  });
});
