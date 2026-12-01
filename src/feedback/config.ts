/**
 * Everything about the "Do you like Border Hopper?" prompt that you might want
 * to change: wording, timing, store IDs and the Firebase web settings. Nothing
 * else in the app needs touching to tune it.
 *
 * Values that still need filling in start with "REPLACE_WITH_". While one is
 * a placeholder, the part that needs it is switched off rather than broken
 * (see `storeReady` and `feedbackReady` below).
 */

export const GAME_NAME = 'Border Hopper';
/** Stored with every piece of feedback, so one collection can serve several games. */
export const GAME_ID = 'border-hopper';

// ---------------------------------------------------------------------------
// Stores
// ---------------------------------------------------------------------------
export const STORE = {
  /**
   * The App Store's numeric ID for the app: App Store Connect -> the app ->
   * App Information -> "Apple ID" (e.g. 6738291045). Not the bundle ID.
   */
  iosAppId: 'REPLACE_WITH_APP_STORE_ID',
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
   * Finished games before the first ask: the equivalent of "level 5" in a
   * game where any mode counts as playing. Five finished routes is someone
   * who has seen what the game is.
   */
  afterGamesCompleted: 5,
  /** Never on the first launch: the app must have been opened this many times. */
  minLaunches: 2,
  /** After an ask -- or a "No" without sending feedback -- wait this long. */
  everyDays: 30,
  /** "Not now" asks again sooner. */
  notNowDays: 7,
  /**
   * Shows the prompt as soon as the menu is calm, ignoring every rule above.
   * For testing a build only: never ship it as true.
   */
  debugForce: false,
  /** On the website, `?reviewPrompt=1` in the address does the same as debugForce. */
  debugUrlParam: 'reviewPrompt',
} as const;

// ---------------------------------------------------------------------------
// Feedback
// ---------------------------------------------------------------------------
export const FEEDBACK = {
  /** Firestore collection the feedback goes to. */
  collection: 'feedback',
  maxLength: 1000,
  emailMaxLength: 254,
} as const;

/**
 * The Firebase *web* app's config: Firebase console -> Project settings ->
 * General -> Your apps -> Add app -> Web (</>), then copy apiKey and appId.
 * These are public client identifiers, not secrets; the security rules in
 * firestore.rules are what protect the data.
 *
 * The iOS and Android apps' own config files exist (GoogleService-Info.plist,
 * google-services.json) but are for the native SDKs; feedback is sent from the
 * game's web code on every platform, which needs a web app's config.
 */
export const FIREBASE_WEB_CONFIG = {
  apiKey: 'REPLACE_WITH_FIREBASE_WEB_API_KEY',
  authDomain: 'border-hopper-5bc52.firebaseapp.com',
  projectId: 'border-hopper-5bc52',
  appId: 'REPLACE_WITH_FIREBASE_WEB_APP_ID',
} as const;

export const feedbackReady = !isPlaceholder(FIREBASE_WEB_CONFIG.apiKey) && !isPlaceholder(FIREBASE_WEB_CONFIG.appId);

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
  emailPlaceholder: 'Email, if you would like a reply (optional)',
  submit: 'Send',
  cancel: 'Cancel',
  sending: 'Sending…',
  messageRequired: 'Write a few words first.',
  emailInvalid: 'That email address does not look right.',
  sendFailed: 'That did not send. Check your connection and try again: your message is still here.',
  thanksTitle: 'Thanks!',
  thanksLine: 'Your feedback is on its way to us.',
  done: 'Done',
} as const;
