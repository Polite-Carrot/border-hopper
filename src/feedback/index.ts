import { Capacitor } from '@capacitor/core';
import { Device } from '@capacitor/device';
import appConfig from '../../app.config';
import { store } from '../storage/backend';
import { FEEDBACK, FIREBASE, GAME_ID, STORE_URLS, storeReady } from './config';
import { parseReviewState, type ReviewState } from './reviewPrompt';

/**
 * Kept apart from the progress keys on purpose, like the Remove Ads purchase:
 * "Reset all progress" should not bring the question back.
 */
const KEY = 'borderbound:review-prompt:v1';

export async function loadReviewState(): Promise<ReviewState> {
  try {
    return parseReviewState(await store().getItem(KEY));
  } catch {
    return parseReviewState(null);
  }
}

export async function saveReviewState(state: ReviewState): Promise<void> {
  try {
    await store().setItem(KEY, JSON.stringify(state));
  } catch {
    // Worst case the player is asked again; never worth an error.
  }
}

export type Platform = 'ios' | 'android' | 'web';
export const platform = (): Platform => Capacitor.getPlatform() as Platform;

/** Whether this platform has anywhere to send a happy player. */
export function canAskForReview(): boolean {
  const p = platform();
  if (p === 'ios') return storeReady.ios;
  if (p === 'android') return storeReady.android;
  return storeReady.ios || storeReady.android;
}

/**
 * Opens the store's review page. Inside the apps, Capacitor hands any address
 * outside the app to the system, so the App Store or Play Store app opens.
 *
 * Android tries the Play Store app first (market://). Capacitor gives no
 * signal when nothing can open that -- a phone without Google Play -- so if
 * the game is still on screen a moment later, the web page opens instead.
 */
export function openStoreReview(which: 'ios' | 'android' = platform() === 'android' ? 'android' : 'ios'): void {
  const go = (url: string) => {
    if (platform() === 'web') globalThis.open?.(url, '_blank', 'noopener');
    else globalThis.location.href = url;
  };
  if (which === 'ios') {
    go(STORE_URLS.iosReview);
    return;
  }
  if (platform() !== 'android') {
    go(STORE_URLS.androidWeb);
    return;
  }
  go(STORE_URLS.androidMarket);
  setTimeout(() => {
    if (globalThis.document?.visibilityState === 'visible') go(STORE_URLS.androidWeb);
  }, 1200);
}

export interface FeedbackInput {
  message: string;
  /** Empty means none. */
  email: string;
  /** How far the player has got: the highest campaign level finished. */
  levelReached: number;
}

/**
 * For automated tests only: a page can set this global before the game loads
 * to send feedback to a local Firestore emulator under a demo project,
 * instead of the real one. Nothing in the game sets it.
 */
interface EmulatorHook {
  host: string;
  port: number;
}
const emulatorHook = () =>
  (globalThis as unknown as { __BH_FEEDBACK_EMULATOR__?: EmulatorHook }).__BH_FEEDBACK_EMULATOR__;

/**
 * Firebase, loaded the first time someone sends feedback rather than with the
 * game: most players never will, and it is a quarter of a megabyte.
 */
async function firebase() {
  const [app, lite] = await Promise.all([import('firebase/app'), import('firebase/firestore/lite')]);
  return { ...app, ...lite };
}

/** The Firebase app used for feedback alone, made on first use. */
async function firestore() {
  const { getApp, getApps, initializeApp, getFirestore, connectFirestoreEmulator } = await firebase();
  const name = 'feedback';
  const hook = emulatorHook();
  if (getApps().some((a) => a.name === name)) return getFirestore(getApp(name));
  const app = initializeApp(
    hook
      ? { apiKey: 'demo-key', projectId: 'demo-border-hopper' }
      : { apiKey: FIREBASE.apiKeys[platform()], projectId: FIREBASE.projectId },
    name
  );
  const db = getFirestore(app);
  if (hook) connectFirestoreEmulator(db, hook.host, hook.port);
  return db;
}

/**
 * Writes one piece of feedback to Firestore. Throws if it did not arrive, so
 * the form can keep the text and offer a retry.
 *
 * Firestore Lite: plain HTTPS requests from the game's web code, the same on
 * the website and in both apps, with no native SDK and none of the full SDK's
 * offline machinery. The security rules (firestore.rules) only let a
 * correctly shaped document be created, and nothing be read back.
 */
export async function submitFeedback({ message, email, levelReached }: FeedbackInput): Promise<void> {
  const [info, language, db, { addDoc, collection, serverTimestamp }] = await Promise.all([
    Device.getInfo().catch(() => null),
    Device.getLanguageTag().catch(() => null),
    firestore(),
    firebase(),
  ]);
  const trimmedEmail = email.trim();
  const write = addDoc(collection(db, FEEDBACK.collection), {
    message: message.trim().slice(0, FEEDBACK.maxLength),
    email: trimmedEmail ? trimmedEmail.slice(0, FEEDBACK.emailMaxLength) : null,
    gameId: GAME_ID,
    appVersion: appConfig.version ?? 'unknown',
    platform: platform(),
    osVersion: info?.osVersion ?? 'unknown',
    deviceModel: info?.model ?? 'unknown',
    locale: language?.value ?? globalThis.navigator?.language ?? 'unknown',
    levelReached,
    createdAt: serverTimestamp(),
  });
  // A stalled network fails like any other, rather than leaving "Sending…" up.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Feedback timed out')), FIREBASE.timeoutMs);
  });
  try {
    await Promise.race([write, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
