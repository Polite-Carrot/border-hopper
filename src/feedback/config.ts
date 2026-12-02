/**
 * Everything about the "Do you like Border Hopper?" prompt that you might want
 * to change: wording, timing, store IDs and the Firebase web settings. Nothing
 * else in the app needs touching to tune it.
 *
 * Nothing secret is in this file. The Firebase values are the standard public
 * client config, the same ones inside GoogleService-Info.plist and
 * google-services.json, which ship inside every copy of the app. What
 * protects the data is firestore.rules, not these keys.
 *
 * A store ID set to something starting "REPLACE_WITH_" switches that store's
 * link off rather than breaking it (see `storeReady`).
 */

export const GAME_NAME = 'Border Hopper';
/** Stored with every piece of feedback, so one collection can serve several games. */
export const GAME_ID = 'border-hopper';

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------
export const STORE = {
  /**
   * The App Store's numeric ID for the app ("Apple ID" in App Store Connect,
   * not the bundle ID). Checked against Apple's lookup API for
   * com.politecarrot.borderhopper.
   */
  iosAppId: '6819298304',
  /** The Android applicationId (android/app/build.gradle). */
  androidPackage: 'com.politecarrot.borderhopper',
} as const;

export const isPlaceholder = (value: string) => value.startsWith('REPLACE_WITH_');

export const STORE_URLS = {
  iosReview: `https://apps.apple.com/app/id${STORE.iosAppId}?action=write-review`,
  androidMarket: `market://details?id=${STORE.androidPackage}`,
  androidWeb: `https://play.google.com/store/apps/details?id=${STORE.androidPackage}`,
} as const;

/** Whether each store link can be used yet. */
export const storeReady = {
  ios: !isPlaceholder(STORE.iosAppId),
  android: !isPlaceholder(STORE.androidPackage),
};

// ---------------------------------------------------------------------------
// When to ask
// ---------------------------------------------------------------------------
export const REVIEW_PROMPT = {
  /**
   * Finished games before the first ask, any mode counting. Fifteen finished
   * routes is someone who has seen what the game is and keeps coming back.
   */
  afterGamesCompleted: 15,
  /** Never on the first launch: the app must have been opened this many times. */
  minLaunches: 2,
  /** After an ask -- or a "No" without sending feedback -- wait this long. */
  everyDays: 30,
  /** "Not now" asks again sooner. */
  notNowDays: 7,
  /** Never within this many seconds of an interstitial ad finishing. */
  minSecondsAfterAd: 90,
  /**
   * Shows the prompt as soon as the menu is calm, ignoring every rule above.
   * For testing a build only: never ship it as true.
   */
  debugForce: false,
  /**
   * `?reviewPrompt=1` in the address does the same as debugForce -- only on
   * these hosts (a local dev server), so the live website ignores it.
   */
  debugUrlParam: 'reviewPrompt',
  debugUrlHosts: ['localhost', '127.0.0.1', '[::1]'],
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
  askTitle: `Do you like ${GAME_NAME}?`,
  askLine: 'Your answer helps a small studio a lot.',
  yes: 'Yes!',
  no: 'Not really',
  notNow: 'Not now',

  /** After "Yes" on the website, where there is no single store to send them to. */
  storesTitle: 'Thank you!',
  storesLine: `A rating in the store helps other people find ${GAME_NAME}.`,
  appStore: 'Rate on the App Store',
  googlePlay: 'Rate on Google Play',
  close: 'Close',

  feedbackTitle: 'What could be better?',
  feedbackLine: 'Tell us what you did not enjoy, or what you would change. We read every message.',
  messagePlaceholder: 'Your feedback',
  submit: 'Send',
  cancel: 'Cancel',
  sending: 'Sending…',
  thanksTitle: 'Thanks!',
  thanksLine: 'Your feedback is on its way to us.',
  done: 'Done',
} as const;
