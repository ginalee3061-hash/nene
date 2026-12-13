import { STARTER_CARDS } from '../data/seed.js';
import {
  state,
  saveState,
  recordActivity,
  getValidTodayActivities,
  getTodaySeconds,
  formatDurationCompact
} from '../store.js';
import { speakPhrase, playMechTick } from '../audio.js';

let homeMeaningOpen = false;

export function renderTraceMarksHtml(reviewCount = 0) {
  const count = Number(reviewCount || 0);
  if (count <= 0) return '';
  const dots = Math.min(3, count);
  let html = '<div class="vb-trace-marks" title="复习印记 ×' + count + '">';
  for (let i = 0; i < dots; i++) {
    html += '<span class="vb-trace-dot"></span>';
  }
  if (count >= 3) html += '<span class="vb-trace-ring"></span>';
  if (count >= 5) html += '<span class="vb-trace-seal"></span>';
  html += '</div>';
  return html;
}

export function renderHome(main, { onOpenScenario, onOpenVocabReview, onOpenQuest, showToast }) {
  const card = STARTER_CARDS[state.language] || STARTER_CARDS.ja;
  const validActs = getValidTodayActivities();
  const hasValid = validActs.length > 0;
  const todaySecs = getTodaySeconds();
  const isSaved = state.savedLangs.includes(state.language);

  const vocabCount = state.vocabItems.length;
  const sessions = state.checkinStats.totalSessions;
  const vocabDelta = vocabCount - (state.prevHomeVocabCount ?? vocabCount);
  const sessDelta = sessions - (state.prevHomeSessions ?? sessions);

  const pendingReview = state.vocabItems.filter(v => !v.reviewCount || v.reviewCount === 0);
  const latestVocab = state.newestVocabId
    ? state.vocabItems.find(v => v.id === state.newestVocabId)
    : state.vocabItems[0];

  const shelfItems = state.vocabItems.slice(0, 6);

  main.innerHTML = `
    <div class="hm-wrap">
      <!-- 1. Minimal Flip Counters (numbers + micro-icons only) -->
      <div class="hm-counters-row">
        <div class="hm-counter-box" id="hm-stat-specimens" title="收藏标本数">
          <div class="hm-counter-val-wrap">
            <span class="hm-counter-val ${vocabDelta > 0 ? 'is-flipping' : ''}">${String(vocabCount).padStart(2, '0')}</span>
            ${vocabDelta > 0 ? `<span class="hm-delta-chip">+${vocabDelta}</span>` : ''}
          </div>
          <span class="hm-counter-icon">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3 4 7.2v9.6L12 21l8-4.2V7.2L12 3Z"/></svg>
          </span>
        </div>

        <div class="hm-counter-box" id="hm-stat-sessions" title="累计打卡次数">
          <div class="hm-counter-val-wrap">
            <span class="hm-counter-val ${sessDelta > 0 ? 'is-flipping' : ''}">${String(sessions).padStart(2, '0')}</span>
            ${sessDelta > 0 ? `<span class="hm-delta-chip">+${sessDelta}</span>` : ''}
          </div>
          <span class="hm-counter-icon">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
        </div>

        <div class="hm-counter-box" id="hm-stat-today" title="今日真实练习时长">
          <div class="hm-counter-val-wrap">
            <span class="hm-counter-val">${todaySecs > 0 ? formatDurationCompact(todaySecs) : '0s'}</span>
          </div>
          <span class="hm-counter-icon">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>
          </span>
        </div>
      </div>

      <!-- 2. Focal Stationery Slip (tap to reveal meaning & save) -->
      <div class="hm-quiet-card ${hasValid ? 'is-softened' : ''}" id="hm-quiet-card">
        <div class="hm-card-tape"></div>
        ${hasValid ? `<span class="hm-done-stamp" title="今日已开启"></span>` : ''}

        <p class="hm-card-phrase">${escapeHtml(card.target)}</p>
        <div class="hm-card-reading">${escapeHtml(card.reading)}</div>

        ${homeMeaningOpen ? `
          <div class="hm-card-reveal">
            <span style="font-size:13px;color:#5B584E;line-height:1.45;">${escapeHtml(card.meaning)}</span>
            <button class="save-btn ${isSaved ? 'saved' : ''}" id="hm-save-btn">${isSaved ? '✓' : '+'}</button>
          </div>
        ` : ''}

        <div class="hm-card-bottom-row">
          <div class="hm-tap-dot-cue" aria-hidden="true"><span></span><span></span><span></span></div>
          <button class="audio-btn" id="hm-speak-btn" title="朗读">▶</button>
        </div>
      </div>

      <!-- 3. Deep Taupe Specimen Tray (interactive review + quest + trace chips) -->
      <div class="hm-tray-panel">
        <div class="hm-tray-head">
          <div class="hm-tray-dots">
            ${pendingReview.length > 0 ? `
              <button class="hm-pending-pill" id="hm-go-review-btn" title="开始打字复习">
                <span class="dot"></span>
                <span>${pendingReview.length} →</span>
              </button>
            ` : `<span style="width:8px;height:8px;border-radius:50%;background:#8BA088;display:inline-block;"></span>`}
          </div>

          <button class="hm-quest-dot-btn" id="hm-quest-btn" title="任务进度">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          </button>
        </div>

        <div class="hm-specimen-strip">
          ${shelfItems.map(item => {
            const isNewest = (vocabDelta > 0 || state.newestVocabId) && latestVocab && item.id === latestVocab.id;
            return `
              <div class="hm-specimen-chip ${isNewest ? 'is-newest' : ''}" data-hm-specimen="${item.id}">
                ${renderTraceMarksHtml(item.reviewCount)}
                <div class="hm-specimen-term">${escapeHtml(item.term)}</div>
                <div class="hm-specimen-meaning">${escapeHtml(item.meaning)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <!-- Minimal Floating Scenario Entry (Icon-only) -->
      <button class="hm-fab-main" id="hm-fab-main" title="进入情景对话">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
      </button>
    </div>
  `;

  if (vocabDelta !== 0 || sessDelta !== 0) {
    state.prevHomeVocabCount = vocabCount;
    state.prevHomeSessions = sessions;
    saveState();
  }

  document.getElementById('hm-quest-btn')?.addEventListener('click', () => {
    playMechTick(760, 0.02, 0.04);
    onOpenQuest?.();
  });

  document.getElementById('hm-stat-specimens')?.addEventListener('click', () => {
    playMechTick(760, 0.02, 0.04);
    onOpenVocabReview?.('quick-peek');
  });

  document.getElementById('hm-speak-btn').addEventListener('click', e => {
    e.stopPropagation();
    speakPhrase(card.target, card.speechLang, showToast);
  });

  document.getElementById('hm-quiet-card').addEventListener('click', () => {
    playMechTick(700, 0.016, 0.03);
    homeMeaningOpen = !homeMeaningOpen;
    renderHome(main, { onOpenScenario, onOpenVocabReview, onOpenQuest, showToast });
  });

  document.getElementById('hm-save-btn')?.addEventListener('click', e => {
    e.stopPropagation();
    if (state.savedLangs.includes(state.language)) {
      state.savedLangs = state.savedLangs.filter(l => l !== state.language);
      showToast('已移出');
    } else {
      state.savedLangs.push(state.language);
      recordActivity('save_word', `保存表达 · ${card.label}`);
      showToast('已收入词汇库');
    }
    saveState();
    renderHome(main, { onOpenScenario, onOpenVocabReview, onOpenQuest, showToast });
  });

  document.getElementById('hm-go-review-btn')?.addEventListener('click', () => {
    playMechTick(800, 0.024, 0.05);
    onOpenVocabReview?.('typing');
  });

  main.querySelectorAll('[data-hm-specimen]').forEach(el => {
    el.addEventListener('click', () => {
      playMechTick(760, 0.02, 0.04);
      onOpenVocabReview?.('quick-peek');
    });
  });

  document.getElementById('hm-fab-main').addEventListener('click', onOpenScenario);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
