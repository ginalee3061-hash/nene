import { STARTER_CARDS } from './data/seed.js';
import { state, saveState, markStudyStart } from './store.js';
import { isMuted, setMuted, playMechTick } from './audio.js';
import { shouldShowWelcome, showWelcomeOverlay } from './modules/welcome.js';
import { renderHome } from './modules/home.js';
import { renderScenario, openRandomScenario } from './modules/scenario.js';
import { renderCheckin } from './modules/checkin.js';
import { renderVocab, openVocabQuickReview } from './modules/vocab.js';

const shell = document.getElementById('app-shell');
const main = document.getElementById('app-main');
const langPill = document.getElementById('lang-pill');
const muteBtn = document.getElementById('mute-btn');
const toastEl = document.getElementById('toast');
let toastTimer = null;

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
}

function updateHeader() {
  const card = STARTER_CARDS[state.language] || STARTER_CARDS.ja;
  if (langPill) langPill.textContent = card.label;
  if (muteBtn) muteBtn.textContent = isMuted ? '🔇' : '🔊';
}

function setTab(tab) {
  state.activeTab = tab;
  saveState();
  markStudyStart();

  shell.classList.remove('scenario-mode', 'checkin-mode', 'vocab-mode');
  if (tab === 'scenario') shell.classList.add('scenario-mode');
  if (tab === 'checkin') shell.classList.add('checkin-mode');
  if (tab === 'vocab') shell.classList.add('vocab-mode');

  document.querySelectorAll('.tab-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  renderActiveTab();
}

function openQuestCard() {
  showWelcomeOverlay({
    onGoSecondTask: () => {
      const goScenario = Math.random() < 0.5;
      if (goScenario) {
        shell.classList.remove('checkin-mode', 'vocab-mode');
        shell.classList.add('scenario-mode');
        state.activeTab = 'scenario';
        document.querySelectorAll('.tab-item').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.tab === 'scenario');
        });
        markStudyStart();
        openRandomScenario(main, showToast);
        showToast('随机情景开口练');
      } else {
        setTab('vocab');
        showToast('词汇卡片复习');
      }
    },
    onClose: () => {
      renderActiveTab();
    }
  });
}

function renderActiveTab() {
  updateHeader();
  if (state.activeTab === 'today') {
    renderHome(main, {
      onOpenScenario: () => setTab('scenario'),
      onOpenVocabReview: (mode = 'quick-peek') => {
        state.activeTab = 'vocab';
        saveState();
        shell.classList.remove('scenario-mode', 'checkin-mode');
        shell.classList.add('vocab-mode');
        document.querySelectorAll('.tab-item').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.tab === 'vocab');
        });
        markStudyStart();
        openVocabQuickReview(main, { showToast, onJumpScenario: () => setTab('scenario') }, mode);
      },
      onOpenQuest: openQuestCard,
      showToast
    });
  } else if (state.activeTab === 'scenario') {
    renderScenario(main, { showToast });
  } else if (state.activeTab === 'vocab') {
    renderVocab(main, { showToast, onJumpScenario: () => setTab('scenario') });
  } else if (state.activeTab === 'checkin') {
    renderCheckin(main, { showToast });
  }
}

document.querySelectorAll('.tab-item').forEach(btn => {
  btn.addEventListener('click', () => {
    playMechTick(760, 0.02, 0.035);
    setTab(btn.dataset.tab);
  });
});

muteBtn?.addEventListener('click', () => {
  setMuted(!isMuted);
  updateHeader();
  showToast(isMuted ? '已静音' : '已开启机械音效');
});

langPill?.addEventListener('click', () => {
  const keys = Object.keys(STARTER_CARDS);
  const next = keys[(keys.indexOf(state.language) + 1) % keys.length];
  state.language = next;
  saveState();
  renderActiveTab();
  showToast(`已切换至 ${STARTER_CARDS[next].label}`);
});

// Boot: render Home, and show Welcome Quest Card conditionally (not blindly on every open)
setTab('today');
if (shouldShowWelcome()) {
  openQuestCard();
}
