import { DEFAULT_SCENARIOS, DEFAULT_VOCAB_ITEMS } from './data/seed.js';

const STORAGE_KEY = 'nene_modular_v2';

const DEFAULTS = {
  nickname: 'Gina',
  language: 'ja',
  pace: 'light',
  activeTab: 'today',
  savedLangs: [],
  scenarios: JSON.parse(JSON.stringify(DEFAULT_SCENARIOS)),
  vocabItems: JSON.parse(JSON.stringify(DEFAULT_VOCAB_ITEMS)),
  vocabBoxes: ['All', 'Phrases', 'Words'],
  checkinStats: { totalMinutes: 142, totalSessions: 14, checkedInToday: false },
  todayActivities: [],
  todaySeconds: 0,
  lastWelcomeDate: '',
  lastSeenVocabCount: DEFAULT_VOCAB_ITEMS.length,
  lastSeenSessions: 14,
  prevHomeVocabCount: DEFAULT_VOCAB_ITEMS.length,
  prevHomeSessions: 14,
  newestVocabId: null
};

export const state = loadState();

let sessionStartMs = Date.now();
let lastActivityMarkMs = Date.now();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULTS),
      ...parsed,
      scenarios: Array.isArray(parsed.scenarios) && parsed.scenarios.length ? parsed.scenarios : structuredClone(DEFAULT_SCENARIOS),
      vocabItems: Array.isArray(parsed.vocabItems) && parsed.vocabItems.length ? parsed.vocabItems : structuredClone(DEFAULT_VOCAB_ITEMS),
      vocabBoxes: Array.isArray(parsed.vocabBoxes) && parsed.vocabBoxes.length ? parsed.vocabBoxes : ['All', 'Phrases', 'Words']
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

export function markStudyStart() {
  lastActivityMarkMs = Date.now();
}

export function recordActivity(type, label, explicitSeconds = null) {
  const counts = ['save_word', 'scenario_answer', 'vocab_review'].includes(type);
  const nowMs = Date.now();
  const elapsedSec = explicitSeconds !== null
    ? Math.max(5, Math.round(explicitSeconds))
    : Math.max(8, Math.min(180, Math.round((nowMs - lastActivityMarkMs) / 1000)));
  lastActivityMarkMs = nowMs;

  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (counts) {
    state.todaySeconds = (state.todaySeconds || 0) + elapsedSec;
  }
  state.todayActivities.push({ type, label, seconds: elapsedSec, counts, time });
  saveState();
}

export function markVocabReviewed(vocabId) {
  const item = state.vocabItems.find(v => v.id === vocabId);
  if (item) {
    item.reviewCount = (item.reviewCount || 0) + 1;
    item.lastReviewedAt = Date.now();
    saveState();
  }
}

export function getValidTodayActivities() {
  return state.todayActivities.filter(a => a.counts);
}

export function getTodaySeconds() {
  return getValidTodayActivities().reduce((sum, a) => sum + (a.seconds || 0), 0);
}

export function getTodayMinutes() {
  const secs = getTodaySeconds();
  if (secs <= 0) return 0;
  return Math.max(1, Math.round(secs / 60));
}

export function formatDurationCompact(secs) {
  const s = Math.max(0, Math.round(secs || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
}
