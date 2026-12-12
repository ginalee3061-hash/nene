import { state, saveState, getValidTodayActivities, getTodayMinutes } from '../store.js';
import { playMechTick, playErrorBuzz, playStampThunk } from '../audio.js';

let ciState = {
  stage: 'printer', // 'printer' | 'machine'
  printed: false,
  crankPulled: false,
  closeupOpen: false,
  inserted: false,
  stamped: false,
  letterOpen: false,
  errorFlash: false
};

export function renderCheckin(main, { showToast }) {
  const validActs = getValidTodayActivities();
  const hasValid = validActs.length > 0;
  const todayMins = getTodayMinutes();
  const totalTimeDisplay = state.checkinStats.totalMinutes + (ciState.stamped && !state.checkinStats.checkedInToday ? todayMins : 0);
  const totalSessDisplay = state.checkinStats.totalSessions + (ciState.stamped && !state.checkinStats.checkedInToday ? 1 : 0);

  const statusText = ciState.stage === 'printer'
    ? (ciState.printed
      ? '小票已打印 · 请下拉左侧手柄查看小票'
      : (hasValid ? `今日有效记录 ${validActs.length} 项 · 长按按钮出票` : '今日暂无有效学习行为 · 按钮将红灯提示'))
    : (ciState.stamped ? '打卡成功 · 点击小票查看今日信件' : '轻点悬浮小票 · 插入打卡机');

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
                <div class="ci-paper-content">
                  <div style="font-weight:700;letter-spacing:0.08em;text-align:center;margin-bottom:6px;">KOTO RECEIPT</div>
                  <div style="border-top:1px dashed #999;padding-top:5px;font-size:9.5px;line-height:1.45;">
                    ${validActs.slice(0, 3).map(a => `<div>• ${escapeHtml(a.label)} (${a.minutes}m)</div>`).join('')}
                  </div>
                  <div style="margin-top:auto;border-top:1px dashed #999;padding-top:5px;display:flex;justify-content:space-between;font-weight:600;">
                    <span>TODAY</span><span>${todayMins} MIN</span>
                  </div>
                </div>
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
              <div class="ci-paper-content">
                <div style="font-weight:700;text-align:center;margin-bottom:4px;">${ciState.stamped ? 'CHECKED IN ✓' : 'READY TO STAMP'}</div>
                <div style="font-size:9px;color:#555;text-align:center;">${new Date().toISOString().slice(0, 10)}</div>
                <div style="margin-top:auto;font-weight:700;text-align:center;font-size:12px;">+${todayMins} MIN</div>
              </div>
            </div>
            <img class="ci-machine-img" src="./assets/checkin_machine_cut.png" alt="打卡机" />
          </div>
        </div>

        <div class="ci-bottom-bar">
          ${ciState.stage === 'machine' ? `<button class="ci-chip-btn" id="ci-back-printer">← 返回打印机</button>` : `<span></span>`}
          <span class="ci-chip-btn" style="pointer-events:none;font-size:11px;">有效记录 ${validActs.length} · ${todayMins} 分钟</span>
        </div>

        <!-- Dark Zoomed Receipt Close-Up (image_b4a388.jpg right) -->
        <div class="ci-closeup-backdrop ${ciState.closeupOpen ? '' : 'hidden'}" id="ci-closeup-backdrop">
          <div class="ci-closeup-card">
            <img class="ci-paper-bg" src="./assets/paper_cut.png" alt="今日学习小票" />
            <div class="ci-paper-content" style="padding:8px 6px;">
              <div style="font-size:15px;font-weight:700;text-align:center;margin-bottom:4px;">今日学习小票</div>
              <div style="font-size:10.5px;color:#71716A;text-align:center;margin-bottom:10px;">${new Date().toISOString().slice(0, 10)} · ${escapeHtml(state.nickname)}</div>
              <div style="border-top:1px dashed #999;border-bottom:1px dashed #999;padding:8px 0;flex:1;overflow-y:auto;font-size:11.5px;line-height:1.6;">
                ${validActs.map(a => `
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <span>${escapeHtml(a.label)}</span>
                    <strong>${a.minutes}m</strong>
                  </div>
                `).join('')}
              </div>
              <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-top:8px;">
                <span>TOTAL TODAY</span><span>${todayMins} MIN</span>
              </div>
            </div>
          </div>
          <div style="display:flex;gap:12px;margin-top:18px;">
            <button class="vintage-btn" id="ci-goto-machine-btn">前往打卡机 →</button>
          </div>
        </div>

        <!-- Burgundy Velvet Envelope (letter_cut.png) -->
        <div class="ci-letter-backdrop ${ciState.letterOpen ? '' : 'hidden'}" id="ci-letter-backdrop">
          <div class="ci-letter-wrap">
            <img class="ci-letter-img" src="./assets/letter_cut.png" alt="纪念信封" />
            <div class="ci-letter-overlay-content">
              <div style="font-family:var(--font-serif);font-size:15px;font-weight:700;color:#2A2622;margin-bottom:4px;">今日学习留念</div>
              <div style="font-size:10.5px;color:#6E675E;margin-bottom:8px;">${new Date().toISOString().slice(0, 10)} · 第 ${totalSessDisplay} 次打卡</div>
              <div style="font-size:11px;line-height:1.55;color:#3E3933;">
                今天共完成 <strong>${validActs.length}</strong> 项真实学习记录，累计 <strong>${todayMins}</strong> 分钟。<br/>
                不用追赶进度，这一小张回执已经足够珍贵。
              </div>
              <button class="vintage-btn" id="ci-close-letter-btn" style="margin-top:10px;padding:5px 12px;font-size:11px;">收好信封</button>
            </div>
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
      ciState.letterOpen = true;
      renderCheckin(main, { showToast });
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

  document.getElementById('ci-close-letter-btn')?.addEventListener('click', () => {
    ciState.letterOpen = false;
    renderCheckin(main, { showToast });
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
