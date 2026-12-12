import { state, saveState, recordActivity } from '../store.js';
import { playMechTick, speakPhrase } from '../audio.js';

let vbState = {
  view: 'crate', // 'crate' | 'list' | 'typing' | 'reels'
  searchQuery: '',
  filterCat: 'All',
  selectedIndex: 0,
  pulledOut: false,
  floatOpen: false,
  typingIndex: 0,
  typingInput: '',
  typingChecked: false,
  reelsSavedIds: new Set()
};

let cleanupThree = null;

export function renderVocab(main, { showToast, onJumpScenario }) {
  if (cleanupThree) {
    cleanupThree();
    cleanupThree = null;
  }

  if (vbState.view === 'list') {
    renderList(main, showToast);
  } else if (vbState.view === 'typing') {
    renderTyping(main, showToast);
  } else if (vbState.view === 'reels') {
    renderReels(main, showToast, onJumpScenario);
  } else {
    renderCrate(main, showToast);
  }
}

function renderCrate(main, showToast) {
  const item = state.vocabItems[vbState.selectedIndex] || state.vocabItems[0];
  main.innerHTML = `
    <div class="vb-stage">
      <div class="vb-crate-wrap">
        <div class="vb-three-canvas" id="vb-three-canvas"></div>
        <div style="font-size:12px;color:rgba(242,242,238,0.72);margin-top:6px;text-align:center;">
          ${item ? `${escapeHtml(item.term)} · 轻点抽出卡片，再点放大查看` : '暂无词汇'}
        </div>

        <div class="vb-crate-pill-bar">
          <button class="vb-mode-pill" id="vb-go-typing">打字练习</button>
          <button class="vb-mode-pill" id="vb-go-reels">滑动浏览</button>
          <button class="vb-search-circle" id="vb-open-list" title="打开词汇列表">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2">
              <circle cx="11" cy="11" r="7"></circle><path d="M21 21l-4.35-4.35"></path>
            </svg>
          </button>
        </div>
      </div>

      <h1 class="vb-title centered">Vocab.</h1>
      ${renderFloatCardBackdrop(item)}
    </div>
  `;

  initThreeCrate(document.getElementById('vb-three-canvas'), () => {
    renderCrate(main, showToast);
  });

  document.getElementById('vb-go-typing').addEventListener('click', () => {
    playMechTick(780, 0.02, 0.04);
    vbState.view = 'typing';
    vbState.typingInput = '';
    vbState.typingChecked = false;
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-go-reels').addEventListener('click', () => {
    playMechTick(780, 0.02, 0.04);
    vbState.view = 'reels';
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-open-list').addEventListener('click', () => {
    vbState.view = 'list';
    renderVocab(main, { showToast, onJumpScenario });
  });

  bindFloatCardEvents(main, showToast, item);
}

function renderList(main, showToast) {
  const q = vbState.searchQuery.trim().toLowerCase();
  const filtered = state.vocabItems.filter(v => {
    const matchCat = vbState.filterCat === 'All' || v.category === vbState.filterCat;
    const matchQ = !q || v.term.toLowerCase().includes(q) || v.meaning.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  main.innerHTML = `
    <div class="vb-stage">
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h1 class="vb-title" style="margin:0;">Vocab.</h1>
        <button class="ghost-btn" id="vb-back-crate" style="color:#F2F2EE;">返回木箱</button>
      </div>

      <div class="vb-search-bar" style="margin-top:12px;">
        <input id="vb-list-search" type="text" placeholder="搜索词汇或中文释义..." value="${escapeHtml(vbState.searchQuery)}" />
      </div>

      <div class="vb-sage-panel">
        <div class="vb-filter-row">
          ${['All', 'Words', 'Phrases', 'Sentences'].map(cat => `
            <button class="vb-filter-chip ${vbState.filterCat === cat ? 'active' : ''}" data-vb-cat="${cat}">#${cat}</button>
          `).join('')}
        </div>

        <div class="vb-list-scroll">
          ${filtered.map(item => `
            <button class="vb-word-row" data-vb-open="${item.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong style="font-size:14.5px;color:#18181B;">${escapeHtml(item.term)}</strong>
                <span style="font-size:11px;color:#6B7280;">${escapeHtml(item.category)}</span>
              </div>
              <div style="font-size:12px;color:#52525B;margin-top:3px;">${escapeHtml(item.meaning)}</div>
            </button>
          `).join('')}
        </div>
      </div>

      ${renderFloatCardBackdrop(state.vocabItems[vbState.selectedIndex])}
    </div>
  `;

  document.getElementById('vb-back-crate').addEventListener('click', () => {
    vbState.view = 'crate';
    renderCrate(main, showToast);
  });

  document.getElementById('vb-list-search').addEventListener('input', e => {
    vbState.searchQuery = e.target.value;
    renderList(main, showToast);
    const inp = document.getElementById('vb-list-search');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  });

  main.querySelectorAll('[data-vb-cat]').forEach(btn => {
    btn.addEventListener('click', () => {
      vbState.filterCat = btn.dataset.vbCat;
      renderList(main, showToast);
    });
  });

  main.querySelectorAll('[data-vb-open]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = state.vocabItems.findIndex(v => v.id === btn.dataset.vbOpen);
      if (idx >= 0) vbState.selectedIndex = idx;
      vbState.floatOpen = true;
      renderList(main, showToast);
    });
  });

  bindFloatCardEvents(main, showToast, state.vocabItems[vbState.selectedIndex]);
}

function renderTyping(main, showToast) {
  const item = state.vocabItems[vbState.typingIndex % state.vocabItems.length];
  if (!item) return;

  const isExact = vbState.typingInput.trim().toLowerCase() === item.term.trim().toLowerCase();

  main.innerHTML = `
    <div class="vb-stage">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
        <button class="ghost-btn" id="vb-typing-back" style="color:#F2F2EE;">← 返回</button>
        <span style="font-size:12px;color:rgba(242,242,238,0.7);">打字练习 · ${(vbState.typingIndex % state.vocabItems.length) + 1}/${state.vocabItems.length}</span>
      </div>

      <div class="vb-typing-card">
        <div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
            <span style="font-size:11.5px;color:#CECE98;">${escapeHtml(item.category)}</span>
            <button class="audio-btn" id="vb-typing-speak">▶ 听发音</button>
          </div>
          <div style="font-size:20px;font-weight:600;color:#F7F5EE;margin-bottom:8px;">${escapeHtml(item.meaning)}</div>
          <div style="font-size:12.5px;color:rgba(242,242,238,0.65);margin-bottom:20px;">${escapeHtml(item.reading)}</div>

          <input class="vb-typing-input" id="vb-typing-input" placeholder="输入对应的外语表达..." value="${escapeHtml(vbState.typingInput)}" />

          ${vbState.typingChecked ? `
            <div style="margin-top:14px;padding:12px;border-radius:12px;background:rgba(255,255,255,0.08);font-size:13px;color:${isExact ? '#A7F3D0' : '#FDE68A'};">
              ${isExact ? '✓ 拼写完全正确！' : `参考拼写：${escapeHtml(item.term)}`}
            </div>
          ` : ''}
        </div>

        <div style="display:flex;justify-content:space-between;gap:10px;margin-top:20px;">
          <button class="ghost-btn" id="vb-typing-check" style="color:#CECE98;font-weight:600;">核对答案</button>
          <button class="vintage-btn" id="vb-typing-next">下一张 →</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('vb-typing-back').addEventListener('click', () => {
    vbState.view = 'crate';
    renderCrate(main, showToast);
  });

  document.getElementById('vb-typing-speak').addEventListener('click', () => {
    speakPhrase(item.term, item.speechLang || 'en-US', showToast);
  });

  const inp = document.getElementById('vb-typing-input');
  inp.addEventListener('input', e => {
    vbState.typingInput = e.target.value;
    playMechTick(900, 0.012, 0.02);
  });

  document.getElementById('vb-typing-check').addEventListener('click', () => {
    vbState.typingChecked = true;
    recordActivity('vocab_review', `打字练习 · ${item.term}`, 3);
    renderTyping(main, showToast);
  });

  document.getElementById('vb-typing-next').addEventListener('click', () => {
    vbState.typingIndex = (vbState.typingIndex + 1) % state.vocabItems.length;
    vbState.typingInput = '';
    vbState.typingChecked = false;
    renderTyping(main, showToast);
  });
}

function renderReels(main, showToast, onJumpScenario) {
  main.innerHTML = `
    <div class="vb-stage">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <button class="ghost-btn" id="vb-reels-back" style="color:#F2F2EE;">← 返回</button>
        <span style="font-size:12px;color:rgba(242,242,238,0.72);">上下滑动浏览 · 短视频节奏</span>
      </div>

      <div class="vb-reels-feed">
        ${state.vocabItems.map(item => `
          <section class="vb-reel-slide">
            <div style="font-size:11.5px;color:#CECE98;letter-spacing:0.06em;margin-bottom:10px;">#${escapeHtml(item.category)}</div>
            <div style="font-family:var(--font-serif);font-size:26px;line-height:1.35;color:#FAF8F0;margin-bottom:10px;">
              ${escapeHtml(item.term)}
            </div>
            <div style="font-size:13px;color:rgba(242,242,238,0.65);margin-bottom:18px;">${escapeHtml(item.reading)}</div>
            <div style="font-size:15px;color:#E5E5DF;line-height:1.55;margin-bottom:16px;">${escapeHtml(item.meaning)}</div>
            <div style="font-size:12.5px;color:rgba(242,242,238,0.75);background:rgba(255,255,255,0.06);padding:12px 14px;border-radius:12px;line-height:1.5;">
              例句：${escapeHtml(item.example)}
            </div>

            <div class="vb-reel-rail">
              <button class="vb-rail-btn" data-reel-speak="${item.id}" title="朗读">▶</button>
              <button class="vb-rail-btn" data-reel-star="${item.id}" title="收藏复习">
                ${vbState.reelsSavedIds.has(item.id) ? '★' : '☆'}
              </button>
              <button class="vb-rail-btn" data-reel-note="${item.id}" title="笔记">✎</button>
              <button class="vb-rail-btn" data-reel-scene="${item.id}" title="去情景练习">↗</button>
            </div>
          </section>
        `).join('')}
      </div>
    </div>
  `;

  document.getElementById('vb-reels-back').addEventListener('click', () => {
    vbState.view = 'crate';
    renderCrate(main, showToast);
  });

  main.querySelectorAll('[data-reel-speak]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.vocabItems.find(v => v.id === btn.dataset.reelSpeak);
      if (item) speakPhrase(item.term, item.speechLang || 'en-US', showToast);
    });
  });

  main.querySelectorAll('[data-reel-star]').forEach(btn => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.reelStar;
      const item = state.vocabItems.find(v => v.id === id);
      if (vbState.reelsSavedIds.has(id)) {
        vbState.reelsSavedIds.delete(id);
      } else {
        vbState.reelsSavedIds.add(id);
        if (item) recordActivity('vocab_review', `滑动复习 · ${item.term}`, 2);
        showToast('已标记复习（计入今日打卡）');
      }
      renderReels(main, showToast, onJumpScenario);
    });
  });

  main.querySelectorAll('[data-reel-note]').forEach(btn => {
    btn.addEventListener('click', () => {
      const item = state.vocabItems.find(v => v.id === btn.dataset.reelNote);
      if (item) showToast(item.note || '暂无补充笔记');
    });
  });

  main.querySelectorAll('[data-reel-scene]').forEach(btn => {
    btn.addEventListener('click', () => {
      onJumpScenario?.();
    });
  });
}

function renderFloatCardBackdrop(item) {
  if (!item) return '';
  return `
    <div class="vb-float-backdrop ${vbState.floatOpen ? '' : 'hidden'}" id="vb-float-backdrop">
      <div class="vb-3d-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <span style="font-size:11px;color:#52525B;font-weight:600;">#${escapeHtml(item.category)}</span>
          <button id="vb-close-float" style="border:none;background:transparent;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <div style="font-family:var(--font-serif);font-size:24px;color:#18181B;margin-bottom:6px;">${escapeHtml(item.term)}</div>
        <div style="font-size:12.5px;color:#6B7280;margin-bottom:14px;">${escapeHtml(item.reading)}</div>
        <div style="font-size:15px;color:#27272A;margin-bottom:14px;">${escapeHtml(item.meaning)}</div>
        <div style="background:rgba(255,255,255,0.65);border-radius:12px;padding:12px;font-size:12.5px;line-height:1.5;color:#3F3F46;margin-bottom:14px;">
          <div><strong>来源对话：</strong>${escapeHtml(item.relatedDialogue)}</div>
          <div style="margin-top:6px;"><strong>例句：</strong>${escapeHtml(item.example)}</div>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <button class="audio-btn" id="vb-float-speak">▶ 朗读</button>
          <button class="vintage-btn" id="vb-float-review">完成复习</button>
        </div>
      </div>
    </div>
  `;
}

function bindFloatCardEvents(main, showToast, item) {
  const backdrop = document.getElementById('vb-float-backdrop');
  backdrop?.addEventListener('click', e => {
    if (e.target === backdrop) {
      vbState.floatOpen = false;
      renderVocab(main, { showToast });
    }
  });
  document.getElementById('vb-close-float')?.addEventListener('click', () => {
    vbState.floatOpen = false;
    renderVocab(main, { showToast });
  });
  document.getElementById('vb-float-speak')?.addEventListener('click', () => {
    if (item) speakPhrase(item.term, item.speechLang || 'en-US', showToast);
  });
  document.getElementById('vb-float-review')?.addEventListener('click', () => {
    if (item) recordActivity('vocab_review', `词汇复习 · ${item.term}`, 3);
    vbState.floatOpen = false;
    renderVocab(main, { showToast });
    showToast('已完成复习并计入今日打卡');
  });
}

function initThreeCrate(container, onUpdate) {
  if (!container || typeof THREE === 'undefined') return;
  const w = container.clientWidth || 340;
  const h = container.clientHeight || 320;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 100);
  camera.position.set(0, 2.3, 4.2);
  camera.lookAt(0, 0.15, 0);

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const amb = new THREE.AmbientLight(0xfff8eb, 0.85);
  const dir = new THREE.DirectionalLight(0xfff1d6, 0.75);
  dir.position.set(2, 5, 4);
  scene.add(amb, dir);

  const group = new THREE.Group();
  scene.add(group);

  // Wooden Crate
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb89668, roughness: 0.78 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.14, 1.8), crateMat);
  base.position.y = -0.55;
  const front = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.75, 0.12), crateMat);
  front.position.set(0, -0.18, 0.85);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.85, 0.12), crateMat);
  back.position.set(0, -0.14, -0.85);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 1.8), crateMat);
  left.position.set(-1.1, -0.16, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 1.8), crateMat);
  right.position.set(1.1, -0.16, 0);
  group.add(base, front, back, left, right);

  // Stacked Cards
  const cardMeshes = [];
  const total = Math.min(state.vocabItems.length, 6);
  for (let i = 0; i < total; i++) {
    const isSel = i === vbState.selectedIndex;
    const mat = new THREE.MeshStandardMaterial({
      color: isSel ? 0xfaf6d8 : 0xeae5d3,
      roughness: 0.45
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.1, 0.04), mat);
    mesh.position.set(0, isSel && vbState.pulledOut ? 0.58 : 0.08, -0.55 + i * 0.25);
    mesh.rotation.x = -0.12;
    mesh.userData = { index: i };
    group.add(mesh);
    cardMeshes.push(mesh);
  }

  let dragStartX = 0;
  let dragging = false;
  let rotY = -0.18;

  const dom = renderer.domElement;
  const onDown = e => {
    dragging = true;
    dragStartX = e.clientX;
  };
  const onMove = e => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    dragStartX = e.clientX;
    rotY = Math.max(-0.7, Math.min(0.7, rotY + dx * 0.008));
  };
  const onUp = e => {
    dragging = false;
  };
  const onClick = e => {
    if (Math.abs(e.clientX - dragStartX) > 6) return;
    if (!vbState.pulledOut) {
      vbState.pulledOut = true;
      playMechTick(740, 0.024, 0.05);
      onUpdate();
    } else {
      vbState.floatOpen = true;
      onUpdate();
    }
  };
  const onWheel = e => {
    e.preventDefault();
    vbState.selectedIndex = (vbState.selectedIndex + (e.deltaY > 0 ? 1 : -1) + state.vocabItems.length) % state.vocabItems.length;
    vbState.pulledOut = false;
    onUpdate();
  };

  dom.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  dom.addEventListener('click', onClick);
  dom.addEventListener('wheel', onWheel, { passive: false });

  let rafId = 0;
  const tick = () => {
    group.rotation.y += (rotY - group.rotation.y) * 0.12;
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(tick);
  };
  tick();

  cleanupThree = () => {
    cancelAnimationFrame(rafId);
    dom.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    dom.removeEventListener('click', onClick);
    dom.removeEventListener('wheel', onWheel);
    renderer.dispose();
  };
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
