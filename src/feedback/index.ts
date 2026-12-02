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

/** One message as it is stored in Firestore, apart from the server's timestamp. */
interface FeedbackFields {
  message: string;
  gameId: string;
  appVersion: string;
  platform: Platform;
  osVersion: string;
  deviceModel: string;
  locale: string;
  levelReached: number;
}

/**
 * A message waiting to arrive. Its document ID is chosen once, before the
 * first attempt, so trying again can never store it twice: the rules let a
 * document be created but never overwritten.
 */
interface Waiting {
  id: string;
  fields: FeedbackFields;
}

/** Messages that have not arrived yet: kept on the device until they do. */
const OUTBOX_KEY = 'borderbound:feedback-outbox:v1';

async function loadOutbox(): Promise<Waiting[]> {
  try {
    const list = JSON.parse((await store().getItem(OUTBOX_KEY)) ?? '[]') as unknown;
    return Array.isArray(list)
      ? list.filter((w): w is Waiting => typeof w?.id === 'string' && typeof w?.fields?.message === 'string')
      : [];
  } catch {
    return [];
  }
}

/** Changes to the outbox, one at a time, so two never undo each other. */
let outboxQueue: Promise<unknown> = Promise.resolve();
function changeOutbox(change: (list: Waiting[]) => Waiting[]): Promise<void> {
  const run = outboxQueue.then(async () => {
    const next = change(await loadOutbox()).slice(-FEEDBACK.maxWaiting);
    await store().setItem(OUTBOX_KEY, JSON.stringify(next));
  });
  outboxQueue = run.catch(() => undefined);
  return run.catch(() => undefined);
}

/** A Firestore-style document ID: 20 letters and digits. */
function newId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = new Uint8Array(20);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * One attempt at storing a message. Resolves once Firestore has it -- or has
 * refused it for good: the rules turn away a document that already exists
 * (an earlier attempt that did arrive) and one that could never be valid, and
 * neither is worth another try. Anything else (no connection, a timeout, the
 * service unavailable) throws, to be tried again.
 *
 * Firestore Lite: plain HTTPS requests from the game's web code, the same on
 * the website and in both apps, with no native SDK.
 */
async function writeOnce({ id, fields }: Waiting): Promise<void> {
  const [db, { collection, doc, serverTimestamp, setDoc }] = await Promise.all([firestore(), firebase()]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Feedback timed out')), FIREBASE.timeoutMs);
  });
  try {
    await Promise.race([
      setDoc(doc(collection(db, FEEDBACK.collection), id), { ...fields, createdAt: serverTimestamp() }),
      timeout,
    ]);
  } catch (failure) {
    const { code, message } = (failure ?? {}) as { code?: string; message?: string };
    if (code === 'permission-denied' && /insufficient permissions/i.test(message ?? '')) return;
    throw failure;
  } finally {
    clearTimeout(timer);
  }
}

/** Tries until the message arrives or the pauses run out. True if it arrived. */
async function deliver(waiting: Waiting): Promise<boolean> {
  for (let attempt = 0; ; attempt++) {
    try {
      await writeOnce(waiting);
      await changeOutbox((list) => list.filter((w) => w.id !== waiting.id));
      return true;
    } catch {
      const delay = FEEDBACK.retryDelaysMs[attempt];
      if (delay === undefined) return false;
      await pause(delay);
    }
  }
}

/**
 * Sends one piece of feedback. It is kept on the device first, then sent,
 * trying again on failure; whatever has not arrived by the end is sent at a
 * later launch (sendWaitingFeedback). Never throws: the player is never shown
 * an error. Resolves true once the message has arrived, false if it is still
 * waiting.
 */
export async function submitFeedback({ message, levelReached }: FeedbackInput): Promise<boolean> {
  try {
    const [info, language] = await Promise.all([
      Device.getInfo().catch(() => null),
      Device.getLanguageTag().catch(() => null),
    ]);
    const waiting: Waiting = {
      id: newId(),
      fields: {
        message: message.trim().slice(0, FEEDBACK.maxLength),
        gameId: GAME_ID,
        appVersion: appConfig.version ?? 'unknown',
        platform: platform(),
        osVersion: info?.osVersion ?? 'unknown',
        deviceModel: info?.model ?? 'unknown',
        locale: language?.value ?? globalThis.navigator?.language ?? 'unknown',
        levelReached,
      },
    };
    await changeOutbox((list) => [...list, waiting]);
    return await deliver(waiting);
  } catch {
    return false;
  }
}

/**
 * Sends anything left over from earlier sessions. Called once after launch;
 * loads Firebase only if something is waiting.
 */
export async function sendWaitingFeedback(): Promise<void> {
  try {
    for (const waiting of await loadOutbox()) await deliver(waiting);
  } catch {
    // Next launch, then.
  }
}
