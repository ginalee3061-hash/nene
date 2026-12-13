import { state, saveState, getValidTodayActivities, getTodayMinutes, getTodaySeconds, formatDurationCompact } from '../store.js';
import { playMechTick, playErrorBuzz, playStampThunk } from '../audio.js';

let ciState = {
  stage: 'printer', // 'printer' | 'machine'
  printed: false,
  crankPulled: false,
  closeupOpen: false,
  inserted: false,
  stamped: false,
  errorFlash: false
};

function formatStampDate(d = new Date()) {
  const months = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
  return `${months[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()}`;
}

function renderLibraryReceiptHtml(validActs, todayDurLabel, { compact = false, stamped = false } = {}) {
  const stampDate = formatStampDate();
  const rows = validActs.slice(0, compact ? 3 : 6);
  const fillerCount = Math.max(0, (compact ? 2 : 3) - rows.length);
  return `
    <div class="ci-lib-card">
      <div class="ci-lib-code-row"><span>812.54</span><span>N726F</span></div>
      <div class="ci-lib-title">NENE LANGUAGE LIBRARY</div>
      <div class="ci-lib-typewriter">
        <div>${stamped ? 'CHECKED IN ✓' : 'STUDY RECORD'}</div>
        <div>${escapeHtml(state.nickname || 'LEARNER').toUpperCase()}</div>
      </div>
      <div class="ci-lib-grid-head"><span>DATE</span><span>RECORD</span></div>
      <div class="ci-lib-rows">
        ${rows.map(a => `
          <div class="ci-lib-row">
            <span class="ci-lib-date-stamp">${a.time || stampDate}</span>
            <span class="ci-lib-hand">${escapeHtml(a.label)}</span>
          </div>
        `).join('')}
        <div class="ci-lib-row is-total">
          <span class="ci-lib-date-stamp is-red">${stampDate}</span>
          <span class="ci-lib-hand">+${todayDurLabel}</span>
        </div>
        ${Array.from({ length: fillerCount }).map(() => `
          <div class="ci-lib-row">
            <span class="ci-lib-date-stamp">&nbsp;</span>
            <span class="ci-lib-hand">&nbsp;</span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

export function renderCheckin(main, { showToast }) {
  const validActs = getValidTodayActivities();
  const hasValid = validActs.length > 0;
  const todaySecs = getTodaySeconds();
  const todayMins = getTodayMinutes();
  const todayDurLabel = formatDurationCompact(todaySecs);
  const totalTimeDisplay = state.checkinStats.totalMinutes + (ciState.stamped && !state.checkinStats.checkedInToday ? todayMins : 0);
  const totalSessDisplay = state.checkinStats.totalSessions + (ciState.stamped && !state.checkinStats.checkedInToday ? 1 : 0);

  const statusText = ciState.stage === 'printer'
    ? (ciState.printed
      ? '小票已打印 · 请下拉左侧手柄查看小票'
      : (hasValid ? `今日有效记录 ${validActs.length} 项 · 长按按钮出票` : '今日暂无有效学习行为 · 按钮将红灯提示'))
    : (ciState.stamped ? 'CHECKED IN ✓ · 今日打卡已完成' : '轻点悬浮小票 · 插入打卡机');

  main.innerHTML = `
    <div class="ci-viewport">
      <div class="ci-desk-stage ${ciState.stamped ? 'zoomed' : ''}" id="ci-desk-stage">
        <div class="ci-status-pill">${statusText}</div>

        <!-- Stage 1: Printer -->
        <div class="ci-printer-scene ${ciState.stage === 'machine' ? 'hidden-stage' : ''}">
          <div class="ci-printer-wrap ${ciState.errorFlash ? 'vibrating' : ''}" id="ci-printer-wrap">
            <div class="ci-receipt-slot-clip">
              <div class="ci-receipt-paper ${ciState.printed ? 'printed' : ''}" id="ci-receipt-paper">
                <img class="ci-paper-bg" src="./assets/paper_cut.png" alt="今日小票" />
                <div class="ci-paper-content">${renderLibraryReceiptHtml(validActs, todayDurLabel, { compact: true })}</div>
              </div>
            </div>

            <div class="ci-crank ${ciState.crankPulled ? 'pulled' : ''}" id="ci-crank" title="下拉手柄">
              <img src="./assets/printer_手柄.png" alt="手柄" />
            </div>
            <img class="ci-printer-body" src="./assets/printer_body_cut.png" alt="打印机" />
            <div class="ci-slot-lip"><img src="./assets/printer_打印.png" alt="" /></div>
            <div class="ci-light-wrap">
              <img class="ci-light-img ${ciState.errorFlash ? 'error' : (ciState.printed ? 'active' : '')}" id="ci-light-img" src="./assets/printer_light.png" alt="状态灯" />
            </div>
            <button class="ci-button-hit" id="ci-print-btn" title="长按打印今日小票">
              <img src="./assets/printer_button.png" alt="打印按钮" />
            </button>
          </div>
        </div>

        <!-- Stage 2: Check-in Machine -->
        <div class="ci-machine-scene ${ciState.stage === 'machine' ? 'active-stage' : ''}">
          <div class="ci-counters-bar">
            <div class="ci-counter-unit" id="ci-counter-time">
              ${buildDrumHtml(totalTimeDisplay, 4, 'time')}
              <div class="ci-counter-label">TOTAL TIME (MIN)</div>
            </div>
            <div class="ci-counter-unit" id="ci-counter-sessions">
              ${buildDrumHtml(totalSessDisplay, 3, 'sessions')}
              <div class="ci-counter-label">TOTAL SESSIONS</div>
            </div>
          </div>

          <div class="ci-machine-wrap">
            <div class="ci-floating-card-wrap ${ciState.stamped ? 'stamped' : (ciState.inserted ? 'inserting' : 'floating')}" id="ci-floating-card">
              <img class="ci-paper-bg" src="./assets/paper_cut.png" alt="打卡卡" />
              <div class="ci-paper-content">${renderLibraryReceiptHtml(validActs, todayDurLabel, { compact: true, stamped: ciState.stamped })}</div>
            </div>
            <img class="ci-machine-img" src="./assets/checkin_machine_cut.png" alt="打卡机" />
          </div>
        </div>

        <div class="ci-bottom-bar">
          ${ciState.stage === 'machine' ? `<button class="ci-chip-btn" id="ci-back-printer">← 返回打印机</button>` : `<span></span>`}
          <span class="ci-chip-btn" style="pointer-events:none;font-size:11px;">有效记录 ${validActs.length} · ${todayDurLabel}</span>
        </div>

        <!-- Dark Zoomed Receipt Close-Up -->
        <div class="ci-closeup-backdrop ${ciState.closeupOpen ? '' : 'hidden'}" id="ci-closeup-backdrop">
          <div class="ci-closeup-card">
            <img class="ci-paper-bg" src="./assets/paper_cut.png" alt="今日学习小票" />
            <div class="ci-paper-content" style="padding:4px 2px;">${renderLibraryReceiptHtml(validActs, todayDurLabel, { compact: false, stamped: ciState.stamped })}</div>
          </div>
          <div style="display:flex;gap:12px;margin-top:18px;">
            <button class="vintage-btn" id="ci-goto-machine-btn">前往打卡机 →</button>
          </div>
        </div>
      </div>
    </div>
  `;

  bindCheckinEvents(main, showToast, hasValid);
}

function buildDrumHtml(value, digits, key) {
  const padded = String(Math.max(0, value)).padStart(digits, '0').slice(-digits);
  return `
    <div class="ci-drum-window" data-drum-key="${key}" data-target="${padded}">
      ${padded.split('').map(() => `
        <div class="ci-drum-digit">
          <div class="ci-drum-strip">
            ${[0,1,2,3,4,5,6,7,8,9].map(n => `<span>${n}</span>`).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function animateDrum(unitEl, delayMs) {
  if (!unitEl) return;
  setTimeout(() => {
    unitEl.classList.add('visible');
    const win = unitEl.querySelector('.ci-drum-window');
    const target = win?.dataset.target || '0000';
    const strips = unitEl.querySelectorAll('.ci-drum-strip');
    strips.forEach((strip, idx) => {
      const digit = Number(target[idx] || 0);
      strip.classList.add('rolling');
      setTimeout(() => {
        strip.style.transform = `translateY(-${digit * 22}px)`;
        playMechTick(760 + idx * 55, 0.024, 0.05);
        setTimeout(() => strip.classList.remove('rolling'), 880);
      }, idx * 70);
    });
  }, delayMs);
}

function bindCheckinEvents(main, showToast, hasValid) {
  const printBtn = document.getElementById('ci-print-btn');
  const lightImg = document.getElementById('ci-light-img');
  let holdTimer = null;

  const triggerNoActivityError = () => {
    ciState.errorFlash = true;
    playErrorBuzz();
    renderCheckin(main, { showToast });
    showToast('今天还没有保存表达、回答情景或复习词汇哦');
    setTimeout(() => {
      ciState.errorFlash = false;
      renderCheckin(main, { showToast });
    }, 900);
  };

  const startPrint = () => {
    if (ciState.printed) {
      showToast('小票已打印，请下拉左侧手柄');
      return;
    }
    const paper = document.getElementById('ci-receipt-paper');
    paper?.classList.add('printing');
    [0, 260, 520, 780, 1020].forEach((ms, i) => {
      setTimeout(() => playMechTick(660 + i * 24, 0.028, 0.055), ms);
    });
    setTimeout(() => {
      ciState.printed = true;
      renderCheckin(main, { showToast });
    }, 1220);
  };

  printBtn?.addEventListener('pointerdown', () => {
    printBtn.classList.add('pressed');
    if (!hasValid) {
      triggerNoActivityError();
      return;
    }
    lightImg?.classList.add('holding');
    playMechTick(540, 0.022, 0.04);
    holdTimer = setTimeout(() => {
      holdTimer = null;
      startPrint();
    }, 340);
  });

  const releaseBtn = () => {
    printBtn?.classList.remove('pressed');
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
      if (hasValid && !ciState.printed) startPrint();
    }
  };
  printBtn?.addEventListener('pointerup', releaseBtn);
  printBtn?.addEventListener('pointercancel', releaseBtn);

  // Pull left crank handle -> dark zoomed receipt close-up
  const crank = document.getElementById('ci-crank');
  crank?.addEventListener('click', () => {
    if (!ciState.printed) {
      showToast('先长按打印按钮出票再拉手柄');
      return;
    }
    ciState.crankPulled = true;
    playMechTick(480, 0.05, 0.08);
    crank.classList.add('pulled');
    setTimeout(() => {
      ciState.closeupOpen = true;
      renderCheckin(main, { showToast });
    }, 340);
  });

  document.getElementById('ci-receipt-paper')?.addEventListener('click', () => {
    if (ciState.printed) showToast('请下拉左侧手柄查看小票');
  });

  document.getElementById('ci-goto-machine-btn')?.addEventListener('click', () => {
    ciState.closeupOpen = false;
    ciState.stage = 'machine';
    renderCheckin(main, { showToast });
  });

  document.getElementById('ci-back-printer')?.addEventListener('click', () => {
    ciState.stage = 'printer';
    renderCheckin(main, { showToast });
  });

  // Stage 2: Insert floating card -> stamp -> zoom -> staggered left then right drums
  document.getElementById('ci-floating-card')?.addEventListener('click', () => {
    if (ciState.stamped) {
      showToast('今日已完成打卡 ✓');
      return;
    }
    if (ciState.inserted) return;
    ciState.inserted = true;
    const cardEl = document.getElementById('ci-floating-card');
    cardEl?.classList.remove('floating');
    cardEl?.classList.add('inserting');
    playStampThunk();

    setTimeout(() => {
      ciState.stamped = true;
      if (!state.checkinStats.checkedInToday) {
        state.checkinStats.totalMinutes += getTodayMinutes();
        state.checkinStats.totalSessions += 1;
        state.checkinStats.checkedInToday = true;
        saveState();
      }
      renderCheckin(main, { showToast });

      // Staggered drums: left TOTAL TIME appears & finishes first, right TOTAL SESSIONS appears slightly later
      animateDrum(document.getElementById('ci-counter-time'), 120);
      animateDrum(document.getElementById('ci-counter-sessions'), 580);
    }, 820);
  });

  if (ciState.stage === 'machine' && ciState.stamped) {
    animateDrum(document.getElementById('ci-counter-time'), 60);
    animateDrum(document.getElementById('ci-counter-sessions'), 480);
  }
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
