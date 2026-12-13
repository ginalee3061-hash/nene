import { DEFAULT_SCENARIOS, DEFAULT_VOCAB_ITEMS } from './data/seed.js';

const STORAGE_KEY = 'koto_modular_v1';

const DEFAULTS = {
  nickname: 'Gina',
  language: 'ja',
  pace: 'light',
  activeTab: 'today',
  savedLangs: [],
  scenarios: JSON.parse(JSON.stringify(DEFAULT_SCENARIOS)),
  vocabItems: JSON.parse(JSON.stringify(DEFAULT_VOCAB_ITEMS)),
  checkinStats: { totalMinutes: 142, totalSessions: 14, checkedInToday: false },
  todayActivities: [
    { type: 'scenario_answer', label: '情景对话练习 · Ordering at a Restaurant', minutes: 6, counts: true, time: '07:05' }
  ]
};

export const state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULTS);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULTS),
      ...parsed,
      scenarios: Array.isArray(parsed.scenarios) && parsed.scenarios.length ? parsed.scenarios : structuredClone(DEFAULT_SCENARIOS),
      vocabItems: Array.isArray(parsed.vocabItems) && parsed.vocabItems.length ? parsed.vocabItems : structuredClone(DEFAULT_VOCAB_ITEMS)
    };
  } catch {
    return structuredClone(DEFAULTS);
  }
}

export function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch {}
}

export function recordActivity(type, label, minutes) {
  const counts = ['save_word', 'scenario_answer', 'vocab_review'].includes(type);
  const now = new Date();
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  state.todayActivities.push({ type, label, minutes, counts, time });
  saveState();
}

export function getValidTodayActivities() {
  return state.todayActivities.filter(a => a.counts);
}

export function getTodayMinutes() {
  return getValidTodayActivities().reduce((sum, a) => sum + (a.minutes || 0), 0);
}
