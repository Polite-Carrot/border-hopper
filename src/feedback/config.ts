/**
 * Everything about asking for a rating and taking feedback that you might want
 * to change: timing, wording and the Firebase settings. Nothing else in the
 * app needs touching to tune it.
 *
 * The rating itself is the phones' own pop-up -- Apple's on iOS, Google
 * Play's on Android -- whose look and words cannot be changed. Feedback is a
 * separate form, opened from Settings.
 *
 * Nothing secret is in this file. The Firebase values are the standard public
 * client config, the same ones inside GoogleService-Info.plist and
 * google-services.json, which ship inside every copy of the app. What
 * protects the data is firestore.rules, not these keys.
 */

/** Stored with every piece of feedback, so one collection can serve several games. */
export const GAME_ID = 'border-hopper';

// ---------------------------------------------------------------------------
// When to ask
// ---------------------------------------------------------------------------
export const REVIEW_PROMPT = {
  /**
   * Finished games before the first ask, any mode counting: Campaign, Visa
   * Denied, daily puzzles, tours and random routes. 15 = the 15th finished game.
   */
  afterGamesCompleted: 15,
  /** Launches before asking; 1 means the first launch is allowed. */
  minLaunches: 1,
  /**
   * After asking, wait at least this long before asking again. Apple and
   * Google add limits of their own on top (Apple: 3 times in 365 days), and
   * may choose not to show the pop-up even when asked.
   */
  everyDays: 30,
  /** Never within this many seconds of an interstitial ad finishing. */
  minSecondsAfterAd: 15,
  /** Once back on a calm screen, wait this long and check it is still calm before asking. */
  calmDelayMs: 800,
  /**
   * Asks as soon as the menu is calm, ignoring every rule above. For testing
   * a build run from Xcode or Android Studio only: never ship it as true.
   */
  debugForce: false,
} as const;

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------
export const FEEDBACK = {
  /** Firestore collection the feedback goes to. */
  collection: 'feedback',
  maxLength: 1000,
  /**
   * The player is thanked as soon as their message arrives, or after this
   * long whatever happens: a failed send is never shown to them.
   */
  thanksWithinMs: 5000,
  /**
   * A message that did not arrive is kept on the device and tried again after
   * each of these pauses; if it still has not gone, again at the next launch.
   */
  retryDelaysMs: [1000, 2000, 4000, 8000, 15000, 30000],
  /** At most this many unsent messages are kept waiting on the device. */
  maxWaiting: 20,
} as const;

/**
 * Firebase, for sending feedback (Firestore Lite: plain HTTPS from the game's
 * web code on every platform).
 *
 * The keys are the public client API keys from the native config files:
 * GoogleService-Info.plist (iOS) and google-services.json (Android). The
 * project has no Firebase Web app, so the website uses the iOS key; add a Web
 * app in the Firebase console and put its apiKey under `web` if you would
 * rather the website had its own.
 */
export const FIREBASE = {
  projectId: 'border-hopper-5bc52',
  apiKeys: {
    ios: 'AIzaSyDoANchrILbd5ti1-MVhFqV597lyhxHsDw',
    android: 'AIzaSyCnXCkHic3VpNo0p2Vsw8Z0nXyDXiO2dls',
    web: 'AIzaSyDoANchrILbd5ti1-MVhFqV597lyhxHsDw',
  },
  /** One attempt at sending gives up after this long (and is tried again). */
  timeoutMs: 15000,
} as const;

// ---------------------------------------------------------------------------
// Wording
// ---------------------------------------------------------------------------
export const COPY = {
  /**
   * iOS only: our question before Apple's review sheet. Android goes straight
   * to Google's card, which forbids asking anything first. {games} is the
   * number of finished games.
   */
  askTitle: 'Enjoying the game?',
  askLine: '{games} routes finished. How is it going?',
  askYes: 'Yes',
  askNo: 'Not really',
  /** The feedback form when "Not really" opens it. */
  notReallyTitle: 'What could we do better?',
  notReallyLine: 'This goes straight to us, not to the app store.',

  /** The Settings section that opens the feedback form. */
  settingsSection: 'FEEDBACK',
  settingsButton: 'Send feedback',
  settingsNote: 'Something not right, or an idea? It comes straight to us.',

  feedbackTitle: 'Send feedback',
  feedbackLine: 'Tell us what you enjoy, what you do not, or what you would change. We read every message.',
  messagePlaceholder: 'Your feedback',
  submit: 'Send',
  cancel: 'Cancel',
  sending: 'Sending…',
  thanksTitle: 'Thanks!',
  thanksLine: 'Your feedback is on its way to us.',
  done: 'Done',
} as const;
