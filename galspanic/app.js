(() => {
  'use strict';

  const SETTINGS_KEY = 'galspanic:settings';
  const GAME_KEY = 'galspanic';

  const CELL_UNCLAIMED = 0;
  const CELL_CLAIMED = 1;
  const CELL_TRAIL = 2;

  const DIRS = {
    up: { dx: 0, dy: -1 },
    down: { dx: 0, dy: 1 },
    left: { dx: -1, dy: 0 },
    right: { dx: 1, dy: 0 },
  };

  const DIFFICULTY_CONFIG = {
    easy: {
      label: '쉬움',
      bossSpeed: 18,
      minionCount: 1,
      minionSpeed: 15,
      crawlerCount: 1,
      crawlerSpeed: 14,
      fireInterval: 3.4,
      bulletSpeed: 22,
      timeLimit: 210,
      lives: 4,
    },
    normal: {
      label: '표준',
      bossSpeed: 24,
      minionCount: 2,
      minionSpeed: 20,
      crawlerCount: 1,
      crawlerSpeed: 19,
      fireInterval: 2.5,
      bulletSpeed: 28,
      timeLimit: 180,
      lives: 3,
    },
    hard: {
      label: '어려움',
      bossSpeed: 31,
      minionCount: 3,
      minionSpeed: 26,
      crawlerCount: 2,
      crawlerSpeed: 25,
      fireInterval: 1.85,
      bulletSpeed: 35,
      timeLimit: 160,
      lives: 3,
    },
  };

  const BOSS_ARCHETYPES = [
    { id: 'phantom', name: 'NEON PHANTOM', color: '#f43f5e', radius: 3.2 },
    { id: 'spider', name: 'CYBER SPIDER', color: '#ec4899', radius: 3.4 },
    { id: 'nova', name: 'PRISM NOVA', color: '#a855f7', radius: 3.6 },
    { id: 'viper', name: 'HYPER VIPER', color: '#f97316', radius: 3.2 },
  ];

  const ITEM_TYPES = [
    { type: 'SPD', label: 'SPEED UP', color: '#facc15', badge: 'SPD' },
    { type: 'ICE', label: 'FREEZE', color: '#22d3ee', badge: 'ICE' },
    { type: 'BMB', label: 'PANIC BOMB', color: '#f43f5e', badge: 'BMB' },
    { type: 'TIME', label: '+20 SEC', color: '#34d399', badge: '+20s' },
    { type: 'LIFE', label: '+1 LIFE', color: '#fb7185', badge: '1UP' },
  ];

  function makeSvgDataUrl(svg) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const FALLBACK_SAMPLES = [
    {
      id: 'sample-sunset',
      name: 'Neon Sunset',
      width: 640,
      height: 480,
      isSample: true,
      url: makeSvgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1e1b4b"/>
              <stop offset="55%" stop-color="#be185d"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#g1)"/>
          <circle cx="320" cy="240" r="96" fill="#fde047" opacity="0.92"/>
          <path d="M0 340 L150 245 L290 320 L460 215 L640 340 L640 480 L0 480 Z" fill="#0f172a"/>
        </svg>`
      ),
    },
    {
      id: 'sample-aurora',
      name: 'Aurora Peaks',
      width: 640,
      height: 480,
      isSample: true,
      url: makeSvgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
          <defs>
            <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#064e3b"/>
              <stop offset="50%" stop-color="#0284c7"/>
              <stop offset="100%" stop-color="#312e81"/>
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#g2)"/>
          <path d="M0 130 Q160 40 320 140 T640 110 L640 240 Q480 175 320 240 T0 215 Z" fill="#34d399" opacity="0.5"/>
          <path d="M0 360 L180 220 L340 325 L490 200 L640 360 L640 480 L0 480 Z" fill="#090d16"/>
        </svg>`
      ),
    },
    {
      id: 'sample-cyber',
      name: 'Cyber Horizon',
      width: 640,
      height: 480,
      isSample: true,
      url: makeSvgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
          <defs>
            <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="60%" stop-color="#701a75"/>
              <stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <rect width="640" height="480" fill="url(#g3)"/>
          <circle cx="320" cy="190" r="84" fill="#38bdf8" opacity="0.88"/>
          <rect x="0" y="310" width="640" height="170" fill="#111827"/>
          <path d="M0 340 H640 M0 385 H640 M0 435 H640 M160 310 L40 480 M320 310 V480 M480 310 L600 480" stroke="#f472b6" stroke-width="2.5" opacity="0.65"/>
        </svg>`
      ),
    },
  ];

  const els = {
    stage: document.getElementById('stage'),
    canvasFrame: document.getElementById('canvas-frame'),
    canvas: document.getElementById('game-canvas'),
    startHint: document.getElementById('start-hint'),
    startHintTitle: document.getElementById('start-hint-title'),
    startHintSub: document.getElementById('start-hint-sub'),
    bannerToast: document.getElementById('banner-toast'),
    pauseOverlay: document.getElementById('pause-overlay'),
    imagePill: document.getElementById('image-pill'),
    queueBadge: document.getElementById('queue-badge'),
    modeChip: document.getElementById('mode-chip'),
    modeDisplay: document.getElementById('mode-display'),
    areaPct: document.getElementById('area-pct'),
    timerDisplay: document.getElementById('timer-display'),
    livesDisplay: document.getElementById('lives-display'),
    scoreDisplay: document.getElementById('score-display'),
    bossBadge: document.getElementById('boss-badge'),
    progressTrack: document.getElementById('progress-track'),
    progressFill: document.getElementById('progress-fill'),
    progressTargetMarker: document.getElementById('progress-target-marker'),
    buffBadges: document.getElementById('buff-badges'),
    progressStripPct: document.getElementById('progress-strip-pct'),
    btnGallery: document.getElementById('btn-gallery'),
    btnPackEditor: document.getElementById('btn-pack-editor'),
    btnDrawerPackEditor: document.getElementById('btn-drawer-pack-editor'),
    btnSettings: document.getElementById('btn-settings'),
    btnSound: document.getElementById('btn-sound'),
    btnPause: document.getElementById('btn-pause'),
    btnRestart: document.getElementById('btn-restart'),
    statusBar: document.getElementById('status-bar'),
    statusTitle: document.getElementById('status-title'),
    statusSub: document.getElementById('status-sub'),
    btnNextImage: document.getElementById('btn-next-image'),
    btnCleanView: document.getElementById('btn-clean-view'),
    btnStatusRetry: document.getElementById('btn-status-retry'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    galleryPanel: document.getElementById('gallery-panel'),
    settingsPanel: document.getElementById('settings-panel'),
    imageList: document.getElementById('image-list'),
    btnApplySettings: document.getElementById('btn-apply-settings'),
    touchControls: document.getElementById('touch-controls'),
    btnTouchCut: document.getElementById('btn-touch-cut'),
  };

  const ctx = els.canvas.getContext('2d');

  // Offscreen canvases for fast rendering
  const maskCanvas = document.createElement('canvas');
  const maskCtx = maskCanvas.getContext('2d');

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { controlMode: 'arcade', difficulty: 'normal', clearTarget: 80 };
      const parsed = JSON.parse(raw);
      const controlMode = parsed.controlMode === 'simple' ? 'simple' : 'arcade';
      const difficulty = ['easy', 'normal', 'hard'].includes(parsed.difficulty)
        ? parsed.difficulty
        : 'normal';
      const targetNum = Number(parsed.clearTarget);
      const clearTarget = [75, 80, 85, 90].includes(targetNum) ? targetNum : 80;
      return { controlMode, difficulty, clearTarget };
    } catch {
      return { controlMode: 'arcade', difficulty: 'normal', clearTarget: 80 };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          controlMode: state.controlMode,
          difficulty: state.difficulty,
          clearTarget: state.clearTarget,
        })
      );
    } catch {
      // Ignore storage failures.
    }
  }

  const initialSettings = loadSettings();
  let savedLastImageId = null;

  const state = {
    images: FALLBACK_SAMPLES.map((s) => ({ ...s, cleared: false })),
    usingSamples: true,
    currentImageIndex: 0,
    clearedIds: new Set(),
    loadedImgEl: null,

    controlMode: initialSettings.controlMode,
    difficulty: initialSettings.difficulty,
    clearTarget: initialSettings.clearTarget,
    soundEnabled: true,

    status: 'ready', // ready | playing | paused | won | lost
    cleanView: false,
    justWonUntil: 0,

    canvasW: 640,
    canvasH: 480,
    dpr: 1,

    gridW: 160,
    gridH: 120,
    territory: new Uint8Array(160 * 120),
    bfsVisited: new Uint8Array(160 * 120),
    bfsQueue: new Int32Array(160 * 120),
    totalInteriorCells: 158 * 118,
    claimedInteriorCells: 0,
    areaPct: 0,

    score: 0,
    lives: 3,
    timeRemaining: 180,
    invincibleUntil: 0,
    hitFlashUntil: 0,
    toastTimer: 0,
    toastText: '',

    speedBoostUntil: 0,
    freezeUntil: 0,
    bossStunUntil: 0,

    player: {
      x: 80,
      y: 0,
      dir: null,
      mode: 'border', // border | cutting | retracting
      moveAccum: 0,
      trail: [],
      idleCutTime: 0,
      fuseActive: false,
      fuseIndex: 0,
      fuseAccum: 0,
    },

    boss: {
      archetype: BOSS_ARCHETYPES[0],
      x: 80,
      y: 60,
      vx: 16,
      vy: 14,
      fireTimer: 2.0,
      chargeTimer: 0,
      dashTimer: 0,
      phase: 0,
    },

    minions: [],
    crawlers: [],
    bullets: [],
    items: [],
    itemSpawnTimer: 10,
    particles: [],

    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      cut: false,
    },
    pointerCut: false,
    pointerDir: null,
    lastPointerGrid: null,
  };

  // --- Audio Engine (Web Audio API) ---
  let audioCtx = null;

  function ensureAudio() {
    if (!state.soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'square', gainVal = 0.06, slideTo = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  function playCaptureSfx(isPanic = false) {
    if (isPanic) {
      playTone(523, 0.09, 'triangle', 0.09);
      setTimeout(() => playTone(659, 0.09, 'triangle', 0.09), 70);
      setTimeout(() => playTone(784, 0.12, 'triangle', 0.1), 140);
      setTimeout(() => playTone(1046, 0.22, 'square', 0.08), 210);
    } else {
      playTone(440, 0.08, 'triangle', 0.07, 680);
      setTimeout(() => playTone(660, 0.12, 'triangle', 0.06, 880), 65);
    }
  }

  function playHitSfx() {
    playTone(220, 0.22, 'sawtooth', 0.09, 65);
  }

  function playItemSfx() {
    playTone(587, 0.07, 'sine', 0.08);
    setTimeout(() => playTone(880, 0.14, 'sine', 0.08), 65);
  }

  function playWinSfx() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((n, i) => {
      setTimeout(() => playTone(n, 0.16, 'triangle', 0.08), i * 85);
    });
  }

  // --- Image & Layout Helpers ---
  function getCurrentImage() {
    return state.images[state.currentImageIndex] || state.images[0];
  }

  function showToast(text, duration = 2.0) {
    state.toastText = text;
    state.toastTimer = duration;
    els.bannerToast.textContent = text;
    els.bannerToast.hidden = false;
  }

  function computeLayout(preserveGame = true) {
    const stageRect = els.stage.getBoundingClientRect();
    if (stageRect.width <= 0 || stageRect.height <= 0) return;

    const img = getCurrentImage();
    const imgW = Math.max(1, Number(img?.width) || 640);
    const imgH = Math.max(1, Number(img?.height) || 480);
    const aspect = imgW / imgH;

    const touchH =
      els.touchControls && getComputedStyle(els.touchControls).display !== 'none'
        ? els.touchControls.offsetHeight + 12
        : 0;
    const statusH = !els.statusBar.hidden ? els.statusBar.offsetHeight + 14 : 0;

    const availW = Math.max(240, stageRect.width - 24);
    const availH = Math.max(200, stageRect.height - 20 - touchH - statusH);

    let frameW = availW;
    let frameH = frameW / aspect;
    if (frameH > availH) {
      frameH = availH;
      frameW = frameH * aspect;
    }

    frameW = Math.max(220, Math.floor(frameW));
    frameH = Math.max(160, Math.floor(frameH));

    els.canvasFrame.style.width = `${frameW}px`;
    els.canvasFrame.style.height = `${frameH}px`;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.canvasW = frameW;
    state.canvasH = frameH;
    state.dpr = dpr;

    els.canvas.width = Math.round(frameW * dpr);
    els.canvas.height = Math.round(frameH * dpr);

    if (!preserveGame) {
      rebuildMaskCanvas();
    }
  }

  function loadCurrentImageAsset() {
    const imgData = getCurrentImage();
    if (!imgData) return;
    const imgEl = new Image();
    imgEl.crossOrigin = 'anonymous';
    imgEl.onload = () => {
      if (getCurrentImage()?.id !== imgData.id) return;
      state.loadedImgEl = imgEl;
    };
    imgEl.onerror = () => {
      if (getCurrentImage()?.id !== imgData.id) return;
      state.loadedImgEl = null;
    };
    imgEl.src = imgData.url;
  }

  // --- Territory Grid Logic ---
  function initGridForCurrentImage() {
    const img = getCurrentImage();
    const imgW = Math.max(1, Number(img?.width) || 640);
    const imgH = Math.max(1, Number(img?.height) || 480);

    let gw, gh;
    if (imgW >= imgH) {
      gw = 160;
      gh = Math.max(80, Math.round(160 * (imgH / imgW)));
    } else {
      gh = 160;
      gw = Math.max(80, Math.round(160 * (imgW / imgH)));
    }

    state.gridW = gw;
    state.gridH = gh;
    const len = gw * gh;
    state.territory = new Uint8Array(len);
    state.bfsVisited = new Uint8Array(len);
    state.bfsQueue = new Int32Array(len);

    // Outer 1-cell border is CLAIMED (1), interior is UNCLAIMED (0)
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        if (x === 0 || x === gw - 1 || y === 0 || y === gh - 1) {
          state.territory[y * gw + x] = CELL_CLAIMED;
        }
      }
    }

    state.totalInteriorCells = (gw - 2) * (gh - 2);
    state.claimedInteriorCells = 0;
    state.areaPct = 0;

    maskCanvas.width = gw;
    maskCanvas.height = gh;
    rebuildMaskCanvas();
  }

  function inBounds(x, y) {
    return x >= 0 && x < state.gridW && y >= 0 && y < state.gridH;
  }

  function isActiveBorder(x, y) {
    const gw = state.gridW;
    const gh = state.gridH;
    if (x < 0 || x >= gw || y < 0 || y >= gh) return false;
    if (state.territory[y * gw + x] !== CELL_CLAIMED) return false;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nx = x + dx;
        const ny = y + dy;
        if (nx >= 0 && nx < gw && ny >= 0 && ny < gh) {
          if (state.territory[ny * gw + nx] === CELL_UNCLAIMED) {
            return true;
          }
        }
      }
    }
    return false;
  }

  function rebuildMaskCanvas() {
    const gw = state.gridW;
    const gh = state.gridH;
    const imgData = maskCtx.createImageData(gw, gh);
    const data = imgData.data;
    const terr = state.territory;

    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const idx = y * gw + x;
        const p = idx * 4;
        const v = terr[idx];
        if (v === CELL_UNCLAIMED) {
          // Dark cyber-veil with subtle grid tint
          const gridLine = x % 8 === 0 || y % 8 === 0;
          data[p] = gridLine ? 18 : 8;
          data[p + 1] = gridLine ? 28 : 12;
          data[p + 2] = gridLine ? 54 : 26;
          data[p + 3] = 242;
        } else if (v === CELL_CLAIMED && isActiveBorder(x, y)) {
          // Neon cyan border
          data[p] = 34;
          data[p + 1] = 211;
          data[p + 2] = 238;
          data[p + 3] = 255;
        } else {
          data[p + 3] = 0;
        }
      }
    }

    maskCtx.putImageData(imgData, 0, 0);
  }

  function findNearestUnclaimed(sx, sy) {
    const gw = state.gridW;
    const gh = state.gridH;
    const cx = Math.max(1, Math.min(gw - 2, Math.round(sx)));
    const cy = Math.max(1, Math.min(gh - 2, Math.round(sy)));
    if (state.territory[cy * gw + cx] === CELL_UNCLAIMED) {
      return { x: cx, y: cy };
    }
    let best = null;
    let bestDist = Infinity;
    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1; x < gw - 1; x++) {
        if (state.territory[y * gw + x] === CELL_UNCLAIMED) {
          const d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
          if (d < bestDist) {
            bestDist = d;
            best = { x, y };
          }
        }
      }
    }
    return best;
  }

  function findNearestActiveBorder(sx, sy) {
    const gw = state.gridW;
    const gh = state.gridH;
    let best = { x: Math.floor(gw / 2), y: 0 };
    let bestDist = Infinity;
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        if (isActiveBorder(x, y)) {
          const d = (x - sx) * (x - sx) + (y - sy) * (y - sy);
          if (d < bestDist) {
            bestDist = d;
            best = { x, y };
          }
        }
      }
    }
    return best;
  }

  function spawnParticles(gx, gy, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 8 + Math.random() * 24;
      state.particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
      });
    }
  }

  function completeCapture() {
    const gw = state.gridW;
    const gh = state.gridH;
    const terr = state.territory;
    const trail = state.player.trail;

    if (trail.length === 0) {
      state.player.mode = 'border';
      return;
    }

    let newlyClaimed = 0;
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const idx = pt.y * gw + pt.x;
      if (terr[idx] !== CELL_CLAIMED) {
        terr[idx] = CELL_CLAIMED;
        if (pt.x > 0 && pt.x < gw - 1 && pt.y > 0 && pt.y < gh - 1) {
          newlyClaimed += 1;
        }
      }
    }

    // Flood fill from Boss position to keep boss's side UNCLAIMED
    const seed = findNearestUnclaimed(state.boss.x, state.boss.y);
    const visited = state.bfsVisited;
    const queue = state.bfsQueue;
    visited.fill(0);

    if (seed) {
      let head = 0;
      let tail = 0;
      const seedIdx = seed.y * gw + seed.x;
      visited[seedIdx] = 1;
      queue[tail++] = seedIdx;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % gw;
        const cy = (cur - cx) / gw;

        if (cx > 1) {
          const n = cur - 1;
          if (!visited[n] && terr[n] === CELL_UNCLAIMED) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cx < gw - 2) {
          const n = cur + 1;
          if (!visited[n] && terr[n] === CELL_UNCLAIMED) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy > 1) {
          const n = cur - gw;
          if (!visited[n] && terr[n] === CELL_UNCLAIMED) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
        if (cy < gh - 2) {
          const n = cur + gw;
          if (!visited[n] && terr[n] === CELL_UNCLAIMED) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }
    }

    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1; x < gw - 1; x++) {
        const idx = y * gw + x;
        if (terr[idx] === CELL_UNCLAIMED && !visited[idx]) {
          terr[idx] = CELL_CLAIMED;
          newlyClaimed += 1;
        }
      }
    }

    state.claimedInteriorCells += newlyClaimed;
    const cutPct = (newlyClaimed / state.totalInteriorCells) * 100;
    state.areaPct = Math.min(
      100,
      (state.claimedInteriorCells / state.totalInteriorCells) * 100
    );

    // Check enclosed minions
    for (let i = state.minions.length - 1; i >= 0; i--) {
      const m = state.minions[i];
      const mx = Math.max(0, Math.min(gw - 1, Math.round(m.x)));
      const my = Math.max(0, Math.min(gh - 1, Math.round(m.y)));
      if (terr[my * gw + mx] === CELL_CLAIMED) {
        spawnParticles(m.x, m.y, '#38bdf8', 14);
        state.score += 500;
        state.minions.splice(i, 1);
      }
    }

    // Check enclosed items
    for (let i = state.items.length - 1; i >= 0; i--) {
      const it = state.items[i];
      const ix = Math.max(0, Math.min(gw - 1, Math.round(it.x)));
      const iy = Math.max(0, Math.min(gh - 1, Math.round(it.y)));
      if (terr[iy * gw + ix] === CELL_CLAIMED) {
        collectItem(it);
        state.items.splice(i, 1);
      }
    }

    // Reset player trail state
    state.player.trail = [];
    state.player.mode = 'border';
    state.player.idleCutTime = 0;
    state.player.fuseActive = false;
    state.player.fuseIndex = 0;

    // Relocate crawlers if they are no longer on an active border
    for (const c of state.crawlers) {
      if (!isActiveBorder(c.x, c.y)) {
        const nb = findNearestActiveBorder(c.x, c.y);
        c.x = nb.x;
        c.y = nb.y;
      }
    }

    // Score & Panic Bonus
    let multiplier = 1;
    let isPanic = false;
    if (cutPct >= 20) {
      multiplier = 3;
      isPanic = true;
      state.bossStunUntil = performance.now() + 2500;
      state.bullets = [];
      showToast(`MEGA PANIC ×3! (+${cutPct.toFixed(1)}%)`, 2.2);
    } else if (cutPct >= 10) {
      multiplier = 2;
      isPanic = true;
      showToast(`PANIC BONUS ×2! (+${cutPct.toFixed(1)}%)`, 1.8);
    }
    state.score += Math.round(newlyClaimed * 2 * multiplier);

    playCaptureSfx(isPanic);
    rebuildMaskCanvas();
    updateHud();

    if (state.areaPct >= state.clearTarget) {
      handleStageClear();
    }
  }

  function collectItem(item) {
    playItemSfx();
    spawnParticles(item.x, item.y, item.color, 16);
    const now = performance.now();
    switch (item.type) {
      case 'SPD':
        state.speedBoostUntil = now + 10000;
        showToast('SPEED UP! (10s)', 1.8);
        break;
      case 'ICE':
        state.freezeUntil = now + 6000;
        showToast('FREEZE! (6s)', 1.8);
        break;
      case 'BMB':
        state.bullets = [];
        for (const m of state.minions) {
          spawnParticles(m.x, m.y, '#f43f5e', 12);
          state.score += 300;
        }
        state.minions = [];
        state.bossStunUntil = now + 3000;
        showToast('PANIC BOMB!', 1.8);
        break;
      case 'TIME':
        state.timeRemaining = Math.min(240, state.timeRemaining + 20);
        showToast('TIME +20s!', 1.6);
        break;
      case 'LIFE':
        if (state.lives < 5) {
          state.lives += 1;
          showToast('1UP! +1 LIFE', 1.8);
        } else {
          state.score += 1000;
          showToast('MAX LIFE +1000 PTS', 1.8);
        }
        break;
    }
    state.score += 250;
  }

  function handleStageClear() {
    state.status = 'won';
    state.justWonUntil = Date.now() + 900;
    state.cleanView = false;
    state.bullets = [];
    state.items = [];

    // Reveal 100% of the image
    state.territory.fill(CELL_CLAIMED);
    state.claimedInteriorCells = state.totalInteriorCells;
    state.areaPct = 100;
    rebuildMaskCanvas();

    const timeBonus = Math.round(state.timeRemaining * 15);
    const lifeBonus = state.lives * 500;
    state.score += timeBonus + lifeBonus;

    const current = getCurrentImage();
    if (current && !current.isSample) {
      state.clearedIds.add(current.id);
    }

    playWinSfx();
    renderImageList();
    updateHud();

    els.statusTitle.textContent = 'STAGE CLEAR! 100% REVEAL';
    els.statusSub.textContent = `SCORE ${state.score.toLocaleString()} · TIME BONUS +${timeBonus}`;
    els.btnNextImage.hidden = false;
    els.btnCleanView.hidden = false;
    els.statusBar.hidden = false;
  }

  function handleGameOver(reason = 'GAME OVER') {
    state.status = 'lost';
    state.bullets = [];
    playHitSfx();
    updateHud();

    els.statusTitle.textContent = reason;
    els.statusSub.textContent = `AREA ${state.areaPct.toFixed(1)}% · SCORE ${state.score.toLocaleString()}`;
    els.btnNextImage.hidden = true;
    els.btnCleanView.hidden = true;
    els.statusBar.hidden = false;
  }

  function damagePlayer() {
    const now = performance.now();
    if (now < state.invincibleUntil || state.status !== 'playing') return;

    playHitSfx();
    state.hitFlashUntil = now + 350;
    state.lives -= 1;

    // Clear active trail and return player to safe border
    const gw = state.gridW;
    const trail = state.player.trail;
    const returnPt = trail.length > 0 ? trail[0] : null;
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      if (state.territory[pt.y * gw + pt.x] === CELL_TRAIL) {
        state.territory[pt.y * gw + pt.x] = CELL_UNCLAIMED;
      }
    }
    state.player.trail = [];
    state.player.mode = 'border';
    state.player.idleCutTime = 0;
    state.player.fuseActive = false;
    state.player.fuseIndex = 0;

    if (returnPt && isActiveBorder(returnPt.x, returnPt.y)) {
      state.player.x = returnPt.x;
      state.player.y = returnPt.y;
    } else {
      const safe = findNearestActiveBorder(state.player.x, state.player.y);
      state.player.x = safe.x;
      state.player.y = safe.y;
    }

    state.invincibleUntil = now + 2200;
    updateHud();

    if (state.lives <= 0) {
      handleGameOver('GAME OVER');
    } else {
      showToast(`HIT! LIFE ${state.lives}`, 1.2);
    }
  }

  // --- Game Setup & Loop ---
  function startNewGame() {
    const diff = DIFFICULTY_CONFIG[state.difficulty] || DIFFICULTY_CONFIG.normal;

    initGridForCurrentImage();
    loadCurrentImageAsset();

    state.status = 'ready';
    state.cleanView = false;
    state.score = 0;
    state.lives = diff.lives;
    state.timeRemaining = diff.timeLimit;
    state.invincibleUntil = 0;
    state.hitFlashUntil = 0;
    state.speedBoostUntil = 0;
    state.freezeUntil = 0;
    state.bossStunUntil = 0;
    state.toastTimer = 0;
    els.bannerToast.hidden = true;
    els.statusBar.hidden = true;
    els.pauseOverlay.hidden = true;

    // Player starts at bottom-center border
    state.player.x = Math.floor(state.gridW / 2);
    state.player.y = state.gridH - 1;
    state.player.dir = 'up';
    state.player.mode = 'border';
    state.player.moveAccum = 0;
    state.player.trail = [];
    state.player.idleCutTime = 0;
    state.player.fuseActive = false;
    state.player.fuseIndex = 0;
    state.player.fuseAccum = 0;

    // Boss setup
    const arch = BOSS_ARCHETYPES[state.currentImageIndex % BOSS_ARCHETYPES.length];
    const ang = (Math.PI / 4) + Math.random() * 0.4;
    state.boss = {
      archetype: arch,
      x: Math.floor(state.gridW / 2),
      y: Math.floor(state.gridH * 0.42),
      vx: Math.cos(ang) * diff.bossSpeed * (Math.random() < 0.5 ? 1 : -1),
      vy: Math.sin(ang) * diff.bossSpeed,
      fireTimer: diff.fireInterval * 0.85,
      chargeTimer: 0,
      dashTimer: 0,
      phase: 0,
    };

    // Minions
    state.minions = [];
    for (let i = 0; i < diff.minionCount; i++) {
      const ma = Math.random() * Math.PI * 2;
      state.minions.push({
        x: Math.floor(state.gridW * (0.25 + 0.5 * Math.random())),
        y: Math.floor(state.gridH * (0.2 + 0.5 * Math.random())),
        vx: Math.cos(ma) * diff.minionSpeed,
        vy: Math.sin(ma) * diff.minionSpeed,
      });
    }

    // Border Crawlers
    state.crawlers = [];
    for (let i = 0; i < diff.crawlerCount; i++) {
      state.crawlers.push({
        x: i === 0 ? Math.floor(state.gridW / 2) : 0,
        y: i === 0 ? 0 : Math.floor(state.gridH / 2),
        prevX: -1,
        prevY: -1,
        accum: 0,
      });
    }

    state.bullets = [];
    state.items = [];
    state.itemSpawnTimer = 9;
    state.particles = [];

    computeLayout(true);
    updateStartHint();
    updateHud();
    renderImageList();
  }

  function beginPlaying() {
    if (state.status !== 'ready') return;
    ensureAudio();
    state.status = 'playing';
    els.startHint.hidden = true;
    updateHud();
  }

  function updateStartHint() {
    if (state.status !== 'ready') {
      els.startHint.hidden = true;
      return;
    }
    els.startHint.hidden = false;
    if (state.controlMode === 'arcade') {
      els.startHintTitle.textContent = 'SPACE / SHIFT 누른 채 방향키로 선 긋기';
      els.startHintSub.textContent =
        '버튼을 떼면 안전 경계로 자동 되감기 · 화면 클릭으로도 시작';
    } else {
      els.startHintTitle.textContent = '방향키로 바로 영역 진입 & 선 긋기';
      els.startHintSub.textContent =
        '선 긋기 중 SPACE로 안전 경계 되감기 · 화면 클릭으로도 시작';
    }
  }

  function getActiveDirection() {
    if (state.pointerDir) return state.pointerDir;
    if (state.keys.up) return 'up';
    if (state.keys.down) return 'down';
    if (state.keys.left) return 'left';
    if (state.keys.right) return 'right';
    return null;
  }

  function isCutHeld() {
    return state.keys.cut || state.pointerCut;
  }

  function stepPlayer(dt) {
    const p = state.player;
    const gw = state.gridW;
    const gh = state.gridH;
    const terr = state.territory;
    const now = performance.now();
    const speedMult = now < state.speedBoostUntil ? 1.42 : 1.0;

    // Retracting in arcade mode when cut button released (or in simple mode when cut button held)
    if (p.mode === 'cutting') {
      const wantRetract =
        state.controlMode === 'arcade' ? !isCutHeld() : isCutHeld();
      if (wantRetract) {
        p.mode = 'retracting';
      }
    } else if (p.mode === 'retracting') {
      const wantResume =
        state.controlMode === 'arcade' ? isCutHeld() : !isCutHeld();
      if (wantResume && getActiveDirection()) {
        p.mode = 'cutting';
      }
    }

    if (p.mode === 'retracting') {
      p.moveAccum += dt * 78 * speedMult;
      while (p.moveAccum >= 1 && p.trail.length > 0) {
        p.moveAccum -= 1;
        const popped = p.trail.pop();
        if (terr[popped.y * gw + popped.x] === CELL_TRAIL) {
          terr[popped.y * gw + popped.x] = CELL_UNCLAIMED;
        }
        if (p.trail.length > 0) {
          const tip = p.trail[p.trail.length - 1];
          const rdx = tip.x - p.x;
          const rdy = tip.y - p.y;
          if (rdx > 0) p.dir = 'right';
          else if (rdx < 0) p.dir = 'left';
          else if (rdy > 0) p.dir = 'down';
          else if (rdy < 0) p.dir = 'up';
          p.x = tip.x;
          p.y = tip.y;
        } else {
          // Back at safe border
          const safe = findNearestActiveBorder(popped.x, popped.y);
          p.x = safe.x;
          p.y = safe.y;
          p.mode = 'border';
          p.fuseActive = false;
          p.fuseIndex = 0;
          p.idleCutTime = 0;
          break;
        }
        if (p.fuseActive && p.fuseIndex >= p.trail.length) {
          damagePlayer();
          return;
        }
      }
      return;
    }

    const dirName = getActiveDirection();
    if (!dirName) {
      if (p.mode === 'cutting') {
        p.idleCutTime += dt;
        if (p.idleCutTime > 0.65) {
          p.fuseActive = true;
        }
      }
      updateFuse(dt);
      return;
    }

    const dir = DIRS[dirName];
    const baseSpeed = p.mode === 'cutting' ? 46 : 56;
    p.moveAccum += dt * baseSpeed * speedMult;

    let movedThisFrame = false;
    while (p.moveAccum >= 1) {
      p.moveAccum -= 1;
      const nx = p.x + dir.dx;
      const ny = p.y + dir.dy;
      if (!inBounds(nx, ny)) break;

      const targetCell = terr[ny * gw + nx];

      if (p.mode === 'border') {
        if (isActiveBorder(nx, ny)) {
          p.x = nx;
          p.y = ny;
          p.dir = dirName;
          movedThisFrame = true;
        } else if (targetCell === CELL_UNCLAIMED) {
          const canEnter =
            state.controlMode === 'simple' || isCutHeld();
          if (canEnter) {
            p.mode = 'cutting';
            p.trail = [{ x: p.x, y: p.y }, { x: nx, y: ny }];
            terr[ny * gw + nx] = CELL_TRAIL;
            p.x = nx;
            p.y = ny;
            p.dir = dirName;
            p.idleCutTime = 0;
            p.fuseActive = false;
            p.fuseIndex = 0;
            movedThisFrame = true;
          } else {
            break;
          }
        } else {
          break;
        }
      } else if (p.mode === 'cutting') {
        if (targetCell === CELL_TRAIL) {
          // Do not cross own trail
          break;
        }
        if (targetCell === CELL_CLAIMED) {
          // Reached safe territory -> complete capture!
          p.x = nx;
          p.y = ny;
          p.dir = dirName;
          completeCapture();
          return;
        }
        // UNCLAIMED
        p.trail.push({ x: nx, y: ny });
        terr[ny * gw + nx] = CELL_TRAIL;
        p.x = nx;
        p.y = ny;
        p.dir = dirName;
        p.idleCutTime = 0;
        movedThisFrame = true;
      }
    }

    if (!movedThisFrame && p.mode === 'cutting') {
      p.idleCutTime += dt;
      if (p.idleCutTime > 0.65) {
        p.fuseActive = true;
      }
    }
    updateFuse(dt);
  }

  function updateFuse(dt) {
    const p = state.player;
    if (!p.fuseActive || p.mode !== 'cutting') return;
    p.fuseAccum += dt * 32;
    while (p.fuseAccum >= 1) {
      p.fuseAccum -= 1;
      p.fuseIndex += 1;
      if (p.fuseIndex >= p.trail.length - 1) {
        damagePlayer();
        return;
      }
    }
  }

  function stepBounceEntity(ent, dt, speedScale = 1) {
    const gw = state.gridW;
    const gh = state.gridH;
    const terr = state.territory;

    const nextX = ent.x + ent.vx * dt * speedScale;
    const nextY = ent.y + ent.vy * dt * speedScale;

    const gx = Math.max(0, Math.min(gw - 1, Math.round(nextX)));
    const gyCur = Math.max(0, Math.min(gh - 1, Math.round(ent.y)));
    if (terr[gyCur * gw + gx] === CELL_UNCLAIMED) {
      ent.x = nextX;
    } else {
      ent.vx = -ent.vx;
    }

    const gxCur = Math.max(0, Math.min(gw - 1, Math.round(ent.x)));
    const gy = Math.max(0, Math.min(gh - 1, Math.round(nextY)));
    if (terr[gy * gw + gxCur] === CELL_UNCLAIMED) {
      ent.y = nextY;
    } else {
      ent.vy = -ent.vy;
    }

    // Safety nudge if trapped
    const fx = Math.max(0, Math.min(gw - 1, Math.round(ent.x)));
    const fy = Math.max(0, Math.min(gh - 1, Math.round(ent.y)));
    if (terr[fy * gw + fx] !== CELL_UNCLAIMED) {
      const safe = findNearestUnclaimed(ent.x, ent.y);
      if (safe) {
        ent.x = safe.x;
        ent.y = safe.y;
      }
    }
  }

  function fireBossPattern(diff) {
    const b = state.boss;
    const p = state.player;
    const dx = p.x - b.x;
    const dy = p.y - b.y;
    const baseAngle = Math.atan2(dy, dx);
    const spd = diff.bulletSpeed;
    const archId = b.archetype.id;

    if (archId === 'phantom') {
      for (const offset of [-0.28, 0, 0.28]) {
        const a = baseAngle + offset;
        state.bullets.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: '#f43f5e',
          life: 6,
        });
      }
    } else if (archId === 'spider') {
      for (const offset of [-0.18, 0.18]) {
        const a = baseAngle + offset;
        state.bullets.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * (spd * 1.1),
          vy: Math.sin(a) * (spd * 1.1),
          color: '#ec4899',
          life: 6,
        });
      }
      b.dashTimer = 0.55;
      b.vx = Math.cos(baseAngle) * diff.bossSpeed * 1.7;
      b.vy = Math.sin(baseAngle) * diff.bossSpeed * 1.7;
    } else if (archId === 'nova') {
      const count = 6;
      for (let i = 0; i < count; i++) {
        const a = b.phase + (Math.PI * 2 * i) / count;
        state.bullets.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * (spd * 0.9),
          vy: Math.sin(a) * (spd * 0.9),
          color: '#c084fc',
          life: 6.5,
        });
      }
      b.phase += 0.4;
    } else {
      for (const offset of [-0.35, -0.1, 0.1, 0.35]) {
        const a = baseAngle + offset;
        state.bullets.push({
          x: b.x,
          y: b.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color: '#fb923c',
          life: 6,
        });
      }
    }
  }

  function stepEnemies(dt) {
    const now = performance.now();
    const frozen = now < state.freezeUntil;
    const bossStunned = frozen || now < state.bossStunUntil;
    const diff = DIFFICULTY_CONFIG[state.difficulty] || DIFFICULTY_CONFIG.normal;
    const gw = state.gridW;
    const terr = state.territory;

    // Boss
    if (!bossStunned) {
      const b = state.boss;
      if (b.dashTimer > 0) {
        b.dashTimer -= dt;
        if (b.dashTimer <= 0) {
          const mag = Math.hypot(b.vx, b.vy) || 1;
          b.vx = (b.vx / mag) * diff.bossSpeed;
          b.vy = (b.vy / mag) * diff.bossSpeed;
        }
      }
      stepBounceEntity(b, dt, 1);

      if (b.chargeTimer > 0) {
        b.chargeTimer -= dt;
        if (b.chargeTimer <= 0) {
          fireBossPattern(diff);
          b.fireTimer = diff.fireInterval;
        }
      } else {
        b.fireTimer -= dt;
        if (b.fireTimer <= 0) {
          b.chargeTimer = b.archetype.id === 'nova' ? 0.7 : 0.35;
        }
      }
    }

    // Minions
    if (!frozen) {
      for (const m of state.minions) {
        stepBounceEntity(m, dt, 1);
        const mx = Math.max(0, Math.min(gw - 1, Math.round(m.x)));
        const my = Math.max(0, Math.min(state.gridH - 1, Math.round(m.y)));
        if (terr[my * gw + mx] === CELL_TRAIL) {
          damagePlayer();
          return;
        }
        if (
          state.player.mode !== 'border' &&
          Math.hypot(m.x - state.player.x, m.y - state.player.y) < 2.2
        ) {
          damagePlayer();
          return;
        }
      }
    }

    // Boss collision with trail or cutting player
    const b = state.boss;
    if (state.player.mode !== 'border') {
      if (Math.hypot(b.x - state.player.x, b.y - state.player.y) < b.archetype.radius + 0.6) {
        damagePlayer();
        return;
      }
      for (let i = 0; i < state.player.trail.length; i++) {
        const pt = state.player.trail[i];
        if (Math.hypot(b.x - pt.x, b.y - pt.y) < b.archetype.radius * 0.85) {
          damagePlayer();
          return;
        }
      }
    }

    // Border Crawlers
    if (!frozen) {
      for (const c of state.crawlers) {
        c.accum += dt * diff.crawlerSpeed;
        while (c.accum >= 1) {
          c.accum -= 1;
          const neighbors = [];
          for (const dir of Object.values(DIRS)) {
            const nx = c.x + dir.dx;
            const ny = c.y + dir.dy;
            if (isActiveBorder(nx, ny)) {
              neighbors.push({ x: nx, y: ny });
            }
          }
          if (neighbors.length > 0) {
            const filtered = neighbors.filter(
              (n) => !(n.x === c.prevX && n.y === c.prevY)
            );
            const pool = filtered.length > 0 ? filtered : neighbors;
            const pick = pool[Math.floor(Math.random() * pool.length)];
            c.prevX = c.x;
            c.prevY = c.y;
            c.x = pick.x;
            c.y = pick.y;
          }
          if (
            state.player.mode === 'border' &&
            Math.hypot(c.x - state.player.x, c.y - state.player.y) < 1.6
          ) {
            damagePlayer();
            return;
          }
        }
      }
    }

    // Bullets
    if (!frozen) {
      for (let i = state.bullets.length - 1; i >= 0; i--) {
        const blt = state.bullets[i];
        blt.x += blt.vx * dt;
        blt.y += blt.vy * dt;
        blt.life -= dt;
        if (
          blt.life <= 0 ||
          blt.x < 0 ||
          blt.x >= gw ||
          blt.y < 0 ||
          blt.y >= state.gridH
        ) {
          state.bullets.splice(i, 1);
          continue;
        }
        const bx = Math.round(blt.x);
        const by = Math.round(blt.y);
        if (inBounds(bx, by) && terr[by * gw + bx] === CELL_TRAIL) {
          state.bullets.splice(i, 1);
          damagePlayer();
          return;
        }
        if (
          state.player.mode !== 'border' &&
          Math.hypot(blt.x - state.player.x, blt.y - state.player.y) < 1.8
        ) {
          state.bullets.splice(i, 1);
          damagePlayer();
          return;
        }
      }
    }
  }

  function stepItems(dt) {
    state.itemSpawnTimer -= dt;
    if (state.itemSpawnTimer <= 0) {
      state.itemSpawnTimer = 11 + Math.random() * 5;
      if (state.items.length < 2) {
        for (let attempt = 0; attempt < 25; attempt++) {
          const rx = 6 + Math.floor(Math.random() * Math.max(1, state.gridW - 12));
          const ry = 6 + Math.floor(Math.random() * Math.max(1, state.gridH - 12));
          if (state.territory[ry * state.gridW + rx] === CELL_UNCLAIMED) {
            const tpl = ITEM_TYPES[Math.floor(Math.random() * ITEM_TYPES.length)];
            state.items.push({
              ...tpl,
              x: rx,
              y: ry,
              ttl: 18,
            });
            break;
          }
        }
      }
    }

    for (let i = state.items.length - 1; i >= 0; i--) {
      state.items[i].ttl -= dt;
      if (state.items[i].ttl <= 0) {
        state.items.splice(i, 1);
      }
    }
  }

  function stepParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const pt = state.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
      if (pt.life <= 0) {
        state.particles.splice(i, 1);
      }
    }
  }

  function update(dt) {
    if (state.toastTimer > 0) {
      state.toastTimer -= dt;
      if (state.toastTimer <= 0) {
        els.bannerToast.hidden = true;
      }
    }

    stepParticles(dt);

    if (state.status !== 'playing') return;

    state.timeRemaining = Math.max(0, state.timeRemaining - dt);
    if (state.timeRemaining <= 0) {
      handleGameOver('TIME OVER');
      return;
    }

    stepPlayer(dt);
    if (state.status !== 'playing') return;
    stepEnemies(dt);
    if (state.status !== 'playing') return;
    stepItems(dt);
    updateHud();
  }

  // --- Arcade Sprite Helpers ---
  function getDirAngle(dirName) {
    switch (dirName) {
      case 'right':
        return 0;
      case 'down':
        return Math.PI * 0.5;
      case 'left':
        return Math.PI;
      case 'up':
      default:
        return -Math.PI * 0.5;
    }
  }

  function drawPlayerShip(px, py, size, dirName, mode, now) {
    const isBorder = mode === 'border';
    const isRetract = mode === 'retracting';
    const hullColor = isBorder ? '#e0f2fe' : isRetract ? '#fef08a' : '#fce7f3';
    const trimColor = isBorder ? '#22d3ee' : isRetract ? '#facc15' : '#ec4899';

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(getDirAngle(dirName));
    ctx.shadowColor = trimColor;
    ctx.shadowBlur = 12;

    // Thruster flame when cutting or retracting
    if (!isBorder) {
      const flicker = 0.75 + Math.sin(now * 0.045) * 0.35;
      ctx.fillStyle = isRetract ? '#facc15' : '#f97316';
      ctx.beginPath();
      ctx.moveTo(-size * 0.65, -size * 0.32);
      ctx.lineTo(-size * (1.25 + 0.35 * flicker), 0);
      ctx.lineTo(-size * 0.65, size * 0.32);
      ctx.closePath();
      ctx.fill();
    }

    // Main delta fighter body
    ctx.fillStyle = hullColor;
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(size * 1.15, 0);
    ctx.lineTo(-size * 0.55, -size * 0.85);
    ctx.lineTo(-size * 0.32, -size * 0.3);
    ctx.lineTo(-size * 0.75, 0);
    ctx.lineTo(-size * 0.32, size * 0.3);
    ctx.lineTo(-size * 0.55, size * 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Cockpit core
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.arc(size * 0.15, 0, size * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBossSprite(bx, by, br, boss, isFrozen, isStunned, now) {
    const id = boss.archetype.id;
    const primary = isFrozen ? '#38bdf8' : isStunned ? '#94a3b8' : boss.archetype.color;
    const glow = isFrozen ? '#22d3ee' : boss.archetype.color;

    ctx.save();
    ctx.translate(bx, by);

    // Charge telegraph ring
    if (boss.chargeTimer > 0) {
      ctx.save();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.rotate(now * 0.008);
      ctx.beginPath();
      ctx.arc(0, 0, br + 7 + Math.sin(now * 0.03) * 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.shadowColor = glow;
    ctx.shadowBlur = 16;

    if (id === 'phantom') {
      const bob = Math.sin(now * 0.006) * (br * 0.08);
      ctx.translate(0, bob);
      // Ghostly dome + animated tentacles
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -br * 0.15, br * 0.88, Math.PI, 0, false);
      ctx.lineTo(br * 0.88, br * 0.72);
      const wave = Math.sin(now * 0.012) * (br * 0.16);
      ctx.quadraticCurveTo(br * 0.55, br * 0.4 + wave, br * 0.28, br * 0.78);
      ctx.quadraticCurveTo(0, br * 1.05 - wave, -br * 0.28, br * 0.78);
      ctx.quadraticCurveTo(-br * 0.55, br * 0.4 + wave, -br * 0.88, br * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing eyes & mouth
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(-br * 0.3, -br * 0.18, br * 0.17, br * 0.23, 0, 0, Math.PI * 2);
      ctx.ellipse(br * 0.3, -br * 0.18, br * 0.17, br * 0.23, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(-br * 0.28, -br * 0.18, br * 0.08, 0, Math.PI * 2);
      ctx.arc(br * 0.28, -br * 0.18, br * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'spider') {
      // 8 jointed mechanical legs
      ctx.strokeStyle = '#fbcfe8';
      ctx.lineWidth = Math.max(1.8, br * 0.14);
      ctx.lineCap = 'round';
      for (let side = -1; side <= 1; side += 2) {
        for (let i = 0; i < 4; i++) {
          const baseAng = (i - 1.5) * 0.38;
          const wig = Math.sin(now * 0.015 + i * 1.4 + side) * 0.18;
          const kx = side * Math.cos(baseAng + wig) * br * 1.05;
          const ky = Math.sin(baseAng + wig) * br * 0.85 - br * 0.1;
          const tx = side * Math.cos(baseAng + wig * 1.3) * br * 1.42;
          const ty = Math.sin(baseAng + wig * 1.3) * br * 1.25 + br * 0.25;
          ctx.beginPath();
          ctx.moveTo(side * br * 0.35, (i - 1.5) * br * 0.22);
          ctx.lineTo(kx, ky);
          ctx.lineTo(tx, ty);
          ctx.stroke();
        }
      }
      // Armored abdomen
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, br * 0.72, br * 0.86, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Visor & fangs
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-br * 0.42, -br * 0.35, br * 0.84, br * 0.24);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(-br * 0.22, -br * 0.23, br * 0.09, 0, Math.PI * 2);
      ctx.arc(br * 0.22, -br * 0.23, br * 0.09, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'nova') {
      // Outer rotating diamond ring
      ctx.save();
      ctx.rotate(-now * 0.003);
      ctx.strokeStyle = '#e9d5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const px = Math.cos(a) * br * 1.15;
        const py = Math.sin(a) * br * 1.15;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();

      // Inner 8-point crystalline star
      ctx.save();
      ctx.rotate(now * 0.005);
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8;
        const rad = i % 2 === 0 ? br * 0.98 : br * 0.48;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Core eye
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, br * 0.26, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // HYPER VIPER: directional serpent head + undulating tail
      const ang = Math.atan2(boss.vy, boss.vx);
      ctx.rotate(ang);
      for (let seg = 3; seg >= 1; seg--) {
        const sway = Math.sin(now * 0.014 - seg * 1.1) * (br * 0.35);
        ctx.fillStyle = seg % 2 === 0 ? primary : '#fb923c';
        ctx.beginPath();
        ctx.arc(-seg * br * 0.55, sway, br * (0.68 - seg * 0.12), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = primary;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(br * 1.05, 0);
      ctx.lineTo(-br * 0.35, -br * 0.78);
      ctx.lineTo(-br * 0.65, 0);
      ctx.lineTo(-br * 0.35, br * 0.78);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Eyes
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(br * 0.2, -br * 0.25, br * 0.13, 0, Math.PI * 2);
      ctx.arc(br * 0.2, br * 0.25, br * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }

    // Frozen crystal overlay
    if (isFrozen) {
      ctx.strokeStyle = '#a5f3fc';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * br * 1.25;
        const hy = Math.sin(a) * br * 1.25;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Stunned orbiting stars
    if (isStunned && !isFrozen) {
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 3; i++) {
        const a = now * 0.01 + (i * Math.PI * 2) / 3;
        const sx2 = Math.cos(a) * br * 1.15;
        const sy2 = Math.sin(a) * br * 0.45 - br * 0.9;
        ctx.beginPath();
        ctx.arc(sx2, sy2, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  function drawMinionSprite(mx, my, r, isFrozen, now) {
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(isFrozen ? 0 : now * 0.012);
    ctx.fillStyle = isFrozen ? '#67e8f9' : '#38bdf8';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.4;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 9;

    // 4-blade cyber shuriken drone
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? r * 1.35 : r * 0.48;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCrawlerSprite(cx, cy, r, isFrozen, now) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(isFrozen ? 0 : now * 0.018);
    ctx.fillStyle = isFrozen ? '#67e8f9' : '#facc15';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;

    // Crackling 6-point electric Sparx star
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const jitter = isFrozen ? 1 : 0.9 + Math.sin(now * 0.04 + i * 2) * 0.22;
      const rad = (i % 2 === 0 ? r * 1.35 : r * 0.52) * jitter;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawFuseSpark(fx, fy, r, now) {
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate(now * 0.025);
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.6;
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 1.55 : r * 0.55;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawItemSprite(ix, iy, r, item, now) {
    const bob = Math.sin(now * 0.006 + ix) * 2.5;
    ctx.save();
    ctx.translate(ix, iy + bob);

    // Glowing diamond-rounded badge frame
    ctx.fillStyle = 'rgba(10, 15, 32, 0.92)';
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 2;
    ctx.shadowColor = item.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.roundRect(-r, -r, r * 2, r * 2, r * 0.45);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = item.color;
    ctx.strokeStyle = item.color;
    ctx.lineWidth = 1.8;

    if (item.type === 'SPD') {
      // Lightning bolt
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.65);
      ctx.lineTo(-r * 0.38, r * 0.05);
      ctx.lineTo(r * 0.02, r * 0.05);
      ctx.lineTo(-r * 0.18, r * 0.68);
      ctx.lineTo(r * 0.4, -r * 0.08);
      ctx.lineTo(-r * 0.02, -r * 0.08);
      ctx.closePath();
      ctx.fill();
    } else if (item.type === 'ICE') {
      // 6-spoke snowflake
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(-Math.cos(a) * r * 0.6, -Math.sin(a) * r * 0.6);
        ctx.lineTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
        ctx.stroke();
      }
    } else if (item.type === 'BMB') {
      // Classic arcade bomb
      ctx.beginPath();
      ctx.arc(-r * 0.06, r * 0.14, r * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.15, -r * 0.25);
      ctx.quadraticCurveTo(r * 0.38, -r * 0.55, r * 0.52, -r * 0.48);
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(r * 0.54, -r * 0.48, r * 0.14, 0, Math.PI * 2);
      ctx.fill();
    } else if (item.type === 'TIME') {
      // Hourglass
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.52);
      ctx.lineTo(r * 0.42, -r * 0.52);
      ctx.lineTo(-r * 0.42, r * 0.52);
      ctx.lineTo(r * 0.42, r * 0.52);
      ctx.closePath();
      ctx.stroke();
    } else {
      // 1UP Heart
      ctx.beginPath();
      ctx.moveTo(0, r * 0.54);
      ctx.bezierCurveTo(-r * 0.72, r * 0.08, -r * 0.66, -r * 0.55, 0, -r * 0.18);
      ctx.bezierCurveTo(r * 0.66, -r * 0.55, r * 0.72, r * 0.08, 0, r * 0.54);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBulletSprite(x, y, r, blt) {
    const ang = Math.atan2(blt.vy, blt.vx);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = blt.color;
    ctx.shadowColor = blt.color;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(r * 1.45, 0);
    ctx.lineTo(0, -r * 0.7);
    ctx.lineTo(-r * 1.1, 0);
    ctx.lineTo(0, r * 0.7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(r * 0.15, 0, r * 0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // --- Rendering ---
  function render() {
    const w = state.canvasW;
    const h = state.canvasH;
    const gw = state.gridW;
    const gh = state.gridH;
    const sx = w / gw;
    const sy = h / gh;

    ctx.save();
    ctx.scale(state.dpr, state.dpr);
    ctx.clearRect(0, 0, w, h);

    // 1. Background hidden image
    if (state.loadedImgEl) {
      ctx.drawImage(state.loadedImgEl, 0, 0, w, h);
    } else {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, w, h);
    }

    if (state.cleanView && state.status === 'won') {
      ctx.restore();
      return;
    }

    // 2. Dark cyber-veil & neon border mask
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(maskCanvas, 0, 0, w, h);
    ctx.imageSmoothingEnabled = true;

    // 3. Active cutting trail
    const trail = state.player.trail;
    if (trail.length > 1) {
      ctx.save();
      ctx.lineWidth = Math.max(2.5, Math.min(sx, sy) * 0.9);
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = state.player.mode === 'retracting' ? '#facc15' : '#ec4899';
      ctx.shadowColor = state.player.mode === 'retracting' ? '#facc15' : '#ec4899';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo((trail[0].x + 0.5) * sx, (trail[0].y + 0.5) * sy);
      for (let i = 1; i < trail.length; i++) {
        ctx.lineTo((trail[i].x + 0.5) * sx, (trail[i].y + 0.5) * sy);
      }
      ctx.stroke();

      // Fuse spark
      if (state.player.fuseActive && state.player.fuseIndex < trail.length) {
        const fp = trail[state.player.fuseIndex];
        drawFuseSpark((fp.x + 0.5) * sx, (fp.y + 0.5) * sy, Math.max(4.5, sx * 1.5), performance.now());
      }
      ctx.restore();
    }

    // 4. Items
    const now = performance.now();
    for (const it of state.items) {
      if (it.ttl < 4 && Math.floor(now / 160) % 2 === 0) continue;
      drawItemSprite((it.x + 0.5) * sx, (it.y + 0.5) * sy, Math.max(10, sx * 2.4), it, now);
    }

    if (state.status !== 'won') {
      // 5. Boss
      const b = state.boss;
      const bx = (b.x + 0.5) * sx;
      const by = (b.y + 0.5) * sy;
      const br = Math.max(11, b.archetype.radius * Math.min(sx, sy));
      const isFrozen = now < state.freezeUntil;
      const isStunned = now < state.bossStunUntil;
      drawBossSprite(bx, by, br, b, isFrozen, isStunned, now);

      // 6. Minions
      for (const m of state.minions) {
        drawMinionSprite((m.x + 0.5) * sx, (m.y + 0.5) * sy, Math.max(5.5, sx * 1.45), isFrozen, now);
      }

      // 7. Border Crawlers
      for (const c of state.crawlers) {
        drawCrawlerSprite((c.x + 0.5) * sx, (c.y + 0.5) * sy, Math.max(5.5, sx * 1.55), isFrozen, now);
      }

      // 8. Bullets
      for (const blt of state.bullets) {
        drawBulletSprite((blt.x + 0.5) * sx, (blt.y + 0.5) * sy, Math.max(4, sx * 1.05), blt);
      }
    }

    // 9. Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc((pt.x + 0.5) * sx, (pt.y + 0.5) * sy, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Player Cursor
    const p = state.player;
    const invBlink = now < state.invincibleUntil && Math.floor(now / 90) % 2 === 0;
    if (!invBlink && state.status !== 'won') {
      drawPlayerShip(
        (p.x + 0.5) * sx,
        (p.y + 0.5) * sy,
        Math.max(7.5, Math.min(sx, sy) * 1.9),
        p.dir,
        p.mode,
        now
      );
    }

    // 11. Hit flash
    if (now < state.hitFlashUntil) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // --- HUD & Image List ---
  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  }

  function updateHud() {
    const current = getCurrentImage();
    const idxText = `${state.currentImageIndex + 1} / ${state.images.length}`;
    els.imagePill.textContent = `${idxText} · ${current ? current.name : ''}`;
    els.queueBadge.textContent = String(state.images.length);

    const modeName = state.controlMode === 'arcade' ? '원작' : '심플';
    const diffName = (DIFFICULTY_CONFIG[state.difficulty] || DIFFICULTY_CONFIG.normal).label;
    els.modeDisplay.textContent = `${modeName} · ${diffName}`;

    els.areaPct.textContent = `${state.areaPct.toFixed(1)}% / ${state.clearTarget}%`;
    els.timerDisplay.textContent = formatTime(state.timeRemaining);
    els.timerDisplay.classList.toggle('is-low', state.timeRemaining <= 25);

    els.livesDisplay.textContent = state.lives > 0 ? '♥'.repeat(state.lives) : '---';
    els.scoreDisplay.textContent = state.score.toLocaleString();

    els.bossBadge.textContent = `BOSS: ${state.boss.archetype.name}`;
    els.progressTrack.setAttribute('aria-valuenow', String(Math.round(state.areaPct)));
    els.progressFill.style.width = `${Math.min(100, state.areaPct).toFixed(1)}%`;
    els.progressTargetMarker.style.left = `${state.clearTarget}%`;
    els.progressStripPct.textContent = `${state.areaPct.toFixed(1)}%`;

    els.btnPause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';

    // Active buffs
    const now = performance.now();
    const buffs = [];
    if (now < state.speedBoostUntil) {
      buffs.push({ cls: 'is-spd', text: `SPD ${Math.ceil((state.speedBoostUntil - now) / 1000)}s` });
    }
    if (now < state.freezeUntil) {
      buffs.push({ cls: 'is-ice', text: `ICE ${Math.ceil((state.freezeUntil - now) / 1000)}s` });
    }
    if (now < state.bossStunUntil) {
      buffs.push({ cls: 'is-stun', text: `STUN ${Math.ceil((state.bossStunUntil - now) / 1000)}s` });
    }
    els.buffBadges.innerHTML = '';
    for (const b of buffs) {
      const span = document.createElement('span');
      span.className = `buff-pill ${b.cls}`;
      span.textContent = b.text;
      els.buffBadges.appendChild(span);
    }
  }

  function renderImageList() {
    els.imageList.innerHTML = '';
    state.images.forEach((img, idx) => {
      const li = document.createElement('li');
      li.className = 'image-item' + (idx === state.currentImageIndex ? ' is-active' : '');

      const thumb = document.createElement('img');
      thumb.className = 'image-thumb';
      thumb.src = img.url;
      thumb.alt = img.name;

      const meta = document.createElement('div');
      meta.className = 'image-meta';
      const nameEl = document.createElement('span');
      nameEl.className = 'image-name';
      nameEl.textContent = img.name;
      const tags = document.createElement('div');
      tags.className = 'image-tags';
      const dimSpan = document.createElement('span');
      dimSpan.textContent = `${img.width}×${img.height}`;
      tags.appendChild(dimSpan);
      if (img.cleared) {
        const clr = document.createElement('span');
        clr.className = 'tag-cleared';
        clr.textContent = 'CLEAR';
        tags.appendChild(clr);
      }
      meta.append(nameEl, tags);

      li.addEventListener('click', () => {
        selectImage(idx);
        closeDrawers();
      });

      li.append(thumb, meta);
      els.imageList.appendChild(li);
    });
  }

  function selectImage(index) {
    if (index < 0 || index >= state.images.length) return;
    state.currentImageIndex = index;
    const img = getCurrentImage();
    if (img && !img.isSample && window.CrowImagePack) {
      savedLastImageId = img.id;
      window.CrowImagePack.setLastImageId(GAME_KEY, img.id);
    }
    startNewGame();
  }

  function selectImageById(id) {
    const idx = state.images.findIndex((item) => item.id === id);
    if (idx >= 0) selectImage(idx);
  }

  function nextImage() {
    if (state.images.length === 0) return;
    const nextIdx = (state.currentImageIndex + 1) % state.images.length;
    selectImage(nextIdx);
  }

  function applySharedPack(packImages, preferredId = null) {
    const prevCurrent = getCurrentImage();
    const prevId = prevCurrent ? prevCurrent.id : null;
    const prevUrl = prevCurrent ? prevCurrent.url : null;

    if (!Array.isArray(packImages) || packImages.length === 0) {
      const wasUsingSamples = state.usingSamples;
      state.images = FALLBACK_SAMPLES.map((s) => ({ ...s, cleared: false }));
      state.usingSamples = true;
      state.currentImageIndex = 0;
      if (!wasUsingSamples) {
        startNewGame();
      } else {
        renderImageList();
        updateHud();
      }
      return;
    }

    const mapped = packImages.map((item) => ({
      id: item.id,
      name: item.name,
      url: item.url,
      width: item.width,
      height: item.height,
      isSample: false,
      cleared: state.clearedIds.has(item.id),
    }));

    const wasUsingSamples = state.usingSamples;
    state.images = mapped;
    state.usingSamples = false;

    const targetId = preferredId || (wasUsingSamples ? null : prevId);
    const nextIdx = targetId ? mapped.findIndex((item) => item.id === targetId) : -1;

    if (wasUsingSamples || preferredId) {
      state.currentImageIndex = nextIdx >= 0 ? nextIdx : 0;
      startNewGame();
      return;
    }

    if (nextIdx >= 0) {
      state.currentImageIndex = nextIdx;
      if (mapped[nextIdx].url !== prevUrl) {
        startNewGame();
      } else {
        renderImageList();
        updateHud();
      }
    } else {
      state.currentImageIndex = Math.min(state.currentImageIndex, mapped.length - 1);
      startNewGame();
    }
  }

  function openPackEditor() {
    if (!window.CrowImagePack) return;
    const current = getCurrentImage();
    window.CrowImagePack.openManager({
      selectedId: current && !current.isSample ? current.id : null,
      onSelect: (img) => {
        selectImageById(img.id);
        closeDrawers();
      },
    });
  }

  // --- Drawers & Settings ---
  let pendingControl = state.controlMode;
  let pendingDiff = state.difficulty;
  let pendingTarget = state.clearTarget;

  function syncSettingsButtons() {
    document.querySelectorAll('.control-btn').forEach((btn) => {
      const active = btn.dataset.control === pendingControl;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      const active = btn.dataset.diff === pendingDiff;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    document.querySelectorAll('.target-btn').forEach((btn) => {
      const active = Number(btn.dataset.target) === pendingTarget;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function openDrawer(panel) {
    closeDrawers();
    els.drawerBackdrop.hidden = false;
    panel.hidden = false;
    if (panel === els.settingsPanel) {
      pendingControl = state.controlMode;
      pendingDiff = state.difficulty;
      pendingTarget = state.clearTarget;
      syncSettingsButtons();
    }
  }

  function closeDrawers() {
    els.drawerBackdrop.hidden = true;
    els.galleryPanel.hidden = true;
    els.settingsPanel.hidden = true;
  }

  function togglePause() {
    if (state.status === 'playing') {
      state.status = 'paused';
      els.pauseOverlay.hidden = false;
      updateHud();
    } else if (state.status === 'paused') {
      state.status = 'playing';
      els.pauseOverlay.hidden = true;
      updateHud();
    }
  }

  // --- Input Events ---
  els.canvas.addEventListener('pointerdown', (e) => {
    if (state.status === 'ready') {
      beginPlaying();
    } else if (state.status === 'won' && state.cleanView && Date.now() >= state.justWonUntil) {
      state.cleanView = false;
      els.statusBar.hidden = false;
      return;
    }

    if (state.status !== 'playing') return;
    els.canvas.setPointerCapture(e.pointerId);
    const rect = els.canvas.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / rect.width) * state.gridW;
    const gy = ((e.clientY - rect.top) / rect.height) * state.gridH;
    state.lastPointerGrid = { x: gx, y: gy };
    state.pointerCut = true;
  });

  els.canvas.addEventListener('pointermove', (e) => {
    if (!state.pointerCut || state.status !== 'playing') return;
    const rect = els.canvas.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / rect.width) * state.gridW;
    const gy = ((e.clientY - rect.top) / rect.height) * state.gridH;
    const dx = gx - state.player.x;
    const dy = gy - state.player.y;
    if (Math.hypot(dx, dy) > 1.2) {
      if (Math.abs(dx) > Math.abs(dy)) {
        state.pointerDir = dx > 0 ? 'right' : 'left';
      } else {
        state.pointerDir = dy > 0 ? 'down' : 'up';
      }
    }
  });

  function releasePointerSteer() {
    state.pointerCut = false;
    state.pointerDir = null;
    state.lastPointerGrid = null;
  }

  els.canvas.addEventListener('pointerup', releasePointerSteer);
  els.canvas.addEventListener('pointercancel', releasePointerSteer);

  // Touch D-pad & CUT button
  document.querySelectorAll('.dpad-btn').forEach((btn) => {
    const dir = btn.dataset.dir;
    const setDir = (pressed) => {
      if (pressed && state.status === 'ready') beginPlaying();
      state.keys[dir] = pressed;
      btn.classList.toggle('is-pressed', pressed);
    };
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture(e.pointerId);
      setDir(true);
    });
    btn.addEventListener('pointerup', () => setDir(false));
    btn.addEventListener('pointercancel', () => setDir(false));
  });

  if (els.btnTouchCut) {
    const setCut = (pressed) => {
      if (pressed && state.status === 'ready') beginPlaying();
      state.keys.cut = pressed;
      els.btnTouchCut.classList.toggle('is-pressed', pressed);
      els.btnTouchCut.setAttribute('aria-pressed', String(pressed));
    };
    els.btnTouchCut.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      els.btnTouchCut.setPointerCapture(e.pointerId);
      setCut(true);
    });
    els.btnTouchCut.addEventListener('pointerup', () => setCut(false));
    els.btnTouchCut.addEventListener('pointercancel', () => setCut(false));
  }

  els.pauseOverlay.addEventListener('click', togglePause);
  els.btnGallery.addEventListener('click', () => openDrawer(els.galleryPanel));
  els.btnPackEditor.addEventListener('click', openPackEditor);
  els.btnDrawerPackEditor.addEventListener('click', () => {
    closeDrawers();
    openPackEditor();
  });
  els.btnSettings.addEventListener('click', () => openDrawer(els.settingsPanel));
  els.modeChip.addEventListener('click', () => openDrawer(els.settingsPanel));
  els.drawerBackdrop.addEventListener('click', closeDrawers);
  document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
    btn.addEventListener('click', closeDrawers);
  });

  els.btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    els.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
    els.btnSound.textContent = state.soundEnabled ? 'SFX ON' : 'SFX OFF';
  });

  els.btnPause.addEventListener('click', togglePause);
  els.btnRestart.addEventListener('click', startNewGame);
  els.btnStatusRetry.addEventListener('click', startNewGame);
  els.btnNextImage.addEventListener('click', nextImage);
  els.btnCleanView.addEventListener('click', () => {
    state.cleanView = true;
    els.statusBar.hidden = true;
  });

  document.querySelectorAll('.control-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingControl = btn.dataset.control === 'simple' ? 'simple' : 'arcade';
      syncSettingsButtons();
    });
  });

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingDiff = ['easy', 'normal', 'hard'].includes(btn.dataset.diff)
        ? btn.dataset.diff
        : 'normal';
      syncSettingsButtons();
    });
  });

  document.querySelectorAll('.target-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const n = Number(btn.dataset.target);
      pendingTarget = [75, 80, 85, 90].includes(n) ? n : 80;
      syncSettingsButtons();
    });
  });

  els.btnApplySettings.addEventListener('click', () => {
    state.controlMode = pendingControl;
    state.difficulty = pendingDiff;
    state.clearTarget = pendingTarget;
    saveSettings();
    closeDrawers();
    startNewGame();
  });

  window.addEventListener('keydown', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest('a, input, button, textarea, select')
    ) {
      return;
    }

    if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
      event.preventDefault();
      if (state.status === 'ready') beginPlaying();
      state.keys.up = true;
    } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
      event.preventDefault();
      if (state.status === 'ready') beginPlaying();
      state.keys.down = true;
    } else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      event.preventDefault();
      if (state.status === 'ready') beginPlaying();
      state.keys.left = true;
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      event.preventDefault();
      if (state.status === 'ready') beginPlaying();
      state.keys.right = true;
    } else if (
      event.key === ' ' ||
      event.key === 'Spacebar' ||
      event.key === 'Shift' ||
      event.key === 'z' ||
      event.key === 'Z'
    ) {
      event.preventDefault();
      if (state.status === 'ready') beginPlaying();
      state.keys.cut = true;
    } else if (event.key === 'p' || event.key === 'P') {
      togglePause();
    } else if (event.key === 'r' || event.key === 'R') {
      startNewGame();
    } else if (event.key === 'Escape') {
      if (!els.galleryPanel.hidden || !els.settingsPanel.hidden) {
        closeDrawers();
      } else if (state.status === 'playing' || state.status === 'paused') {
        togglePause();
      }
    }
  });

  window.addEventListener('keyup', (event) => {
    if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
      state.keys.up = false;
    } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
      state.keys.down = false;
    } else if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      state.keys.left = false;
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      state.keys.right = false;
    } else if (
      event.key === ' ' ||
      event.key === 'Spacebar' ||
      event.key === 'Shift' ||
      event.key === 'z' ||
      event.key === 'Z'
    ) {
      state.keys.cut = false;
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => computeLayout(true));
    ro.observe(els.stage);
  }
  window.addEventListener('resize', () => computeLayout(true));

  startNewGame();
  requestAnimationFrame(loop);

  if (window.CrowImagePack) {
    let initializedPack = false;
    window.CrowImagePack.subscribe((images) => {
      if (!initializedPack) return;
      applySharedPack(images);
    });
    Promise.all([
      window.CrowImagePack.list(),
      window.CrowImagePack.getLastImageId(GAME_KEY),
    ])
      .then(([images, lastImageId]) => {
        initializedPack = true;
        savedLastImageId = lastImageId || null;
        applySharedPack(images, lastImageId);
      })
      .catch(() => {
        initializedPack = true;
      });
  }
})();
