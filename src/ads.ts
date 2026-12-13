// AdMob ads + Google UMP consent.
//
// Rules (from the project brief, AdMob policy):
// - Banner only on Home and end-of-game screens, never during play.
// - Interstitial only after a game ends: never in the first 2 games, then at most once
//   every 3 games and at least 2 minutes apart.
// - Rewarded "Continue": player must opt in; reward only after the reward callback.
//   Max 10 rewarded ads per day.
// - If an ad is not available, nothing breaks: the button just hides.
//
// Ad unit IDs: Google's official TEST IDs unless real ones are provided at build time
// (VITE_ADMOB_* variables, filled from GitHub Secrets). Never put real IDs in code.
import { Capacitor } from '@capacitor/core';
import {
  AdMob,
  BannerAdPosition,
  BannerAdSize,
  BannerAdPluginEvents,
  RewardAdPluginEvents,
  InterstitialAdPluginEvents,
  AdmobConsentStatus,
  MaxAdContentRating,
} from '@capacitor-community/admob';

const TEST_IDS = {
  banner: 'ca-app-pub-3940256099942544/9214589741',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
};
const env = import.meta.env;
const IDS = {
  banner: env.VITE_ADMOB_BANNER || TEST_IDS.banner,
  interstitial: env.VITE_ADMOB_INTERSTITIAL || TEST_IDS.interstitial,
  rewarded: env.VITE_ADMOB_REWARDED || TEST_IDS.rewarded,
};
const TESTING = IDS.banner === TEST_IDS.banner;

const native = Capacitor.isNativePlatform();
/** Dev server only: fake ads so the flow can be tested in a browser. */
const fake = !native && import.meta.env.DEV;

// ---- frequency rules
const RULES = {
  freeGames: 2, // no interstitial during a new player's first 2 games
  gamesBetween: 3,
  minGapMs: 2 * 60 * 1000,
  rewardedPerDay: 10,
};

const KEY = 'bp.ads';
interface AdState {
  gamesEnded: number;
  gamesSinceInterstitial: number;
  lastInterstitial: number;
  rewardedDay: string;
  rewardedToday: number;
}
const state: AdState = {
  gamesEnded: 0,
  gamesSinceInterstitial: 0,
  lastInterstitial: 0,
  rewardedDay: '',
  rewardedToday: 0,
  ...(JSON.parse(localStorage.getItem(KEY) || '{}') as Partial<AdState>),
};
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const day = () => new Date().toISOString().slice(0, 10);

let ready = false; // SDK initialised and allowed to request ads
let privacyRequired = false;
let interstitialLoaded = false;
let rewardedLoaded = false;
let loadingInterstitial = false;
let loadingRewarded = false;
let bannerWanted = false;
let bannerShown = false;
let fullscreenOpen = false;

/** Called when the "Continue" button may need to appear or disappear. */
export let onRewardedAvailability: () => void = () => {};
export function setRewardedListener(fn: () => void) {
  onRewardedAvailability = fn;
}

// The banner's space is kept free on Home and end-of-game screens ALL the time (even
// before an ad arrives, or when offline), so the content never jumps when an ad loads.
const DEFAULT_BANNER_H = 60; // typical adaptive banner height on phones (dp)
let reservedH = 0;
let exactKnown = false;
function reserveBannerSpace(px: number, exact = false) {
  // Before the exact size is known, use the default. Afterwards only ever grow.
  if (exact && !exactKnown) exactKnown = true;
  else if (px <= reservedH) return;
  reservedH = Math.ceil(px);
  document.documentElement.style.setProperty('--banner-h', `${reservedH}px`);
  document.body.classList.add('with-banner');
}
if (native || fake) reserveBannerSpace(DEFAULT_BANNER_H);

// ------------------------------------------------------------------ start-up

export async function initAds() {
  if (fake) {
    ready = true;
    interstitialLoaded = rewardedLoaded = true;
    return;
  }
  if (!native) return;
  try {
    // 1. Consent (UMP). Shows Google's form only where the law requires it (e.g. EEA/UK).
    try {
      let info = await AdMob.requestConsentInfo();
      if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) {
        info = await AdMob.showConsentForm();
      }
      privacyRequired = String(info.privacyOptionsRequirementStatus) === 'REQUIRED';
      if (!info.canRequestAds) return; // the player said no / form not finished: no ads
    } catch {
      // Consent info could not be fetched (e.g. offline). Carry on; the SDK uses the last
      // stored choice. If no choice is needed, ads work normally.
    }
    // 2. SDK
    await AdMob.initialize({ maxAdContentRating: MaxAdContentRating.ParentalGuidance });
    ready = true;

    try {
      // Exact banner height for this phone, known before any ad loads.
      const size = await AdMob.getAdaptiveBannerSize();
      if (size.height > 0) reserveBannerSpace(size.height, true);
    } catch {
      /* keep the default space */
    }
    await AdMob.addListener(BannerAdPluginEvents.SizeChanged, (s) => {
      if (s.height > 0) reserveBannerSpace(s.height);
    });
    await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
      fullscreenOpen = false;
      interstitialLoaded = false;
      loadInterstitial();
    });
    await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
      fullscreenOpen = false;
      interstitialLoaded = false;
      loadInterstitial();
    });
    await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
      fullscreenOpen = false;
      rewardedLoaded = false;
      loadRewarded();
    });

    loadInterstitial();
    loadRewarded();
    if (bannerWanted) showBanner();
  } catch {
    ready = false; // ads simply stay off
  }
}

let retryTimer = 0;
function retryLater() {
  // No internet or no ad right now: try again in a minute.
  clearTimeout(retryTimer);
  retryTimer = window.setTimeout(() => {
    loadInterstitial();
    loadRewarded();
  }, 60_000);
}

async function loadInterstitial() {
  if (!ready || fake || interstitialLoaded || loadingInterstitial) return;
  loadingInterstitial = true;
  try {
    await AdMob.prepareInterstitial({ adId: IDS.interstitial, isTesting: TESTING });
    interstitialLoaded = true;
  } catch {
    retryLater();
  } finally {
    loadingInterstitial = false;
  }
}

async function loadRewarded() {
  if (!ready || fake || rewardedLoaded || loadingRewarded) return;
  loadingRewarded = true;
  try {
    await AdMob.prepareRewardVideoAd({ adId: IDS.rewarded, isTesting: TESTING });
    rewardedLoaded = true;
  } catch {
    retryLater();
  } finally {
    loadingRewarded = false;
    onRewardedAvailability();
  }
}

// ------------------------------------------------------------------ banner

/** Show the banner (Home and end-of-game screens only). */
export async function showBanner() {
  bannerWanted = true;
  if (fake) {
    bannerShown = true;
    document.body.classList.add('fake-ads');
    return;
  }
  if (!ready || bannerShown) return;
  bannerShown = true;
  try {
    await AdMob.showBanner({
      adId: IDS.banner,
      adSize: BannerAdSize.ADAPTIVE_BANNER,
      position: BannerAdPosition.BOTTOM_CENTER,
      margin: 0,
      isTesting: TESTING,
    });
  } catch {
    bannerShown = false;
  }
}

export async function hideBanner() {
  bannerWanted = false;
  if (fake) document.body.classList.remove('fake-ads');
  if (!bannerShown) return;
  bannerShown = false;
  if (fake) return;
  try {
    await AdMob.removeBanner();
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------------ interstitial

/** Call once every time a game ends (Classic, Adventure or Daily). */
export function gameEnded() {
  state.gamesEnded++;
  state.gamesSinceInterstitial++;
  save();
}

/**
 * Shows an interstitial if the rules allow it. Call when the player leaves an
 * end-of-game screen. Resolves when the ad is closed (or straight away).
 */
export async function maybeShowInterstitial(): Promise<void> {
  if (!ready || !interstitialLoaded || fullscreenOpen) return;
  if (state.gamesEnded <= RULES.freeGames) return;
  if (state.gamesSinceInterstitial < RULES.gamesBetween) return;
  if (Date.now() - state.lastInterstitial < RULES.minGapMs) return;
  state.gamesSinceInterstitial = 0;
  state.lastInterstitial = Date.now();
  save();
  if (fake) {
    await fakeFullscreen('Test interstitial ad');
    return;
  }
  fullscreenOpen = true;
  await hideBanner();
  try {
    await AdMob.showInterstitial();
    await waitFor(() => !fullscreenOpen, 120_000);
  } catch {
    fullscreenOpen = false;
  }
}

// ------------------------------------------------------------------ rewarded

function rewardedLeftToday() {
  if (state.rewardedDay !== day()) {
    state.rewardedDay = day();
    state.rewardedToday = 0;
  }
  return RULES.rewardedPerDay - state.rewardedToday;
}

/** True if a "Watch an ad" button can be offered right now. */
export function rewardedAvailable(): boolean {
  if (!ready || fullscreenOpen) return false;
  if (rewardedLeftToday() <= 0) return false;
  if (!rewardedLoaded) {
    loadRewarded();
    return false;
  }
  return true;
}

/**
 * Shows a rewarded ad. Resolves true ONLY if Google's reward callback fired
 * (the player watched it). Resolves false if they closed it early or it failed.
 */
export async function showRewarded(): Promise<boolean> {
  if (!rewardedAvailable()) return false;
  if (fake) {
    const ok = await fakeFullscreen('Test rewarded ad', true);
    if (ok) countRewarded();
    return ok;
  }
  fullscreenOpen = true;
  await hideBanner();
  try {
    await AdMob.showRewardVideoAd(); // resolves only when the reward is earned
    countRewarded();
    await waitFor(() => !fullscreenOpen, 120_000);
    return true;
  } catch {
    fullscreenOpen = false;
    rewardedLoaded = false;
    loadRewarded();
    return false;
  }
}

function countRewarded() {
  rewardedLeftToday();
  state.rewardedToday++;
  save();
}

// ------------------------------------------------------------------ privacy options

export function privacyOptionsRequired() {
  return privacyRequired;
}

/** Opens Google's privacy options form. Returns false if it is not needed here. */
export async function showPrivacyOptions(): Promise<boolean> {
  if (!native || !privacyRequired) return false;
  try {
    await AdMob.showPrivacyOptionsForm();
    return true;
  } catch {
    return false;
  }
}

// ------------------------------------------------------------------ helpers

function waitFor(cond: () => boolean, timeoutMs: number) {
  return new Promise<void>((resolve) => {
    const start = Date.now();
    const tick = () => (cond() || Date.now() - start > timeoutMs ? resolve() : setTimeout(tick, 200));
    tick();
  });
}

/** Dev server only: a pretend full-screen ad with "Close" and "Watch to the end" buttons. */
function fakeFullscreen(label: string, rewarded = false): Promise<boolean> {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.id = 'fake-ad';
    el.style.cssText =
      'position:fixed;inset:0;z-index:99;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;font:700 20px system-ui';
    el.innerHTML = `<div>${label}</div><button id="fake-ad-finish">Watch to the end</button><button id="fake-ad-close">Close early</button>`;
    document.body.appendChild(el);
    const done = (ok: boolean) => {
      el.remove();
      resolve(ok);
    };
    el.querySelector('#fake-ad-finish')!.addEventListener('click', () => done(true));
    el.querySelector('#fake-ad-close')!.addEventListener('click', () => done(!rewarded));
  });
}
