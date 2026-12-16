/**
 * TravelTripSplits — Unified Multi-Module Web Portal Script
 * Target Hosting: https://traveltripsplits.github.io/TTS/
 */

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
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
const GITHUB_RELEASES_LATEST = 'https://github.com/traveltripsplits/TTS/releases/latest';

const fbApp = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(fbApp);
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
      --shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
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
      background: var(--bg);
      color: var(--text);
      line-height: 1.5;
      min-height: 100vh;
    }
    h1, h2, h3, h4 { font-family: var(--display); margin: 0; }
    .mono { font-family: var(--mono); }
    .muted { color: var(--text-muted); }
    .small { font-size: 12.5px; }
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
    .banner-img { width: 100%; height: 145px; object-fit: cover; border-radius: 13px; border: 1px solid var(--border); }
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
    .print-collage-only { display: none; }
    @media print {
      body * { visibility: hidden !important; }
      #tts-print-collage, #tts-print-collage * { visibility: visible !important; }
      #tts-print-collage {
        display: block !important;
        position: absolute; left: 0; top: 0; width: 100%;
        background: #ffffff !important; color: #0f172a !important; padding: 18px;
      }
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
  modalHtml: '',
  modalType: null,
  themeMood: localStorage.getItem('tts_mood') || 'emerald',
  themeDarkMode: localStorage.getItem('tts_dark_mode') || 'SYSTEM', // LIGHT | DARK | SYSTEM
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
    plans: [
      { id: 'PRO_1M', title: '1 Month Pro', durationDays: 30, priceInr: 99, badge: 'Starter', description: 'Ad-free 30 days', enabled: true },
      { id: 'PRO_6M', title: '6 Months Pro', durationDays: 180, priceInr: 299, badge: 'Save 50%', description: 'Ad-free 180 days', enabled: true },
      { id: 'PRO_1Y', title: '1 Year Pro', durationDays: 365, priceInr: 399, badge: 'Best Value', description: 'Ad-free 365 days', enabled: true },
      { id: 'PRO_LIFETIME', title: 'Lifetime Pro', durationDays: 0, priceInr: 599, badge: 'Lifetime', description: 'Ad-free forever', enabled: true }
    ]
  },
  trips: [],
  tripsFilter: 'ACTIVE', // ACTIVE | ARCHIVED
  tripsSearch: '',
  selectedTripId: null,
  tripTab: 'OVERVIEW', // OVERVIEW | EXPENSES | BALANCES | TRAVELERS | CHECKLIST | FORUM | REVIEWS
  tripTravelers: {},
  tripExpenses: {},
  tripSettlements: {},
  tripChecklists: {},
  tripComments: {},
  tripReviews: {},
  tripCalendarPlaces: {},
  tripRouteStops: {},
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

// Balance & Settlement Calculator matching Android Trip/Group splits
function computeTripBalances(travelers, expenses, settlements) {
  const netByPhone = {};
  const nameByPhone = {};
  const upiByPhone = {};

  (travelers || []).forEach(t => {
    const ph = t.phoneE164 || t.id;
    netByPhone[ph] = netByPhone[ph] || 0;
    nameByPhone[ph] = t.name || ph;
    if (t.upiId) upiByPhone[ph] = t.upiId;
  });

  (expenses || []).filter(e => !e.deleted).forEach(e => {
    const payer = e.paidByPhone || e.paidByName || 'UNKNOWN';
    netByPhone[payer] = (netByPhone[payer] || 0) + Number(e.amountPaise || 0);
    if (!nameByPhone[payer]) nameByPhone[payer] = e.paidByName || payer;
    const shares = e.sharesMap || {};
    Object.entries(shares).forEach(([memberKey, sharePaise]) => {
      netByPhone[memberKey] = (netByPhone[memberKey] || 0) - Number(sharePaise || 0);
      if (!nameByPhone[memberKey]) nameByPhone[memberKey] = memberKey;
    });
  });

  (settlements || []).filter(s => !s.deleted).forEach(s => {
    const from = s.fromPhone;
    const to = s.toPhone;
    const amt = Number(s.amountPaise || 0);
    netByPhone[from] = (netByPhone[from] || 0) + amt;
    netByPhone[to] = (netByPhone[to] || 0) - amt;
    if (!nameByPhone[from]) nameByPhone[from] = s.fromName || from;
    if (!nameByPhone[to]) nameByPhone[to] = s.toName || to;
  });

  const debtors = [];
  const creditors = [];
  Object.entries(netByPhone).forEach(([phone, net]) => {
    if (net < -1) debtors.push({ phone, name: nameByPhone[phone] || phone, amount: -net });
    else if (net > 1) creditors.push({ phone, name: nameByPhone[phone] || phone, amount: net, upiId: upiByPhone[phone] || '' });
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

  return { netByPhone, nameByPhone, suggestions };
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
  state.fbUser = user;
  if (!user) {
    state.profile = null;
    state.isAdmin = false;
    state.pinUnlocked = false;
    state.authReady = true;
    render();
    return;
  }

  try {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      state.profile = { id: snap.id, ...snap.data() };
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

    // Listen to live user profile updates
    activeUnsubs.push(onSnapshot(userRef, s => {
      if (s.exists()) {
        state.profile = { id: s.id, ...s.data() };
        if (state.profile.pinResetRequired) state.pinUnlocked = false;
        render();
      }
    }));

    // Listen to public config feature toggles
    activeUnsubs.push(onSnapshot(doc(db, 'config', 'appPublic'), s => {
      if (s.exists()) {
        state.publicConfig = { ...state.publicConfig, ...s.data() };
        render();
      }
    }, () => {}));

    if (state.profile && state.pinUnlocked) {
      startWorkspaceListeners();
    }
  } catch (err) {
    showToast('Cloud sync error: ' + (err.message || err));
  } finally {
    state.authReady = true;
    render();
  }
}

function startWorkspaceListeners() {
  clearListeners(detailUnsubs);
  const uid = state.fbUser.uid;
  const emailLower = (state.fbUser.email || '').toLowerCase();

  // Trips by memberUids
  const mergeTripSnap = (snap) => {
    const map = new Map(state.trips.map(t => [t.id, t]));
    snap.docs.forEach(d => map.set(d.id, { id: d.id, ...d.data() }));
    state.trips = Array.from(map.values()).sort((a, b) => (b.startDateMillis || 0) - (a.startDateMillis || 0));
    if (!state.selectedTripId && state.trips.length) {
      const firstActive = state.trips.find(t => !t.deleted);
      if (firstActive) state.selectedTripId = firstActive.id;
    }
    render();
  };

  detailUnsubs.push(onSnapshot(query(collection(db, 'trips'), where('memberUids', 'array-contains', uid)), mergeTripSnap, () => {}));
  if (emailLower) {
    detailUnsubs.push(onSnapshot(query(collection(db, 'trips'), where('memberEmails', 'array-contains', emailLower)), mergeTripSnap, () => {}));
  }

  // Travel Groups
  detailUnsubs.push(onSnapshot(query(collection(db, 'travelGroups'), where('memberUids', 'array-contains', uid)), s => {
    state.travelGroups = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(g => !g.deleted);
    if (!state.selectedGroupId && state.travelGroups.length) state.selectedGroupId = state.travelGroups[0].id;
    render();
  }, () => {}));

  // Discussions
  detailUnsubs.push(onSnapshot(query(collection(db, 'discussions'), where('participantUids', 'array-contains', uid)), s => {
    state.discussions = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(t => !t.deleted)
      .sort((a, b) => (b.lastMessageAtMillis || 0) - (a.lastMessageAtMillis || 0));
    if (!state.selectedThreadId && state.discussions.length) state.selectedThreadId = state.discussions[0].id;
    render();
  }, () => {}));

  // Planned Trips
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'plannedTrips'), s => {
    state.plannedTrips = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !p.deleted)
      .sort((a, b) => (a.plannedStartDateMillis || 0) - (b.plannedStartDateMillis || 0));
    render();
  }, () => {}));

  // User Calendar Places & Route Stops
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'calendarPlaces'), s => {
    state.userCalendarPlaces = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !p.deleted);
    render();
  }, () => {}));

  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'plannedRoutes'), s => {
    state.userRouteStops = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => !p.deleted)
      .sort((a, b) => (a.dayNumber - b.dayNumber) || (a.orderIndex - b.orderIndex));
    render();
  }, () => {}));

  // Travel Passport Maps & Stamp Notes
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'travelMap'), s => {
    state.travelMapEntries = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(e => !e.deleted && !e.dismissed);
    render();
  }, () => {}));

  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'stampNotes'), s => {
    const notes = {};
    s.docs.forEach(d => { notes[d.id] = { id: d.id, ...d.data() }; });
    state.stampNotes = notes;
    render();
  }, () => {}));

  // Master Travelers
  detailUnsubs.push(onSnapshot(collection(db, 'users', uid, 'masterTravelers'), s => {
    state.masterTravelers = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(m => !m.deleted);
    render();
  }, () => {}));

  // Plan Requests & Support Tickets
  detailUnsubs.push(onSnapshot(query(collection(db, 'planRequests'), where('uid', '==', uid)), s => {
    state.planRequests = s.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  }, () => {}));

  detailUnsubs.push(onSnapshot(
    state.isAdmin ? collection(db, 'supportTickets') : query(collection(db, 'supportTickets'), where('uid', '==', uid)),
    s => {
      state.supportTickets = s.docs.map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (b.lastMessageAtMillis || 0) - (a.lastMessageAtMillis || 0));
      render();
    },
    () => {}
  ));

  if (state.isAdmin) {
    loadAdminCollections();
  }
}

const subscribedTripIds = new Set();
function ensureTripSubcollections(tripId) {
  if (!tripId || subscribedTripIds.has(tripId)) return;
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
      render();
    }, () => {}));
  });
}

const subscribedGroupIds = new Set();
function ensureGroupSubcollections(groupId) {
  if (!groupId || subscribedGroupIds.has(groupId)) return;
  subscribedGroupIds.add(groupId);
  ['members', 'checklists', 'polls'].forEach((sub) => {
    const key = sub === 'members' ? 'groupMembers' : sub === 'checklists' ? 'groupChecklists' : 'groupPolls';
    detailUnsubs.push(onSnapshot(collection(db, 'travelGroups', groupId, sub), s => {
      state[key][groupId] = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(x => !x.deleted);
      render();
    }, () => {}));
  });
}

const subscribedThreadIds = new Set();
function ensureDiscussionMessages(threadId) {
  if (!threadId || subscribedThreadIds.has(threadId)) return;
  subscribedThreadIds.add(threadId);
  detailUnsubs.push(onSnapshot(collection(db, 'discussions', threadId, 'messages'), s => {
    state.discussionMessages[threadId] = s.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => ((a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
    render();
  }, () => {}));
}

const subscribedTicketIds = new Set();
function ensureTicketMessages(ticketId) {
  if (!ticketId || subscribedTicketIds.has(ticketId)) return;
  subscribedTicketIds.add(ticketId);
  detailUnsubs.push(onSnapshot(collection(db, 'supportTickets', ticketId, 'messages'), s => {
    state.ticketMessages[ticketId] = s.docs.map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => ((a.createdAt?.toMillis?.() || 0) - (b.createdAt?.toMillis?.() || 0)));
    render();
  }, () => {}));
}

async function loadAdminCollections() {
  if (!state.isAdmin) return;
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
    showToast('Admin sync warning: ' + (err.message || err));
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

  if (!state.fbUser) {
    root.innerHTML = `
      <div class="auth-screen">
        <div class="card auth-card stack">
          <div class="row">
            <div class="brand-badge">TTS</div>
            <div>
              <h2>TravelTripSplits Portal</h2>
              <div class="muted small">Live Cloud Sync • Google Sign-In + PIN Vault</div>
            </div>
          </div>
          ${state.pendingInviteCode ? `<div class="pill">Invite Code Detected: <span class="mono">${esc(state.pendingInviteCode)}</span></div>` : ''}
          <p class="muted" style="margin:0;">
            Sign in with your Google account to access all trips, expense splits, calendars, OpenStreetMap routes, official Travel Passport maps, discussions, and admin controls.
          </p>
          <button class="btn btn-primary" id="portal-google-login-btn" type="button">Continue with Google</button>
          <div id="portal-auth-err" class="small" style="color:var(--danger);display:none;"></div>
          <div class="between small muted" style="border-top:1px solid var(--border);padding-top:12px;">
            <a href="./index.html" style="color:var(--primary);font-weight:700;text-decoration:none;">Back to Landing Page</a>
            <a href="${GITHUB_RELEASES_LATEST}" target="_blank" rel="noopener" style="color:var(--primary);font-weight:700;text-decoration:none;">Get Android APK</a>
          </div>
        </div>
      </div>`;
    document.getElementById('portal-google-login-btn').onclick = async () => {
      const provider = new GoogleAuthProvider();
      const errBox = document.getElementById('portal-auth-err');
      try {
        await signInWithPopup(auth, provider);
      } catch (err) {
        if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-environment')) {
          await signInWithRedirect(auth, provider);
          return;
        }
        errBox.style.display = 'block';
        errBox.textContent = err?.code === 'auth/unauthorized-domain'
          ? 'Authorize this domain in Firebase Console -> Authentication -> Settings -> Authorized domains.'
          : (err?.message || 'Sign-in failed.');
      }
    };
    return;
  }

  // User signed in but no profile yet -> Onboarding (E.164 phone + PIN setup)
  if (!state.profile) {
    root.innerHTML = `
      <div class="auth-screen">
        <div class="card auth-card stack">
          <h2>Complete Traveler Profile</h2>
          <p class="muted small" style="margin:0;">Signed in as <b>${esc(state.fbUser.email || state.fbUser.uid)}</b>. Link your mobile number and create a 4 or 6-digit PIN Vault matching your Android app.</p>
          <div class="field">
            <label>Display Name *</label>
            <input class="input" id="ob-name" value="${esc(state.fbUser.displayName || '')}" maxlength="60">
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
        const uid = state.fbUser.uid;
        const phoneKey = phoneKeyFor(phoneE164);
        const emailLower = (state.fbUser.email || '').trim().toLowerCase();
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
      sessionStorage.removeItem(`tts_pin_unlocked_${state.fbUser.uid}`);
      signOut(auth);
    };
    const pinInput = document.getElementById('pin-gate-input');
    const submitPin = async () => {
      const errBox = document.getElementById('pin-err');
      const raw = pinInput.value.trim();
      try {
        if (isReset) {
          const { pinHash, pinSalt, pinLength } = await createPinHashPair(raw);
          await updateDoc(doc(db, 'users', state.fbUser.uid), {
            pinHash, pinSalt, pinLength, pinResetRequired: false, updatedAt: serverTimestamp()
          });
          state.pinUnlocked = true;
          sessionStorage.setItem(`tts_pin_unlocked_${state.fbUser.uid}`, '1');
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
        sessionStorage.setItem(`tts_pin_unlocked_${state.fbUser.uid}`, '1');
        startWorkspaceListeners();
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
    btn.disabled = true;
    try {
      const invSnap = await getDoc(doc(db, 'invitations', code));
      if (!invSnap.exists()) throw new Error(`Invitation code ${code} not found.`);
      const inv = invSnap.data();
      if (inv.active === false) throw new Error('Invitation code has expired.');
      const tripId = inv.tripId;
      const emailLower = (state.fbUser.email || '').toLowerCase();
      const tripPatch = {
        memberUids: arrayUnion(state.fbUser.uid),
        memberPhones: arrayUnion(phoneE164),
        updatedAt: serverTimestamp()
      };
      if (emailLower) tripPatch.memberEmails = arrayUnion(emailLower);
      await updateDoc(doc(db, 'trips', tripId), tripPatch);
      const trvRef = doc(db, 'trips', tripId, 'travelers', `trv_${state.fbUser.uid}`);
      const trvSnap = await getDoc(trvRef);
      if (trvSnap.exists()) {
        await updateDoc(trvRef, { name: displayName, phoneE164, email: emailLower || null, linkedUid: state.fbUser.uid, updatedAt: serverTimestamp() });
      } else {
        await setDoc(trvRef, {
          name: displayName, phoneE164, email: emailLower || null, linkedUid: state.fbUser.uid,
          role: inv.creatorUid === state.fbUser.uid ? 'OWNER' : 'MEMBER',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
      }
      state.pendingInviteCode = '';
      state.selectedTripId = tripId;
      showToast(`Joined "${inv.tripName}"!`);
      navigate(`#/trips/${tripId}`);
    } catch (e) {
      fb.style.color = 'var(--danger)';
      fb.textContent = e.message || String(e);
    } finally {
      btn.disabled = false;
    }
  };
}

// ============================================================================
// 9. TRIPS DASHBOARD, EXPENSE SPLITS, FORUM, REVIEWS & PDF COLLAGE
// ============================================================================
function renderTripsView() {
  const tripIdParam = state.route.param;
  if (tripIdParam) {
    return renderTripDetailView(tripIdParam);
  }
  const visibleTrips = state.trips.filter(t => !t.deleted).filter(t => {
    const matchesArchived = state.tripsFilter === 'ARCHIVED' ? !!t.archived : !t.archived;
    const q = state.tripsSearch.trim().toLowerCase();
    const matchesSearch = !q || (t.name || '').toLowerCase().includes(q) || (t.destination || '').toLowerCase().includes(q) || (t.inviteCode || '').toLowerCase().includes(q);
    return matchesArchived && matchesSearch;
  });

  const totalSpend = visibleTrips.reduce((sum, t) => sum + Number(t.totalExpensePaise || 0), 0);

  return `
    <div class="stack">
      <div class="between">
        <div>
          <h2>Your Trips</h2>
          <div class="muted small">${visibleTrips.length} trips • Combined spend ${formatMoney(totalSpend)}</div>
        </div>
        <div class="row">
          <button class="btn btn-outline" id="btn-join-by-code" type="button">Join by Code</button>
          <button class="btn btn-primary" id="btn-new-trip" type="button">+ New Trip</button>
        </div>
      </div>

      <div class="between">
        <div class="row">
          <button class="tab-btn ${state.tripsFilter === 'ACTIVE' ? 'active' : ''}" data-tfilter="ACTIVE" type="button">Active Trips</button>
          <button class="tab-btn ${state.tripsFilter === 'ARCHIVED' ? 'active' : ''}" data-tfilter="ARCHIVED" type="button">Archived Trips</button>
        </div>
        <input class="input" id="trips-search-input" style="max-width:260px;" placeholder="Search trip, place, or code..." value="${esc(state.tripsSearch)}">
      </div>

      ${visibleTrips.length === 0 ? `
        <div class="card" style="text-align:center;padding:34px;">
          <h3>No ${state.tripsFilter === 'ARCHIVED' ? 'archived' : 'active'} trips yet</h3>
          <p class="muted">Create your first trip or claim an invite code from your friends.</p>
          <button class="btn btn-primary" id="btn-empty-new-trip" type="button">+ Create Trip</button>
        </div>
      ` : `
        <div class="grid grid-3">
          ${visibleTrips.map(t => {
            const accent = colorForTrip(t.id);
            const coverUrl = t.coverImageData ? `data:image/jpeg;base64,${t.coverImageData}` : '';
            const budget = Number(t.budgetPaise || 0);
            const spent = Number(t.totalExpensePaise || 0);
            const pct = budget > 0 ? Math.min(100, Math.round((spent / budget) * 100)) : 0;
            return `
              <div class="trip-card" style="--trip-accent:${accent};" data-open-trip="${esc(t.id)}">
                ${coverUrl ? `<img class="banner-img" src="${coverUrl}" alt="${esc(t.name)} cover">` : ''}
                <div class="between">
                  <span class="pill" style="background:${accent}22;color:${accent};">${esc(t.currency || 'INR')}</span>
                  <span class="mono small muted">${esc(t.inviteCode || '')}</span>
                </div>
                <div>
                  <h3 style="font-size:17px;">${esc(t.name)}</h3>
                  <div class="small muted">${esc(t.destination || 'Destination flexible')} • ${formatDate(t.startDateMillis)}</div>
                </div>
                <div class="between" style="border-top:1px solid var(--border);padding-top:10px;">
                  <div>
                    <div class="small muted">Total Spend</div>
                    <div class="mono" style="font-weight:800;font-size:17px;color:${accent};">${formatMoney(spent, t.currency)}</div>
                  </div>
                  <div style="text-align:right;">
                    <div class="small muted">${(t.memberUids || []).length} travelers</div>
                    ${budget > 0 ? `<div class="small">${pct}% of ${formatMoney(budget, t.currency)}</div>` : ''}
                  </div>
                </div>
              </div>`;
          }).join('')}
        </div>
      `}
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
  const searchIn = container.querySelector('#trips-search-input');
  if (searchIn) searchIn.oninput = e => { state.tripsSearch = e.target.value; render(); };

  container.querySelectorAll('[data-open-trip]').forEach(card => {
    card.onclick = () => {
      state.selectedTripId = card.dataset.openTrip;
      state.tripTab = 'OVERVIEW';
      navigate(`#/trips/${card.dataset.openTrip}`);
    };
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
        const uid = state.fbUser.uid;
        const emailLower = (state.fbUser.email || '').toLowerCase();

        await setDoc(doc(db, 'trips', tripId), {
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
        await setDoc(doc(db, 'invitations', inviteCode), {
          inviteCode, tripId, tripName: name.slice(0, 100), destination: dest || null,
          creatorUid: uid, creatorPhone: state.profile.phoneE164, creatorName: state.profile.displayName,
          publicJoin, invitedEmails: [], active: true,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'trips', tripId, 'travelers', `trv_${uid}`), {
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
  const routeStops = (state.tripRouteStops[tripId] || []).filter(s => !s.deleted);
  const { netByPhone, suggestions } = computeTripBalances(travelers, expenses, settlements);
  const totalSpend = expenses.reduce((s, e) => s + Number(e.amountPaise || 0), 0);
  const perHead = travelers.length ? Math.round(totalSpend / travelers.length) : totalSpend;
  const myNet = netByPhone[state.profile.phoneE164] || 0;
  const isStrictMember = (trip.memberUids || []).includes(state.fbUser.uid);
  const isCreator = trip.creatorUid === state.fbUser.uid || state.isAdmin;
  const coverUrl = trip.coverImageData ? `data:image/jpeg;base64,${trip.coverImageData}` : '';

  const tabs = ['OVERVIEW', 'EXPENSES', 'BALANCES', 'TRAVELERS', 'CHECKLIST'];
  if (!tabs.includes(state.tripTab)) state.tripTab = 'OVERVIEW';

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
          const isMine = c.authorUid === state.fbUser.uid;
          if (c.deleted) return `<div class="small muted" style="font-style:italic;">Message removed by ${esc(c.authorName)}</div>`;
          const reactions = Object.entries(c.reactionsMap || {}).filter(([, uids]) => Array.isArray(uids) && uids.length);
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
              ${reactions.length ? '' : ''}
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
          <div class="small muted">${reviews.length} member review(s) • Collated automatically into exported PDF collage</div>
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

  // Printable 1-page Travel Highlights & Reviews Collage
  const categoryTotals = {};
  expenses.forEach(e => { categoryTotals[e.category || 'Other'] = (categoryTotals[e.category || 'Other'] || 0) + Number(e.amountPaise || 0); });
  const topSpends = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const visitedPlaces = [...(state.tripCalendarPlaces[tripId] || []).filter(p => !p.deleted), ...routeStops];

  const printCollageHtml = `
    <div id="tts-print-collage" class="print-collage-only">
      <div style="border:3px solid ${accent};border-radius:18px;padding:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px dashed #cbd5e1;padding-bottom:12px;">
          <div>
            <div style="font-size:11px;font-weight:800;color:${accent};text-transform:uppercase;">TravelTripSplits Highlights Collage</div>
            <h1 style="font-size:26px;margin:2px 0;">${esc(trip.name)}</h1>
            <div style="font-size:13px;color:#475569;">${esc(trip.destination || '')} • ${formatDate(trip.startDateMillis)} – ${formatDate(trip.endDateMillis)}</div>
          </div>
          <div style="text-align:right;">
            <div style="background:${accent};color:#fff;padding:6px 12px;border-radius:999px;font-weight:800;font-size:12px;">${trip.archived ? 'COMPLETED' : 'ACTIVE SPLIT'}</div>
            <div style="font-size:20px;font-weight:800;margin-top:6px;">${formatMoney(totalSpend, trip.currency)}</div>
          </div>
        </div>
        ${coverUrl ? `<img src="${coverUrl}" style="width:100%;max-height:190px;object-fit:cover;border-radius:12px;margin:14px 0;">` : ''}
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:12px;">
          <div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #cbd5e1;">
            <h4 style="margin-bottom:6px;">Top Spend Categories</h4>
            ${topSpends.map(([cat, amt]) => `<div style="display:flex;justify-content:space-between;font-size:13px;margin:3px 0;"><span>${esc(cat)}</span><b>${formatMoney(amt, trip.currency)}</b></div>`).join('') || '<div class="small">No expenses recorded</div>'}
          </div>
          <div style="background:#f8fafc;padding:12px;border-radius:12px;border:1px solid #cbd5e1;">
            <h4 style="margin-bottom:6px;">Visited Places Stamps (${visitedPlaces.length})</h4>
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              ${visitedPlaces.slice(0, 8).map(p => `<span style="border:1.5px solid ${accent};border-radius:999px;padding:3px 9px;font-size:11.5px;font-weight:700;">📍 ${esc(p.placeName)}</span>`).join('') || '<span class="small">Add calendar or route stops to stamp places</span>'}
            </div>
          </div>
        </div>
        ${reviews.length ? `
          <div style="margin-top:14px;background:#fefce8;border:1.5px dashed #ca8a04;border-radius:14px;padding:14px;">
            <h4 style="margin-bottom:8px;">Traveler Reviews Collage</h4>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              ${reviews.map(r => `<div style="background:#fff;padding:10px;border-radius:10px;border:1px solid #e2e8f0;"><b>${esc(r.reviewerName)}</b> (${'★'.repeat(r.rating || 5)})<div style="font-size:12px;margin-top:4px;">${esc(r.reviewText)}</div></div>`).join('')}
            </div>
          </div>` : ''}
      </div>
    </div>`;

  return `
    ${printCollageHtml}
    <div class="stack">
      <div class="between">
        <button class="btn btn-ghost btn-sm" id="btn-back-trips" type="button">← All Trips</button>
        <div class="row">
          ${state.publicConfig.tripCalendarEnabled ? `<button class="btn btn-outline btn-sm" id="btn-trip-open-cal" type="button">📅 Planner Calendar</button>` : ''}
          ${state.publicConfig.tripRouteMapEnabled ? `<button class="btn btn-outline btn-sm" id="btn-trip-open-route" type="button">🧭 Route Map (${routeStops.length})</button>` : ''}
          <button class="btn btn-primary btn-sm" id="btn-trip-print-pdf" type="button">🖨️ PDF Highlights Collage</button>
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

      <div class="card" style="border-top:6px solid ${accent};">
        <div class="between">
          <div class="row">
            ${coverUrl ? `<div class="avatar-circle" style="width:62px;height:62px;"><img src="${coverUrl}" alt="Trip cover"></div>` : `<div class="avatar-circle" style="width:62px;height:62px;background:${accent}22;color:${accent};font-size:22px;">✈️</div>`}
            <div>
              <h2>${esc(trip.name)}</h2>
              <div class="small muted">${esc(trip.destination || 'Shared Adventure')} • ${formatDate(trip.startDateMillis)} – ${formatDate(trip.endDateMillis)} • Code: <span class="mono"><b>${esc(trip.inviteCode)}</b></span></div>
            </div>
          </div>
          <div class="row">
            <button class="btn btn-primary" id="btn-add-expense" type="button">+ Add Expense</button>
          </div>
        </div>

        <div class="grid grid-4" style="margin-top:16px;">
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Total Spent</div>
            <div class="mono" style="font-size:19px;font-weight:800;color:${accent};">${formatMoney(totalSpend, trip.currency)}</div>
          </div>
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Avg Per Person</div>
            <div class="mono" style="font-size:19px;font-weight:800;">${formatMoney(perHead, trip.currency)}</div>
          </div>
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Your Net Position</div>
            <div class="mono" style="font-size:19px;font-weight:800;color:${myNet >= 0 ? 'var(--ok)' : 'var(--danger)'};">${myNet >= 0 ? '+' : ''}${formatMoney(myNet, trip.currency)}</div>
          </div>
          <div class="card" style="box-shadow:none;background:var(--surface-subtle);padding:12px;">
            <div class="small muted">Pending Settlements</div>
            <div class="mono" style="font-size:19px;font-weight:800;">${suggestions.length} transfer(s)</div>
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
            ${expenses.slice(0, 5).map(e => `
              <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
                <div>
                  <b>${esc(e.description)}</b>
                  <div class="small muted">${esc(e.category)} • Paid by ${esc(e.paidByName)} • ${e.splitMethod}</div>
                </div>
                <div class="mono" style="font-weight:800;">${formatMoney(e.amountPaise, trip.currency)}</div>
              </div>
            `).join('') || '<div class="muted small">No expenses added yet.</div>'}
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
          ${expenses.map(e => `
            <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div>
                <b>${esc(e.description)}</b> <span class="pill pill-muted">${esc(e.category)}</span>
                <div class="small muted">${formatDate(e.expenseDateMillis)} • Paid by ${esc(e.paidByName)} • ${e.splitMethod}</div>
              </div>
              <div class="row">
                <span class="mono" style="font-weight:800;">${formatMoney(e.amountPaise, trip.currency)}</span>
                <button class="btn btn-danger btn-sm" data-del-expense="${esc(e.id)}" type="button">Delete</button>
              </div>
            </div>
          `).join('') || '<div class="muted small">No expenses yet.</div>'}
        </div>
      ` : ''}

      ${state.tripTab === 'BALANCES' ? `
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
      ` : ''}

      ${state.tripTab === 'TRAVELERS' ? `
        <div class="card stack">
          <div class="between"><h3>Travelers (${travelers.length})</h3><button class="btn btn-primary btn-sm" id="btn-add-traveler" type="button">+ Add Traveler</button></div>
          ${travelers.map(t => `
            <div class="between" style="padding:10px 0;border-bottom:1px solid var(--border);">
              <div>
                <b>${esc(t.name)}</b> <span class="pill pill-muted">${esc(t.role)}</span>
                <div class="small muted mono">${esc(t.phoneE164)}${t.email ? ' • ' + esc(t.email) : ''}${t.upiId ? ' • UPI: ' + esc(t.upiId) : ''}</div>
              </div>
              <div class="mono" style="font-weight:700;color:${(netByPhone[t.phoneE164] || 0) >= 0 ? 'var(--ok)' : 'var(--danger)'};">${formatMoney(netByPhone[t.phoneE164] || 0, trip.currency)}</div>
            </div>
          `).join('')}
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

  const printBtn = container.querySelector('#btn-trip-print-pdf');
  if (printBtn) printBtn.onclick = () => window.print();

  const tripMenuBtn = container.querySelector('#trip-actions-menu-btn');
  if (tripMenuBtn) tripMenuBtn.onclick = e => {
    e.stopPropagation();
    state.openMenuId = state.openMenuId === 'trip_header' ? null : 'trip_header';
    render();
  };

  const copyInvBtn = container.querySelector('#trip-copy-invite-btn');
  if (copyInvBtn) copyInvBtn.onclick = async () => {
    const url = `${state.publicConfig.githubPagesBaseUrl || 'https://traveltripsplits.github.io/TTS/'}?code=${encodeURIComponent(trip.inviteCode)}`;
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
        await updateDoc(doc(db, 'trips', tripId), {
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
    await updateDoc(doc(db, 'trips', tripId), { archived: !trip.archived, updatedAt: serverTimestamp() });
    state.openMenuId = null;
    showToast(trip.archived ? 'Trip restored to active' : 'Trip archived');
  };

  const delTripBtn = container.querySelector('#trip-delete-btn');
  if (delTripBtn) delTripBtn.onclick = async () => {
    const reason = prompt('Reason for deleting this trip (visible in audit log):', 'No longer needed');
    if (!reason || reason.trim().length < 3) return;
    await updateDoc(doc(db, 'trips', tripId), {
      deleted: true, deletionReason: reason.trim(), deletedByUid: state.fbUser.uid,
      deletedAtMillis: Date.now(), updatedAt: serverTimestamp()
    });
    await setDoc(doc(db, 'deletionLogs', toSafeId('del')), {
      deletedByUid: state.fbUser.uid, tripId, tripName: trip.name,
      deletionReason: reason.trim(), createdAt: serverTimestamp()
    });
    state.openMenuId = null;
    showToast('Trip deleted');
    navigate('#/trips');
  };

  // Add Expense Modal (Equal / Exact / Percentage / Shares)
  const openExpenseModal = () => {
    const travs = travelers.length ? travelers : [{ name: state.profile.displayName, phoneE164: state.profile.phoneE164 }];
    openSimpleModal('Add Shared Expense', `
      <div class="field"><label>Description *</label><input class="input" id="ex-desc" placeholder="e.g. Dinner at Shack"></div>
      <div class="grid grid-2">
        <div class="field"><label>Amount (${esc(trip.currency)}) *</label><input class="input" id="ex-amt" type="number" step="0.01" placeholder="1200"></div>
        <div class="field"><label>Category</label><select id="ex-cat"><option>Food</option><option>Stay</option><option>Transport</option><option>Activities</option><option>Shopping</option><option>Other</option></select></div>
      </div>
      <div class="grid grid-2">
        <div class="field"><label>Paid By</label><select id="ex-payer">${travs.map(t => `<option value="${esc(t.phoneE164)}" ${t.phoneE164 === state.profile.phoneE164 ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
        <div class="field"><label>Split Method</label><select id="ex-method"><option value="EQUAL">EQUAL</option><option value="EXACT">EXACT</option><option value="PERCENTAGE">PERCENTAGE</option><option value="SHARES">SHARES</option></select></div>
      </div>
      <div id="ex-splits-area" class="stack"></div>
      <button class="btn btn-primary" id="ex-save-btn" type="button">Save Expense</button>
    `, (modal, close) => {
      const renderSplitsInputs = () => {
        const method = modal.querySelector('#ex-method').value;
        const area = modal.querySelector('#ex-splits-area');
        if (method === 'EQUAL') {
          area.innerHTML = `<div class="small muted">Split equally among selected travelers:</div>` +
            travs.map(t => `<label class="row small"><input type="checkbox" class="ex-eq-chk" value="${esc(t.phoneE164)}" checked> ${esc(t.name)}</label>`).join('');
        } else {
          const hint = method === 'PERCENTAGE' ? '%' : method === 'SHARES' ? 'shares' : trip.currency;
          const def = method === 'PERCENTAGE' ? (100 / travs.length).toFixed(1) : method === 'SHARES' ? '1' : '';
          area.innerHTML = travs.map(t => `
            <div class="between small">
              <span>${esc(t.name)}</span>
              <input class="input ex-val-in" style="width:120px;min-height:36px;" data-phone="${esc(t.phoneE164)}" type="number" step="0.01" value="${def}" placeholder="${hint}">
            </div>`).join('');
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

        const expId = toSafeId('exp');
        await setDoc(doc(db, 'trips', tripId, 'expenses', expId), {
          description: desc.slice(0, 120),
          amountPaise,
          category: modal.querySelector('#ex-cat').value,
          paidByPhone,
          paidByName: (paidByObj?.name || state.profile.displayName).slice(0, 60),
          splitMethod: method,
          sharesMap,
          expenseDateMillis: Date.now(),
          createdByUid: state.fbUser.uid,
          createdByName: state.profile.displayName.slice(0, 60),
          deleted: false,
          version: 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
        const newTotal = expenses.reduce((s, e) => s + Number(e.amountPaise || 0), 0) + amountPaise;
        await updateDoc(doc(db, 'trips', tripId), { totalExpensePaise: newTotal, updatedAt: serverTimestamp() });
        close();
        showToast('Expense added & synced!');
      };
    });
  };
  const addExp1 = container.querySelector('#btn-add-expense');
  const addExp2 = container.querySelector('#btn-add-expense-2');
  if (addExp1) addExp1.onclick = openExpenseModal;
  if (addExp2) addExp2.onclick = openExpenseModal;

  container.querySelectorAll('[data-del-expense]').forEach(btn => {
    btn.onclick = async () => {
      const exp = expenses.find(e => e.id === btn.dataset.delExpense);
      if (!exp) return;
      await updateDoc(doc(db, 'trips', tripId, 'expenses', exp.id), { deleted: true, version: (exp.version || 1) + 1, updatedAt: serverTimestamp() });
      const newTotal = Math.max(0, expenses.filter(e => e.id !== exp.id).reduce((s, e) => s + Number(e.amountPaise || 0), 0));
      await updateDoc(doc(db, 'trips', tripId), { totalExpensePaise: newTotal, updatedAt: serverTimestamp() });
      showToast('Expense removed');
    };
  });

  container.querySelectorAll('[data-settle-idx]').forEach(btn => {
    btn.onclick = async () => {
      const s = suggestions[Number(btn.dataset.settleIdx)];
      if (!s) return;
      await setDoc(doc(db, 'trips', tripId, 'settlements', toSafeId('stl')), {
        fromPhone: s.fromPhone, fromName: s.fromName, toPhone: s.toPhone, toName: s.toName,
        amountPaise: s.amountPaise, note: 'Settled on Web Portal', settledDateMillis: Date.now(),
        createdByUid: state.fbUser.uid, deleted: false,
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
        await setDoc(doc(db, 'trips', tripId, 'travelers', toSafeId('trv')), {
          name: name.slice(0, 60), phoneE164, email: emailLower || null,
          upiId: upiId || null, role: 'MEMBER',
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        const tripPatch = { pendingPhones: arrayUnion(phoneE164), memberPhones: arrayUnion(phoneE164), updatedAt: serverTimestamp() };
        if (emailLower) tripPatch.invitedEmails = arrayUnion(emailLower);
        await updateDoc(doc(db, 'trips', tripId), tripPatch);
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
    await setDoc(doc(db, 'trips', tripId, 'checklists', toSafeId('chk')), {
      title: title.slice(0, 160), category, completed: false,
      addedByUid: state.fbUser.uid, addedByName: state.profile.displayName, updatedByName: state.profile.displayName,
      deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    container.querySelector('#cl-new-title').value = '';
  };
  container.querySelectorAll('[data-toggle-cl]').forEach(chk => {
    chk.onchange = () => updateDoc(doc(db, 'trips', tripId, 'checklists', chk.dataset.toggleCl), {
      completed: chk.checked, updatedByName: state.profile.displayName, updatedAt: serverTimestamp()
    });
  });
  container.querySelectorAll('[data-del-cl]').forEach(btn => {
    btn.onclick = () => updateDoc(doc(db, 'trips', tripId, 'checklists', btn.dataset.delCl), {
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
      await setDoc(doc(db, 'trips', tripId, 'comments', toSafeId('msg')), {
        authorUid: state.fbUser.uid,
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
      const idx = cur.indexOf(state.fbUser.uid);
      if (idx >= 0) cur.splice(idx, 1); else cur.push(state.fbUser.uid);
      if (cur.length) map[emoji] = cur; else delete map[emoji];
      await updateDoc(doc(db, 'trips', tripId, 'comments', cid), { reactionsMap: map, updatedAt: serverTimestamp() });
    };
  });
  container.querySelectorAll('[data-del-comment]').forEach(btn => {
    btn.onclick = () => updateDoc(doc(db, 'trips', tripId, 'comments', btn.dataset.delComment), { deleted: true, updatedAt: serverTimestamp() });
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
    const mine = (state.tripReviews[tripId] || []).find(r => r.reviewerUid === state.fbUser.uid && !r.deleted);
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
        const revId = mine ? mine.id : `rev_${state.fbUser.uid}`;
        if (mine) {
          await updateDoc(doc(db, 'trips', tripId, 'reviews', revId), {
            reviewerName: state.profile.displayName, reviewerPhone: state.profile.phoneE164,
            rating, title: title || null, reviewText: reviewText.slice(0, 1200),
            deleted: false, updatedAt: serverTimestamp()
          });
        } else {
          await setDoc(doc(db, 'trips', tripId, 'reviews', revId), {
            reviewerUid: state.fbUser.uid, reviewerName: state.profile.displayName,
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
                        const mine = Number(votes[state.fbUser.uid]) === idx;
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
        const emailLower = (state.fbUser.email || '').toLowerCase();
        await setDoc(doc(db, 'travelGroups', gid), {
          name: name.slice(0, 100), description: modal.querySelector('#ng-desc').value.trim() || null,
          creatorUid: state.fbUser.uid, creatorName: state.profile.displayName,
          currency: 'INR', budgetPaise: 0,
          memberUids: [state.fbUser.uid], leadUids: [state.fbUser.uid],
          memberPhones: [state.profile.phoneE164], memberEmails: emailLower ? [emailLower] : [],
          linkedTripIds: [], deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'travelGroups', gid, 'members', `gm_${state.fbUser.uid}`), {
          displayName: state.profile.displayName, phoneE164: state.profile.phoneE164,
          email: emailLower || null, linkedUid: state.fbUser.uid, role: 'LEAD',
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
    await setDoc(doc(db, 'travelGroups', active.id, 'checklists', toSafeId('gcl')), {
      title: title.slice(0, 160), completed: false, addedByUid: state.fbUser.uid,
      addedByName: state.profile.displayName, deleted: false,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp()
    });
    container.querySelector('#grp-cl-in').value = '';
  };
  container.querySelectorAll('[data-grp-cl]').forEach(chk => {
    chk.onchange = () => updateDoc(doc(db, 'travelGroups', active.id, 'checklists', chk.dataset.grpCl), { completed: chk.checked, updatedAt: serverTimestamp() });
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
        await setDoc(doc(db, 'travelGroups', active.id, 'polls', toSafeId('poll')), {
          question: q.slice(0, 200), optionsJson: JSON.stringify(opts), votesJson: '{}',
          closed: false, createdByUid: state.fbUser.uid, createdByName: state.profile.displayName,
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
      votes[state.fbUser.uid] = Number(b.dataset.voteOpt);
      await updateDoc(doc(db, 'travelGroups', active.id, 'polls', p.id), { votesJson: JSON.stringify(votes), updatedAt: serverTimestamp() });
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
                <div class="chat-bubble ${m.authorUid === state.fbUser.uid ? 'mine' : ''}">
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
        const myEmail = (state.fbUser.email || '').toLowerCase();
        const tid = toSafeId('disc');
        await setDoc(doc(db, 'discussions', tid), {
          title: title.slice(0, 120), scopeType: 'CUSTOM',
          creatorUid: state.fbUser.uid, creatorName: state.profile.displayName,
          participantUids: [state.fbUser.uid], participantPhones: [state.profile.phoneE164],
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
      updateDoc(doc(db, 'discussions', active.id), { participantEmails: arrayUnion(em.trim().toLowerCase()), updatedAt: serverTimestamp() });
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
      await setDoc(doc(db, 'discussions', active.id, 'messages', toSafeId('dm')), {
        authorUid: state.fbUser.uid, authorName: state.profile.displayName, authorPhone: state.profile.phoneE164,
        text: text.slice(0, 1500), reactionsMap: {}, edited: false, deleted: false,
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'discussions', active.id), {
        lastMessagePreview: text.slice(0, 200), lastMessageAtMillis: Date.now(), updatedAt: serverTimestamp()
      });
    };
    sendBtn.onclick = send;
    msgIn.addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
  }
}

function renderPlannedView() {
  return `
    <div class="stack">
      <div class="between">
        <div><h2>Planned &amp; Upcoming Trips</h2><div class="muted small">Track budgets &amp; RSVPs separately before converting into active expense trips</div></div>
        <button class="btn btn-primary" id="btn-new-planned" type="button">+ Plan Upcoming Trip</button>
      </div>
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
  if (newBtn) newBtn.onclick = () => {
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
        const uid = state.fbUser.uid;
        await setDoc(doc(db, 'users', uid, 'plannedTrips', toSafeId('pln')), {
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
          await updateDoc(doc(db, 'users', state.fbUser.uid, 'plannedTrips', p.id), { members: next, updatedAt: serverTimestamp() });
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
      const emailLower = (state.fbUser.email || '').toLowerCase();
      await setDoc(doc(db, 'trips', tripId), {
        name: p.title, destination: p.destination || null, description: p.notes || null,
        inviteCode, currency: 'INR', creatorUid: state.fbUser.uid, creatorPhone: state.profile.phoneE164,
        creatorEmail: emailLower || null, creatorName: state.profile.displayName,
        startDateMillis: p.plannedStartDateMillis, endDateMillis: p.plannedEndDateMillis,
        memberUids: [state.fbUser.uid], memberPhones: [state.profile.phoneE164],
        memberEmails: emailLower ? [emailLower] : [], pendingPhones: [], invitedEmails: [],
        totalExpensePaise: 0, budgetPaise: p.estimatedBudgetPaise || 0,
        archived: false, publicJoin: true, deleted: false, mutedByUids: [],
        createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await setDoc(doc(db, 'invitations', inviteCode), {
        inviteCode, tripId, tripName: p.title, destination: p.destination || null,
        creatorUid: state.fbUser.uid, creatorPhone: state.profile.phoneE164, creatorName: state.profile.displayName,
        publicJoin: true, invitedEmails: [], active: true, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
      });
      await updateDoc(doc(db, 'users', state.fbUser.uid, 'plannedTrips', p.id), { converted: true, updatedAt: serverTimestamp() });
      showToast(`Converted "${p.title}" to Active Trip!`);
      navigate(`#/trips/${tripId}`);
    };
  });
  container.querySelectorAll('[data-plan-del]').forEach(b => {
    b.onclick = () => {
      state.openMenuId = null;
      updateDoc(doc(db, 'users', state.fbUser.uid, 'plannedTrips', b.dataset.planDel), { deleted: true, updatedAt: serverTimestamp() });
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

  const selectedTrip = state.calendarSelectedTripFilter !== 'ALL'
    ? state.trips.find(t => t.id === state.calendarSelectedTripFilter)
    : null;
  if (selectedTrip) ensureTripSubcollections(selectedTrip.id);

  // Merge all visible places from trips + user personal calendar
  const allPlaces = [...state.userCalendarPlaces];
  state.trips.filter(t => !t.deleted).forEach(t => {
    ensureTripSubcollections(t.id);
    (state.tripCalendarPlaces[t.id] || []).filter(p => !p.deleted).forEach(p => allPlaces.push({ ...p, _tripId: t.id, _tripName: t.name }));
  });

  const selDayStart = state.calendarSelectedDateMillis;
  const selPlaces = allPlaces.filter(p => startOfDayMillis(p.dateMillis) === selDayStart &&
    (state.calendarSelectedTripFilter === 'ALL' || p.tripId === state.calendarSelectedTripFilter || p._tripId === state.calendarSelectedTripFilter));

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push('<div class="cal-cell empty"></div>');
  for (let d = 1; d <= daysInMonth; d++) {
    const ms = startOfDayMillis(new Date(year, month, d).getTime());
    const hasActive = state.trips.some(t => !t.deleted && ms >= startOfDayMillis(t.startDateMillis) && ms <= startOfDayMillis(t.endDateMillis));
    const hasPlanned = state.plannedTrips.some(p => !p.deleted && ms >= startOfDayMillis(p.plannedStartDateMillis) && ms <= startOfDayMillis(p.plannedEndDateMillis));
    const dayPlaces = allPlaces.filter(p => startOfDayMillis(p.dateMillis) === ms);
    const isSel = ms === selDayStart;
    cells.push(`
      <div class="cal-cell ${hasActive ? 'active-trip' : hasPlanned ? 'planned-trip' : ''} ${isSel ? 'selected' : ''}" data-cal-day="${ms}" title="Click to view/tag places; right-click or long-press for Group Call">
        <div class="between small"><b>${d}</b>${hasActive ? '<span>✈️</span>' : hasPlanned ? '<span>🗓️</span>' : ''}</div>
        ${dayPlaces.slice(0, 2).map(pl => `<div class="cal-dot-tag">${esc(pl.placeName)}</div>`).join('')}
        ${dayPlaces.length > 2 ? `<div class="small muted">+${dayPlaces.length - 2} more</div>` : ''}
      </div>`);
  }

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Trip Planner Calendar</h2><div class="muted small">Auto-highlights active &amp; planned trip dates • Tag multiple places per date</div></div>
        <div class="row">
          <select id="cal-trip-filter" style="width:220px;">
            <option value="ALL">Personal + All Trips</option>
            ${state.trips.filter(t => !t.deleted).map(t => `<option value="${esc(t.id)}" ${state.calendarSelectedTripFilter === t.id ? 'selected' : ''}>Trip: ${esc(t.name)}</option>`).join('')}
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
            <div class="small muted">${selPlaces.length} tagged destination(s)</div>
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
          addedByUid: state.fbUser.uid,
          addedByName: state.profile.displayName,
          deleted: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        };
        if (chosenCoords) { payload.lat = chosenCoords.lat; payload.lng = chosenCoords.lng; }
        if (tripId) {
          payload.tripId = tripId;
          await setDoc(doc(db, 'trips', tripId, 'calendarPlaces', pid), payload);
        } else {
          payload.ownerUid = state.fbUser.uid;
          await setDoc(doc(db, 'users', state.fbUser.uid, 'calendarPlaces', pid), payload);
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
      const ref = tid ? doc(db, 'trips', tid, 'calendarPlaces', pid) : doc(db, 'users', state.fbUser.uid, 'calendarPlaces', pid);
      await updateDoc(ref, { deleted: true, updatedAt: serverTimestamp() });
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
  return state.userRouteStops;
}

function renderRoutesView() {
  if (!state.publicConfig.tripRouteMapEnabled && !state.isAdmin) {
    return `<div class="card"><h3>Travel Route Organizer is disabled by Super Admin.</h3></div>`;
  }
  const allStops = getActiveRouteStopsList();
  const days = [...new Set(allStops.map(s => s.dayNumber))].sort((a, b) => a - b);
  const shown = state.routeSelectedDayFilter === 0 ? allStops : allStops.filter(s => s.dayNumber === state.routeSelectedDayFilter);

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Travel Route Organizer</h2><div class="muted small">OpenStreetMap chronological route lines, numbered pins &amp; Photon search</div></div>
        <div class="row">
          <select id="rt-target-sel" style="width:220px;">
            <option value="PERSONAL" ${state.routeSelectedTarget === 'PERSONAL' ? 'selected' : ''}>Personal Route Planner</option>
            ${state.trips.filter(t => !t.deleted).map(t => `<option value="trip:${esc(t.id)}" ${state.routeSelectedTarget === `trip:${t.id}` ? 'selected' : ''}>Trip: ${esc(t.name)}</option>`).join('')}
          </select>
          ${state.publicConfig.aiPlannerEnabled ? `<button class="btn btn-outline" id="rt-ai-assist-btn" type="button">✨ AI Route Assistant</button>` : ''}
          <button class="btn btn-primary" id="rt-add-stop-btn" type="button">+ Add Route Stop</button>
        </div>
      </div>

      <div class="tab-bar">
        <button class="tab-btn ${state.routeSelectedDayFilter === 0 ? 'active' : ''}" data-rt-day="0" type="button">All Days (${allStops.length})</button>
        ${days.map(d => `<button class="tab-btn ${state.routeSelectedDayFilter === d ? 'active' : ''}" data-rt-day="${d}" type="button">Day ${d}</button>`).join('')}
      </div>

      <div class="card" style="padding:10px;"><div id="tts-leaflet-map"></div></div>

      <div class="card stack">
        <h3>Chronological Route Sequence (${shown.length} stops)</h3>
        ${shown.map((s, idx) => `
          <div class="between" style="padding:8px 0;border-bottom:1px solid var(--border);">
            <div class="row">
              <span class="pill">#${idx + 1} Day ${s.dayNumber}</span>
              <div>
                <b>${esc(s.placeName)}</b>
                <div class="small muted mono">${Number(s.lat).toFixed(4)}, ${Number(s.lng).toFixed(4)}${s.notes ? ' • ' + esc(s.notes) : ''}</div>
              </div>
            </div>
            <button class="btn btn-ghost btn-sm" data-del-stop="${esc(s.id)}" type="button">Remove</button>
          </div>
        `).join('') || '<div class="small muted">Add your first stop or run the AI Route Assistant to build a live coordinate route!</div>'}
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

  // Mount Leaflet OpenStreetMap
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

    if (shown.length) {
      const latLngs = shown.map(s => [s.lat, s.lng]);
      window.L.polyline(latLngs, { color: MOOD_THEMES[state.themeMood]?.primary || '#047857', weight: 4, opacity: 0.85 }).addTo(map);
      shown.forEach((s, idx) => {
        const icon = window.L.divIcon({
          className: 'tts-pin',
          html: `<div style="background:#047857;color:#fff;width:28px;height:28px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:12px;border:2px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,0.3);">${idx + 1}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14]
        });
        window.L.marker([s.lat, s.lng], { icon }).addTo(map).bindPopup(`<b>Day ${s.dayNumber} #${idx + 1}: ${esc(s.placeName)}</b><br>${esc(s.notes || '')}`);
      });
      if (latLngs.length > 1) map.fitBounds(latLngs, { padding: [32, 32] });
    }
  }

  const saveStop = async ({ dayNumber, placeName, lat, lng, notes }) => {
    const existing = getActiveRouteStopsList();
    const stopId = toSafeId('stp');
    const payload = {
      dayNumber: Math.max(1, Number(dayNumber || 1)),
      orderIndex: existing.length,
      placeName: placeName.slice(0, 120),
      lat: Number(lat),
      lng: Number(lng),
      visitDateMillis: Date.now(),
      notes: notes ? notes.slice(0, 300) : null,
      addedByUid: state.fbUser.uid,
      addedByName: state.profile.displayName,
      deleted: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    if (state.routeSelectedTarget.startsWith('trip:')) {
      const tid = state.routeSelectedTarget.slice(5);
      payload.tripId = tid;
      await setDoc(doc(db, 'trips', tid, 'routeStops', stopId), payload);
    } else {
      payload.ownerUid = state.fbUser.uid;
      await setDoc(doc(db, 'users', state.fbUser.uid, 'plannedRoutes', stopId), payload);
    }
  };

  container.querySelector('#rt-add-stop-btn')?.addEventListener('click', () => {
    let picked = null;
    openSimpleModal('Add Route Stop', `
      <div class="field"><label>Search Place (Photon Autocomplete) *</label><input class="input" id="rs-q" placeholder="Search city, fort, temple, airport..."></div>
      <div id="rs-sug" class="autocomplete-list" style="display:none;"></div>
      <div class="grid grid-2">
        <div class="field"><label>Day Number</label><input class="input" id="rs-day" type="number" min="1" value="1"></div>
        <div class="field"><label>Notes</label><input class="input" id="rs-notes" placeholder="Morning sightseeing"></div>
      </div>
      <button class="btn btn-primary" id="rs-save" type="button">Add Stop to Map</button>
    `, (modal, close) => {
      const qIn = modal.querySelector('#rs-q');
      const sugBox = modal.querySelector('#rs-sug');
      let deb = null;
      qIn.oninput = () => {
        clearTimeout(deb);
        deb = setTimeout(async () => {
          const results = await photonSearch(qIn.value);
          if (!results.length) { sugBox.style.display = 'none'; return; }
          sugBox.style.display = 'block';
          sugBox.innerHTML = results.map((r, i) => `<div class="autocomplete-item" data-rsug="${i}">${esc(r.label)}</div>`).join('');
          sugBox.querySelectorAll('[data-rsug]').forEach(it => {
            it.onclick = () => { picked = results[Number(it.dataset.rsug)]; qIn.value = picked.name; sugBox.style.display = 'none'; };
          });
        }, 280);
      };
      modal.querySelector('#rs-save').onclick = async () => {
        if (!picked) {
          const fallback = await photonSearch(qIn.value);
          if (fallback.length) picked = fallback[0];
        }
        if (!picked) return showToast('Select a valid location suggestion');
        await saveStop({ dayNumber: modal.querySelector('#rs-day').value, placeName: picked.name, lat: picked.lat, lng: picked.lng, notes: modal.querySelector('#rs-notes').value });
        close();
        showToast('Route stop added!');
      };
    });
  });

  // AI Route Assistant combining Photon coordinate resolution + optional Gemini key
  container.querySelector('#rt-ai-assist-btn')?.addEventListener('click', () => {
    openSimpleModal('AI Trip & Route Organizer', `
      <div class="field"><label>Destination City / Region *</label><input class="input" id="ai-dest" placeholder="e.g. Jaipur, Rajasthan"></div>
      <div class="field"><label>Highlights or Preferences (comma-separated landmarks or vibe)</label><input class="input" id="ai-prefs" placeholder="Amber Fort, Hawa Mahal, City Palace, Jal Mahal"></div>
      <div class="field"><label>Optional Gemini API Key (uses smart Photon landmark builder if blank)</label><input class="input mono" id="ai-key" type="password" placeholder="Optional browser session key"></div>
      <button class="btn btn-primary" id="ai-run" type="button">Generate &amp; Plot Route</button>
    `, (modal, close) => {
      modal.querySelector('#ai-run').onclick = async () => {
        const dest = modal.querySelector('#ai-dest').value.trim();
        if (!dest) return showToast('Enter destination');
        const prefs = modal.querySelector('#ai-prefs').value.split(',').map(s => s.trim()).filter(Boolean);
        const btn = modal.querySelector('#ai-run');
        btn.disabled = true; btn.textContent = 'Resolving coordinates...';
        const queries = prefs.length ? prefs.map(p => `${p}, ${dest}`) : [dest, `${dest} railway station`, `${dest} fort`];
        let day = 1;
        let added = 0;
        for (const q of queries.slice(0, 6)) {
          const res = await photonSearch(q);
          if (res.length) {
            await saveStop({ dayNumber: day, placeName: res[0].name, lat: res[0].lat, lng: res[0].lng, notes: `Planned stop in ${dest}` });
            added++;
            if (added % 2 === 0) day++;
          }
        }
        close();
        showToast(added ? `Plotted ${added} stops on route map!` : 'No coordinates resolved — try specific place names.');
      };
    });
  });

  container.querySelectorAll('[data-del-stop]').forEach(b => {
    b.onclick = async () => {
      const ref = state.routeSelectedTarget.startsWith('trip:')
        ? doc(db, 'trips', state.routeSelectedTarget.slice(5), 'routeStops', b.dataset.delStop)
        : doc(db, 'users', state.fbUser.uid, 'plannedRoutes', b.dataset.delStop);
      await updateDoc(ref, { deleted: true, updatedAt: serverTimestamp() });
    };
  });
}

// ============================================================================
// 12. OFFICIAL INDIA & WORLD TRAVEL PASSPORT MAPS
// ============================================================================
async function ensureGeoAssetsLoaded() {
  if (state.indiaGeo && state.worldGeo) return;
  try {
    const [inRes, wRes] = await Promise.all([
      fetch('./assets/india_states.json'),
      fetch('./assets/world_countries.json')
    ]);
    if (inRes.ok) state.indiaGeo = await inRes.json();
    if (wRes.ok) state.worldGeo = await wRes.json();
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
    return `<path d="${d}" fill="${fill}" stroke="#ffffff" stroke-width="${isIndia ? '1.1' : '0.6'}" data-region-name="${esc(name)}" style="cursor:pointer;"><title>${esc(name)}${isVisited ? ' ✓ Visited' : ''}</title></path>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${isIndia ? 'Official Map of India' : 'World Travel Map'}">${paths}</svg>`;
}

function renderPassportView() {
  ensureGeoAssetsLoaded();
  const isIndia = state.passportScope === 'INDIA';
  const entries = state.travelMapEntries.filter(e => e.mapScope === (isIndia ? 'INDIA' : 'WORLD'));
  const visitedNames = new Set(entries.map(e => (e.regionName || '').toLowerCase()).filter(Boolean));
  const regions = isIndia ? state.indiaGeo : state.worldGeo;

  return `
    <div class="stack">
      <div class="between">
        <div><h2>Travel Passport &amp; Official Maps</h2><div class="muted small">${entries.length} ${isIndia ? 'India' : 'World'} pin(s) • Click any state/country to view or edit Stamp Journal</div></div>
        <div class="row">
          <button class="tab-btn ${isIndia ? 'active' : ''}" data-pscope="INDIA" type="button">Official India Map (36 States/UTs)</button>
          <button class="tab-btn ${!isIndia ? 'active' : ''}" data-pscope="WORLD" type="button">World Map</button>
          <button class="btn btn-primary btn-sm" id="btn-add-pin" type="button">+ Stamp Place</button>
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
        const uid = state.fbUser.uid;
        if (existing) {
          await updateDoc(doc(db, 'users', uid, 'stampNotes', key), {
            locationName: regionName.slice(0, 100), regionName: regionName.slice(0, 80),
            coveredPlacesJson: JSON.stringify(places), experienceSummary: sum.slice(0, 4000), updatedAt: serverTimestamp()
          });
        } else {
          await setDoc(doc(db, 'users', uid, 'stampNotes', key), {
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
    b.onclick = () => updateDoc(doc(db, 'users', state.fbUser.uid, 'travelMap', b.dataset.delPin), { deleted: true, updatedAt: serverTimestamp() });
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
        await setDoc(doc(db, 'users', state.fbUser.uid, 'travelMap', toSafeId('pin')), {
          ownerUid: state.fbUser.uid, locationName: loc.slice(0, 100), regionName: reg.slice(0, 80),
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
        await setDoc(doc(db, 'users', state.fbUser.uid, 'masterTravelers', toSafeId('mt')), {
          ownerUid: state.fbUser.uid, displayName, email, phoneE164,
          upiId: modal.querySelector('#mt-u').value.trim() || null,
          deleted: false, createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        close();
      };
    });
  });
  container.querySelectorAll('[data-del-mt]').forEach(b => {
    b.onclick = () => updateDoc(doc(db, 'users', state.fbUser.uid, 'masterTravelers', b.dataset.delMt), { deleted: true, updatedAt: serverTimestamp() });
  });
}

function renderPlansView() {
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
          await setDoc(doc(db, 'planRequests', toSafeId('req')), {
            uid: state.fbUser.uid, userDisplayName: state.profile.displayName,
            userPhone: state.profile.phoneE164, userEmail: state.fbUser.email || null,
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
            <div class="between">
              <div><span class="pill">${esc(active.issueNumber)} • ${esc(active.status)}</span><h3 style="margin-top:6px;">${esc(active.subject)}</h3></div>
            </div>
            <div class="small muted">${esc(active.description)}</div>
            <div class="chat-scroll">
              ${msgs.map(m => `
                <div class="chat-bubble ${m.senderUid === state.fbUser.uid ? 'mine' : ''}">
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
        const uid = state.fbUser.uid;
        await setDoc(doc(db, 'supportTickets', ticketId), {
          issueNumber, uid, userDisplayName: state.profile.displayName,
          userEmail: state.fbUser.email || null, userPhone: state.profile.phoneE164,
          category: modal.querySelector('#tk-cat').value, subject: subject.slice(0, 120),
          description: description.slice(0, 2000), status: 'OPEN',
          lastMessagePreview: description.slice(0, 200), lastMessageAtMillis: Date.now(),
          unreadForUser: false, unreadForAdmin: true,
          createdAt: serverTimestamp(), updatedAt: serverTimestamp()
        });
        await setDoc(doc(db, 'supportTicketCodes', issueNumber), {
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
  container.querySelector('#sup-reply-send')?.addEventListener('click', async () => {
    const inp = container.querySelector('#sup-reply-in');
    const message = inp.value.trim();
    if (!message) return;
    inp.value = '';
    const senderRole = state.isAdmin ? 'ADMIN' : 'USER';
    await setDoc(doc(db, 'supportTickets', active.id, 'messages', toSafeId('sm')), {
      senderUid: state.fbUser.uid, senderName: state.profile.displayName, senderRole,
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
      ticketPatch.repliedByUid = state.fbUser.uid;
      ticketPatch.repliedByName = state.profile.displayName;
      ticketPatch.repliedAtMillis = Date.now();
    }
    await updateDoc(doc(db, 'supportTickets', active.id), ticketPatch);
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
            <div><h3>${esc(state.profile.displayName)}</h3><div class="small muted">${esc(state.fbUser.email)} • ${esc(state.profile.phoneE164)}</div></div>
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
        <h3>PIN Vault Security</h3>
        <div class="row">
          <input class="input mono" id="set-new-pin" type="password" inputmode="numeric" maxlength="6" style="max-width:200px;" placeholder="New 4/6-digit PIN">
          <button class="btn btn-outline" id="set-change-pin" type="button">Update PIN</button>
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
        await updateDoc(doc(db, 'users', state.fbUser.uid), { avatarData: base64Only, updatedAt: serverTimestamp() });
        showToast('Avatar updated');
      }
    });
  });
  container.querySelector('#set-save-profile')?.addEventListener('click', async () => {
    const displayName = container.querySelector('#set-name').value.trim().slice(0, 60);
    const upiId = container.querySelector('#set-upi').value.trim().slice(0, 80);
    if (!displayName) return;
    await updateDoc(doc(db, 'users', state.fbUser.uid), { displayName, upiId: upiId || null, updatedAt: serverTimestamp() });
    showToast('Profile saved');
  });
  container.querySelectorAll('[data-mood]').forEach(b => {
    b.onclick = () => { state.themeMood = b.dataset.mood; localStorage.setItem('tts_mood', state.themeMood); applyThemeTokens(); render(); };
  });
  container.querySelectorAll('[data-dmode]').forEach(b => {
    b.onclick = () => { state.themeDarkMode = b.dataset.dmode; localStorage.setItem('tts_dark_mode', state.themeDarkMode); applyThemeTokens(); render(); };
  });
  container.querySelector('#set-change-pin')?.addEventListener('click', async () => {
    try {
      const pair = await createPinHashPair(container.querySelector('#set-new-pin').value);
      await updateDoc(doc(db, 'users', state.fbUser.uid), { ...pair, pinResetRequired: false, updatedAt: serverTimestamp() });
      container.querySelector('#set-new-pin').value = '';
      showToast('PIN Vault updated!');
    } catch (e) { showToast(e.message || String(e)); }
  });
  container.querySelector('#set-signout')?.addEventListener('click', () => {
    sessionStorage.removeItem(`tts_pin_unlocked_${state.fbUser.uid}`);
    signOut(auth);
  });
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
              ['tripCalendarEnabled', 'Trip Planner Calendar'],
              ['tripRouteMapEnabled', 'Travel Route Map (OSM + Photon)'],
              ['aiPlannerEnabled', 'AI Trip Assistant'],
              ['travelGroupsEnabled', 'Travel Groups'],
              ['discussionForumEnabled', 'Discussion Forum'],
              ['billingEnabled', 'Membership Billing'],
              ['adsEnabled', 'Display Ads']
            ].map(([k, label]) => `<label class="row" style="cursor:pointer;"><input type="checkbox" id="cfg-${k}" ${cfg[k] !== false ? 'checked' : ''}> <b>${label}</b></label>`).join('')}
          </div>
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
    b.onclick = async () => { await updateDoc(doc(db, 'users', b.dataset.admuPin), { pinResetRequired: true, updatedAt: serverTimestamp() }); state.openMenuId = null; showToast('PIN reset flagged'); loadAdminCollections(); };
  });
  container.querySelectorAll('[data-admu-pro]').forEach(b => {
    b.onclick = async () => { await updateDoc(doc(db, 'users', b.dataset.admuPro), { subscriptionTier: 'PRO_LIFETIME', subscriptionSource: 'ADMIN_GRANTED', updatedAt: serverTimestamp() }); state.openMenuId = null; showToast('Lifetime Pro granted'); loadAdminCollections(); };
  });
  container.querySelectorAll('[data-admu-free]').forEach(b => {
    b.onclick = async () => { await updateDoc(doc(db, 'users', b.dataset.admuFree), { subscriptionTier: 'FREE', subscriptionExpiresAtMillis: 0, subscriptionSource: 'NONE', updatedAt: serverTimestamp() }); state.openMenuId = null; showToast('Reverted to Free'); loadAdminCollections(); };
  });
  container.querySelectorAll('[data-admu-ads]').forEach(b => {
    b.onclick = async () => {
      const u = state.adminUsers.find(x => x.id === b.dataset.admuAds);
      await updateDoc(doc(db, 'users', u.id), { adsDisabledOverride: !u.adsDisabledOverride, updatedAt: serverTimestamp() });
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
      await updateDoc(doc(db, 'trips', t.id), { archived: !t.archived, updatedAt: serverTimestamp() });
      state.openMenuId = null; loadAdminCollections();
    };
  });
  container.querySelectorAll('[data-adm-approve]').forEach(b => {
    b.onclick = async () => {
      const r = state.adminPlanRequests.find(x => x.id === b.dataset.admApprove);
      if (!r) return;
      const exp = r.durationDays > 0 ? Date.now() + r.durationDays * 86400000 : 0;
      await updateDoc(doc(db, 'planRequests', r.id), { status: 'APPROVED', reviewedByUid: state.fbUser.uid, updatedAt: serverTimestamp() });
      await updateDoc(doc(db, 'users', r.uid), {
        subscriptionTier: r.planId, subscriptionExpiresAtMillis: exp,
        subscriptionSource: 'UPI_MANUAL', subscriptionRef: r.utrReference, updatedAt: serverTimestamp()
      });
      showToast('Approved & upgraded user'); loadAdminCollections();
    };
  });
  container.querySelectorAll('[data-adm-reject]').forEach(b => {
    b.onclick = async () => {
      await updateDoc(doc(db, 'planRequests', b.dataset.admReject), { status: 'REJECTED', reviewedByUid: state.fbUser.uid, updatedAt: serverTimestamp() });
      loadAdminCollections();
    };
  });
  container.querySelector('#cfg-save-btn')?.addEventListener('click', async () => {
    const c = state.publicConfig;
    await setDoc(doc(db, 'config', 'appPublic'), {
      githubPagesBaseUrl: container.querySelector('#cfg-ghurl').value.trim() || c.githubPagesBaseUrl,
      landingPageFileName: c.landingPageFileName || 'index.html',
      apkFileName: c.apkFileName || 'TravelTripSplits.apk',
      distributionMode: c.distributionMode || 'GITHUB_PAGES',
      upiMerchantVpa: container.querySelector('#cfg-vpa').value.trim() || null,
      upiMerchantName: c.upiMerchantName || 'TravelTripSplits',
      tripCalendarEnabled: container.querySelector('#cfg-tripCalendarEnabled').checked,
      tripRouteMapEnabled: container.querySelector('#cfg-tripRouteMapEnabled').checked,
      aiPlannerEnabled: container.querySelector('#cfg-aiPlannerEnabled').checked,
      travelGroupsEnabled: container.querySelector('#cfg-travelGroupsEnabled').checked,
      discussionForumEnabled: container.querySelector('#cfg-discussionForumEnabled').checked,
      billingEnabled: container.querySelector('#cfg-billingEnabled').checked,
      adsEnabled: container.querySelector('#cfg-adsEnabled').checked,
      plans: c.plans,
      updatedAt: serverTimestamp()
    }, { merge: true });
    showToast('Global App Configuration saved!');
  });
}

// ============================================================================
// 14. SHELL NAVIGATION & MASTER RENDERER
// ============================================================================
function getNavItems() {
  const c = state.publicConfig;
  const items = [
    { id: 'trips', icon: '✈️', label: 'Trips & Splits' },
    { id: 'planned', icon: '🗓️', label: 'Planned Trips' }
  ];
  if (c.tripCalendarEnabled !== false || state.isAdmin) items.push({ id: 'calendar', icon: '📅', label: 'Trip Calendar' });
  if (c.tripRouteMapEnabled !== false || state.isAdmin) items.push({ id: 'routes', icon: '🧭', label: 'Route Map' });
  if (c.travelGroupsEnabled !== false || state.isAdmin) items.push({ id: 'groups', icon: '👥', label: 'Travel Groups' });
  if (c.discussionForumEnabled !== false || state.isAdmin) items.push({ id: 'discussions', icon: '💬', label: 'Discussions' });
  items.push(
    { id: 'passport', icon: '🗺️', label: 'Travel Passport' },
    { id: 'travelers', icon: '📇', label: 'Master Travelers' },
    { id: 'plans', icon: '⭐', label: 'Pro Plans' },
    { id: 'support', icon: '🛟', label: 'Help & Support' },
    { id: 'settings', icon: '⚙️', label: 'Settings' }
  );
  if (state.isAdmin) items.push({ id: 'admin', icon: '🛡️', label: 'Super Admin' });
  return items;
}

function render() {
  applyThemeTokens();
  if (!state.authReady || !state.fbUser || !state.profile || state.profile.pinResetRequired || !state.pinUnlocked) {
    renderAuthOrGate();
    return;
  }

  const navItems = getNavItems();
  const page = state.route.page;
  const pageTitle = navItems.find(n => n.id === page)?.label || (page === 'join' ? 'Join Trip' : 'TravelTripSplits');

  let viewHtml = '';
  if (page === 'join') viewHtml = renderJoinView();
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
        <div style="margin-top:auto;padding-top:12px;border-top:1px solid var(--border);">
          <div class="small muted" style="padding:4px 8px;">${esc(state.profile.displayName)}</div>
          <a class="nav-item" href="./index.html" style="text-decoration:none;">🏠 Landing Page</a>
        </div>
      </aside>

      <div class="main-column">
        <header class="topbar">
          <div class="topbar-left">
            <button class="btn btn-ghost btn-icon mobile-menu-btn" id="btn-mobile-menu" type="button" aria-label="Menu">☰</button>
            <div class="topbar-title">${esc(pageTitle)}</div>
          </div>
          <div class="topbar-actions">
            <button class="btn btn-ghost btn-sm" id="btn-refresh-sync" type="button">↻ Sync</button>
            <button class="btn btn-ghost btn-sm" id="btn-lock-vault" type="button">🔒 Lock PIN</button>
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
  root.querySelector('#btn-refresh-sync')?.addEventListener('click', () => {
    subscribedTripIds.clear();
    subscribedGroupIds.clear();
    subscribedThreadIds.clear();
    subscribedTicketIds.clear();
    startWorkspaceListeners();
    showToast('Cloud sync refreshed');
  });
  root.querySelector('#btn-lock-vault')?.addEventListener('click', () => {
    state.pinUnlocked = false;
    sessionStorage.removeItem(`tts_pin_unlocked_${state.fbUser.uid}`);
    render();
  });

  const mainEl = root.querySelector('#tts-main-view');
  if (page === 'join') wireJoinView(mainEl);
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

getRedirectResult(auth).catch(() => {});
onAuthStateChanged(auth, user => loadUserAndSync(user));
