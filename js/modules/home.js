import { STARTER_CARDS } from '../data/seed.js';
import { state, saveState, recordActivity, getValidTodayActivities } from '../store.js';
import { speakPhrase } from '../audio.js';

let homeMeaningOpen = false;

export function renderHome(main, { onOpenScenario, showToast }) {
  const card = STARTER_CARDS[state.language] || STARTER_CARDS.ja;
  const hasValid = getValidTodayActivities().length > 0;
  const isSaved = state.savedLangs.includes(state.language);

  main.innerHTML = `
    <div class="hm-wrap">
      <div>
        <div class="hm-session-bar">
          <div class="hm-session-left">
            <span class="hm-status-dot ${hasValid ? 'done' : ''}"></span>
            <span>${hasValid ? `${state.nickname}，今日已开口` : `${state.nickname}，随时一句就好`}</span>
          </div>
          <span class="hm-session-num">SESSIONS · ${String(state.checkinStats.totalSessions).padStart(3, '0')}</span>
        </div>

        <div class="hm-quiet-card" id="hm-quiet-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:18px;">
            <span style="font-size:12px;color:var(--ink-muted);">${card.scene}</span>
            <button class="audio-btn" id="hm-speak-btn">▶ 听一句</button>
          </div>
          <p style="font-family:var(--font-serif);font-size:24px;line-height:1.48;margin:0 0 10px;">${card.target}</p>
          <div style="font-size:13px;color:var(--ink-muted);">${card.reading}</div>
          ${homeMeaningOpen ? `
            <div style="border-top:1px solid var(--border);margin-top:14px;padding-top:14px;">
              <div style="font-size:14px;margin-bottom:10px;">${card.meaning}</div>
              <div style="display:flex;justify-content:flex-end;">
                <button class="save-btn ${isSaved ? 'saved' : ''}" id="hm-save-btn">${isSaved ? '已收入词汇库' : '+ 收入词汇库'}</button>
              </div>
            </div>
          ` : `<div style="font-size:11.5px;color:var(--ink-muted);margin-top:14px;">轻点卡片查看含义</div>`}
        </div>
      </div>

      <button class="hm-fab-main" id="hm-fab-main" title="进入情景开口练习">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
        </svg>
        <span class="hm-fab-label">开口练</span>
      </button>
    </div>
  `;

  document.getElementById('hm-speak-btn').addEventListener('click', e => {
    e.stopPropagation();
    speakPhrase(card.target, card.speechLang, showToast);
  });

  document.getElementById('hm-quiet-card').addEventListener('click', () => {
    homeMeaningOpen = !homeMeaningOpen;
    renderHome(main, { onOpenScenario, showToast });
  });

  document.getElementById('hm-save-btn')?.addEventListener('click', e => {
    e.stopPropagation();
    if (state.savedLangs.includes(state.language)) {
      state.savedLangs = state.savedLangs.filter(l => l !== state.language);
      showToast('已移出');
    } else {
      state.savedLangs.push(state.language);
      recordActivity('save_word', `保存表达 · ${card.label}`, 3);
      showToast('已收入词汇库（计入今日打卡）');
    }
    saveState();
    renderHome(main, { onOpenScenario, showToast });
  });

  document.getElementById('hm-fab-main').addEventListener('click', onOpenScenario);
}
