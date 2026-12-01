import { REVIEW_PROMPT } from './config';

const DAY = 24 * 60 * 60 * 1000;

/** What the device remembers about the review prompt. */
export interface ReviewState {
  /** Times the app has been opened. */
  launches: number;
  /** When the prompt was last shown, in ms since 1970. */
  lastAskedAt: number | null;
  /** The earliest it may be shown again. Null: as soon as it is due. */
  nextAskAt: number | null;
  /** Answered for good: "Yes", or feedback sent. Never asked again. */
  done: boolean;
}

export const EMPTY_REVIEW: ReviewState = { launches: 0, lastAskedAt: null, nextAskAt: null, done: false };

export type ReviewRules = Pick<
  typeof REVIEW_PROMPT,
  'afterGamesCompleted' | 'minLaunches' | 'everyDays' | 'notNowDays'
>;

export function noteLaunch(state: ReviewState): ReviewState {
  return { ...state, launches: state.launches + 1 };
}

/**
 * Whether the prompt may be shown now. When and where in the app it may
 * appear -- not mid-game, not straight after an ad -- is the caller's half.
 */
export function isReviewDue(
  state: ReviewState,
  gamesCompleted: number,
  now: number,
  rules: ReviewRules = REVIEW_PROMPT
): boolean {
  if (state.done) return false;
  if (state.launches < rules.minLaunches) return false;
  if (gamesCompleted < rules.afterGamesCompleted) return false;
  return state.nextAskAt === null || now >= state.nextAskAt;
}

/** Shown: not again for `everyDays`, whatever happens next. */
export function recordAsked(state: ReviewState, now: number, rules: ReviewRules = REVIEW_PROMPT): ReviewState {
  return { ...state, lastAskedAt: now, nextAskAt: now + rules.everyDays * DAY };
}

/** "Not now": ask again after `notNowDays`. */
export function recordNotNow(state: ReviewState, now: number, rules: ReviewRules = REVIEW_PROMPT): ReviewState {
  return { ...state, nextAskAt: now + rules.notNowDays * DAY };
}

/** "Yes", or feedback sent: done for good. */
export function recordDone(state: ReviewState): ReviewState {
  return { ...state, done: true };
}

/** Reads back what was stored, tolerating anything missing or malformed. */
export function parseReviewState(raw: string | null): ReviewState {
  if (!raw) return EMPTY_REVIEW;
  try {
    const value = JSON.parse(raw) as Partial<ReviewState>;
    const time = (t: unknown) => (typeof t === 'number' && Number.isFinite(t) ? t : null);
    return {
      launches: typeof value.launches === 'number' && value.launches >= 0 ? Math.floor(value.launches) : 0,
      lastAskedAt: time(value.lastAskedAt),
      nextAskAt: time(value.nextAskAt),
      done: value.done === true,
    };
  } catch {
    return EMPTY_REVIEW;
  }
}

/** A plausible email: something@something.something, no spaces. */
export function looksLikeEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
