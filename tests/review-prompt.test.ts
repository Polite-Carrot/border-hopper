import { describe, expect, it } from 'vitest';
import {
  EMPTY_REVIEW, isReviewDue, looksLikeEmail, noteLaunch, parseReviewState, recordAsked, recordDone, recordNotNow,
} from '../src/feedback/reviewPrompt';
import { COPY, FEEDBACK, FIREBASE, REVIEW_PROMPT, STORE_URLS, GAME_NAME, storeReady } from '../src/feedback/config';

const DAY = 24 * 60 * 60 * 1000;
const T0 = Date.UTC(2026, 11, 1);
const ready = { ...EMPTY_REVIEW, launches: 2 };

describe('review prompt: when it is due', () => {
  it('ships with the agreed numbers and never forced', () => {
    expect(REVIEW_PROMPT).toMatchObject({ afterGamesCompleted: 15, minLaunches: 2, everyDays: 30, notNowDays: 7, debugForce: false });
    expect(FEEDBACK.maxLength).toBe(1000);
    expect(COPY.askTitle).toBe(`Do you like ${GAME_NAME}?`);
  });

  it('waits for the fifteenth finished game', () => {
    expect(isReviewDue(ready, 14, T0)).toBe(false);
    expect(isReviewDue(ready, 15, T0)).toBe(true);
  });

  it('never comes on the first launch', () => {
    const first = noteLaunch(EMPTY_REVIEW);
    expect(isReviewDue(first, 50, T0)).toBe(false);
    expect(isReviewDue(noteLaunch(first), 50, T0)).toBe(true);
  });

  it('asks at most once every 30 days', () => {
    const asked = recordAsked(ready, T0);
    expect(isReviewDue(asked, 20, T0 + 29 * DAY)).toBe(false);
    expect(isReviewDue(asked, 20, T0 + 30 * DAY)).toBe(true);
  });

  it('asks again 7 days after "Not now"', () => {
    const snoozed = recordNotNow(recordAsked(ready, T0), T0);
    expect(isReviewDue(snoozed, 20, T0 + 6 * DAY)).toBe(false);
    expect(isReviewDue(snoozed, 20, T0 + 7 * DAY)).toBe(true);
  });

  it('never asks again after "Yes" or sent feedback', () => {
    const done = recordDone(recordAsked(ready, T0));
    expect(isReviewDue(done, 999, T0 + 3650 * DAY)).toBe(false);
  });

  it('survives storage being missing or broken', () => {
    expect(parseReviewState(null)).toEqual(EMPTY_REVIEW);
    expect(parseReviewState('not json')).toEqual(EMPTY_REVIEW);
    expect(parseReviewState('{"launches":-3,"done":"yes","nextAskAt":"soon"}')).toEqual(EMPTY_REVIEW);
    const round = recordAsked(noteLaunch(EMPTY_REVIEW), T0);
    expect(parseReviewState(JSON.stringify(round))).toEqual(round);
  });
});

describe('review prompt: links and checks', () => {
  it('builds the store links', () => {
    expect(STORE_URLS.iosReview).toBe('https://apps.apple.com/app/id6819298304?action=write-review');
    expect(storeReady).toEqual({ ios: true, android: true });
    expect(STORE_URLS.androidMarket).toBe('market://details?id=com.politecarrot.borderhopper');
    expect(STORE_URLS.androidWeb).toBe('https://play.google.com/store/apps/details?id=com.politecarrot.borderhopper');
  });

  it('keeps clear of ads, and the debug link works on a dev server only', () => {
    expect(REVIEW_PROMPT.minSecondsAfterAd).toBe(90);
    expect(REVIEW_PROMPT.debugUrlHosts).not.toContain('polite-carrot.github.io');
  });

  it('sends feedback with the public client keys from the native config files', () => {
    expect(FIREBASE.projectId).toBe('border-hopper-5bc52');
    for (const key of Object.values(FIREBASE.apiKeys)) expect(key).toMatch(/^AIza[\w-]{35}$/);
    expect(FIREBASE.timeoutMs).toBeGreaterThan(0);
  });

  it('accepts plausible emails only', () => {
    expect(looksLikeEmail('kai@example.com')).toBe(true);
    expect(looksLikeEmail('a.b+c@d.co.uk')).toBe(true);
    for (const bad of ['', 'kai', 'kai@', '@example.com', 'kai@example', 'k ai@example.com']) {
      expect(looksLikeEmail(bad), bad).toBe(false);
    }
  });
});
