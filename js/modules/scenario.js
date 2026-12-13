import { state, saveState, recordActivity, markStudyStart } from '../store.js';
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
  swipeDir: null, // 'left' | 'right' | null
  editingCatId: null,
  detailBlurred: true,
  deepMode: false,
  deepUserDraft: '',
  deepRevealRef: false,
  historyOpen: false,
  detailEditing: false,
  noteModal: null // { catId, dlgId|null, partnerText, userReply, step: 'edit'|'extract', candidates: [], selectedTerm: '', meaning: '' }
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
    scState.deepUserDraft = '';
    scState.deepRevealRef = false;
    scState.historyOpen = false;
    scState.detailEditing = false;
  } else {
    scState.view = 'home';
  }
  markStudyStart();
  renderScenario(main, { showToast });
}

function preserveScrollRender(main, renderFn) {
  const homeScroll = main.querySelector('.sc-home-wrap')?.scrollTop ?? 0;
  const listScroll = main.querySelector('.sc-png-cat-list')?.scrollTop ?? 0;
  const hScroll = main.querySelector('.sc-dlg-hscroll')?.scrollLeft ?? 0;
  renderFn();
  const nextHome = main.querySelector('.sc-home-wrap');
  const nextList = main.querySelector('.sc-png-cat-list');
  const nextH = main.querySelector('.sc-dlg-hscroll');
  if (nextHome) nextHome.scrollTop = homeScroll;
  if (nextList) nextList.scrollTop = listScroll;
  if (nextH) nextH.scrollLeft = hScroll;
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

function getSearchMatches() {
  const q = scState.searchQuery.trim().toLowerCase();
  if (!q) return [];
  const matches = [];
  state.scenarios.forEach(cat => {
    cat.dialogues.forEach(dlg => {
      if (
        cat.title.toLowerCase().includes(q) ||
        dlg.partnerText.toLowerCase().includes(q) ||
        dlg.userReply.toLowerCase().includes(q)
      ) {
        matches.push({ cat, dlg });
      }
    });
  });
  return matches;
}

function highlightMatch(text, query) {
  const raw = String(text ?? '');
  const q = String(query ?? '').trim();
  if (!q) return escapeHtml(raw);
  const idx = raw.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return escapeHtml(raw);
  const before = raw.slice(0, idx);
  const match = raw.slice(idx, idx + q.length);
  const after = raw.slice(idx + q.length);
  return `${escapeHtml(before)}<mark class="sc-search-hl">${escapeHtml(match)}</mark>${highlightMatch(after, q)}`;
}

function extractCandidatePhrases(text) {
  const cleaned = String(text || '').trim();
  if (!cleaned) return [];
  const words = cleaned.replace(/[.,!?;:"'()（）？！，。]/g, ' ').split(/\s+/).filter(Boolean);
  const candidates = [];
  if (words.length >= 3) {
    for (let i = 0; i <= Math.min(words.length - 3, 4); i++) {
      candidates.push(words.slice(i, i + 3).join(' '));
    }
  }
  words.filter(w => w.length >= 4).slice(0, 5).forEach(w => {
    if (!candidates.includes(w)) candidates.push(w);
  });
  if (!candidates.length && cleaned) candidates.push(cleaned);
  return candidates.slice(0, 6);
}

function renderHome(main, showToast) {
  const q = scState.searchQuery.trim();
  const cats = getFilteredCategories();
  const searchMatches = getSearchMatches();
  const isExp = Boolean(scState.editModalOpen);
  const isLong = isExp && Boolean(scState.longPressCatId);

  main.innerHTML = `
    <div class="sc-home-wrap">
      <div class="sc-header-block">
        <span class="sc-kicker">FIELD DIALOGUE ARCHIVE</span>
        <h1 class="sc-heading">Scenario.</h1>
      </div>
      <div class="sc-search-bar">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#BFC7AC" stroke-width="2" stroke-linecap="round">
          <circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.35-4.35"></path>
        </svg>
        <input id="sc-search-input" type="text" placeholder="搜索场景、台词或关键词..." value="${escapeHtml(scState.searchQuery)}" />
        ${scState.searchQuery ? `<button class="sc-search-clear" id="sc-search-clear">✕</button>` : ''}
      </div>

      ${q ? `
        <div class="sc-search-results">
          ${searchMatches.length ? searchMatches.map(({ cat, dlg }) => `
            <div class="sc-search-card" data-search-cat="${cat.id}" data-search-dlg="${dlg.id}">
              <div class="sc-search-cat-tag">${highlightMatch(cat.title, q)}</div>
              <div style="font-size:13px;color:#27272A;line-height:1.5;margin-bottom:5px;">
                <strong>A:</strong> ${highlightMatch(dlg.partnerText, q)}
              </div>
              <div style="font-size:13px;color:#52525B;line-height:1.5;">
                <strong>You:</strong> ${highlightMatch(dlg.userReply, q)}
              </div>
            </div>
          `).join('') : `<div style="color:#5D6153;font-size:13px;text-align:center;padding:14px 0;">未找到包含「${escapeHtml(q)}」的对话便签</div>`}
        </div>
      ` : ''}

      <div class="sc-png-folder-wrap ${isExp ? 'is-expanded' : ''} ${isLong ? 'longpress-mode' : ''}" id="sc-folder-card">
        <div class="sc-folder-tab"><span>INDEX · 01</span></div>

        <div class="sc-expand-bar">
          <span style="font-family:var(--font-mono);font-size:10px;color:${isLong ? 'rgba(255,255,255,0.6)' : '#8D8378'};margin-right:auto;">
            ${isLong ? '点击便签可放大编辑' : '双击展开 · 右滑改名 · 左滑删除'}
          </span>
          <button id="sc-close-expand-btn" style="border:none;background:transparent;font-size:18px;cursor:pointer;color:${isLong ? '#F7F5EE' : '#7A7167'};">✕</button>
        </div>

        <div class="sc-png-cat-list">
          ${cats.length ? cats.map(cat => {
            const isActiveLong = isLong && scState.longPressCatId === cat.id;
            const dimmed = isLong && !isActiveLong;
            const swipedLeft = scState.swipedCatId === cat.id && scState.swipeDir === 'left';
            const swipedRight = scState.swipedCatId === cat.id && scState.swipeDir === 'right';
            const isRenaming = isExp && scState.editingCatId === cat.id;

            return `
              <div class="sc-swipe-wrap ${dimmed ? 'dimmed' : ''}" data-swipe-cat="${cat.id}">
                <button class="sc-swipe-edit" data-edit-cat-title="${cat.id}" title="编辑题目">✎</button>
                <button class="sc-swipe-del" data-del-cat="${cat.id}" title="删除类别">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
                </button>
                <div class="sc-swipe-foreground ${swipedLeft ? 'swiped' : ''} ${swipedRight ? 'swiped-right' : ''}" data-fg-cat="${cat.id}">
                  <button class="sc-png-cat-row" data-cat-id="${cat.id}">
                    ${isRenaming ? `
                      <input class="sc-inline-cat-input" id="sc-cat-rename-input" value="${escapeHtml(cat.title)}" />
                    ` : `
                      <span class="sc-png-cat-title">${escapeHtml(cat.title)}</span>
                    `}
                    <span class="sc-png-cat-badge">${String(cat.dialogues.length).padStart(2, '0')}</span>
                  </button>
                </div>
              </div>
              ${isActiveLong ? renderHorizontalDialogues(cat) : ''}
            `;
          }).join('') : `<div style="color:#8B7E72;font-size:13px;text-align:center;margin-top:32px;">没有匹配的场景，试试清空搜索词</div>`}
        </div>

        <div class="sc-expand-footer" style="border-top:1px solid ${isLong ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.08)'};">
          ${isLong ? `
            <button id="sc-toggle-jiggle-btn" class="sc-icon-pill-btn green" title="${scState.cardJiggleMode ? '完成编辑' : '删除/整理便签'}">
              ${scState.cardJiggleMode
                ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="20 6 9 17 4 12"/></svg>`
                : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`}
            </button>
            <button id="sc-exit-longpress-btn" class="sc-icon-pill-btn" title="收起列表">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><polyline points="18 15 12 9 6 15"/></svg>
            </button>
          ` : `
            <button id="sc-add-cat-btn" class="sc-icon-pill-btn green" title="新建场景" style="font-size:20px;font-weight:300;">+</button>
            <span style="font-size:11px;color:#8D8378;">共 ${cats.length} 个类别</span>
          `}
        </div>

        <div class="sc-folder-clasp-bar">
          <button class="sc-png-edit-btn" id="sc-open-edit-btn" title="管理场景文件夹">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
          </button>
        </div>
      </div>

      ${scState.noteModal ? renderNoteModal() : ''}
    </div>
  `;

  bindHomeEvents(main, showToast);
}

function renderHorizontalDialogues(cat) {
  return `
    <div class="sc-dlg-hscroll" id="sc-dlg-hscroll">
      ${cat.dialogues.map((dlg, idx) => `
        <div class="sc-dlg-mini-card ${scState.cardJiggleMode ? 'jiggle' : ''}" style="--idx:${idx};" data-mini-dlg="${dlg.id}" data-mini-cat="${cat.id}">
          <div class="sc-dlg-tape"></div>
          ${scState.cardJiggleMode ? `
            <button class="sc-dlg-mini-del" data-del-dlg="${dlg.id}" data-del-dlg-cat="${cat.id}" title="删除对话">✕</button>
          ` : ''}
          <div class="sc-dlg-tri-row">
            <span class="sc-dlg-role-tag">A</span>
            <span>${escapeHtml(truncate(dlg.partnerText, 44))}</span>
          </div>
          <div class="sc-dlg-tri-row sc-dlg-reply-row">
            <span>${escapeHtml(truncate(dlg.userReply, 40))}</span>
            <span class="sc-dlg-role-tag is-you">YOU</span>
          </div>
        </div>
      `).join('')}

      <button class="sc-dlg-add-blank" id="sc-dlg-add-blank" style="--idx:${cat.dialogues.length};" data-add-cat="${cat.id}" title="新增一条对话">
        <span>+</span>
      </button>
    </div>
  `;
}

function renderNoteModal() {
  const m = scState.noteModal;
  if (m.step === 'extract') {
    return `
      <div class="sc-note-backdrop" id="sc-note-backdrop">
        <div class="sc-note-modal">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span style="font-family:var(--font-mono);font-size:12px;font-weight:700;color:#2D5A4C;">提取词汇 / 短语到词汇库</span>
            <button id="sc-note-skip-extract" class="ghost-btn" style="padding:4px 10px;font-size:11px;">跳过</button>
          </div>
          <p style="font-size:12px;color:#52525B;margin:0 0 8px;">已自动识别句子中的词组，点击选中或自定义输入，保存后将自动关联本句情景：</p>
          <div class="sc-extract-chips">
            ${m.candidates.map(c => `
              <button class="sc-extract-chip ${m.selectedTerm === c ? 'active' : ''}" data-pick-cand="${escapeHtml(c)}">${escapeHtml(c)}</button>
            `).join('')}
          </div>
          <div class="sc-note-field-head">
            <span class="sc-note-field-label">保存词汇 / 短语</span>
          </div>
          <input class="sc-field" id="sc-extract-term" value="${escapeHtml(m.selectedTerm)}" placeholder="输入想保存的单词或短语..." />
          <div class="sc-note-field-head">
            <span class="sc-note-field-label">释义 / 翻译</span>
          </div>
          <input class="sc-field" id="sc-extract-meaning" value="${escapeHtml(m.meaning)}" placeholder="输入中文意思..." />
          <div style="display:flex;justify-content:flex-end;gap:10px;margin-top:10px;">
            <button class="vintage-btn" id="sc-extract-save-btn">加入词汇库并关联情景</button>
          </div>
        </div>
      </div>
    `;
  }

  return `
    <div class="sc-note-backdrop" id="sc-note-backdrop">
      <div class="sc-note-modal">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <span style="font-family:var(--font-mono);font-size:12px;font-weight:700;">${m.dlgId ? '编辑对话便签' : '新建对话便签'}</span>
          <button id="sc-note-cancel" style="border:none;background:transparent;font-size:18px;cursor:pointer;color:#71717A;">✕</button>
        </div>

        <div class="sc-note-field-head">
          <span class="sc-note-field-label">对方台词</span>
          <div style="display:flex;gap:6px;">
            <button class="sc-clip-btn" data-paste-target="sc-note-partner" title="粘贴">📋 粘贴</button>
            <button class="sc-clip-btn" data-copy-target="sc-note-partner" title="复制">❐ 复制</button>
          </div>
        </div>
        <textarea class="sc-note-textarea" id="sc-note-partner" placeholder="输入或粘贴对方说的话...">${escapeHtml(m.partnerText)}</textarea>

        <div class="sc-note-field-head">
          <span class="sc-note-field-label">我的回应</span>
          <div style="display:flex;gap:6px;">
            <button class="sc-clip-btn" data-paste-target="sc-note-user" title="粘贴">📋 粘贴</button>
            <button class="sc-clip-btn" data-copy-target="sc-note-user" title="复制">❐ 复制</button>
          </div>
        </div>
        <textarea class="sc-note-textarea" id="sc-note-user" placeholder="输入或粘贴你的地道回应...">${escapeHtml(m.userReply)}</textarea>

        <div style="display:flex;justify-content:flex-end;gap:10px;">
          <button class="ghost-btn" id="sc-note-cancel-2">取消</button>
          <button class="vintage-btn" id="sc-note-save-btn">保存并识别词汇 →</button>
        </div>
      </div>
    </div>
  `;
}

function bindHomeEvents(main, showToast) {
  const folderCard = document.getElementById('sc-folder-card');
  const searchInput = document.getElementById('sc-search-input');

  searchInput?.addEventListener('input', e => {
    scState.searchQuery = e.target.value;
    preserveScrollRender(main, () => renderHome(main, showToast));
    const nextInput = document.getElementById('sc-search-input');
    if (nextInput) {
      nextInput.focus();
      nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
    }
  });

  document.getElementById('sc-search-clear')?.addEventListener('click', () => {
    scState.searchQuery = '';
    preserveScrollRender(main, () => renderHome(main, showToast));
  });

  main.querySelectorAll('[data-search-dlg]').forEach(el => {
    el.addEventListener('click', () => {
      scState.selectedCatId = el.dataset.searchCat;
      scState.selectedDlgId = el.dataset.searchDlg;
      scState.view = 'detail';
      scState.detailBlurred = true;
      scState.deepMode = false;
      scState.deepUserDraft = '';
      scState.deepRevealRef = false;
      markStudyStart();
      renderScenario(main, { showToast });
    });
  });

  document.getElementById('sc-open-edit-btn')?.addEventListener('click', () => {
    playMechTick(760, 0.025, 0.04);
    scState.editModalOpen = true;
    scState.longPressCatId = null;
    scState.cardJiggleMode = false;
    scState.swipedCatId = null;
    scState.swipeDir = null;
    folderCard?.classList.add('is-expanded');
  });

  document.getElementById('sc-close-expand-btn')?.addEventListener('click', () => {
    playMechTick(700, 0.02, 0.035);
    document.getElementById('sc-dlg-hscroll')?.classList.add('collapsing');
    folderCard?.classList.remove('is-expanded', 'longpress-mode');
    scState.editModalOpen = false;
    scState.longPressCatId = null;
    scState.cardJiggleMode = false;
    scState.editingCatId = null;
    scState.swipedCatId = null;
    scState.swipeDir = null;
    setTimeout(() => {
      if (!scState.editModalOpen && scState.view === 'home') {
        preserveScrollRender(main, () => renderHome(main, showToast));
      }
    }, 560);
  });

  document.getElementById('sc-exit-longpress-btn')?.addEventListener('click', () => {
    playMechTick(660, 0.02, 0.04);
    document.getElementById('sc-dlg-hscroll')?.classList.add('collapsing');
    folderCard?.classList.remove('longpress-mode');
    setTimeout(() => {
      scState.longPressCatId = null;
      scState.cardJiggleMode = false;
      preserveScrollRender(main, () => renderHome(main, showToast));
    }, 360);
  });

  document.getElementById('sc-toggle-jiggle-btn')?.addEventListener('click', () => {
    scState.cardJiggleMode = !scState.cardJiggleMode;
    playMechTick(820, 0.02, 0.04);
    preserveScrollRender(main, () => renderHome(main, showToast));
  });

  document.getElementById('sc-add-cat-btn')?.addEventListener('click', () => {
    const newId = `sc_${Date.now()}`;
    state.scenarios.push({
      id: newId,
      title: 'New Scenario',
      dialogues: []
    });
    saveState();
    scState.editingCatId = newId;
    preserveScrollRender(main, () => renderHome(main, showToast));
    const inp = document.getElementById('sc-cat-rename-input');
    inp?.focus();
    inp?.select();
    showToast('已新增场景类别，请修改题目');
  });

  // Swipe Left (Trash) / Swipe Right (Edit Title Icon) + Double-click to expand dialogues
  main.querySelectorAll('.sc-swipe-foreground').forEach(fg => {
    const catId = fg.dataset.fgCat;
    let startX = 0;

    fg.addEventListener('pointerdown', e => {
      if (!scState.editModalOpen || e.target.closest('input')) return;
      startX = e.clientX;
    });

    fg.addEventListener('pointermove', e => {
      if (!scState.editModalOpen || !startX) return;
      const dx = e.clientX - startX;
      if (dx < -34) {
        scState.swipedCatId = catId;
        scState.swipeDir = 'left';
        fg.classList.remove('swiped-right');
        fg.classList.add('swiped');
      } else if (dx > 34) {
        scState.swipedCatId = catId;
        scState.swipeDir = 'right';
        fg.classList.remove('swiped');
        fg.classList.add('swiped-right');
      } else if (Math.abs(dx) < 12 && scState.swipedCatId === catId) {
        scState.swipedCatId = null;
        scState.swipeDir = null;
        fg.classList.remove('swiped', 'swiped-right');
      }
    });

    fg.addEventListener('pointerup', () => { startX = 0; });
    fg.addEventListener('pointercancel', () => { startX = 0; });
  });

  main.querySelectorAll('.sc-png-cat-row').forEach(btn => {
    const catId = btn.dataset.catId;
    btn.addEventListener('dblclick', e => {
      if (!scState.editModalOpen || e.target.closest('input')) return;
      e.stopPropagation();
      scState.longPressCatId = catId;
      scState.swipedCatId = null;
      scState.swipeDir = null;
      scState.cardJiggleMode = false;
      playMechTick(620, 0.03, 0.06);
      preserveScrollRender(main, () => renderHome(main, showToast));
    });

    btn.addEventListener('click', e => {
      if (scState.editModalOpen) return;
      const cat = state.scenarios.find(c => c.id === catId);
      if (!cat) return;
      if (!cat.dialogues.length) {
        scState.editModalOpen = true;
        scState.longPressCatId = cat.id;
        preserveScrollRender(main, () => renderHome(main, showToast));
        return;
      }
      scState.selectedCatId = cat.id;
      scState.selectedDlgId = cat.dialogues[0].id;
      scState.view = 'detail';
      scState.detailBlurred = true;
      scState.deepMode = false;
      scState.deepUserDraft = '';
      scState.deepRevealRef = false;
      scState.historyOpen = false;
      markStudyStart();
      renderScenario(main, { showToast });
    });
  });

  main.querySelectorAll('[data-edit-cat-title]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      scState.editingCatId = btn.dataset.editCatTitle;
      scState.swipedCatId = null;
      scState.swipeDir = null;
      preserveScrollRender(main, () => renderHome(main, showToast));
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
      preserveScrollRender(main, () => renderHome(main, showToast));
    };
    renameInput.addEventListener('blur', commitRename);
    renameInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') commitRename();
    });
  }

  main.querySelectorAll('[data-del-cat]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const catId = btn.dataset.delCat;
      state.scenarios = state.scenarios.filter(c => c.id !== catId);
      if (scState.longPressCatId === catId) scState.longPressCatId = null;
      scState.swipedCatId = null;
      scState.swipeDir = null;
      saveState();
      playMechTick(500, 0.03, 0.05);
      preserveScrollRender(main, () => renderHome(main, showToast));
      showToast('已删除场景类别');
    });
  });

  main.querySelectorAll('.sc-dlg-mini-card').forEach(cardEl => {
    cardEl.addEventListener('click', e => {
      if (e.target.closest('[data-del-dlg]')) return;
      const dlgId = cardEl.dataset.miniDlg;
      const catId = cardEl.dataset.miniCat;

      if (scState.cardJiggleMode) {
        const cat = state.scenarios.find(c => c.id === catId);
        const dlg = cat?.dialogues.find(d => d.id === dlgId);
        if (dlg) {
          scState.noteModal = {
            catId, dlgId,
            partnerText: dlg.partnerText,
            userReply: dlg.userReply,
            step: 'edit',
            candidates: [],
            selectedTerm: '',
            meaning: ''
          };
          preserveScrollRender(main, () => renderHome(main, showToast));
        }
      } else {
        scState.editModalOpen = false;
        scState.longPressCatId = null;
        scState.selectedCatId = catId;
        scState.selectedDlgId = dlgId;
        scState.view = 'detail';
        scState.detailBlurred = true;
        scState.deepMode = false;
        scState.deepUserDraft = '';
        scState.deepRevealRef = false;
        scState.historyOpen = false;
        markStudyStart();
        renderScenario(main, { showToast });
      }
    });
  });

  main.querySelectorAll('[data-del-dlg]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const cat = state.scenarios.find(c => c.id === btn.dataset.delDlgCat);
      if (cat) {
        cat.dialogues = cat.dialogues.filter(d => d.id !== btn.dataset.delDlg);
        saveState();
        playMechTick(500, 0.03, 0.05);
        preserveScrollRender(main, () => renderHome(main, showToast));
        showToast('已删除该条对话');
      }
    });
  });

  // Add new blank dialogue note -> open zoomed note editor with NO default text
  document.getElementById('sc-dlg-add-blank')?.addEventListener('click', e => {
    const catId = e.currentTarget.dataset.addCat;
    scState.noteModal = {
      catId,
      dlgId: null,
      partnerText: '',
      userReply: '',
      step: 'edit',
      candidates: [],
      selectedTerm: '',
      meaning: ''
    };
    preserveScrollRender(main, () => renderHome(main, showToast));
  });

  // Zoomed Note Modal Events
  if (scState.noteModal) {
    const closeModal = () => {
      scState.noteModal = null;
      preserveScrollRender(main, () => renderHome(main, showToast));
    };

    document.getElementById('sc-note-cancel')?.addEventListener('click', closeModal);
    document.getElementById('sc-note-cancel-2')?.addEventListener('click', closeModal);
    document.getElementById('sc-note-skip-extract')?.addEventListener('click', closeModal);

    main.querySelectorAll('[data-paste-target]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const targetEl = document.getElementById(btn.dataset.pasteTarget);
        if (!targetEl) return;
        try {
          const text = await navigator.clipboard.readText();
          if (text) {
            targetEl.value = targetEl.value ? `${targetEl.value}\n${text}` : text;
            showToast('已从剪贴板粘贴');
          }
        } catch {
          showToast('请长按输入框直接粘贴');
        }
      });
    });

    main.querySelectorAll('[data-copy-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetEl = document.getElementById(btn.dataset.copyTarget);
        if (!targetEl?.value) return;
        navigator.clipboard?.writeText(targetEl.value).catch(() => {});
        showToast('已复制到剪贴板');
      });
    });

    document.getElementById('sc-note-save-btn')?.addEventListener('click', () => {
      const pVal = document.getElementById('sc-note-partner')?.value.trim() || '';
      const uVal = document.getElementById('sc-note-user')?.value.trim() || '';
      if (!pVal && !uVal) {
        showToast('请先输入对话内容');
        return;
      }
      const cat = state.scenarios.find(c => c.id === scState.noteModal.catId);
      if (!cat) return;

      if (scState.noteModal.dlgId) {
        const dlg = cat.dialogues.find(d => d.id === scState.noteModal.dlgId);
        if (dlg) {
          dlg.partnerText = pVal;
          dlg.userReply = uVal;
        }
      } else {
        cat.dialogues.push({
          id: `dlg_${Date.now()}`,
          partnerName: 'Annie',
          partnerText: pVal,
          userReply: uVal,
          history: []
        });
      }
      saveState();
      playMechTick(780, 0.025, 0.05);

      const candidates = extractCandidatePhrases(uVal || pVal);
      scState.noteModal = {
        ...scState.noteModal,
        partnerText: pVal,
        userReply: uVal,
        step: 'extract',
        candidates,
        selectedTerm: candidates[0] || '',
        meaning: ''
      };
      preserveScrollRender(main, () => renderHome(main, showToast));
    });

    main.querySelectorAll('[data-pick-cand]').forEach(chip => {
      chip.addEventListener('click', () => {
        scState.noteModal.selectedTerm = chip.dataset.pickCand;
        const inp = document.getElementById('sc-extract-term');
        if (inp) inp.value = scState.noteModal.selectedTerm;
        main.querySelectorAll('[data-pick-cand]').forEach(c => c.classList.toggle('active', c === chip));
      });
    });

    document.getElementById('sc-extract-save-btn')?.addEventListener('click', () => {
      const term = document.getElementById('sc-extract-term')?.value.trim() || '';
      const meaning = document.getElementById('sc-extract-meaning')?.value.trim() || '';
      if (!term || !meaning) {
        showToast('请填写要保存的词汇/短语及释义');
        return;
      }
      const cat = state.scenarios.find(c => c.id === scState.noteModal.catId);
      const sentenceRef = scState.noteModal.userReply || scState.noteModal.partnerText;
      const newVocab = {
        id: `vb_${Date.now()}`,
        category: term.includes(' ') ? 'Phrases' : 'Words',
        term,
        reading: '',
        speechLang: state.language === 'ja' ? 'ja-JP' : state.language === 'ko' ? 'ko-KR' : 'en-US',
        meaning,
        relatedDialogue: `${cat?.title || '情景便签'} · "${sentenceRef}"`,
        example: sentenceRef,
        note: '来自情景便签提取',
        collectibleType: 'camera',
        imageDataUrl: '',
        reviewCount: 0
      };
      state.vocabItems.unshift(newVocab);
      state.newestVocabId = newVocab.id;
      saveState();
      recordActivity('save_word', `情景提取词汇 · ${term}`);
      playMechTick(840, 0.025, 0.05);
      scState.noteModal = null;
      preserveScrollRender(main, () => renderHome(main, showToast));
      showToast('已加入词汇库并关联情景句子');
    });
  }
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
                : (scState.deepMode ? `
                  <textarea class="sc-user-typing-input" id="sc-deep-user-typing" placeholder="先试着直接打字写出你的回答...">${escapeHtml(scState.deepUserDraft)}</textarea>
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">
                    <button class="ghost-btn" id="sc-deep-reveal-btn" style="padding:3px 9px;font-size:10.5px;">${scState.deepRevealRef ? '隐藏参考' : '核对参考回答'}</button>
                    <span style="font-family:var(--font-mono);font-size:10px;color:rgba(39,39,42,0.5);">TYPING MODE</span>
                  </div>
                  ${scState.deepRevealRef ? `<div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(39,39,42,0.2);font-size:13px;color:#3F3A28;">${escapeHtml(dlg.userReply)}</div>` : ''}
                ` : `
                  <div class="sc-user-text ${scState.detailBlurred ? 'blurred' : ''}">${escapeHtml(dlg.userReply)}</div>
                  <div class="sc-blur-hint">${scState.detailBlurred ? '轻点揭晓参考回答' : '轻点收起模糊 · 再次朗读'}</div>
                `)}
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

  if (scState.deepMode) {
    const typingEl = document.getElementById('sc-deep-user-typing');
    typingEl?.addEventListener('input', () => {
      scState.deepUserDraft = typingEl.value;
    });
    document.getElementById('sc-deep-reveal-btn')?.addEventListener('click', e => {
      e.stopPropagation();
      scState.deepRevealRef = !scState.deepRevealRef;
      renderDetail(main, showToast);
    });
  } else {
    document.getElementById('sc-user-bubble').addEventListener('click', () => {
      if (scState.detailEditing) return;
      if (scState.detailBlurred) {
        scState.detailBlurred = false;
        renderDetail(main, showToast);
      } else {
        speakPhrase(dlg.userReply, 'en-US', showToast);
      }
    });
  }

  document.getElementById('sc-prev-dlg')?.addEventListener('click', () => {
    const prev = (dlgIdx - 1 + cat.dialogues.length) % cat.dialogues.length;
    scState.selectedDlgId = cat.dialogues[prev].id;
    scState.detailBlurred = true;
    scState.deepUserDraft = '';
    scState.deepRevealRef = false;
    renderDetail(main, showToast);
  });

  document.getElementById('sc-next-dlg')?.addEventListener('click', () => {
    recordActivity('scenario_answer', `情景对话练习 · ${cat.title}`);
    const next = (dlgIdx + 1) % cat.dialogues.length;
    scState.selectedDlgId = cat.dialogues[next].id;
    scState.detailBlurred = true;
    scState.deepUserDraft = '';
    scState.deepRevealRef = false;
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
    const myDraft = scState.deepUserDraft.trim() || dlg.userReply;
    const promptText = `场景：${cat.title}\n对方(${dlg.partnerName || 'Annie'})：${dlg.partnerText}\n我的回答：${myDraft}\n参考回答：${dlg.userReply}\n请帮我检查我的回答是否地道，并给出1条更自然的小建议。`;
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
    dlg.history.push({ date: today, answer: scState.deepUserDraft.trim() || dlg.userReply, score: 92, os: feedback });
    recordActivity('scenario_answer', `深度测试 · ${cat.title}`);
    saveState();
    scState.deepMode = false;
    scState.deepUserDraft = '';
    scState.deepRevealRef = false;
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
