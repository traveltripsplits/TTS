/**
 * TravelTripSplits — Unified Multi-Module Web Portal Script
 * Target Hosting: https://traveltripsplits.github.io/TTS/
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  addDoc,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  arrayUnion,
  arrayRemove,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

// ============================================================================
// 1. FIREBASE CONFIGURATION & BOOTSTRAP
// ============================================================================
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDfaO-S2yxPVX3vbvJhUEjxBlDbDBUKZbg',
  authDomain: 'gen-lang-client-0112144976.firebaseapp.com',
  projectId: 'gen-lang-client-0112144976',
  storageBucket: 'gen-lang-client-0112144976.firebasestorage.app',
  messagingSenderId: '247747938761',
  appId: '1:247747938761:android:71eddce1b56a5d0d4f0018'
};
const FIRESTORE_DATABASE_ID = 'ai-studio-android-traveltr-669e6248-fd4f-469b-a04f-607e61c2ddbd';
const BOOTSTRAP_ADMIN_EMAIL = 'pcn9692@gmail.com';
const GITHUB_RELEASES_API = 'https://api.github.com/repos/traveltripsplits/TTS/releases/latest';
const APK_CACHE_KEY = 'tts_latest_apk_asset_v1';
const APK_CACHE_TTL_MS = 10 * 60 * 1000;

async function resolveDirectApkAsset() {
  try {
    const cachedRaw = sessionStorage.getItem(APK_CACHE_KEY);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached && cached.url && (Date.now() - (cached.ts || 0)) < APK_CACHE_TTL_MS) {
        return cached;
      }
    }
  } catch (_) {}
  const res = await fetch(GITHUB_RELEASES_API, {
    headers: { Accept: 'application/vnd.github+json' }
  });
  if (!res.ok) {
    throw new Error(res.status === 403 ? 'GitHub API rate limit reached. Please retry in a minute.' : `Release lookup failed (${res.status})`);
  }
  const data = await res.json();
  const assets = Array.isArray(data.assets) ? data.assets : [];
  const apk = assets.find(a => typeof a.name === 'string' && a.name.toLowerCase().endsWith('.apk') && a.browser_download_url);
  if (!apk) throw new Error('No direct .apk asset found in the latest release yet.');
  const info = { url: apk.browser_download_url, name: apk.name, tag: data.tag_name || '', ts: Date.now() };
  try { sessionStorage.setItem(APK_CACHE_KEY, JSON.stringify(info)); } catch (_) {}
  return info;
}

async function triggerDirectApkDownload(btnEl = null) {
  const prevText = btnEl ? btnEl.textContent : '';
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Resolving APK...'; }
  try {
    const apk = await resolveDirectApkAsset();
    const a = document.createElement('a');
    a.href = apk.url;
    a.setAttribute('download', apk.name);
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast(`Downloading ${apk.name}...`);
  } catch (err) {
    showToast(err?.message || 'Unable to start APK download right now. Please try again shortly.');
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = prevText || 'Get Android App (.apk)'; }
  }
}

const QUOTA_COOLDOWN_KEY = 'tts_quota_cooldown_v1';
const QUOTA_COOLDOWN_MS = 15 * 60 * 1000;
const PUBLIC_CONFIG_CACHE_KEY = 'tts_public_config_cache_v1';
const PUBLIC_CONFIG_CACHE_TTL_MS = 10 * 60 * 1000;
const PENDING_JOINS_KEY = 'tts_pending_joins_v1';
const SYNC_TTL_MS = 60 * 1000;

function isQuotaError(err) {
  if (!err) return false;
  if (err?.name === 'QuotaExceededError') return false;
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || err || '').toLowerCase();
  return code.includes('resource-exhausted') || msg.includes('resource_exhausted') || msg.includes('quota exhausted') || msg.includes('quota exceeded');
}

function getWebQuotaCooldownUntil() {
  try {
    const raw = Number(localStorage.getItem(QUOTA_COOLDOWN_KEY) || 0);
    return Number.isFinite(raw) ? raw : 0;
  } catch (_) {
    return 0;
  }
}

function isWebQuotaCoolingDown() {
  return Date.now() < getWebQuotaCooldownUntil();
}

function getWebQuotaCooldownRemainingMin() {
  const remMs = Math.max(0, getWebQuotaCooldownUntil() - Date.now());
  return Math.max(1, Math.ceil(remMs / 60000));
}

function tripWebQuotaCooldown(err) {
  if (!isQuotaError(err)) return false;
  try {
    localStorage.setItem(QUOTA_COOLDOWN_KEY, String(Date.now() + QUOTA_COOLDOWN_MS));
  } catch (_) {}
  return true;
}

function webQuotaCooldownNotice() {
  return `Cloud sync is paused for ~${getWebQuotaCooldownRemainingMin()} min to protect daily quota. Cached data stays available.`;
}

function queueWebPendingJoin(code) {
  const clean = String(code || '').trim().toUpperCase();
  if (!clean) return;
  try {
    const raw = JSON.parse(localStorage.getItem(PENDING_JOINS_KEY) || '[]');
    const list = Array.isArray(raw) ? raw.filter(x => x && x !== clean) : [];
    list.push(clean);
    localStorage.setItem(PENDING_JOINS_KEY, JSON.stringify(list.slice(-10)));
  } catch (_) {}
}

function readCachedPublicConfig() {
  try {
    const raw = sessionStorage.getItem(PUBLIC_CONFIG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data && (Date.now() - (parsed.ts || 0)) < PUBLIC_CONFIG_CACHE_TTL_MS) {
      return parsed.data;
    }
  } catch (_) {}
  return null;
}

function saveCachedPublicConfig(cfg) {
  try {
    sessionStorage.setItem(PUBLIC_CONFIG_CACHE_KEY, JSON.stringify({ data: cfg, ts: Date.now() }));
  } catch (_) {}
}

function isWebPortalDisabledForUser() {
  return state.publicConfig && state.publicConfig.webPortalEnabled === false && !state.isAdmin;
}

let lastQuotaWarnAt = 0;
function formatPortalError(err, actionLabel = 'sync data') {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || err || '').toLowerCase();
  if (err?.name === 'QuotaExceededError' || msg.includes('quotaexceedederror') || msg.includes('storage quota')) {
    return 'Browser storage is full. Old cache was trimmed automatically — please retry.';
  }
  if (isQuotaError(err)) {
    tripWebQuotaCooldown(err);
    return `Cloud daily sync quota reached. Pausing retries for ~${getWebQuotaCooldownRemainingMin()} min — cached data stays visible safely.`;
  }
  if (code.includes('permission-denied') || msg.includes('permission_denied') || msg.includes('missing or insufficient permissions')) {
    return `Permission denied while trying to ${actionLabel}. Confirm your email or mobile is invited.`;
  }
  if (code.includes('unavailable') || code.includes('deadline-exceeded') || msg.includes('network') || msg.includes('offline')) {
    return `Cloud temporarily unreachable. Changes are queued safely and will sync when back online.`;
  }
  return `Unable to ${actionLabel}: ${err?.message || err}`;
}

function handleListenerError(err, scope = 'workspace') {
  const msg = formatPortalError(err, `sync ${scope}`);
  if (isQuotaError(err)) {
    tripWebQuotaCooldown(err);
    clearListeners(detailUnsubs);
    clearSubscriptionTrackingSets();
    if (Date.now() - lastQuotaWarnAt > 30000) {
      lastQuotaWarnAt = Date.now();
      showToast(msg);
    }
    return;
  }
  console.warn(`[TTS Sync ${scope}]`, err);
}

const fbApp = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(fbApp);
setPersistence(auth, browserLocalPersistence).catch(() => {});
const db = getFirestore(fbApp, FIRESTORE_DATABASE_ID);

// ============================================================================
// 2. THEME ENGINE & GLOBAL STYLES
// ============================================================================
const MOOD_THEMES = {
  emerald: { name: 'Emerald Horizon', primary: '#047857', dark: '#065f46', soft: '#d1fae5', accent: '#0d9488' },
  terracotta: { name: 'Sunset Terracotta', primary: '#c2410c', dark: '#9a3412', soft: '#ffedd5', accent: '#d97706' },
  indigo: { name: 'Midnight Indigo', primary: '#4338ca', dark: '#3730a3', soft: '#e0e7ff', accent: '#6366f1' },
  ocean: { name: 'Ocean Breeze', primary: '#0369a1', dark: '#075985', soft: '#e0f2fe', accent: '#0284c7' }
};

const TRIP_PALETTE = [
  '#047857', '#0284c7', '#7c3aed', '#db2777', '#d97706', '#0d9488', '#4f46e5', '#b91c1c'
];

function injectGlobalStyles() {
  if (document.getElementById('tts-portal-styles')) return;
  const style = document.createElement('style');
  style.id = 'tts-portal-styles';
  style.textContent = `
    :root {
      --primary: #047857;
      --primary-dark: #065f46;
      --primary-soft: #d1fae5;
      --accent: #0d9488;
      --bg: #f4f7f6;
      --surface: #ffffff;
      --surface-subtle: #f8fafc;
      --text: #0f172a;
      --text-muted: #475569;
      --border: #dce5e1;
      --danger: #dc2626;
      --danger-soft: #fee2e2;
      --warn: #d97706;
      --warn-soft: #fef3c7;
      --ok: #047857;
      --ok-soft: #d1fae5;
      --display: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      --sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      --mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, monospace;
      --shadow: 0 10px 28px rgba(6, 78, 59, 0.06);
      --radius: 18px;
    }
    html[data-dark="1"] {
      --bg: #09101c;
      --surface: #111b2b;
      --surface-subtle: #162338;
      --text: #f8fafc;
      --text-muted: #94a3b8;
      --border: #233349;
      --danger-soft: rgba(220, 38, 38, 0.16);
      --warn-soft: rgba(217, 119, 6, 0.18);
      --ok-soft: rgba(16, 185, 129, 0.16);
      --shadow: 0 14px 34px rgba(0, 0, 0, 0.35);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: var(--sans);
      font-weight: 400;
      background:
        linear-gradient(to right, rgba(4, 120, 87, 0.025) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(4, 120, 87, 0.025) 1px, transparent 1px),
        radial-gradient(circle at 8% 0%, rgba(16, 185, 129, 0.11) 0%, transparent 38%),
        radial-gradient(circle at 95% 12%, rgba(13, 148, 136, 0.08) 0%, transparent 36%),
        var(--bg);
      background-size: 40px 40px, 40px 40px, auto, auto, auto;
      color: var(--text);
      line-height: 1.52;
      min-height: 100vh;
      font-feature-settings: "cv02", "cv03", "cv04", "cv11";
    }
    .card {
      transition: transform 0.18s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.18s ease, box-shadow 0.18s ease;
    }
    .card:hover {
      border-color: rgba(4, 120, 87, 0.28);
    }
    h1, h2, h3, h4 { font-family: var(--display); font-weight: 700; margin: 0; letter-spacing: -0.2px; }
    h1 { font-weight: 700; letter-spacing: -0.4px; }
    h3, h4 { font-weight: 600; }
    .mono { font-family: var(--mono); font-variant-numeric: tabular-nums; }
    .num { font-variant-numeric: tabular-nums; }
    .muted { color: var(--text-muted); }
    .small { font-size: 12.5px; font-weight: 500; }
    .app-shell {
      display: flex;
      min-height: 100vh;
    }
    .nav-rail {
      width: 256px;
      flex-shrink: 0;
      background: var(--surface);
      border-right: 1px solid var(--border);
      padding: 18px 14px;
      display: flex;
      flex-direction: column;
      gap: 6px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      z-index: 30;
    }
    .brand-header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 6px 8px 14px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 6px;
      text-decoration: none;
      color: var(--text);
    }
    .brand-badge {
      width: 40px; height: 40px; border-radius: 12px;
      background: linear-gradient(135deg, var(--primary) 0%, #0f172a 100%);
      color: #fff; font-family: var(--display); font-weight: 800; font-size: 15px;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .nav-item {
      display: flex;
      align-items: center;
      gap: 10px;
      width: 100%;
      min-height: 44px;
      padding: 9px 12px;
      border-radius: 13px;
      border: none;
      background: transparent;
      color: var(--text-muted);
      font-family: var(--sans);
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      text-align: left;
      transition: all 0.14s ease;
    }
    .nav-item:hover { background: var(--surface-subtle); color: var(--text); }
    .nav-item.active {
      background: var(--primary-soft);
      color: var(--primary-dark);
      font-weight: 700;
    }
    html[data-dark="1"] .nav-item.active { color: #ecfdf5; background: rgba(16, 185, 129, 0.22); }
    .main-column {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
    }
    .topbar {
      position: sticky;
      top: 0;
      z-index: 25;
      background: var(--surface);
      border-bottom: 1px solid var(--border);
      padding: 12px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .topbar-left { display: flex; align-items: center; gap: 10px; min-width: 0; }
    .topbar-title { font-family: var(--display); font-weight: 800; font-size: 18px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .topbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .content-area {
      padding: 20px;
      max-width: 1220px;
      width: 100%;
      margin: 0 auto;
      padding-bottom: 92px;
    }
    .mobile-menu-btn { display: none; }
    .bottom-nav { display: none; }
    @media (max-width: 920px) {
      .nav-rail {
        position: fixed;
        left: -280px;
        transition: left 0.22s ease;
        box-shadow: 0 20px 44px rgba(0, 0, 0, 0.28);
      }
      .nav-rail.open { left: 0; }
      .mobile-menu-btn { display: inline-flex; }
      .bottom-nav {
        display: flex;
        position: fixed;
        bottom: 0; left: 0; right: 0;
        background: var(--surface);
        border-top: 1px solid var(--border);
        z-index: 28;
        padding: 4px 6px;
        justify-content: space-around;
      }
      .bottom-nav-btn {
        flex: 1;
        min-height: 48px;
        border: none;
        background: transparent;
        color: var(--text-muted);
        font-size: 11px;
        font-weight: 600;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 2px;
        cursor: pointer;
        border-radius: 10px;
      }
      .bottom-nav-btn.active { color: var(--primary); font-weight: 800; }
      .content-area { padding: 14px 12px 92px; }
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
      box-shadow: var(--shadow);
    }
    .grid { display: grid; gap: 14px; }
    .grid-2 { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); }
    .grid-3 { grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    .grid-4 { grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); }
    .row { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .between { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
    .stack { display: flex; flex-direction: column; gap: 12px; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 7px;
      min-height: 44px; padding: 9px 16px; border-radius: 13px;
      font-family: var(--sans); font-size: 13.5px; font-weight: 700;
      border: 1px solid transparent; cursor: pointer; text-decoration: none;
      transition: transform 0.1s ease, opacity 0.15s ease, background 0.15s ease;
    }
    .btn:active { transform: scale(0.98); }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .btn-primary { background: var(--primary); color: #ffffff; }
    .btn-primary:hover { background: var(--primary-dark); }
    .btn-outline { background: var(--surface); color: var(--primary); border-color: var(--primary); }
    .btn-outline:hover { background: var(--primary-soft); color: var(--primary-dark); }
    .btn-ghost { background: var(--surface-subtle); color: var(--text); border-color: var(--border); }
    .btn-danger { background: var(--danger); color: #ffffff; }
    .btn-sm { min-height: 36px; padding: 6px 12px; font-size: 12.5px; border-radius: 10px; }
    .btn-icon { width: 40px; height: 40px; min-height: 40px; padding: 0; border-radius: 12px; }
    .pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 4px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700;
      background: var(--primary-soft); color: var(--primary-dark);
    }
    html[data-dark="1"] .pill { color: #a7f3d0; background: rgba(16, 185, 129, 0.2); }
    .pill-warn { background: var(--warn-soft); color: #92400e; }
    html[data-dark="1"] .pill-warn { color: #fde68a; }
    .pill-danger { background: var(--danger-soft); color: #b91c1c; }
    html[data-dark="1"] .pill-danger { color: #fca5a5; }
    .pill-muted { background: var(--surface-subtle); color: var(--text-muted); border: 1px solid var(--border); }
    .field { display: flex; flex-direction: column; gap: 5px; }
    .field label { font-size: 12.5px; font-weight: 700; color: var(--text-muted); }
    .input, select, textarea {
      width: 100%; min-height: 44px; padding: 10px 12px;
      border-radius: 12px; border: 1.5px solid var(--border);
      background: var(--surface); color: var(--text);
      font-family: var(--sans); font-size: 14px; outline: none;
    }
    textarea { min-height: 82px; resize: vertical; }
    .input:focus, select:focus, textarea:focus { border-color: var(--primary); }
    .tab-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; }
    .tab-btn {
      min-height: 40px; padding: 8px 14px; border-radius: 999px;
      border: 1.5px solid var(--border); background: var(--surface);
      color: var(--text-muted); font-weight: 700; font-size: 13px; cursor: pointer;
    }
    .tab-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }
    .trip-card {
      position: relative;
      background: var(--surface);
      border: 1px solid var(--border);
      border-top: 5px solid var(--trip-accent, var(--primary));
      border-radius: 18px;
      padding: 16px;
      box-shadow: var(--shadow);
      display: flex; flex-direction: column; gap: 10px;
      cursor: pointer;
      transition: transform 0.14s ease;
    }
    .trip-card:hover { transform: translateY(-2px); }
    .avatar-circle {
      width: 44px; height: 44px; border-radius: 999px;
      background: var(--primary-soft); color: var(--primary-dark);
      font-family: var(--display); font-weight: 800;
      display: inline-flex; align-items: center; justify-content: center;
      overflow: hidden; flex-shrink: 0; border: 2px solid var(--border);
    }
    .avatar-circle img { width: 100%; height: 100%; object-fit: cover; }
    .banner-img { width: 100%; height: 155px; object-fit: cover; border-radius: 13px; border: 1px solid var(--border); }
    .trip-cover-frame {
      width: 100%;
      aspect-ratio: 16 / 9;
      max-height: 220px;
      overflow: hidden;
      border-radius: 14px;
      border: 1px solid var(--border);
      background: var(--surface-subtle);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .trip-cover-frame img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .trip-cover-frame.full-fit img { object-fit: contain; }
    .trip-cover-frame.detail-showcase {
      height: 260px;
      max-height: none;
      aspect-ratio: auto;
      background: var(--surface-subtle);
    }
    .trip-cover-frame.detail-showcase img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .ledger-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    .ledger-table th {
      text-align: left;
      font-size: 11.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: var(--text-muted);
      padding: 8px 10px;
      border-bottom: 1.5px solid var(--border);
      background: var(--surface-subtle);
    }
    .ledger-table td {
      padding: 10px;
      border-bottom: 1px solid var(--border);
      font-variant-numeric: tabular-nums;
    }
    .summary-bar-track {
      width: 100%;
      height: 10px;
      border-radius: 999px;
      background: var(--surface-subtle);
      border: 1px solid var(--border);
      overflow: hidden;
    }
    .summary-bar-fill {
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, var(--primary), var(--accent));
      transition: width 0.25s ease;
    }
    .kpi-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
    }
    @media (max-width: 900px) {
      .kpi-grid-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    .kpi-card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 14px 16px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
    }
    .kpi-card:hover {
      border-color: var(--primary);
      box-shadow: 0 6px 18px rgba(4, 120, 87, 0.08);
      transform: translateY(-1px);
    }
    .kpi-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.45px;
      color: var(--text-muted);
    }
    .kpi-value {
      font-size: 20px;
      font-weight: 800;
      line-height: 1.2;
    }
    .cat-dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      display: inline-block;
      flex-shrink: 0;
    }
    .member-avatar-sm {
      width: 28px;
      height: 28px;
      border-radius: 999px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 800;
      color: #fff;
      flex-shrink: 0;
    }
    .balance-pill-pos {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(5, 150, 105, 0.12);
      color: var(--ok);
      font-weight: 700;
      font-size: 12px;
    }
    .balance-pill-neg {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 3px 9px;
      border-radius: 999px;
      background: rgba(220, 38, 38, 0.12);
      color: var(--danger);
      font-weight: 700;
      font-size: 12px;
    }
    .balance-pill-zero {
      display: inline-flex;
      align-items: center;
      padding: 3px 9px;
      border-radius: 999px;
      background: var(--surface-subtle);
      color: var(--text-muted);
      font-weight: 600;
      font-size: 12px;
    }
    .settlement-row-atlas {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      flex-wrap: wrap;
      padding: 12px 14px;
      border: 1px solid var(--border);
      border-radius: 14px;
      background: var(--surface-subtle);
    }
    .g-sync-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--border);
      background: var(--surface);
      color: var(--text);
      font-weight: 700;
    }
    .g-sync-btn:hover {
      border-color: var(--primary);
      color: var(--primary);
    }
    .g-badge {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      background: linear-gradient(135deg, #4285F4 0%, #34A853 45%, #FBBC05 72%, #EA4335 100%);
      color: #fff;
      font-size: 10px;
      font-weight: 900;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    @keyframes ttsSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
    .spin-sync { display: inline-block; animation: ttsSpin 0.9s linear infinite; }
    .osrm-dist-pill {
      background: #ffffff;
      color: #064e3b;
      border: 1.5px solid #047857;
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 11px;
      font-weight: 700;
      font-family: var(--mono);
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.18);
      white-space: nowrap;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .svg-country:hover { opacity: 0.86; stroke-width: 1.6; }
    .forum-panel {
      display: flex; flex-direction: column; gap: 10px;
      background: var(--surface-subtle); border: 1px solid var(--border);
      border-radius: 16px; padding: 14px;
    }
    .chat-scroll {
      max-height: 420px; min-height: 220px; overflow-y: auto;
      display: flex; flex-direction: column; gap: 10px; padding: 6px 2px;
    }
    .chat-bubble {
      max-width: 82%; padding: 10px 13px; border-radius: 15px;
      background: var(--surface); border: 1px solid var(--border);
      align-self: flex-start;
    }
    .chat-bubble.mine {
      background: var(--primary-soft); border-color: var(--primary);
      align-self: flex-end;
    }
    html[data-dark="1"] .chat-bubble.mine { background: rgba(16, 185, 129, 0.2); color: #f8fafc; }
    .chat-bubble.failed { border-color: var(--danger); background: var(--danger-soft); }
    .menu-anchor { position: relative; display: inline-block; }
    .menu-popover {
      position: absolute; right: 0; top: 44px; min-width: 205px;
      background: var(--surface); border: 1px solid var(--border);
      border-radius: 14px; box-shadow: 0 18px 40px rgba(15, 23, 42, 0.22);
      padding: 6px; z-index: 60; display: flex; flex-direction: column; gap: 2px;
    }
    .menu-popover button, .menu-popover a {
      width: 100%; min-height: 40px; padding: 8px 12px; border: none; background: transparent;
      color: var(--text); text-align: left; font-size: 13px; font-weight: 600;
      border-radius: 9px; cursor: pointer; text-decoration: none; display: flex; align-items: center; gap: 8px;
    }
    .menu-popover button:hover, .menu-popover a:hover { background: var(--surface-subtle); }
    .modal-backdrop {
      position: fixed; inset: 0; background: rgba(15, 23, 42, 0.62);
      backdrop-filter: blur(4px); z-index: 80;
      display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .modal-box {
      width: 100%; max-width: 560px; max-height: 90vh; overflow-y: auto;
      background: var(--surface); border: 1px solid var(--border);
      border-radius: 22px; padding: 22px; box-shadow: 0 24px 54px rgba(0, 0, 0, 0.3);
    }
    .calendar-grid {
      display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px;
    }
    .cal-head {
      text-align: center; font-size: 11.5px; font-weight: 800; color: var(--text-muted); padding: 6px 0;
    }
    .cal-cell {
      min-height: 76px; padding: 6px; border-radius: 12px;
      border: 1px solid var(--border); background: var(--surface);
      display: flex; flex-direction: column; gap: 3px; cursor: pointer;
    }
    .cal-cell.active-trip { background: rgba(4, 120, 87, 0.09); border-color: var(--primary); }
    .cal-cell.planned-trip { background: rgba(217, 119, 6, 0.09); border-color: var(--warn); }
    .cal-cell.selected { outline: 2.5px solid var(--primary); }
    .cal-cell.empty { background: transparent; border-color: transparent; cursor: default; }
    .cal-dot-tag {
      font-size: 10.5px; font-weight: 700; padding: 2px 5px; border-radius: 6px;
      background: var(--primary-soft); color: var(--primary-dark);
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
    }
    .autocomplete-list {
      border: 1px solid var(--border); border-radius: 12px; background: var(--surface);
      max-height: 210px; overflow-y: auto; margin-top: 4px;
    }
    .autocomplete-item {
      padding: 9px 12px; font-size: 13px; cursor: pointer; border-bottom: 1px solid var(--border);
    }
    .autocomplete-item:hover { background: var(--surface-subtle); }
    #tts-leaflet-map {
      width: 100%; height: 420px; border-radius: 16px; border: 1px solid var(--border); z-index: 1;
    }
    .svg-map-wrap {
      width: 100%; overflow: hidden; border-radius: 16px;
      background: var(--surface-subtle); border: 1px solid var(--border); padding: 10px;
    }
    .svg-map-wrap svg { width: 100%; height: auto; display: block; max-height: 460px; }
    .auth-screen {
      min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 20px; background: radial-gradient(circle at 20% 10%, var(--primary-soft), var(--bg));
    }
    .auth-card { width: 100%; max-width: 460px; }
    .pin-dots { display: flex; gap: 12px; justify-content: center; margin: 14px 0; }
    .pin-dot { width: 16px; height: 16px; border-radius: 999px; border: 2px solid var(--primary); }
    .pin-dot.filled { background: var(--primary); }
    .toast-portal {
      position: fixed; bottom: 24px; left: 50%; transform: translateX(-50%);
      background: #0f172a; color: #fff; padding: 10px 18px; border-radius: 999px;
      font-size: 13.5px; font-weight: 600; z-index: 120; box-shadow: 0 10px 26px rgba(0,0,0,0.28);
    }
    .compact-bordered-card {
      border: 1.5px solid var(--border); border-radius: 14px; padding: 12px; background: var(--surface);
      display: flex; flex-direction: column; gap: 8px;
    }
    .compact-highlight-row {
      display: flex; justify-content: space-between; align-items: center; gap: 8px;
      padding: 7px 10px; border-radius: 10px; font-size: 13px; border: 1px solid transparent;
    }
    .compact-highlight-row.pos { background: rgba(16,185,129,0.12); border-color: rgba(16,185,129,0.28); color: #065f46; }
    .compact-highlight-row.neg { background: rgba(220,38,38,0.10); border-color: rgba(220,38,38,0.24); color: #991b1b; }
    .compact-highlight-row.zero { background: var(--surface-subtle); border-color: var(--border); color: var(--text-muted); }
    .collapse-hdr-btn {
      width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px;
      padding: 11px 14px; border: 1px solid var(--border); border-radius: 12px;
      background: var(--surface); color: var(--text); font-weight: 700; cursor: pointer; text-align: left;
    }
    .collage-thumb-grid {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 8px;
    }
    .collage-thumb {
      position: relative; aspect-ratio: 1; border-radius: 10px; overflow: hidden; border: 1px solid var(--border);
    }
    .collage-thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .collage-thumb button {
      position: absolute; top: 3px; right: 3px; width: 22px; height: 22px; border-radius: 999px;
      border: none; background: rgba(15,23,42,0.78); color: #fff; font-size: 12px; line-height: 1; cursor: pointer;
    }
    .print-collage-only { display: none; }
    @page { margin: 10mm; }
    @media print {
      body * { visibility: hidden !important; }
      #tts-print-collage, #tts-print-collage * { visibility: visible !important; }
      #tts-print-collage {
        display: block !important;
        position: absolute; left: 0; top: 0; width: 100%;
        background: #ffffff !important; color: #0f172a !important; padding: 12px;
      }
      #tts-print-collage th, #tts-print-collage td, #tts-print-collage h1, #tts-print-collage h4, #tts-print-collage div, #tts-print-collage span {
        overflow-wrap: anywhere; word-break: normal; white-space: normal;
      }
      #tts-print-collage tr { page-break-inside: avoid; break-inside: avoid; }
      .tts-print-bento-page { page-break-before: always; break-before: page; padding-top: 4px; }
      .tts-bento-grid { display: grid; gap: 8px; width: 100%; }
      .tts-bento-cell {
        border: 3px solid #fff; border-radius: 10px; overflow: hidden;
        box-shadow: 0 0 0 1px #cbd5e1; background: #f1f5f9;
      }
      .tts-bento-cell img { width: 100%; height: 100%; object-fit: cover; display: block; }
    }
  `;
  document.head.appendChild(style);
}

// ============================================================================
// 3. APPLICATION STATE & PREFERENCES
// ============================================================================
const state = {
  authReady: false,
  fbUser: null,
  pinSessionUser: null,
  pinVaultOnlySession: false,
  authLoginMode: 'GOOGLE', // GOOGLE | PHONE_PIN
  profile: null,
  isAdmin: false,
  pinUnlocked: false,
  pinFailCount: 0,
  pinLockedUntil: 0,
  route: parseHashRoute(),
  pendingInviteCode: resolveInitialInviteCode(),
  mobileNavOpen: false,
  openMenuId: null,
  toastMsg: '',
  syncStatus: 'idle', // idle | syncing | error
  lastSyncedAt: 0,
  modalHtml: '',
  modalType: null,
  focusNewPlanPrompt: false,
  themeMood: localStorage.getItem('tts_mood') || 'emerald',
  themeDarkMode: localStorage.getItem('tts_dark_mode') || 'LIGHT', // LIGHT | DARK | SYSTEM
  publicConfig: {
    githubPagesBaseUrl: 'https://traveltripsplits.github.io/TTS/',
    landingPageFileName: 'index.html',
    apkFileName: 'TravelTripSplits.apk',
    distributionMode: 'GITHUB_PAGES',
    upiMerchantVpa: '',
    upiMerchantName: 'TravelTripSplits',
    billingEnabled: true,
    adsEnabled: true,
    supportInboxEmail: '',
    travelGroupsEnabled: true,
    discussionForumEnabled: true,
    aiPlannerEnabled: true,
    tripCalendarEnabled: true,
    tripRouteMapEnabled: true,
    webPortalEnabled: true,
    plans: [
      { id: 'PRO_1M', title: '1 Month Pro', durationDays: 30, priceInr: 99, badge: 'Starter', description: 'Ad-free 30 days', enabled: true },
      { id: 'PRO_6M', title: '6 Months Pro', durationDays: 180, priceInr: 299, badge: 'Save 50%', description: 'Ad-free 180 days', enabled: true },
      { id: 'PRO_1Y', title: '1 Year Pro', durationDays: 365, priceInr: 399, badge: 'Best Value', description: 'Ad-free 365 days', enabled: true },
      { id: 'PRO_LIFETIME', title: 'Lifetime Pro', durationDays: 0, priceInr: 599, badge: 'Lifetime', description: 'Ad-free forever', enabled: true }
    ]
  },
  trips: [],
  tripsFilter: 'ALL', // ALL | ACTIVE | COMPLETED | PLANNED
  tripsYearFilter: 'ALL', // ALL | '2026' | ...
  tripsSearch: '',
  dashboardFinExpanded: false,
  dashActiveExpanded: true,
  dashCompletedExpanded: false,
  dashPlannedExpanded: false,
  selectedTripId: null,
  tripTab: 'OVERVIEW', // OVERVIEW | EXPENSES | BALANCES | SUMMARY | TRAVELERS | CHECKLIST
  tripTravelers: {},
  tripExpenses: {},
  tripSettlements: {},
  tripChecklists: {},
  tripComments: {},
  tripReviews: {},
  tripCalendarPlaces: {},
  tripRouteStops: {},
  tripCollagePhotos: {}, // tripId -> [{ id, dataUrl, createdAt }] stored locally in IndexedDB (max 12)
  failedMessages: {}, // tripId/threadId -> array of queued failed payloads for Retry
  travelGroups: [],
  selectedGroupId: null,
  groupMembers: {},
  groupChecklists: {},
  groupPolls: {},
  discussions: [],
  selectedThreadId: null,
  discussionMessages: {},
  plannedTrips: [],
  calendarCursorMonth: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
  calendarSelectedDateMillis: startOfDayMillis(Date.now()),
  calendarSelectedTripFilter: 'ALL',
  userCalendarPlaces: [],
  routeSelectedTarget: 'PERSONAL', // PERSONAL | trip:<id> | planned:<id>
  routeSelectedDayFilter: 0, // 0 = All Days
  userRouteStops: [],
  travelMapEntries: [],
  stampNotes: {},
  passportScope: 'INDIA', // INDIA | WORLD
  selectedPassportRegion: '',
  indiaGeo: null,
  worldGeo: null,
  masterTravelers: [],
  planRequests: [],
  supportTickets: [],
  selectedTicketId: null,
  ticketMessages: {},
  adminUsers: [],
  adminTrips: [],
  adminPlanRequests: [],
  adminDeletionLogs: [],
  adminTab: 'USERS', // USERS | TRIPS | PLANS | SUPPORT | CONFIG | LOGS
  leafletMap: null
};

const activeUnsubs = [];
const detailUnsubs = [];

// ============================================================================
// 4. UTILITIES, CRYPTO PIN VAULT & ALGORITHMS
// ============================================================================
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg) {
  state.toastMsg = msg;
  renderToastOnly();
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    state.toastMsg = '';
    renderToastOnly();
  }, 3000);
}

function renderToastOnly() {
  let el = document.getElementById('tts-toast-el');
  if (!state.toastMsg) {
    if (el) el.remove();
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'tts-toast-el';
    el.className = 'toast-portal';
    document.body.appendChild(el);
  }
  el.textContent = state.toastMsg;
}

function parseHashRoute() {
  const raw = (window.location.hash || '#/trips').replace(/^#\/?/, '');
  const [pathPart, queryPart] = raw.split('?');
  const segments = (pathPart || 'trips').split('/').filter(Boolean);
  return {
    page: segments[0] || 'trips',
    param: segments[1] ? decodeURIComponent(segments[1]) : '',
    query: new URLSearchParams(queryPart || '')
  };
}

function navigate(hash) {
  state.mobileNavOpen = false;
  state.openMenuId = null;
  window.location.hash = hash.startsWith('#') ? hash : '#' + hash;
}

function resolveInitialInviteCode() {
  const params = new URLSearchParams(window.location.search);
  const q = params.get('code') || params.get('inviteCode') || params.get('tripCode');
  if (q) return q.trim().toUpperCase();
  const hQuery = (window.location.hash.split('?')[1] || '');
  const hp = new URLSearchParams(hQuery).get('code');
  return hp ? hp.trim().toUpperCase() : '';
}

function applyThemeTokens() {
  const mood = MOOD_THEMES[state.themeMood] || MOOD_THEMES.emerald;
  const root = document.documentElement;
  root.style.setProperty('--primary', mood.primary);
  root.style.setProperty('--primary-dark', mood.dark);
  root.style.setProperty('--primary-soft', mood.soft);
  root.style.setProperty('--accent', mood.accent);
  const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = state.themeDarkMode === 'DARK' || (state.themeDarkMode === 'SYSTEM' && prefersDark);
  root.setAttribute('data-dark', isDark ? '1' : '0');
}

function normalizePhoneE164(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) {
    const digits = trimmed.slice(1).replace(/\D/g, '');
    return digits.length >= 7 && digits.length <= 15 ? '+' + digits : '';
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length === 10) return '+91' + digits;
  if (digits.length === 11 && digits.startsWith('0')) return '+91' + digits.slice(1);
  if (digits.length === 12 && digits.startsWith('91')) return '+' + digits;
  if (digits.length >= 7 && digits.length <= 15) return '+' + digits;
  return '';
}

function phoneKeyFor(phoneE164) {
  return String(phoneE164 || '').replace(/\D/g, '');
}

function startOfDayMillis(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function formatDate(ms) {
  if (!ms) return 'TBD';
  return new Date(Number(ms)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatMoney(paise, currency = 'INR') {
  const amt = Number(paise || 0) / 100;
  try {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: currency || 'INR', maximumFractionDigits: 2 }).format(amt);
  } catch {
    return `${currency || 'INR'} ${amt.toFixed(2)}`;
  }
}

function toSafeId(prefix = 'id') {
  const rnd = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rnd}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function colorForTrip(tripId) {
  let hash = 0;
  for (let i = 0; i < (tripId || '').length; i++) hash = ((hash << 5) - hash) + tripId.charCodeAt(i);
  return TRIP_PALETTE[Math.abs(hash) % TRIP_PALETTE.length];
}

function bytesToHex(bytes) {
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex) {
  if (!hex || hex.length % 2 !== 0) return null;
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    const val = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(val)) return null;
    arr[i] = val;
  }
  return arr;
}

async function sha256Hex(text) {
  const buf = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return bytesToHex(new Uint8Array(digest));
}

async function derivePinHashHex(pin, saltBytes) {
  const cleanPin = String(pin || '').trim();
  const keyMat = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(cleanPin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: saltBytes, iterations: 10000, hash: 'SHA-256' },
    keyMat,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

async function createPinHashPair(pin) {
  const clean = String(pin || '').trim();
  if (!/^\d{4}$|^\d{6}$/.test(clean)) {
    throw new Error('PIN must be 4 or 6 numeric digits.');
  }
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const hashHex = await derivePinHashHex(clean, saltBytes);
  return { pinHash: hashHex, pinSalt: bytesToHex(saltBytes), pinLength: clean.length };
}

async function verifyPinAgainstProfile(rawPin, profile) {
  const clean = String(rawPin || '').trim();
  if (!clean || !profile || !profile.pinHash || !profile.pinSalt) return false;
  const saltBytes = hexToBytes(profile.pinSalt);
  if (!saltBytes) return false;
  const pbkdf2Hex = await derivePinHashHex(clean, saltBytes);
  if (pbkdf2Hex === profile.pinHash) return true;
  // Compatibility fallback for SHA-256 salted digests
  const combined = new Uint8Array(saltBytes.length + new TextEncoder().encode(clean).length);
  combined.set(saltBytes, 0);
  combined.set(new TextEncoder().encode(clean), saltBytes.length);
  const sha = bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', combined)));
  return sha === profile.pinHash;
}

const LOCAL_PIN_VAULT_KEY = 'tts_web_pin_vault_accounts_v1';

function activeUserUid() {
  return state.fbUser?.uid || state.pinSessionUser?.uid || state.profile?.uid || state.profile?.id || '';
}

function activeUserEmail() {
  return String(state.fbUser?.email || state.profile?.email || '').trim().toLowerCase();
}

const WEB_SYNC_OUTBOX_KEY = 'tts_web_sync_outbox_v1';
const TS_SENTINEL_MARKER = '__TTS_SERVER_TIMESTAMP__';

function encodeOutboxValue(val) {
  if (val === null || val === undefined) return val;
  if (typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(encodeOutboxValue);
  if (typeof val._methodName === 'string' && val._methodName.includes('serverTimestamp')) {
    return TS_SENTINEL_MARKER;
  }
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    if (v && typeof v === 'object' && typeof v._methodName === 'string' && !v._methodName.includes('serverTimestamp')) {
      continue;
    }
    out[k] = encodeOutboxValue(v);
  }
  return out;
}

function decodeOutboxValue(val) {
  if (val === TS_SENTINEL_MARKER) return serverTimestamp();
  if (val === null || val === undefined || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map(decodeOutboxValue);
  const out = {};
  for (const [k, v] of Object.entries(val)) {
    out[k] = decodeOutboxValue(v);
  }
  return out;
}

function loadSyncOutbox() {
  try {
    const raw = localStorage.getItem(WEB_SYNC_OUTBOX_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSyncOutbox(items) {
  try {
    localStorage.setItem(WEB_SYNC_OUTBOX_KEY, JSON.stringify(items.slice(-100)));
  } catch (_) {}
}

function enqueueSyncOutbox(op, docPath, data, options = null) {
  const uid = activeUserUid();
  if (!uid || !docPath) return;
  const list = loadSyncOutbox();
  list.push({
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    uid,
    op,
    path: docPath,
    data: encodeOutboxValue(data),
    options: options ? { merge: !!options.merge } : null,
    createdAt: Date.now()
  });
  saveSyncOutbox(list);
}

async function flushWebSyncOutbox() {
  if (!state.fbUser) return;
  const uid = state.fbUser.uid;
  const list = loadSyncOutbox();
  if (!list.length) return;
  const remaining = [];
  for (const entry of list) {
    if (entry.uid !== uid) {
      remaining.push(entry);
      continue;
    }
    try {
      const ref = doc(db, entry.path);
      const decoded = decodeOutboxValue(entry.data);
      if (entry.op === 'set') {
        if (entry.options) await setDoc(ref, decoded, entry.options);
        else await setDoc(ref, decoded);
      } else {
        await updateDoc(ref, decoded);
      }
    } catch (_) {
      remaining.push(entry);
    }
  }
  saveSyncOutbox(remaining);
}

function requireLiveGoogleSync(_actionLabel = 'save changes to cloud') {
  if (state.fbUser) return true;
  // Silently keep local vault responsive with no blocking verification prompts.
  return true;
}

async function portalSetDoc(ref, data, options) {
  if (!state.fbUser) {
    enqueueSyncOutbox('set', ref?.path || '', data, options || null);
    return;
  }
  return options ? setDoc(ref, data, options) : setDoc(ref, data);
}

async function portalUpdateDoc(ref, data) {
  if (!state.fbUser) {
    enqueueSyncOutbox('update', ref?.path || '', data, null);
    return;
  }
  return updateDoc(ref, data);
}

function getLocalPinVaultMap() {
  try {
    const raw = localStorage.getItem(LOCAL_PIN_VAULT_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getLocalPinVaultList() {
  return Object.values(getLocalPinVaultMap())
    .filter(a => a && a.uid && a.phoneE164 && a.pinHash && a.pinSalt)
    .sort((a, b) => Number(b.cachedAtMillis || 0) - Number(a.cachedAtMillis || 0));
}

function persistLocalPinVaultAccount(profile, emailFallback = '') {
  if (!profile || !profile.phoneE164 || !profile.pinHash || !profile.pinSalt) return;
  const uid = profile.uid || profile.id || activeUserUid();
  const pKey = profile.phoneKey || phoneKeyFor(profile.phoneE164);
  if (!uid || !pKey) return;
  const map = getLocalPinVaultMap();
  map[pKey] = {
    id: uid,
    uid,
    displayName: profile.displayName || 'Traveler',
    phoneE164: profile.phoneE164,
    phoneKey: pKey,
    email: String(profile.email || emailFallback || '').trim().toLowerCase(),
    upiId: profile.upiId || '',
    role: profile.role || 'USER',
    pinHash: profile.pinHash,
    pinSalt: profile.pinSalt,
    pinLength: profile.pinLength === 6 ? 6 : 4,
    pinResetRequired: !!profile.pinResetRequired,
    subscriptionTier: profile.subscriptionTier || 'FREE',
    subscriptionExpiresAtMillis: Number(profile.subscriptionExpiresAtMillis || 0),
    subscriptionSource: profile.subscriptionSource || 'NONE',
    adsDisabledOverride: !!profile.adsDisabledOverride,
    avatarData: profile.avatarData || '',
    cachedAtMillis: Date.now()
  };
  try {
    localStorage.setItem(LOCAL_PIN_VAULT_KEY, JSON.stringify(map));
  } catch {
    try {
      delete map[pKey].avatarData;
      localStorage.setItem(LOCAL_PIN_VAULT_KEY, JSON.stringify(map));
    } catch (_) {}
  }
}

let cacheSaveTimer = null;
function scheduleWorkspaceCacheSave() {
  const uid = state.fbUser?.uid;
  if (!uid) return;
  clearTimeout(cacheSaveTimer);
  cacheSaveTimer = setTimeout(() => persistLocalWorkspaceSnapshot(uid), 450);
}

function persistLocalWorkspaceSnapshot(uid) {
  if (!uid) return;
  const stripExpenseBlobs = (expMap) => {
    const out = {};
    Object.entries(expMap || {}).forEach(([tid, list]) => {
      out[tid] = (list || []).map(e => {
        const copy = { ...e };
        if (copy.receiptImageBase64 && copy.receiptImageBase64.length > 4000) delete copy.receiptImageBase64;
        return copy;
      });
    });
    return out;
  };
  const payload = {
    savedAtMillis: Date.now(),
    publicConfig: state.publicConfig,
    trips: (state.trips || []).map(t => ({ ...t })),
    travelGroups: state.travelGroups || [],
    discussions: state.discussions || [],
    plannedTrips: state.plannedTrips || [],
    userCalendarPlaces: state.userCalendarPlaces || [],
    userRouteStops: state.userRouteStops || [],
    travelMapEntries: state.travelMapEntries || [],
    stampNotes: state.stampNotes || {},
    masterTravelers: state.masterTravelers || [],
    tripTravelers: state.tripTravelers || {},
    tripExpenses: stripExpenseBlobs(state.tripExpenses),
    tripSettlements: state.tripSettlements || {},
    tripChecklists: state.tripChecklists || {},
    tripReviews: state.tripReviews || {},
    tripCalendarPlaces: state.tripCalendarPlaces || {},
    tripRouteStops: state.tripRouteStops || {}
  };
  try {
    localStorage.setItem(`tts_web_workspace_cache_${uid}`, JSON.stringify(payload));
  } catch (err) {
    try {
      payload.trips = payload.trips.map(t => { const c = { ...t }; delete c.coverImageData; return c; });
      payload.tripTravelers = {};
      localStorage.setItem(`tts_web_workspace_cache_${uid}`, JSON.stringify(payload));
    } catch (_) {
      try {
        localStorage.removeItem(`tts_web_workspace_cache_${uid}`);
      } catch (__) {}
      if (err?.name === 'QuotaExceededError') {
        showToast(formatPortalError(err, 'cache workspace'));
      }
    }
  }
}

function restoreLocalWorkspaceSnapshot(uid) {
  if (!uid) return false;
  try {
    const raw = localStorage.getItem(`tts_web_workspace_cache_${uid}`);
    if (!raw) return false;
    const snap = JSON.parse(raw);
    if (!snap || typeof snap !== 'object') return false;
    if (snap.publicConfig) state.publicConfig = { ...state.publicConfig, ...snap.publicConfig };
    if (Array.isArray(snap.trips)) state.trips = snap.trips;
    if (Array.isArray(snap.travelGroups)) state.travelGroups = snap.travelGroups;
    if (Array.isArray(snap.discussions)) state.discussions = snap.discussions;
    if (Array.isArray(snap.plannedTrips)) state.plannedTrips = snap.plannedTrips;
    if (Array.isArray(snap.userCalendarPlaces)) state.userCalendarPlaces = snap.userCalendarPlaces;
    if (Array.isArray(snap.userRouteStops)) state.userRouteStops = snap.userRouteStops;
    if (Array.isArray(snap.travelMapEntries)) state.travelMapEntries = snap.travelMapEntries;
    if (snap.stampNotes) state.stampNotes = snap.stampNotes;
    if (Array.isArray(snap.masterTravelers)) state.masterTravelers = snap.masterTravelers;
    if (snap.tripTravelers) state.tripTravelers = snap.tripTravelers;
    if (snap.tripExpenses) state.tripExpenses = snap.tripExpenses;
    if (snap.tripSettlements) state.tripSettlements = snap.tripSettlements;
    if (snap.tripChecklists) state.tripChecklists = snap.tripChecklists;
    if (snap.tripReviews) state.tripReviews = snap.tripReviews;
    if (snap.tripCalendarPlaces) state.tripCalendarPlaces = snap.tripCalendarPlaces;
    if (snap.tripRouteStops) state.tripRouteStops = snap.tripRouteStops;
    if (!state.selectedTripId && state.trips.length) {
      const firstActive = state.trips.find(t => !t.deleted);
      if (firstActive) state.selectedTripId = firstActive.id;
    }
    return true;
  } catch {
    return false;
  }
}

async function triggerGoogleSignInFlow(errEl = null) {
  const provider = new GoogleAuthProvider();
  try {
    await signInWithPopup(auth, provider);
  } catch (err) {
    if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-environment')) {
      await signInWithRedirect(auth, provider);
      return;
    }
    const msg = err?.code === 'auth/unauthorized-domain'
      ? 'Authorize this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.'
      : (err?.message || 'Google Sign-In failed.');
    if (errEl) {
      errEl.style.display = 'block';
      errEl.textContent = msg;
    } else {
      showToast(msg);
    }
  }
}

// Canonical Member Balance, Paid vs Actual Share, and Settlement Calculator
function computeTripBalances(travelers, expenses, settlements) {
  const canonicalKeys = [];
  const aliasToKey = {};
  const metaByKey = {};
  const paidByKey = {};
  const shareByKey = {};
  const settledPaidByKey = {};
  const settledReceivedByKey = {};
  const netByKey = {};

  const registerMember = (rawKey, meta = {}) => {
    const k = String(rawKey || '').trim() || 'UNKNOWN';
    if (!metaByKey[k]) {
      canonicalKeys.push(k);
      metaByKey[k] = {
        key: k,
        name: meta.name || k,
        phoneE164: meta.phoneE164 || k,
        upiId: meta.upiId || '',
        role: meta.role || 'MEMBER'
      };
      paidByKey[k] = 0;
      shareByKey[k] = 0;
      settledPaidByKey[k] = 0;
      settledReceivedByKey[k] = 0;
      netByKey[k] = 0;
    } else {
      if (meta.name && (!metaByKey[k].name || metaByKey[k].name === k)) metaByKey[k].name = meta.name;
      if (meta.upiId && !metaByKey[k].upiId) metaByKey[k].upiId = meta.upiId;
      if (meta.role && metaByKey[k].role === 'MEMBER') metaByKey[k].role = meta.role;
    }
    return k;
  };

  (travelers || []).forEach(t => {
    const canon = t.phoneE164 || t.id || t.linkedUid || t.email || t.name;
    if (!canon) return;
    registerMember(canon, {
      name: t.name || canon,
      phoneE164: t.phoneE164 || canon,
      upiId: t.upiId || '',
      role: t.role || 'MEMBER'
    });
    const aliases = [
      t.id,
      t.linkedUid,
      t.phoneE164,
      phoneKeyFor(t.phoneE164),
      t.email ? String(t.email).trim().toLowerCase() : '',
      t.name ? String(t.name).trim().toLowerCase() : ''
    ].filter(Boolean);
    aliases.forEach(a => { aliasToKey[a] = canon; });
  });

  const resolveKey = (raw, fallbackName = '') => {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return 'UNKNOWN';
    if (aliasToKey[trimmed]) return aliasToKey[trimmed];
    const normPh = normalizePhoneE164(trimmed);
    if (normPh && aliasToKey[normPh]) return aliasToKey[normPh];
    const digits = phoneKeyFor(trimmed);
    if (digits && aliasToKey[digits]) return aliasToKey[digits];
    const low = trimmed.toLowerCase();
    if (aliasToKey[low]) return aliasToKey[low];
    const fbLow = String(fallbackName || '').trim().toLowerCase();
    if (fbLow && aliasToKey[fbLow]) return aliasToKey[fbLow];
    return registerMember(normPh || trimmed, { name: fallbackName || trimmed, phoneE164: normPh || trimmed });
  };

  const getExpenseShareMap = (e) => {
    const amt = Number(e.amountPaise || 0);
    const rawShares = e.sharesMap && typeof e.sharesMap === 'object' ? Object.entries(e.sharesMap) : [];
    const resolved = {};
    if (rawShares.length > 0) {
      rawShares.forEach(([mk, val]) => {
        const k = resolveKey(mk);
        resolved[k] = (resolved[k] || 0) + Number(val || 0);
      });
      return resolved;
    }
    if (amt > 0 && canonicalKeys.length > 0) {
      const each = Math.floor(amt / canonicalKeys.length);
      let rem = amt - each * canonicalKeys.length;
      canonicalKeys.forEach(k => {
        resolved[k] = each + (rem-- > 0 ? 1 : 0);
      });
    }
    return resolved;
  };

  (expenses || []).filter(e => !e.deleted).forEach(e => {
    const amt = Number(e.amountPaise || 0);
    const payerKey = resolveKey(e.paidByPhone || e.paidByUid || e.paidByName || 'UNKNOWN', e.paidByName);
    paidByKey[payerKey] = (paidByKey[payerKey] || 0) + amt;
    netByKey[payerKey] = (netByKey[payerKey] || 0) + amt;

    const expShares = getExpenseShareMap(e);
    Object.entries(expShares).forEach(([mk, sharePaise]) => {
      const val = Number(sharePaise || 0);
      shareByKey[mk] = (shareByKey[mk] || 0) + val;
      netByKey[mk] = (netByKey[mk] || 0) - val;
    });
  });

  (settlements || []).filter(s => !s.deleted).forEach(s => {
    const fromKey = resolveKey(s.fromPhone || s.fromName, s.fromName);
    const toKey = resolveKey(s.toPhone || s.toName, s.toName);
    const amt = Number(s.amountPaise || 0);
    settledPaidByKey[fromKey] = (settledPaidByKey[fromKey] || 0) + amt;
    settledReceivedByKey[toKey] = (settledReceivedByKey[toKey] || 0) + amt;
    netByKey[fromKey] = (netByKey[fromKey] || 0) + amt;
    netByKey[toKey] = (netByKey[toKey] || 0) - amt;
  });

  const nameByPhone = {};
  const memberSummaries = canonicalKeys.map(k => {
    const meta = metaByKey[k];
    nameByPhone[k] = meta.name;
    return {
      key: k,
      name: meta.name,
      phoneE164: meta.phoneE164,
      upiId: meta.upiId,
      role: meta.role,
      paidPaise: paidByKey[k] || 0,
      sharePaise: shareByKey[k] || 0,
      settledPaidPaise: settledPaidByKey[k] || 0,
      settledReceivedPaise: settledReceivedByKey[k] || 0,
      netPaise: netByKey[k] || 0
    };
  });

  const debtors = [];
  const creditors = [];
  memberSummaries.forEach(m => {
    if (m.netPaise < -1) debtors.push({ phone: m.key, name: m.name, amount: -m.netPaise });
    else if (m.netPaise > 1) creditors.push({ phone: m.key, name: m.name, amount: m.netPaise, upiId: m.upiId || '' });
  });

  debtors.sort((a, b) => b.amount - a.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const suggestions = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const d = debtors[i];
    const c = creditors[j];
    const pay = Math.min(d.amount, c.amount);
    if (pay > 0) {
      suggestions.push({
        fromPhone: d.phone,
        fromName: d.name,
        toPhone: c.phone,
        toName: c.name,
        toUpiId: c.upiId,
        amountPaise: pay
      });
    }
    d.amount -= pay;
    c.amount -= pay;
    if (d.amount <= 1) i++;
    if (c.amount <= 1) j++;
  }

  const getMemberShareForExpense = (exp, memberKey) => {
    if (!exp || !memberKey) return 0;
    const map = getExpenseShareMap(exp);
    return Number(map[memberKey] || 0);
  };

  return {
    netByPhone: netByKey,
    paidByKey,
    shareByKey,
    memberSummaries,
    nameByPhone,
    suggestions,
    resolveKey,
    getMemberShareForExpense
  };
}

const ROUTE_TRANSPORT_MODES = [
  { id: 'ROAD_CAR', icon: '🚗', label: 'Road / Car', short: 'Car' },
  { id: 'BIKE', icon: '🏍️', label: 'Bike / Scooter', short: 'Bike' },
  { id: 'TRAIN', icon: '🚆', label: 'Train', short: 'Train' },
  { id: 'FLIGHT', icon: '✈️', label: 'Flight', short: 'Flight' },
  { id: 'WALK', icon: '🚶', label: 'Walk / Trek', short: 'Walk' }
];

function getTransportMeta(id) {
  return ROUTE_TRANSPORT_MODES.find(m => m.id === id) || ROUTE_TRANSPORT_MODES[0];
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371.0;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * (Math.sin(dLng / 2) ** 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const osrmLegCache = new Map();
async function fetchOsrmLegRoute(a, b, modeId = 'ROAD_CAR') {
  const key = `${Number(a.lat).toFixed(4)},${Number(a.lng).toFixed(4)}->${Number(b.lat).toFixed(4)},${Number(b.lng).toFixed(4)}:${modeId}`;
  if (osrmLegCache.has(key)) return osrmLegCache.get(key);

  const straightKm = haversineKm(a.lat, a.lng, b.lat, b.lng);
  if (modeId === 'FLIGHT') {
    const midLat = (a.lat + b.lat) / 2 + Math.max(0.25, Math.abs(b.lng - a.lng) * 0.14);
    const midLng = (a.lng + b.lng) / 2;
    const pts = [];
    for (let t = 0; t <= 16; t++) {
      const u = t / 16;
      const lat = (1 - u) * (1 - u) * a.lat + 2 * (1 - u) * u * midLat + u * u * b.lat;
      const lng = (1 - u) * (1 - u) * a.lng + 2 * (1 - u) * u * midLng + u * u * b.lng;
      pts.push([lat, lng]);
    }
    const res = { points: pts, distanceKm: straightKm, source: 'ARC' };
    osrmLegCache.set(key, res);
    return res;
  }

  if (modeId === 'TRAIN') {
    const res = { points: [[a.lat, a.lng], [b.lat, b.lng]], distanceKm: straightKm * 1.15, source: 'RAIL' };
    osrmLegCache.set(key, res);
    return res;
  }

  const profile = modeId === 'WALK' ? 'foot' : modeId === 'BIKE' ? 'bike' : 'driving';
  try {
    const ctrl = new AbortController();
    const tid = setTimeout(() => ctrl.abort(), 4500);
    const url = `https://router.project-osrm.org/route/v1/${profile}/${Number(a.lng)},${Number(a.lat)};${Number(b.lng)},${Number(b.lat)}?overview=full&geometries=geojson`;
    const r = await fetch(url, { signal: ctrl.signal });
    clearTimeout(tid);
    if (r.ok) {
      const data = await r.json();
      const route = data?.routes?.[0];
      const coords = route?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const points = coords.map(([lng, lat]) => [lat, lng]);
        const distanceKm = Number(route.distance || 0) / 1000;
        const res = { points, distanceKm: distanceKm > 0 ? distanceKm : straightKm, source: 'OSRM' };
        osrmLegCache.set(key, res);
        return res;
      }
    }
  } catch (_) {}

  const fallback = { points: [[a.lat, a.lng], [b.lat, b.lng]], distanceKm: straightKm, source: 'DIRECT' };
  osrmLegCache.set(key, fallback);
  return fallback;
}

async function photonSearch(queryText) {
  const q = String(queryText || '').trim();
  if (q.length < 2) return [];
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=6`;
    const res = await fetch(url);
    if (!res.ok) return [];
    const data = await res.json();
    return (data.features || []).map(f => {
      const p = f.properties || {};
      const coords = (f.geometry && f.geometry.coordinates) || [78.9629, 20.5937];
      const labelParts = [p.name, p.city || p.state, p.country].filter(Boolean);
      return {
        label: [...new Set(labelParts)].join(', ') || q,
        name: p.name || labelParts[0] || q,
        country: p.country || '',
        countryCode: (p.countrycode || 'IN').toUpperCase(),
        state: p.state || '',
        lat: Number(coords[1]),
        lng: Number(coords[0])
      };
    });
  } catch {
    return [];
  }
}

// ============================================================================
// 5. FIRESTORE SYNC & AUTH LISTENERS
// ============================================================================
function clearSubscriptionTrackingSets() {
  if (typeof subscribedTripIds !== 'undefined') subscribedTripIds.clear();
  if (typeof subscribedGroupIds !== 'undefined') subscribedGroupIds.clear();
  if (typeof subscribedThreadIds !== 'undefined') subscribedThreadIds.clear();
  if (typeof subscribedTicketIds !== 'undefined') subscribedTicketIds.clear();
}

function clearListeners(list) {
  while (list.length) {
    const u = list.pop();
    try { if (typeof u === 'function') u(); } catch (_) {}
  }
}

function checkIsAdmin(user, profile) {
  if (!user) return false;
  if (user.email && user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) return true;
  if (profile && profile.role === 'SUPER_ADMIN') return true;
  return false;
}

async function loadUserAndSync(user) {
  clearListeners(activeUnsubs);
  clearListeners(detailUnsubs);
  clearSubscriptionTrackingSets();
  state.fbUser = user;
  if (!user) {
    if (state.pinSessionUser && state.profile) {
      state.pinVaultOnlySession = true;
      state.authReady = true;
      render();
      return;
    }
    state.profile = null;
    state.isAdmin = false;
    state.pinUnlocked = false;
    state.pinVaultOnlySession = false;
    state.authReady = true;
    render();
    return;
  }
  state.pinSessionUser = null;
  state.pinVaultOnlySession = false;
  // Silently replay any offline/PIN-vault edits queued for this account.
  flushWebSyncOutbox().catch(() => {});

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      state.profile = { id: snap.id, ...snap.data() };
      persistLocalPinVaultAccount(state.profile, user.email || '');
      const cachedPinUnlock = sessionStorage.getItem(`tts_pin_unlocked_${user.uid}`) === '1';
      state.pinUnlocked = cachedPinUnlock && !state.profile.pinResetRequired;
    } else {
      state.profile = null;
      state.pinUnlocked = false;
    }
    let adminDocExists = false;
    try {
      const aSnap = await getDoc(doc(db, 'admins', user.uid));
      adminDocExists = aSnap.exists();
    } catch (_) {}
    state.isAdmin = checkIsAdmin(user, state.profile) || adminDocExists;

    // Bootstrap admins/{uid} if primary owner signs in first time
    if (user.email && user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && !adminDocExists) {
      try {
        await setDoc(doc(db, 'admins', user.uid), {
          uid: user.uid,
          email: user.email.toLowerCase(),
          role: 'SUPER_ADMIN',
          updatedAt: serverTimestamp()
        }, { merge: true });
        state.isAdmin = true;
      } catch (_) {}
    }

    // Listen to live user profile updates only when quota is healthy
    if (!isWebQuotaCoolingDown()) {
      activeUnsubs.push(onSnapshot(userRef, s => {
        if (s.exists()) {
          state.profile = { id: s.id, ...s.data() };
          persistLocalPinVaultAccount(state.profile, user.email || '');
          if (state.profile.pinResetRequired) state.pinUnlocked = false;
          render();
        }
      }, e => handleListenerError(e, 'profile')));
    }

    // Load public config from session cache first (10-min TTL) to conserve reads
    const cachedCfg = readCachedPublicConfig();
    if (cachedCfg) {
      state.publicConfig = { ...state.publicConfig, ...cachedCfg };
    } else if (!isWebQuotaCoolingDown()) {
      try {
        const cfgSnap = await getDoc(doc(db, 'config', 'appPublic'));
        if (cfgSnap.exists()) {
          const data = cfgSnap.data();
          state.publicConfig = { ...state.publicConfig, ...data };
          saveCachedPublicConfig(data);
        }
      } catch (e) {
        tripWebQuotaCooldown(e);
      }
    }

    // Listen to public config feature toggles (reactively pause/resume if admin toggles webPortalEnabled)
    if (!isWebQuotaCoolingDown()) {
      activeUnsubs.push(onSnapshot(doc(db, 'config', 'appPublic'), s => {
        if (s.exists()) {
          const prevDisabled = isWebPortalDisabledForUser();
          const data = s.data();
          state.publicConfig = { ...state.publicConfig, ...data };
          saveCachedPublicConfig(data);
          scheduleWorkspaceCacheSave();
          const nowDisabled = isWebPortalDisabledForUser();
          if (nowDisabled && !prevDisabled) {
            clearListeners(detailUnsubs);
            clearSubscriptionTrackingSets();
          } else if (!nowDisabled && prevDisabled && state.profile && state.pinUnlocked && !isWebQuotaCoolingDown()) {
            startWorkspaceListeners();
          }
          render();
        }
      }, e => handleListenerError(e, 'appPublic')));
    }

    if (state.profile && state.pinUnlocked && !isWebPortalDisabledForUser() && !isWebQuotaCoolingDown()) {
      startWorkspaceListeners();
    } else if (isWebQuotaCoolingDown()) {
      showToast(webQuotaCooldownNotice());
    }
  } catch (err) {
    showToast(formatPortalError(err, 'sync workspace'));
  } finally {
    state.authReady = true;
    render();
  }
}

const tripQueryBuckets = {
  memberUids: new Map(),
  memberEmails: new Map(),
  invitedEmails: new Map(),
  adminAll: new Map()
};
let syncRecoveryTimer = null;
let lastSyncRetryAt = 0;

function resetTripQueryBuckets() {
  tripQueryBuckets.memberUids.clear();
  tripQueryBuckets.memberEmails.clear();
  tripQueryBuckets.invitedEmails.clear();
  tripQueryBuckets.adminAll.clear();
}

function mergeTripBucketsIntoState() {
  const combined = new Map();
  ['adminAll', 'invitedEmails', 'memberEmails', 'memberUids'].forEach((bucketKey) => {
    tripQueryBuckets[bucketKey].forEach((tripObj, id) => {
      const prev = combined.get(id);
      combined.set(id, prev ? { ...prev, ...tripObj } : tripObj);
    });
  });
  state.trips = Array.from(combined.values()).sort((a, b) => (b.startDateMillis || 0) - (a.startDateMillis || 0));
  if (!state.selectedTripId && state.trips.length) {
    const firstActive = state.trips.find(t => !t.deleted);
    if (firstActive) state.selectedTripId = firstActive.id;
  }
  scheduleWorkspaceCacheSave();
}

function scheduleListenerRecovery(err, scope) {
  const code = String(err?.code || '').toLowerCase();
  if (code.includes('permission-denied') || isQuotaError(err) || isWebQuotaCoolingDown() || isWebPortalDisabledForUser()) return;
  if (!navigator.onLine || !state.fbUser) return;
  const now = Date.now();
  if (now - lastSyncRetryAt < 30000 || syncRecoveryTimer) return;
  lastSyncRetryAt = now;
  syncRecoveryTimer = setTimeout(() => {
    syncRecoveryTimer = null;
    if (state.fbUser && state.profile && state.pinUnlocked && !isWebQuotaCoolingDown() && !isWebPortalDisabledForUser()) {
      console.info(`[TTS Sync] Recovering listener after ${scope} drop`);
      runFullWorkspaceReconciliation(true, true).catch(() => {});
    }
  }, 5000);
}

function startWorkspaceListeners() {
  clearListeners(detailUnsubs);
  clearSubscriptionTrackingSets();
  resetTripQueryBuckets();
  if (!state.fbUser || isWebPortalDisabledForUser() || isWebQuotaCoolingDown()) return;
  const uid = state.fbUser.uid;
  const emailLower = (state.fbUser.email || '').trim().toLowerCase();

  // Keep existing cached trips inside bucket until live snapshots replace them
  state.trips.forEach(t => { if (t && t.id) tripQueryBuckets.memberUids.set(t.id, t); });

  const onTripBucketSnap = (bucketKey) => (snap) => {
    tripQueryBuckets[bucketKey].clear();
    snap.docs.forEach(d => tripQueryBuckets[bucketKey].set(d.id, { id: d.id, ...d.data() }));
    mergeTripBucketsIntoState();
    state.lastSyncedAt = Date.now();
    render();
  };

  const onSafeErr = (scope) => (e) => {
    handleListenerError(e, scope);
    scheduleListenerRecovery(e, scope);
  };

  // Multi-query trip listeners matching firestore.rules
  detailUnsubs.push(onSnapshot(query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)), onTripBucketSnap('memberUids'), onSafeErr('trips')));
  if (emailLower) {
    detailUnsubs.push(onSnapshot(query(collection(db, 'trips'), where('memberEmails', 'array-contains', emailLower)), onTripBucketSnap('memberEmails'), onSafeErr('member email trips')));
    detailUnsubs.push(onSnapshot(query(collection(db, 'trips'), where('invitedEmails', 'array-contains', emailLower)), onTripBucketSnap('invitedEmails'), onSafeErr('invited email trips')));
  }
  if (state.isAdmin) {
    detailUnsubs.push(onSnapshot(collection(db, 'trips'), onTripBucketSnap('adminAll'), onSafeErr('admin trips')));
  }

  // Travel Groups
  detailUnsubs.push(onSnapshot(query(collection(db, 'travelGroups'), where('memberUids', 'array-contains', uid)), s => {
    state.travelGroups = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(g => !g.deleted);
    if (!state.selectedGroupId && state.travelGroups.length) state.selectedGroupId = state.travelGroups[0].id;
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('travelGroups')));

  // Discussions
  detailUnsubs.push(onSnapshot(query(collection(db, 'discussions'), where('participantUids', 'array-contains', uid)), s => {
    state.discussions = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(t => !t.deleted)
      .sort((a, b) => (b.lastMessageAtMillis || 0) - (a.lastMessageAtMillis || 0));
    if (!state.selectedThreadId && state.discussions.length) state.selectedThreadId = state.discussions[0].id;
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('discussions')));

  // Planned Trips
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'plannedTrips'), s => {
    state.plannedTrips = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !p.deleted)
      .sort((a, b) => (a.plannedStartDateMillis || 0) - (b.plannedStartDateMillis || 0));
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('plannedTrips')));

  // User Calendar Places & Route Stops
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'calendarPlaces'), s => {
    state.userCalendarPlaces = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !p.deleted);
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('calendarPlaces')));

  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'plannedRoutes'), s => {
    state.userRouteStops = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !p.deleted)
      .sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('plannedRoutes')));

  // Travel Passport Maps & Stamp Notes
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'travelMap'), s => {
    state.travelMapEntries = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(e => !e.deleted && !e.dismissed);
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('travelMap')));

  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'stampNotes'), s => {
    const notes = {};
    s.docs.forEach(d => { notes[d.id] = { id: d.id, ...d.data() }; });
    state.stampNotes = notes;
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('stampNotes')));

  // Master Travelers
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'masterTravelers'), s => {
    state.masterTravelers = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => !m.deleted);
    scheduleWorkspaceCacheSave();
    render();
  }, onSafeErr('masterTravelers')));

  // Plan Requests & Support Tickets
  detailUnsubs.push(onSnapshot(query(collection(db, 'planRequests'), where('uid', '==', uid)), s => {
    state.planRequests = s.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  }, onSafeErr('planRequests')));

  detailUnsubs.push(onSnapshot(
    state.isAdmin ? collection(db, 'supportTickets') : query(collection(db, 'supportTickets'), where('uid', '==', uid)),
    s => {
      state.supportTickets = s.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.lastMessageAtMillis || 0) - (a.lastMessageAtMillis || 0));
      render();
    },
    onSafeErr('supportTickets')
  ));

  if (state.isAdmin) {
    loadAdminCollections();
  }

  // Ensure active trip subcollections are immediately attached
  if (state.selectedTripId) {
    ensureTripSubcollections(state.selectedTripId);
  }
}

async function runFullWorkspaceReconciliation(silent = false, force = false) {
  const user = state.fbUser || auth.currentUser;
  if (!user) return false;
  if (isWebPortalDisabledForUser()) {
    if (!silent) showToast('Web Portal is currently paused. Use the Android app to sync.');
    return false;
  }
  if (isWebQuotaCoolingDown()) {
    if (!silent) showToast(webQuotaCooldownNotice());
    return false;
  }
  if (!force && state.lastSyncedAt && (Date.now() - state.lastSyncedAt) < SYNC_TTL_MS) {
    if (!silent) showToast('Already up to date (synced less than 1 min ago).');
    return true;
  }
  state.fbUser = user;
  const uid = user.uid;
  const emailLower = (user.email || '').trim().toLowerCase();

  state.syncStatus = 'syncing';
  render();
  try {
    await flushWebSyncOutbox().catch(() => {});

    // Refresh profile & config first
    const [profileRes, cfgRes] = await Promise.allSettled([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'config', 'appPublic'))
    ]);
    if (profileRes.status === 'fulfilled' && profileRes.value.exists()) {
      state.profile = { id: profileRes.value.id, ...profileRes.value.data() };
      persistLocalPinVaultAccount(state.profile, user.email || '');
    } else if (profileRes.status === 'rejected') {
      tripWebQuotaCooldown(profileRes.reason);
    }
    if (cfgRes.status === 'fulfilled' && cfgRes.value.exists()) {
      const cfgData = cfgRes.value.data();
      state.publicConfig = { ...state.publicConfig, ...cfgData };
      saveCachedPublicConfig(cfgData);
    }
    if (isWebPortalDisabledForUser()) {
      clearListeners(detailUnsubs);
      clearSubscriptionTrackingSets();
      state.syncStatus = 'idle';
      render();
      return false;
    }
    if (isWebQuotaCoolingDown()) {
      state.syncStatus = 'error';
      render();
      if (!silent) showToast(webQuotaCooldownNotice());
      return false;
    }

    // If live listeners are already attached and healthy and not forcing a full reset, only sync active trip to save reads
    const activeTripIdHint = state.selectedTripId || state.trips.find(t => !t.deleted)?.id;
    if (!force && detailUnsubs.length > 0) {
      if (activeTripIdHint) await syncSingleTripNow(activeTripIdHint, true);
      state.lastSyncedAt = Date.now();
      state.syncStatus = 'idle';
      render();
      if (!silent) showToast('Active trip synced.');
      return true;
    }

    // Multi-query trips reconciliation
    const tripTasks = [
      ['memberUids', getDocs(query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)))]
    ];
    if (emailLower) {
      tripTasks.push(['memberEmails', getDocs(query(collection(db, 'trips'), where('memberEmails', 'array-contains', emailLower)))]);
      tripTasks.push(['invitedEmails', getDocs(query(collection(db, 'trips'), where('invitedEmails', 'array-contains', emailLower)))]);
    }
    if (state.isAdmin) {
      tripTasks.push(['adminAll', getDocs(collection(db, 'trips'))]);
    }

    // User-scoped collections reconciliation (one-shot reads; avoid eager subcollection fan-out)
    const collectionTasks = [
      ['travelGroups', getDocs(query(collection(db, 'travelGroups'), where('memberUids', 'array-contains', uid)))],
      ['discussions', getDocs(query(collection(db, 'discussions'), where('participantUids', 'array-contains', uid)))],
      ['plannedTrips', getDocs(collection(db, 'users', uid, 'plannedTrips'))],
      ['userCalendarPlaces', getDocs(collection(db, 'users', uid, 'calendarPlaces'))],
      ['userRouteStops', getDocs(collection(db, 'users', uid, 'plannedRoutes'))],
      ['travelMapEntries', getDocs(collection(db, 'users', uid, 'travelMap'))],
      ['stampNotes', getDocs(collection(db, 'users', uid, 'stampNotes'))],
      ['masterTravelers', getDocs(collection(db, 'users', uid, 'masterTravelers'))],
      ['planRequests', getDocs(query(collection(db, 'planRequests'), where('uid', '==', uid)))],
      ['supportTickets', getDocs(state.isAdmin ? collection(db, 'supportTickets') : query(collection(db, 'supportTickets'), where('uid', '==', uid)))]
    ];

    const [tripResults, colResults] = await Promise.all([
      Promise.allSettled(tripTasks.map(([, p]) => p)),
      Promise.allSettled(collectionTasks.map(([, p]) => p))
    ]);

    let updatedAnyTrip = false;
    tripResults.forEach((res, idx) => {
      const bucketKey = tripTasks[idx][0];
      if (res.status === 'fulfilled') {
        tripQueryBuckets[bucketKey].clear();
        res.value.docs.forEach(d => tripQueryBuckets[bucketKey].set(d.id, { id: d.id, ...d.data() }));
        updatedAnyTrip = true;
      } else {
        handleListenerError(res.reason, `reconcile-${bucketKey}`);
      }
    });
    if (updatedAnyTrip) mergeTripBucketsIntoState();

    colResults.forEach((res, idx) => {
      const key = collectionTasks[idx][0];
      if (res.status !== 'fulfilled') {
        handleListenerError(res.reason, `reconcile-${key}`);
        return;
      }
      const docs = res.value.docs.map(d => ({ id: d.id, ...d.data() }));
      if (key === 'travelGroups') {
        state.travelGroups = docs.filter(g => !g.deleted);
      } else if (key === 'discussions') {
        state.discussions = docs.filter(t => !t.deleted).sort((a, b) => (b.lastMessageAtMillis || 0) - (a.lastMessageAtMillis || 0));
      } else if (key === 'plannedTrips') {
        state.plannedTrips = docs.filter(p => !p.deleted).sort((a, b) => (a.plannedStartDateMillis || 0) - (b.plannedStartDateMillis || 0));
      } else if (key === 'userCalendarPlaces') {
        state.userCalendarPlaces = docs.filter(p => !p.deleted);
      } else if (key === 'userRouteStops') {
        state.userRouteStops = docs.filter(p => !p.deleted).sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));
      } else if (key === 'travelMapEntries') {
        state.travelMapEntries = docs.filter(e => !e.deleted && !e.dismissed);
      } else if (key === 'stampNotes') {
        const notes = {};
        docs.forEach(d => { notes[d.id] = d; });
        state.stampNotes = notes;
      } else if (key === 'masterTravelers') {
        state.masterTravelers = docs.filter(m => !m.deleted);
      } else if (key === 'planRequests') {
        state.planRequests = docs;
      } else if (key === 'supportTickets') {
        state.supportTickets = docs.sort((a, b) => (b.lastMessageAtMillis || 0) - (a.lastMessageAtMillis || 0));
      }
    });

    // Pull active trip ONLY — other trips lazy-load when tapped
    const activeTrips = state.trips.filter(t => !t.deleted);
    const activeTripId = state.selectedTripId || activeTrips[0]?.id;
    if (activeTripId && !isWebQuotaCoolingDown()) {
      await syncSingleTripNow(activeTripId, true);
    }

    // Attach live listeners only if not already running (prevents double-read storm)
    if (detailUnsubs.length === 0 && !isWebQuotaCoolingDown() && !isWebPortalDisabledForUser()) {
      startWorkspaceListeners();
    }
    state.lastSyncedAt = Date.now();
    state.syncStatus = isWebQuotaCoolingDown() ? 'error' : 'idle';
    scheduleWorkspaceCacheSave();
    render();
    if (!silent) {
      if (isWebQuotaCoolingDown()) {
        showToast(webQuotaCooldownNotice());
      } else {
        const activeCount = state.trips.filter(t => !t.deleted).length;
        showToast(`Synced ${activeCount} trip(s) with ${user.email || 'Google account'}`);
      }
    }
    return true;
  } catch (err) {
    state.syncStatus = 'error';
    render();
    if (!silent) showToast(formatPortalError(err, 'sync all trip and user data'));
    return false;
  }
}

async function handleGoogleSyncClick() {
  if (isWebPortalDisabledForUser()) {
    showToast('Web Portal is paused to save quota. Use the Android app to sync.');
    return;
  }
  if (isWebQuotaCoolingDown()) {
    showToast(webQuotaCooldownNotice());
    return;
  }
  const cur = auth.currentUser || state.fbUser;
  if (!cur) {
    showToast('Sign in with Google email to sync your workspace...');
    await triggerGoogleSignInFlow(null);
    return;
  }
  state.syncStatus = 'syncing';
  render();
  try {
    await cur.getIdToken(true);
    state.fbUser = cur;
    state.pinVaultOnlySession = false;
    await runFullWorkspaceReconciliation(false, true);
  } catch (err) {
    state.syncStatus = 'error';
    render();
    const code = String(err?.code || '').toLowerCase();
    if (code.includes('token-expired') || code.includes('user-token-expired') || code.includes('requires-recent-login')) {
      showToast('Session expired — please confirm your Google account.');
      await triggerGoogleSignInFlow(null);
    } else {
      showToast(formatPortalError(err, 'refresh Google sync'));
    }
  }
}

const subscribedTripIds = new Set();
function ensureTripSubcollections(tripId) {
  if (!tripId || !state.fbUser || subscribedTripIds.has(tripId) || isWebQuotaCoolingDown() || isWebPortalDisabledForUser()) return;
  subscribedTripIds.add(tripId);
  const subNames = [
    ['travelers', 'tripTravelers'],
    ['expenses', 'tripExpenses'],
    ['settlements', 'tripSettlements'],
    ['checklists', 'tripChecklists'],
    ['comments', 'tripComments'],
    ['reviews', 'tripReviews'],
    ['calendarPlaces', 'tripCalendarPlaces'],
    ['routeStops', 'tripRouteStops']
  ];
  subNames.forEach(([sub, stateKey]) => {
    detailUnsubs.push(onSnapshot(collection(db, 'trips', tripId, sub), s => {
      state[stateKey][tripId] = s.docs.map(d => ({ id: d.id, ...d.data() }));
      scheduleWorkspaceCacheSave();
      render();
    }, e => handleListenerError(e, `${tripId}/${sub}`)));
  });
}

async function syncSingleTripNow(tripId, silent = false) {
  if (!tripId || isWebQuotaCoolingDown() || isWebPortalDisabledForUser()) return;
  try {
    const tripSnap = await getDoc(doc(db, 'trips', tripId));
    if (tripSnap.exists()) {
      const updated = { id: tripSnap.id, ...tripSnap.data() };
      const idx = state.trips.findIndex(t => t.id === tripId);
      if (idx >= 0) state.trips[idx] = updated;
      else state.trips.unshift(updated);
    }
    const subPairs = [
      ['travelers', 'tripTravelers'],
      ['expenses', 'tripExpenses'],
      ['settlements', 'tripSettlements'],
      ['checklists', 'tripChecklists'],
      ['reviews', 'tripReviews'],
      ['calendarPlaces', 'tripCalendarPlaces'],
      ['routeStops', 'tripRouteStops']
    ];
    const snaps = await Promise.all(subPairs.map(([sub]) => getDocs(collection(db, 'trips', tripId, sub))));
    subPairs.forEach(([, stateKey], i) => {
      state[stateKey][tripId] = snaps[i].docs.map(d => ({ id: d.id, ...d.data() }));
    });
    const activeExp = (state.tripExpenses[tripId] || []).filter(e => !e.deleted);
    const liveTotal = activeExp.reduce((s, e) => s + Number(e.amountPaise || 0), 0);
    const curTrip = state.trips.find(t => t.id === tripId);
    if (curTrip && Number(curTrip.totalExpensePaise || 0) !== liveTotal) {
      curTrip.totalExpensePaise = liveTotal;
      try {
        await updateDoc(doc(db, 'trips', tripId), { totalExpensePaise: liveTotal, updatedAt: serverTimestamp() });
      } catch (_) {}
    }
    render();
    if (!silent) showToast('Trip synced with database');
  } catch (err) {
    tripWebQuotaCooldown(err);
    if (!silent) showToast(formatPortalError(err, 'sync trip'));
  }
}

const subscribedGroupIds = new Set();
function ensureGroupSubcollections(groupId) {
  if (!groupId || subscribedGroupIds.has(groupId) || isWebQuotaCoolingDown() || isWebPortalDisabledForUser()) return;
  subscribedGroupIds.add(groupId);
  ['members', 'checklists', 'polls'].forEach((sub) => {
    const key = sub === 'members' ? 'groupMembers' : sub === 'checklists' ? 'groupChecklists' : 'groupPolls';
    detailUnsubs.push(onSnapshot(collection(db, 'travelGroups', groupId, sub), s => {
      state[key][groupId] = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !x.deleted);
      render();
    }, e => handleListenerError(e, `group/${groupId}/${sub}`)));
  });
}

const subscribedThreadIds = new Set();
function ensureDiscussionMessages(threadId) {
  if (!threadId || subscribedThreadIds.has(threadId) || isWebQuotaCoolingDown() || isWebPortalDisabledForUser()) return;
  subscribedThreadIds.add(threadId);
  detailUnsubs.push(onSnapshot(collection(db, 'discussions', threadId, 'messages'), s => {
    state.discussionMessages[threadId] = s.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => ((a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
    render();
  }, e => handleListenerError(e, `discussion/${threadId}`)));
}

const subscribedTicketIds = new Set();
function ensureTicketMessages(ticketId) {
  if (!ticketId || subscribedTicketIds.has(ticketId) || isWebQuotaCoolingDown() || isWebPortalDisabledForUser()) return;
  subscribedTicketIds.add(ticketId);
  detailUnsubs.push(onSnapshot(collection(db, 'supportTickets', ticketId, 'messages'), s => {
    state.ticketMessages[ticketId] = s.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => ((a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
    render();
  }, e => handleListenerError(e, `ticket/${ticketId}`)));
}

async function loadAdminCollections() {
  if (!state.isAdmin || isWebQuotaCoolingDown()) return;
  try {
    const [uSnap, tSnap, pSnap, dSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'trips')),
      getDocs(collection(db, 'planRequests')),
      getDocs(collection(db, 'deletionLogs'))
    ]);
    state.adminUsers = uSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    state.adminTrips = tSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    state.adminPlanRequests = pSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    state.adminDeletionLogs = dSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  } catch (err) {
    showToast(formatPortalError(err, 'sync admin data'));
  }
}

// ============================================================================
// 6. AUTHENTICATION, ONBOARDING, PIN VAULT & JOIN PORTAL VIEWS
// ============================================================================
function renderAuthOrGate() {
  const root = document.getElementById('tts-root');
  if (!state.authReady) {
    root.innerHTML = `
      <div class="auth-screen">
        <div class="card auth-card" style="text-align:center;">
          <div class="brand-badge" style="margin:0 auto 12px;width:54px;height:54px;font-size:20px;">TTS</div>
          <h2>Connecting to TravelTripSplits</h2>
          <p class="muted">Checking your Google session and PIN Vault...</p>
        </div>
      </div>`;
    return;
  }

  if (!state.fbUser && !state.pinSessionUser) {
    const recentVaults = getLocalPinVaultList();
    const lockedMs = Math.max(0, state.pinLockedUntil - Date.now());
    root.innerHTML = `
      <div class="auth-screen">
        <div class="card auth-card stack">
          <div class="row">
            <div class="brand-badge">TTS</div>
            <div>
              <h2>TravelTripSplits Portal</h2>
              <div class="muted small">Dual Access • Google Sign-In or Mobile &amp; PIN</div>
            </div>
          </div>
          ${state.pendingInviteCode ? `<div class="pill">Invite Code Detected: <span class="mono">${esc(state.pendingInviteCode)}</span></div>` : ''}
          ${recentVaults.length ? `
            <div class="stack" style="gap:6px;background:var(--surface-subtle);border:1px solid var(--border);border-radius:12px;padding:10px;">
              <div class="small muted"><b>Saved on this browser</b> — tap to unlock with PIN:</div>
              <div class="row" style="flex-wrap:wrap;gap:6px;">
                ${recentVaults.map(v => `
                  <button class="btn btn-outline btn-sm" data-quick-vault-phone="${esc(v.phoneE164)}" type="button">
                    🔒 ${esc(v.displayName)} (${esc(v.phoneE164)})
                  </button>`).join('')}
              </div>
            </div>` : ''}
          <div class="tab-bar" style="margin-bottom:0;">
            <button class="tab-btn ${state.authLoginMode !== 'PHONE_PIN' ? 'active' : ''}" id="portal-mode-google" type="button">Google Sign-In</button>
            <button class="tab-btn ${state.authLoginMode === 'PHONE_PIN' ? 'active' : ''}" id="portal-mode-phone-pin" type="button">Mobile &amp; PIN</button>
          </div>
          ${state.authLoginMode !== 'PHONE_PIN' ? `
            <p class="muted" style="margin:0;">
              Sign in with Google to sync trips, splits, calendars, OpenStreetMap routes, Travel Passport maps, discussions, and link Mobile &amp; PIN access on this browser.
            </p>
            <button class="btn btn-primary" id="portal-google-login-btn" type="button">Continue with Google</button>
          ` : `
            <p class="muted small" style="margin:0;">
              Unlock with any Mobile Number &amp; 4/6-digit PIN previously linked on this browser. Your workspace syncs quietly in the background.
            </p>
            <div class="field">
              <label>Mobile Number</label>
              <input class="input" id="portal-phone-in" type="tel" placeholder="+91 9876543210" value="${esc(state._draftLoginPhone || '')}">
            </div>
            <div class="field">
              <label>4 or 6-Digit PIN</label>
              <input class="input mono" id="portal-pin-in" type="password" inputmode="numeric" maxlength="6" placeholder="••••">
            </div>
            <button class="btn btn-primary" id="portal-phone-pin-btn" type="button" ${lockedMs > 0 ? 'disabled' : ''}>
              ${lockedMs > 0 ? `Locked (${Math.ceil(lockedMs / 1000)}s)` : 'Unlock with Mobile & PIN'}
            </button>
          `}
          <div id="portal-auth-err" class="small" style="color:var(--danger);display:none;"></div>
          <div class="between small muted" style="border-top:1px solid var(--border);padding-top:12px;">
            <a href="./index.html" style="color:var(--primary);font-weight:700;text-decoration:none;">Back to Landing Page</a>
            <button type="button" id="portal-get-apk-btn" style="background:none;border:none;padding:0;cursor:pointer;color:var(--primary);font-weight:700;font-size:12.5px;">Get Android App (.apk)</button>
          </div>
        </div>
      </div>`;

    const portalApkBtn = document.getElementById('portal-get-apk-btn');
    if (portalApkBtn) portalApkBtn.onclick = () => triggerDirectApkDownload(portalApkBtn);
    document.getElementById('portal-mode-google').onclick = () => { state.authLoginMode = 'GOOGLE'; render(); };
    document.getElementById('portal-mode-phone-pin').onclick = () => { state.authLoginMode = 'PHONE_PIN'; render(); };
    root.querySelectorAll('[data-quick-vault-phone]').forEach(b => {
      b.onclick = () => {
        state._draftLoginPhone = b.dataset.quickVaultPhone;
        state.authLoginMode = 'PHONE_PIN';
        render();
        setTimeout(() => document.getElementById('portal-pin-in')?.focus(), 20);
      };
    });

    const gBtn = document.getElementById('portal-google-login-btn');
    if (gBtn) {
      gBtn.onclick = () => triggerGoogleSignInFlow(document.getElementById('portal-auth-err'));
    }

    const phonePinBtn = document.getElementById('portal-phone-pin-btn');
    const pinInEl = document.getElementById('portal-pin-in');
    const submitPhonePinLogin = async () => {
      const errBox = document.getElementById('portal-auth-err');
      const rawPhone = (document.getElementById('portal-phone-in')?.value || '').trim();
      const rawPin = (document.getElementById('portal-pin-in')?.value || '').trim();
      state._draftLoginPhone = rawPhone;
      const e164 = normalizePhoneE164(rawPhone);
      const pKey = phoneKeyFor(e164);
      if (!e164 || pKey.length < 7) {
        errBox.style.display = 'block';
        errBox.textContent = 'Enter a valid mobile number (e.g. +91 9876543210 or 10 digits).';
        return;
      }
      if (!/^\d{4}$|^\d{6}$/.test(rawPin)) {
        errBox.style.display = 'block';
        errBox.textContent = 'Enter your 4 or 6-digit numeric PIN.';
        return;
      }
      if (Date.now() < state.pinLockedUntil) {
        errBox.style.display = 'block';
        errBox.textContent = `Too many incorrect attempts. Try again in ${Math.ceil((state.pinLockedUntil - Date.now()) / 1000)}s.`;
        return;
      }
      const acct = getLocalPinVaultMap()[pKey];
      if (!acct) {
        errBox.style.display = 'block';
        errBox.textContent = `No linked account found for ${e164} on this browser. Sign in with Google once first to link Mobile & PIN.`;
        return;
      }
      const ok = await verifyPinAgainstProfile(rawPin, acct);
      if (!ok) {
        state.pinFailCount += 1;
        if (state.pinFailCount >= 5) state.pinLockedUntil = Date.now() + 60000;
        else if (state.pinFailCount >= 3) state.pinLockedUntil = Date.now() + 30000;
        errBox.style.display = 'block';
        errBox.textContent = state.pinLockedUntil > Date.now()
          ? `Incorrect PIN. Try again in ${Math.ceil((state.pinLockedUntil - Date.now()) / 1000)}s.`
          : 'Incorrect PIN for this mobile number.';
        return;
      }
      state.pinFailCount = 0;
      state.pinLockedUntil = 0;
      restoreLocalWorkspaceSnapshot(acct.uid);
      state.pinSessionUser = { uid: acct.uid, email: acct.email || '', displayName: acct.displayName || 'Traveler' };
      state.profile = { ...acct };
      state.isAdmin = checkIsAdmin(state.pinSessionUser, state.profile);
      state.pinUnlocked = !acct.pinResetRequired;
      state.pinVaultOnlySession = true;
      sessionStorage.setItem(`tts_pin_unlocked_${acct.uid}`, '1');
      if (acct.pinResetRequired) {
        errBox.style.display = 'block';
        errBox.textContent = 'Admin requested a PIN reset. Please continue with Google Sign-In above to set a new PIN.';
        state.pinSessionUser = null;
        state.profile = null;
        state.pinUnlocked = false;
        state.pinVaultOnlySession = false;
        return;
      }
      // Quietly check if an existing Firebase Auth session can be refreshed without prompting.
      try {
        const cur = auth.currentUser;
        if (cur) {
          cur.getIdToken(false).then(() => loadUserAndSync(cur)).catch(() => {});
        }
      } catch (_) {}
      showToast('Unlocked via Mobile & PIN • Syncing in background');
      render();
    };
    if (phonePinBtn) phonePinBtn.onclick = submitPhonePinLogin;
    if (pinInEl) pinInEl.addEventListener('keydown', e => { if (e.key === 'Enter') submitPhonePinLogin(); });
    return;
  }

  // User signed in but no profile yet -> Onboarding (E.164 phone + PIN setup)
  if (!state.profile) {
    root.innerHTML = `
      <div class="auth-screen">
        <div class="card auth-card stack">
          <h2>Complete Traveler Profile</h2>
          <p class="muted small" style="margin:0;">Signed in as <b>${esc(activeUserEmail() || activeUserUid())}</b>. Link your mobile number and create a 4 or 6-digit PIN Vault matching your Android app.</p>
          <div class="field">
            <label>Display Name *</label>
            <input class="input" id="ob-name" value="${esc(state.fbUser?.displayName || '')}" maxlength="60">
          </div>
          <div class="field">
            <label>Mobile Number (E.164 or 10-digit Indian mobile) *</label>
            <input class="input" id="ob-phone" type="tel" placeholder="+91 9876543210">
          </div>
          <div class="field">
            <label>UPI ID (optional, for receiving trip settlements)</label>
            <input class="input" id="ob-upi" placeholder="name@okhdfcbank">
          </div>
          <div class="field">
            <label>Create 4 or 6-digit PIN Vault *</label>
            <input class="input mono" id="ob-pin" type="password" inputmode="numeric" maxlength="6" placeholder="••••">
          </div>
          <button class="btn btn-primary" id="ob-save-btn" type="button">Save Profile &amp; Unlock Portal</button>
          <button class="btn btn-ghost" id="ob-signout-btn" type="button">Use Another Google Account</button>
          <div id="ob-err" class="small" style="color:var(--danger);display:none;"></div>
        </div>
      </div>`;
    document.getElementById('ob-signout-btn').onclick = () => signOut(auth);
    document.getElementById('ob-save-btn').onclick = async () => {
      const errBox = document.getElementById('ob-err');
      try {
        const displayName = document.getElementById('ob-name').value.trim().slice(0, 60);
        const phoneE164 = normalizePhoneE164(document.getElementById('ob-phone').value);
        const upiId = document.getElementById('ob-upi').value.trim();
        const pin = document.getElementById('ob-pin').value.trim();
        if (!displayName) throw new Error('Display name is required.');
        if (!phoneE164) throw new Error('Enter a valid mobile number.');
        const { pinHash, pinSalt, pinLength } = await createPinHashPair(pin);
        const uid = activeUserUid();
        const phoneKey = phoneKeyFor(phoneE164);
        const emailLower = activeUserEmail();
        const isSuperAdmin = emailLower === BOOTSTRAP_ADMIN_EMAIL || state.isAdmin;

        const payload = {
          uid,
          phoneE164,
          phoneKey,
          displayName,
          role: isSuperAdmin ? 'SUPER_ADMIN' : 'USER',
          pinHash,
          pinSalt,
          pinLength,
          biometricEnabled: false,
          pinResetRequired: false,
          subscriptionTier: 'FREE',
          subscriptionExpiresAtMillis: 0,
          subscriptionSource: 'NONE',
          adsDisabledOverride: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        if (emailLower) payload.email = emailLower;
        if (upiId) payload.upiId = upiId.slice(0, 80);

        await setDoc(doc(db, 'users', uid), payload);
        await setDoc(doc(db, 'phoneDirectory', phoneKey), {
          uid, phoneE164, phoneKey, displayName, updatedAt: serverTimestamp()
        }, { merge: true });
        if (emailLower) {
          const emailKey = await sha256Hex(emailLower);
          await setDoc(doc(db, 'emailDirectory', emailKey), {
            uid, email: emailLower, emailKey, phoneE164, displayName, updatedAt: serverTimestamp()
          }, { merge: true });
        }
        persistLocalPinVaultAccount({ ...payload, id: uid }, emailLower);
        state.pinUnlocked = true;
        sessionStorage.setItem(`tts_pin_unlocked_${uid}`, '1');
        await loadUserAndSync(state.fbUser);
      } catch (e) {
        errBox.style.display = 'block';
        errBox.textContent = e.message || String(e);
      }
    };
    return;
  }

  // Forced PIN Reset by Super Admin OR standard PIN Vault Lock
  if (state.profile.pinResetRequired || !state.pinUnlocked) {
    const isReset = !!state.profile.pinResetRequired;
    const expectedLen = state.profile.pinLength === 6 ? 6 : 4;
    const lockedMs = Math.max(0, state.pinLockedUntil - Date.now());
    const uid = activeUserUid();

    root.innerHTML = `
      <div class="auth-screen">
        <div class="card auth-card stack" style="text-align:center;">
          <div class="brand-badge" style="margin:0 auto;">${isReset ? '🔑' : '🔒'}</div>
          <h2>${isReset ? 'Reset Required for PIN Vault' : 'Unlock Your PIN Vault'}</h2>
          <p class="muted small" style="margin:0;">
            ${isReset
              ? 'An administrator requested a PIN reset. Choose a new 4 or 6-digit PIN to continue.'
              : `Signed in as <b>${esc(state.profile.displayName)}</b> (${esc(state.profile.phoneE164)}). Enter your ${expectedLen}-digit TravelTripSplits PIN.`}
          </p>
          <div class="field" style="text-align:left;">
            <label>${isReset ? 'New 4 or 6-digit PIN' : `Enter ${expectedLen}-digit PIN`}</label>
            <input class="input mono" id="pin-gate-input" type="password" inputmode="numeric" maxlength="${isReset ? 6 : expectedLen}" style="text-align:center;font-size:22px;letter-spacing:8px;" autofocus>
          </div>
          <button class="btn btn-primary" id="pin-unlock-btn" type="button" ${lockedMs > 0 ? 'disabled' : ''}>
            ${lockedMs > 0 ? `Locked (${Math.ceil(lockedMs / 1000)}s)` : (isReset ? 'Save New PIN & Unlock' : 'Unlock Web Portal')}
          </button>
          <button class="btn btn-ghost btn-sm" id="pin-signout-btn" type="button">Sign Out</button>
          <div id="pin-err" class="small" style="color:var(--danger);display:none;"></div>
        </div>
      </div>`;

    document.getElementById('pin-signout-btn').onclick = () => {
      if (uid) sessionStorage.removeItem(`tts_pin_unlocked_${uid}`);
      state.pinSessionUser = null;
      state.pinVaultOnlySession = false;
      if (state.fbUser) signOut(auth);
      else {
        state.profile = null;
        state.pinUnlocked = false;
        render();
      }
    };
    const pinInput = document.getElementById('pin-gate-input');
    const submitPin = async () => {
      const errBox = document.getElementById('pin-err');
      const raw = pinInput.value.trim();
      try {
        if (isReset) {
          if (!requireLiveGoogleSync('reset your PIN')) return;
          const { pinHash, pinSalt, pinLength } = await createPinHashPair(raw);
          await updateDoc(doc(db, 'users', uid), {
            pinHash, pinSalt, pinLength, pinResetRequired: false, updatedAt: serverTimestamp()
          });
          persistLocalPinVaultAccount({ ...state.profile, pinHash, pinSalt, pinLength, pinResetRequired: false });
          state.pinUnlocked = true;
          sessionStorage.setItem(`tts_pin_unlocked_${uid}`, '1');
          startWorkspaceListeners();
          render();
          return;
        }
        if (Date.now() < state.pinLockedUntil) return;
        const ok = await verifyPinAgainstProfile(raw, state.profile);
        if (!ok) {
          state.pinFailCount += 1;
          if (state.pinFailCount >= 5) state.pinLockedUntil = Date.now() + 60000;
          else if (state.pinFailCount >= 3) state.pinLockedUntil = Date.now() + 30000;
          errBox.style.display = 'block';
          errBox.textContent = state.pinLockedUntil > Date.now()
            ? `Incorrect PIN. Try again in ${Math.ceil((state.pinLockedUntil - Date.now()) / 1000)}s.`
            : 'Incorrect PIN. Check your 4/6-digit Android PIN and retry.';
          return;
        }
        state.pinFailCount = 0;
        state.pinLockedUntil = 0;
        state.pinUnlocked = true;
        sessionStorage.setItem(`tts_pin_unlocked_${uid}`, '1');
        if (state.fbUser) startWorkspaceListeners();
        else restoreLocalWorkspaceSnapshot(uid);
        if (state.pendingInviteCode) navigate('#/join');
        else render();
      } catch (e) {
        errBox.style.display = 'block';
        errBox.textContent = e.message || String(e);
      }
    };
    document.getElementById('pin-unlock-btn').onclick = submitPin;
    pinInput.addEventListener('keydown', e => { if (e.key === 'Enter') submitPin(); });
    return;
  }
}

// ============================================================================
// 7. IMAGE CROPPER & GLOBAL MODAL DIALOGS
// ============================================================================
function openImageCropperModal({ title, initialMode = 'FULL', maxBytes = 190000, onSave }) {
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-box stack">
      <div class="between">
        <h3>${esc(title)}</h3>
        <button class="btn btn-ghost btn-sm" id="crop-close-x" type="button">Close</button>
      </div>
      <div class="field">
        <label>Select Photo</label>
        <input class="input" type="file" id="crop-file-input" accept="image/*">
      </div>
      <div class="row">
        <button class="tab-btn ${initialMode === 'FULL' ? 'active' : ''}" data-mode="FULL" type="button">Full Photo</button>
        <button class="tab-btn ${initialMode === 'BANNER' ? 'active' : ''}" data-mode="BANNER" type="button">16:9 Banner</button>
        <button class="tab-btn ${initialMode === 'CIRCLE' ? 'active' : ''}" data-mode="CIRCLE" type="button">Circle Crop</button>
      </div>
      <div style="text-align:center;background:var(--surface-subtle);border-radius:14px;padding:10px;border:1px solid var(--border);">
        <canvas id="crop-canvas" width="420" height="240" style="max-width:100%;cursor:grab;border-radius:10px;touch-action:none;"></canvas>
      </div>
      <div class="field">
        <label>Zoom &amp; Drag Photo Inside Frame</label>
        <input type="range" id="crop-zoom" min="0.4" max="3.0" step="0.05" value="1">
      </div>
      <div class="row" style="justify-content:flex-end;">
        <button class="btn btn-ghost" id="crop-cancel-btn" type="button">Cancel</button>
        <button class="btn btn-primary" id="crop-save-btn" type="button" disabled>Apply Image</button>
      </div>
    </div>`;
  document.body.appendChild(backdrop);

  let mode = initialMode;
  let img = null;
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let dragging = false;
  let lastX = 0, lastY = 0;
  const canvas = backdrop.querySelector('#crop-canvas');
  const ctx = canvas.getContext('2d');

  function redraw() {
    canvas.width = mode === 'CIRCLE' ? 300 : mode === 'BANNER' ? 480 : 440;
    canvas.height = mode === 'CIRCLE' ? 300 : mode === 'BANNER' ? 270 : 320;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#0f172a15';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!img) {
      ctx.fillStyle = '#64748b';
      ctx.font = '600 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Choose a photo to preview and drag crop area', canvas.width / 2, canvas.height / 2);
      return;
    }
    ctx.save();
    if (mode === 'CIRCLE') {
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 2 - 4, 0, Math.PI * 2);
      ctx.clip();
    }
    const baseScale = mode === 'FULL'
      ? Math.min(canvas.width / img.width, canvas.height / img.height)
      : Math.max(canvas.width / img.width, canvas.height / img.height);
    const w = img.width * baseScale * zoom;
    const h = img.height * baseScale * zoom;
    ctx.drawImage(img, (canvas.width - w) / 2 + offsetX, (canvas.height - h) / 2 + offsetY, w, h);
    ctx.restore();
    if (mode === 'CIRCLE') {
      ctx.strokeStyle = '#047857';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, Math.min(canvas.width, canvas.height) / 2 - 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  redraw();

  backdrop.querySelectorAll('[data-mode]').forEach(btn => {
    btn.onclick = () => {
      mode = btn.dataset.mode;
      backdrop.querySelectorAll('[data-mode]').forEach(b => b.classList.toggle('active', b === btn));
      offsetX = 0; offsetY = 0; zoom = 1;
      backdrop.querySelector('#crop-zoom').value = '1';
      redraw();
    };
  });

  backdrop.querySelector('#crop-zoom').oninput = e => { zoom = Number(e.target.value); redraw(); };
  canvas.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; });
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    offsetX += e.clientX - lastX; offsetY += e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    redraw();
  });
  window.addEventListener('pointerup', () => { dragging = false; });

  backdrop.querySelector('#crop-file-input').onchange = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      const i = new Image();
      i.onload = () => {
        img = i;
        offsetX = 0; offsetY = 0; zoom = 1;
        backdrop.querySelector('#crop-save-btn').disabled = false;
        redraw();
      };
      i.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  const close = () => backdrop.remove();
  backdrop.querySelector('#crop-close-x').onclick = close;
  backdrop.querySelector('#crop-cancel-btn').onclick = close;
  backdrop.querySelector('#crop-save-btn').onclick = async () => {
    let q = 0.86;
    let dataUrl = canvas.toDataURL('image/jpeg', q);
    while (dataUrl.length > maxBytes && q > 0.32) {
      q -= 0.1;
      dataUrl = canvas.toDataURL('image/jpeg', q);
    }
    const base64Only = dataUrl.split(',')[1] || '';
    const shapeMode = mode === 'CIRCLE' ? 'CIRCLE' : mode === 'BANNER' ? 'BOTH' : 'FULL';
    await onSave({ dataUrl, base64Only, shapeMode });
    close();
  };
}

function openSimpleModal(title, bodyHtml, onMount) {
  const existing = document.getElementById('tts-active-modal');
  if (existing) existing.remove();
  const backdrop = document.createElement('div');
  backdrop.id = 'tts-active-modal';
  backdrop.className = 'modal-backdrop';
  backdrop.innerHTML = `
    <div class="modal-box stack">
      <div class="between">
        <h3>${esc(title)}</h3>
        <button class="btn btn-ghost btn-sm" id="tts-modal-close" type="button">Close</button>
      </div>
      <div id="tts-modal-body" class="stack">${bodyHtml}</div>
    </div>`;
  document.body.appendChild(backdrop);
  const close = () => backdrop.remove();
  backdrop.querySelector('#tts-modal-close').onclick = close;
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });
  if (typeof onMount === 'function') onMount(backdrop, close);
}

// ============================================================================
// 8. TRIP JOIN VIEW
// ============================================================================
function renderJoinView() {
  const code = state.pendingInviteCode || state.route.query.get('code') || '';
  return `
    <div class="card stack" style="max-width:560px;margin:0 auto;">
      <div class="between">
        <div>
          <span class="pill">Trip Invitation Claim</span>
          <h2 style="margin-top:6px;">Join a Shared Trip</h2>
        </div>
        <a class="btn btn-ghost btn-sm" href="./index.html">Landing Page</a>
      </div>
      <div class="field">
        <label>Trip Invite Code *</label>
        <input class="input mono" id="join-code-in" value="${esc(code)}" placeholder="TTS-XXXXXX" style="text-transform:uppercase;">
      </div>
      <div class="field">
        <label>Your Display Name *</label>
        <input class="input" id="join-name-in" value="${esc(state.profile.displayName || '')}">
      </div>
      <div class="field">
        <label>Mobile Number *</label>
        <input class="input" id="join-phone-in" value="${esc(state.profile.phoneE164 || '')}">
      </div>
      <button class="btn btn-primary" id="join-submit-btn" type="button">Verify Code &amp; Join Trip</button>
      <div id="join-feedback" class="small"></div>
    </div>`;
}

function wireJoinView(container) {
  const btn = container.querySelector('#join-submit-btn');
  if (!btn) return;
  btn.onclick = async () => {
    const code = container.querySelector('#join-code-in').value.trim().toUpperCase();
    const displayName = container.querySelector('#join-name-in').value.trim().slice(0, 60) || state.profile.displayName;
    const phoneE164 = normalizePhoneE164(container.querySelector('#join-phone-in').value);
    const fb = container.querySelector('#join-feedback');
    if (!code || !phoneE164) {
      fb.style.color = 'var(--danger)';
      fb.textContent = 'Enter both a valid invite code and mobile number.';
      return;
    }
    // Short-circuit to already-cached trip (0 cloud reads)
    const cachedMatch = state.trips.find(t => !t.deleted && String(t.inviteCode || '').trim().toUpperCase() === code);
    if (cachedMatch) {
      state.pendingInviteCode = '';
      state.selectedTripId = cachedMatch.id;
      showToast(`Opened "${cachedMatch.name || code}" from cache.`);
      navigate(`#/trips/${cachedMatch.id}`);
      return;
    }
    if (isWebQuotaCoolingDown()) {
      queueWebPendingJoin(code);
      fb.style.color = 'var(--warning, #b45309)';
      fb.textContent = `${webQuotaCooldownNotice()} Invite code ${code} is saved locally for retry.`;
      return;
    }
    btn.disabled = true;
    try {
      const invSnap = await getDoc(doc(db, 'invitations', code));
      if (!invSnap.exists()) throw new Error(`Invitation code ${code} not found.`);
      const inv = invSnap.data();
      if (inv.active === false) throw new Error('Invitation code has expired.');
      const tripId = inv.tripId;
      const emailLower = activeUserEmail();
      const tripPatch = {
        memberUids: arrayUnion(activeUserUid()),
        memberPhones: arrayUnion(phoneE164),
        updatedAt: serverTimestamp()
      };
      if (emailLower) tripPatch.memberEmails = arrayUnion(emailLower);
      await portalUpdateDoc(doc(db, 'trips', tripId), tripPatch);
      const trvId = `trv_${activeUserUid()}`;
      const trvRef = doc(db, 'trips', tripId, 'travelers', trvId);
      const localTrv = (state.tripTravelers[tripId] || []).find(x => x.id === trvId);
      let existingTrv = localTrv || null;
      if (!existingTrv) {
        try {
          const trvSnap = await getDoc(trvRef);
          if (trvSnap.exists()) existingTrv = trvSnap.data();
        } catch (_) {}
      }
      if (existingTrv && existingTrv.createdAt) {
        await portalUpdateDoc(trvRef, {
          name: displayName,
          phoneE164,
          email: emailLower || null,
          linkedUid: activeUserUid(),
          updatedAt: serverTimestamp()
        });
      } else {
        await portalSetDoc(trvRef, {
          name: displayName,
          phoneE164,
          email: emailLower || null,
          linkedUid: activeUserUid(),
          role: inv.creatorUid === activeUserUid() ? 'OWNER' : 'MEMBER',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      state.pendingInviteCode = '';
      state.selectedTripId = tripId;
      showToast(`Joined "${inv.tripName}"!`);
      navigate(`#/trips/${tripId}`);
    } catch (e) {
      if (isQuotaError(e)) queueWebPendingJoin(code);
      fb.style.color = 'var(--danger)';
      fb.textContent = formatPortalError(e, 'join trip');
    } finally {
      btn.disabled = false;
    }
  };
}

// ============================================================================
// 8B. LOCAL TRIP COLLAGE STORE (INDEXEDDB, MAX 12 PHOTOS) & REPORT HELPERS
// ============================================================================
const TTS_COLLAGE_MAX = 12;
const TTS_COLLAGE_DB = 'tts_trip_collage_db';
const TTS_COLLAGE_STORE = 'photos';
const ttsCollageLoaded = new Set();

function openCollageIdb() {
  return new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open(TTS_COLLAGE_DB, 1);
      req.onupgradeneeded = () => {
        const idb = req.result;
        if (!idb.objectStoreNames.contains(TTS_COLLAGE_STORE)) {
          idb.createObjectStore(TTS_COLLAGE_STORE, { keyPath: 'tripId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) { reject(e); }
  });
}

async function ensureTripCollageLoaded(tripId) {
  if (!tripId || ttsCollageLoaded.has(tripId)) return;
  ttsCollageLoaded.add(tripId);
  try {
    const idb = await openCollageIdb();
    const tx = idb.transaction(TTS_COLLAGE_STORE, 'readonly');
    const req = tx.objectStore(TTS_COLLAGE_STORE).get(tripId);
    req.onsuccess = () => {
      state.tripCollagePhotos[tripId] = Array.isArray(req.result?.items) ? req.result.items.slice(0, TTS_COLLAGE_MAX) : [];
      if (state.route.page === 'trips' && state.route.param === tripId) render();
    };
  } catch (_) {}
}

async function saveTripCollageItems(tripId, items) {
  const capped = items.slice(0, TTS_COLLAGE_MAX);
  state.tripCollagePhotos[tripId] = capped;
  try {
    const idb = await openCollageIdb();
    const tx = idb.transaction(TTS_COLLAGE_STORE, 'readwrite');
    tx.objectStore(TTS_COLLAGE_STORE).put({ tripId, items: capped, updatedAt: Date.now() });
  } catch (_) {}
}

function compressImageFileToDataUrl(file, maxDim = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = reader.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getTripYearFromMs(ms) {
  const n = Number(ms || 0);
  if (!n || Number.isNaN(n)) return null;
  const y = new Date(n).getFullYear();
  return (y >= 2000 && y <= 2100) ? y : null;
}

function isTripCompleted(t) {
  if (t.archived) return true;
  const end = Number(t.endDateMillis || 0);
  return end > 0 && end < startOfDayMillis(Date.now());
}

function getDashboardYears(trips, plannedTrips) {
  const yrs = new Set();
  trips.forEach(t => { const y = getTripYearFromMs(t.startDateMillis || t.endDateMillis); if (y) yrs.add(y); });
  plannedTrips.forEach(p => { const y = getTripYearFromMs(p.startDateMillis || p.endDateMillis); if (y) yrs.add(y); });
  return Array.from(yrs).sort((a, b) => b - a);
}

function formatWebExpenseSplitLabel(expense, travelers) {
  const totalMembers = Math.max(0, travelers.length);
  const sharesMap = expense.sharesMap || {};
  const entries = Object.entries(sharesMap).filter(([, v]) => Number(v || 0) > 0);
  const method = String(expense.splitMethod || 'EQUAL').toUpperCase();
  if (!entries.length) {
    return method === 'EQUAL' && totalMembers > 0 ? `Equal (${totalMembers})` : (method.charAt(0) + method.slice(1).toLowerCase());
  }
  const count = entries.length;
  const coversAll = totalMembers > 0 && count >= totalMembers;
  const vals = entries.map(([, v]) => Number(v));
  const looksEqual = vals.length <= 1 || (Math.max(...vals) - Math.min(...vals) <= 1);
  if (coversAll && (method === 'EQUAL' || looksEqual)) return `Equal (${count})`;
  if (coversAll && method !== 'EQUAL' && !looksEqual) return `${count} members`;
  if (count <= 4) {
    const names = entries.map(([ph]) => {
      const m = travelers.find(tr => tr.phoneE164 === ph || tr.id === ph);
      const first = (m?.name || 'Member').trim().split(/\s+/)[0];
      return first || 'Member';
    });
    return `${count} (${names.join(', ')})`;
  }
  return `${count} members`;
}

function buildWebDayWisePaidByRows(expenses, travelers, tripStartMillis) {
  const active = expenses.filter(e => !e.deleted).sort((a, b) => (a.expenseDateMillis || 0) - (b.expenseDateMillis || 0));
  const baseStart = startOfDayMillis(Number(tripStartMillis || 0) || (active[0]?.expenseDateMillis || Date.now()));
  const byTraveler = new Map();
  travelers.forEach(t => byTraveler.set(t.phoneE164 || t.id, { name: t.name || 'Traveler', entries: [], total: 0 }));
  active.forEach(e => {
    const key = e.paidByPhone || e.paidByName || 'unknown';
    if (!byTraveler.has(key)) byTraveler.set(key, { name: e.paidByName || 'Traveler', entries: [], total: 0 });
    const grp = byTraveler.get(key);
    const ts = Number(e.expenseDateMillis || baseStart);
    const dayNum = Math.max(1, Math.round((startOfDayMillis(ts) - baseStart) / 86400000) + 1);
    const dayShort = new Date(ts).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const amt = Number(e.amountPaise || 0);
    grp.entries.push({ dayNum, dayLabel: `Day ${dayNum} (${dayShort})`, desc: e.description || 'Expense', amountPaise: amt });
    grp.total += amt;
  });
  return Array.from(byTraveler.values());
}

function buildWebRouteMapSvg(routeStops, visitedPlaces, trip, accent) {
  const nodes = routeStops.length
    ? routeStops.slice(0, 10).map((s, idx) => ({
        name: s.placeName,
        lat: Number(s.lat || 0),
        lng: Number(s.lng || 0),
        legKm: idx === 0 ? 0 : (Number(s.legDistanceKm || 0) > 0 ? Number(s.legDistanceKm) : haversineKm(routeStops[idx - 1].lat, routeStops[idx - 1].lng, s.lat, s.lng))
      }))
    : visitedPlaces.length
      ? visitedPlaces.slice(0, 8).map(p => ({ name: p.placeName, lat: 0, lng: 0, legKm: 0 }))
      : (trip.destination ? [{ name: trip.destination, lat: 0, lng: 0, legKm: 0 }] : []);
  if (!nodes.length) return '';

  const W = 720, H = 180, padX = 48, padY = 36;
  const validGeo = nodes.filter(n => Math.abs(n.lat) > 0.0001 || Math.abs(n.lng) > 0.0001);
  const useGeo = validGeo.length >= 2 && (Math.max(...validGeo.map(n => n.lat)) - Math.min(...validGeo.map(n => n.lat)) > 0.001 || Math.max(...validGeo.map(n => n.lng)) - Math.min(...validGeo.map(n => n.lng)) > 0.001);
  const pts = nodes.map((n, i) => {
    if (useGeo && (Math.abs(n.lat) > 0.0001 || Math.abs(n.lng) > 0.0001)) {
      const minLat = Math.min(...validGeo.map(x => x.lat)), maxLat = Math.max(...validGeo.map(x => x.lat));
      const minLng = Math.min(...validGeo.map(x => x.lng)), maxLng = Math.max(...validGeo.map(x => x.lng));
      return {
        x: padX + ((n.lng - minLng) / Math.max(0.01, maxLng - minLng)) * (W - padX * 2),
        y: H - padY - ((n.lat - minLat) / Math.max(0.01, maxLat - minLat)) * (H - padY * 2)
      };
    }
    const t = nodes.length === 1 ? 0.5 : i / (nodes.length - 1);
    return { x: padX + t * (W - padX * 2), y: H / 2 + (nodes.length === 1 ? 0 : Math.sin(i * 1.45) * 28) };
  });

  const gridLines = [1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${i * (W / 8)}" y1="0" x2="${i * (W / 8)}" y2="${H}" stroke="rgba(16,185,129,0.18)" stroke-width="1"/>`).join('')
    + [1, 2, 3].map(j => `<line x1="0" y1="${j * (H / 4)}" x2="${W}" y2="${j * (H / 4)}" stroke="rgba(16,185,129,0.18)" stroke-width="1"/>`).join('');
  const connectors = pts.slice(1).map((p, i) => {
    const prev = pts[i];
    const km = nodes[i + 1].legKm;
    const mx = (prev.x + p.x) / 2, my = (prev.y + p.y) / 2 - 7;
    return `<line x1="${prev.x}" y1="${prev.y}" x2="${p.x}" y2="${p.y}" stroke="${accent}" stroke-width="2.6" stroke-dasharray="7 5"/>`
      + (km > 0 ? `<rect x="${mx - 22}" y="${my - 9}" width="44" height="14" rx="5" fill="#fff" opacity="0.94"/><text x="${mx}" y="${my + 1}" text-anchor="middle" font-size="9" font-weight="700" fill="#065f46">${km.toFixed(1)} km</text>` : '');
  }).join('');
  const pins = pts.map((p, i) => {
    const shortName = esc((nodes[i].name || '').trim().split(/\s+/).slice(0, 2).join(' '));
    const fill = i === 0 ? accent : (i === pts.length - 1 ? '#d97706' : '#065f46');
    const ly = i % 2 === 0 ? Math.min(H - 8, p.y + 21) : Math.max(12, p.y - 14);
    return `<circle cx="${p.x}" cy="${p.y}" r="11" fill="#fff"/><circle cx="${p.x}" cy="${p.y}" r="8.8" fill="${fill}"/><text x="${p.x}" y="${p.y + 3.2}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#fff">${i + 1}</text><text x="${p.x}" y="${ly}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#0f172a">${shortName}</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;border-radius:10px;background:#f0f9f5;border:1px solid #a7f3d0;display:block;">${gridLines}${connectors}${pins}</svg>`;
}

function buildWebBentoGridStyle(count) {
  if (count <= 1) return 'grid-template-columns:1fr;grid-auto-rows:520px;';
  if (count === 2) return 'grid-template-columns:1fr;grid-auto-rows:320px;';
  if (count <= 4) return 'grid-template-columns:1fr 1fr;grid-auto-rows:260px;';
  if (count <= 6) return 'grid-template-columns:repeat(3,1fr);grid-auto-rows:230px;';
  if (count <= 9) return 'grid-template-columns:repeat(3,1fr);grid-auto-rows:195px;';
  return 'grid-template-columns:repeat(3,1fr);grid-auto-rows:155px;';
}

// ============================================================================
// 8C. SIDEBAR TRIP DASHBOARD VIEW (SUMMARY + YEAR FILTER + 3 COLLAPSIBLE GROUPS)
// ============================================================================
function renderTripDashboardView() {
  const allTrips = state.trips.filter(t => !t.deleted);
  const allPlanned = (state.plannedTrips || []).filter(p => !p.deleted && !p.converted);
  const years = getDashboardYears(allTrips, allPlanned);
  const yr = state.tripsYearFilter;
  const matchYear = (ms) => yr === 'ALL' || String(getTripYearFromMs(ms)) === String(yr);

  const activeTrips = allTrips.filter(t => !isTripCompleted(t) && matchYear(t.startDateMillis || t.endDateMillis));
  const completedTrips = allTrips.filter(t => isTripCompleted(t) && matchYear(t.startDateMillis || t.endDateMillis));
  const plannedTrips = allPlanned.filter(p => matchYear(p.startDateMillis || p.endDateMillis));
  const getSpend = (t) => {
    const exps = state.tripExpenses[t.id];
    if (Array.isArray(exps)) return exps.filter(e => !e.deleted).reduce((s, e) => s + Number(e.amountPaise || 0), 0);
    return Number(t.totalExpensePaise || 0);
  };
  const combinedSpend = [...activeTrips, ...completedTrips].reduce((s, t) => s + getSpend(t), 0);

  const renderRow = (t, badge) => `
    <div class="compact-highlight-row zero" style="cursor:pointer;padding:10px 12px;" data-dash-open-trip="${esc(t.id)}">
      <div>
        <div style="font-weight:700;color:var(--text);">${esc(t.name)}</div>
        <div class="small muted">${esc(t.destination || 'Flexible')} • ${formatDate(t.startDateMillis)}</div>
      </div>
      <div style="text-align:right;">
        <div class="mono" style="font-weight:800;color:var(--primary-dark);">${formatMoney(getSpend(t), t.currency)}</div>
        <span class="pill pill-muted">${badge}</span>
      </div>
    </div>`;

  const renderPlannedRow = (p) => `
    <div class="compact-highlight-row zero" style="cursor:pointer;padding:10px 12px;" data-dash-open-planned="1">
      <div>
        <div style="font-weight:700;color:var(--text);">${esc(p.title || p.name || 'Planned Trip')}</div>
        <div class="small muted">${esc(p.destination || 'TBD')} • ${p.startDateMillis ? formatDate(p.startDateMillis) : 'Date TBD'}</div>
      </div>
      <span class="pill" style="background:rgba(59,130,246,0.14);color:#1d4ed8;">Planned</span>
    </div>`;

  return `
    <div class="stack">
      <div class="between" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h2>Trip Dashboard</h2>
          <div class="small muted">Summary overview across Active, Completed, and Planned trips</div>
        </div>
        <select id="dash-year-filter" class="input" style="width:auto;min-width:128px;min-height:38px;">
          <option value="ALL" ${yr === 'ALL' ? 'selected' : ''}>All Years</option>
          ${years.map(y => `<option value="${y}" ${String(yr) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
        </select>
      </div>

      <div class="grid grid-4">
        <div class="card"><div class="small muted">Active Trips</div><div class="mono" style="font-size:24px;font-weight:800;color:var(--primary);">${activeTrips.length}</div></div>
        <div class="card"><div class="small muted">Completed Trips</div><div class="mono" style="font-size:24px;font-weight:800;color:#0f766e;">${completedTrips.length}</div></div>
        <div class="card"><div class="small muted">Planned Trips</div><div class="mono" style="font-size:24px;font-weight:800;color:#1d4ed8;">${plannedTrips.length}</div></div>
        <div class="card"><div class="small muted">Combined Spend</div><div class="mono" style="font-size:20px;font-weight:800;">${formatMoney(combinedSpend)}</div></div>
      </div>

      <div class="stack" style="gap:10px;">
        <button class="collapse-hdr-btn" id="dash-toggle-active" type="button">
          <span>Active Trips (${activeTrips.length})</span>
          <span>${state.dashActiveExpanded ? '▲' : '▼'}</span>
        </button>
        ${state.dashActiveExpanded ? (activeTrips.length ? activeTrips.map(t => renderRow(t, 'Active')).join('') : '<div class="small muted" style="padding:6px 12px;">No active trips in this period.</div>') : ''}

        <button class="collapse-hdr-btn" id="dash-toggle-completed" type="button">
          <span>Completed Trips (${completedTrips.length})</span>
          <span>${state.dashCompletedExpanded ? '▲' : '▼'}</span>
        </button>
        ${state.dashCompletedExpanded ? (completedTrips.length ? completedTrips.map(t => renderRow(t, 'Completed')).join('') : '<div class="small muted" style="padding:6px 12px;">No completed trips in this period.</div>') : ''}

        <button class="collapse-hdr-btn" id="dash-toggle-planned" type="button">
          <span>Planned Trips (${plannedTrips.length})</span>
          <span>${state.dashPlannedExpanded ? '▲' : '▼'}</span>
        </button>
        ${state.dashPlannedExpanded ? (plannedTrips.length ? plannedTrips.map(renderPlannedRow).join('') : '<div class="small muted" style="padding:6px 12px;">No planned trips in this period.</div>') : ''}
      </div>
    </div>`;
}

function wireTripDashboardView(container) {
  container.querySelector('#dash-year-filter')?.addEventListener('change', e => { state.tripsYearFilter = e.target.value; render(); });
  container.querySelector('#dash-toggle-active')?.addEventListener('click', () => { state.dashActiveExpanded = !state.dashActiveExpanded; render(); });
  container.querySelector('#dash-toggle-completed')?.addEventListener('click', () => { state.dashCompletedExpanded = !state.dashCompletedExpanded; render(); });
  container.querySelector('#dash-toggle-planned')?.addEventListener('click', () => { state.dashPlannedExpanded = !state.dashPlannedExpanded; render(); });
  container.querySelectorAll('[data-dash-open-trip]').forEach(el => {
    el.onclick = () => { state.selectedTripId = el.dataset.dashOpenTrip; state.tripTab = 'OVERVIEW'; navigate(`#/trips/${el.dataset.dashOpenTrip}`); };
  });
  container.querySelectorAll('[data-dash-open-planned]').forEach(el => {
    el.onclick = () => navigate('#/planned');
  });
}

// ============================================================================
// 9. TRIPS DASHBOARD, EXPENSE SPLITS, FORUM, REVIEWS & PDF COLLAGE
// ============================================================================
function renderTripsView() {
  const tripIdParam = state.route.param;
  if (tripIdParam) {
    return renderTripDetailView(tripIdParam);
  }
  const allTrips = state.trips.filter(t => !t.deleted);
  const allPlanned = (state.plannedTrips || []).filter(p => !p.deleted && !p.converted);
  const years = getDashboardYears(allTrips, allPlanned);
  const yr = state.tripsYearFilter;
  const q = state.tripsSearch.trim().toLowerCase();
  const matchYear = (ms) => yr === 'ALL' || String(getTripYearFromMs(ms)) === String(yr);
  const matchQuery = (t) => !q || (t.name || t.title || '').toLowerCase().includes(q) || (t.destination || '').toLowerCase().includes(q) || (t.inviteCode || '').toLowerCase().includes(q);

  const activeTrips = allTrips.filter(t => !isTripCompleted(t) && matchYear(t.startDateMillis || t.endDateMillis) && matchQuery(t));
  const completedTrips = allTrips.filter(t => isTripCompleted(t) && matchYear(t.startDateMillis || t.endDateMillis) && matchQuery(t));
  const plannedTrips = allPlanned.filter(p => matchYear(p.startDateMillis || p.endDateMillis) && matchQuery(p));
  const allCount = activeTrips.length + completedTrips.length + plannedTrips.length;

  const getTripLiveSpend = (t) => {
    const loadedExp = state.tripExpenses[t.id];
    if (Array.isArray(loadedExp)) {
      return loadedExp.filter(e => !e.deleted).reduce((s, e) => s + Number(e.amountPaise || 0), 0);
    }
    return Number(t.totalExpensePaise || 0);
  };
  const totalSpend = [...activeTrips, ...completedTrips].reduce((sum, t) => sum + getTripLiveSpend(t), 0);

  const renderTripCard = (t) => {
    const accent = colorForTrip(t.id);
    const coverUrl = t.coverImageData ? `data:image/jpeg;base64,${t.coverImageData}` : '';
    const fullFit = t.coverShapeMode === 'FULL' ? 'full-fit' : '';
    const budget = Number(t.budgetPaise || 0);
    const spent = getTripLiveSpend(t);
    const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
    return `
      <div class="trip-card" style="--trip-accent:${accent};" data-open-trip="${esc(t.id)}">
        ${coverUrl ? `<div class="trip-cover-frame ${fullFit}"><img src="${coverUrl}" alt="${esc(t.name)} cover"></div>` : ''}
        <div class="between">
          <span class="pill" style="background:${accent}18;color:${accent};">${esc(t.currency || 'INR')}</span>
          <span class="mono small muted">${esc(t.inviteCode || '')}</span>
        </div>
        <div>
          <h3 style="font-size:17px;">${esc(t.name)}</h3>
          <div class="small muted">${esc(t.destination || 'Destination flexible')} • ${formatDate(t.startDateMillis)}</div>
        </div>
        <div class="between" style="border-top:1px solid var(--border);padding-top:10px;">
          <div>
            <div class="small muted">Total Trip Spend</div>
            <div class="mono" style="font-weight:800;font-size:17px;color:${accent};">${formatMoney(spent, t.currency)}</div>
          </div>
          <div style="text-align:right;">
            <div class="small muted">${(t.memberUids || []).length} travelers</div>
            ${budget > 0 ? `<div class="small">${pct}% of ${formatMoney(budget, t.currency)}</div>` : ''}
          </div>
        </div>
      </div>`;
  };

  const renderPlannedCard = (p) => `
    <div class="trip-card" style="--trip-accent:#2563eb;" data-open-planned="1">
      <div class="between"><span class="pill" style="background:#dbeafe;color:#1d4ed8;">Planned</span><span class="small muted">${p.startDateMillis ? formatDate(p.startDateMillis) : 'Date TBD'}</span></div>
      <div>
        <h3 style="font-size:17px;">${esc(p.title || p.name || 'Planned Trip')}</h3>
        <div class="small muted">${esc(p.destination || 'Destination flexible')}</div>
      </div>
      <div class="small muted" style="border-top:1px solid var(--border);padding-top:8px;">Open Planner →</div>
    </div>`;

  const f = state.tripsFilter;
  return `
    <div class="stack">
      <div class="between" style="flex-wrap:wrap;gap:10px;">
        <div>
          <h2>Your Trips</h2>
          <div class="muted small">${allCount} item(s) • Combined spend ${formatMoney(totalSpend)}</div>
        </div>
        <div class="row" style="flex-wrap:wrap;">
          <button class="btn btn-outline" id="btn-join-by-code" type="button">Join by Code</button>
          <button class="btn btn-primary" id="btn-new-trip" type="button">+ New Trip</button>
        </div>
      </div>

      <div class="compact-bordered-card">
        <button class="collapse-hdr-btn" id="btn-toggle-fin-overview" type="button" style="border:none;padding:2px 0;background:transparent;">
          <span>Financial Overview ${state.dashboardFinExpanded ? '' : '(Collapsed — tap to expand)'}</span>
          <span>${state.dashboardFinExpanded ? '▲' : '▼'}</span>
        </button>
        ${state.dashboardFinExpanded ? `
          <div class="grid grid-3" style="margin-top:6px;">
            <div class="compact-highlight-row zero"><span>Combined Spend</span><b class="mono">${formatMoney(totalSpend)}</b></div>
            <div class="compact-highlight-row pos"><span>Active Trips</span><b class="mono">${activeTrips.length}</b></div>
            <div class="compact-highlight-row zero"><span>Completed / Planned</span><b class="mono">${completedTrips.length} / ${plannedTrips.length}</b></div>
          </div>
        ` : ''}
      </div>

      <div class="between" style="flex-wrap:wrap;gap:10px;">
        <div class="row" style="flex-wrap:wrap;gap:6px;">
          <button class="tab-btn ${f === 'ALL' ? 'active' : ''}" data-tfilter="ALL" type="button">All (${allCount})</button>
          <button class="tab-btn ${f === 'ACTIVE' ? 'active' : ''}" data-tfilter="ACTIVE" type="button">Active (${activeTrips.length})</button>
          <button class="tab-btn ${f === 'COMPLETED' ? 'active' : ''}" data-tfilter="COMPLETED" type="button">Completed (${completedTrips.length})</button>
          <button class="tab-btn ${f === 'PLANNED' ? 'active' : ''}" data-tfilter="PLANNED" type="button">Planned (${plannedTrips.length})</button>
        </div>
        <div class="row" style="flex-wrap:wrap;gap:8px;">
          <select id="trips-year-filter" class="input" style="width:auto;min-width:112px;min-height:38px;">
            <option value="ALL" ${yr === 'ALL' ? 'selected' : ''}>All Years</option>
            ${years.map(y => `<option value="${y}" ${String(yr) === String(y) ? 'selected' : ''}>${y}</option>`).join('')}
          </select>
          <input class="input" id="trips-search-input" style="max-width:220px;" placeholder="Search trip, place..." value="${esc(state.tripsSearch)}">
        </div>
      </div>

      ${f === 'ALL' ? `
        <div class="stack" style="gap:12px;">
          <button class="collapse-hdr-btn" id="hdr-trips-active" type="button"><span>Active Trips (${activeTrips.length})</span><span>${state.dashActiveExpanded ? '▲' : '▼'}</span></button>
          ${state.dashActiveExpanded ? (activeTrips.length ? `<div class="grid grid-3">${activeTrips.map(renderTripCard).join('')}</div>` : '<div class="small muted" style="padding:4px 10px;">No active trips match the filter.</div>') : ''}

          <button class="collapse-hdr-btn" id="hdr-trips-completed" type="button"><span>Completed Trips (${completedTrips.length})</span><span>${state.dashCompletedExpanded ? '▲' : '▼'}</span></button>
          ${state.dashCompletedExpanded ? (completedTrips.length ? `<div class="grid grid-3">${completedTrips.map(renderTripCard).join('')}</div>` : '<div class="small muted" style="padding:4px 10px;">No completed trips match the filter.</div>') : ''}

          <button class="collapse-hdr-btn" id="hdr-trips-planned" type="button"><span>Planned Trips (${plannedTrips.length})</span><span>${state.dashPlannedExpanded ? '▲' : '▼'}</span></button>
          ${state.dashPlannedExpanded ? (plannedTrips.length ? `<div class="grid grid-3">${plannedTrips.map(renderPlannedCard).join('')}</div>` : '<div class="small muted" style="padding:4px 10px;">No planned trips match the filter.</div>') : ''}
        </div>
      ` : ''}

      ${f === 'ACTIVE' ? (activeTrips.length ? `<div class="grid grid-3">${activeTrips.map(renderTripCard).join('')}</div>` : '<div class="card" style="text-align:center;padding:30px;"><h3>No active trips</h3><button class="btn btn-primary" id="btn-empty-new-trip" type="button">+ Create Trip</button></div>') : ''}
      ${f === 'COMPLETED' ? (completedTrips.length ? `<div class="grid grid-3">${completedTrips.map(renderTripCard).join('')}</div>` : '<div class="card" style="text-align:center;padding:30px;"><h3>No completed trips found</h3></div>') : ''}
      ${f === 'PLANNED' ? (plannedTrips.length ? `<div class="grid grid-3">${plannedTrips.map(renderPlannedCard).join('')}</div>` : '<div class="card" style="text-align:center;padding:30px;"><h3>No planned trips found</h3></div>') : ''}
    </div>`;
}

function wireTripsView(container) {
  if (state.route.param) {
    wireTripDetailView(container, state.route.param);
    return;
  }
  container.querySelectorAll('[data-tfilter]').forEach(b => {
    b.onclick = () => { state.tripsFilter = b.dataset.tfilter; render(); };
  });
  container.querySelector('#trips-year-filter')?.addEventListener('change', e => { state.tripsYearFilter = e.target.value; render(); });
  container.querySelector('#btn-toggle-fin-overview')?.addEventListener('click', () => { state.dashboardFinExpanded = !state.dashboardFinExpanded; render(); });
  container.querySelector('#hdr-trips-active')?.addEventListener('click', () => { state.dashActiveExpanded = !state.dashActiveExpanded; render(); });
  container.querySelector('#hdr-trips-completed')?.addEventListener('click', () => { state.dashCompletedExpanded = !state.dashCompletedExpanded; render(); });
  container.querySelector('#hdr-trips-planned')?.addEventListener('click', () => { state.dashPlannedExpanded = !state.dashPlannedExpanded; render(); });
  const searchIn = container.querySelector('#trips-search-input');
  if (searchIn) searchIn.oninput = e => { state.tripsSearch = e.target.value; render(); };

  container.querySelectorAll('[data-open-trip]').forEach(card => {
    card.onclick = () => {
      state.selectedTripId = card.dataset.openTrip;
      state.tripTab = 'OVERVIEW';
      navigate(`#/trips/${card.dataset.openTrip}`);
    };
  });
  container.querySelectorAll('[data-open-planned]').forEach(card => {
    card.onclick = () => navigate('#/planned');
  });
  const joinBtn = container.querySelector('#btn-join-by-code');
  if (joinBtn) joinBtn.onclick = () => navigate('#/join');

  const openNewTrip = () => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const endIso = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
    openSimpleModal('Create New Trip', `
      <div class="field"><label>Trip Name *</label><input class="input" id="nt-name" placeholder="e.g. Goa Coastal Escape"></div>
      <div class="field"><label>Destination</label><input class="input" id="nt-dest" placeholder="e.g. North Goa, India"></div>
      <div class="grid grid-2">
        <div class="field"><label>Start Date</label><input class="input" id="nt-start" type="date" value="${todayIso}"></div>
        <div class="field"><label>End Date</label><input class="input" id="nt-end" type="date" value="${endIso}"></div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label>Currency</label><select id="nt-curr"><option value="INR">INR (₹)</option><option value="USD">USD ($)</option><option value="EUR">EUR (€)</option><option value="AED">AED</option><option value="SGD">SGD</option></select></div>
        <div class="field"><label>Budget (optional)</label><input class="input" id="nt-budget" type="number" placeholder="25000"></div>
      </div>
      <label class="row small" style="cursor:pointer;"><input type="checkbox" id="nt-public" checked> Allow friends to join via Trip Code link</label>
      <button class="btn btn-primary" id="nt-create-submit" type="button">Create Trip</button>
    `, (modal, close) => {
      modal.querySelector('#nt-create-submit').onclick = async () => {
        const name = modal.querySelector('#nt-name').value.trim();
        if (!name) return showToast('Enter a trip name');
        const dest = modal.querySelector('#nt-dest').value.trim();
        const startMs = new Date(modal.querySelector('#nt-start').value).getTime() || Date.now();
        const endMs = new Date(modal.querySelector('#nt-end').value).getTime() || startMs;
        const currency = modal.querySelector('#nt-curr').value;
        const budgetPaise = Math.round(Number(modal.querySelector('#nt-budget').value || 0) * 100);
        const publicJoin = modal.querySelector('#nt-public').checked;
        const tripId = toSafeId('trip');
        const inviteCode = 'TTS-' + Math.random().toString(36).slice(2, 8).toUpperCase();
        const uid = activeUserUid();
        const emailLower = activeUserEmail();

        await portalSetDoc(doc(db, 'trips', tripId), {
          name: name.slice(0, 100),
          destination: dest || null,
          inviteCode,
          currency,
          creatorUid: uid,
          creatorPhone: state.profile.phoneE164,
          creatorEmail: emailLower || null,
          creatorName: state.profile.displayName,
          startDateMillis: startMs,
          endDateMillis: Math.max(startMs, endMs),
          memberUids: [uid],
          memberPhones: [state.profile.phoneE164],
          memberEmails: emailLower ? [emailLower] : [],
          pendingPhones: [],
          invitedEmails: [],
          totalExpensePaise: 0,
          budgetPaise: budgetPaise > 0 ? budgetPaise : 0,
          archived: false,
          publicJoin,
          deleted: false,
          mutedByUids: [],
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        await portalSetDoc(doc(db, 'invitations', inviteCode), {
          inviteCode, tripId, tripName: name.slice(0, 100), destination: dest || null,
          creatorUid: uid, creatorPhone: state.profile.phoneE164, creatorName: state.profile.displayName,
          publicJoin, invitedEmails: [], active: true,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await portalSetDoc(doc(db, 'trips', tripId, 'travelers', `trv_${uid}`), {
          name: state.profile.displayName, phoneE164: state.profile.phoneE164,
          email: emailLower || null, linkedUid: uid, role: 'OWNER',
          upiId: state.profile.upiId || null,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        close();
        showToast(`Created trip "${name}"!`);
        navigate(`#/trips/${tripId}`);
      };
    });
  };
  const newBtn = container.querySelector('#btn-new-trip');
  const emptyNew = container.querySelector('#btn-empty-new-trip');
  if (newBtn) newBtn.onclick = openNewTrip;
  if (emptyNew) emptyNew.onclick = openNewTrip;
}

function renderTripDetailView(tripId) {
  ensureTripSubcollections(tripId);
  ensureTripCollageLoaded(tripId);
  const trip = state.trips.find(t => t.id === tripId) || state.adminTrips.find(t => t.id === tripId);
  if (!trip) {
    return `<div class="card"><h3>Loading trip...</h3><button class="btn btn-ghost btn-sm" onclick="window.location.hash='#/trips'">Back to Trips</button></div>`;
  }
  const accent = colorForTrip(trip.id);
  const travelers = state.tripTravelers[tripId] || [];
  const expenses = (state.tripExpenses[tripId] || []).filter(e => !e.deleted).sort((a, b) => (b.expenseDateMillis || 0) - (a.expenseDateMillis || 0));
  const settlements = (state.tripSettlements[tripId] || []).filter(s => !s.deleted);
  const checklists = (state.tripChecklists[tripId] || []).filter(c => !c.deleted);
  const comments = (state.tripComments[tripId] || []).sort((a, b) => (a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0));
  const reviews = (state.tripReviews[tripId] || []).filter(r => !r.deleted);
  const routeStops = (state.tripRouteStops[tripId] || []).filter(s => !s.deleted)
    .sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));

  const {
    netByPhone,
    paidByKey,
    shareByKey,
    memberSummaries,
    suggestions,
    resolveKey,
    getMemberShareForExpense
  } = computeTripBalances(travelers, expenses, settlements);

  const totalSpend = expenses.reduce((s, e) => s + Number(e.amountPaise || 0), 0);
  const memberCount = Math.max(1, memberSummaries.length || travelers.length);
  const perHead = Math.round(totalSpend / memberCount);
  const myKey = resolveKey(state.profile.phoneE164)
    || resolveKey(activeUserUid())
    || resolveKey(activeUserEmail())
    || state.profile.phoneE164;
  const myPaid = Number(paidByKey[myKey] || 0);
  const myShare = Number(shareByKey[myKey] || 0);
  const myNet = Number(netByPhone[myKey] || 0);

  const isStrictMember = (trip.memberUids || []).includes(activeUserUid());
  const isCreator = trip.creatorUid === activeUserUid() || state.isAdmin;
  const coverUrl = trip.coverImageData ? `data:image/jpeg;base64,${trip.coverImageData}` : '';
  const coverFitClass = trip.coverShapeMode === 'FULL' ? 'full-fit' : '';

  const tabs = ['OVERVIEW', 'EXPENSES', 'BALANCES', 'SUMMARY', 'TRAVELERS', 'CHECKLIST'];
  if (!tabs.includes(state.tripTab)) state.tripTab = 'OVERVIEW';

  const categoryTotals = {};
  const dailyBucketMap = new Map();
  expenses.forEach(e => {
    const cat = e.category || 'Other';
    const amt = Number(e.amountPaise || 0);
    categoryTotals[cat] = (categoryTotals[cat] || 0) + amt;
    const rawTs = e.expenseDateMillis ? Number(e.expenseDateMillis) : 0;
    const dayKey = rawTs ? new Date(rawTs).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'Undated';
    const prevDay = dailyBucketMap.get(dayKey) || { label: dayKey, sortTs: rawTs || Number.MAX_SAFE_INTEGER, amountPaise: 0, count: 0 };
    prevDay.amountPaise += amt;
    prevDay.count += 1;
    if (rawTs && rawTs < prevDay.sortTs) prevDay.sortTs = rawTs;
    dailyBucketMap.set(dayKey, prevDay);
  });
  const sortedCategories = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
  const sortedDailyEntries = Array.from(dailyBucketMap.values()).sort((a, b) => a.sortTs - b.sortTs);
  const categoryColors = {
    Food: '#d97706',
    Transport: '#0284c7',
    Stay: '#7c3aed',
    Accommodation: '#7c3aed',
    Activities: '#0d9488',
    'Party Time': '#d81b60',
    Shopping: '#db2777',
    Fuel: '#0369a1',
    Tickets: '#4f46e5',
    Other: '#64748b'
  };
  const catColorFor = (cat, idx) => categoryColors[cat] || TRIP_PALETTE[idx % TRIP_PALETTE.length];
  const collagePhotos = (state.tripCollagePhotos[tripId] || []).slice(0, TTS_COLLAGE_MAX);
  const budgetPaise = Number(trip.budgetPaise || 0);
  const budgetPct = budgetPaise > 0 ? Math.min(100, Math.round((totalSpend / budgetPaise) * 100)) : 0;
  const budgetRemaining = budgetPaise > 0 ? (budgetPaise - totalSpend) : 0;
  const activeDayCount = Math.max(1, sortedDailyEntries.length || 1);
  const dailyAvg = Math.round(totalSpend / activeDayCount);
  const maxDailyPaise = sortedDailyEntries.reduce((m, d) => Math.max(m, d.amountPaise), 1);
  const maxMemberFlow = memberSummaries.reduce((m, x) => Math.max(m, x.paidPaise || 0, x.sharePaise || 0), 1);
  const totalSettledPaise = settlements.reduce((s, x) => s + Number(x.amountPaise || 0), 0);

  let routeTotalKm = 0;
  for (let i = 1; i < routeStops.length; i++) {
    const dKm = Number(routeStops[i].legDistanceKm || 0) > 0
      ? Number(routeStops[i].legDistanceKm)
      : haversineKm(routeStops[i - 1].lat, routeStops[i - 1].lng, routeStops[i].lat, routeStops[i].lng);
    routeTotalKm += dKm;
  }

  const forumHtml = `
    <div class="forum-panel">
      <div class="between">
        <div>
          <h3>Trip Discussion Forum</h3>
          <div class="small muted">${comments.filter(c => !c.deleted).length} messages • Live member sync</div>
        </div>
        <div class="menu-anchor">
          <button class="btn btn-ghost btn-icon" id="trip-forum-menu-btn" type="button" aria-label="Forum options">⋮</button>
          ${state.openMenuId === 'trip_forum' ? `
            <div class="menu-popover">
              <button type="button" id="forum-show-members">View Discussion Members (${travelers.length})</button>
              ${state.publicConfig.tripCalendarEnabled ? `<button type="button" id="forum-open-cal">Open Trip Calendar</button>` : ''}
              <a href="https://meet.google.com/new" target="_blank" rel="noopener">Start Google Meet Call</a>
            </div>
          ` : ''}
        </div>
      </div>

      <div class="chat-scroll" id="trip-chat-scroll">
        ${comments.length === 0 ? `<div class="muted small" style="padding:18px;text-align:center;">No messages yet. Start planning with your group below!</div>` : ''}
        ${comments.map(c => {
          const isMine = c.authorUid === activeUserUid();
          if (c.deleted) return `<div class="small muted" style="font-style:italic;">Message removed by ${esc(c.authorName)}</div>`;
          return `
            <div class="chat-bubble ${isMine ? 'mine' : ''}">
              <div class="between small">
                <b>${esc(c.authorName)}</b>
                <span class="muted">${c.edited ? 'edited • ' : ''}${c.createdAt?.toDate ? c.createdAt.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Synced'}</span>
              </div>
              ${c.replyToSnippet ? `<div class="small muted" style="border-left:3px solid var(--primary);padding-left:6px;margin:4px 0;">Replying to ${esc(c.replyToAuthorName)}: ${esc(c.replyToSnippet)}</div>` : ''}
              ${c.mediaData ? `<img src="data:${esc(c.mediaMimeType || 'image/jpeg')};base64,${esc(c.mediaData)}" style="max-width:220px;border-radius:10px;margin-top:6px;display:block;" alt="Chat photo">` : ''}
              ${c.text ? `<div style="margin-top:4px;white-space:pre-wrap;">${esc(c.text)}</div>` : ''}
              <div class="row" style="margin-top:6px;gap:6px;">
                ${['👍', '❤️', '🔥', '😂'].map(em => `<button class="btn btn-ghost btn-sm" style="min-height:26px;padding:2px 7px;font-size:11px;" data-react-comment="${esc(c.id)}" data-emoji="${em}" type="button">${em} ${((c.reactionsMap || {})[em] || []).length || ''}</button>`).join('')}
                ${isMine || isCreator ? `<button class="btn btn-ghost btn-sm" style="min-height:26px;padding:2px 7px;font-size:11px;" data-del-comment="${esc(c.id)}" type="button">Delete</button>` : ''}
              </div>
            </div>`;
        }).join('')}
        ${(state.failedMessages[tripId] || []).map((fm, idx) => `
          <div class="chat-bubble mine failed" data-retry-failed="${idx}" title="Click to retry sending">
            <div class="between small"><b style="color:var(--danger);">Failed to send</b><span>Click Retry</span></div>
            <div>${esc(fm.text)}</div>
            <button class="btn btn-danger btn-sm" style="margin-top:6px;" data-retry-failed-btn="${idx}" type="button">Retry Send</button>
          </div>
        `).join('')}
      </div>

      <div class="row">
        <input class="input" id="trip-chat-input" style="flex:1;" placeholder="Write a message to ${esc(trip.name)}...">
        <input type="file" id="trip-chat-photo" accept="image/*" style="display:none;">
        <button class="btn btn-ghost" id="trip-chat-photo-btn" type="button" title="Attach image">📷</button>
        <button class="btn btn-primary" id="trip-chat-send-btn" type="button">Send</button>
      </div>
    </div>`;

  const reviewsHtml = `
    <div class="card stack">
      <div class="between">
        <div>
          <h3>Trip Reviews</h3>
          <div class="small muted">${reviews.length} member review(s) • Collated automatically into exported PDF report</div>
        </div>
        ${isStrictMember ? `<button class="btn btn-outline btn-sm" id="btn-write-review" type="button">+ Write / Edit Review</button>` : `<span class="pill pill-muted">Trip Members Only</span>`}
      </div>
      ${reviews.length === 0 ? `<div class="small muted">No trip reviews posted yet. Members can share highlights and ratings here!</div>` : `
        <div class="grid grid-2">
          ${reviews.map(r => `
            <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:14px;">
              <div class="between">
                <b>${esc(r.reviewerName)}</b>
                <span class="mono" style="color:var(--warn);font-weight:800;">${'★'.repeat(r.rating || 5)}${'☆'.repeat(5 - (r.rating || 5))}</span>
              </div>
              ${r.title ? `<div style="font-weight:700;margin-top:4px;">${esc(r.title)}</div>` : ''}
              <p class="small" style="margin:6px 0 0;">${esc(r.reviewText)}</p>
            </div>
          `).join('')}
        </div>
      `}
    </div>`;

  // Overhauled Printable PDF Trip Financial & Highlights Report (full wrap, smart Split, Day-wise table, all travelers, SVG Route Map, Auto Bento Collage)
  const topSpends = sortedCategories;
  const visitedPlaces = [...(state.tripCalendarPlaces[tripId] || []).filter(p => !p.deleted), ...routeStops];
  const dayWiseGroups = buildWebDayWisePaidByRows(expenses, travelers, trip.startDateMillis);
  const routeMapSvg = buildWebRouteMapSvg(routeStops, visitedPlaces, trip, accent);

  const printCollageHtml = `
    <div id="tts-print-collage" class="print-collage-only">
      <div style="border:2.5px solid ${accent};border-radius:16px;padding:18px;font-family:'Inter',sans-serif;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #e2e8f0;padding-bottom:12px;gap:12px;">
          <div style="flex:1;min-width:0;">
            <div style="font-size:11px;font-weight:800;color:${accent};text-transform:uppercase;letter-spacing:0.6px;">TravelTripSplits Live Financial &amp; Trip Report</div>
            <h1 style="font-size:22px;margin:3px 0;font-family:'Plus Jakarta Sans',sans-serif;">${esc(trip.name)}</h1>
            <div style="font-size:12px;color:#475569;">${esc(trip.destination || 'Shared Trip')} • ${formatDate(trip.startDateMillis)} – ${formatDate(trip.endDateMillis)} • Generated ${new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</div>
          </div>
          <div style="text-align:right;">
            <span style="background:${accent};color:#fff;padding:4px 10px;border-radius:999px;font-weight:800;font-size:10.5px;">${trip.archived ? 'COMPLETED' : 'ACTIVE SPLIT'}</span>
            <div style="font-size:20px;font-weight:800;margin-top:6px;font-family:'JetBrains Mono',monospace;">${formatMoney(totalSpend, trip.currency)}</div>
            <div style="font-size:11px;color:#475569;">${expenses.length} expenses • ${memberCount} travelers</div>
          </div>
        </div>

        ${coverUrl ? `<div class="trip-cover-frame ${coverFitClass}" style="margin:12px 0;max-height:175px;"><img src="${coverUrl}" alt="Cover"></div>` : ''}

        <div style="margin-top:12px;">
          <h4 style="margin:0 0 6px;font-size:12.5px;text-transform:uppercase;color:#334155;">Members Paid vs Fair Share — All ${memberSummaries.length} Travelers</h4>
          <table style="width:100%;border-collapse:collapse;font-size:11.5px;table-layout:fixed;">
            <thead>
              <tr style="background:#f1f5f9;text-align:left;">
                <th style="padding:6px 7px;border:1px solid #cbd5e1;width:28%;">Member</th>
                <th style="padding:6px 7px;border:1px solid #cbd5e1;text-align:right;width:22%;">Paid</th>
                <th style="padding:6px 7px;border:1px solid #cbd5e1;text-align:right;width:22%;">Fair Share</th>
                <th style="padding:6px 7px;border:1px solid #cbd5e1;text-align:right;width:28%;">Net Balance</th>
              </tr>
            </thead>
            <tbody>
              ${memberSummaries.map(m => `
                <tr>
                  <td style="padding:5px 7px;border:1px solid #e2e8f0;"><b>${esc(m.name)}</b></td>
                  <td style="padding:5px 7px;border:1px solid #e2e8f0;text-align:right;font-family:'JetBrains Mono',monospace;">${formatMoney(m.paidPaise, trip.currency)}</td>
                  <td style="padding:5px 7px;border:1px solid #e2e8f0;text-align:right;font-family:'JetBrains Mono',monospace;">${formatMoney(m.sharePaise, trip.currency)}</td>
                  <td style="padding:5px 7px;border:1px solid #e2e8f0;text-align:right;font-family:'JetBrains Mono',monospace;font-weight:700;color:${m.netPaise >= 0 ? '#047857' : '#b91c1c'};">${m.netPaise >= 0 ? '+' : ''}${formatMoney(m.netPaise, trip.currency)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
          <div style="background:#f8fafc;padding:10px;border-radius:10px;border:1px solid #cbd5e1;">
            <h4 style="margin:0 0 6px;font-size:12px;">Category Breakdown</h4>
            ${topSpends.map(([cat, amt]) => {
              const pct = totalSpend > 0 ? Math.round((amt / totalSpend) * 100) : 0;
              return `<div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;margin:3px 0;"><span>${esc(cat)} (${pct}%)</span><b style="text-align:right;">${formatMoney(amt, trip.currency)}</b></div>`;
            }).join('') || '<div style="font-size:11.5px;">No expenses recorded</div>'}
          </div>
          <div style="background:#f8fafc;padding:10px;border-radius:10px;border:1px solid #cbd5e1;">
            <h4 style="margin:0 0 6px;font-size:12px;">Pending Settlements (${suggestions.length})</h4>
            ${suggestions.map(s => `<div style="font-size:11.5px;margin:3px 0;"><b>${esc(s.fromName)}</b> → <b>${esc(s.toName)}</b>: <b>${formatMoney(s.amountPaise, trip.currency)}</b></div>`).join('') || '<div style="font-size:11.5px;color:#047857;font-weight:700;">All settled up!</div>'}
          </div>
        </div>

        ${expenses.length ? `
          <div style="margin-top:12px;">
            <h4 style="margin:0 0 6px;font-size:12.5px;text-transform:uppercase;color:#334155;">Expenses Ledger (${expenses.length} items)</h4>
            <table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed;">
              <thead>
                <tr style="background:#f1f5f9;text-align:left;">
                  <th style="padding:5px 6px;border:1px solid #cbd5e1;width:13%;">Date</th>
                  <th style="padding:5px 6px;border:1px solid #cbd5e1;width:25%;">Description</th>
                  <th style="padding:5px 6px;border:1px solid #cbd5e1;width:13%;">Category</th>
                  <th style="padding:5px 6px;border:1px solid #cbd5e1;width:15%;">Paid By</th>
                  <th style="padding:5px 6px;border:1px solid #cbd5e1;text-align:right;width:13%;">Amount</th>
                  <th style="padding:5px 6px;border:1px solid #cbd5e1;width:21%;">Split</th>
                </tr>
              </thead>
              <tbody>
                ${expenses.map(e => `
                  <tr>
                    <td style="padding:4px 6px;border:1px solid #e2e8f0;">${formatDate(e.expenseDateMillis)}</td>
                    <td style="padding:4px 6px;border:1px solid #e2e8f0;">${esc(e.description)}</td>
                    <td style="padding:4px 6px;border:1px solid #e2e8f0;">${esc(e.category || 'Other')}</td>
                    <td style="padding:4px 6px;border:1px solid #e2e8f0;">${esc(e.paidByName)}</td>
                    <td style="padding:4px 6px;border:1px solid #e2e8f0;text-align:right;font-family:'JetBrains Mono',monospace;">${formatMoney(e.amountPaise, trip.currency)}</td>
                    <td style="padding:4px 6px;border:1px solid #e2e8f0;">${esc(formatWebExpenseSplitLabel(e, travelers))}</td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>` : ''}

        <div style="margin-top:12px;">
          <h4 style="margin:0 0 6px;font-size:12.5px;text-transform:uppercase;color:#334155;">Day-wise Payment Breakdown by Payer</h4>
          <table style="width:100%;border-collapse:collapse;font-size:11px;table-layout:fixed;">
            <thead>
              <tr style="background:#064e3b;color:#fff;text-align:left;">
                <th style="padding:5px 7px;border:1px solid #064e3b;width:24%;">Paid By</th>
                <th style="padding:5px 7px;border:1px solid #064e3b;width:56%;">Day-wise Payment</th>
                <th style="padding:5px 7px;border:1px solid #064e3b;text-align:right;width:20%;">Amount</th>
              </tr>
            </thead>
            <tbody>
              ${dayWiseGroups.map(g => {
                if (!g.entries.length) {
                  return `<tr><td style="padding:5px 7px;border:1px solid #cbd5e1;font-weight:700;">${esc(g.name)}</td><td style="padding:5px 7px;border:1px solid #cbd5e1;color:#64748b;">No payments recorded</td><td style="padding:5px 7px;border:1px solid #cbd5e1;text-align:right;font-family:'JetBrains Mono',monospace;color:#64748b;">${formatMoney(0, trip.currency)}</td></tr>`;
                }
                const subRows = g.entries.map((e, sIdx) => `
                  <div style="display:flex;justify-content:space-between;gap:8px;padding:4px 7px;${sIdx > 0 ? 'border-top:1px solid #e2e8f0;' : ''}">
                    <span><b>${esc(e.dayLabel)}</b> — ${esc(e.desc)}</span>
                  </div>`).join('');
                const subAmts = g.entries.map((e, sIdx) => `
                  <div style="padding:4px 7px;text-align:right;font-family:'JetBrains Mono',monospace;${sIdx > 0 ? 'border-top:1px solid #e2e8f0;' : ''}">${formatMoney(e.amountPaise, trip.currency)}</div>`).join('');
                const subTot = g.entries.length > 1 ? `<div style="padding:4px 7px;background:#ecfdf5;border-top:1px solid #cbd5e1;font-weight:700;color:#065f46;">Total Paid</div>` : '';
                const subTotAmt = g.entries.length > 1 ? `<div style="padding:4px 7px;background:#ecfdf5;border-top:1px solid #cbd5e1;text-align:right;font-family:'JetBrains Mono',monospace;font-weight:700;color:#065f46;">${formatMoney(g.total, trip.currency)}</div>` : '';
                return `
                  <tr>
                    <td style="padding:6px 7px;border:1px solid #cbd5e1;vertical-align:top;"><b>${esc(g.name)}</b><div style="font-size:10px;color:#64748b;">${g.entries.length} payment${g.entries.length === 1 ? '' : 's'}</div></td>
                    <td style="padding:0;border:1px solid #cbd5e1;vertical-align:top;">${subRows}${subTot}</td>
                    <td style="padding:0;border:1px solid #cbd5e1;vertical-align:top;">${subAmts}${subTotAmt}</td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>

        ${routeMapSvg ? `
          <div style="margin-top:12px;background:#f8fafc;padding:10px;border-radius:10px;border:1px solid #cbd5e1;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;gap:8px;">
              <h4 style="margin:0;font-size:12px;">Route Map Snippet &amp; Distances</h4>
              <span style="font-size:10.5px;font-weight:700;color:#065f46;background:#d1fae5;padding:2px 8px;border-radius:999px;">${routeTotalKm > 0 ? routeTotalKm.toFixed(1) + ' km total • ' : ''}${routeStops.length || visitedPlaces.length || 1} stop(s)</span>
            </div>
            ${routeMapSvg}
          </div>` : ''}

        ${visitedPlaces.length ? `
          <div style="margin-top:10px;">
            <h4 style="margin:0 0 5px;font-size:12px;">Places Covered (${visitedPlaces.length})</h4>
            <div style="display:flex;flex-wrap:wrap;gap:5px;">
              ${visitedPlaces.slice(0, 12).map(p => `<span style="border:1px solid ${accent};border-radius:999px;padding:2px 8px;font-size:10.5px;font-weight:700;">📍 ${esc(p.placeName)}</span>`).join('')}
            </div>
          </div>` : ''}

        ${reviews.length ? `
          <div style="margin-top:12px;background:#fefce8;border:1.5px dashed #ca8a04;border-radius:12px;padding:10px;">
            <h4 style="margin:0 0 6px;font-size:12px;">Traveler Reviews</h4>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              ${reviews.map(r => `<div style="background:#fff;padding:8px;border-radius:8px;border:1px solid #e2e8f0;font-size:11px;"><b>${esc(r.reviewerName)}</b> (${'★'.repeat(r.rating || 5)})<div style="margin-top:3px;">${esc(r.reviewText)}</div></div>`).join('')}
            </div>
          </div>` : ''}
      </div>

      ${collagePhotos.length ? `
        <div class="tts-print-bento-page">
          <div style="background:#064e3b;color:#fff;padding:12px 16px;border-radius:12px;margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;">
            <div>
              <div style="font-size:16px;font-weight:800;font-family:'Plus Jakarta Sans',sans-serif;">Trip Photo Memories Collage</div>
              <div style="font-size:11px;color:#a7f3d0;">${esc(trip.name)} • ${esc(trip.destination || 'Shared Adventure')}</div>
            </div>
            <span style="background:${accent};padding:4px 10px;border-radius:999px;font-size:10.5px;font-weight:700;">${collagePhotos.length} Photo${collagePhotos.length === 1 ? '' : 's'}</span>
          </div>
          <div class="tts-bento-grid" style="${buildWebBentoGridStyle(collagePhotos.length)}">
            ${collagePhotos.map((p, idx) => `<div class="tts-bento-cell" style="${collagePhotos.length === 3 && idx === 0 ? 'grid-column:span 2;' : (collagePhotos.length === 5 && idx === 0 ? 'grid-column:span 2;' : '')}"><img src="${p.dataUrl}" alt="Trip memory ${idx + 1}"></div>`).join('')}
          </div>
        </div>` : ''}
    </div>`;

  return `
    ${printCollageHtml}
    <div class="stack">
      <div class="between">
        <button class="btn btn-ghost btn-sm" id="btn-back-trips" type="button">← All Trips</button>
        <div class="row">
          <button class="btn btn-ghost btn-sm" id="btn-trip-sync-now" type="button">↻ Sync Trip</button>
          ${state.publicConfig.tripCalendarEnabled ? `<button class="btn btn-outline btn-sm" id="btn-trip-open-cal" type="button">📅 Calendar</button>` : ''}
          ${state.publicConfig.tripRouteMapEnabled ? `<button class="btn btn-outline btn-sm" id="btn-trip-open-route" type="button">🧭 Route Map (${routeStops.length})</button>` : ''}
          <button class="btn btn-primary btn-sm" id="btn-trip-print-pdf" type="button">🖨️ Export PDF Report</button>
          <div class="menu-anchor">
            <button class="btn btn-ghost btn-icon" id="trip-actions-menu-btn" type="button" aria-label="Trip options">⋮</button>
            ${state.openMenuId === 'trip_header' ? `
              <div class="menu-popover">
                <button type="button" id="trip-copy-invite-btn">Copy Invite Link</button>
                <button type="button" id="trip-upload-cover-btn">Upload / Crop Cover Photo</button>
                ${isCreator ? `<button type="button" id="trip-toggle-archive-btn">${trip.archived ? 'Unarchive Trip' : 'Archive Trip'}</button>` : ''}
                ${isCreator ? `<button type="button" id="trip-delete-btn" style="color:var(--danger);">Delete Trip</button>` : ''}
              </div>
            ` : ''}
          </div>
        </div>
      </div>

      <div class="card stack" style="border-top:6px solid ${accent};">
        ${coverUrl ? `<div class="trip-cover-frame detail-showcase"><img src="${coverUrl}" alt="${esc(trip.name)} cover photo"></div>` : ''}
        <div class="between">
          <div class="row">
            ${!coverUrl ? `<div class="avatar-circle" style="width:54px;height:54px;background:${accent}22;color:${accent};font-size:20px;">✈️</div>` : ''}
            <div>
              <h2>${esc(trip.name)}</h2>
              <div class="small muted">${esc(trip.destination || 'Shared Adventure')} • ${formatDate(trip.startDateMillis)} – ${formatDate(trip.endDateMillis)} • Code: <span class="mono"><b>${esc(trip.inviteCode)}</b></span></div>
            </div>
          </div>
          <div class="row">
            <button class="btn btn-primary" id="btn-add-expense" type="button">+ Add Expense</button>
          </div>
        </div>

        <div class="grid grid-4">
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Total Trip Spend</div>
            <div class="mono" style="font-size:18px;font-weight:800;color:${accent};">${formatMoney(totalSpend, trip.currency)}</div>
            <div class="small muted">Avg ${formatMoney(perHead, trip.currency)} / person</div>
          </div>
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Your Paid</div>
            <div class="mono" style="font-size:18px;font-weight:800;">${formatMoney(myPaid, trip.currency)}</div>
            <div class="small muted">Contributed upfront</div>
          </div>
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Your Actual Share</div>
            <div class="mono" style="font-size:18px;font-weight:800;color:var(--primary-dark);">${formatMoney(myShare, trip.currency)}</div>
            <div class="small muted">Your split portion</div>
          </div>
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Your Net Position</div>
            <div class="mono" style="font-size:18px;font-weight:800;color:${myNet >= 0 ? 'var(--ok)' : 'var(--danger)'};">${myNet >= 0 ? '+' : ''}${formatMoney(myNet, trip.currency)}</div>
            <div class="small muted">${suggestions.length} pending transfer(s)</div>
          </div>
        </div>
      </div>

      <div class="tab-bar">
        ${tabs.map(t => `<button class="tab-btn ${state.tripTab === t ? 'active' : ''}" data-triptab="${t}" type="button">${t}</button>`).join('')}
      </div>

      ${state.tripTab === 'OVERVIEW' ? `
        <div class="grid grid-2">
          <div class="card stack">
            <div class="between"><h3>Recent Expenses</h3><button class="btn btn-ghost btn-sm" data-triptab="EXPENSES" type="button">See All (${expenses.length})</button></div>
            ${expenses.slice(0, 5).map(e => {
              const eShare = getMemberShareForExpense(e, myKey);
              return `
                <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
                  <div>
                    <b>${esc(e.description)}</b>
                    <div class="small muted">${esc(e.category)} • Paid by ${esc(e.paidByName)} • ${e.splitMethod}</div>
                  </div>
                  <div style="text-align:right;">
                    <div class="mono" style="font-weight:800;">${formatMoney(e.amountPaise, trip.currency)}</div>
                    <div class="small muted mono">Your share: ${formatMoney(eShare, trip.currency)}</div>
                  </div>
                </div>`;
            }).join('') || '<div class="muted small">No expenses added yet.</div>'}
          </div>
          <div class="card stack">
            <div class="between"><h3>Who Owes Whom</h3><button class="btn btn-ghost btn-sm" data-triptab="BALANCES" type="button">Settle Up</button></div>
            ${suggestions.map(s => `
              <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
                <div><b>${esc(s.fromName)}</b> → <b>${esc(s.toName)}</b></div>
                <div class="mono" style="font-weight:800;color:var(--primary);">${formatMoney(s.amountPaise, trip.currency)}</div>
              </div>
            `).join('') || '<div class="pill">All settled up!</div>'}
          </div>
        </div>
        ${forumHtml}
        ${reviewsHtml}
      ` : ''}

      ${state.tripTab === 'EXPENSES' ? `
        <div class="card stack">
          <div class="between"><h3>All Expenses (${expenses.length})</h3><button class="btn btn-primary btn-sm" id="btn-add-expense-2" type="button">+ Add Expense</button></div>
          ${expenses.map(e => {
            const eShare = getMemberShareForExpense(e, myKey);
            return `
              <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
                <div>
                  <b>${esc(e.description)}</b> <span class="pill pill-muted">${esc(e.category)}</span>
                  <div class="small muted">${formatDate(e.expenseDateMillis)} • Paid by ${esc(e.paidByName)} • ${e.splitMethod}</div>
                  <div class="small mono" style="color:var(--primary-dark);">Your share: ${formatMoney(eShare, trip.currency)}</div>
                </div>
                <div class="row">
                  <span class="mono" style="font-weight:800;">${formatMoney(e.amountPaise, trip.currency)}</span>
                  <button class="btn btn-ghost btn-sm" data-edit-expense="${esc(e.id)}" type="button">Edit</button>
                  <button class="btn btn-danger btn-sm" data-del-expense="${esc(e.id)}" type="button">Delete</button>
                </div>
              </div>`;
          }).join('') || '<div class="muted small">No expenses yet.</div>'}
        </div>
      ` : ''}

      ${state.tripTab === 'BALANCES' ? `
        <div class="stack">
          <div class="compact-bordered-card">
            <div class="between">
              <h3>Individual Net Balances</h3>
              <span class="small muted">${memberSummaries.length} traveler(s)</span>
            </div>
            ${memberSummaries.map(m => {
              const cls = m.netPaise > 50 ? 'pos' : (m.netPaise < -50 ? 'neg' : 'zero');
              const label = m.netPaise > 50 ? `Receives +${formatMoney(m.netPaise, trip.currency)}` : (m.netPaise < -50 ? `Owes ${formatMoney(Math.abs(m.netPaise), trip.currency)}` : 'Settled');
              return `<div class="compact-highlight-row ${cls}"><b>${esc(m.name)}</b><span class="mono" style="font-weight:800;">${label}</span></div>`;
            }).join('') || '<div class="small muted">No travelers yet.</div>'}
          </div>

          <div class="card stack">
            <h3>Simplified Settlements &amp; 1-Tap UPI</h3>
            ${suggestions.map((s, idx) => {
              const upiLink = s.toUpiId
                ? `upi://pay?pa=${encodeURIComponent(s.toUpiId)}&pn=${encodeURIComponent(s.toName)}&am=${(s.amountPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(trip.name)}`
                : '';
              const waText = `Hi ${s.toName}, I am settling ${formatMoney(s.amountPaise, trip.currency)} for our trip "${trip.name}" on TravelTripSplits.`;
              return `
                <div class="between" style="padding:12px;border:1px solid var(--border);border-radius:14px;">
                  <div>
                    <b>${esc(s.fromName)}</b> pays <b>${esc(s.toName)}</b>
                    <div class="mono" style="font-size:17px;font-weight:800;color:var(--primary);">${formatMoney(s.amountPaise, trip.currency)}</div>
                    ${s.toUpiId ? `<div class="small muted mono">UPI: ${esc(s.toUpiId)}</div>` : ''}
                  </div>
                  <div class="row">
                    ${upiLink ? `<a class="btn btn-outline btn-sm" href="${upiLink}">Pay UPI</a>` : ''}
                    <a class="btn btn-ghost btn-sm" href="https://api.whatsapp.com/send?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">WhatsApp</a>
                    <button class="btn btn-primary btn-sm" data-settle-idx="${idx}" type="button">Record Settled</button>
                  </div>
                </div>`;
            }).join('') || '<div class="pill">Everyone is settled!</div>'}
            ${settlements.length ? `<h4>Settlement History</h4>${settlements.map(s => `<div class="between small" style="padding:6px 0;border-bottom:1px solid var(--border);"><span>${esc(s.fromName)} → ${esc(s.toName)} (${formatDate(s.settledDateMillis)})</span><b class="mono">${formatMoney(s.amountPaise, trip.currency)}</b></div>`).join('')}` : ''}
          </div>
        </div>
      ` : ''}

      ${state.tripTab === 'SUMMARY' ? `
        <div class="stack">
          <div class="card stack">
            <div class="between" style="flex-wrap:wrap;gap:10px;">
              <div>
                <h3>Trip Expenses Summary</h3>
                <div class="small muted">${expenses.length} expense(s) • ${memberSummaries.length} traveler(s) • ${settlements.length} recorded settlement(s) (${formatMoney(totalSettledPaise, trip.currency)})</div>
              </div>
              <button class="btn btn-primary btn-sm" id="btn-summary-export-pdf" type="button">🖨️ Export Latest PDF</button>
            </div>

            <div class="kpi-grid-4">
              <div class="kpi-card">
                <div class="kpi-label">Total Spend</div>
                <div class="kpi-value mono">${formatMoney(totalSpend, trip.currency)}</div>
                <div class="small muted">${expenses.length} logged item(s)</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Daily Average</div>
                <div class="kpi-value mono" style="color:var(--primary);">${formatMoney(dailyAvg, trip.currency)}</div>
                <div class="small muted">Across ${activeDayCount} active day(s)</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">Per-Person Avg</div>
                <div class="kpi-value mono" style="color:var(--primary-dark);">${formatMoney(perHead, trip.currency)}</div>
                <div class="small muted">Split across ${memberCount} traveler(s)</div>
              </div>
              <div class="kpi-card">
                <div class="kpi-label">${budgetPaise > 0 ? 'Budget Status' : 'Top Category'}</div>
                ${budgetPaise > 0 ? `
                  <div class="kpi-value mono" style="color:${budgetRemaining >= 0 ? 'var(--ok)' : 'var(--danger)'};">${budgetRemaining >= 0 ? formatMoney(budgetRemaining, trip.currency) : '-' + formatMoney(Math.abs(budgetRemaining), trip.currency)}</div>
                  <div class="small muted">${budgetRemaining >= 0 ? `Left (${budgetPct}% used)` : `Over budget (${budgetPct}%)`}</div>
                ` : `
                  <div class="kpi-value" style="font-size:17px;">${sortedCategories.length ? esc(sortedCategories[0][0]) : '—'}</div>
                  <div class="small muted mono">${sortedCategories.length ? formatMoney(sortedCategories[0][1], trip.currency) : 'No expenses yet'}</div>
                `}
              </div>
            </div>

            ${budgetPaise > 0 ? `
              <div class="stack" style="gap:6px;">
                <div class="between small"><span>Budget Utilization (${budgetPct}%)</span><b class="mono">${formatMoney(totalSpend, trip.currency)} / ${formatMoney(budgetPaise, trip.currency)}</b></div>
                <div class="summary-bar-track"><div class="summary-bar-fill" style="width:${budgetPct}%;${totalSpend > budgetPaise ? 'background:var(--danger);' : ''}"></div></div>
              </div>` : ''}
          </div>

          <div class="grid grid-2">
            <div class="compact-bordered-card">
              <div class="between">
                <h3>Category Breakdown</h3>
                <span class="small muted">${sortedCategories.length} categor${sortedCategories.length === 1 ? 'y' : 'ies'}</span>
              </div>
              ${sortedCategories.map(([cat, amt], idx) => {
                const pct = totalSpend > 0 ? Math.round((amt / totalSpend) * 100) : 0;
                const cColor = catColorFor(cat, idx);
                return `
                  <div class="compact-highlight-row" style="background:${cColor}16;border-color:${cColor}44;">
                    <span class="row" style="gap:7px;"><span class="cat-dot" style="background:${cColor};"></span><b>${esc(cat)}</b><span class="muted small">(${pct}%)</span></span>
                    <span class="mono" style="font-weight:800;">${formatMoney(amt, trip.currency)}</span>
                  </div>`;
              }).join('') || '<div class="small muted">No expenses recorded yet.</div>'}
            </div>

            <div class="card stack">
              <div class="between">
                <h3>Daily Spend Breakdown</h3>
                <span class="small muted">${sortedDailyEntries.length} day(s)</span>
              </div>
              ${sortedDailyEntries.slice(0, 10).map((d) => {
                const barPct = maxDailyPaise > 0 ? Math.round((d.amountPaise / maxDailyPaise) * 100) : 0;
                return `
                  <div class="stack" style="gap:5px;">
                    <div class="between small">
                      <span><b>${esc(d.label)}</b> <span class="muted">• ${d.count} item(s)</span></span>
                      <span class="mono" style="font-weight:700;">${formatMoney(d.amountPaise, trip.currency)}</span>
                    </div>
                    <div class="summary-bar-track"><div class="summary-bar-fill" style="width:${Math.max(barPct, d.amountPaise > 0 ? 4 : 0)}%;"></div></div>
                  </div>`;
              }).join('') || '<div class="small muted">No expenses recorded yet.</div>'}
            </div>
          </div>

          <div class="compact-bordered-card" style="overflow-x:auto;">
            <div class="between">
              <div>
                <h3>Traveler Share Breakdown</h3>
                <div class="small muted">All ${memberSummaries.length} travelers • Paid upfront vs fair share</div>
              </div>
            </div>
            ${memberSummaries.map(m => {
              const cls = m.netPaise > 50 ? 'pos' : (m.netPaise < -50 ? 'neg' : 'zero');
              const netLabel = m.netPaise > 50 ? `+${formatMoney(m.netPaise, trip.currency)}` : (m.netPaise < -50 ? `-${formatMoney(Math.abs(m.netPaise), trip.currency)}` : 'Settled');
              return `
                <div class="compact-highlight-row ${cls}">
                  <div>
                    <b>${esc(m.name)}</b>
                    <div class="small muted">Paid ${formatMoney(m.paidPaise, trip.currency)} • Share ${formatMoney(m.sharePaise, trip.currency)}</div>
                  </div>
                  <span class="mono" style="font-weight:800;">${netLabel}</span>
                </div>`;
            }).join('') || '<div class="small muted">No travelers yet.</div>'}
          </div>

          <div class="compact-bordered-card">
            <div class="between" style="flex-wrap:wrap;gap:8px;">
              <div>
                <h3>PDF Collage Photos (${collagePhotos.length}/${TTS_COLLAGE_MAX})</h3>
                <div class="small muted">Stored locally in your browser (saves cloud quota) • Bento grid on last PDF page</div>
              </div>
              ${collagePhotos.length < TTS_COLLAGE_MAX ? `<label class="btn btn-outline btn-sm" style="cursor:pointer;">+ Add Photos<input id="input-collage-photos" type="file" accept="image/*" multiple style="display:none;"></label>` : `<span class="pill pill-muted">Max 12</span>`}
            </div>
            ${collagePhotos.length ? `
              <div class="collage-thumb-grid">
                ${collagePhotos.map(p => `<div class="collage-thumb"><img src="${p.dataUrl}" alt="Collage photo"><button type="button" data-del-collage="${esc(p.id)}" aria-label="Remove photo">×</button></div>`).join('')}
              </div>
            ` : `<div class="small muted">No collage photos added yet. Upload up to 12 photos for a magazine bento collage in the PDF report.</div>`}
          </div>

          <div class="card stack">
            <div class="between" style="flex-wrap:wrap;gap:8px;">
              <div>
                <h3>Settlement Plan</h3>
                <div class="small muted">Minimum transfers needed to settle everyone completely</div>
              </div>
              <button class="btn btn-ghost btn-sm" data-triptab="BALANCES" type="button">Open Full Balances →</button>
            </div>
            ${suggestions.map((s, idx) => {
              const upiLink = s.toUpiId
                ? `upi://pay?pa=${encodeURIComponent(s.toUpiId)}&pn=${encodeURIComponent(s.toName)}&am=${(s.amountPaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(trip.name)}`
                : '';
              const waText = `Hi ${s.toName}, I am settling ${formatMoney(s.amountPaise, trip.currency)} for our trip "${trip.name}" on TravelTripSplits.`;
              return `
                <div class="settlement-row-atlas">
                  <div>
                    <b>${esc(s.fromName)}</b> → <b>${esc(s.toName)}</b>
                    <div class="mono" style="font-size:17px;font-weight:800;color:var(--primary);">${formatMoney(s.amountPaise, trip.currency)}</div>
                    ${s.toUpiId ? `<div class="small muted mono">UPI: ${esc(s.toUpiId)}</div>` : ''}
                  </div>
                  <div class="row" style="flex-wrap:wrap;">
                    ${upiLink ? `<a class="btn btn-outline btn-sm" href="${upiLink}">Pay UPI</a>` : ''}
                    <a class="btn btn-ghost btn-sm" href="https://api.whatsapp.com/send?text=${encodeURIComponent(waText)}" target="_blank" rel="noopener">WhatsApp</a>
                    <button class="btn btn-primary btn-sm" data-settle-idx="${idx}" type="button">Record Settled</button>
                  </div>
                </div>`;
            }).join('') || '<div class="balance-pill-pos">All settled up! No pending transfers.</div>'}
          </div>
        </div>
      ` : ''}

      ${state.tripTab === 'TRAVELERS' ? `
        <div class="card stack">
          <div class="between"><h3>Travelers (${travelers.length})</h3><button class="btn btn-primary btn-sm" id="btn-add-traveler" type="button">+ Add Traveler</button></div>
          ${travelers.map(t => {
            const mKey = resolveKey(t.phoneE164 || t.id);
            const tPaid = Number(paidByKey[mKey] || 0);
            const tShare = Number(shareByKey[mKey] || 0);
            const tNet = Number(netByPhone[mKey] || 0);
            return `
              <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
                <div>
                  <b>${esc(t.name)}</b> <span class="pill pill-muted">${esc(t.role)}</span>
                  <div class="small muted mono">${esc(t.phoneE164)}${t.email ? ' • ' + esc(t.email) : ''}${t.upiId ? ' • UPI: ' + esc(t.upiId) : ''}</div>
                  <div class="small muted mono">Paid: ${formatMoney(tPaid, trip.currency)} • Share: ${formatMoney(tShare, trip.currency)}</div>
                </div>
                <div class="mono" style="font-weight:700;color:${tNet >= 0 ? 'var(--ok)' : 'var(--danger)'};">${tNet >= 0 ? '+' : ''}${formatMoney(tNet, trip.currency)}</div>
              </div>`;
          }).join('')}
        </div>
      ` : ''}

      ${state.tripTab === 'CHECKLIST' ? `
        <div class="card stack">
          <div class="between"><h3>Packing Checklist &amp; Shared Notes</h3></div>
          <div class="row">
            <input class="input" id="cl-new-title" style="flex:1;" placeholder="Add packing item or shared note...">
            <select id="cl-new-cat" style="width:140px;"><option value="PACKING">Packing</option><option value="NOTE">Note</option></select>
            <button class="btn btn-primary" id="cl-add-btn" type="button">Add</button>
          </div>
          ${checklists.map(c => `
            <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
              <label class="row" style="cursor:pointer;">
                <input type="checkbox" ${c.completed ? 'checked' : ''} data-toggle-cl="${esc(c.id)}">
                <span style="${c.completed ? 'text-decoration:line-through;color:var(--text-muted);' : ''}">${esc(c.title)}</span>
                <span class="pill pill-muted">${esc(c.category)}</span>
              </label>
              <button class="btn btn-ghost btn-sm" data-del-cl="${esc(c.id)}" type="button">Remove</button>
            </div>
          `).join('') || '<div class="muted small">No checklist items yet.</div>'}
        </div>
      ` : ''}
    </div>`;
}

function wireTripDetailView(container, tripId) {
  const trip = state.trips.find(t => t.id === tripId) || state.adminTrips.find(t => t.id === tripId);
  if (!trip) return;
  const travelers = state.tripTravelers[tripId] || [];
  const expenses = (state.tripExpenses[tripId] || []).filter(e => !e.deleted);
  const settlements = (state.tripSettlements[tripId] || []).filter(s => !s.deleted);
  const { suggestions } = computeTripBalances(travelers, expenses, settlements);

  const backBtn = container.querySelector('#btn-back-trips');
  if (backBtn) backBtn.onclick = () => navigate('#/trips');

  container.querySelector('#btn-trip-sync-now')?.addEventListener('click', () => syncSingleTripNow(tripId, false));

  container.querySelectorAll('[data-triptab]').forEach(b => {
    b.onclick = () => { state.tripTab = b.dataset.triptab; render(); };
  });

  const calBtn = container.querySelector('#btn-trip-open-cal');
  if (calBtn) calBtn.onclick = () => {
    state.calendarSelectedTripFilter = tripId;
    if (trip.startDateMillis) state.calendarCursorMonth = new Date(new Date(trip.startDateMillis).getFullYear(), new Date(trip.startDateMillis).getMonth(), 1);
    navigate('#/calendar');
  };

  const routeBtn = container.querySelector('#btn-trip-open-route');
  if (routeBtn) routeBtn.onclick = () => {
    state.routeSelectedTarget = `trip:${tripId}`;
    state.routeSelectedDayFilter = 0;
    navigate('#/routes');
  };

  const triggerPdfPrint = async () => {
    await syncSingleTripNow(tripId, true);
    setTimeout(() => window.print(), 80);
  };
  const printBtn = container.querySelector('#btn-trip-print-pdf');
  const sumPdfBtn = container.querySelector('#btn-summary-export-pdf');
  if (printBtn) printBtn.onclick = triggerPdfPrint;
  if (sumPdfBtn) sumPdfBtn.onclick = triggerPdfPrint;

  container.querySelector('#input-collage-photos')?.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const existing = (state.tripCollagePhotos[tripId] || []).slice(0, TTS_COLLAGE_MAX);
    const remaining = Math.max(0, TTS_COLLAGE_MAX - existing.length);
    if (!remaining) return showToast(`Maximum ${TTS_COLLAGE_MAX} collage photos reached.`);
    const picked = files.slice(0, remaining);
    const newItems = [];
    for (const f of picked) {
      try {
        const dataUrl = await compressImageFileToDataUrl(f, 1280, 0.8);
        newItems.push({ id: toSafeId('img'), dataUrl, createdAt: Date.now() });
      } catch (_) {}
    }
    if (newItems.length) {
      await saveTripCollageItems(tripId, [...existing, ...newItems]);
      showToast(`Added ${newItems.length} local collage photo(s)!`);
      render();
    }
  });
  container.querySelectorAll('[data-del-collage]').forEach(btn => {
    btn.onclick = async () => {
      const id = btn.dataset.delCollage;
      const next = (state.tripCollagePhotos[tripId] || []).filter(p => p.id !== id);
      await saveTripCollageItems(tripId, next);
      render();
    };
  });

  const tripMenuBtn = container.querySelector('#trip-actions-menu-btn');
  if (tripMenuBtn) tripMenuBtn.onclick = e => {
    e.stopPropagation();
    state.openMenuId = state.openMenuId === 'trip_header' ? null : 'trip_header';
    render();
  };

  const copyInvBtn = container.querySelector('#trip-copy-invite-btn');
  if (copyInvBtn) copyInvBtn.onclick = async () => {
    const base = (state.publicConfig.githubPagesBaseUrl || 'https://traveltripsplits.github.io/TTS/').replace(/\/+$/, '');
    const url = `${base}/index.html?code=${encodeURIComponent(trip.inviteCode)}`;
    try { await navigator.clipboard.writeText(url); showToast('Invite link copied!'); } catch { showToast('Code: ' + trip.inviteCode); }
    state.openMenuId = null; render();
  };

  const cropCoverBtn = container.querySelector('#trip-upload-cover-btn');
  if (cropCoverBtn) cropCoverBtn.onclick = () => {
    state.openMenuId = null;
    openImageCropperModal({
      title: `Crop Cover Photo for ${trip.name}`,
      initialMode: trip.coverShapeMode === 'CIRCLE' ? 'CIRCLE' : trip.coverShapeMode === 'FULL' ? 'FULL' : 'BANNER',
      onSave: async ({ base64Only, shapeMode }) => {
        await portalUpdateDoc(doc(db, 'trips', tripId), {
          coverImageData: base64Only,
          coverShapeMode: shapeMode,
          updatedAt: serverTimestamp()
        });
        showToast('Trip cover updated!');
      }
    });
  };

  const toggleArch = container.querySelector('#trip-toggle-archive-btn');
  if (toggleArch) toggleArch.onclick = async () => {
    await portalUpdateDoc(doc(db, 'trips', tripId), { archived: !trip.archived, updatedAt: serverTimestamp() });
    state.openMenuId = null;
    showToast(trip.archived ? 'Trip restored to active' : 'Trip archived');
  };

  const delTripBtn = container.querySelector('#trip-delete-btn');
  if (delTripBtn) delTripBtn.onclick = async () => {
    const reason = prompt('Reason for deleting this trip (visible in audit log):', 'No longer needed');
    if (!reason || reason.trim().length < 3) return;
    await portalUpdateDoc(doc(db, 'trips', tripId), {
      deleted: true, deletionReason: reason.trim(), deletedByUid: activeUserUid(),
      deletedAtMillis: Date.now(), updatedAt: serverTimestamp()
    });
    await portalSetDoc(doc(db, 'deletionLogs', toSafeId('del')), {
      deletedByUid: activeUserUid(), tripId, tripName: trip.name,
      deletionReason: reason.trim(), createdAt: serverTimestamp()
    });
    state.openMenuId = null;
    showToast('Trip deleted');
    navigate('#/trips');
  };

  // Add / Edit Expense Modal (Equal / Exact / Percentage / Shares)
  const openExpenseModal = (existingExp = null) => {
    const travs = travelers.length ? travelers : [{ name: state.profile.displayName, phoneE164: state.profile.phoneE164 }];
    const isEdit = !!existingExp;
    const initAmt = isEdit ? (Number(existingExp.amountPaise || 0) / 100).toFixed(2) : '';
    const initPayer = isEdit ? existingExp.paidByPhone : state.profile.phoneE164;
    const initMethod = isEdit ? (existingExp.splitMethod || 'EQUAL') : 'EQUAL';
    const initCat = isEdit ? (existingExp.category || 'Food') : 'Food';
    const toDateStr = (ms) => {
      const d = new Date(ms);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    const toShortLabel = (ms) => new Date(ms).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
    const tripStartMs = startOfDayMillis(Number(trip.startDateMillis || 0) || Date.now());
    const tripEndMs = startOfDayMillis(Number(trip.endDateMillis || 0) || (tripStartMs + 2 * 86400000));
    const totalTripDays = Math.max(1, Math.min(31, Math.round((Math.max(tripEndMs, tripStartMs) - tripStartMs) / 86400000) + 1));
    const dayOpts = Array.from({ length: totalTripDays }, (_, i) => {
      const ms = tripStartMs + i * 86400000;
      return { day: i + 1, ms, iso: toDateStr(ms), short: toShortLabel(ms) };
    });
    const initDateMs = isEdit ? Number(existingExp.expenseDateMillis || Date.now()) : Date.now();
    let selectedDateIso = toDateStr(initDateMs);

    openSimpleModal(isEdit ? 'Edit Shared Expense' : 'Add Shared Expense', `
      <div class="field"><label>Description *</label><input class="input" id="ex-desc" value="${esc(existingExp?.description || '')}" placeholder="e.g. Dinner at Shack"></div>
      <div class="grid grid-2">
        <div class="field"><label>Amount (${esc(trip.currency)}) *</label><input class="input" id="ex-amt" type="number" step="0.01" value="${initAmt}" placeholder="1200"></div>
        <div class="field"><label>Category</label><select id="ex-cat">${Array.from(new Set(['Food', 'Stay', 'Transport', 'Activities', 'Party Time', 'Shopping', 'Other', initCat])).map(c => `<option ${initCat === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select></div>
      </div>
      <div class="field">
        <label>Expense Day (Auto-Dated) &amp; Custom Date</label>
        <div id="ex-day-pills" style="display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;margin-bottom:6px;">
          ${dayOpts.map(opt => `<button type="button" class="btn btn-sm ${opt.iso === selectedDateIso ? 'btn-primary' : 'btn-outline'}" data-ex-day-iso="${opt.iso}" style="white-space:nowrap;flex:0 0 auto;min-height:36px;">Day ${opt.day} · ${esc(opt.short)}</button>`).join('')}
        </div>
        <input class="input" id="ex-date" type="date" value="${selectedDateIso}">
      </div>
      <div class="grid grid-2">
        <div class="field"><label>Paid By</label><select id="ex-payer">${travs.map(t => `<option value="${esc(t.phoneE164)}" ${t.phoneE164 === initPayer ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Split Method</label><select id="ex-method">${['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES'].map(m => `<option value="${m}" ${initMethod === m ? 'selected' : ''}>${m}</option>`).join('')}</select></div>
      </div>
      <div id="ex-splits-area" class="stack"></div>
      <button class="btn btn-primary" id="ex-save-btn" type="button">${isEdit ? 'Update Expense' : 'Save Expense'}</button>
    `, (modal, close) => {
      const dateInput = modal.querySelector('#ex-date');
      const syncDayPillHighlight = () => {
        const cur = dateInput.value;
        modal.querySelectorAll('[data-ex-day-iso]').forEach(btn => {
          const active = btn.dataset.exDayIso === cur;
          btn.classList.toggle('btn-primary', active);
          btn.classList.toggle('btn-outline', !active);
        });
      };
      modal.querySelectorAll('[data-ex-day-iso]').forEach(btn => {
        btn.onclick = () => {
          dateInput.value = btn.dataset.exDayIso;
          syncDayPillHighlight();
        };
      });
      dateInput.onchange = syncDayPillHighlight;
      const renderSplitsInputs = () => {
        const method = modal.querySelector('#ex-method').value;
        const area = modal.querySelector('#ex-splits-area');
        const oldShares = existingExp?.sharesMap || {};
        if (method === 'EQUAL') {
          area.innerHTML = `<div class="small muted">Split equally among selected travelers:</div>` +
            travs.map(t => {
              const checked = !isEdit || Object.keys(oldShares).length === 0 || Number(oldShares[t.phoneE164] || 0) > 0;
              return `<label class="row small"><input type="checkbox" class="ex-eq-chk" value="${esc(t.phoneE164)}" ${checked ? 'checked' : ''}> ${esc(t.name)}</label>`;
            }).join('');
        } else {
          const hint = method === 'PERCENTAGE' ? '%' : method === 'SHARES' ? 'shares' : trip.currency;
          area.innerHTML = travs.map(t => {
            const oldP = Number(oldShares[t.phoneE164] || 0);
            const def = isEdit && method === 'EXACT' && oldP > 0
              ? (oldP / 100).toFixed(2)
              : method === 'PERCENTAGE' ? (100 / travs.length).toFixed(1)
              : method === 'SHARES' ? '1' : '';
            return `
              <div class="between small">
                <span>${esc(t.name)}</span>
                <input class="input ex-val-in" style="width:120px;min-height:36px;" data-phone="${esc(t.phoneE164)}" type="number" step="0.01" value="${def}" placeholder="${hint}">
              </div>`;
          }).join('');
        }
      };
      renderSplitsInputs();
      modal.querySelector('#ex-method').onchange = renderSplitsInputs;

      modal.querySelector('#ex-save-btn').onclick = async () => {
        const desc = modal.querySelector('#ex-desc').value.trim();
        const amtRupees = Number(modal.querySelector('#ex-amt').value);
        const amountPaise = Math.round(amtRupees * 100);
        if (!desc || !(amountPaise > 0)) return showToast('Enter valid description and positive amount');
        const paidByPhone = modal.querySelector('#ex-payer').value;
        const paidByObj = travs.find(t => t.phoneE164 === paidByPhone) || travs[0];
        const method = modal.querySelector('#ex-method').value;
        const sharesMap = {};

        if (method === 'EQUAL') {
          const checked = Array.from(modal.querySelectorAll('.ex-eq-chk:checked')).map(c => c.value);
          if (!checked.length) return showToast('Select at least one traveler');
          const each = Math.floor(amountPaise / checked.length);
          let rem = amountPaise - each * checked.length;
          checked.forEach(ph => { sharesMap[ph] = each + (rem-- > 0 ? 1 : 0); });
        } else if (method === 'EXACT') {
          let sum = 0;
          modal.querySelectorAll('.ex-val-in').forEach(inp => {
            const p = Math.round(Number(inp.value || 0) * 100);
            if (p > 0) { sharesMap[inp.dataset.phone] = p; sum += p; }
          });
          if (Math.abs(sum - amountPaise) > 2) return showToast(`Exact splits sum (${(sum / 100).toFixed(2)}) must equal ${(amountPaise / 100).toFixed(2)}`);
        } else if (method === 'PERCENTAGE') {
          let pctSum = 0;
          const entries = [];
          modal.querySelectorAll('.ex-val-in').forEach(inp => {
            const p = Number(inp.value || 0);
            if (p > 0) { pctSum += p; entries.push([inp.dataset.phone, p]); }
          });
          if (Math.abs(pctSum - 100) > 0.5) return showToast('Percentages must total 100%');
          let assigned = 0;
          entries.forEach(([ph, p], idx) => {
            const val = idx === entries.length - 1 ? amountPaise - assigned : Math.round((amountPaise * p) / 100);
            sharesMap[ph] = val; assigned += val;
          });
        } else if (method === 'SHARES') {
          let totalW = 0;
          const entries = [];
          modal.querySelectorAll('.ex-val-in').forEach(inp => {
            const w = Number(inp.value || 0);
            if (w > 0) { totalW += w; entries.push([inp.dataset.phone, w]); }
          });
          if (!(totalW > 0)) return showToast('Total shares must be positive');
          let assigned = 0;
          entries.forEach(([ph, w], idx) => {
            const val = idx === entries.length - 1 ? amountPaise - assigned : Math.round((amountPaise * w) / totalW);
            sharesMap[ph] = val; assigned += val;
          });
        }

        const pickedDateVal = modal.querySelector('#ex-date')?.value || '';
        const expenseDateMillis = pickedDateVal ? new Date(`${pickedDateVal}T12:00:00`).getTime() : Date.now();
        if (isEdit) {
          await portalUpdateDoc(doc(db, 'trips', tripId, 'expenses', existingExp.id), {
            description: desc.slice(0, 120),
            amountPaise,
            category: modal.querySelector('#ex-cat').value,
            paidByPhone,
            paidByName: (paidByObj?.name || state.profile.displayName).slice(0, 60),
            splitMethod: method,
            sharesMap,
            expenseDateMillis,
            version: (existingExp.version || 1) + 1,
            updatedAt: serverTimestamp()
          });
          const newTotal = expenses.filter(e => e.id !== existingExp.id).reduce((s, e) => s + Number(e.amountPaise || 0), 0) + amountPaise;
          await portalUpdateDoc(doc(db, 'trips', tripId), { totalExpensePaise: newTotal, updatedAt: serverTimestamp() });
          close();
          showToast('Expense updated & synced!');
        } else {
          const expId = toSafeId('exp');
          await portalSetDoc(doc(db, 'trips', tripId, 'expenses', expId), {
            description: desc.slice(0, 120),
            amountPaise,
            category: modal.querySelector('#ex-cat').value,
            paidByPhone,
            paidByName: (paidByObj?.name || state.profile.displayName).slice(0, 60),
            splitMethod: method,
            sharesMap,
            expenseDateMillis,
            createdByUid: activeUserUid(),
            createdByName: state.profile.displayName.slice(0, 60),
            deleted: false,
            version: 1,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          const newTotal = expenses.reduce((s, e) => s + Number(e.amountPaise || 0), 0) + amountPaise;
          await portalUpdateDoc(doc(db, 'trips', tripId), { totalExpensePaise: newTotal, updatedAt: serverTimestamp() });
          close();
          showToast('Expense added & synced!');
        }
      };
    });
  };
  const addExp1 = container.querySelector('#btn-add-expense');
  const addExp2 = container.querySelector('#btn-add-expense-2');
  if (addExp1) addExp1.onclick = () => openExpenseModal(null);
  if (addExp2) addExp2.onclick = () => openExpenseModal(null);

  container.querySelectorAll('[data-edit-expense]').forEach(btn => {
    btn.onclick = () => {
      const exp = expenses.find(e => e.id === btn.dataset.editExpense);
      if (exp) openExpenseModal(exp);
    };
  });

  container.querySelectorAll('[data-del-expense]').forEach(btn => {
    btn.onclick = async () => {
      const exp = expenses.find(e => e.id === btn.dataset.delExpense);
      if (!exp) return;
      await portalUpdateDoc(doc(db, 'trips', tripId, 'expenses', exp.id), { deleted: true, version: (exp.version || 1) + 1, updatedAt: serverTimestamp() });
      const newTotal = Math.max(0, expenses.filter(e => e.id !== exp.id).reduce((s, e) => s + Number(e.amountPaise || 0), 0));
      await portalUpdateDoc(doc(db, 'trips', tripId), { totalExpensePaise: newTotal, updatedAt: serverTimestamp() });
      showToast('Expense removed');
    };
  });

  container.querySelectorAll('[data-settle-idx]').forEach(btn => {
    btn.onclick = async () => {
      const s = suggestions[Number(btn.dataset.settleIdx)];
      if (!s) return;
      await portalSetDoc(doc(db, 'trips', tripId, 'settlements', toSafeId('stl')), {
        fromPhone: s.fromPhone, fromName: s.fromName, toPhone: s.toPhone, toName: s.toName,
        amountPaise: s.amountPaise, note: 'Settled on Web Portal', settledDateMillis: Date.now(),
        createdByUid: activeUserUid(), deleted: false,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      showToast(`Recorded ${formatMoney(s.amountPaise, trip.currency)} settlement`);
    };
  });

  const addTrvBtn = container.querySelector('#btn-add-traveler');
  if (addTrvBtn) addTrvBtn.onclick = () => {
    openSimpleModal('Add Traveler to Trip', `
      ${state.masterTravelers.length ? `
        <div class="field"><label>Quick Fill from Master Travelers</label>
          <select id="trv-master-pick"><option value="">-- Choose saved contact --</option>
            ${state.masterTravelers.map(m => `<option value="${esc(m.id)}">${esc(m.displayName)} (${esc(m.phoneE164)})</option>`).join('')}
          </select>
        </div>` : ''}
      <div class="field"><label>Name *</label><input class="input" id="trv-name"></div>
      <div class="field"><label>Mobile *</label><input class="input" id="trv-phone" placeholder="+91 9876543210"></div>
      <div class="field"><label>Email (optional, enables instant access)</label><input class="input" id="trv-email" type="email"></div>
      <div class="field"><label>UPI ID (optional)</label><input class="input" id="trv-upi"></div>
      <button class="btn btn-primary" id="trv-save" type="button">Add Traveler</button>
    `, (modal, close) => {
      const pick = modal.querySelector('#trv-master-pick');
      if (pick) pick.onchange = () => {
        const m = state.masterTravelers.find(x => x.id === pick.value);
        if (m) {
          modal.querySelector('#trv-name').value = m.displayName || '';
          modal.querySelector('#trv-phone').value = m.phoneE164 || '';
          modal.querySelector('#trv-email').value = m.email || '';
          modal.querySelector('#trv-upi').value = m.upiId || '';
        }
      };
      modal.querySelector('#trv-save').onclick = async () => {
        const name = modal.querySelector('#trv-name').value.trim();
        const phoneE164 = normalizePhoneE164(modal.querySelector('#trv-phone').value);
        const emailLower = modal.querySelector('#trv-email').value.trim().toLowerCase();
        const upiId = modal.querySelector('#trv-upi').value.trim();
        if (!name || !phoneE164) return showToast('Valid name & mobile number required');
        await portalSetDoc(doc(db, 'trips', tripId, 'travelers', toSafeId('trv')), {
          name: name.slice(0, 60), phoneE164, email: emailLower || null,
          upiId: upiId || null, role: 'MEMBER',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        const tripPatch = { pendingPhones: arrayUnion(phoneE164), memberPhones: arrayUnion(phoneE164), updatedAt: serverTimestamp() };
        if (emailLower) tripPatch.invitedEmails = arrayUnion(emailLower);
        await portalUpdateDoc(doc(db, 'trips', tripId), tripPatch);
        close();
        showToast(`Added ${name} to trip`);
      };
    });
  };

  // Checklists
  const clAddBtn = container.querySelector('#cl-add-btn');
  if (clAddBtn) clAddBtn.onclick = async () => {
    const title = container.querySelector('#cl-new-title').value.trim();
    if (!title) return;
    const category = container.querySelector('#cl-new-cat').value;
    await portalSetDoc(doc(db, 'trips', tripId, 'checklists', toSafeId('chk')), {
      title: title.slice(0, 160), category, completed: false,
      addedByUid: activeUserUid(), addedByName: state.profile.displayName, updatedByName: state.profile.displayName,
      deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    container.querySelector('#cl-new-title').value = '';
  };
  container.querySelectorAll('[data-toggle-cl]').forEach(chk => {
    chk.onchange = () => portalUpdateDoc(doc(db, 'trips', tripId, 'checklists', chk.dataset.toggleCl), {
      completed: chk.checked, updatedByName: state.profile.displayName, updatedAt: serverTimestamp()
    });
  });
  container.querySelectorAll('[data-del-cl]').forEach(btn => {
    btn.onclick = () => portalUpdateDoc(doc(db, 'trips', tripId, 'checklists', btn.dataset.delCl), {
      deleted: true, updatedByName: state.profile.displayName, updatedAt: serverTimestamp()
    });
  });

  // Discussion Forum Handlers
  const fMenuBtn = container.querySelector('#trip-forum-menu-btn');
  if (fMenuBtn) fMenuBtn.onclick = e => {
    e.stopPropagation();
    state.openMenuId = state.openMenuId === 'trip_forum' ? null : 'trip_forum';
    render();
  };
  const fMembers = container.querySelector('#forum-show-members');
  if (fMembers) fMembers.onclick = () => {
    state.openMenuId = null;
    openSimpleModal('Discussion Members', travelers.map(t => `
      <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
        <div><b>${esc(t.name)}</b><div class="small muted mono">${esc(t.phoneE164)}</div></div>
        <span class="pill">${esc(t.role)}</span>
      </div>`).join('') || '<div class="muted">No members listed yet.</div>');
  };
  const fCal = container.querySelector('#forum-open-cal');
  if (fCal) fCal.onclick = () => { state.openMenuId = null; state.calendarSelectedTripFilter = tripId; navigate('#/calendar'); };

  const sendComment = async (payload) => {
    try {
      await portalSetDoc(doc(db, 'trips', tripId, 'comments', toSafeId('msg')), {
        authorUid: activeUserUid(),
        authorName: state.profile.displayName,
        authorPhone: state.profile.phoneE164,
        text: payload.text || '',
        mediaData: payload.mediaData || null,
        mediaMimeType: payload.mediaMimeType || null,
        reactionsMap: {},
        edited: false,
        deleted: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      state.failedMessages[tripId] = [...(state.failedMessages[tripId] || []), payload];
      showToast('Send failed — tap Retry on message');
      render();
    }
  };

  const chatSend = container.querySelector('#trip-chat-send-btn');
  const chatIn = container.querySelector('#trip-chat-input');
  if (chatSend && chatIn) {
    const doSend = () => {
      const text = chatIn.value.trim();
      if (!text) return;
      chatIn.value = '';
      sendComment({ text });
    };
    chatSend.onclick = doSend;
    chatIn.addEventListener('keydown', e => { if (e.key === 'Enter') doSend(); });
  }
  const photoBtn = container.querySelector('#trip-chat-photo-btn');
  const photoIn = container.querySelector('#trip-chat-photo');
  if (photoBtn && photoIn) {
    photoBtn.onclick = () => photoIn.click();
    photoIn.onchange = e => {
      const f = e.target.files?.[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = ev => {
        const b64 = (ev.target.result || '').split(',')[1] || '';
        if (b64.length > 260000) return showToast('Image too large — choose a smaller photo under 200KB');
        sendComment({ text: chatIn?.value.trim() || 'Shared a photo', mediaData: b64, mediaMimeType: 'image/jpeg' });
        if (chatIn) chatIn.value = '';
      };
      r.readAsDataURL(f);
    };
  }

  container.querySelectorAll('[data-react-comment]').forEach(btn => {
    btn.onclick = async () => {
      const cid = btn.dataset.reactComment;
      const emoji = btn.dataset.emoji;
      const c = (state.tripComments[tripId] || []).find(x => x.id === cid);
      if (!c) return;
      const map = { ...(c.reactionsMap || {}) };
      const cur = Array.isArray(map[emoji]) ? [...map[emoji]] : [];
      const idx = cur.indexOf(activeUserUid());
      if (idx >= 0) cur.splice(idx, 1); else cur.push(activeUserUid());
      if (cur.length) map[emoji] = cur; else delete map[emoji];
      await portalUpdateDoc(doc(db, 'trips', tripId, 'comments', cid), { reactionsMap: map, updatedAt: serverTimestamp() });
    };
  });
  container.querySelectorAll('[data-del-comment]').forEach(btn => {
    btn.onclick = () => portalUpdateDoc(doc(db, 'trips', tripId, 'comments', btn.dataset.delComment), { deleted: true, updatedAt: serverTimestamp() });
  });
  container.querySelectorAll('[data-retry-failed-btn]').forEach(btn => {
    btn.onclick = async () => {
      const idx = Number(btn.dataset.retryFailedBtn);
      const list = state.failedMessages[tripId] || [];
      const item = list[idx];
      if (!item) return;
      state.failedMessages[tripId] = list.filter((_, i) => i !== idx);
      await sendComment(item);
    };
  });

  // Member-Only Review Composer
  const revBtn = container.querySelector('#btn-write-review');
  if (revBtn) revBtn.onclick = () => {
    const mine = (state.tripReviews[tripId] || []).find(r => r.reviewerUid === activeUserUid() && !r.deleted);
    openSimpleModal('Your Trip Review', `
      <div class="field"><label>Star Rating</label>
        <select id="rev-rating">
          ${[5, 4, 3, 2, 1].map(n => `<option value="${n}" ${(mine?.rating || 5) === n ? 'selected' : ''}>${'★'.repeat(n)} (${n}/5)</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Headline (optional)</label><input class="input" id="rev-title" value="${esc(mine?.title || '')}" placeholder="Best road trip ever"></div>
      <div class="field"><label>Review Notes *</label><textarea id="rev-text" placeholder="Share memorable highlights, stays, or tips...">${esc(mine?.reviewText || '')}</textarea></div>
      <button class="btn btn-primary" id="rev-save-btn" type="button">Publish Member Review</button>
    `, (modal, close) => {
      modal.querySelector('#rev-save-btn').onclick = async () => {
        const rating = Number(modal.querySelector('#rev-rating').value);
        const title = modal.querySelector('#rev-title').value.trim();
        const reviewText = modal.querySelector('#rev-text').value.trim();
        if (!reviewText) return showToast('Enter your review text');
        const revId = mine ? mine.id : `rev_${activeUserUid()}`;
        if (mine) {
          await portalUpdateDoc(doc(db, 'trips', tripId, 'reviews', revId), {
            reviewerName: state.profile.displayName, reviewerPhone: state.profile.phoneE164,
            rating, title: title || null, reviewText: reviewText.slice(0, 1200),
            deleted: false, updatedAt: serverTimestamp()
          });
        } else {
          await portalSetDoc(doc(db, 'trips', tripId, 'reviews', revId), {
            reviewerUid: activeUserUid(), reviewerName: state.profile.displayName,
            reviewerPhone: state.profile.phoneE164, rating, title: title || null,
            reviewText: reviewText.slice(0, 1200), deleted: false,
            createdAt: serverTimestamp(), updatedAt: serverTimestamp()
          });
        }
        close();
        showToast('Trip review published!');
      };
    });
  };
}

// ============================================================================
// 10. TRAVEL GROUPS, DISCUSSIONS & PLANNED TRIPS MODULES
// ============================================================================
function renderGroupsView() {
  if (!state.publicConfig.travelGroupsEnabled && !state.isAdmin) {
    return `<div class="card"><h3>Travel Groups is disabled by Super Admin.</h3></div>`;
  }
  const active = state.travelGroups.find(g => g.id === state.selectedGroupId) || state.travelGroups[0];
  if (active) ensureGroupSubcollections(active.id);

  const gMembers = active ? (state.groupMembers[active.id] || []) : [];
  const gChecks = active ? (state.groupChecklists[active.id] || []) : [];
  const gPolls = active ? (state.groupPolls[active.id] || []) : [];

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Travel Groups</h2><div class="muted small">Coordinate multi-trip crews, shared checklists &amp; live polls</div></div>
        <button class="btn btn-primary" id="btn-new-group" type="button">+ New Travel Group</button>
      </div>
      <div class="tab-bar">
        ${state.travelGroups.map(g => `<button class="tab-btn ${active?.id === g.id ? 'active' : ''}" data-pick-group="${esc(g.id)}" type="button">${esc(g.name)}</button>`).join('')}
      </div>
      ${!active ? `<div class="card">No travel groups yet. Create one to link trips and poll friends!</div>` : `
        <div class="card stack">
          <div class="between">
            <div><h3>${esc(active.name)}</h3><div class="small muted">${esc(active.description || 'Shared travel crew')} • ${(active.linkedTripIds || []).length} linked trip(s)</div></div>
            <span class="pill">${esc(active.currency || 'INR')}</span>
          </div>
          <div class="grid grid-2">
            <div class="stack">
              <h4>Shared Checklist (${gChecks.length})</h4>
              <div class="row">
                <input class="input" id="grp-cl-in" style="flex:1;" placeholder="Add group task...">
                <button class="btn btn-primary btn-sm" id="grp-cl-add" type="button">Add</button>
              </div>
              ${gChecks.map(c => `<label class="row small"><input type="checkbox" ${c.completed ? 'checked' : ''} data-grp-cl="${esc(c.id)}"> <span>${esc(c.title)}</span></label>`).join('') || '<div class="small muted">No tasks yet.</div>'}
            </div>
            <div class="stack">
              <div class="between"><h4>Group Polls (${gPolls.length})</h4><button class="btn btn-outline btn-sm" id="grp-poll-new" type="button">+ Poll</button></div>
              ${gPolls.map(p => {
                let opts = []; let votes = {};
                try { opts = JSON.parse(p.optionsJson || '[]'); } catch {}
                try { votes = JSON.parse(p.votesJson || '{}'); } catch {}
                const totalVotes = Object.keys(votes).length;
                return `
                  <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
                    <b>${esc(p.question)}</b>
                    <div class="stack" style="gap:6px;margin-top:8px;">
                      ${opts.map((opt, idx) => {
                        const count = Object.values(votes).filter(v => Number(v) === idx).length;
                        const mine = Number(votes[activeUserUid()]) === idx;
                        return `<button class="btn btn-sm ${mine ? 'btn-primary' : 'btn-ghost'}" data-vote-poll="${esc(p.id)}" data-vote-opt="${idx}" type="button" style="justify-content:space-between;"><span>${esc(opt)}</span><span class="mono">${count}</span></button>`;
                      }).join('')}
                    </div>
                    <div class="small muted" style="margin-top:6px;">${totalVotes} total vote(s)</div>
                  </div>`;
              }).join('') || '<div class="small muted">No active polls yet.</div>'}
            </div>
          </div>
          <div>
            <h4>Members (${gMembers.length || (active.memberUids || []).length})</h4>
            <div class="row">${gMembers.map(m => `<span class="pill pill-muted">${esc(m.displayName)} (${esc(m.role)})</span>`).join('') || `<span class="pill pill-muted">${(active.memberUids || []).length} members synced</span>`}</div>
          </div>
        </div>
      `}
    </div>`;
}

function wireGroupsView(container) {
  container.querySelectorAll('[data-pick-group]').forEach(b => { b.onclick = () => { state.selectedGroupId = b.dataset.pickGroup; render(); }; });
  const newGrpBtn = container.querySelector('#btn-new-group');
  if (newGrpBtn) newGrpBtn.onclick = () => {
    openSimpleModal('Create Travel Group', `
      <div class="field"><label>Group Name *</label><input class="input" id="ng-name" placeholder="e.g. College Gang"></div>
      <div class="field"><label>Description</label><input class="input" id="ng-desc" placeholder="Weekend getaways and annual trips"></div>
      <button class="btn btn-primary" id="ng-save" type="button">Create Group</button>
    `, (modal, close) => {
      modal.querySelector('#ng-save').onclick = async () => {
        const name = modal.querySelector('#ng-name').value.trim();
        if (!name) return showToast('Enter group name');
        const gid = toSafeId('grp');
        const emailLower = activeUserEmail();
        await portalSetDoc(doc(db, 'travelGroups', gid), {
          name: name.slice(0, 100), description: modal.querySelector('#ng-desc').value.trim() || null,
          creatorUid: activeUserUid(), creatorName: state.profile.displayName,
          currency: 'INR', budgetPaise: 0,
          memberUids: [activeUserUid()], leadUids: [activeUserUid()],
          memberPhones: [state.profile.phoneE164], memberEmails: emailLower ? [emailLower] : [],
          linkedTripIds: [], deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await portalSetDoc(doc(db, 'travelGroups', gid, 'members', `gm_${activeUserUid()}`), {
          displayName: state.profile.displayName, phoneE164: state.profile.phoneE164,
          email: emailLower || null, linkedUid: activeUserUid(), role: 'LEAD',
          deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        state.selectedGroupId = gid;
        close();
        showToast('Travel Group created');
      };
    });
  };
  const active = state.travelGroups.find(g => g.id === state.selectedGroupId) || state.travelGroups[0];
  if (!active) return;

  const clAdd = container.querySelector('#grp-cl-add');
  if (clAdd) clAdd.onclick = async () => {
    const title = container.querySelector('#grp-cl-in').value.trim();
    if (!title) return;
    await portalSetDoc(doc(db, 'travelGroups', active.id, 'checklists', toSafeId('gcl')), {
      title: title.slice(0, 160), completed: false, addedByUid: activeUserUid(),
      addedByName: state.profile.displayName, deleted: false,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    container.querySelector('#grp-cl-in').value = '';
  };
  container.querySelectorAll('[data-grp-cl]').forEach(chk => {
    chk.onchange = () => portalUpdateDoc(doc(db, 'travelGroups', active.id, 'checklists', chk.dataset.grpCl), { completed: chk.checked, updatedAt: serverTimestamp() });
  });
  const pollBtn = container.querySelector('#grp-poll-new');
  if (pollBtn) pollBtn.onclick = () => {
    openSimpleModal('Create Group Poll', `
      <div class="field"><label>Question *</label><input class="input" id="gp-q" placeholder="Where should we go next?"></div>
      <div class="field"><label>Options (comma separated) *</label><input class="input" id="gp-opts" placeholder="Coorg, Gokarna, Varkala"></div>
      <button class="btn btn-primary" id="gp-save" type="button">Launch Poll</button>
    `, (modal, close) => {
      modal.querySelector('#gp-save').onclick = async () => {
        const q = modal.querySelector('#gp-q').value.trim();
        const opts = modal.querySelector('#gp-opts').value.split(',').map(s => s.trim()).filter(Boolean);
        if (!q || opts.length < 2) return showToast('Enter question & at least 2 options');
        await portalSetDoc(doc(db, 'travelGroups', active.id, 'polls', toSafeId('poll')), {
          question: q.slice(0, 200), optionsJson: JSON.stringify(opts), votesJson: '{}',
          closed: false, createdByUid: activeUserUid(), createdByName: state.profile.displayName,
          deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        close();
      };
    });
  };
  container.querySelectorAll('[data-vote-poll]').forEach(b => {
    b.onclick = async () => {
      const p = (state.groupPolls[active.id] || []).find(x => x.id === b.dataset.votePoll);
      if (!p) return;
      let votes = {};
      try { votes = JSON.parse(p.votesJson || '{}'); } catch {}
      votes[activeUserUid()] = Number(b.dataset.voteOpt);
      await portalUpdateDoc(doc(db, 'travelGroups', active.id, 'polls', p.id), { votesJson: JSON.stringify(votes), updatedAt: serverTimestamp() });
    };
  });
}

function renderDiscussionsView() {
  if (!state.publicConfig.discussionForumEnabled && !state.isAdmin) {
    return `<div class="card"><h3>Discussions is disabled by Super Admin.</h3></div>`;
  }
  const active = state.discussions.find(d => d.id === state.selectedThreadId) || state.discussions[0];
  if (active) ensureDiscussionMessages(active.id);
  const msgs = active ? (state.discussionMessages[active.id] || []) : [];

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Discussion Forum</h2><div class="muted small">Live threads across custom chats, groups &amp; trips</div></div>
        <button class="btn btn-primary" id="btn-new-thread" type="button">+ New Thread</button>
      </div>
      <div class="grid grid-2" style="grid-template-columns:280px 1fr;align-items:start;">
        <div class="card stack" style="padding:12px;">
          <h4>Threads (${state.discussions.length})</h4>
          ${state.discussions.map(d => `
            <button class="nav-item ${active?.id === d.id ? 'active' : ''}" data-pick-thread="${esc(d.id)}" type="button" style="flex-direction:column;align-items:flex-start;gap:2px;">
              <span>${esc(d.title)}</span>
              <span class="small muted">${esc(d.scopeType || 'CUSTOM')} • ${esc(d.lastMessagePreview || 'Open chat')}</span>
            </button>
          `).join('') || '<div class="small muted">No threads yet.</div>'}
        </div>
        <div class="card stack">
          ${!active ? '<div class="muted">Select or create a discussion thread.</div>' : `
            <div class="between">
              <div><h3>${esc(active.title)}</h3><div class="small muted">${(active.participantUids || []).length} participant(s)</div></div>
              <div class="menu-anchor">
                <button class="btn btn-ghost btn-icon" id="disc-menu-btn" type="button" aria-label="Thread options">⋮</button>
                ${state.openMenuId === 'disc_header' ? `
                  <div class="menu-popover">
                    <button type="button" id="disc-members-btn">View Participants (${(active.participantUids || []).length})</button>
                    <button type="button" id="disc-add-email-btn">Add Member by Email</button>
                    <a href="https://meet.google.com/new" target="_blank" rel="noopener">Start Google Meet</a>
                  </div>` : ''}
              </div>
            </div>
            <div class="chat-scroll">
              ${msgs.filter(m => !m.deleted).map(m => `
                <div class="chat-bubble ${m.authorUid === activeUserUid() ? 'mine' : ''}">
                  <div class="between small"><b>${esc(m.authorName)}</b></div>
                  <div style="margin-top:4px;">${esc(m.text)}</div>
                </div>`).join('') || '<div class="muted small">Say hello!</div>'}
            </div>
            <div class="row">
              <input class="input" id="disc-msg-in" style="flex:1;" placeholder="Write a reply...">
              <button class="btn btn-primary" id="disc-msg-send" type="button">Send</button>
            </div>
          `}
        </div>
      </div>
    </div>`;
}

function wireDiscussionsView(container) {
  container.querySelectorAll('[data-pick-thread]').forEach(b => { b.onclick = () => { state.selectedThreadId = b.dataset.pickThread; render(); }; });
  const newBtn = container.querySelector('#btn-new-thread');
  if (newBtn) newBtn.onclick = () => {
    openSimpleModal('Start Discussion Thread', `
      <div class="field"><label>Topic / Title *</label><input class="input" id="dt-title" placeholder="e.g. Flight Booking Coordination"></div>
      <div class="field"><label>Invite Emails (comma separated, optional)</label><input class="input" id="dt-emails" placeholder="friend@gmail.com"></div>
      <button class="btn btn-primary" id="dt-create" type="button">Create Thread</button>
    `, (modal, close) => {
      modal.querySelector('#dt-create').onclick = async () => {
        const title = modal.querySelector('#dt-title').value.trim();
        if (!title) return showToast('Enter a thread title');
        const extraEmails = modal.querySelector('#dt-emails').value.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
        const myEmail = activeUserEmail();
        const tid = toSafeId('disc');
        await portalSetDoc(doc(db, 'discussions', tid), {
          title: title.slice(0, 120), scopeType: 'CUSTOM',
          creatorUid: activeUserUid(), creatorName: state.profile.displayName,
          participantUids: [activeUserUid()], participantPhones: [state.profile.phoneE164],
          participantEmails: [...new Set([myEmail, ...extraEmails].filter(Boolean))],
          lastMessagePreview: 'Thread started', lastMessageAtMillis: Date.now(),
          deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        state.selectedThreadId = tid;
        close();
      };
    });
  };

  const active = state.discussions.find(d => d.id === state.selectedThreadId) || state.discussions[0];
  if (!active) return;

  const menuBtn = container.querySelector('#disc-menu-btn');
  if (menuBtn) menuBtn.onclick = e => { e.stopPropagation(); state.openMenuId = state.openMenuId === 'disc_header' ? null : 'disc_header'; render(); };
  const memBtn = container.querySelector('#disc-members-btn');
  if (memBtn) memBtn.onclick = () => {
    state.openMenuId = null;
    openSimpleModal('Discussion Participants', `
      <div class="small muted">Emails: ${(active.participantEmails || []).map(esc).join(', ') || 'Owner only'}</div>
      <div class="small muted">Phones: ${(active.participantPhones || []).map(esc).join(', ') || state.profile.phoneE164}</div>
    `);
  };
  const addEmBtn = container.querySelector('#disc-add-email-btn');
  if (addEmBtn) addEmBtn.onclick = () => {
    state.openMenuId = null;
    const em = prompt('Enter Gmail / email address to invite:');
    if (em && em.includes('@')) {
      portalUpdateDoc(doc(db, 'discussions', active.id), { participantEmails: arrayUnion(em.trim().toLowerCase()), updatedAt: serverTimestamp() });
      showToast('Participant invited');
    }
  };
  const sendBtn = container.querySelector('#disc-msg-send');
  const msgIn = container.querySelector('#disc-msg-in');
  if (sendBtn && msgIn) {
    const send = async () => {
      const text = msgIn.value.trim();
      if (!text) return;
      msgIn.value = '';
      await portalSetDoc(doc(db, 'discussions', active.id, 'messages', toSafeId('dm')), {
        authorUid: activeUserUid(), authorName: state.profile.displayName, authorPhone: state.profile.phoneE164,
        text: text.slice(0, 1500), reactionsMap: {}, edited: false, deleted: false,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await portalUpdateDoc(doc(db, 'discussions', active.id), {
        lastMessagePreview: text.slice(0, 200), lastMessageAtMillis: Date.now(), updatedAt: serverTimestamp()
      });
    };
    sendBtn.onclick = send;
    msgIn.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  }
}

function renderPlannedView() {
  const showAiBanner = state.focusNewPlanPrompt || state.publicConfig.aiPlannerEnabled !== false || state.isAdmin;
  return `
    <div class="stack">
      <div class="between">
        <div><h2>Planned &amp; Upcoming Trips</h2><div class="muted small">Track budgets &amp; RSVPs separately before converting into active expense trips</div></div>
        <button class="btn btn-primary" id="btn-new-planned" type="button">+ Plan Upcoming Trip</button>
      </div>
      ${showAiBanner ? `
        <div class="card between" style="gap:12px;flex-wrap:wrap;border-color:${state.focusNewPlanPrompt ? 'var(--primary)' : 'var(--border)'};background:${state.focusNewPlanPrompt ? 'var(--primary-soft)' : 'var(--surface)'};">
          <div style="flex:1 1 240px;">
            <div style="font-weight:700;font-size:14px;">✨ Quick Trip Planner</div>
            <div class="small muted">Draft dates, budgets, and RSVPs here — open in the Android app for full Gemini AI itinerary generation.</div>
          </div>
          <div class="row" style="gap:8px;flex-wrap:wrap;">
            <a class="btn btn-outline btn-sm" href="./open.html" style="text-decoration:none;">Open in Android App</a>
            <button class="btn btn-primary btn-sm" id="btn-ai-banner-new" type="button">+ Start New Plan</button>
          </div>
        </div>` : ''}
      ${state.plannedTrips.length === 0 ? `<div class="card">No planned trips yet. Start organizing your next destination!</div>` : `
        <div class="grid grid-2">
          ${state.plannedTrips.map(p => {
            const members = Array.isArray(p.members) ? p.members : [];
            const confirmed = members.filter(m => m.rsvpStatus === 'CONFIRMED').length;
            return `
              <div class="card stack">
                <div class="between">
                  <div>
                    <span class="pill ${p.converted ? 'pill-muted' : 'pill-warn'}">${p.converted ? 'CONVERTED' : 'UPCOMING'}</span>
                    <h3 style="margin-top:6px;">${esc(p.title)}</h3>
                    <div class="small muted">${esc(p.destination || 'Destination TBD')} • ${formatDate(p.plannedStartDateMillis)} – ${formatDate(p.plannedEndDateMillis)}</div>
                  </div>
                  <div class="menu-anchor">
                    <button class="btn btn-ghost btn-icon" data-plan-menu="${esc(p.id)}" type="button" aria-label="Planned trip options">⋮</button>
                    ${state.openMenuId === `plan_${p.id}` ? `
                      <div class="menu-popover">
                        <button type="button" data-plan-rsvp="${esc(p.id)}">+ Add / Update Member RSVP</button>
                        <button type="button" data-plan-cal="${esc(p.id)}">Open in Planner Calendar</button>
                        <button type="button" data-plan-route="${esc(p.id)}">Open in Route Map</button>
                        ${!p.converted ? `<button type="button" data-plan-convert="${esc(p.id)}">Convert to Active Trip</button>` : ''}
                        <button type="button" data-plan-del="${esc(p.id)}" style="color:var(--danger);">Delete Plan</button>
                      </div>` : ''}
                  </div>
                </div>
                <div class="between small">
                  <span>Est. Budget: <b class="mono">${formatMoney(p.estimatedBudgetPaise || 0)}</b></span>
                  <span>${confirmed}/${members.length} Confirmed</span>
                </div>
                ${members.length ? `<div class="row">${members.map(m => `<span class="pill ${m.rsvpStatus === 'CONFIRMED' ? '' : m.rsvpStatus === 'NOT_COMING' ? 'pill-danger' : 'pill-warn'}">${esc(m.name)} (${esc(m.rsvpStatus)})</span>`).join('')}</div>` : ''}
              </div>`;
          }).join('')}
        </div>`}
    </div>`;
}

function wirePlannedView(container) {
  const newBtn = container.querySelector('#btn-new-planned');
  const openNewPlanModal = () => {
    state.focusNewPlanPrompt = false;
    const d1 = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const d2 = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    openSimpleModal('New Upcoming Trip Plan', `
      <div class="field"><label>Title *</label><input class="input" id="pl-title" placeholder="e.g. Spiti Valley Expedition"></div>
      <div class="field"><label>Destination *</label><input class="input" id="pl-dest" placeholder="e.g. Kaza, Himachal Pradesh"></div>
      <div class="grid grid-2">
        <div class="field"><label>Start Date</label><input class="input" id="pl-start" type="date" value="${d1}"></div>
        <div class="field"><label>End Date</label><input class="input" id="pl-end" type="date" value="${d2}"></div>
      </div>
      <div class="field"><label>Estimated Budget (INR)</label><input class="input" id="pl-budget" type="number" placeholder="35000"></div>
      <div class="field"><label>Notes</label><textarea id="pl-notes" placeholder="Stay ideas, transport notes..."></textarea></div>
      <button class="btn btn-primary" id="pl-save" type="button">Save Upcoming Plan</button>
    `, (modal, close) => {
      modal.querySelector('#pl-save').onclick = async () => {
        const title = modal.querySelector('#pl-title').value.trim();
        if (!title) return showToast('Enter title');
        const uid = activeUserUid();
        await portalSetDoc(doc(db, 'users', uid, 'plannedTrips', toSafeId('pln')), {
          ownerUid: uid, ownerName: state.profile.displayName,
          title: title.slice(0, 100), destination: modal.querySelector('#pl-dest').value.trim().slice(0, 100),
          notes: modal.querySelector('#pl-notes').value.trim().slice(0, 500),
          plannedStartDateMillis: new Date(modal.querySelector('#pl-start').value).getTime() || Date.now(),
          plannedEndDateMillis: new Date(modal.querySelector('#pl-end').value).getTime() || Date.now(),
          estimatedBudgetPaise: Math.round(Number(modal.querySelector('#pl-budget').value || 0) * 100),
          converted: false,
          members: [{ name: state.profile.displayName, phoneE164: state.profile.phoneE164, rsvpStatus: 'CONFIRMED', note: 'Organizer' }],
          deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        close();
        showToast('Planned trip saved!');
      };
    });
  };
  if (newBtn) newBtn.onclick = openNewPlanModal;
  const aiBannerBtn = container.querySelector('#btn-ai-banner-new');
  if (aiBannerBtn) aiBannerBtn.onclick = openNewPlanModal;
  container.querySelectorAll('[data-plan-menu]').forEach(b => {
    b.onclick = e => { e.stopPropagation(); const k = `plan_${b.dataset.planMenu}`; state.openMenuId = state.openMenuId === k ? null : k; render(); };
  });
  container.querySelectorAll('[data-plan-rsvp]').forEach(b => {
    b.onclick = () => {
      state.openMenuId = null;
      const p = state.plannedTrips.find(x => x.id === b.dataset.planRsvp);
      if (!p) return;
      openSimpleModal('Add / Update RSVP Member', `
        <div class="field"><label>Name *</label><input class="input" id="rsvp-name"></div>
        <div class="field"><label>Phone</label><input class="input" id="rsvp-phone"></div>
        <div class="field"><label>Status</label><select id="rsvp-st"><option value="CONFIRMED">CONFIRMED</option><option value="INTERESTED">INTERESTED</option><option value="NOT_COMING">NOT_COMING</option></select></div>
        <button class="btn btn-primary" id="rsvp-save" type="button">Save RSVP</button>
      `, (modal, close) => {
        modal.querySelector('#rsvp-save').onclick = async () => {
          const name = modal.querySelector('#rsvp-name').value.trim();
          if (!name) return;
          const next = [...(p.members || []), {
            name: name.slice(0, 60), phoneE164: normalizePhoneE164(modal.querySelector('#rsvp-phone').value) || '',
            rsvpStatus: modal.querySelector('#rsvp-st').value, note: ''
          }];
          await portalUpdateDoc(doc(db, 'users', activeUserUid(), 'plannedTrips', p.id), { members: next, updatedAt: serverTimestamp() });
          close();
        };
      });
    };
  });
  container.querySelectorAll('[data-plan-cal]').forEach(b => {
    b.onclick = () => { state.openMenuId = null; navigate('#/calendar'); };
  });
  container.querySelectorAll('[data-plan-route]').forEach(b => {
    b.onclick = () => { state.openMenuId = null; state.routeSelectedTarget = `planned:${b.dataset.planRoute}`; navigate('#/routes'); };
  });
  container.querySelectorAll('[data-plan-convert]').forEach(b => {
    b.onclick = async () => {
      state.openMenuId = null;
      const p = state.plannedTrips.find(x => x.id === b.dataset.planConvert);
      if (!p) return;
      const tripId = toSafeId('trip');
      const inviteCode = 'TTS-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      const emailLower = activeUserEmail();
      await portalSetDoc(doc(db, 'trips', tripId), {
        name: p.title, destination: p.destination || null, description: p.notes || null,
        inviteCode, currency: 'INR', creatorUid: activeUserUid(), creatorPhone: state.profile.phoneE164,
        creatorEmail: emailLower || null, creatorName: state.profile.displayName,
        startDateMillis: p.plannedStartDateMillis, endDateMillis: p.plannedEndDateMillis,
        memberUids: [activeUserUid()], memberPhones: [state.profile.phoneE164],
        memberEmails: emailLower ? [emailLower] : [], pendingPhones: [], invitedEmails: [],
        totalExpensePaise: 0, budgetPaise: p.estimatedBudgetPaise || 0,
        archived: false, publicJoin: true, deleted: false, mutedByUids: [],
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await portalSetDoc(doc(db, 'invitations', inviteCode), {
        inviteCode, tripId, tripName: p.title, destination: p.destination || null,
        creatorUid: activeUserUid(), creatorPhone: state.profile.phoneE164, creatorName: state.profile.displayName,
        publicJoin: true, invitedEmails: [], active: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await portalUpdateDoc(doc(db, 'users', activeUserUid(), 'plannedTrips', p.id), { converted: true, updatedAt: serverTimestamp() });
      showToast(`Converted "${p.title}" to Active Trip!`);
      navigate(`#/trips/${tripId}`);
    };
  });
  container.querySelectorAll('[data-plan-del]').forEach(b => {
    b.onclick = () => {
      state.openMenuId = null;
      portalUpdateDoc(doc(db, 'users', activeUserUid(), 'plannedTrips', b.dataset.planDel), { deleted: true, updatedAt: serverTimestamp() });
    };
  });
}

// ============================================================================
// 11. TRIP PLANNER CALENDAR & ROUTE ORGANIZER MODULES (OSM + PHOTON)
// ============================================================================
function renderCalendarView() {
  if (!state.publicConfig.tripCalendarEnabled && !state.isAdmin) {
    return `<div class="card"><h3>Trip Planner Calendar is currently disabled by Super Admin.</h3></div>`;
  }
  const year = state.calendarCursorMonth.getFullYear();
  const month = state.calendarCursorMonth.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = state.calendarCursorMonth.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const monthStartMs = startOfDayMillis(new Date(year, month, 1).getTime());
  const monthEndMs = startOfDayMillis(new Date(year, month, daysInMonth).getTime());

  const activeTripsList = state.trips.filter(t => !t.deleted);
  const selectedTrip = state.calendarSelectedTripFilter !== 'ALL'
    ? activeTripsList.find(t => t.id === state.calendarSelectedTripFilter)
    : null;
  if (selectedTrip) {
    ensureTripSubcollections(selectedTrip.id);
  } else if (state.selectedTripId && activeTripsList.some(t => t.id === state.selectedTripId)) {
    // Only subscribe to the currently active trip to avoid blasting 8xN listeners and exhausting free-tier read quota.
    ensureTripSubcollections(state.selectedTripId);
  }

  // Single-pass O(N) precomputed day buckets for current month (zero per-cell full scans)
  const dayActiveTripMap = new Map();
  const dayPlannedTripSet = new Set();
  const dayPlacesMap = new Map();

  activeTripsList.forEach(t => {
    if (state.calendarSelectedTripFilter !== 'ALL' && t.id !== state.calendarSelectedTripFilter) return;
    const sMs = Math.max(monthStartMs, startOfDayMillis(t.startDateMillis || 0));
    const eMs = Math.min(monthEndMs, startOfDayMillis(t.endDateMillis || t.startDateMillis || 0));
    for (let cur = sMs; cur <= eMs; cur += 86400000) {
      const k = startOfDayMillis(cur);
      if (!dayActiveTripMap.has(k)) dayActiveTripMap.set(k, t.name);
    }
  });

  state.plannedTrips.filter(p => !p.deleted).forEach(p => {
    const sMs = Math.max(monthStartMs, startOfDayMillis(p.plannedStartDateMillis || 0));
    const eMs = Math.min(monthEndMs, startOfDayMillis(p.plannedEndDateMillis || p.plannedStartDateMillis || 0));
    for (let cur = sMs; cur <= eMs; cur += 86400000) {
      dayPlannedTripSet.add(startOfDayMillis(cur));
    }
  });

  const pushDayPlace = (pl) => {
    if (state.calendarSelectedTripFilter !== 'ALL' && pl.tripId !== state.calendarSelectedTripFilter && pl._tripId !== state.calendarSelectedTripFilter) return;
    const dk = startOfDayMillis(pl.dateMillis || 0);
    if (!dayPlacesMap.has(dk)) dayPlacesMap.set(dk, []);
    dayPlacesMap.get(dk).push(pl);
  };
  if (state.calendarSelectedTripFilter === 'ALL') {
    state.userCalendarPlaces.forEach(pushDayPlace);
  }
  activeTripsList.forEach(t => {
    (state.tripCalendarPlaces[t.id] || []).filter(p => !p.deleted).forEach(p => pushDayPlace({ ...p, _tripId: t.id, _tripName: t.name }));
  });

  const selDayStart = state.calendarSelectedDateMillis;
  const selPlaces = dayPlacesMap.get(selDayStart) || [];

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push('<div class="cal-cell empty"></div>');
  for (let d = 1; d <= daysInMonth; d++) {
    const ms = startOfDayMillis(new Date(year, month, d).getTime());
    const hasActive = dayActiveTripMap.has(ms);
    const hasPlanned = dayPlannedTripSet.has(ms);
    const dayPlaces = dayPlacesMap.get(ms) || [];
    const isSel = ms === selDayStart;
    cells.push(`
      <div class="cal-cell ${hasActive ? 'active-trip' : hasPlanned ? 'planned-trip' : ''} ${isSel ? 'selected' : ''}" data-cal-day="${ms}" title="${hasActive ? esc(dayActiveTripMap.get(ms)) + ' • ' : ''}Click to view/tag places; right-click or long-press for Group Call">
        <div class="between small"><b>${d}</b>${hasActive ? '<span>✈️</span>' : hasPlanned ? '<span>🗓️</span>' : ''}</div>
        ${dayPlaces.slice(0, 2).map(pl => `<div class="cal-dot-tag">${esc(pl.placeName)}</div>`).join('')}
        ${dayPlaces.length > 2 ? `<div class="small muted">+${dayPlaces.length - 2} more</div>` : ''}
      </div>`);
  }

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Trip Planner Calendar</h2><div class="muted small">Instant month schedule highlighting active &amp; planned trip dates • Tag multiple places per date</div></div>
        <div class="row">
          <select id="cal-trip-filter" style="width:220px;">
            <option value="ALL">Personal + All Trips</option>
            ${activeTripsList.map(t => `<option value="${esc(t.id)}" ${state.calendarSelectedTripFilter === t.id ? 'selected' : ''}>Trip: ${esc(t.name)}</option>`).join('')}
          </select>
          <button class="btn btn-ghost btn-sm" id="cal-prev-mo" type="button">◀</button>
          <b style="min-width:130px;text-align:center;">${esc(monthLabel)}</b>
          <button class="btn btn-ghost btn-sm" id="cal-next-mo" type="button">▶</button>
        </div>
      </div>

      <div class="card">
        <div class="calendar-grid">
          ${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(w => `<div class="cal-head">${w}</div>`).join('')}
          ${cells.join('')}
        </div>
      </div>

      <div class="card stack">
        <div class="between">
          <div>
            <h3>${formatDate(selDayStart)}</h3>
            <div class="small muted">${selPlaces.length} tagged destination(s)${dayActiveTripMap.has(selDayStart) ? ' • Active trip: ' + esc(dayActiveTripMap.get(selDayStart)) : ''}</div>
          </div>
          <div class="row">
            <button class="btn btn-primary btn-sm" id="cal-add-place-btn" type="button">+ Tag Place</button>
            <button class="btn btn-outline btn-sm" id="cal-group-discuss-btn" type="button">💬 Group Discussion</button>
            <button class="btn btn-outline btn-sm" id="cal-group-call-btn" type="button">📞 Group Call</button>
          </div>
        </div>
        ${selPlaces.map(p => `
          <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
            <div><b>📍 ${esc(p.placeName)}</b><div class="small muted">${p._tripName ? `Trip: ${esc(p._tripName)} • ` : ''}Added by ${esc(p.addedByName)}</div></div>
            <button class="btn btn-ghost btn-sm" data-del-calplace="${esc(p.id)}" data-cal-trip="${esc(p._tripId || '')}" type="button">Remove</button>
          </div>
        `).join('') || '<div class="small muted">No places tagged on this date yet. Tap "+ Tag Place" to search via Photon and add multiple places!</div>'}
      </div>
    </div>`;
}

function openGroupCallChooserModal(dateMs) {
  openSimpleModal(`Start Group Call (${formatDate(dateMs)})`, `
    <p class="small muted" style="margin:0;">Choose how to launch your live group call with co-travelers:</p>
    <a class="btn btn-primary" href="https://meet.google.com/new" target="_blank" rel="noopener">Launch Google Meet Video Call</a>
    <a class="btn btn-outline" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`Join our TravelTripSplits group call for ${formatDate(dateMs)}!`)}" target="_blank" rel="noopener">Notify &amp; Call via WhatsApp</a>
    <a class="btn btn-ghost" href="tel:${encodeURIComponent(state.profile.phoneE164 || '')}">Open Phone Dialer</a>
  `);
}

function openCalendarDateActionsModal(dateMs, onTagPlace) {
  openSimpleModal(`Date Options (${formatDate(dateMs)})`, `
    <p class="small muted" style="margin:0;">Quick actions for ${formatDate(dateMs)}:</p>
    <button class="btn btn-primary" id="cdm-tag-place" type="button">+ Tag Place on This Date</button>
    <button class="btn btn-outline" id="cdm-discuss" type="button">💬 Open Group Discussion</button>
    <a class="btn btn-outline" href="https://meet.google.com/new" target="_blank" rel="noopener">📹 Launch Google Meet Call</a>
    <a class="btn btn-outline" href="https://api.whatsapp.com/send?text=${encodeURIComponent(`Join our TravelTripSplits group call for ${formatDate(dateMs)}!`)}" target="_blank" rel="noopener">📱 Notify &amp; Call via WhatsApp</a>
    <a class="btn btn-ghost" href="tel:${encodeURIComponent(state.profile.phoneE164 || '')}">📞 Open Phone Dialer</a>
  `, (modal, close) => {
    modal.querySelector('#cdm-tag-place')?.addEventListener('click', () => { close(); onTagPlace(); });
    modal.querySelector('#cdm-discuss')?.addEventListener('click', () => {
      close();
      if (state.calendarSelectedTripFilter !== 'ALL') {
        state.tripTab = 'OVERVIEW';
        navigate(`#/trips/${state.calendarSelectedTripFilter}`);
      } else {
        navigate('#/discussions');
      }
    });
  });
}

function wireCalendarView(container) {
  const f = container.querySelector('#cal-trip-filter');
  if (f) f.onchange = e => { state.calendarSelectedTripFilter = e.target.value; render(); };
  container.querySelector('#cal-prev-mo')?.addEventListener('click', () => {
    state.calendarCursorMonth = new Date(state.calendarCursorMonth.getFullYear(), state.calendarCursorMonth.getMonth() - 1, 1);
    render();
  });
  container.querySelector('#cal-next-mo')?.addEventListener('click', () => {
    state.calendarCursorMonth = new Date(state.calendarCursorMonth.getFullYear(), state.calendarCursorMonth.getMonth() + 1, 1);
    render();
  });

  const openTagForSelected = () => container.querySelector('#cal-add-place-btn')?.click();

  container.querySelectorAll('[data-cal-day]').forEach(cell => {
    const ms = Number(cell.dataset.calDay);
    let lpTimer = null;
    let didLongPress = false;
    cell.addEventListener('touchstart', () => {
      didLongPress = false;
      clearTimeout(lpTimer);
      lpTimer = setTimeout(() => {
        didLongPress = true;
        state.calendarSelectedDateMillis = ms;
        openCalendarDateActionsModal(ms, openTagForSelected);
      }, 550);
    }, { passive: true });
    cell.addEventListener('touchmove', () => clearTimeout(lpTimer), { passive: true });
    cell.addEventListener('touchend', () => clearTimeout(lpTimer), { passive: true });
    cell.onclick = () => {
      if (didLongPress) { didLongPress = false; return; }
      state.calendarSelectedDateMillis = ms;
      render();
    };
    cell.oncontextmenu = e => {
      e.preventDefault();
      state.calendarSelectedDateMillis = ms;
      openCalendarDateActionsModal(ms, openTagForSelected);
    };
  });

  container.querySelector('#cal-group-call-btn')?.addEventListener('click', () => openGroupCallChooserModal(state.calendarSelectedDateMillis));
  container.querySelector('#cal-group-discuss-btn')?.addEventListener('click', () => {
    if (state.calendarSelectedTripFilter !== 'ALL') {
      state.tripTab = 'OVERVIEW';
      navigate(`#/trips/${state.calendarSelectedTripFilter}`);
    } else navigate('#/discussions');
  });

  container.querySelector('#cal-add-place-btn')?.addEventListener('click', () => {
    let chosenCoords = null;
    openSimpleModal(`Tag Place for ${formatDate(state.calendarSelectedDateMillis)}`, `
      <div class="field"><label>Search Place (Photon Autocomplete) *</label><input class="input" id="cp-name" placeholder="Type city, landmark, or cafe..."></div>
      <div id="cp-suggestions" class="autocomplete-list" style="display:none;"></div>
      <div class="field"><label>Notes (optional)</label><input class="input" id="cp-notes" placeholder="Sunset viewpoint, lunch stop..."></div>
      <button class="btn btn-primary" id="cp-save" type="button">Add to Calendar</button>
    `, (modal, close) => {
      const nameIn = modal.querySelector('#cp-name');
      const sugBox = modal.querySelector('#cp-suggestions');
      let deb = null;
      nameIn.oninput = () => {
        clearTimeout(deb);
        deb = setTimeout(async () => {
          const results = await photonSearch(nameIn.value);
          if (!results.length) { sugBox.style.display = 'none'; return; }
          sugBox.style.display = 'block';
          sugBox.innerHTML = results.map((r, i) => `<div class="autocomplete-item" data-sug="${i}">${esc(r.label)}</div>`).join('');
          sugBox.querySelectorAll('[data-sug]').forEach(it => {
            it.onclick = () => {
              const r = results[Number(it.dataset.sug)];
              nameIn.value = r.name;
              chosenCoords = { lat: r.lat, lng: r.lng };
              sugBox.style.display = 'none';
            };
          });
        }, 280);
      };
      modal.querySelector('#cp-save').onclick = async () => {
        const placeName = nameIn.value.trim();
        if (!placeName) return showToast('Enter place name');
        const tripId = state.calendarSelectedTripFilter !== 'ALL' ? state.calendarSelectedTripFilter : '';
        const pid = toSafeId('calp');
        const payload = {
          dateMillis: state.calendarSelectedDateMillis,
          placeName: placeName.slice(0, 120),
          notes: modal.querySelector('#cp-notes').value.trim() || null,
          addedByUid: activeUserUid(),
          addedByName: state.profile.displayName,
          deleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        if (chosenCoords) { payload.lat = chosenCoords.lat; payload.lng = chosenCoords.lng; }
        if (tripId) {
          payload.tripId = tripId;
          await portalSetDoc(doc(db, 'trips', tripId, 'calendarPlaces', pid), payload);
        } else {
          payload.ownerUid = activeUserUid();
          await portalSetDoc(doc(db, 'users', activeUserUid(), 'calendarPlaces', pid), payload);
        }
        close();
        showToast('Place tagged on calendar');
      };
    });
  });

  container.querySelectorAll('[data-del-calplace]').forEach(b => {
    b.onclick = async () => {
      const pid = b.dataset.delCalplace;
      const tid = b.dataset.calTrip;
      const ref = tid ? doc(db, 'trips', tid, 'calendarPlaces', pid) : doc(db, 'users', activeUserUid(), 'calendarPlaces', pid);
      await portalUpdateDoc(ref, { deleted: true, updatedAt: serverTimestamp() });
      showToast('Place removed');
    };
  });
}

function getActiveRouteStopsList() {
  if (state.routeSelectedTarget.startsWith('trip:')) {
    const tid = state.routeSelectedTarget.slice(5);
    ensureTripSubcollections(tid);
    return (state.tripRouteStops[tid] || []).filter(s => !s.deleted)
      .sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));
  }
  if (state.routeSelectedTarget.startsWith('planned:')) {
    const pid = state.routeSelectedTarget.slice(8);
    return (state.userRouteStops || []).filter(s => !s.deleted && s.plannedTripId === pid)
      .sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));
  }
  return (state.userRouteStops || []).filter(s => !s.deleted && !s.plannedTripId)
    .sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));
}

function renderRoutesView() {
  if (!state.publicConfig.tripRouteMapEnabled && !state.isAdmin) {
    return `<div class="card"><h3>Travel Route Organizer is disabled by Super Admin.</h3></div>`;
  }
  const allStops = getActiveRouteStopsList();
  const days = [...new Set(allStops.map(s => s.dayNumber))].sort((a, b) => a - b);
  const shown = state.routeSelectedDayFilter === 0 ? allStops : allStops.filter(s => s.dayNumber === state.routeSelectedDayFilter);

  const legDistances = shown.map((s, idx) => {
    if (idx === 0) return 0;
    const cached = osrmLegCache.get(`${Number(shown[idx - 1].lat).toFixed(4)},${Number(shown[idx - 1].lng).toFixed(4)}->${Number(s.lat).toFixed(4)},${Number(s.lng).toFixed(4)}:${s.transportMode || 'ROAD_CAR'}`);
    if (cached && cached.distanceKm > 0) return cached.distanceKm;
    if (Number(s.legDistanceKm || 0) > 0) return Number(s.legDistanceKm);
    return haversineKm(shown[idx - 1].lat, shown[idx - 1].lng, s.lat, s.lng);
  });
  const totalKm = legDistances.reduce((a, b) => a + b, 0);

  return `
    <div class="stack">
      <div class="between">
        <div>
          <h2>Travel Route Generator &amp; Live Road Map</h2>
          <div class="muted small">Select any trip, plan Source → Multi-Stop → Return with Car/Bike/Train/Flight/Walk modes &amp; live OSRM road distances</div>
        </div>
        <div class="row">
          <select id="rt-target-sel" style="width:230px;">
            <option value="PERSONAL" ${state.routeSelectedTarget === 'PERSONAL' ? 'selected' : ''}>Personal Route Planner</option>
            ${state.trips.filter(t => !t.deleted).map(t => `<option value="trip:${esc(t.id)}" ${state.routeSelectedTarget === `trip:${t.id}` ? 'selected' : ''}>Trip: ${esc(t.name)}</option>`).join('')}
            ${state.plannedTrips.filter(p => !p.deleted).map(p => `<option value="planned:${esc(p.id)}" ${state.routeSelectedTarget === `planned:${p.id}` ? 'selected' : ''}>Planned: ${esc(p.title)}</option>`).join('')}
          </select>
          <button class="btn btn-primary" id="rt-generate-plan-btn" type="button">🧭 Generate Road Route Plan</button>
          <button class="btn btn-outline" id="rt-save-cal-plan-btn" type="button">📅 Save to Plan &amp; Calendar</button>
          <button class="btn btn-outline" id="rt-add-stop-btn" type="button">+ Add Stop</button>
        </div>
      </div>

      <div class="between">
        <div class="tab-bar" style="margin-bottom:0;">
          <button class="tab-btn ${state.routeSelectedDayFilter === 0 ? 'active' : ''}" data-rt-day="0" type="button">All Days (${allStops.length})</button>
          ${days.map(d => `<button class="tab-btn ${state.routeSelectedDayFilter === d ? 'active' : ''}" data-rt-day="${d}" type="button">Day ${d}</button>`).join('')}
        </div>
        <div class="row">
          <span class="pill" id="rt-total-km-pill">${shown.length} stop(s) • <b class="mono">${totalKm.toFixed(1)} km</b> total</span>
        </div>
      </div>

      <div class="card" style="padding:10px;"><div id="tts-leaflet-map"></div></div>

      <div class="card stack">
        <div class="between">
          <h3>Source → Stops → Return Timeline (${shown.length})</h3>
          <span class="small muted">Road legs render live driving geometry + 🚗 distance badges</span>
        </div>
        ${shown.map((s, idx) => {
          const role = s.stopRole || (idx === 0 ? 'SOURCE' : (idx === shown.length - 1 && shown.length > 2 && shown[0].placeName === s.placeName ? 'RETURN' : 'STOP'));
          const modeId = s.transportMode || 'ROAD_CAR';
          const tm = getTransportMeta(modeId);
          const legKm = legDistances[idx] || 0;
          return `
            <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);gap:10px;">
              <div class="row">
                <span class="pill ${role === 'SOURCE' ? '' : role === 'RETURN' ? 'pill-warn' : 'pill-muted'}">${role === 'SOURCE' ? 'START' : role === 'RETURN' ? 'RETURN' : '#' + (idx + 1)} • Day ${s.dayNumber}</span>
                <div>
                  <b>${esc(s.placeName)}</b>
                  <div class="small muted mono">
                    ${idx === 0 ? 'Origin point' : `Leg from ${esc(shown[idx - 1].placeName)}: ${tm.icon} ${legKm.toFixed(1)} km`}
                    ${s.notes ? ' • ' + esc(s.notes) : ''}
                  </div>
                </div>
              </div>
              <div class="row">
                ${idx > 0 ? `
                  <select data-leg-mode="${esc(s.id)}" style="width:140px;min-height:36px;padding:4px 8px;font-size:12.5px;">
                    ${ROUTE_TRANSPORT_MODES.map(m => `<option value="${m.id}" ${modeId === m.id ? 'selected' : ''}>${m.icon} ${m.short}</option>`).join('')}
                  </select>` : ''}
                <button class="btn btn-ghost btn-sm" data-del-stop="${esc(s.id)}" type="button">Remove</button>
              </div>
            </div>`;
        }).join('') || '<div class="small muted">Click "Generate Road Route Plan" to pick your Source, Stops &amp; Return with Car / Bike / Train / Flight modes!</div>'}
      </div>
    </div>`;
}

function wireRoutesView(container) {
  container.querySelector('#rt-target-sel')?.addEventListener('change', e => {
    state.routeSelectedTarget = e.target.value;
    state.routeSelectedDayFilter = 0;
    render();
  });
  container.querySelectorAll('[data-rt-day]').forEach(b => {
    b.onclick = () => { state.routeSelectedDayFilter = Number(b.dataset.rtDay); render(); };
  });
  container.querySelector('#rt-save-cal-plan-btn')?.addEventListener('click', async () => {
    const stops = getActiveRouteStopsList();
    if (!stops.length) return showToast('Add or generate route stops first.');
    const uid = activeUserUid();
    if (!uid) return showToast('Sign in to save route to Planned Trips & Calendar.');
    try {
      const now = Date.now();
      const firstPlace = (stops[0].placeName || 'Start').split(',')[0].trim();
      const lastPlace = (stops[stops.length - 1].placeName || 'Destination').split(',')[0].trim();
      const routeTitle = firstPlace.toLowerCase() === lastPlace.toLowerCase() ? `${firstPlace} Trip` : `${firstPlace} → ${lastPlace}`;
      const maxDay = Math.max(1, ...stops.map(s => Number(s.dayNumber || 1)));
      const summaryNotes = stops.slice(0, 8).map(s => `D${s.dayNumber || 1} ${(s.placeName || '').split(',')[0].trim()}`).join(' → ');
      let planId = state.routeSelectedTarget.startsWith('planned:') ? state.routeSelectedTarget.slice(8) : '';
      let baseStart = now + 7 * 86400000;
      if (state.routeSelectedTarget.startsWith('trip:')) {
        const tr = state.trips.find(t => t.id === state.routeSelectedTarget.slice(5));
        if (tr?.startDateMillis) baseStart = Number(tr.startDateMillis);
      }
      if (!planId) {
        planId = toSafeId('pln');
        await portalSetDoc(doc(db, 'users', uid, 'plannedTrips', planId), {
          ownerUid: uid,
          title: routeTitle.slice(0, 80),
          destination: lastPlace.slice(0, 120),
          notes: summaryNotes.slice(0, 600),
          plannedStartDateMillis: baseStart,
          plannedEndDateMillis: baseStart + (maxDay - 1) * 86400000,
          estimatedBudgetPaise: 0,
          converted: state.routeSelectedTarget.startsWith('trip:'),
          deleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      for (const s of stops) {
        const visitMs = s.visitDateMillis || (baseStart + (Math.max(1, Number(s.dayNumber || 1)) - 1) * 86400000);
        await portalSetDoc(doc(db, 'users', uid, 'calendarPlaces', toSafeId('cal')), {
          ownerUid: uid,
          plannedTripId: planId,
          placeName: String(s.placeName || '').slice(0, 120),
          dateMillis: visitMs,
          lat: Number(s.lat || 0),
          lng: Number(s.lng || 0),
          notes: s.notes || `Route Day ${s.dayNumber || 1} stop`,
          deleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
      showToast(`Saved ${stops.length} stops to Calendar & Planned Trip "${routeTitle}"!`);
    } catch (err) {
      showToast(formatPortalError(err, 'save route to Plan & Calendar'));
    }
  });

  // Mount Leaflet OpenStreetMap with Live OSRM Road Geometry + Car Distance Badges
  const mapEl = container.querySelector('#tts-leaflet-map');
  if (mapEl && window.L) {
    if (state.leafletMap) { try { state.leafletMap.remove(); } catch (_) {} }
    const allStops = getActiveRouteStopsList();
    const shown = state.routeSelectedDayFilter === 0 ? allStops : allStops.filter(s => s.dayNumber === state.routeSelectedDayFilter);
    const center = shown.length ? [shown[0].lat, shown[0].lng] : [20.5937, 78.9629];
    const map = window.L.map(mapEl).setView(center, shown.length ? 10 : 5);
    state.leafletMap = map;
    window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    const routeLayer = window.L.layerGroup().addTo(map);

    if (shown.length) {
      const latLngs = shown.map(s => [Number(s.lat), Number(s.lng)]);
      shown.forEach((s, idx) => {
        const role = s.stopRole || (idx === 0 ? 'SOURCE' : 'STOP');
        const bg = role === 'SOURCE' ? '#047857' : role === 'RETURN' ? '#d97706' : '#0284c7';
        const badgeTxt = role === 'SOURCE' ? 'S' : role === 'RETURN' ? 'R' : String(idx + 1);
        const icon = window.L.divIcon({
          className: 'tts-pin',
          html: `<div style="background:${bg};color:#fff;width:30px;height:30px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.32);">${badgeTxt}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        });
        const tm = getTransportMeta(s.transportMode);
        window.L.marker([s.lat, s.lng], { icon }).addTo(routeLayer)
          .bindPopup(`<b>${role} • Day ${s.dayNumber}: ${esc(s.placeName)}</b><br>${idx > 0 ? `${tm.icon} ${tm.label}` : 'Starting Location'}${s.notes ? '<br>' + esc(s.notes) : ''}`);
      });
      if (latLngs.length > 1) map.fitBounds(latLngs, { padding: [36, 36] });

      // Render each leg via OSRM road routing (with Car / Mode midpoint badges)
      (async () => {
        let sumKm = 0;
        const allBounds = [...latLngs];
        for (let i = 1; i < shown.length; i++) {
          const prev = shown[i - 1];
          const curr = shown[i];
          const modeId = curr.transportMode || 'ROAD_CAR';
          const tm = getTransportMeta(modeId);
          const leg = await fetchOsrmLegRoute(prev, curr, modeId);
          if (state.leafletMap !== map) return; // unmounted
          sumKm += leg.distanceKm;

          const color = modeId === 'FLIGHT' ? '#0284c7' : modeId === 'TRAIN' ? '#7c3aed' : modeId === 'BIKE' ? '#d97706' : (MOOD_THEMES[state.themeMood]?.primary || '#047857');
          const dashArray = modeId === 'FLIGHT' ? '8, 8' : modeId === 'TRAIN' ? '10, 5' : modeId === 'WALK' ? '4, 6' : null;
          window.L.polyline(leg.points, { color, weight: modeId === 'ROAD_CAR' ? 5 : 4, opacity: 0.9, dashArray }).addTo(routeLayer);
          leg.points.forEach(p => allBounds.push(p));

          const mid = leg.points[Math.floor(leg.points.length / 2)] || [(prev.lat + curr.lat) / 2, (prev.lng + curr.lng) / 2];
          const distIcon = window.L.divIcon({
            className: 'tts-dist-wrap',
            html: `<div class="osrm-dist-pill">${tm.icon} ${leg.distanceKm.toFixed(1)} km</div>`,
            iconSize: [96, 24],
            iconAnchor: [48, 12]
          });
          window.L.marker(mid, { icon: distIcon, interactive: false }).addTo(routeLayer);
        }
        const totalEl = container.querySelector('#rt-total-km-pill');
        if (totalEl && shown.length > 1) {
          totalEl.innerHTML = `${shown.length} stop(s) • <b class="mono">${sumKm.toFixed(1)} km</b> total`;
        }
        if (allBounds.length > 1) {
          try { map.fitBounds(allBounds, { padding: [36, 36] }); } catch (_) {}
        }
      })();
    }
  }

  const getStopRef = (stopId) => {
    if (state.routeSelectedTarget.startsWith('trip:')) {
      return doc(db, 'trips', state.routeSelectedTarget.slice(5), 'routeStops', stopId);
    }
    return doc(db, 'users', activeUserUid(), 'plannedRoutes', stopId);
  };

  const saveStop = async ({ dayNumber, orderIndex, placeName, lat, lng, notes, transportMode = 'ROAD_CAR', stopRole = 'STOP', legDistanceKm = 0 }) => {
    const existing = getActiveRouteStopsList();
    const stopId = toSafeId('stp');
    const payload = {
      dayNumber: Math.max(1, Number(dayNumber || 1)),
      orderIndex: typeof orderIndex === 'number' ? orderIndex : existing.length,
      placeName: placeName.slice(0, 120),
      lat: Number(lat),
      lng: Number(lng),
      visitDateMillis: Date.now(),
      notes: notes ? notes.slice(0, 300) : null,
      transportMode: transportMode || 'ROAD_CAR',
      stopRole: stopRole || 'STOP',
      legDistanceKm: Number(legDistanceKm || 0),
      addedByUid: activeUserUid(),
      addedByName: state.profile.displayName,
      deleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (state.routeSelectedTarget.startsWith('trip:')) {
      const tid = state.routeSelectedTarget.slice(5);
      payload.tripId = tid;
      await portalSetDoc(doc(db, 'trips', tid, 'routeStops', stopId), payload);
    } else {
      payload.ownerUid = activeUserUid();
      if (state.routeSelectedTarget.startsWith('planned:')) {
        payload.plannedTripId = state.routeSelectedTarget.slice(8);
      }
      await portalSetDoc(doc(db, 'users', activeUserUid(), 'plannedRoutes', stopId), payload);
    }
  };

  // Inline Transport Mode switcher per leg
  container.querySelectorAll('[data-leg-mode]').forEach(sel => {
    sel.onchange = async () => {
      await portalUpdateDoc(getStopRef(sel.dataset.legMode), {
        transportMode: sel.value,
        updatedAt: serverTimestamp()
      });
      showToast(`Leg switched to ${getTransportMeta(sel.value).label}`);
    };
  });

  // Wire Photon Autocomplete Helper
  const wirePhotonField = (inputEl, sugBoxEl, onPick) => {
    let deb = null;
    inputEl.oninput = () => {
      clearTimeout(deb);
      deb = setTimeout(async () => {
        const results = await photonSearch(inputEl.value);
        if (!results.length) { sugBoxEl.style.display = 'none'; return; }
        sugBoxEl.style.display = 'block';
        sugBoxEl.innerHTML = results.map((r, i) => `<div class="autocomplete-item" data-ph-i="${i}">${esc(r.label)}</div>`).join('');
        sugBoxEl.querySelectorAll('[data-ph-i]').forEach(it => {
          it.onclick = () => {
            const picked = results[Number(it.dataset.phI)];
            inputEl.value = picked.name;
            sugBoxEl.style.display = 'none';
            onPick(picked);
          };
        });
      }, 260);
    };
  };

  // Single Stop Modal
  container.querySelector('#rt-add-stop-btn')?.addEventListener('click', () => {
    let picked = null;
    openSimpleModal('Add Route Stop', `
      <div class="field"><label>Search Place (Photon Autocomplete) *</label><input class="input" id="rs-q" placeholder="Search city, fort, temple, airport..."></div>
      <div id="rs-sug" class="autocomplete-list" style="display:none;"></div>
      <div class="grid grid-2">
        <div class="field"><label>Day Number</label><input class="input" id="rs-day" type="number" min="1" value="1"></div>
        <div class="field"><label>Transport Mode</label>
          <select id="rs-mode">
            ${ROUTE_TRANSPORT_MODES.map(m => `<option value="${m.id}">${m.icon} ${m.label}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="field"><label>Notes</label><input class="input" id="rs-notes" placeholder="Morning sightseeing"></div>
      <button class="btn btn-primary" id="rs-save" type="button">Add Stop to Map</button>
    `, (modal, close) => {
      const qIn = modal.querySelector('#rs-q');
      wirePhotonField(qIn, modal.querySelector('#rs-sug'), p => { picked = p; });
      modal.querySelector('#rs-save').onclick = async () => {
        if (!picked) {
          const fallback = await photonSearch(qIn.value);
          if (fallback.length) picked = fallback[0];
        }
        if (!picked) return showToast('Select a valid location suggestion');
        const prevStops = getActiveRouteStopsList();
        const prev = prevStops[prevStops.length - 1];
        const modeId = modal.querySelector('#rs-mode').value;
        let legKm = 0;
        if (prev) {
          const leg = await fetchOsrmLegRoute(prev, picked, modeId);
          legKm = leg.distanceKm;
        }
        await saveStop({
          dayNumber: modal.querySelector('#rs-day').value,
          placeName: picked.name,
          lat: picked.lat,
          lng: picked.lng,
          notes: modal.querySelector('#rs-notes').value,
          transportMode: modeId,
          stopRole: prevStops.length === 0 ? 'SOURCE' : 'STOP',
          legDistanceKm: legKm
        });
        close();
        showToast('Route stop added!');
      };
    });
  });

  // Full Route Plan Generator: Target Trip + Source + Multi-Stops + Return + Per-Leg Transport Modes
  container.querySelector('#rt-generate-plan-btn')?.addEventListener('click', () => {
    const draftStops = [{ query: '', picked: null, dayNumber: 1, mode: 'ROAD_CAR' }];
    let sourcePicked = null;
    let returnPicked = null;

    openSimpleModal('Generate Travel Route Plan', `
      <div class="field"><label>Assign to Trip / Planner *</label>
        <select id="gen-target">
          <option value="PERSONAL" ${state.routeSelectedTarget === 'PERSONAL' ? 'selected' : ''}>Personal Route Planner</option>
          ${state.trips.filter(t => !t.deleted).map(t => `<option value="trip:${esc(t.id)}" ${state.routeSelectedTarget === `trip:${t.id}` ? 'selected' : ''}>Trip: ${esc(t.name)}</option>`).join('')}
          ${state.plannedTrips.filter(p => !p.deleted).map(p => `<option value="planned:${esc(p.id)}" ${state.routeSelectedTarget === `planned:${p.id}` ? 'selected' : ''}>Planned: ${esc(p.title)}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>Source / Starting Location *</label><input class="input" id="gen-src" placeholder="e.g. Bengaluru, Karnataka"></div>
      <div id="gen-src-sug" class="autocomplete-list" style="display:none;"></div>

      <div class="between" style="margin-top:4px;">
        <b class="small">Destination Stops (in order)</b>
        <button class="btn btn-outline btn-sm" id="gen-add-stop" type="button">+ Add Destination Stop</button>
      </div>
      <div id="gen-stops-list" class="stack" style="gap:8px;"></div>

      <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
        <label class="row small" style="cursor:pointer;">
          <input type="checkbox" id="gen-roundtrip" checked> <b>Return back to Source (Round-Trip)</b>
        </label>
        <div id="gen-custom-ret-wrap" style="display:none;margin-top:8px;">
          <div class="field"><label>Custom Return Destination</label><input class="input" id="gen-ret" placeholder="e.g. Mysuru Junction"></div>
          <div id="gen-ret-sug" class="autocomplete-list" style="display:none;"></div>
        </div>
        <div class="field" style="margin-top:8px;">
          <label>Return Leg Transport Mode</label>
          <select id="gen-ret-mode">
            ${ROUTE_TRANSPORT_MODES.map(m => `<option value="${m.id}">${m.icon} ${m.label}</option>`).join('')}
          </select>
        </div>
      </div>

      <label class="row small" style="cursor:pointer;">
        <input type="checkbox" id="gen-replace" checked> Replace existing stops for this trip/planner
      </label>
      <button class="btn btn-primary" id="gen-run-btn" type="button">🚗 Generate Live Road Map &amp; Distances</button>
    `, (modal, close) => {
      wirePhotonField(modal.querySelector('#gen-src'), modal.querySelector('#gen-src-sug'), p => { sourcePicked = p; });
      wirePhotonField(modal.querySelector('#gen-ret'), modal.querySelector('#gen-ret-sug'), p => { returnPicked = p; });

      const rtChk = modal.querySelector('#gen-roundtrip');
      const customRetWrap = modal.querySelector('#gen-custom-ret-wrap');
      rtChk.onchange = () => { customRetWrap.style.display = rtChk.checked ? 'none' : 'block'; };

      const stopsListEl = modal.querySelector('#gen-stops-list');
      const renderDraftStops = () => {
        stopsListEl.innerHTML = draftStops.map((ds, idx) => `
          <div class="card stack" style="box-shadow:none;background:var(--surface-subtle);padding:10px;gap:6px;">
            <div class="between small"><b>Stop #${idx + 1}</b>${draftStops.length > 1 ? `<button class="btn btn-ghost btn-sm" data-rm-draft="${idx}" type="button">Remove</button>` : ''}</div>
            <input class="input" data-ds-q="${idx}" value="${esc(ds.query)}" placeholder="Search destination city/landmark...">
            <div class="autocomplete-list" data-ds-sug="${idx}" style="display:none;"></div>
            <div class="grid grid-2">
              <input class="input" data-ds-day="${idx}" type="number" min="1" value="${ds.dayNumber}" placeholder="Day">
              <select data-ds-mode="${idx}">
                ${ROUTE_TRANSPORT_MODES.map(m => `<option value="${m.id}" ${ds.mode === m.id ? 'selected' : ''}>${m.icon} ${m.short}</option>`).join('')}
              </select>
            </div>
          </div>`).join('');

        draftStops.forEach((ds, idx) => {
          const inp = stopsListEl.querySelector(`[data-ds-q="${idx}"]`);
          const sug = stopsListEl.querySelector(`[data-ds-sug="${idx}"]`);
          inp.oninput = e => { ds.query = e.target.value; };
          let deb = null;
          inp.addEventListener('input', () => {
            clearTimeout(deb);
            deb = setTimeout(async () => {
              const results = await photonSearch(inp.value);
              if (!results.length) { sug.style.display = 'none'; return; }
              sug.style.display = 'block';
              sug.innerHTML = results.map((r, ri) => `<div class="autocomplete-item" data-dri="${ri}">${esc(r.label)}</div>`).join('');
              sug.querySelectorAll('[data-dri]').forEach(it => {
                it.onclick = () => {
                  const chosen = results[Number(it.dataset.dri)];
                  ds.picked = chosen;
                  ds.query = chosen.name;
                  inp.value = chosen.name;
                  sug.style.display = 'none';
                };
              });
            }, 250);
          });
          stopsListEl.querySelector(`[data-ds-day="${idx}"]`).onchange = e => { ds.dayNumber = Math.max(1, Number(e.target.value || 1)); };
          stopsListEl.querySelector(`[data-ds-mode="${idx}"]`).onchange = e => { ds.mode = e.target.value; };
        });
        stopsListEl.querySelectorAll('[data-rm-draft]').forEach(b => {
          b.onclick = () => { draftStops.splice(Number(b.dataset.rmDraft), 1); renderDraftStops(); };
        });
      };
      renderDraftStops();

      modal.querySelector('#gen-add-stop').onclick = () => {
        draftStops.push({ query: '', picked: null, dayNumber: draftStops.length + 1, mode: 'ROAD_CAR' });
        renderDraftStops();
      };

      modal.querySelector('#gen-run-btn').onclick = async () => {
        const target = modal.querySelector('#gen-target').value;
        state.routeSelectedTarget = target;
        state.routeSelectedDayFilter = 0;

        const runBtn = modal.querySelector('#gen-run-btn');
        const srcText = modal.querySelector('#gen-src').value.trim();
        if (!srcText) return showToast('Enter a Source location');

        runBtn.disabled = true;
        runBtn.textContent = 'Calculating OSRM road route...';

        try {
          if (!sourcePicked) {
            const res = await photonSearch(srcText);
            if (res.length) sourcePicked = res[0];
          }
          if (!sourcePicked) { runBtn.disabled = false; runBtn.textContent = '🚗 Generate Live Road Map & Distances'; return showToast('Could not locate Source destination'); }

          const resolvedList = [
            { dayNumber: 1, placeName: sourcePicked.name, lat: sourcePicked.lat, lng: sourcePicked.lng, notes: 'Starting Source', transportMode: 'ROAD_CAR', stopRole: 'SOURCE' }
          ];

          for (const ds of draftStops) {
            if (!ds.query.trim()) continue;
            let p = ds.picked;
            if (!p) {
              const found = await photonSearch(ds.query.trim());
              if (found.length) p = found[0];
            }
            if (p) {
              resolvedList.push({
                dayNumber: ds.dayNumber || 1,
                placeName: p.name,
                lat: p.lat,
                lng: p.lng,
                notes: `${getTransportMeta(ds.mode).short} leg to ${p.name}`,
                transportMode: ds.mode || 'ROAD_CAR',
                stopRole: 'STOP'
              });
            }
          }

          if (resolvedList.length < 2) {
            runBtn.disabled = false;
            runBtn.textContent = '🚗 Generate Live Road Map & Distances';
            return showToast('Add at least one destination stop');
          }

          const isRoundTrip = modal.querySelector('#gen-roundtrip').checked;
          const retMode = modal.querySelector('#gen-ret-mode').value || 'ROAD_CAR';
          const lastDay = resolvedList[resolvedList.length - 1].dayNumber || 1;
          if (isRoundTrip) {
            resolvedList.push({
              dayNumber: lastDay,
              placeName: sourcePicked.name,
              lat: sourcePicked.lat,
              lng: sourcePicked.lng,
              notes: 'Return to Source',
              transportMode: retMode,
              stopRole: 'RETURN'
            });
          } else {
            const retText = modal.querySelector('#gen-ret').value.trim();
            if (retText) {
              if (!returnPicked) {
                const rFound = await photonSearch(retText);
                if (rFound.length) returnPicked = rFound[0];
              }
              if (returnPicked) {
                resolvedList.push({
                  dayNumber: lastDay,
                  placeName: returnPicked.name,
                  lat: returnPicked.lat,
                  lng: returnPicked.lng,
                  notes: 'Final Return Location',
                  transportMode: retMode,
                  stopRole: 'RETURN'
                });
              }
            }
          }

          if (modal.querySelector('#gen-replace').checked) {
            const existing = getActiveRouteStopsList();
            for (const oldStop of existing) {
              await portalUpdateDoc(getStopRef(oldStop.id), { deleted: true, updatedAt: serverTimestamp() });
            }
          }

          let totalGenKm = 0;
          for (let idx = 0; idx < resolvedList.length; idx++) {
            const item = resolvedList[idx];
            let legKm = 0;
            if (idx > 0) {
              const leg = await fetchOsrmLegRoute(resolvedList[idx - 1], item, item.transportMode);
              legKm = Number(leg.distanceKm || 0);
              totalGenKm += legKm;
            }
            await saveStop({
              ...item,
              orderIndex: idx,
              legDistanceKm: Math.round(legKm * 10) / 10
            });
          }

          close();
          showToast(`Generated ${resolvedList.length}-stop route (${totalGenKm.toFixed(1)} km total)!`);
          render();
        } catch (err) {
          runBtn.disabled = false;
          runBtn.textContent = '🚗 Generate Live Road Map & Distances';
          showToast('Route generation failed: ' + (err?.message || err));
        }
      };
    });
  });

  container.querySelectorAll('[data-del-stop]').forEach(b => {
    b.onclick = async () => {
      await portalUpdateDoc(getStopRef(b.dataset.delStop), { deleted: true, updatedAt: serverTimestamp() });
    };
  });
}

// ============================================================================
// 12. OFFICIAL INDIA & WORLD TRAVEL PASSPORT MAPS
// ============================================================================
async function ensureGeoAssetsLoaded() {
  if (!state.indiaGeo && Array.isArray(window.__TTS_INDIA_GEO__)) state.indiaGeo = window.__TTS_INDIA_GEO__;
  if (!state.worldGeo && Array.isArray(window.__TTS_WORLD_GEO__)) state.worldGeo = window.__TTS_WORLD_GEO__;
  if (state.indiaGeo && state.worldGeo) return;
  try {
    const [inRes, wRes] = await Promise.all([
      state.indiaGeo ? Promise.resolve(null) : fetch('./assets/india_states.json'),
      state.worldGeo ? Promise.resolve(null) : fetch('./assets/world_countries.json')
    ]);
    if (inRes && inRes.ok) state.indiaGeo = await inRes.json();
    if (wRes && wRes.ok) state.worldGeo = await wRes.json();
    render();
  } catch (_) {}
}

function buildGeoSvg(regions, visitedNamesSet, isIndia) {
  if (!Array.isArray(regions) || !regions.length) return '<div class="muted small">Loading official vector map...</div>';
  const minLng = isIndia ? 67.5 : -180, maxLng = isIndia ? 98.0 : 180;
  const minLat = isIndia ? 6.0 : -58, maxLat = isIndia ? 37.6 : 84;
  const W = 760, H = isIndia ? 760 : 400;
  const projX = lng => ((lng - minLng) / (maxLng - minLng)) * W;
  const projY = lat => H - ((lat - minLat) / (maxLat - minLat)) * H;

  const paths = regions.map(reg => {
    const name = reg.name || '';
    const isVisited = visitedNamesSet.has(name.toLowerCase());
    const d = (reg.polygons || []).map(ring =>
      ring.map(([lat, lng], idx) => `${idx === 0 ? 'M' : 'L'}${projX(lng).toFixed(1)},${projY(lat).toFixed(1)}`).join(' ') + ' Z'
    ).join(' ');
    const fill = isVisited ? (MOOD_THEMES[state.themeMood]?.primary || '#047857') : '#cbd5e1';
    return `<path class="svg-country" d="${d}" fill="${fill}" stroke="#ffffff" stroke-width="${isIndia ? '1.1' : '0.6'}" data-region-name="${esc(name)}" style="cursor:pointer;"><title>${esc(name)}${isVisited ? ' ✓ Visited' : ' (Tap to journal)'}</title></path>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${isIndia ? 'Official Map of India' : 'World Travel Map'}">${paths}</svg>`;
}

function renderPassportView() {
  ensureGeoAssetsLoaded();
  const isIndia = state.passportScope === 'INDIA';
  const entries = state.travelMapEntries.filter(e => e.mapScope === (isIndia ? 'INDIA' : 'WORLD'));
  const visitedNames = new Set(entries.map(e => (e.regionName || '').toLowerCase()).filter(Boolean));
  const regions = isIndia ? state.indiaGeo : state.worldGeo;
  const totalRegions = Array.isArray(regions) ? regions.length : (isIndia ? 36 : 195);
  const visitedMatched = Array.isArray(regions) ? regions.filter(r => visitedNames.has((r.name || '').toLowerCase())).length : visitedNames.size;
  const pct = totalRegions > 0 ? Math.min(100, Math.round((visitedMatched / totalRegions) * 100)) : 0;

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Travel Passport &amp; Official Maps</h2><div class="muted small">Tap any highlighted or unvisited state/country to open its interactive Passport Journal</div></div>
        <div class="row">
          <button class="tab-btn ${isIndia ? 'active' : ''}" data-pscope="INDIA" type="button">Official India Map (36 States/UTs)</button>
          <button class="tab-btn ${!isIndia ? 'active' : ''}" data-pscope="WORLD" type="button">World Map</button>
          <button class="btn btn-primary btn-sm" id="btn-add-pin" type="button">+ Stamp Place</button>
        </div>
      </div>

      <div class="grid grid-3">
        <div class="card" style="padding:14px;">
          <div class="small muted">${isIndia ? 'States & UTs Covered' : 'Countries Covered'}</div>
          <div class="mono" style="font-size:20px;font-weight:800;color:var(--primary);">${visitedMatched} / ${totalRegions} (${pct}%)</div>
          <div class="summary-bar-track" style="margin-top:6px;"><div class="summary-bar-fill" style="width:${pct}%;"></div></div>
        </div>
        <div class="card" style="padding:14px;">
          <div class="small muted">Active Scope Stamps</div>
          <div class="mono" style="font-size:20px;font-weight:800;">${entries.length}</div>
          <div class="small muted">Auto-synced from Trips + Manual pins</div>
        </div>
        <div class="card" style="padding:14px;">
          <div class="small muted">Journal Notes Written</div>
          <div class="mono" style="font-size:20px;font-weight:800;">${Object.keys(state.stampNotes || {}).length}</div>
          <div class="small muted">Tap any region on map below</div>
        </div>
      </div>

      <div class="card svg-map-wrap">
        ${buildGeoSvg(regions, visitedNames, isIndia)}
      </div>

      <div class="card stack">
        <h3>Passport Stamps (${entries.length})</h3>
        <div class="grid grid-3">
          ${entries.map(e => {
            const note = state.stampNotes[e.regionName] || state.stampNotes[e.id];
            return `
              <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
                <div class="between"><b>🛂 ${esc(e.locationName)}</b><span class="pill">${esc(e.regionName || e.countryCode)}</span></div>
                <div class="small muted">${e.visitedMonth}/${e.visitedYear}${e.sourceTripName ? ' • ' + esc(e.sourceTripName) : ''}</div>
                ${note?.experienceSummary ? `<div class="small" style="margin-top:6px;">${esc(note.experienceSummary)}</div>` : ''}
                <div class="row" style="margin-top:8px;">
                  <button class="btn btn-ghost btn-sm" data-edit-stamp="${esc(e.regionName || e.locationName)}" type="button">Journal Note</button>
                  <button class="btn btn-ghost btn-sm" data-del-pin="${esc(e.id)}" type="button">Remove</button>
                </div>
              </div>`;
          }).join('') || '<div class="small muted">No stamps in this scope yet. Click "+ Stamp Place" or tap any state/country!</div>'}
        </div>
      </div>
    </div>`;
}

function wirePassportView(container) {
  container.querySelectorAll('[data-pscope]').forEach(b => { b.onclick = () => { state.passportScope = b.dataset.pscope; render(); }; });
  const openJournal = (regionName) => {
    const key = regionName.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    const existing = state.stampNotes[key];
    openSimpleModal(`Passport Journal: ${regionName}`, `
      <div class="field"><label>Places Covered (comma separated)</label><input class="input" id="sn-places" value="${esc(existing ? JSON.parse(existing.coveredPlacesJson || '[]').join(', ') : '')}"></div>
      <div class="field"><label>Experience Summary</label><textarea id="sn-sum">${esc(existing?.experienceSummary || '')}</textarea></div>
      <button class="btn btn-primary" id="sn-save" type="button">Save Stamp Note</button>
    `, (modal, close) => {
      modal.querySelector('#sn-save').onclick = async () => {
        const places = modal.querySelector('#sn-places').value.split(',').map(s => s.trim()).filter(Boolean);
        const sum = modal.querySelector('#sn-sum').value.trim();
        const uid = activeUserUid();
        if (existing) {
          await portalUpdateDoc(doc(db, 'users', uid, 'stampNotes', key), {
            locationName: regionName.slice(0, 100), regionName: regionName.slice(0, 80),
            coveredPlacesJson: JSON.stringify(places), experienceSummary: sum.slice(0, 4000), updatedAt: serverTimestamp()
          });
        } else {
          await portalSetDoc(doc(db, 'users', uid, 'stampNotes', key), {
            ownerUid: uid, stampKey: key, locationName: regionName.slice(0, 100), regionName: regionName.slice(0, 80),
            coveredPlacesJson: JSON.stringify(places), experienceSummary: sum.slice(0, 4000),
            createdAt: serverTimestamp(), updatedAt: serverTimestamp()
          });
        }
        close();
        showToast('Passport note saved!');
      };
    });
  };
  container.querySelectorAll('[data-region-name]').forEach(p => { p.onclick = () => openJournal(p.dataset.regionName); });
  container.querySelectorAll('[data-edit-stamp]').forEach(b => { b.onclick = () => openJournal(b.dataset.editStamp); });
  container.querySelectorAll('[data-del-pin]').forEach(b => {
    b.onclick = () => portalUpdateDoc(doc(db, 'users', activeUserUid(), 'travelMap', b.dataset.delPin), { deleted: true, updatedAt: serverTimestamp() });
  });
  container.querySelector('#btn-add-pin')?.addEventListener('click', () => {
    let picked = null;
    openSimpleModal('Stamp Visited Destination', `
      <div class="field"><label>Search City / Place (Photon) *</label><input class="input" id="pin-q" placeholder="e.g. Leh, Ladakh"></div>
      <div id="pin-sug" class="autocomplete-list" style="display:none;"></div>
      <div class="field"><label>State / Country Region *</label><input class="input" id="pin-reg" placeholder="e.g. Ladakh or Thailand"></div>
      <button class="btn btn-primary" id="pin-save" type="button">Add Stamp</button>
    `, (modal, close) => {
      const qIn = modal.querySelector('#pin-q');
      const rIn = modal.querySelector('#pin-reg');
      const sug = modal.querySelector('#pin-sug');
      let deb = null;
      qIn.oninput = () => {
        clearTimeout(deb);
        deb = setTimeout(async () => {
          const res = await photonSearch(qIn.value);
          if (!res.length) { sug.style.display = 'none'; return; }
          sug.style.display = 'block';
          sug.innerHTML = res.map((r, i) => `<div class="autocomplete-item" data-psug="${i}">${esc(r.label)}</div>`).join('');
          sug.querySelectorAll('[data-psug]').forEach(it => {
            it.onclick = () => {
              picked = res[Number(it.dataset.psug)];
              qIn.value = picked.name;
              rIn.value = state.passportScope === 'INDIA' ? (picked.state || picked.name) : (picked.country || picked.name);
              sug.style.display = 'none';
            };
          });
        }, 280);
      };
      modal.querySelector('#pin-save').onclick = async () => {
        const loc = qIn.value.trim();
        const reg = rIn.value.trim();
        if (!loc || !reg) return showToast('Enter both place & region');
        const now = new Date();
        await portalSetDoc(doc(db, 'users', activeUserUid(), 'travelMap', toSafeId('pin')), {
          ownerUid: activeUserUid(), locationName: loc.slice(0, 100), regionName: reg.slice(0, 80),
          countryCode: picked?.countryCode || (state.passportScope === 'INDIA' ? 'IN' : 'WW'),
          mapScope: state.passportScope, latitude: picked?.lat || 20.59, longitude: picked?.lng || 78.96,
          visitedMonth: now.getMonth() + 1, visitedYear: now.getFullYear(),
          sourceTripName: 'Web Passport', manual: true, dismissed: false, deleted: false,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        close();
        showToast('Stamp added!');
      };
    });
  });
}

// ============================================================================
// 13. MASTER TRAVELERS, PLANS, HELP & SUPPORT, SETTINGS & SUPER ADMIN
// ============================================================================
function renderMasterTravelersView() {
  return `
    <div class="stack">
      <div class="between">
        <div><h2>Master Travelers</h2><div class="muted small">Saved co-traveler directory for instant 1-tap trip invitations</div></div>
        <button class="btn btn-primary" id="btn-add-mt" type="button">+ Add Contact</button>
      </div>
      <div class="grid grid-3">
        ${state.masterTravelers.map(m => `
          <div class="card stack" style="gap:6px;">
            <div class="between"><b>${esc(m.displayName)}</b><button class="btn btn-ghost btn-sm" data-del-mt="${esc(m.id)}" type="button">Delete</button></div>
            <div class="small muted mono">${esc(m.phoneE164)}</div>
            <div class="small muted">${esc(m.email)}</div>
            ${m.upiId ? `<div class="small mono" style="color:var(--primary);">UPI: ${esc(m.upiId)}</div>` : ''}
          </div>
        `).join('') || '<div class="card muted small">No saved travelers yet.</div>'}
      </div>
    </div>`;
}

function wireMasterTravelersView(container) {
  container.querySelector('#btn-add-mt')?.addEventListener('click', () => {
    openSimpleModal('Save Master Traveler', `
      <div class="field"><label>Name *</label><input class="input" id="mt-n"></div>
      <div class="field"><label>Email *</label><input class="input" id="mt-e" type="email"></div>
      <div class="field"><label>Mobile *</label><input class="input" id="mt-p" placeholder="+91 9876543210"></div>
      <div class="field"><label>UPI ID</label><input class="input" id="mt-u"></div>
      <button class="btn btn-primary" id="mt-save" type="button">Save Contact</button>
    `, (modal, close) => {
      modal.querySelector('#mt-save').onclick = async () => {
        const displayName = modal.querySelector('#mt-n').value.trim();
        const email = modal.querySelector('#mt-e').value.trim().toLowerCase();
        const phoneE164 = normalizePhoneE164(modal.querySelector('#mt-p').value);
        if (!displayName || !email.includes('@') || !phoneE164) return showToast('Enter valid name, email, and mobile');
        await portalSetDoc(doc(db, 'users', activeUserUid(), 'masterTravelers', toSafeId('mt')), {
          ownerUid: activeUserUid(), displayName, email, phoneE164,
          upiId: modal.querySelector('#mt-u').value.trim() || null,
          deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        close();
      };
    });
  });
  container.querySelectorAll('[data-del-mt]').forEach(b => {
    b.onclick = () => portalUpdateDoc(doc(db, 'users', activeUserUid(), 'masterTravelers', b.dataset.delMt), { deleted: true, updatedAt: serverTimestamp() });
  });
}

function renderPlansView() {
  if (state.publicConfig.billingEnabled === false) {
    return `
      <div class="card stack" style="max-width:560px;margin:0 auto;text-align:center;padding:28px;">
        <h3>Plans Currently Unavailable</h3>
        <p class="muted small">Membership billing is disabled for this workspace. All core features are unlocked free.</p>
        <div><button class="btn btn-primary btn-sm" data-nav="trips" type="button">Back to Trips</button></div>
      </div>`;
  }
  const plans = (state.publicConfig.plans || []).filter(p => p.enabled !== false);
  return `
    <div class="stack">
      <div class="between"><div><h2>Membership &amp; Pro Plans</h2><div class="muted small">Current tier: <b>${esc(state.profile.subscriptionTier || 'FREE')}</b></div></div></div>
      <div class="grid grid-4">
        ${plans.map(p => `
          <div class="card stack" style="text-align:center;">
            <span class="pill" style="margin:0 auto;">${esc(p.badge || 'Pro')}</span>
            <h3>${esc(p.title)}</h3>
            <div class="mono" style="font-size:26px;font-weight:800;color:var(--primary);">₹${esc(p.priceInr)}</div>
            <div class="small muted">${esc(p.description)}</div>
            <button class="btn btn-primary btn-sm" data-buy-plan="${esc(p.id)}" type="button">Submit UPI UTR</button>
          </div>`).join('')}
      </div>
      ${state.planRequests.length ? `<div class="card stack"><h4>Your Plan Requests</h4>${state.planRequests.map(r => `<div class="between small"><span>${esc(r.planTitle)} (UTR: <b class="mono">${esc(r.utrReference)}</b>)</span><span class="pill">${esc(r.status)}</span></div>`).join('')}</div>` : ''}
    </div>`;
}

function wirePlansView(container) {
  container.querySelectorAll('[data-buy-plan]').forEach(b => {
    b.onclick = () => {
      const p = (state.publicConfig.plans || []).find(x => x.id === b.dataset.buyPlan);
      if (!p) return;
      openSimpleModal(`Upgrade: ${p.title} (₹${p.priceInr})`, `
        <div class="small muted">Pay ₹${p.priceInr} via UPI to <b>${esc(state.publicConfig.upiMerchantVpa || state.publicConfig.upiMerchantName)}</b> and submit your 12-digit UTR reference for Admin approval.</div>
        <div class="field"><label>UPI Transaction / UTR Reference *</label><input class="input mono" id="utr-in" placeholder="e.g. 412345678901"></div>
        <button class="btn btn-primary" id="utr-save" type="button">Submit Request</button>
      `, (modal, close) => {
        modal.querySelector('#utr-save').onclick = async () => {
          const utr = modal.querySelector('#utr-in').value.trim();
          if (utr.length < 3) return showToast('Enter valid UTR reference');
          await portalSetDoc(doc(db, 'planRequests', toSafeId('req')), {
            uid: activeUserUid(), userDisplayName: state.profile.displayName,
            userPhone: state.profile.phoneE164, userEmail: (activeUserEmail() || null),
            planId: p.id, planTitle: p.title, amountInr: Number(p.priceInr),
            durationDays: Number(p.durationDays || 0), paymentMethod: 'UPI',
            utrReference: utr, status: 'PENDING',
            createdAt: serverTimestamp(), updatedAt: serverTimestamp()
          });
          close();
          showToast('UTR submitted for Super Admin approval!');
        };
      });
    };
  });
}

function renderSupportView() {
  const active = state.supportTickets.find(t => t.id === state.selectedTicketId) || state.supportTickets[0];
  if (active) ensureTicketMessages(active.id);
  const msgs = active ? (state.ticketMessages[active.id] || []) : [];

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Help &amp; Support</h2><div class="muted small">File queries or reply live with Support Team</div></div>
        <button class="btn btn-primary" id="btn-new-ticket" type="button">+ New Support Ticket</button>
      </div>
      <div class="grid grid-2" style="grid-template-columns:280px 1fr;align-items:start;">
        <div class="card stack" style="padding:12px;">
          <h4>Tickets (${state.supportTickets.length})</h4>
          ${state.supportTickets.map(t => `
            <button class="nav-item ${active?.id === t.id ? 'active' : ''}" data-pick-ticket="${esc(t.id)}" type="button" style="flex-direction:column;align-items:flex-start;gap:2px;">
              <span class="mono small">${esc(t.issueNumber)} • ${esc(t.status)}</span>
              <span>${esc(t.subject)}</span>
            </button>`).join('') || '<div class="small muted">No tickets yet.</div>'}
        </div>
        <div class="card stack">
          ${!active ? '<div class="muted small">Select a ticket or create a new support query.</div>' : `
            <div class="between" style="flex-wrap:wrap;gap:10px;align-items:flex-start;">
              <div><span class="pill">${esc(active.issueNumber)} • ${esc(active.status)}</span><h3 style="margin-top:6px;">${esc(active.subject)}</h3></div>
              ${state.isAdmin ? `
                <div class="row" style="gap:6px;flex-wrap:wrap;">
                  <select id="sup-status-select" style="width:auto;min-width:140px;" aria-label="Case status">
                    ${['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map(st => `<option value="${st}" ${active.status === st ? 'selected' : ''}>${st}</option>`).join('')}
                  </select>
                  <button class="btn btn-outline btn-sm" id="sup-status-save" type="button">Update Status</button>
                </div>
              ` : (active.uid === activeUserUid() ? `
                <div class="row" style="gap:6px;flex-wrap:wrap;">
                  ${(active.status === 'OPEN' || active.status === 'IN_PROGRESS')
                    ? `<button class="btn btn-outline btn-sm" id="sup-owner-resolve" type="button">Mark Resolved</button>`
                    : `<button class="btn btn-outline btn-sm" id="sup-owner-reopen" type="button">Reopen Case</button>`}
                </div>
              ` : '')}
            </div>
            <div class="small muted">${esc(active.description)}</div>
            <div class="chat-scroll">
              ${msgs.map(m => `
                <div class="chat-bubble ${m.senderUid === activeUserUid() ? 'mine' : ''}">
                  <div class="between small"><b>${esc(m.senderName)}</b><span class="pill pill-muted">${esc(m.senderRole)}</span></div>
                  <div style="margin-top:4px;">${esc(m.message)}</div>
                </div>`).join('') || '<div class="small muted">Reply below to chat with Support.</div>'}
            </div>
            <div class="row">
              <input class="input" id="sup-reply-in" style="flex:1;" placeholder="Write your message...">
              <button class="btn btn-primary" id="sup-reply-send" type="button">Post Reply</button>
            </div>
          `}
        </div>
      </div>
    </div>`;
}

function wireSupportView(container) {
  container.querySelectorAll('[data-pick-ticket]').forEach(b => { b.onclick = () => { state.selectedTicketId = b.dataset.pickTicket; render(); }; });
  container.querySelector('#btn-new-ticket')?.addEventListener('click', () => {
    openSimpleModal('Submit Support Query', `
      <div class="field"><label>Category</label><select id="tk-cat"><option value="TRIP_ISSUE">Trip &amp; Expenses</option><option value="BILLING_MEMBERSHIP">Billing &amp; Membership</option><option value="SYNC_ACCOUNT">Sync &amp; Account</option><option value="TRAVEL_MAP">Travel Map</option><option value="OTHER">Other</option></select></div>
      <div class="field"><label>Subject *</label><input class="input" id="tk-subj" placeholder="Brief summary"></div>
      <div class="field"><label>Description *</label><textarea id="tk-desc" placeholder="Describe the issue..."></textarea></div>
      <button class="btn btn-primary" id="tk-save" type="button">Submit Ticket</button>
    `, (modal, close) => {
      modal.querySelector('#tk-save').onclick = async () => {
        const subject = modal.querySelector('#tk-subj').value.trim();
        const description = modal.querySelector('#tk-desc').value.trim();
        if (!subject || !description) return showToast('Enter subject & description');
        const issueNumber = `CASE-${Math.floor(100000 + Math.random() * 900000)}`;
        const ticketId = toSafeId('tkt');
        const uid = activeUserUid();
        await portalSetDoc(doc(db, 'supportTickets', ticketId), {
          issueNumber, uid, userDisplayName: state.profile.displayName,
          userEmail: (activeUserEmail() || null), userPhone: state.profile.phoneE164,
          category: modal.querySelector('#tk-cat').value, subject: subject.slice(0, 120),
          description: description.slice(0, 2000), status: 'OPEN',
          lastMessagePreview: description.slice(0, 200), lastMessageAtMillis: Date.now(),
          unreadForUser: false, unreadForAdmin: true,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await portalSetDoc(doc(db, 'supportTicketCodes', issueNumber), {
          caseCode: issueNumber, ticketDocId: ticketId, uid, createdAt: serverTimestamp()
        });
        state.selectedTicketId = ticketId;
        close();
        showToast(`Created ${issueNumber}`);
      };
    });
  });

  const active = state.supportTickets.find(t => t.id === state.selectedTicketId) || state.supportTickets[0];
  if (!active) return;

  const updateCaseStatus = async (nextStatus) => {
    if (!requireLiveGoogleSync('update case status')) return;
    try {
      await portalUpdateDoc(doc(db, 'supportTickets', active.id), {
        status: nextStatus,
        updatedAt: serverTimestamp()
      });
      showToast(`Case status updated to ${nextStatus}`);
    } catch (e) {
      showToast(e?.message || 'Could not update case status');
    }
  };
  container.querySelector('#sup-status-save')?.addEventListener('click', () => {
    const sel = container.querySelector('#sup-status-select');
    if (sel) updateCaseStatus(sel.value);
  });
  container.querySelector('#sup-owner-resolve')?.addEventListener('click', () => updateCaseStatus('RESOLVED'));
  container.querySelector('#sup-owner-reopen')?.addEventListener('click', () => updateCaseStatus('OPEN'));

  container.querySelector('#sup-reply-send')?.addEventListener('click', async () => {
    const inp = container.querySelector('#sup-reply-in');
    const message = inp.value.trim();
    if (!message) return;
    inp.value = '';
    const senderRole = state.isAdmin ? 'ADMIN' : 'USER';
    await portalSetDoc(doc(db, 'supportTickets', active.id, 'messages', toSafeId('sm')), {
      senderUid: activeUserUid(), senderName: state.profile.displayName, senderRole,
      message: message.slice(0, 2000), emailStatus: 'NOT_REQUIRED',
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    const ticketPatch = {
      lastMessagePreview: message.slice(0, 200), lastMessageAtMillis: Date.now(),
      unreadForAdmin: senderRole === 'USER', unreadForUser: senderRole === 'ADMIN',
      updatedAt: serverTimestamp()
    };
    if (senderRole === 'ADMIN') {
      ticketPatch.status = 'IN_PROGRESS';
      ticketPatch.adminReply = message.slice(0, 2000);
      ticketPatch.repliedByUid = activeUserUid();
      ticketPatch.repliedByName = state.profile.displayName;
      ticketPatch.repliedAtMillis = Date.now();
    }
    await portalUpdateDoc(doc(db, 'supportTickets', active.id), ticketPatch);
    showToast('Reply posted');
  });
}

function renderSettingsView() {
  const avatar = state.profile.avatarData ? `data:image/jpeg;base64,${state.profile.avatarData}` : '';
  return `
    <div class="stack" style="max-width:740px;">
      <h2>Profile &amp; Appearance</h2>
      <div class="card stack">
        <div class="between">
          <div class="row">
            <div class="avatar-circle" style="width:64px;height:64px;">${avatar ? `<img src="${avatar}" alt="Avatar">` : esc((state.profile.displayName || 'T')[0])}</div>
            <div><h3>${esc(state.profile.displayName)}</h3><div class="small muted">${esc(activeUserEmail() || 'No email')} • ${esc(state.profile.phoneE164)}</div></div>
          </div>
          <button class="btn btn-outline btn-sm" id="set-crop-avatar" type="button">Crop Avatar</button>
        </div>
        <div class="grid grid-2">
          <div class="field"><label>Display Name</label><input class="input" id="set-name" value="${esc(state.profile.displayName)}"></div>
          <div class="field"><label>UPI ID</label><input class="input" id="set-upi" value="${esc(state.profile.upiId || '')}"></div>
        </div>
        <button class="btn btn-primary" id="set-save-profile" type="button">Save Profile</button>
      </div>

      <div class="card stack">
        <h3>Appearance Themes</h3>
        <div class="row">
          ${Object.entries(MOOD_THEMES).map(([k, v]) => `<button class="tab-btn ${state.themeMood === k ? 'active' : ''}" data-mood="${k}" type="button">${esc(v.name)}</button>`).join('')}
        </div>
        <div class="row">
          ${['SYSTEM', 'LIGHT', 'DARK'].map(m => `<button class="tab-btn ${state.themeDarkMode === m ? 'active' : ''}" data-dmode="${m}" type="button">${m}</button>`).join('')}
        </div>
      </div>

      <div class="card stack">
        <h3>PIN Vault Security &amp; Cloud Sync</h3>
        <div class="small muted">
          ${state.fbUser ? 'Cloud session active — changes sync automatically.' : 'Local vault active — changes queue safely and sync silently once reconnected.'}
        </div>
        <div class="row">
          <input class="input mono" id="set-new-pin" type="password" inputmode="numeric" maxlength="6" style="max-width:200px;" placeholder="New 4/6-digit PIN">
          <button class="btn btn-outline" id="set-change-pin" type="button">Update PIN</button>
          <button class="btn btn-outline" id="set-sync-account" type="button">Sync Account</button>
          <button class="btn btn-danger" id="set-signout" type="button">Sign Out</button>
        </div>
      </div>
    </div>`;
}

function wireSettingsView(container) {
  container.querySelector('#set-crop-avatar')?.addEventListener('click', () => {
    openImageCropperModal({
      title: 'Crop Profile Avatar', initialMode: 'CIRCLE', maxBytes: 85000,
      onSave: async ({ base64Only }) => {
        if (!requireLiveGoogleSync('update avatar')) return;
        await portalUpdateDoc(doc(db, 'users', activeUserUid()), { avatarData: base64Only, updatedAt: serverTimestamp() });
        showToast('Avatar updated');
      }
    });
  });
  container.querySelector('#set-save-profile')?.addEventListener('click', async () => {
    if (!requireLiveGoogleSync('save profile changes')) return;
    const displayName = container.querySelector('#set-name').value.trim().slice(0, 60);
    const upiId = container.querySelector('#set-upi').value.trim().slice(0, 80);
    if (!displayName) return;
    await portalUpdateDoc(doc(db, 'users', activeUserUid()), { displayName, upiId: upiId || null, updatedAt: serverTimestamp() });
    showToast('Profile saved');
  });
  container.querySelectorAll('[data-mood]').forEach(b => {
    b.onclick = () => { state.themeMood = b.dataset.mood; localStorage.setItem('tts_mood', state.themeMood); applyThemeTokens(); render(); };
  });
  container.querySelectorAll('[data-dmode]').forEach(b => {
    b.onclick = () => { state.themeDarkMode = b.dataset.dmode; localStorage.setItem('tts_dark_mode', state.themeDarkMode); applyThemeTokens(); render(); };
  });
  container.querySelector('#set-change-pin')?.addEventListener('click', async () => {
    if (!requireLiveGoogleSync('update PIN Vault')) return;
    try {
      const pair = await createPinHashPair(container.querySelector('#set-new-pin').value);
      await portalUpdateDoc(doc(db, 'users', activeUserUid()), { ...pair, pinResetRequired: false, updatedAt: serverTimestamp() });
      persistLocalPinVaultAccount({ ...state.profile, ...pair, pinResetRequired: false });
      container.querySelector('#set-new-pin').value = '';
      showToast('PIN Vault updated!');
    } catch (e) { showToast(e.message || String(e)); }
  });
  container.querySelector('#set-sync-account')?.addEventListener('click', () => {
    if (state.fbUser) {
      flushWebSyncOutbox().catch(() => {});
      startWorkspaceListeners();
      showToast('Cloud sync refreshed');
    } else {
      triggerGoogleSignInFlow(null);
    }
  });
  container.querySelector('#set-signout')?.addEventListener('click', () => {
    performPortalLogout();
  });
}

function performPortalLogout() {
  const uid = activeUserUid();
  if (uid) sessionStorage.removeItem(`tts_pin_unlocked_${uid}`);
  clearListeners(activeUnsubs);
  clearListeners(detailUnsubs);
  subscribedTripIds.clear();
  subscribedGroupIds.clear();
  subscribedThreadIds.clear();
  subscribedTicketIds.clear();
  state.pinSessionUser = null;
  state.pinVaultOnlySession = false;
  state.pinUnlocked = false;
  state.mobileNavOpen = false;
  state.openMenuId = null;
  state.isAdmin = false;
  if (state.fbUser) {
    signOut(auth).catch(() => {});
  } else {
    state.profile = null;
    render();
  }
  showToast('Signed out');
}

function renderAdminView() {
  if (!state.isAdmin) return `<div class="card"><h3>Super Admin access required.</h3></div>`;
  const cfg = state.publicConfig;

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Super Admin Control Panel</h2><div class="muted small">Feature flags, user directory, UPI approvals, deleted trip audit &amp; moderation</div></div>
        <button class="btn btn-outline btn-sm" id="adm-refresh" type="button">↻ Refresh All</button>
      </div>
      <div class="tab-bar">
        ${['USERS', 'TRIPS', 'PLANS', 'CONFIG', 'LOGS'].map(t => `<button class="tab-btn ${state.adminTab === t ? 'active' : ''}" data-admtab="${t}" type="button">${t}</button>`).join('')}
      </div>

      ${state.adminTab === 'USERS' ? `
        <div class="card stack">
          <h3>Registered Travelers (${state.adminUsers.length})</h3>
          ${state.adminUsers.map(u => `
            <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div>
                <b>${esc(u.displayName)}</b> <span class="pill">${esc(u.subscriptionTier || 'FREE')}</span> ${u.pinResetRequired ? '<span class="pill pill-warn">PIN RESET PENDING</span>' : ''}
                <div class="small muted mono">${esc(u.email || '')} • ${esc(u.phoneE164)}</div>
              </div>
              <div class="menu-anchor">
                <button class="btn btn-ghost btn-icon" data-admu-menu="${esc(u.id)}" type="button">⋮</button>
                ${state.openMenuId === `admu_${u.id}` ? `
                  <div class="menu-popover">
                    <button type="button" data-admu-pin="${esc(u.id)}">Force PIN Reset</button>
                    <button type="button" data-admu-pro="${esc(u.id)}">Grant Lifetime Pro</button>
                    <button type="button" data-admu-free="${esc(u.id)}">Revert to Free</button>
                    <button type="button" data-admu-ads="${esc(u.id)}">${u.adsDisabledOverride ? 'Re-enable Ads' : 'Disable Ads Override'}</button>
                  </div>` : ''}
              </div>
            </div>`).join('')}
        </div>` : ''}

      ${state.adminTab === 'TRIPS' ? `
        <div class="card stack">
          <h3>All Cloud Trips (${state.adminTrips.length})</h3>
          ${state.adminTrips.map(t => `
            <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div>
                <b>${esc(t.name)}</b> ${t.deleted ? '<span class="pill pill-danger">DELETED</span>' : ''}
                <div class="small muted">Creator: ${esc(t.creatorName)} • ${formatMoney(t.totalExpensePaise, t.currency)} • ${(t.memberUids || []).length} members</div>
              </div>
              <div class="menu-anchor">
                <button class="btn btn-ghost btn-icon" data-admt-menu="${esc(t.id)}" type="button">⋮</button>
                ${state.openMenuId === `admt_${t.id}` ? `
                  <div class="menu-popover">
                    <button type="button" data-admt-open="${esc(t.id)}">Open Trip Workspace</button>
                    <button type="button" data-admt-toggle="${esc(t.id)}">${t.archived ? 'Unarchive Trip' : 'Archive Trip'}</button>
                  </div>` : ''}
              </div>
            </div>`).join('')}
        </div>` : ''}

      ${state.adminTab === 'PLANS' ? `
        <div class="card stack">
          <h3>UPI Plan Upgrade Requests (${state.adminPlanRequests.length})</h3>
          ${state.adminPlanRequests.map(r => `
            <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div>
                <b>${esc(r.userDisplayName)}</b> • ${esc(r.planTitle)} (₹${r.amountInr})
                <div class="small muted mono">UTR: ${esc(r.utrReference)} • Status: ${esc(r.status)}</div>
              </div>
              ${r.status === 'PENDING' ? `
                <div class="row">
                  <button class="btn btn-primary btn-sm" data-adm-approve="${esc(r.id)}" type="button">Approve</button>
                  <button class="btn btn-danger btn-sm" data-adm-reject="${esc(r.id)}" type="button">Reject</button>
                </div>` : `<span class="pill">${esc(r.status)}</span>`}
            </div>`).join('') || '<div class="small muted">No pending requests.</div>'}
        </div>` : ''}

      ${state.adminTab === 'CONFIG' ? `
        <div class="card stack">
          <h3>Global App &amp; Feature Toggles</h3>
          <div class="grid grid-2">
            ${[
              ['webPortalEnabled', 'Web Module & Cloud Sync Portal'],
              ['tripCalendarEnabled', 'Trip Planner Calendar'],
              ['tripRouteMapEnabled', 'Travel Route Map (OSM + Photon)'],
              ['aiPlannerEnabled', 'AI Trip Assistant'],
              ['travelGroupsEnabled', 'Travel Groups'],
              ['discussionForumEnabled', 'Discussion Forum'],
              ['billingEnabled', 'Membership Billing'],
              ['adsEnabled', 'Display Ads']
            ].map(([k, label]) => `<label class="row" style="cursor:pointer;"><input type="checkbox" id="cfg-${k}" ${cfg[k] !== false ? 'checked' : ''}> <b>${label}</b></label>`).join('')}
          </div>
          <div class="small muted">When <b>Web Module &amp; Cloud Sync Portal</b> is off, only the Index &amp; Join pages stay active with direct Android APK download and app deep-links to conserve Firestore quota. Super Admin can always bypass and re-enable.</div>
          <div class="grid grid-2">
            <div class="field"><label>GitHub Pages Base URL</label><input class="input" id="cfg-ghurl" value="${esc(cfg.githubPagesBaseUrl)}"></div>
            <div class="field"><label>UPI Merchant VPA</label><input class="input" id="cfg-vpa" value="${esc(cfg.upiMerchantVpa || '')}"></div>
          </div>
          <button class="btn btn-primary" id="cfg-save-btn" type="button">Publish App Configuration</button>
        </div>` : ''}

      ${state.adminTab === 'LOGS' ? `
        <div class="card stack">
          <h3>Deletion Audit Logs (${state.adminDeletionLogs.length})</h3>
          ${state.adminDeletionLogs.map(l => `<div class="small" style="padding:8px 0;border-bottom:1px solid var(--border);"><b>${esc(l.tripName || l.tripId)}</b> — Reason: ${esc(l.deletionReason)}</div>`).join('') || '<div class="small muted">No deletions logged.</div>'}
        </div>` : ''}
    </div>`;
}

function wireAdminView(container) {
  container.querySelector('#adm-refresh')?.addEventListener('click', loadAdminCollections);
  container.querySelectorAll('[data-admtab]').forEach(b => { b.onclick = () => { state.adminTab = b.dataset.admtab; render(); }; });
  container.querySelectorAll('[data-admu-menu]').forEach(b => {
    b.onclick = e => { e.stopPropagation(); const k = `admu_${b.dataset.admuMenu}`; state.openMenuId = state.openMenuId === k ? null : k; render(); };
  });
  container.querySelectorAll('[data-admu-pin]').forEach(b => {
    b.onclick = async () => { await portalUpdateDoc(doc(db, 'users', b.dataset.admuPin), { pinResetRequired: true, updatedAt: serverTimestamp() }); state.openMenuId = null; showToast('PIN reset flagged'); loadAdminCollections(); };
  });
  container.querySelectorAll('[data-admu-pro]').forEach(b => {
    b.onclick = async () => { await portalUpdateDoc(doc(db, 'users', b.dataset.admuPro), { subscriptionTier: 'PRO_LIFETIME', subscriptionSource: 'ADMIN_GRANTED', updatedAt: serverTimestamp() }); state.openMenuId = null; showToast('Lifetime Pro granted'); loadAdminCollections(); };
  });
  container.querySelectorAll('[data-admu-free]').forEach(b => {
    b.onclick = async () => { await portalUpdateDoc(doc(db, 'users', b.dataset.admuFree), { subscriptionTier: 'FREE', subscriptionExpiresAtMillis: 0, subscriptionSource: 'NONE', updatedAt: serverTimestamp() }); state.openMenuId = null; showToast('Reverted to Free'); loadAdminCollections(); };
  });
  container.querySelectorAll('[data-admu-ads]').forEach(b => {
    b.onclick = async () => {
      const u = state.adminUsers.find(x => x.id === b.dataset.admuAds);
      await portalUpdateDoc(doc(db, 'users', u.id), { adsDisabledOverride: !u.adsDisabledOverride, updatedAt: serverTimestamp() });
      state.openMenuId = null; loadAdminCollections();
    };
  });
  container.querySelectorAll('[data-admt-menu]').forEach(b => {
    b.onclick = e => { e.stopPropagation(); const k = `admt_${b.dataset.admtMenu}`; state.openMenuId = state.openMenuId === k ? null : k; render(); };
  });
  container.querySelectorAll('[data-admt-open]').forEach(b => { b.onclick = () => { state.openMenuId = null; navigate(`#/trips/${b.dataset.admtOpen}`); }; });
  container.querySelectorAll('[data-admt-toggle]').forEach(b => {
    b.onclick = async () => {
      const t = state.adminTrips.find(x => x.id === b.dataset.admtToggle);
      await portalUpdateDoc(doc(db, 'trips', t.id), { archived: !t.archived, updatedAt: serverTimestamp() });
      state.openMenuId = null; loadAdminCollections();
    };
  });
  container.querySelectorAll('[data-adm-approve]').forEach(b => {
    b.onclick = async () => {
      const r = state.adminPlanRequests.find(x => x.id === b.dataset.admApprove);
      if (!r) return;
      const exp = r.durationDays > 0 ? Date.now() + r.durationDays * 86400000 : 0;
      await portalUpdateDoc(doc(db, 'planRequests', r.id), { status: 'APPROVED', reviewedByUid: activeUserUid(), updatedAt: serverTimestamp() });
      await portalUpdateDoc(doc(db, 'users', r.uid), {
        subscriptionTier: r.planId, subscriptionExpiresAtMillis: exp,
        subscriptionSource: 'UPI_MANUAL', subscriptionRef: r.utrReference, updatedAt: serverTimestamp()
      });
      showToast('Approved & upgraded user'); loadAdminCollections();
    };
  });
  container.querySelectorAll('[data-adm-reject]').forEach(b => {
    b.onclick = async () => {
      await portalUpdateDoc(doc(db, 'planRequests', b.dataset.admReject), { status: 'REJECTED', reviewedByUid: activeUserUid(), updatedAt: serverTimestamp() });
      loadAdminCollections();
    };
  });
  container.querySelector('#cfg-save-btn')?.addEventListener('click', async () => {
    const c = state.publicConfig;
    const payload = {
      githubPagesBaseUrl: container.querySelector('#cfg-ghurl').value.trim() || c.githubPagesBaseUrl,
      landingPageFileName: c.landingPageFileName || 'index.html',
      apkFileName: c.apkFileName || 'TravelTripSplits.apk',
      distributionMode: c.distributionMode || 'GITHUB_PAGES',
      upiMerchantVpa: container.querySelector('#cfg-vpa').value.trim() || null,
      upiMerchantName: c.upiMerchantName || 'TravelTripSplits',
      webPortalEnabled: container.querySelector('#cfg-webPortalEnabled').checked,
      tripCalendarEnabled: container.querySelector('#cfg-tripCalendarEnabled').checked,
      tripRouteMapEnabled: container.querySelector('#cfg-tripRouteMapEnabled').checked,
      aiPlannerEnabled: container.querySelector('#cfg-aiPlannerEnabled').checked,
      travelGroupsEnabled: container.querySelector('#cfg-travelGroupsEnabled').checked,
      discussionForumEnabled: container.querySelector('#cfg-discussionForumEnabled').checked,
      billingEnabled: container.querySelector('#cfg-billingEnabled').checked,
      adsEnabled: container.querySelector('#cfg-adsEnabled').checked,
      plans: c.plans,
      updatedAt: serverTimestamp()
    };
    try {
      await portalSetDoc(doc(db, 'config', 'appPublic'), payload, { merge: true });
      state.publicConfig = { ...state.publicConfig, ...payload };
      saveCachedPublicConfig(state.publicConfig);
      showToast(payload.webPortalEnabled ? 'Web Module ENABLED & config saved!' : 'Web Module PAUSED for non-admin users!');
    } catch (err) {
      showToast(formatPortalError(err, 'save app configuration'));
    }
  });
}

// ============================================================================
// 14. SHELL NAVIGATION & MASTER RENDERER
// ============================================================================
function getNavItems() {
  const c = state.publicConfig;
  const items = [
    { id: 'trips', icon: '✈️', label: 'Trips & Splits' },
    { id: 'dashboard', icon: '📊', label: 'Trip Dashboard' },
    { id: 'planned', icon: '🗓️', label: 'Planned Trips' }
  ];
  if (c.tripCalendarEnabled !== false || state.isAdmin) items.push({ id: 'calendar', icon: '📅', label: 'Trip Calendar' });
  if (c.tripRouteMapEnabled !== false || state.isAdmin) items.push({ id: 'routes', icon: '🧭', label: 'Route Map' });
  if (c.travelGroupsEnabled !== false || state.isAdmin) items.push({ id: 'groups', icon: '👥', label: 'Travel Groups' });
  if (c.discussionForumEnabled !== false || state.isAdmin) items.push({ id: 'discussions', icon: '💬', label: 'Discussions' });
  items.push(
    { id: 'passport', icon: '🗺️', label: 'Travel Passport' },
    { id: 'travelers', icon: '📇', label: 'Master Travelers' }
  );
  if (c.billingEnabled !== false) items.push({ id: 'plans', icon: '⭐', label: 'Pro Plans' });
  items.push(
    { id: 'support', icon: '🛟', label: 'Help & Support' },
    { id: 'settings', icon: '⚙️', label: 'Settings' }
  );
  if (state.isAdmin) items.push({ id: 'admin', icon: '🛡️', label: 'Super Admin' });
  return items;
}

function renderWebPortalPausedScreen(root) {
  const code = String(state.pendingInviteCode || '').trim().toUpperCase();
  const deepLink = code ? `traveltripsplits://join?code=${encodeURIComponent(code)}` : 'traveltripsplits://join';
  root.innerHTML = `
    <div class="auth-screen">
      <div class="card auth-card stack" style="text-align:center;max-width:480px;">
        <div class="brand-badge" style="margin:0 auto 4px;width:54px;height:54px;font-size:20px;">TTS</div>
        <h2 style="margin:0;">Web Portal Paused</h2>
        <p class="muted small" style="margin:0;">
          To conserve cloud sync quota, the full Web Portal is temporarily disabled. Use the Android app to view trips, add expenses, and join with your invite code${code ? ` (<b>${esc(code)}</b>)` : ''}.
        </p>
        <button class="btn btn-primary" id="paused-apk-btn" type="button">Download Latest Android APK</button>
        <a class="btn btn-ghost" href="${deepLink}" style="text-decoration:none;">Open Installed Android App</a>
        <a class="btn btn-ghost" href="${code ? './index.html?code=' + encodeURIComponent(code) : './index.html'}" style="text-decoration:none;">Back to Landing &amp; Join Page</a>
        <button class="btn btn-danger btn-sm" id="paused-logout-btn" type="button">Logout / Switch Account</button>
      </div>
    </div>`;
  root.querySelector('#paused-apk-btn')?.addEventListener('click', (e) => triggerDirectApkDownload(e.currentTarget));
  root.querySelector('#paused-logout-btn')?.addEventListener('click', () => performPortalLogout());
}

function render() {
  applyThemeTokens();
  const activeUid = activeUserUid();
  if (!state.authReady || !activeUid || !state.profile || state.profile.pinResetRequired || !state.pinUnlocked) {
    renderAuthOrGate();
    return;
  }
  if (isWebPortalDisabledForUser()) {
    renderWebPortalPausedScreen(document.getElementById('tts-root'));
    return;
  }

  const navItems = getNavItems();
  const page = state.route.page;
  const pageTitle = navItems.find(n => n.id === page)?.label || (page === 'join' ? 'Join Trip' : 'TravelTripSplits');

  let viewHtml = '';
  if (page === 'join') viewHtml = renderJoinView();
  else if (page === 'dashboard') viewHtml = renderTripDashboardView();
  else if (page === 'groups') viewHtml = renderGroupsView();
  else if (page === 'discussions') viewHtml = renderDiscussionsView();
  else if (page === 'planned') viewHtml = renderPlannedView();
  else if (page === 'calendar') viewHtml = renderCalendarView();
  else if (page === 'routes') viewHtml = renderRoutesView();
  else if (page === 'passport') viewHtml = renderPassportView();
  else if (page === 'travelers') viewHtml = renderMasterTravelersView();
  else if (page === 'plans') viewHtml = renderPlansView();
  else if (page === 'support') viewHtml = renderSupportView();
  else if (page === 'settings') viewHtml = renderSettingsView();
  else if (page === 'admin') viewHtml = renderAdminView();
  else viewHtml = renderTripsView();

  const root = document.getElementById('tts-root');
  root.innerHTML = `
    <div class="app-shell">
      <aside class="nav-rail ${state.mobileNavOpen ? 'open' : ''}">
        <a class="brand-header" href="./index.html">
          <div class="brand-badge">TTS</div>
          <div>
            <div style="font-family:var(--display);font-weight:800;font-size:16px;">TravelTripSplits</div>
            <div class="small muted">Web Portal</div>
          </div>
        </a>
        ${navItems.map(n => `
          <button class="nav-item ${page === n.id ? 'active' : ''}" data-nav="${n.id}" type="button">
            <span>${n.icon}</span><span>${n.label}</span>
          </button>
        `).join('')}
        <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border);display:flex;flex-direction:column;gap:4px;">
          <div class="small muted" style="padding:4px 8px;">${esc(state.profile.displayName)}</div>
          <a class="nav-item" href="./index.html" style="text-decoration:none;">🏠 Landing Page</a>
          <button class="nav-item" id="btn-rail-logout" type="button" style="color:var(--danger);">🚪 Logout</button>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar">
          <div class="topbar-left">
            <button class="btn btn-ghost btn-icon mobile-menu-btn" id="btn-mobile-menu" type="button" aria-label="Menu">☰</button>
            <div class="topbar-title">${esc(pageTitle)}</div>
          </div>
          <div class="topbar-actions">
            ${(state.publicConfig.aiPlannerEnabled !== false || state.isAdmin) ? `<button class="btn btn-ghost btn-icon btn-sm" id="btn-ai-planner" type="button" title="AI Trip Planner" aria-label="AI Trip Planner">✨</button>` : ''}
            <button class="btn btn-ghost btn-sm" id="btn-refresh-sync" type="button" title="${state.lastSyncedAt ? 'Last synced ' + new Date(state.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Refresh cloud sync'}"><span class="${state.syncStatus === 'syncing' ? 'spin-sync' : ''}">↻</span> Sync</button>
            <button class="btn btn-sm g-sync-btn" id="btn-google-sync" type="button" title="${esc((state.fbUser?.email || state.profile?.email || 'Link Google email') + ' • Full email sync')}"><span class="g-badge">G</span> Google Sync</button>
            <button class="btn btn-ghost btn-sm" id="btn-lock-vault" type="button">🔒 Lock PIN</button>
            <button class="btn btn-danger btn-sm" id="btn-topbar-logout" type="button">Logout</button>
          </div>
        </header>
        <main class="content-area" id="tts-main-view">${viewHtml}</main>
      </div>

      <nav class="bottom-nav">
        ${[
          { id: 'trips', icon: '✈️', label: 'Trips' },
          { id: 'calendar', icon: '📅', label: 'Calendar' },
          { id: 'routes', icon: '🧭', label: 'Routes' },
          { id: 'passport', icon: '🗺️', label: 'Map' },
          { id: 'settings', icon: '⚙️', label: 'Settings' }
        ].map(b => `<button class="bottom-nav-btn ${page === b.id ? 'active' : ''}" data-nav="${b.id}" type="button"><span>${b.icon}</span><span>${b.label}</span></button>`).join('')}
      </nav>
    </div>`;

  root.querySelectorAll('[data-nav]').forEach(b => { b.onclick = () => navigate(`#/${b.dataset.nav}`); });
  root.querySelector('#btn-mobile-menu')?.addEventListener('click', () => { state.mobileNavOpen = !state.mobileNavOpen; render(); });
  root.querySelector('#btn-ai-planner')?.addEventListener('click', () => {
    state.focusNewPlanPrompt = true;
    navigate('#/planned');
  });
  root.querySelector('#btn-refresh-sync')?.addEventListener('click', () => {
    if (!state.fbUser) {
      const cur = auth.currentUser;
      if (cur) {
        cur.getIdToken(false).then(() => runFullWorkspaceReconciliation(false)).catch(() => {});
        return;
      }
      showToast('Tap Google Sync to refresh with your email.');
      return;
    }
    runFullWorkspaceReconciliation(false);
  });
  root.querySelector('#btn-google-sync')?.addEventListener('click', () => {
    handleGoogleSyncClick();
  });
  root.querySelector('#btn-lock-vault')?.addEventListener('click', () => {
    state.pinUnlocked = false;
    if (activeUid) sessionStorage.removeItem(`tts_pin_unlocked_${activeUid}`);
    render();
  });
  root.querySelector('#btn-topbar-logout')?.addEventListener('click', () => performPortalLogout());
  root.querySelector('#btn-rail-logout')?.addEventListener('click', () => performPortalLogout());

  const mainEl = root.querySelector('#tts-main-view');
  if (page === 'join') wireJoinView(mainEl);
  else if (page === 'dashboard') wireTripDashboardView(mainEl);
  else if (page === 'groups') wireGroupsView(mainEl);
  else if (page === 'discussions') wireDiscussionsView(mainEl);
  else if (page === 'planned') wirePlannedView(mainEl);
  else if (page === 'calendar') wireCalendarView(mainEl);
  else if (page === 'routes') wireRoutesView(mainEl);
  else if (page === 'passport') wirePassportView(mainEl);
  else if (page === 'travelers') wireMasterTravelersView(mainEl);
  else if (page === 'plans') wirePlansView(mainEl);
  else if (page === 'support') wireSupportView(mainEl);
  else if (page === 'settings') wireSettingsView(mainEl);
  else if (page === 'admin') wireAdminView(mainEl);
  else wireTripsView(mainEl);
}

// ============================================================================
// 15. INITIALIZATION & GLOBAL LISTENERS
// ============================================================================
injectGlobalStyles();
applyThemeTokens();

window.addEventListener('click', () => {
  if (state.openMenuId) { state.openMenuId = null; render(); }
});
window.addEventListener('hashchange', () => {
  state.route = parseHashRoute();
  render();
});
window.addEventListener('unhandledrejection', e => {
  if (e?.reason?.message === 'GOOGLE_VERIFY_REQUIRED') e.preventDefault();
});

getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, user => loadUserAndSync(user));

let lastSilentSyncAt = 0;
async function triggerSilentBackgroundSync() {
  if (!state.fbUser || !state.pinUnlocked || isWebQuotaCoolingDown() || isWebPortalDisabledForUser() || (Date.now() - lastSilentSyncAt) < SYNC_TTL_MS) return;
  lastSilentSyncAt = Date.now();
  try {
    await flushWebSyncOutbox();
    if (state.selectedTripId && !state.trips.find(t => t.id === state.selectedTripId)?.deleted && !isWebQuotaCoolingDown()) {
      await syncSingleTripNow(state.selectedTripId, true);
    }
  } catch (_) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') triggerSilentBackgroundSync();
});
window.addEventListener('online', () => {
  triggerSilentBackgroundSync();
});
