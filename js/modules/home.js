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
  let html = '<div class="vb-trace-marks" title="复习痕迹 ×' + count + '">';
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
      <div class="hm-session-bar">
        <div class="hm-session-left">
          <span class="hm-status-dot ${hasValid ? 'done' : ''}"></span>
          <span>${hasValid ? `${escapeHtml(state.nickname)} · 今日已完成 ${validActs.length} 项` : `${escapeHtml(state.nickname)} · 今日待开启`}</span>
        </div>
        <button class="ghost-btn" id="hm-quest-btn" style="padding:4px 10px;font-size:10.5px;">QUEST</button>
      </div>

      <!-- 1. Physical Flip Counters -->
      <div class="hm-counters-row">
        <div class="hm-counter-box">
          <span class="hm-counter-label">SPECIMENS</span>
          <div class="hm-counter-val-wrap">
            <span class="hm-counter-val ${vocabDelta > 0 ? 'is-flipping' : ''}">${String(vocabCount).padStart(3, '0')}</span>
            ${vocabDelta > 0 ? `<span class="hm-delta-chip">+${vocabDelta}</span>` : ''}
          </div>
        </div>
        <div class="hm-counter-box">
          <span class="hm-counter-label">SESSIONS</span>
          <div class="hm-counter-val-wrap">
            <span class="hm-counter-val ${sessDelta > 0 ? 'is-flipping' : ''}">${String(sessions).padStart(3, '0')}</span>
            ${sessDelta > 0 ? `<span class="hm-delta-chip">+${sessDelta}</span>` : ''}
          </div>
        </div>
        <div class="hm-counter-box">
          <span class="hm-counter-label">TODAY</span>
          <div class="hm-counter-val-wrap">
            <span class="hm-counter-val">${todaySecs > 0 ? formatDurationCompact(todaySecs) : '0s'}</span>
          </div>
        </div>
      </div>

      <!-- 2. Dynamic State Hero: Achievements if studied today, or Primary Entry if not -->
      ${hasValid ? `
        <div class="hm-achievement-card">
          <div>
            <div style="font-family:var(--font-mono);font-size:10px;letter-spacing:0.12em;opacity:0.78;margin-bottom:4px;">TODAY ACHIEVEMENT</div>
            <div style="font-size:15px;font-weight:600;margin-bottom:3px;">已完成 ${validActs.length} 次真实开口与复习</div>
            <div style="font-family:var(--font-mono);font-size:11px;opacity:0.82;">累计真实时长 ${formatDurationCompact(todaySecs)} · 可前往打卡机盖章</div>
          </div>
          <span style="font-size:22px;">✓</span>
        </div>
      ` : ''}

      <div class="hm-quiet-card ${hasValid ? 'is-softened' : 'is-primary-cta'}" id="hm-quiet-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:${hasValid ? '10px' : '16px'};">
          <span style="font-family:var(--font-mono);font-size:11px;color:${hasValid ? 'var(--ink-muted)' : 'var(--accent)'};font-weight:600;">
            ${hasValid ? `DAILY PHRASE · ${escapeHtml(card.scene)}` : `START TODAY · ${escapeHtml(card.scene)}`}
          </span>
          <button class="audio-btn" id="hm-speak-btn">▶ 听一句</button>
        </div>
        <p style="font-family:var(--font-serif);font-size:${hasValid ? '18px' : '23px'};line-height:1.45;margin:0 0 8px;">${escapeHtml(card.target)}</p>
        <div style="font-size:12.5px;color:var(--ink-muted);">${escapeHtml(card.reading)}</div>
        ${homeMeaningOpen ? `
          <div style="border-top:1px solid var(--border);margin-top:12px;padding-top:12px;">
            <div style="font-size:13.5px;margin-bottom:10px;">${escapeHtml(card.meaning)}</div>
            <div style="display:flex;justify-content:flex-end;">
              <button class="save-btn ${isSaved ? 'saved' : ''}" id="hm-save-btn">${isSaved ? '已收入词汇库' : '+ 收入词汇库'}</button>
            </div>
          </div>
        ` : `<div style="font-family:var(--font-mono);font-size:10.5px;color:var(--ink-muted);margin-top:12px;">TAP CARD · 查看释义与收藏</div>`}
      </div>

      <!-- 3. Pending Review Section (highlighted when items await review) -->
      ${pendingReview.length > 0 ? `
        <div class="hm-section-card is-urgent">
          <div class="hm-section-head">
            <span class="hm-section-title">AWAITING REVIEW · ${pendingReview.length} 待复习</span>
            <button class="vintage-btn" id="hm-go-review-btn" style="padding:5px 12px;font-size:11px;">立即复习 →</button>
          </div>
          <div style="font-size:12.5px;color:var(--ink-secondary);line-height:1.5;">
            「${escapeHtml(pendingReview[0].term)}」尚未留下复习纹样，轻点进入 Quick Peek 或打字强化记忆。
          </div>
        </div>
      ` : ''}

      <!-- 4. Specimen Shelf with Progressive Review Traces & Newest Highlight -->
      <div class="hm-section-card">
        <div class="hm-section-head">
          <span class="hm-section-title">${vocabDelta > 0 || state.newestVocabId ? 'NEWEST & SPECIMENS · 标本痕迹' : 'SPECIMEN ARCHIVE · 复习印记'}</span>
          <span style="font-family:var(--font-mono);font-size:10px;color:var(--ink-muted);">复习越多 · 纹样越丰富</span>
        </div>
        <div class="hm-specimen-strip">
          ${shelfItems.map(item => {
            const isNewest = (vocabDelta > 0 || state.newestVocabId) && latestVocab && item.id === latestVocab.id;
            return `
              <div class="hm-specimen-chip ${isNewest ? 'is-newest' : ''}" data-hm-specimen="${item.id}">
                ${renderTraceMarksHtml(item.reviewCount)}
                ${isNewest ? `<div style="font-family:var(--font-mono);font-size:9px;color:#A17A1A;font-weight:700;margin-bottom:2px;">NEW</div>` : ''}
                <div class="hm-specimen-term">${escapeHtml(item.term)}</div>
                <div class="hm-specimen-meaning">${escapeHtml(item.meaning)}</div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <button class="hm-fab-main" id="hm-fab-main" title="进入情景开口练习">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="hm-fab-label">开口练</span>
      </button>
    </div>
  `;

  // Sync previous counters after animation frame so next render knows if delta occurred
  if (vocabDelta !== 0 || sessDelta !== 0) {
    state.prevHomeVocabCount = vocabCount;
    state.prevHomeSessions = sessions;
    saveState();
  }

  document.getElementById('hm-quest-btn')?.addEventListener('click', () => {
    playMechTick(760, 0.02, 0.04);
    onOpenQuest?.();
  });

  document.getElementById('hm-speak-btn').addEventListener('click', e => {
    e.stopPropagation();
    speakPhrase(card.target, card.speechLang, showToast);
  });

  document.getElementById('hm-quiet-card').addEventListener('click', () => {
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
      showToast('已收入词汇库（计入今日打卡）');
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
