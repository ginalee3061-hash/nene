import { state, saveState } from '../store.js';
import { playMechTick } from '../audio.js';

export function showWelcomeOverlay({ onGoSecondTask, onClose }) {
  const overlay = document.getElementById('wl-overlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');

  const lastSc = state.scenarios[0]?.title || 'Ordering at a Restaurant';
  const sessions = state.checkinStats.totalSessions;
  const bodyLines = [
    '很高兴又见到你！',
    '你已经完成了第 1 步引导，随时准备开口就是最棒的开始。',
    sessions > 0
      ? `上次练习到「${lastSc}」，目前累计打卡 ${sessions} 天。`
      : '整个流程很轻盈：听一句 → 开口练 → 打卡留存。',
    '接下来去完成今天的第二个小任务吧。'
  ].join('\n');

  overlay.innerHTML = `
    <div class="wl-card-wrap">
      <div class="wl-card">
        <div class="wl-stars" id="wl-stars">
          <svg width="42" height="34" viewBox="0 0 42 34" fill="none">
            <path d="M14 2L16.8 11.2L26 14L16.8 16.8L14 26L11.2 16.8L2 14L11.2 11.2L14 2Z" fill="#FBF7C9"/>
            <path d="M34 4L35.4 8.6L40 10L35.4 11.4L34 16L32.6 11.4L28 10L32.6 8.6L34 4Z" fill="#FBF7C9"/>
          </svg>
        </div>
        <div class="wl-step-badge">1</div>
        <button class="wl-close-btn" id="wl-close-btn" aria-label="关闭">✕</button>
        <div>
          <div class="wl-greeting" id="wl-greeting">
            <span>Hi,</span>
            <input class="wl-nick-input" id="wl-nick-input" value="${state.nickname}" title="点击修改昵称" />
            <span>欢迎回来</span>
          </div>
          <div class="wl-typewriter" id="wl-typewriter"></div>
        </div>
        <div class="wl-cta-row" id="wl-cta-row">
          <button class="wl-task-btn" id="wl-task-btn">→ 去做第二个任务</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('wl-nick-input').addEventListener('change', e => {
    const val = e.target.value.trim();
    if (val) { state.nickname = val; saveState(); }
  });

  document.getElementById('wl-close-btn').addEventListener('click', () => {
    overlay.classList.add('hidden');
    onClose?.();
  });

  document.getElementById('wl-task-btn').addEventListener('click', () => {
    overlay.classList.add('hidden');
    onGoSecondTask?.();
  });

  // Sequence: 1. Greeting floats up -> 2. Typewriter character by character -> 3. Twinkle stars + CTA
  setTimeout(() => {
    document.getElementById('wl-greeting')?.classList.add('show');
    const tw = document.getElementById('wl-typewriter');
    if (!tw) return;
    let i = 0;
    const timer = setInterval(() => {
      if (overlay.classList.contains('hidden')) { clearInterval(timer); return; }
      tw.textContent = bodyLines.slice(0, i + 1);
      if (i % 4 === 0) playMechTick(980, 0.015, 0.02);
      i += 1;
      if (i >= bodyLines.length) {
        clearInterval(timer);
        document.getElementById('wl-stars')?.classList.add('visible');
        document.getElementById('wl-cta-row')?.classList.add('visible');
      }
    }, 28);
  }, 520);
}
