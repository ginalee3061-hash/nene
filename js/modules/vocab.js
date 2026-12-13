import { state, saveState, recordActivity, markVocabReviewed, markStudyStart } from '../store.js';
import { playMechTick, playErrorBuzz, playCabinetPlace, speakPhrase } from '../audio.js';
import { renderTraceMarksHtml } from './home.js';

let vbState = {
  view: 'cabinet', // 'cabinet' | 'select' | 'form' | 'placing' | 'recall' | 'typing'
  menuOpen: false,
  peekIndex: null,
  recallIndex: 0,
  typingIndex: 0,
  typingPos: 0,
  typingErrorIdx: -1,
  typingLiftWordIdx: -1,
  typingDone: false,
  typingStage: 'typing', // 'typing' | 'pulse' | 'poster'
  swipeEnterFrom: null, // 'left' | 'right' | null
  draftType: 'vermilion',
  draftTerm: '',
  draftMeaning: '',
  draftExample: '',
  draftImage: ''
};

let placingTimer = null;
let typingPosterTimer = null;
let genTimerIds = [];
let cleanupThreeFns = [];

function registerCleanup(fn) {
  if (typeof fn === 'function') cleanupThreeFns.push(fn);
}

function runAllCleanups() {
  while (cleanupThreeFns.length) {
    try { cleanupThreeFns.pop()(); } catch {}
  }
}

function clearGenTimers() {
  while (genTimerIds.length) {
    clearTimeout(genTimerIds.pop());
  }
}

export function renderVocab(main, { showToast, onJumpScenario }) {
  if (placingTimer) {
    clearTimeout(placingTimer);
    placingTimer = null;
  }
  if (typingPosterTimer) {
    clearTimeout(typingPosterTimer);
    typingPosterTimer = null;
  }
  clearGenTimers();
  runAllCleanups();

  if (vbState.view === 'select') {
    renderSelectCollectible(main, showToast, onJumpScenario);
  } else if (vbState.view === 'form') {
    renderForm(main, showToast, onJumpScenario);
  } else if (vbState.view === 'generate') {
    renderGenerateCollectible(main, showToast, onJumpScenario);
  } else if (vbState.view === 'placing') {
    renderPlacing(main, showToast, onJumpScenario);
  } else if (vbState.view === 'recall') {
    renderRecall(main, showToast, onJumpScenario);
  } else if (vbState.view === 'quick-peek') {
    renderQuickPeekFeed(main, showToast, onJumpScenario);
  } else if (vbState.view === 'typing') {
    renderTyping(main, showToast, onJumpScenario);
  } else {
    renderCabinet(main, showToast, onJumpScenario);
  }
}

export function openVocabQuickReview(main, opts, mode = 'quick-peek') {
  markStudyStart();
  vbState.menuOpen = false;
  vbState.peekIndex = 0;
  vbState.typingIndex = 0;
  vbState.typingPos = 0;
  vbState.typingErrorIdx = -1;
  vbState.typingLiftWordIdx = -1;
  vbState.typingDone = false;
  vbState.typingStage = 'typing';
  vbState.view = mode === 'typing' ? 'typing' : 'quick-peek';
  renderVocab(main, opts);
}

/* === COLLECTIBLE RENDERER USING REAL CAMERA1/CAMERA3 PHOTOS + LIVE LCD === */
function renderPosterArtboardMarkup(item, layout, serialNo, langCode, dateStr) {
  const hasImg = Boolean(item?.imageDataUrl);
  return `
    <div class="vb-poster-artboard ${layout.theme}">
      <div class="vb-artboard-bg"></div>
      <div class="vb-artboard-inner">
        <div class="vb-art-meta vb-art-meta-top">
          <span class="vb-art-meta-item d1">${serialNo}</span>
          <span class="vb-art-meta-item d2">${langCode}</span>
          <span class="vb-art-meta-item d3">${dateStr}</span>
        </div>

        <div class="vb-art-hero">
          ${hasImg
            ? `<div class="vb-art-oval-img"><img src="${item.imageDataUrl}" alt="specimen visual" /></div>`
            : (layout.theme === 'theme-olive' ? `<div class="vb-art-crest">SPECIMEN</div>` : '')}
          <div class="vb-art-main-term" style="font-size:${layout.fontSize}px;line-height:${layout.lineHeight};letter-spacing:${layout.letterSpacing};">
            ${escapeHtml(item?.term || 'VOCAB')}
          </div>
          <div class="vb-art-meaning">${escapeHtml(item?.meaning || '')}</div>
        </div>

        <div class="vb-art-meta vb-art-meta-bottom">
          <span>NENE ARCHIVE</span>
          <span>ACRYLIC SPECIMEN</span>
        </div>
      </div>
    </div>
  `;
}

function renderCollectibleMarkup(item, { mode = 'cabinet' } = {}) {
  if (item?.posterLayout) {
    const isLarge = mode === 'angled' || mode === 'placing' || mode === 'large';
    const langCode = (item.speechLang || 'en-US').slice(0, 2).toUpperCase();
    const serialNo = item.serialNo || 'NO. 001';
    const dateStr = item.dateStr || '2026.12.13';
    return `
      <div class="vb-mini-acrylic ${isLarge ? 'is-large' : ''}">
        ${renderPosterArtboardMarkup(item, item.posterLayout, serialNo, langCode, dateStr)}
      </div>
    `;
  }

  const type = item?.collectibleType || 'camera';
  const hasImg = Boolean(item?.imageDataUrl);
  const screenContent = hasImg
    ? `<img class="vb-screen-img" src="${item.imageDataUrl}" alt="vocab visual" />`
    : `<div class="vb-screen-text">${escapeHtml(item?.term || 'VOCAB')}</div>`;

  if (type === 'greencard') {
    return `
      <div class="vb-photo-greencard">
        <img class="vb-gc-shell" src="./assets/greencard.png" alt="Green Card" />
        <div class="vb-gc-face">${screenContent}</div>
      </div>
    `;
  }

  if (mode === 'angled') {
    return `
      <div class="vb-photo-cam">
        <img class="vb-cam-shell" src="./assets/camera_cut.png" alt="复古相机" />
        <div class="vb-cam-lcd">${screenContent}</div>
      </div>
    `;
  }

  // Cabinet display uses camera2.svg (with automatic fallback to camera3_cut.png if camera2.svg is absent locally)
  return `
    <div class="vb-photo-cam-upright">
      <img class="vb-cam-shell" src="./assets/camera2.svg" onerror="this.onerror=null;this.src='./assets/camera3_cut.png';" alt="复古相机" />
      <div class="vb-cam-lcd">${screenContent}</div>
    </div>
  `;
}

/* === THREE.JS HELPERS FOR RECALL MODE PILLAR + COLLECTIBLE === */
function createScreenTexture(term, imageDataUrl) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 400;
  const ctx = canvas.getContext('2d');

  const drawText = () => {
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#FCF8EE');
    grad.addColorStop(1, '#E6DEC9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#24201C';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = String(term || 'Nene VOCAB');
    const fontSize = text.length > 18 ? 34 : text.length > 10 ? 44 : 56;
    ctx.font = `600 ${fontSize}px Georgia, "PingFang SC", serif`;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 56);
  };

  drawText();
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;

  if (imageDataUrl) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      tex.needsUpdate = true;
    };
    img.src = imageDataUrl;
  }
  return tex;
}

function buildPillarMesh() {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd6, roughness: 0.72, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xc9bfb3, roughness: 0.65, metalness: 0.08 });

  const abacus = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.18, 1.35), stoneMat);
  group.add(abacus);
  const capital = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.56, 0.52, 24), trimMat);
  capital.position.y = -0.34;
  group.add(capital);

  [-0.78, 0.78].forEach(vx => {
    const vol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.54, 18), stoneMat);
    vol.rotation.x = Math.PI / 2;
    vol.position.set(vx, -0.18, 0);
    group.add(vol);
  });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.58, 2.3, 24), stoneMat);
  shaft.position.y = -1.75;
  group.add(shaft);

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const flute = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.24, 8), trimMat);
    flute.position.set(Math.cos(angle) * 0.54, -1.75, Math.sin(angle) * 0.54);
    group.add(flute);
  }
  return group;
}

function buildRecallCollectibleMesh(type, term, imageDataUrl) {
  const root = new THREE.Group();
  const screenTex = createScreenTexture(term, imageDataUrl);

  if (type === 'greencard') {
    const gcTex = new THREE.TextureLoader().load('./assets/greencard.png');
    const gcMat = new THREE.MeshStandardMaterial({ map: gcTex, transparent: true, alphaTest: 0.1, roughness: 0.55, metalness: 0.12 });
    const screenMat = new THREE.MeshStandardMaterial({
      map: screenTex, roughness: 0.3, emissive: 0x222018, emissiveIntensity: 0.18,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const cardPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 2.05), gcMat);
    root.add(cardPlane);
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.84), screenMat);
    s.position.set(-0.06, 0.02, 0.08);
    root.add(s);
    return root;
  }

  // Camera textured with user's camera3_cut.png shell + live LCD screen
  const camTex = new THREE.TextureLoader().load('./assets/camera3_cut.png');
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd8cec4, metalness: 0.72, roughness: 0.25 });
  const frontMat = new THREE.MeshStandardMaterial({ map: camTex, roughness: 0.32, metalness: 0.28 });
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex, roughness: 0.2, emissive: 0xfff4de, emissiveIntensity: 0.16,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
  });

  const box = new THREE.Mesh(new THREE.BoxGeometry(1.44, 1.98, 0.26), [
    bodyMat, bodyMat, bodyMat, bodyMat, frontMat, bodyMat
  ]);
  root.add(box);

  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 1.08), screenMat);
  lcd.position.set(0.31, 0.14, 0.155);
  root.add(lcd);
  return root;
}

function mountThreeScene(container, setupFn) {
  if (!container || typeof THREE === 'undefined') return () => {};
  const w = container.clientWidth || 320;
  const h = container.clientHeight || 280;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(w, h);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const amb = new THREE.AmbientLight(0xfff6ea, 0.78);
  const key = new THREE.DirectionalLight(0xfff2dc, 1.15);
  key.position.set(2.5, 4.2, 4.5);
  const rim = new THREE.PointLight(0xff9b4a, 0.85, 12);
  rim.position.set(-2.4, -1.8, 2.2);
  scene.add(amb, key, rim);

  const update = setupFn({ scene, camera, renderer, dom: renderer.domElement });
  let rafId = 0;
  const start = performance.now();
  const loop = now => {
    update?.((now - start) / 1000);
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  const cleanup = () => { cancelAnimationFrame(rafId); renderer.dispose(); };
  registerCleanup(cleanup);
  return cleanup;
}

/* === 1. CABINET WALL VIEW (柜子.jpg) === */
function renderCabinet(main, showToast, onJumpScenario) {
  const slots = Array.from({ length: 9 }, (_, i) => state.vocabItems[i] || null);
  const peekItem = vbState.peekIndex !== null ? state.vocabItems[vbState.peekIndex] : null;

  main.innerHTML = `
    <div class="vb-cabinet-stage">
      <span class="vb-cabinet-sign-text">Nene · 收藏柜</span>

      <div class="vb-cabinet-grid">
        ${slots.map((item, idx) => `
          <div class="vb-niche" data-niche-idx="${idx}">
            ${item ? `${renderTraceMarksHtml(item.reviewCount)}<div class="vb-niche-item-wrap">${renderCollectibleMarkup(item, { mode: 'placing' })}</div>` : ''}
            <span class="vb-niche-num">${String(idx + 1).padStart(2, '0')}</span>
          </div>
        `).join('')}
      </div>

      ${vbState.menuOpen ? `<div class="vb-fab-backdrop" id="vb-fab-backdrop"></div>` : ''}

      <div class="vb-fab-zone ${vbState.menuOpen ? 'menu-open' : ''}" id="vb-fab-zone">
        <button class="vb-fab-option vb-fab-opt-1" id="vb-opt-peek" title="Quick Peek">
          <span>窥</span>
          <span class="vb-fab-option-label">Quick Peek</span>
        </button>
        <button class="vb-fab-option vb-fab-opt-2" id="vb-opt-recall" title="Recall Mode">
          <span>忆</span>
          <span class="vb-fab-option-label">Recall Mode</span>
        </button>
        <button class="vb-fab-option vb-fab-opt-3" id="vb-opt-typing" title="打字复习">
          <span>键</span>
          <span class="vb-fab-option-label">打字复习</span>
        </button>

        ${!vbState.menuOpen ? `<div class="vb-fab-hint">点按添加 · 长按复习</div>` : ''}
        <button class="vb-fab-main" id="vb-fab-main" aria-label="添加或复习词汇">+</button>
      </div>

      ${peekItem ? renderQuickPeekModal(peekItem) : ''}
    </div>
  `;

  main.querySelectorAll('[data-niche-idx]').forEach(el => {
    el.addEventListener('click', () => {
      const idx = Number(el.dataset.nicheIdx);
      if (state.vocabItems[idx]) {
        playMechTick(760, 0.025, 0.05);
        vbState.peekIndex = idx;
        vbState.view = 'quick-peek';
        renderVocab(main, { showToast, onJumpScenario });
      } else {
        showToast('空柜格 · 轻点右下角红钮添加收藏品');
      }
    });
  });

  const fab = document.getElementById('vb-fab-main');
  let pressTimer = null;
  let didLongPress = false;

  const startPress = e => {
    if (e.button && e.button !== 0) return;
    didLongPress = false;
    fab.classList.add('pressing');
    pressTimer = setTimeout(() => {
      didLongPress = true;
      fab.classList.remove('pressing');
      playMechTick(540, 0.035, 0.08);
      if (navigator.vibrate) navigator.vibrate(18);
      vbState.menuOpen = !vbState.menuOpen;
      renderVocab(main, { showToast, onJumpScenario });
    }, 380);
  };

  const endPress = () => {
    fab.classList.remove('pressing');
    if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
  };

  fab.addEventListener('pointerdown', startPress);
  fab.addEventListener('pointerup', () => {
    endPress();
    if (!didLongPress) {
      if (vbState.menuOpen) {
        vbState.menuOpen = false;
        renderVocab(main, { showToast, onJumpScenario });
      } else {
        playMechTick(780, 0.024, 0.05);
        vbState.view = 'select';
        renderVocab(main, { showToast, onJumpScenario });
      }
    }
  });
  fab.addEventListener('pointerleave', endPress);
  fab.addEventListener('pointercancel', endPress);
  fab.addEventListener('contextmenu', e => {
    e.preventDefault();
    endPress();
    playMechTick(540, 0.035, 0.08);
    vbState.menuOpen = true;
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-fab-backdrop')?.addEventListener('click', () => {
    vbState.menuOpen = false;
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-opt-peek')?.addEventListener('click', () => {
    playMechTick(780, 0.024, 0.05);
    vbState.menuOpen = false;
    vbState.peekIndex = 0;
    vbState.view = 'quick-peek';
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-opt-recall')?.addEventListener('click', () => {
    playMechTick(780, 0.024, 0.05);
    vbState.menuOpen = false;
    vbState.recallIndex = 0;
    vbState.view = 'recall';
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-opt-typing')?.addEventListener('click', () => {
    playMechTick(780, 0.024, 0.05);
    vbState.menuOpen = false;
    vbState.typingIndex = 0;
    vbState.typingPos = 0;
    vbState.typingErrorIdx = -1;
    vbState.typingLiftWordIdx = -1;
    vbState.typingDone = false;
    vbState.typingStage = 'typing';
    vbState.view = 'typing';
    renderVocab(main, { showToast, onJumpScenario });
  });

  bindQuickPeekEvents(main, showToast, onJumpScenario, peekItem);
}

const POSTER_TEMPLATES = [
  { key: 'vermilion', name: '朱红编辑海报', sampleTerm: 'Dinner & Cheers', sampleMeaning: '活字排印 · 朱红编辑风', theme: 'theme-vermilion' },
  { key: 'olive', name: '橄榄金框标本', sampleTerm: 'Atelier Specimen', sampleMeaning: '椭圆定焦 · 橄榄烫金框', theme: 'theme-olive' },
  { key: 'cream', name: '米白动能海报', sampleTerm: '이어 달리기', sampleMeaning: '倾角拍入 · 米白纸张风', theme: 'theme-cream' }
];

/* === 2. 3D COLLECTIBLE SELECTOR (3 Poster Templates, swipe left/right) === */
function renderSelectCollectible(main, showToast, onJumpScenario) {
  let tplIdx = POSTER_TEMPLATES.findIndex(t => t.key === vbState.draftType);
  if (tplIdx < 0) {
    tplIdx = 0;
    vbState.draftType = POSTER_TEMPLATES[0].key;
  }
  const tpl = POSTER_TEMPLATES[tplIdx];
  const previewItem = {
    collectibleType: 'acrylic',
    term: tpl.sampleTerm,
    meaning: tpl.sampleMeaning,
    speechLang: tpl.key === 'cream' ? 'ko-KR' : 'en-US',
    serialNo: `NO. 00${tplIdx + 1}`,
    dateStr: '2026.12.13',
    imageDataUrl: '',
    posterLayout: {
      fontSize: tpl.key === 'cream' ? 28 : 26,
      lineHeight: 1.16,
      letterSpacing: '0.04em',
      theme: tpl.theme
    }
  };
  const enterClass = vbState.swipeEnterFrom === 'left'
    ? 'enter-from-left'
    : (vbState.swipeEnterFrom === 'right' ? 'enter-from-right' : '');
  vbState.swipeEnterFrom = null;

  main.innerHTML = `
    <div class="vb-studio-stage">
      <div class="vb-studio-top">
        <button class="vb-studio-back" id="vb-sel-back">←</button>
        <span class="vb-studio-index">${String(tplIdx + 1).padStart(2, '0')} / 03 · ${tpl.name}</span>
      </div>

      <div class="vb-3d-inspect-stage" id="vb-inspect-stage">
        <div class="vb-3d-inspect-obj ${enterClass}" id="vb-inspect-obj" style="width:176px;">
          ${renderCollectibleMarkup(previewItem, { mode: 'angled' })}
        </div>
      </div>

      <div class="vb-swipe-cue">左右滑动切换模版 · 轻点定制内容</div>
    </div>
  `;

  const stage = document.getElementById('vb-inspect-stage');
  const obj = document.getElementById('vb-inspect-obj');
  let rx = 6, ry = -8, dragging = false;
  let startX = 0, startY = 0, lastX = 0, lastY = 0, totalDx = 0, totalDy = 0, animatingOut = false;

  const applyTilt = (dx = 0) => {
    const shift = dx * 0.65;
    const swing = dx * 0.08;
    obj.style.transform = `translateX(${shift}px) rotateX(${rx}deg) rotateY(${ry + swing}deg)`;
  };

  if (enterClass) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        obj.classList.remove('enter-from-left', 'enter-from-right');
        applyTilt(0);
      });
    });
  } else {
    applyTilt(0);
  }

  const onDown = e => {
    if (animatingOut) return;
    dragging = true;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    totalDx = 0;
    totalDy = 0;
    obj.classList.add('dragging');
  };

  const onMove = e => {
    if (!dragging || animatingOut) return;
    totalDx = e.clientX - startX;
    totalDy = e.clientY - startY;
    ry = Math.max(-38, Math.min(38, ry + (e.clientX - lastX) * 0.34));
    rx = Math.max(-28, Math.min(28, rx - (e.clientY - lastY) * 0.28));
    lastX = e.clientX;
    lastY = e.clientY;
    applyTilt(totalDx);
  };

  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    obj.classList.remove('dragging');

    if (Math.abs(totalDx) > 55) {
      animatingOut = true;
      const dir = totalDx < 0 ? 'left' : 'right';
      playMechTick(820, 0.025, 0.06);
      obj.classList.add(dir === 'left' ? 'exit-left' : 'exit-right');
      setTimeout(() => {
        const cur = POSTER_TEMPLATES.findIndex(t => t.key === vbState.draftType);
        const nextIdx = dir === 'left'
          ? (cur + 1) % POSTER_TEMPLATES.length
          : (cur - 1 + POSTER_TEMPLATES.length) % POSTER_TEMPLATES.length;
        vbState.draftType = POSTER_TEMPLATES[nextIdx].key;
        vbState.swipeEnterFrom = dir === 'left' ? 'right' : 'left';
        renderSelectCollectible(main, showToast, onJumpScenario);
      }, 280);
      return;
    }

    if (Math.abs(totalDx) < 10 && Math.abs(totalDy) < 10) {
      playMechTick(840, 0.025, 0.06);
      vbState.draftTerm = '';
      vbState.draftMeaning = '';
      vbState.draftExample = '';
      vbState.draftImage = '';
      vbState.view = 'form';
      renderVocab(main, { showToast, onJumpScenario });
      return;
    }

    applyTilt(0);
  };

  stage.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  registerCleanup(() => {
    stage.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  });

  document.getElementById('vb-sel-back').addEventListener('click', () => {
    vbState.view = 'cabinet';
    renderVocab(main, { showToast, onJumpScenario });
  });
}

/* === 3. CUSTOMIZE FORM === */
function renderForm(main, showToast, onJumpScenario) {
  main.innerHTML = `
    <div class="vb-studio-stage">
      <div class="vb-studio-top">
        <button class="vb-studio-back" id="vb-form-back">← 重选收藏品</button>
        <span style="font-size:12px;color:rgba(244,242,234,0.72);">
          ${(POSTER_TEMPLATES.find(t => t.key === vbState.draftType) || POSTER_TEMPLATES[0]).name} · 定制内容
        </span>
      </div>

      <div class="vb-form-wrap">
        <div>
          <label class="vb-form-label" for="vb-input-term">词汇/短语</label>
          <input class="vb-form-input" id="vb-input-term" type="text" placeholder="例如：put the dressing on the side" value="${escapeHtml(vbState.draftTerm)}" />
        </div>

        <div>
          <label class="vb-form-label" for="vb-input-meaning">翻译</label>
          <input class="vb-form-input" id="vb-input-meaning" type="text" placeholder="例如：把沙拉酱单独放在旁边" value="${escapeHtml(vbState.draftMeaning)}" />
        </div>

        <div>
          <label class="vb-form-label" for="vb-input-example">例句（可选）</label>
          <input class="vb-form-input" id="vb-input-example" type="text" placeholder="例如：I usually ask for the sauce on the side." value="${escapeHtml(vbState.draftExample)}" />
        </div>

        <div>
          <label class="vb-form-label">图片（可选，有图时优先显示在屏幕上）</label>
          <div style="display:flex;align-items:center;gap:14px;">
            <label class="vb-upload-square" for="vb-input-img">
              ${vbState.draftImage ? `<img src="${vbState.draftImage}" alt="preview" />` : '+'}
            </label>
            <input id="vb-input-img" type="file" accept="image/*" style="display:none;" />
            ${vbState.draftImage
              ? `<button class="vb-studio-back" id="vb-clear-img" type="button">移除图片</button>`
              : `<span style="font-size:12px;color:rgba(244,242,234,0.62);">未添加图片时屏幕将展示词汇文字</span>`}
          </div>
        </div>

        <button class="vb-confirm-btn" id="vb-form-confirm">确认放入 1 号柜子</button>
      </div>
    </div>
  `;

  document.getElementById('vb-form-back').addEventListener('click', () => {
    vbState.view = 'select';
    renderVocab(main, { showToast, onJumpScenario });
  });

  const termEl = document.getElementById('vb-input-term');
  const meaningEl = document.getElementById('vb-input-meaning');
  const exampleEl = document.getElementById('vb-input-example');
  termEl.addEventListener('input', () => { vbState.draftTerm = termEl.value; });
  meaningEl.addEventListener('input', () => { vbState.draftMeaning = meaningEl.value; });
  exampleEl.addEventListener('input', () => { vbState.draftExample = exampleEl.value; });

  document.getElementById('vb-input-img').addEventListener('change', e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      vbState.draftImage = String(reader.result || '');
      renderForm(main, showToast, onJumpScenario);
    };
    reader.readAsDataURL(file);
  });

  document.getElementById('vb-clear-img')?.addEventListener('click', () => {
    vbState.draftImage = '';
    renderForm(main, showToast, onJumpScenario);
  });

  document.getElementById('vb-form-confirm').addEventListener('click', () => {
    const term = termEl.value.trim();
    const meaning = meaningEl.value.trim();
    if (!term || !meaning) {
      showToast('请先填写词汇/短语和翻译');
      return;
    }

    const example = exampleEl.value.trim();
    const hasHangul = /[\uAC00-\uD7AF\u1100-\u11FF]/.test(term);
    const hasKana = /[\u3040-\u30FF]/.test(term);
    const detectedLang = hasHangul ? 'ko-KR' : hasKana ? 'ja-JP' : (state.language === 'ja' ? 'ja-JP' : state.language === 'ko' ? 'ko-KR' : 'en-US');

    const posterLayout = computeTypographicLayout(term, Boolean(vbState.draftImage), vbState.draftType);
    const now = new Date();
    const dateStr = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;
    const serialNo = `NO. ${String(state.vocabItems.length + 1).padStart(3, '0')}`;

    const newItem = {
      id: `vb_${Date.now()}`,
      category: term.includes(' ') ? 'Phrases' : 'Words',
      term,
      reading: '',
      speechLang: detectedLang,
      meaning,
      relatedDialogue: '',
      example,
      note: vbState.draftImage ? '已附带记忆图片' : '',
      collectibleType: vbState.draftType,
      imageDataUrl: vbState.draftImage || '',
      posterLayout,
      serialNo,
      dateStr,
      reviewCount: 0
    };

    state.vocabItems.unshift(newItem);
    state.newestVocabId = newItem.id;
    saveState();
    recordActivity('save_word', `收藏词汇 · ${term}`);
    playMechTick(860, 0.03, 0.07);

    vbState.view = 'generate';
    renderVocab(main, { showToast, onJumpScenario });
  });
}

/* === 3.5 FIVE-STAGE ACRYLIC COLLECTIBLE GENERATION === */
function computeTypographicLayout(term, hasImg, preferredTemplate) {
  const raw = String(term || '').trim();
  let weighted = 0;
  for (const ch of raw) {
    weighted += /[\u3000-\u9FFF\uAC00-\uD7AF]/.test(ch) ? 1.65 : 1;
  }
  let fontSize = 34;
  let lineHeight = 1.12;
  let letterSpacing = '0.04em';
  if (hasImg) {
    if (weighted > 34) { fontSize = 17; lineHeight = 1.3; }
    else if (weighted > 20) { fontSize = 21; lineHeight = 1.24; }
    else if (weighted > 10) { fontSize = 26; lineHeight = 1.18; }
    else { fontSize = 30; lineHeight = 1.14; }
  } else {
    if (weighted > 48) { fontSize = 16; lineHeight = 1.36; letterSpacing = '0.02em'; }
    else if (weighted > 28) { fontSize = 21; lineHeight = 1.28; letterSpacing = '0.03em'; }
    else if (weighted > 16) { fontSize = 26; lineHeight = 1.2; }
    else if (weighted > 9) { fontSize = 31; lineHeight = 1.14; }
  }

  let theme = 'theme-vermilion';
  if (preferredTemplate === 'olive' || preferredTemplate === 'cream' || preferredTemplate === 'vermilion') {
    theme = `theme-${preferredTemplate}`;
  } else if (hasImg) {
    theme = 'theme-olive';
  } else {
    const hash = Array.from(raw).reduce((acc, c) => acc + c.charCodeAt(0), 0);
    theme = hash % 2 === 0 ? 'theme-cream' : 'theme-vermilion';
  }
  return { fontSize, lineHeight, letterSpacing, theme };
}

function renderGenerateCollectible(main, showToast, onJumpScenario) {
  const item = state.vocabItems[0];
  if (!item) {
    vbState.view = 'cabinet';
    renderCabinet(main, showToast, onJumpScenario);
    return;
  }

  const hasImg = Boolean(item.imageDataUrl);
  const layout = item.posterLayout || computeTypographicLayout(item.term, hasImg);
  const serialNo = item.serialNo || `NO. ${String(state.vocabItems.length).padStart(3, '0')}`;
  const langCode = (item.speechLang || 'en-US').slice(0, 2).toUpperCase();
  const now = new Date();
  const dateStr = item.dateStr || `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')}`;

  const tplKey = (layout.theme || 'theme-vermilion').replace('theme-', '');
  main.innerHTML = `
    <div class="vb-gen-stage phase-1 tpl-${tplKey}" id="vb-gen-stage">
      <div class="vb-gen-hud">
        <button class="vb-studio-back" id="vb-gen-skip">← 跳过</button>
        <span class="vb-gen-phase-pill" id="vb-gen-phase-pill">01 / 05 · 内容出现</span>
      </div>

      <div class="vb-gen-viewport" id="vb-gen-viewport">
        <div class="vb-acrylic-unit" id="vb-acrylic-unit">
          <!-- Layer A: Independent Acrylic Frame -->
          <div class="vb-acrylic-frame">
            <div class="vb-acrylic-sheen"></div>
          </div>

          <!-- Layer B: Independent Fixed-Dimension Typographic Artboard (280x380, scales proportionally without reflow) -->
          <div class="vb-poster-artboard ${layout.theme}" id="vb-poster-artboard">
            <div class="vb-artboard-bg"></div>
            <div class="vb-artboard-inner">
              <div class="vb-art-meta vb-art-meta-top">
                <span class="vb-art-meta-item d1">${serialNo}</span>
                <span class="vb-art-meta-item d2">${langCode}</span>
                <span class="vb-art-meta-item d3">${dateStr}</span>
              </div>

              <div class="vb-art-hero">
                ${hasImg
                  ? `<div class="vb-art-oval-img"><img src="${item.imageDataUrl}" alt="specimen visual" /></div>`
                  : (layout.theme === 'theme-olive' ? `<div class="vb-art-crest">SPECIMEN</div>` : '')}
                <div class="vb-art-main-term" style="font-size:${layout.fontSize}px;line-height:${layout.lineHeight};letter-spacing:${layout.letterSpacing};">
                  ${escapeHtml(item.term)}
                </div>
                <div class="vb-art-meaning">${escapeHtml(item.meaning)}</div>
              </div>

              <div class="vb-art-meta vb-art-meta-bottom">
                <span>NENE ARCHIVE</span>
                <span>ACRYLIC SPECIMEN</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="vb-gen-footer" id="vb-gen-footer">
        <span style="font-family:var(--font-mono);font-size:11px;letter-spacing:0.08em;color:rgba(250,247,240,0.52);">
          正在封装亚克力收藏品…
        </span>
      </div>
    </div>
  `;

  const stageEl = document.getElementById('vb-gen-stage');
  const pillEl = document.getElementById('vb-gen-phase-pill');
  const footerEl = document.getElementById('vb-gen-footer');
  const unitEl = document.getElementById('vb-acrylic-unit');
  const viewportEl = document.getElementById('vb-gen-viewport');

  let specimenReady = false;
  let rx = 4, ry = -6, dragging = false, lastX = 0, lastY = 0;

  const applyTilt = () => {
    if (!specimenReady || !unitEl) return;
    unitEl.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  };

  const onDown = e => {
    if (!specimenReady) return;
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    unitEl.style.transition = 'none';
  };
  const onMove = e => {
    if (!dragging) return;
    ry = Math.max(-28, Math.min(28, ry + (e.clientX - lastX) * 0.35));
    rx = Math.max(-22, Math.min(22, rx - (e.clientY - lastY) * 0.3));
    lastX = e.clientX;
    lastY = e.clientY;
    applyTilt();
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    unitEl.style.transition = 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)';
  };

  viewportEl.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  registerCleanup(() => {
    viewportEl.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  });

  const goCabinetPlace = () => {
    clearGenTimers();
    playCabinetPlace();
    vbState.view = 'placing';
    renderVocab(main, { showToast, onJumpScenario });
  };

  document.getElementById('vb-gen-skip').addEventListener('click', goCabinetPlace);

  const phases = [
    { delay: 650, cls: 'phase-2', label: '02 / 05 · 排版生成', tick: 680 },
    { delay: 1400, cls: 'phase-3', label: '03 / 05 · 辅助信息出现', tick: 740 },
    { delay: 2200, cls: 'phase-4', label: '04 / 05 · 缩放装入', tick: 820 },
    { delay: 3050, cls: 'phase-5', label: '05 / 05 · 材质生成完成', tick: 920 }
  ];

  phases.forEach(p => {
    const tid = setTimeout(() => {
      if (!document.getElementById('vb-gen-stage')) return;
      stageEl.classList.add(p.cls);
      pillEl.textContent = p.label;
      playMechTick(p.tick, 0.024, 0.05);

      if (p.cls === 'phase-5') {
        specimenReady = true;
        applyTilt();
        footerEl.innerHTML = `
          <div style="display:flex;gap:10px;width:100%;max-width:300px;">
            <button class="vb-studio-back" id="vb-gen-replay" style="padding:10px 14px;">重播</button>
            <button class="vb-confirm-btn" id="vb-gen-place" style="flex:1;margin-top:0;">放入 1 号展示柜 →</button>
          </div>
        `;
        document.getElementById('vb-gen-place').addEventListener('click', goCabinetPlace);
        document.getElementById('vb-gen-replay').addEventListener('click', () => {
          renderGenerateCollectible(main, showToast, onJumpScenario);
        });
      }
    }, p.delay);
    genTimerIds.push(tid);
  });
}

/* === 4. 3D PLACING INTO #1 CABINET ZOOM (uses camera3_cut.png) === */
function renderPlacing(main, showToast, onJumpScenario) {
  const item = state.vocabItems[0];
  main.innerHTML = `
    <div class="vb-placing-stage" id="vb-placing-stage">
      <div class="vb-gift-burst"></div>
      <div class="vb-gift-halo"></div>
      <div class="vb-placing-obj">
        ${renderCollectibleMarkup(item, { mode: 'placing' })}
      </div>
      <div style="position:relative;z-index:4;margin-top:22px;font-size:13.5px;color:rgba(255,235,210,0.92);letter-spacing:0.04em;background:rgba(20,10,5,0.68);padding:7px 16px;border-radius:20px 6px 20px 20px;border:1px solid rgba(255,224,158,0.28);">
        拆礼诞生 · 收入 1 号展示柜
      </div>
    </div>
  `;

  const finish = () => {
    if (placingTimer) { clearTimeout(placingTimer); placingTimer = null; }
    vbState.view = 'cabinet';
    renderVocab(main, { showToast, onJumpScenario });
  };

  placingTimer = setTimeout(finish, 2250);
  document.getElementById('vb-placing-stage').addEventListener('click', finish);
}

/* === 5. RECALL MODE: 红色窗帘.jpg + 3D PILLAR & COLLECTIBLE === */
function renderRecall(main, showToast, onJumpScenario) {
  const item = state.vocabItems[vbState.recallIndex] || state.vocabItems[0];
  if (!item) {
    vbState.view = 'cabinet';
    renderCabinet(main, showToast, onJumpScenario);
    return;
  }

  main.innerHTML = `
    <div class="vb-recall-stage">
      <div class="vb-recall-top">
        <button class="vb-studio-back" id="vb-recall-back">← 返回柜子</button>
        <span style="font-size:11.5px;letter-spacing:0.12em;color:rgba(255,220,220,0.75);">RECALL MODE · 3D</span>
      </div>

      <div class="vb-recall-info" style="gap:18px;">
        <div class="vb-shimmer-block vb-shimmer-1">
          <div style="font-size:10px;letter-spacing:0.16em;color:rgba(255,210,208,0.62);text-transform:uppercase;margin-bottom:4px;">词汇 · 翻译</div>
          <div style="font-family:var(--font-serif);font-size:25px;line-height:1.18;color:#FFFDF8;margin-bottom:5px;">${escapeHtml(item.term)}</div>
          <div style="font-size:15px;font-weight:500;color:#F3DF89;">${escapeHtml(item.meaning)}</div>
        </div>

        <div class="vb-shimmer-block vb-shimmer-2">
          <div style="font-size:10px;letter-spacing:0.16em;color:rgba(255,210,208,0.56);text-transform:uppercase;margin-bottom:4px;">相关对话</div>
          <div style="font-size:13px;line-height:1.55;color:rgba(255,245,238,0.82);">
            ${escapeHtml(item.relatedDialogue || '暂无关联对话记录')}
          </div>
        </div>

        <div class="vb-shimmer-block vb-shimmer-3">
          <div style="font-size:10px;letter-spacing:0.16em;color:rgba(255,210,208,0.52);text-transform:uppercase;margin-bottom:5px;">线索</div>
          ${item.imageDataUrl
            ? `<img src="${item.imageDataUrl}" alt="memory" style="width:120px;height:78px;object-fit:cover;border-radius:10px;margin-bottom:6px;box-shadow:0 8px 18px rgba(0,0,0,0.45);" />`
            : ''}
          <div style="font-size:12px;color:rgba(255,240,234,0.62);">${escapeHtml(item.note || '屏幕呈现文字记忆线索')}</div>
        </div>
      </div>

      <div class="vb-recall-three" id="vb-recall-three"></div>

      <div class="vb-recall-footer">
        <button class="vb-studio-back" id="vb-recall-speak">▶ 朗读</button>
        <button class="vb-studio-back" id="vb-recall-next">下一条</button>
        <button class="vb-confirm-btn" id="vb-recall-done" style="margin-top:0;height:34px;padding:0 14px;font-size:12.5px;">完成回忆</button>
      </div>
    </div>
  `;

  mountThreeScene(document.getElementById('vb-recall-three'), ({ scene, camera, dom }) => {
    camera.position.set(0, 0.25, 5.2);
    camera.lookAt(0, -0.35, 0);

    const assembly = new THREE.Group();
    const pillar = buildPillarMesh();
    pillar.position.set(0, -0.68, 0);
    assembly.add(pillar);

    const collectible = buildRecallCollectibleMesh(item.collectibleType || 'camera', item.term, item.imageDataUrl);
    collectible.position.set(0, 0.42, 0.08);
    collectible.scale.set(0.86, 0.86, 0.86);
    assembly.add(collectible);

    assembly.position.set(3.2, 0, 0);
    scene.add(assembly);

    let dragTiltY = -0.14;
    let dragging = false;
    let sx = 0;
    const onDown = e => { dragging = true; sx = e.clientX; };
    const onMove = e => {
      if (!dragging) return;
      dragTiltY = Math.max(-0.75, Math.min(0.65, dragTiltY + (e.clientX - sx) * 0.01));
      sx = e.clientX;
    };
    const onUp = () => { dragging = false; };
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    registerCleanup(() => {
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    });

    return t => {
      const p = Math.min(1, t / 1.05);
      const ease = 1 - Math.pow(1 - p, 3);
      assembly.position.x = 3.2 + (0.78 - 3.2) * ease;
      assembly.rotation.y += (dragTiltY - assembly.rotation.y) * 0.12;
      collectible.position.y = 0.42 + Math.sin(t * 1.8) * 0.025;
    };
  });

  document.getElementById('vb-recall-back').addEventListener('click', () => {
    vbState.view = 'cabinet';
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-recall-speak').addEventListener('click', () => {
    speakPhrase(item.term, item.speechLang || 'en-US', showToast);
  });

  document.getElementById('vb-recall-next').addEventListener('click', () => {
    playMechTick(760, 0.024, 0.05);
    vbState.recallIndex = (vbState.recallIndex + 1) % state.vocabItems.length;
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-recall-done').addEventListener('click', () => {
    markVocabReviewed(item.id);
    recordActivity('vocab_review', `Recall 回忆 · ${item.term}`);
    showToast('已完成 Recall 回忆（计入今日打卡）');
    vbState.view = 'cabinet';
    renderVocab(main, { showToast, onJumpScenario });
  });
}


/* === 6B. SHORT-VIDEO VERTICAL QUICK PEEK FEED === */
function renderQuickPeekFeed(main, showToast, onJumpScenario) {
  const items = state.vocabItems;
  if (!items.length) {
    vbState.view = 'cabinet';
    renderCabinet(main, showToast, onJumpScenario);
    return;
  }

  main.innerHTML = `
    <div class="vb-reels-stage">
      <div class="vb-reels-topbar">
        <button class="vb-studio-back" id="vb-reels-back">← 返回柜子</button>
        <span style="font-size:11.5px;letter-spacing:0.12em;color:rgba(250,247,240,0.68);">QUICK PEEK · 上下滑动</span>
      </div>

      <div class="vb-reels-feed" id="vb-reels-feed">
        ${items.map((item, idx) => `
          <section class="vb-reel-slide" data-reel-idx="${idx}">
            <div class="vb-reel-visual">
              <div class="vb-reel-obj" style="width:${item.posterLayout ? '176px' : (item.collectibleType === 'greencard' ? '176px' : '228px')};">
                ${renderCollectibleMarkup(item, { mode: 'angled' })}
              </div>
            </div>

            <div class="vb-reel-meta">
              <div style="font-family:var(--font-mono);font-size:10.5px;letter-spacing:0.14em;color:rgba(243,223,137,0.78);margin-bottom:6px;">
                #${String(idx + 1).padStart(2, '0')} ${item.reviewCount ? `· 复习 ×${item.reviewCount}` : ''}
              </div>
              <div style="font-family:var(--font-serif);font-size:26px;line-height:1.22;color:#FFFDF8;margin-bottom:6px;">
                ${escapeHtml(item.term)}
              </div>
              <div style="font-size:15px;color:#F3DF89;margin-bottom:10px;">
                ${escapeHtml(item.meaning)}
              </div>
              ${(item.example || item.relatedDialogue) ? `
                <div style="font-size:12.5px;line-height:1.5;color:rgba(255,250,240,0.76);">
                  ${escapeHtml(item.example || item.relatedDialogue)}
                </div>
              ` : ''}
            </div>

            <div class="vb-reel-rail">
              <button class="vb-rail-btn" data-reel-speak="${idx}" title="朗读">▶</button>
              <button class="vb-rail-btn" data-reel-recall="${idx}" title="进入 Recall Mode">忆</button>
              <button class="vb-rail-btn" data-reel-review="${idx}" title="打卡复习">✓</button>
            </div>
          </section>
        `).join('')}
      </div>
    </div>
  `;

  const feed = document.getElementById('vb-reels-feed');
  const startIdx = vbState.peekIndex || 0;
  if (startIdx && feed.children[startIdx]) {
    feed.children[startIdx].scrollIntoView();
  }
  const slides = Array.from(feed.querySelectorAll('.vb-reel-slide'));
  if (slides[startIdx]) slides[startIdx].classList.add('is-active');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          slides.forEach(s => s.classList.remove('is-active'));
          entry.target.classList.add('is-active');
        }
      });
    }, { root: feed, threshold: 0.55 });
    slides.forEach(s => observer.observe(s));
    registerCleanup(() => observer.disconnect());
  } else {
    slides.forEach(s => s.classList.add('is-active'));
  }

  document.getElementById('vb-reels-back').addEventListener('click', () => {
    vbState.peekIndex = null;
    vbState.view = 'cabinet';
    renderVocab(main, { showToast, onJumpScenario });
  });

  main.querySelectorAll('[data-reel-speak]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = items[Number(btn.dataset.reelSpeak)];
      if (it) speakPhrase(it.term, it.speechLang || 'en-US', showToast);
    });
  });

  main.querySelectorAll('[data-reel-recall]').forEach(btn => {
    btn.addEventListener('click', () => {
      vbState.recallIndex = Number(btn.dataset.reelRecall);
      vbState.peekIndex = null;
      vbState.view = 'recall';
      renderVocab(main, { showToast, onJumpScenario });
    });
  });

  main.querySelectorAll('[data-reel-review]').forEach(btn => {
    btn.addEventListener('click', () => {
      const it = items[Number(btn.dataset.reelReview)];
      if (it) {
        markVocabReviewed(it.id);
        recordActivity('vocab_review', `Quick Peek · ${it.term}`);
        playMechTick(840, 0.024, 0.05);
        showToast('已标记复习并留下标本印记');
        renderQuickPeekFeed(main, showToast, onJumpScenario);
      }
    });
  });
}

/* === 6. QUICK PEEK 3D MODAL === */
function renderQuickPeekModal(item) {
  return `
    <div class="vb-peek-backdrop" id="vb-peek-backdrop">
      <div class="vb-peek-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
          <span style="font-size:11px;font-weight:600;color:#7A6A58;">QUICK PEEK · #${String(vbState.peekIndex + 1).padStart(2, '0')}</span>
          <button id="vb-peek-close" style="border:none;background:transparent;font-size:18px;cursor:pointer;">✕</button>
        </div>
        <div class="vb-peek-stage" id="vb-peek-stage">
          <div class="vb-3d-inspect-obj" id="vb-peek-obj" style="width:${item.collectibleType === 'greencard' ? '110px' : '155px'};">
            ${renderCollectibleMarkup(item, { mode: 'angled' })}
          </div>
        </div>
        <div style="font-family:var(--font-serif);font-size:21px;margin-bottom:4px;">${escapeHtml(item.term)}</div>
        <div style="font-size:14.5px;color:#4B3E31;margin-bottom:10px;">${escapeHtml(item.meaning)}</div>
        <div style="background:rgba(120,95,70,0.08);border-radius:10px;padding:10px;font-size:12.5px;line-height:1.45;color:#52463A;margin-bottom:14px;">
          ${escapeHtml(item.relatedDialogue || item.note || '已收录至展示柜')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <button class="audio-btn" id="vb-peek-speak">▶ 朗读</button>
          <button class="vintage-btn" id="vb-peek-recall">进入 Recall Mode</button>
        </div>
      </div>
    </div>
  `;
}

function bindQuickPeekEvents(main, showToast, onJumpScenario, peekItem) {
  if (!peekItem) return;

  const stage = document.getElementById('vb-peek-stage');
  const obj = document.getElementById('vb-peek-obj');
  if (stage && obj) {
    let rx = 5, ry = -8, dragging = false, sx = 0, sy = 0;
    const apply = () => { obj.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`; };
    apply();
    stage.addEventListener('pointerdown', e => { dragging = true; sx = e.clientX; sy = e.clientY; });
    window.addEventListener('pointermove', e => {
      if (!dragging) return;
      ry = Math.max(-36, Math.min(36, ry + (e.clientX - sx) * 0.35));
      rx = Math.max(-28, Math.min(28, rx - (e.clientY - sy) * 0.3));
      sx = e.clientX; sy = e.clientY;
      apply();
    });
    window.addEventListener('pointerup', () => { dragging = false; });
  }

  const close = () => {
    vbState.peekIndex = null;
    renderVocab(main, { showToast, onJumpScenario });
  };
  document.getElementById('vb-peek-backdrop')?.addEventListener('click', e => {
    if (e.target.id === 'vb-peek-backdrop') close();
  });
  document.getElementById('vb-peek-close')?.addEventListener('click', close);
  document.getElementById('vb-peek-speak')?.addEventListener('click', () => {
    speakPhrase(peekItem.term, peekItem.speechLang || 'en-US', showToast);
  });
  document.getElementById('vb-peek-recall')?.addEventListener('click', () => {
    vbState.recallIndex = vbState.peekIndex;
    vbState.peekIndex = null;
    vbState.view = 'recall';
    renderVocab(main, { showToast, onJumpScenario });
  });
}

/* === 7. REDESIGNED MECHANICAL TYPING DECK + KOREAN IME + SWIPE + POSTER === */
function formatEditorialWords(text) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (tokens.length <= 1) {
    return `<span class="vb-poster-italic">${escapeHtml(text)}</span>`;
  }
  return tokens.map((w, i) => (
    i % 3 === 1
      ? `<span class="vb-poster-italic">${escapeHtml(w)}</span>`
      : escapeHtml(w)
  )).join(' ');
}

function renderTyping(main, showToast, onJumpScenario) {
  const item = state.vocabItems[vbState.typingIndex] || state.vocabItems[0];
  if (!item) {
    vbState.view = 'cabinet';
    renderCabinet(main, showToast, onJumpScenario);
    return;
  }

  const target = item.term;
  const targetChars = Array.from(target);
  const progressPct = targetChars.length ? Math.round((vbState.typingPos / targetChars.length) * 100) : 0;
  const words = target.split(/(\s+)/);
  let globalIdx = 0;
  let wordCounter = 0;

  const phraseHtml = words.map(token => {
    if (/^\s+$/.test(token)) {
      const idx = globalIdx;
      globalIdx += Array.from(token).length;
      const isCursorHere = !vbState.typingDone && vbState.typingPos === idx;
      return `<span class="vb-char ${idx < vbState.typingPos ? 'typed' : 'untyped'}">${isCursorHere ? '<span class="vb-caret"></span>' : ''}&nbsp;</span>`;
    }
    const thisWordIdx = wordCounter++;
    const liftClass = vbState.typingLiftWordIdx === thisWordIdx ? 'word-lift' : '';
    const charsHtml = Array.from(token).map(ch => {
      const idx = globalIdx++;
      const isTyped = idx < vbState.typingPos;
      const isErr = vbState.typingErrorIdx === idx;
      const isCursor = !vbState.typingDone && vbState.typingPos === idx;
      return `${isCursor ? '<span class="vb-caret"></span>' : ''}<span class="vb-char ${isTyped ? 'typed' : 'untyped'} ${isErr ? 'error-shake' : ''}">${escapeHtml(ch)}</span>`;
    }).join('');
    return `<span class="vb-word ${liftClass}">${charsHtml}</span>`;
  }).join('');

  const isPoster = vbState.typingDone && vbState.typingStage === 'poster';
  const isPulse = vbState.typingDone && vbState.typingStage === 'pulse';
  const numStr = String(vbState.typingIndex + 1).padStart(2, '0');
  const activeKeyIdx = vbState.typingPos % 7;

  const centerMarkup = isPoster ? `
    <div class="vb-poster-wrap">
      <div class="vb-poster-kicker">NENE ARCHIVE · SPECIMEN NO.${numStr}</div>
      <div class="vb-poster-head-lines">${formatEditorialWords(item.term)}</div>

      <div class="vb-poster-flank-grid">
        <div class="vb-poster-flank-left">
          <div>${escapeHtml(item.meaning)}</div>
          <div class="vb-poster-italic" style="margin-top:6px;">${escapeHtml(item.category || 'VOCAB')}</div>
          <div style="font-size:10.5px;opacity:0.62;margin-top:4px;">TRACE ×${item.reviewCount || 1}</div>
        </div>

        <div class="vb-poster-centerpiece" style="width:${item.collectibleType === 'greencard' ? '106px' : '128px'};">
          ${renderCollectibleMarkup(item, { mode: 'angled' })}
        </div>

        <div class="vb-poster-flank-right">
          <div>${escapeHtml(item.example || item.relatedDialogue || 'Daily Specimen')}</div>
          <div class="vb-poster-italic" style="margin-top:6px;">TYPED · ${new Date().toISOString().slice(0, 10)}</div>
          <div style="font-size:10.5px;opacity:0.62;margin-top:4px;">NENE STUDIO</div>
        </div>
      </div>

      <div class="vb-poster-foot-lines">
        <span class="vb-poster-italic">${escapeHtml(state.nickname || 'Learner')}</span> · ${escapeHtml(item.term)}
      </div>
      <div class="vb-poster-monogram">N</div>
    </div>
  ` : `
    <div class="vb-typing-rail">
      <div class="vb-typing-rail-fill" style="width:${progressPct}%;"></div>
    </div>

    <div class="vb-typing-card-deck" id="vb-typing-deck">
      <div class="vb-typing-meaning">${escapeHtml(item.meaning)}</div>
      <div class="vb-typing-phrase ${isPulse ? 'pulse-phase' : ''}" id="vb-typing-phrase">
        ${phraseHtml}
      </div>
      <div style="margin-top:18px;font-family:var(--font-mono);font-size:10.5px;letter-spacing:0.06em;color:rgba(255,250,238,0.48);">
        ${isPulse ? 'COMPOSING ARCHIVE POSTER...' : '点击此处呼出键盘 · 左右滑动切换'}
      </div>
    </div>

    <div class="vb-mech-keystrip" aria-hidden="true">
      ${[0,1,2,3,4,5,6].map(k => `
        <span class="vb-mech-key ${vbState.typingErrorIdx !== -1 && k === activeKeyIdx ? 'err' : (vbState.typingPos > 0 && k === activeKeyIdx ? 'lit' : '')}"></span>
      `).join('')}
    </div>
  `;

  main.innerHTML = `
    <div class="vb-typing-stage ${isPoster ? 'is-poster' : ''}" id="vb-typing-stage">
      <div class="vb-typing-topbar">
        <button class="vb-studio-back" id="vb-typing-back">← 柜子</button>
        <span class="vb-studio-index">${vbState.typingIndex + 1}/${state.vocabItems.length}</span>
        <div class="vb-typing-top-actions">
          <button class="vb-studio-back" id="vb-typing-speak">▶ 发音</button>
          <button class="vb-studio-back" id="vb-typing-next" style="background:rgba(243,223,137,0.22);border-color:rgba(243,223,137,0.65);color:#F3DF89;">下一句 →</button>
        </div>
      </div>

      ${centerMarkup}

      <input class="vb-typing-hidden-input" id="vb-typing-hidden" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" />
    </div>
  `;

  const hiddenInput = document.getElementById('vb-typing-hidden');
  if (!vbState.typingDone) hiddenInput.focus();

  const switchItem = delta => {
    if (typingPosterTimer) { clearTimeout(typingPosterTimer); typingPosterTimer = null; }
    const len = state.vocabItems.length;
    vbState.typingIndex = (vbState.typingIndex + delta + len) % len;
    vbState.typingPos = 0;
    vbState.typingErrorIdx = -1;
    vbState.typingLiftWordIdx = -1;
    vbState.typingDone = false;
    vbState.typingStage = 'typing';
    playMechTick(760, 0.02, 0.04);
    renderTyping(main, showToast, onJumpScenario);
  };

  // Swipe left / right anywhere on stage to switch sentences
  const stageEl = document.getElementById('vb-typing-stage');
  let swipeX = 0, swipeY = 0;
  stageEl.addEventListener('pointerdown', e => {
    swipeX = e.clientX;
    swipeY = e.clientY;
  });
  stageEl.addEventListener('pointerup', e => {
    if (e.target.closest('button')) return;
    const dx = e.clientX - swipeX;
    const dy = e.clientY - swipeY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      switchItem(dx < 0 ? 1 : -1);
      return;
    }
    if (!vbState.typingDone) hiddenInput.focus();
  });

  document.getElementById('vb-typing-back').addEventListener('click', () => {
    vbState.view = 'cabinet';
    renderVocab(main, { showToast, onJumpScenario });
  });

  document.getElementById('vb-typing-speak').addEventListener('click', () => {
    speakPhrase(item.term, item.speechLang || 'en-US', showToast);
    if (!vbState.typingDone) hiddenInput.focus();
  });

  document.getElementById('vb-typing-next').addEventListener('click', () => switchItem(1));

  // Full IME-safe input handling (Korean Hangul, Japanese Kana, Chinese, English)
  let isComposing = false;

  const processCommittedChars = str => {
    if (!str || vbState.typingDone) return;
    const inputChars = Array.from(str);
    let progressed = false;

    for (const typedChar of inputChars) {
      if (vbState.typingPos >= targetChars.length) break;
      const expectedChar = targetChars[vbState.typingPos];
      const isMatch = expectedChar.toLowerCase() === typedChar.toLowerCase();

      if (isMatch) {
        playMechTick(900, 0.018, 0.045);
        vbState.typingPos++;
        vbState.typingErrorIdx = -1;
        progressed = true;

        if (expectedChar === ' ' || vbState.typingPos === targetChars.length) {
          const upTo = targetChars.slice(0, vbState.typingPos).join('').trim().split(/\s+/).length - 1;
          vbState.typingLiftWordIdx = Math.max(0, upTo);
        }

        if (vbState.typingPos >= targetChars.length) {
          vbState.typingDone = true;
          vbState.typingStage = 'pulse';
          playCabinetPlace();
          markVocabReviewed(item.id);
          recordActivity('vocab_review', `打字排版 · ${item.term}`);
          renderTyping(main, showToast, onJumpScenario);
          typingPosterTimer = setTimeout(() => {
            typingPosterTimer = null;
            if (vbState.view === 'typing' && vbState.typingDone) {
              vbState.typingStage = 'poster';
              renderTyping(main, showToast, onJumpScenario);
            }
          }, 560);
          return;
        }
      } else {
        playErrorBuzz();
        vbState.typingErrorIdx = vbState.typingPos;
        renderTyping(main, showToast, onJumpScenario);
        setTimeout(() => {
          if (vbState.typingErrorIdx !== -1) {
            vbState.typingErrorIdx = -1;
            renderTyping(main, showToast, onJumpScenario);
          }
        }, 280);
        return;
      }
    }

    if (progressed) {
      renderTyping(main, showToast, onJumpScenario);
    }
  };

  hiddenInput.addEventListener('compositionstart', () => {
    isComposing = true;
  });

  hiddenInput.addEventListener('compositionend', e => {
    isComposing = false;
    const committed = e.data || hiddenInput.value;
    hiddenInput.value = '';
    processCommittedChars(committed);
  });

  hiddenInput.addEventListener('input', e => {
    if (isComposing || e.isComposing) return;
    if (vbState.typingDone) { hiddenInput.value = ''; return; }
    const val = hiddenInput.value;
    hiddenInput.value = '';
    processCommittedChars(val);
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
