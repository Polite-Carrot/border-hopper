import { REVIEW_PROMPT } from './config';

const DAY = 24 * 60 * 60 * 1000;

/** What the device remembers about asking for a rating. */
export interface ReviewState {
  /** Times the app has been opened. */
  launches: number;
  /** When the rating pop-up was last asked for, in ms since 1970. */
  lastAskedAt: number | null;
}

export const EMPTY_REVIEW: ReviewState = { launches: 0, lastAskedAt: null };

export type ReviewRules = Pick<typeof REVIEW_PROMPT, 'afterGamesCompleted' | 'minLaunches' | 'everyDays'>;

export function noteLaunch(state: ReviewState): ReviewState {
  return { ...state, launches: state.launches + 1 };
}

/**
 * Whether to ask for the rating pop-up now. When and where in the app -- not
 * mid-game, not straight after an ad -- is the caller's half. Apple and Google
 * then decide for themselves whether it actually appears, and never say what
 * the player chose, so there is no "answered" state: it is asked again after
 * `everyDays`, within their own yearly limits.
 */
export function isReviewDue(
  state: ReviewState,
  gamesCompleted: number,
  now: number,
  rules: ReviewRules = REVIEW_PROMPT
): boolean {
  if (state.launches < rules.minLaunches) return false;
  if (gamesCompleted < rules.afterGamesCompleted) return false;
  return state.lastAskedAt === null || now >= state.lastAskedAt + rules.everyDays * DAY;
}

export function recordAsked(state: ReviewState, now: number): ReviewState {
  return { ...state, lastAskedAt: now };
}

/** Reads back what was stored, tolerating anything missing or malformed. */
export function parseReviewState(raw: string | null): ReviewState {
  if (!raw) return EMPTY_REVIEW;
  try {
    const value = JSON.parse(raw) as Partial<ReviewState>;
    return {
      launches: typeof value.launches === 'number' && value.launches >= 0 ? Math.floor(value.launches) : 0,
      lastAskedAt:
        typeof value.lastAskedAt === 'number' && Number.isFinite(value.lastAskedAt) ? value.lastAskedAt : null,
    };
  } catch {
    return EMPTY_REVIEW;
  }
}
