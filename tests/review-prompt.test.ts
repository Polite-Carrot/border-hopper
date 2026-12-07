import { describe, expect, it } from 'vitest';
import {
  EMPTY_REVIEW, isReviewDue, noteLaunch, parseReviewState, recordAsked,
} from '../src/feedback/reviewPrompt';
import { COPY, FEEDBACK, FIREBASE, REVIEW_PROMPT } from '../src/feedback/config';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 1);
const ready = { ...EMPTY_REVIEW, launches: 2 };

describe('rating pop-up: when it is asked for', () => {
  it('ships with the agreed numbers and never forced', () => {
    expect(REVIEW_PROMPT).toMatchObject({
      afterGamesCompleted: 25, minLaunches: 2, everyDays: 30, minSecondsAfterAd: 90, debugForce: false,
    });
  });

  it('waits for the twenty-fifth finished game', () => {
    expect(isReviewDue(ready, 24, T0)).toBe(false);
    expect(isReviewDue(ready, 25, T0)).toBe(true);
  });

  it('never comes on the first launch', () => {
    const first = noteLaunch(EMPTY_REVIEW);
    expect(isReviewDue(first, 50, T0)).toBe(false);
    expect(isReviewDue(noteLaunch(first), 50, T0)).toBe(true);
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
