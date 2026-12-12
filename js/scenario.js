import { state, saveState, recordActivity } from '../store.js';
import { playMechTick, speakPhrase } from '../audio.js';

let scState = {
  view: 'home', // 'home' | 'detail'
  searchQuery: '',
  selectedCatId: null,
  selectedDlgId: null,
  editModalOpen: false,
  longPressCatId: null,
  cardJiggleMode: false,
  swipedCatId: null,
  editingCatId: null,
  editingDlgId: null,
  detailBlurred: true,
  deepMode: false,
  historyOpen: false,
  detailEditing: false
};

export function renderScenario(main, { showToast }) {
  if (scState.view === 'detail') {
    renderDetail(main, showToast);
  } else {
    renderHome(main, showToast);
  }
}

export function openRandomScenario(main, showToast) {
  const cats = state.scenarios;
  if (!cats.length) {
    scState.view = 'home';
    renderScenario(main, { showToast });
    return;
  }
  const cat = cats[Math.floor(Math.random() * cats.length)];
  const dlg = cat.dialogues[Math.floor(Math.random() * cat.dialogues.length)];
  if (dlg) {
    scState.selectedCatId = cat.id;
    scState.selectedDlgId = dlg.id;
    scState.view = 'detail';
    scState.detailBlurred = true;
    scState.deepMode = false;
    scState.historyOpen = false;
    scState.detailEditing = false;
  } else {
    scState.view = 'home';
  }
  renderScenario(main, { showToast });
}

function getFilteredCategories() {
  const q = scState.searchQuery.trim().toLowerCase();
  if (!q) return state.scenarios;
  return state.scenarios.filter(cat =>
    cat.title.toLowerCase().includes(q) ||
    cat.dialogues.some(d =>
      d.partnerText.toLowerCase().includes(q) ||
      d.userReply.toLowerCase().includes(q)
    )
  );
}

function renderHome(main, showToast) {
  const cats = getFilteredCategories();
  main.innerHTML = `
    <div class="sc-home-wrap">
      <h1 class="sc-heading">Scenario.</h1>
      <div class="sc-search-bar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#BFC7AC" stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.35-4.35"></path>
        </svg>
        <input id="sc-search-input" type="text" placeholder="搜索场景或句子..." value="${escapeHtml(scState.searchQuery)}" />
        ${scState.searchQuery ? `<button class="sc-search-clear" id="sc-search-clear">✕</button>` : ''}
      </div>

      <div class="sc-png-folder-wrap">
        <div class="sc-png-cat-list">
          ${cats.length ? cats.map(cat => `
            <button class="sc-png-cat-row" data-cat-id="${cat.id}">
              <span class="sc-png-cat-title">${escapeHtml(cat.title)}</span>
              <span class="sc-png-cat-badge">${String(cat.dialogues.length).padStart(2, '0')}</span>
            </button>
          `).join('') : `<div style="color:#8B7E72;font-size:13px;text-align:center;margin-top:32px;">没有匹配的场景，试试清空搜索词</div>`}
        </div>
        <div class="sc-png-bottom-wave">
          <img src="./assets/对话文件夹背景按钮下方.png" alt="" />
        </div>
        <button class="sc-png-edit-btn" id="sc-open-edit-btn" title="管理场景文件夹">
          <img src="./assets/对话文件夹按钮.png" alt="编辑场景" />
        </button>
      </div>
    </div>

    <div class="sc-modal-backdrop ${scState.editModalOpen ? '' : 'hidden'}" id="sc-modal-backdrop">
      ${renderEditModalContent()}
    </div>
  `;

  bindHomeEvents(main, showToast);
}

function renderEditModalContent() {
  const isLong = Boolean(scState.longPressCatId);
  const cats = state.scenarios;

  return `
    <div class="sc-edit-modal-sheet ${isLong ? 'longpress-mode' : ''}" id="sc-edit-sheet">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <span style="font-size:12px;color:${isLong ? '#E5E2D9' : '#7A7167'};">
          ${isLong ? '左右滑动浏览便签 · 点击卡片直接练习' : '点击文字改名 · 左滑删除 · 长按展开便签'}
        </span>
        <button id="sc-close-modal-btn" style="border:none;background:transparent;font-size:18px;cursor:pointer;color:${isLong ? '#F7F5EE' : '#7A7167'};">✕</button>
      </div>

      ${cats.map(cat => {
        const isActiveLong = scState.longPressCatId === cat.id;
        const dimmed = isLong && !isActiveLong;
        const swiped = scState.swipedCatId === cat.id;
        const isRenaming = scState.editingCatId === cat.id;

        return `
          <div class="sc-swipe-wrap ${dimmed ? 'dimmed' : ''}" data-swipe-cat="${cat.id}">
            <button class="sc-swipe-del" data-del-cat="${cat.id}" title="删除类别">
              <img src="./assets/delete_icon.png" alt="删除" />
            </button>
            <div class="sc-swipe-foreground ${swiped ? 'swiped' : ''}" data-fg-cat="${cat.id}">
              <div class="sc-png-cat-row" style="cursor:grab;">
                ${isRenaming ? `
                  <input class="sc-inline-cat-input" id="sc-cat-rename-input" value="${escapeHtml(cat.title)}" />
                ` : `
                  <span class="sc-png-cat-title" data-rename-cat="${cat.id}">${escapeHtml(cat.title)}</span>
                `}
                <span class="sc-png-cat-badge">${String(cat.dialogues.length).padStart(2, '0')}</span>
              </div>
            </div>
          </div>

          ${isActiveLong ? renderHorizontalDialogues(cat) : ''}
        `;
      }).join('')}

      <div style="display:flex;justify-content:space-between;align-items:center;margin-top:16px;padding-top:12px;border-top:1px solid ${isLong ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)'};">
        ${isLong ? `
          <button id="sc-toggle-jiggle-btn" class="vintage-btn" style="padding:6px 14px;font-size:12px;">
            ${scState.cardJiggleMode ? '完成编辑' : '编辑'}
          </button>
          <button id="sc-exit-longpress-btn" class="ghost-btn" style="color:#F7F5EE;font-size:12px;">收起列表</button>
        ` : `
          <button id="sc-add-cat-btn" class="vintage-btn" style="padding:7px 14px;font-size:12px;">+ 新建场景类别</button>
          <span style="font-size:11px;color:#8D8378;">共 ${cats.length} 个类别</span>
        `}
      </div>
    </div>
  `;
}

function renderHorizontalDialogues(cat) {
  return `
    <div class="sc-dlg-hscroll" id="sc-dlg-hscroll">
      ${cat.dialogues.map(dlg => {
        const isEditingThis = scState.editingDlgId === dlg.id;
        return `
          <div class="sc-dlg-mini-card ${scState.cardJiggleMode ? 'jiggle' : ''}" data-mini-dlg="${dlg.id}" data-mini-cat="${cat.id}">
            <div class="sc-dlg-tape"></div>
            ${scState.cardJiggleMode ? `
              <button class="sc-dlg-mini-del" data-del-dlg="${dlg.id}" data-del-dlg-cat="${cat.id}" title="删除对话">
                <img src="./assets/delete_icon.png" alt="删除" />
              </button>
            ` : ''}

            ${isEditingThis ? `
              <input class="sc-field" id="sc-mini-partner-input" value="${escapeHtml(dlg.partnerText)}" placeholder="对方台词" />
              <input class="sc-field" id="sc-mini-user-input" value="${escapeHtml(dlg.userReply)}" placeholder="你的回应" />
              <div style="display:flex;justify-content:flex-end;gap:6px;">
                <button class="vintage-btn" id="sc-mini-save-btn" style="padding:4px 10px;font-size:11px;">保存</button>
              </div>
            ` : `
              <div class="sc-dlg-tri-row">
                <img class="sc-dlg-tri-icon" src="./assets/三角形.png" alt="" />
                <span>${escapeHtml(truncate(dlg.partnerText, 44))}</span>
              </div>
              <div class="sc-dlg-tri-row" style="margin-bottom:0;justify-content:space-between;color:#8D866E;">
                <span>${escapeHtml(truncate(dlg.userReply, 40))}</span>
                <img class="sc-dlg-tri-icon" src="./assets/三角形.png" style="transform:rotate(180deg);" alt="" />
              </div>
            `}
          </div>
        `;
      }).join('')}

      <button class="sc-dlg-add-blank" id="sc-dlg-add-blank" data-add-cat="${cat.id}" title="新增一条对话">
        <span>+</span>
        <span style="font-size:11px;">新增对话</span>
      </button>
    </div>
  `;
}

function bindHomeEvents(main, showToast) {
  const searchInput = document.getElementById('sc-search-input');
  searchInput?.addEventListener('input', e => {
    scState.searchQuery = e.target.value;
    renderHome(main, showToast);
    const nextInput = document.getElementById('sc-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  document.getElementById('sc-search-clear')?.addEventListener('click', () => {
    scState.searchQuery = '';
    renderHome(main, showToast);
  });

  main.querySelectorAll('.sc-png-cat-list .sc-png-cat-row').forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = state.scenarios.find(c => c.id === btn.dataset.catId);
      if (!cat) return;
      if (!cat.dialogues.length) {
        scState.editModalOpen = true;
        scState.longPressCatId = cat.id;
        renderHome(main, showToast);
        return;
      }
      scState.selectedCatId = cat.id;
      scState.selectedDlgId = cat.dialogues[0].id;
      scState.view = 'detail';
      scState.detailBlurred = true;
      scState.deepMode = false;
      scState.historyOpen = false;
      renderScenario(main, { showToast });
    });
  });

  document.getElementById('sc-open-edit-btn')?.addEventListener('click', () => {
    playMechTick(760, 0.025, 0.04);
    scState.editModalOpen = true;
    scState.longPressCatId = null;
    scState.cardJiggleMode = false;
    scState.swipedCatId = null;
    renderHome(main, showToast);
  });

  const backdrop = document.getElementById('sc-modal-backdrop');
  backdrop?.addEventListener('click', e => {
    if (e.target === backdrop) {
      scState.editModalOpen = false;
      scState.longPressCatId = null;
      scState.cardJiggleMode = false;
      scState.editingCatId = null;
      scState.editingDlgId = null;
      renderHome(main, showToast);
    }
  });

  document.getElementById('sc-close-modal-btn')?.addEventListener('click', () => {
    scState.editModalOpen = false;
    scState.longPressCatId = null;
    scState.cardJiggleMode = false;
    scState.editingCatId = null;
    scState.editingDlgId = null;
    renderHome(main, showToast);
  });

  document.getElementById('sc-exit-longpress-btn')?.addEventListener('click', () => {
    scState.longPressCatId = null;
    scState.cardJiggleMode = false;
    scState.editingDlgId = null;
    renderHome(main, showToast);
  });

  document.getElementById('sc-toggle-jiggle-btn')?.addEventListener('click', () => {
    scState.cardJiggleMode = !scState.cardJiggleMode;
    scState.editingDlgId = null;
    playMechTick(820, 0.02, 0.04);
    renderHome(main, showToast);
  });

  document.getElementById('sc-add-cat-btn')?.addEventListener('click', () => {
    const newId = `sc_${Date.now()}`;
    state.scenarios.push({
      id: newId,
      title: 'New Scenario',
      dialogues: [
        {
          id: `dlg_${Date.now()}`,
          partnerName: 'Annie',
          partnerText: 'How can I help you today?',
          userReply: 'I would like to check if you have a table for two.',
          history: []
        }
      ]
    });
    saveState();
    scState.editingCatId = newId;
    renderHome(main, showToast);
    showToast('已新增场景类别，可直接修改名称');
  });

  // Swipe left + Long press on category rows inside Edit Modal
  main.querySelectorAll('.sc-swipe-foreground').forEach(fg => {
    const catId = fg.dataset.fgCat;
    let startX = 0;
    let pressTimer = null;
    let moved = false;

    fg.addEventListener('pointerdown', e => {
      if (e.target.closest('input')) return;
      startX = e.clientX;
      moved = false;
      pressTimer = setTimeout(() => {
        if (!moved) {
          scState.longPressCatId = catId;
          scState.swipedCatId = null;
          scState.cardJiggleMode = false;
          playMechTick(620, 0.03, 0.06);
          renderHome(main, showToast);
        }
      }, 430);
    });

    fg.addEventListener('pointermove', e => {
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 10) {
        moved = true;
        clearTimeout(pressTimer);
      }
      if (dx < -34) {
        scState.swipedCatId = catId;
        fg.classList.add('swiped');
      } else if (dx > 24 && scState.swipedCatId === catId) {
        scState.swipedCatId = null;
        fg.classList.remove('swiped');
      }
    });

    const cancelPress = () => clearTimeout(pressTimer);
    fg.addEventListener('pointerup', cancelPress);
    fg.addEventListener('pointercancel', cancelPress);
  });

  // Inline rename category
  main.querySelectorAll('[data-rename-cat]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      scState.editingCatId = el.dataset.renameCat;
      renderHome(main, showToast);
      const inp = document.getElementById('sc-cat-rename-input');
      inp?.focus();
      inp?.select();
    });
  });

  const renameInput = document.getElementById('sc-cat-rename-input');
  if (renameInput) {
    const commitRename = () => {
      const cat = state.scenarios.find(c => c.id === scState.editingCatId);
      const val = renameInput.value.trim();
      if (cat && val) {
        cat.title = val;
        saveState();
      }
      scState.editingCatId = null;
      renderHome(main, showToast);
    };
    renameInput.addEventListener('blur', commitRename);
    renameInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') commitRename();
    });
  }

  // Delete category
  main.querySelectorAll('[data-del-cat]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const catId = btn.dataset.delCat;
      state.scenarios = state.scenarios.filter(c => c.id !== catId);
      if (scState.longPressCatId === catId) scState.longPressCatId = null;
      scState.swipedCatId = null;
      saveState();
      playMechTick(500, 0.03, 0.05);
      renderHome(main, showToast);
      showToast('已删除场景类别');
    });
  });

  // Mini white dialogue cards in horizontal scroll:
  // Normal mode -> jump directly to dialogue detail practice page
  // Jiggle edit mode -> click card to edit text, click delete_icon to delete
  main.querySelectorAll('.sc-dlg-mini-card').forEach(cardEl => {
    cardEl.addEventListener('click', e => {
      if (e.target.closest('[data-del-dlg]') || e.target.closest('input') || e.target.closest('#sc-mini-save-btn')) return;
      const dlgId = cardEl.dataset.miniDlg;
      const catId = cardEl.dataset.miniCat;

      if (scState.cardJiggleMode) {
        scState.editingDlgId = dlgId;
        renderHome(main, showToast);
      } else {
        scState.editModalOpen = false;
        scState.longPressCatId = null;
        scState.selectedCatId = catId;
        scState.selectedDlgId = dlgId;
        scState.view = 'detail';
        scState.detailBlurred = true;
        scState.deepMode = false;
        scState.historyOpen = false;
        renderScenario(main, { showToast });
      }
    });
  });

  document.getElementById('sc-mini-save-btn')?.addEventListener('click', e => {
    e.stopPropagation();
    const cat = state.scenarios.find(c => c.id === scState.longPressCatId);
    const dlg = cat?.dialogues.find(d => d.id === scState.editingDlgId);
    if (dlg) {
      const pVal = document.getElementById('sc-mini-partner-input')?.value.trim();
      const uVal = document.getElementById('sc-mini-user-input')?.value.trim();
      if (pVal) dlg.partnerText = pVal;
      if (uVal) dlg.userReply = uVal;
      saveState();
      showToast('对话卡片已更新');
    }
    scState.editingDlgId = null;
    renderHome(main, showToast);
  });

  main.querySelectorAll('[data-del-dlg]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const cat = state.scenarios.find(c => c.id === btn.dataset.delDlgCat);
      if (cat) {
        cat.dialogues = cat.dialogues.filter(d => d.id !== btn.dataset.delDlg);
        saveState();
        playMechTick(500, 0.03, 0.05);
        renderHome(main, showToast);
        showToast('已删除该条对话');
      }
    });
  });

  // Blank '+' card at end of horizontal scroll
  document.getElementById('sc-dlg-add-blank')?.addEventListener('click', e => {
    const cat = state.scenarios.find(c => c.id === e.currentTarget.dataset.addCat);
    if (!cat) return;
    const newDlgId = `dlg_${Date.now()}`;
    cat.dialogues.push({
      id: newDlgId,
      partnerName: 'Annie',
      partnerText: 'Excuse me, is this seat taken?',
      userReply: 'No, not at all. Please go ahead!',
      history: []
    });
    saveState();
    scState.cardJiggleMode = true;
    scState.editingDlgId = newDlgId;
    renderHome(main, showToast);
    showToast('已添加新对话便签');
  });
}

function renderDetail(main, showToast) {
  const cat = state.scenarios.find(c => c.id === scState.selectedCatId) || state.scenarios[0];
  if (!cat || !cat.dialogues.length) {
    scState.view = 'home';
    renderHome(main, showToast);
    return;
  }
  const dlgIdx = Math.max(0, cat.dialogues.findIndex(d => d.id === scState.selectedDlgId));
  const dlg = cat.dialogues[dlgIdx];
  const idxNum = String(dlgIdx + 1).padStart(2, '0');

  main.innerHTML = `
    <div class="sc-detail-stage ${scState.deepMode ? 'deep-mode' : ''}" id="sc-detail-stage">
      <div class="sc-white-sheet">
        <div class="sc-sheet-scroll">
          <div class="sc-detail-topbar">
            <button class="sc-back-btn" id="sc-detail-back">←</button>
            <span class="sc-detail-title">${escapeHtml(cat.title)}/${idxNum}</span>
          </div>

          <div class="sc-partner-row">
            <div class="sc-avatar-col">
              <div class="sc-avatar-circle">${escapeHtml((dlg.partnerName || 'A').slice(0, 1))}</div>
              ${scState.deepMode ? `<span class="sc-avatar-name">${escapeHtml(dlg.partnerName || 'Annie')}</span>` : ''}
            </div>
            <div class="sc-partner-bubble" id="sc-partner-bubble" title="点击朗读">
              ${scState.detailEditing
                ? `<textarea class="sc-field" id="sc-edit-partner">${escapeHtml(dlg.partnerText)}</textarea>`
                : escapeHtml(dlg.partnerText)}
            </div>
          </div>

          <div class="sc-user-row">
            <div class="sc-user-bubble" id="sc-user-bubble">
              ${scState.detailEditing
                ? `<textarea class="sc-field" id="sc-edit-user" style="margin-bottom:0;">${escapeHtml(dlg.userReply)}</textarea>`
                : `
                  <div class="sc-user-text ${scState.detailBlurred ? 'blurred' : ''}">${escapeHtml(dlg.userReply)}</div>
                  <div class="sc-blur-hint">${scState.detailBlurred ? '轻点揭晓参考回答' : '轻点收起模糊 · 再次朗读'}</div>
                `}
            </div>
          </div>

          ${scState.detailEditing ? `
            <div style="display:flex;justify-content:flex-end;gap:10px;margin-bottom:14px;">
              <button class="ghost-btn" id="sc-cancel-edit-detail">取消</button>
              <button class="vintage-btn" id="sc-save-edit-detail">保存修改</button>
            </div>
          ` : ''}

          <div class="sc-action-row sc-chill-only">
            <button class="sc-icon-action" id="sc-prev-dlg" title="上一句">←</button>
            <div class="sc-tool-group">
              <button class="sc-icon-action" id="sc-toggle-history" title="练习记录">↺</button>
              <button class="sc-icon-action" id="sc-toggle-edit-detail" title="编辑对话">✎</button>
            </div>
            <button class="sc-icon-action" id="sc-next-dlg" title="下一句 / 打卡计入">→</button>
          </div>

          <div class="sc-history-drawer ${scState.historyOpen ? 'open' : ''} sc-chill-only">
            ${(dlg.history && dlg.history.length) ? dlg.history.slice().reverse().map(h => `
              <div class="sc-history-card">
                <div class="sc-history-top">
                  <span style="color:var(--ink-muted);">${escapeHtml(h.date)}</span>
                  ${h.score ? `<span class="sc-history-score">${h.score}</span>` : ''}
                </div>
                <div style="font-size:13px;margin-bottom:4px;">${escapeHtml(h.answer)}</div>
                ${h.os ? `<div style="font-size:12px;color:var(--ink-secondary);">${escapeHtml(h.os)}</div>` : ''}
              </div>
            `).join('') : `<div style="font-size:12px;color:var(--ink-muted);text-align:center;padding:12px 0;">还没有练习记录，切换到深度测试模式保存 AI 反馈吧</div>`}
          </div>

          <div class="sc-deep-panel">
            <div class="sc-deep-grid">
              <button class="sc-copy-ai-btn" id="sc-copy-ai-btn">复制问AI ❐</button>
              <div>
                <div style="font-size:11.5px;color:#52525B;margin-bottom:6px;">粘贴 AI 的反馈</div>
                <textarea class="sc-paste-box" id="sc-ai-feedback-input" placeholder="把你练习的回答或 AI 点评粘贴到这里..."></textarea>
                <div style="display:flex;justify-content:flex-end;margin-top:8px;">
                  <button class="ghost-btn" id="sc-save-deep-btn" style="font-size:12px;font-weight:600;">save</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button class="sc-mode-toggle" id="sc-mode-toggle" title="切换 Chill / 深度测试模式">
        <span class="sc-mode-thumb"></span>
      </button>
    </div>
  `;

  document.getElementById('sc-detail-back').addEventListener('click', () => {
    scState.view = 'home';
    renderHome(main, showToast);
  });

  document.getElementById('sc-partner-bubble').addEventListener('click', () => {
    if (!scState.detailEditing) speakPhrase(dlg.partnerText, 'en-US', showToast);
  });

  document.getElementById('sc-user-bubble').addEventListener('click', () => {
    if (scState.detailEditing) return;
    if (scState.detailBlurred) {
      scState.detailBlurred = false;
      renderDetail(main, showToast);
    } else {
      speakPhrase(dlg.userReply, 'en-US', showToast);
    }
  });

  document.getElementById('sc-prev-dlg')?.addEventListener('click', () => {
    const prev = (dlgIdx - 1 + cat.dialogues.length) % cat.dialogues.length;
    scState.selectedDlgId = cat.dialogues[prev].id;
    scState.detailBlurred = true;
    renderDetail(main, showToast);
  });

  document.getElementById('sc-next-dlg')?.addEventListener('click', () => {
    recordActivity('scenario_answer', `情景对话练习 · ${cat.title}`, 5);
    const next = (dlgIdx + 1) % cat.dialogues.length;
    scState.selectedDlgId = cat.dialogues[next].id;
    scState.detailBlurred = true;
    renderDetail(main, showToast);
    showToast('已完成本句练习（计入今日打卡）');
  });

  document.getElementById('sc-toggle-history')?.addEventListener('click', () => {
    scState.historyOpen = !scState.historyOpen;
    renderDetail(main, showToast);
  });

  document.getElementById('sc-toggle-edit-detail')?.addEventListener('click', () => {
    scState.detailEditing = !scState.detailEditing;
    renderDetail(main, showToast);
  });

  document.getElementById('sc-cancel-edit-detail')?.addEventListener('click', () => {
    scState.detailEditing = false;
    renderDetail(main, showToast);
  });

  document.getElementById('sc-save-edit-detail')?.addEventListener('click', () => {
    const p = document.getElementById('sc-edit-partner')?.value.trim();
    const u = document.getElementById('sc-edit-user')?.value.trim();
    if (p) dlg.partnerText = p;
    if (u) dlg.userReply = u;
    saveState();
    scState.detailEditing = false;
    renderDetail(main, showToast);
    showToast('已更新对话内容');
  });

  document.getElementById('sc-mode-toggle').addEventListener('click', () => {
    playMechTick(780, 0.025, 0.05);
    scState.deepMode = !scState.deepMode;
    renderDetail(main, showToast);
  });

  document.getElementById('sc-copy-ai-btn')?.addEventListener('click', () => {
    const promptText = `场景：${cat.title}\n对方(${dlg.partnerName || 'Annie'})：${dlg.partnerText}\n参考回答：${dlg.userReply}\n请用温和自然的口吻帮我检查我的回答是否地道，并给出1条更自然的小建议。`;
    navigator.clipboard?.writeText(promptText).catch(() => {});
    showToast('已复制提问模板，可粘贴给 AI');
  });

  document.getElementById('sc-save-deep-btn')?.addEventListener('click', () => {
    const feedback = document.getElementById('sc-ai-feedback-input')?.value.trim();
    if (!feedback) {
      showToast('请先粘贴 AI 反馈或你的练习回答');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    dlg.history = dlg.history || [];
    dlg.history.push({ date: today, answer: dlg.userReply, score: 92, os: feedback });
    recordActivity('scenario_answer', `深度测试 · ${cat.title}`, 6);
    saveState();
    scState.deepMode = false;
    scState.historyOpen = true;
    renderDetail(main, showToast);
    showToast('已保存反馈并计入今日打卡');
  });
}

function truncate(str, max) {
  return str.length > max ? `${str.slice(0, max)}...` : str;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
