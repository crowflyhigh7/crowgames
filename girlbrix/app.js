(() => {
  'use strict';

  const SETTINGS_KEY = 'girlbrix:settings';
  const GAME_KEY = 'girlbrix';
  const SPEED_STAGES = [1.0, 1.12, 1.24, 1.36, 1.5];

  function makeSvgDataUrl(svg) {
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }

  const FALLBACK_SAMPLES = [
    {
      id: 'sample-sunset',
      name: 'Sunset Horizon',
      width: 600,
      height: 450,
      isSample: true,
      url: makeSvgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
          <defs>
            <linearGradient id="g1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1e1b4b"/>
              <stop offset="55%" stop-color="#be185d"/>
              <stop offset="100%" stop-color="#f59e0b"/>
            </linearGradient>
          </defs>
          <rect width="600" height="450" fill="url(#g1)"/>
          <circle cx="300" cy="240" r="84" fill="#fde047" opacity="0.92"/>
          <path d="M0 320 L140 230 L270 305 L430 210 L600 320 L600 450 L0 450 Z" fill="#0f172a"/>
        </svg>`
      ),
    },
    {
      id: 'sample-aurora',
      name: 'Aurora Peaks',
      width: 600,
      height: 450,
      isSample: true,
      url: makeSvgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
          <defs>
            <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#064e3b"/>
              <stop offset="50%" stop-color="#0284c7"/>
              <stop offset="100%" stop-color="#312e81"/>
            </linearGradient>
          </defs>
          <rect width="600" height="450" fill="url(#g2)"/>
          <path d="M0 120 Q150 40 300 130 T600 100 L600 220 Q450 160 300 220 T0 200 Z" fill="#34d399" opacity="0.45"/>
          <path d="M0 340 L170 210 L320 310 L460 190 L600 340 L600 450 L0 450 Z" fill="#090d16"/>
        </svg>`
      ),
    },
    {
      id: 'sample-neon',
      name: 'Cyber Grid',
      width: 600,
      height: 450,
      isSample: true,
      url: makeSvgDataUrl(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450">
          <defs>
            <linearGradient id="g3" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0f172a"/>
              <stop offset="60%" stop-color="#701a75"/>
              <stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <rect width="600" height="450" fill="url(#g3)"/>
          <circle cx="300" cy="180" r="78" fill="#38bdf8" opacity="0.85"/>
          <rect x="0" y="290" width="600" height="160" fill="#111827"/>
          <path d="M0 320 H600 M0 360 H600 M0 405 H600 M150 290 L40 450 M300 290 V450 M450 290 L560 450" stroke="#f472b6" stroke-width="2" opacity="0.6"/>
        </svg>`
      ),
    },
  ];

  const els = {
    stage: document.getElementById('stage'),
    canvasFrame: document.getElementById('canvas-frame'),
    canvas: document.getElementById('game-canvas'),
    startHint: document.getElementById('start-hint'),
    pauseOverlay: document.getElementById('pause-overlay'),
    imagePill: document.getElementById('image-pill'),
    queueBadge: document.getElementById('queue-badge'),
    boardOptionChip: document.getElementById('board-option-chip'),
    boardOption: document.getElementById('board-option'),
    progressPct: document.getElementById('progress-pct'),
    speedStageBadge: document.getElementById('speed-stage-badge'),
    progressTrack: document.getElementById('progress-track'),
    progressFill: document.getElementById('progress-fill'),
    progressStripPct: document.getElementById('progress-strip-pct'),
    livesDisplay: document.getElementById('lives-display'),
    scoreDisplay: document.getElementById('score-display'),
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
    inputCols: document.getElementById('input-cols'),
    inputRows: document.getElementById('input-rows'),
    btnApplySettings: document.getElementById('btn-apply-settings'),
  };

  const ctx = els.canvas.getContext('2d');

  function clampInt(val, min, max, fallback) {
    const n = Number.parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { cols: 10, rows: 10, speed: 1, toughness: 'mixed' };
      const parsed = JSON.parse(raw);
      const cols = clampInt(parsed.cols, 4, 20, 10);
      const rows = clampInt(parsed.rows, 4, 20, 10);
      const speedNum = Number(parsed.speed);
      const speed = [0.85, 1, 1.25, 1.5].includes(speedNum) ? speedNum : 1;
      const toughness = parsed.toughness === 'single' ? 'single' : 'mixed';
      return { cols, rows, speed, toughness };
    } catch {
      return { cols: 10, rows: 10, speed: 1, toughness: 'mixed' };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          cols: state.cols,
          rows: state.rows,
          speed: state.speed,
          toughness: state.toughness,
        })
      );
    } catch {
      // Ignore storage failures.
    }
  }

  const initial = loadSettings();
  let savedLastImageId = null;

  const state = {
    images: FALLBACK_SAMPLES.map((s) => ({ ...s, cleared: false })),
    usingSamples: true,
    clearedIds: new Set(),
    currentImageIndex: 0,
    cols: initial.cols,
    rows: initial.rows,
    speed: initial.speed,
    toughness: initial.toughness,
    speedStage: 0,
    levelUpTimer: null,
    soundEnabled: true,
    audioCtx: null,
    status: 'ready', // 'ready' | 'playing' | 'paused' | 'won' | 'lost'
    cleanView: false,
    justWonUntil: 0,
    lives: 3,
    score: 0,
    bricks: [],
    totalBricks: 0,
    brokenBricks: 0,
    balls: [],
    items: [],
    particles: [],
    paddle: { x: 0, y: 0, w: 96, h: 12, baseW: 96, wideTimer: 0 },
    pierceTimer: 0,
    hasShield: false,
    canvasW: 600,
    canvasH: 520,
    imgRect: { x: 0, y: 0, w: 600, h: 400 },
    bgImageEl: null,
    bgImageLoaded: false,
    keys: { left: false, right: false },
  };

  function getCurrentImage() {
    return state.images[state.currentImageIndex] || state.images[0];
  }

  function rememberImageId(id) {
    if (!window.CrowImagePack || state.usingSamples || !id || id === savedLastImageId) {
      return;
    }
    savedLastImageId = id;
    window.CrowImagePack.setLastImageId(GAME_KEY, id);
  }

  // --- Retro 8-bit Audio ---
  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      const actx = state.audioCtx;
      if (actx.state === 'suspended') actx.resume();

      const now = actx.currentTime;
      const makeBeep = (freqStart, freqEnd, dur, wave = 'square', vol = 0.06, delay = 0) => {
        const osc = actx.createOscillator();
        const gain = actx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freqStart, now + delay);
        if (freqEnd !== freqStart) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + delay + dur);
        }
        gain.gain.setValueAtTime(vol, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
        osc.connect(gain).connect(actx.destination);
        osc.start(now + delay);
        osc.stop(now + delay + dur + 0.01);
      };

      if (type === 'paddle') makeBeep(440, 560, 0.06, 'square', 0.05);
      else if (type === 'wall') makeBeep(300, 260, 0.04, 'square', 0.035);
      else if (type === 'hit') makeBeep(210, 170, 0.05, 'triangle', 0.055);
      else if (type === 'brick') makeBeep(580, 740, 0.055, 'square', 0.05);
      else if (type === 'shield') makeBeep(220, 480, 0.1, 'triangle', 0.06);
      else if (type === 'powerup') {
        makeBeep(523, 659, 0.07, 'square', 0.05, 0);
        makeBeep(784, 1046, 0.1, 'square', 0.05, 0.07);
      } else if (type === 'speedup') {
        makeBeep(440, 587, 0.06, 'square', 0.05, 0);
        makeBeep(587, 784, 0.07, 'square', 0.05, 0.06);
        makeBeep(784, 988, 0.09, 'square', 0.05, 0.13);
      } else if (type === 'lose') {
        makeBeep(340, 130, 0.24, 'sawtooth', 0.06);
      } else if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          makeBeep(f, f, 0.14, 'square', 0.05, i * 0.09);
        });
      }
    } catch {
      // Ignore audio failures.
    }
  }

  // --- Layout & Sizing ---
  function computeLayout(preserveEntities = false) {
    const prevW = state.canvasW || 600;
    const prevImgRect = { ...state.imgRect };

    const stageRect = els.stage.getBoundingClientRect();
    const availW = Math.max(280, Math.floor(stageRect.width - 24));
    const availH = Math.max(300, Math.floor(stageRect.height - 24));

    const img = getCurrentImage();
    const imgW = img?.width || 4;
    const imgH = img?.height || 3;
    const aspect = imgW / imgH;

    const topGap = 24;
    const paddleZoneH = Math.max(145, Math.min(210, Math.round(availH * 0.31)));
    const maxImgH = Math.max(120, availH - topGap - paddleZoneH);

    let drawImgW = availW;
    let drawImgH = drawImgW / aspect;
    if (drawImgH > maxImgH) {
      drawImgH = maxImgH;
      drawImgW = drawImgH * aspect;
    }

    drawImgW = Math.max(140, Math.floor(drawImgW));
    drawImgH = Math.max(120, Math.floor(drawImgH));

    // Give portrait images generous left/right play space up to min(availW, 680)
    const canvasW = Math.min(availW, Math.max(drawImgW, Math.min(availW, 680)));
    const totalH = topGap + drawImgH + paddleZoneH;
    const imgX = Math.floor((canvasW - drawImgW) / 2);

    state.canvasW = canvasW;
    state.canvasH = totalH;
    state.imgRect = { x: imgX, y: topGap, w: drawImgW, h: drawImgH };

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    els.canvas.width = Math.round(canvasW * dpr);
    els.canvas.height = Math.round(totalH * dpr);
    els.canvas.style.width = `${canvasW}px`;
    els.canvas.style.height = `${totalH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const basePaddleW = Math.max(76, Math.min(136, Math.round(canvasW * 0.18)));
    state.paddle.baseW = basePaddleW;
    state.paddle.w = state.paddle.wideTimer > 0 ? Math.round(basePaddleW * 1.48) : basePaddleW;
    state.paddle.h = 12;
    state.paddle.y = totalH - 28;

    if (preserveEntities && prevW > 0) {
      const sx = canvasW / prevW;
      const syImg = prevImgRect.h > 0 ? drawImgH / prevImgRect.h : 1;
      state.paddle.x = Math.max(
        0,
        Math.min(canvasW - state.paddle.w, state.paddle.x * sx)
      );
      for (const b of state.balls) {
        b.x *= sx;
        b.y *= syImg;
      }
    } else {
      state.paddle.x = Math.round((canvasW - state.paddle.w) / 2);
      resetBallsOnPaddle();
    }
  }

  function resetBallsOnPaddle() {
    const r = 6;
    state.balls = [
      {
        x: state.paddle.x + state.paddle.w / 2,
        y: state.paddle.y - r - 1,
        vx: 0,
        vy: 0,
        r,
        stuck: true,
      },
    ];
  }

  function getSpeedStageForPct(pct) {
    return Math.min(SPEED_STAGES.length - 1, Math.floor(pct / 20));
  }

  function getCurrentBallSpeed() {
    const stageMult = SPEED_STAGES[state.speedStage] || 1;
    return 370 * state.speed * stageMult;
  }

  function rescaleActiveBalls() {
    const targetSpeed = getCurrentBallSpeed();
    for (const ball of state.balls) {
      if (ball.stuck) continue;
      const curSpeed = Math.hypot(ball.vx, ball.vy);
      if (curSpeed > 0.001) {
        const scale = targetSpeed / curSpeed;
        ball.vx *= scale;
        ball.vy *= scale;
      }
    }
  }

  function launchBalls() {
    if (state.status !== 'ready') return;
    state.status = 'playing';
    els.startHint.hidden = true;
    const baseSpeed = getCurrentBallSpeed();
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.45;
    for (const ball of state.balls) {
      ball.stuck = false;
      ball.vx = Math.cos(angle) * baseSpeed;
      ball.vy = Math.sin(angle) * baseSpeed;
    }
    playTone('paddle');
  }

  function buildBricks() {
    const list = [];
    for (let r = 0; r < state.rows; r += 1) {
      const upperRatio = state.rows > 1 ? 1 - r / (state.rows - 1) : 0.5;
      for (let c = 0; c < state.cols; c += 1) {
        let hp = 1;
        if (state.toughness === 'mixed') {
          const roll = Math.random();
          const threeThreshold = 0.06 + upperRatio * 0.08;
          const twoThreshold = threeThreshold + 0.2;
          if (roll < threeThreshold) hp = 3;
          else if (roll < twoThreshold) hp = 2;
        }
        list.push({ row: r, col: c, hp, maxHp: hp, alive: true });
      }
    }
    state.bricks = list;
    state.totalBricks = list.length;
    state.brokenBricks = 0;
  }

  function loadBackgroundImage(imgMeta) {
    state.bgImageLoaded = false;
    state.bgImageEl = null;
    if (!imgMeta?.url) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (getCurrentImage()?.id !== imgMeta.id) return;
      state.bgImageEl = img;
      state.bgImageLoaded = true;
    };
    img.src = imgMeta.url;
  }

  function startNewGame() {
    state.status = 'ready';
    state.cleanView = false;
    state.speedStage = 0;
    state.lives = 3;
    state.score = 0;
    state.items = [];
    state.particles = [];
    state.paddle.wideTimer = 0;
    state.pierceTimer = 0;
    state.hasShield = false;

    els.canvasFrame.classList.remove('is-cleared');
    els.statusBar.hidden = true;
    els.pauseOverlay.hidden = true;
    els.startHint.hidden = false;

    const img = getCurrentImage();
    loadBackgroundImage(img);
    buildBricks();
    computeLayout(false);
    updateHud();
    renderImageList();
  }

  function updateHud() {
    const pct =
      state.totalBricks > 0
        ? Math.min(100, Math.round((state.brokenBricks / state.totalBricks) * 100))
        : 0;
    const nextStage = getSpeedStageForPct(pct);
    if (nextStage > state.speedStage && state.status === 'playing') {
      state.speedStage = nextStage;
      rescaleActiveBalls();
      playTone('speedup');
      if (els.speedStageBadge) {
        els.speedStageBadge.classList.add('is-levelup');
        if (state.levelUpTimer) clearTimeout(state.levelUpTimer);
        state.levelUpTimer = setTimeout(() => {
          els.speedStageBadge.classList.remove('is-levelup');
        }, 700);
      }
    }

    els.progressPct.textContent = `${pct}%`;
    if (els.progressFill) els.progressFill.style.width = `${pct}%`;
    if (els.progressTrack) els.progressTrack.setAttribute('aria-valuenow', String(pct));
    if (els.progressStripPct) els.progressStripPct.textContent = `${pct}%`;
    if (els.speedStageBadge) {
      const mult = SPEED_STAGES[state.speedStage] || 1;
      els.speedStageBadge.textContent = `SPD LV.${state.speedStage + 1} (${mult.toFixed(2)}x)`;
    }
    els.livesDisplay.textContent = state.lives > 0 ? '♥'.repeat(state.lives) : '0';
    els.scoreDisplay.textContent = String(state.score);
    els.boardOption.textContent = `${state.cols}×${state.rows} · ${state.speed}x · ${state.toughness === 'mixed' ? '1~3타' : '1타'}`;
    els.queueBadge.textContent = String(state.images.length);
    const img = getCurrentImage();
    if (img) {
      els.imagePill.textContent = `${state.currentImageIndex + 1} / ${state.images.length} · ${img.name}`;
    }
    els.btnPause.textContent = state.status === 'paused' ? '계속하기' : '일시정지';
  }

  // --- Power-ups & Particles ---
  const POWERUP_TYPES = [
    { kind: 'multi', label: 'M' },
    { kind: 'wide', label: 'W' },
    { kind: 'pierce', label: 'P' },
    { kind: 'shield', label: 'S' },
    { kind: 'life', label: '+' },
  ];

  function maybeSpawnItem(cx, cy) {
    if (Math.random() > 0.2) return;
    const spec = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
    state.items.push({
      x: cx,
      y: cy,
      w: 22,
      h: 14,
      vy: 145,
      kind: spec.kind,
      label: spec.label,
    });
  }

  function applyPowerup(item) {
    playTone('powerup');
    state.score += 50;
    if (item.kind === 'multi') {
      const source = state.balls[0];
      if (source) {
        const speed = getCurrentBallSpeed();
        const baseAngle = Math.atan2(source.vy, source.vx);
        [-0.35, 0.35].forEach((offset) => {
          if (state.balls.length >= 6) return;
          const a = baseAngle + offset;
          state.balls.push({
            x: source.x,
            y: source.y,
            vx: Math.cos(a) * speed,
            vy: Math.sin(a) * speed,
            r: source.r,
            stuck: false,
          });
        });
      }
    } else if (item.kind === 'wide') {
      state.paddle.wideTimer = 12;
      state.paddle.w = Math.round(state.paddle.baseW * 1.48);
      state.paddle.x = Math.min(state.canvasW - state.paddle.w, state.paddle.x);
    } else if (item.kind === 'pierce') {
      state.pierceTimer = 8;
    } else if (item.kind === 'shield') {
      state.hasShield = true;
    } else if (item.kind === 'life') {
      state.lives = Math.min(5, state.lives + 1);
      updateHud();
    }
  }

  function spawnBrickParticles(bx, by, bw, bh) {
    const cx = bx + bw / 2;
    const cy = by + bh / 2;
    for (let i = 0; i < 6; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 140;
      state.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 3 + Math.floor(Math.random() * 3),
        life: 0.45,
      });
    }
  }

  // --- Physics ---
  function getBrickRect(brick) {
    const bw = state.imgRect.w / state.cols;
    const bh = state.imgRect.h / state.rows;
    const x = state.imgRect.x + brick.col * bw;
    const y = state.imgRect.y + brick.row * bh;
    return { x, y, w: bw, h: bh };
  }

  function handleWin() {
    state.status = 'won';
    state.cleanView = true;
    state.justWonUntil = Date.now() + 450;
    state.balls = [];
    state.items = [];
    els.canvasFrame.classList.add('is-cleared');
    els.startHint.hidden = true;
    playTone('win');

    const img = getCurrentImage();
    if (img) {
      img.cleared = true;
      state.clearedIds.add(img.id);
      if (!state.usingSamples && state.images.length > 0 && window.CrowImagePack) {
        const nextImg = window.CrowImagePack.getNextImage(state.images, img.id);
        rememberImageId(nextImg?.id);
      }
      els.statusTitle.textContent = 'STAGE CLEAR!';
      els.statusSub.textContent = `${img.name} · SCORE ${state.score}`;
    }

    els.statusBar.hidden = true;
    updateHud();
    renderImageList();
  }

  function stepPhysics(dt) {
    // Paddle keyboard movement
    const paddleSpeed = 540;
    if (state.keys.left) {
      state.paddle.x = Math.max(0, state.paddle.x - paddleSpeed * dt);
    }
    if (state.keys.right) {
      state.paddle.x = Math.min(state.canvasW - state.paddle.w, state.paddle.x + paddleSpeed * dt);
    }

    if (state.status === 'ready') {
      if (state.balls[0]) {
        state.balls[0].x = state.paddle.x + state.paddle.w / 2;
        state.balls[0].y = state.paddle.y - state.balls[0].r - 1;
      }
      return;
    }

    if (state.status !== 'playing') return;

    if (state.paddle.wideTimer > 0) {
      state.paddle.wideTimer = Math.max(0, state.paddle.wideTimer - dt);
      if (state.paddle.wideTimer === 0) {
        state.paddle.w = state.paddle.baseW;
        state.paddle.x = Math.min(state.canvasW - state.paddle.w, state.paddle.x);
      }
    }
    if (state.pierceTimer > 0) {
      state.pierceTimer = Math.max(0, state.pierceTimer - dt);
    }

    // Update particles
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }

    // Update power-up items
    for (let i = state.items.length - 1; i >= 0; i -= 1) {
      const it = state.items[i];
      it.y += it.vy * dt;
      const hitPaddle =
        it.x + it.w / 2 >= state.paddle.x &&
        it.x - it.w / 2 <= state.paddle.x + state.paddle.w &&
        it.y + it.h / 2 >= state.paddle.y &&
        it.y - it.h / 2 <= state.paddle.y + state.paddle.h;
      if (hitPaddle) {
        applyPowerup(it);
        state.items.splice(i, 1);
        updateHud();
        continue;
      }
      if (it.y - it.h > state.canvasH) {
        state.items.splice(i, 1);
      }
    }

    // Sub-stepped ball movement
    const subSteps = 3;
    const subDt = dt / subSteps;

    for (let bIdx = state.balls.length - 1; bIdx >= 0; bIdx -= 1) {
      const ball = state.balls[bIdx];
      let lost = false;

      for (let s = 0; s < subSteps; s += 1) {
        ball.x += ball.vx * subDt;
        ball.y += ball.vy * subDt;

        // Wall collisions
        if (ball.x - ball.r < 0) {
          ball.x = ball.r;
          ball.vx = Math.abs(ball.vx);
          playTone('wall');
        } else if (ball.x + ball.r > state.canvasW) {
          ball.x = state.canvasW - ball.r;
          ball.vx = -Math.abs(ball.vx);
          playTone('wall');
        }
        if (ball.y - ball.r < 0) {
          ball.y = ball.r;
          ball.vy = Math.abs(ball.vy);
          playTone('wall');
        }

        // Paddle collision
        if (
          ball.vy > 0 &&
          ball.y + ball.r >= state.paddle.y &&
          ball.y - ball.r <= state.paddle.y + state.paddle.h &&
          ball.x + ball.r >= state.paddle.x &&
          ball.x - ball.r <= state.paddle.x + state.paddle.w
        ) {
          const hitNorm =
            (ball.x - (state.paddle.x + state.paddle.w / 2)) / (state.paddle.w / 2);
          const clampedNorm = Math.max(-0.92, Math.min(0.92, hitNorm));
          const speed = getCurrentBallSpeed();
          const angle = -Math.PI / 2 + clampedNorm * (Math.PI * 0.36);
          ball.vx = Math.cos(angle) * speed;
          ball.vy = Math.sin(angle) * speed;
          ball.y = state.paddle.y - ball.r - 0.5;
          playTone('paddle');
        }

        // Shield collision
        const shieldY = state.canvasH - 6;
        if (state.hasShield && ball.vy > 0 && ball.y + ball.r >= shieldY) {
          state.hasShield = false;
          ball.y = shieldY - ball.r - 1;
          ball.vy = -Math.abs(ball.vy);
          playTone('shield');
        }

        // Brick collisions
        for (let i = 0; i < state.bricks.length; i += 1) {
          const brick = state.bricks[i];
          if (!brick.alive) continue;
          const rect = getBrickRect(brick);
          const closestX = Math.max(rect.x, Math.min(ball.x, rect.x + rect.w));
          const closestY = Math.max(rect.y, Math.min(ball.y, rect.y + rect.h));
          const dx = ball.x - closestX;
          const dy = ball.y - closestY;
          if (dx * dx + dy * dy <= ball.r * ball.r) {
            if (state.pierceTimer > 0) {
              brick.hp = 0;
              brick.alive = false;
              state.brokenBricks += 1;
              state.score += 100 * brick.maxHp;
              playTone('brick');
              spawnBrickParticles(rect.x, rect.y, rect.w, rect.h);
              maybeSpawnItem(rect.x + rect.w / 2, rect.y + rect.h / 2);
            } else {
              brick.hp -= 1;
              if (brick.hp <= 0) {
                brick.alive = false;
                state.brokenBricks += 1;
                state.score += 100 * brick.maxHp;
                playTone('brick');
                spawnBrickParticles(rect.x, rect.y, rect.w, rect.h);
                maybeSpawnItem(rect.x + rect.w / 2, rect.y + rect.h / 2);
              } else {
                state.score += 25;
                playTone('hit');
                spawnBrickParticles(rect.x, rect.y, rect.w, rect.h);
              }

              const overlapLeft = ball.x + ball.r - rect.x;
              const overlapRight = rect.x + rect.w - (ball.x - ball.r);
              const overlapTop = ball.y + ball.r - rect.y;
              const overlapBottom = rect.y + rect.h - (ball.y - ball.r);
              const minOverlapX = Math.min(overlapLeft, overlapRight);
              const minOverlapY = Math.min(overlapTop, overlapBottom);
              if (minOverlapX < minOverlapY) {
                ball.vx = -ball.vx;
              } else {
                ball.vy = -ball.vy;
              }
            }

            updateHud();
            if (state.brokenBricks >= state.totalBricks) {
              handleWin();
              return;
            }
            if (state.pierceTimer <= 0) break;
          }
        }

        if (ball.y - ball.r > state.canvasH) {
          lost = true;
          break;
        }
      }

      if (lost) {
        state.balls.splice(bIdx, 1);
      }
    }

    if (state.balls.length === 0 && state.status === 'playing') {
      state.lives -= 1;
      playTone('lose');
      updateHud();
      if (state.lives <= 0) {
        state.status = 'lost';
        const img = getCurrentImage();
        els.statusTitle.textContent = 'GAME OVER';
        els.statusSub.textContent = `${img ? img.name : ''} · SCORE ${state.score}`;
        els.statusBar.hidden = false;
      } else {
        state.status = 'ready';
        els.startHint.hidden = false;
        resetBallsOnPaddle();
      }
    }
  }

  // --- Render ---
  function render() {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, state.canvasW, state.canvasH);

    if (state.status === 'won') {
      if (state.bgImageLoaded && state.bgImageEl) {
        const margin = 8;
        const maxW = Math.max(100, state.canvasW - margin * 2);
        const maxH = Math.max(100, state.canvasH - margin * 2);
        const imgAspect =
          (state.bgImageEl.naturalWidth || 4) / (state.bgImageEl.naturalHeight || 3);
        let fw = maxW;
        let fh = fw / imgAspect;
        if (fh > maxH) {
          fh = maxH;
          fw = fh * imgAspect;
        }
        const fx = Math.floor((state.canvasW - fw) / 2);
        const fy = Math.floor((state.canvasH - fh) / 2);
        ctx.drawImage(state.bgImageEl, fx, fy, fw, fh);
      }
      return;
    }

    // Draw background image in exact aspect-preserved imgRect
    if (state.bgImageLoaded && state.bgImageEl) {
      ctx.drawImage(
        state.bgImageEl,
        state.imgRect.x,
        state.imgRect.y,
        state.imgRect.w,
        state.imgRect.h
      );
    }

    // Draw remaining bricks (monochrome 1976 retro blocks covering entire image)
    const rowShades = ['#f2f2f2', '#c8c8c8', '#9e9e9e', '#dcdcdc', '#b2b2b2'];
    for (const brick of state.bricks) {
      if (!brick.alive) continue;
      const r = getBrickRect(brick);
      const x = Math.floor(r.x);
      const y = Math.floor(r.y);
      const w = Math.ceil(r.x + r.w) - x;
      const h = Math.ceil(r.y + r.h) - y;

      if (brick.hp >= 3) {
        ctx.fillStyle = '#2e2e2e';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y + 2, Math.max(1, w - 4), Math.max(1, h - 4));
        if (w >= 10 && h >= 10) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.floor(x + w / 2 - 2), Math.floor(y + h / 2 - 2), 4, 4);
        }
      } else if (brick.hp === 2) {
        ctx.fillStyle = '#6e6e6e';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 2.5, y + 2.5, Math.max(1, w - 5), Math.max(1, h - 5));
      } else {
        ctx.fillStyle = rowShades[brick.row % rowShades.length];
        ctx.fillRect(x, y, w, h);
      }

      // Crisp 1px retro pixel border
      ctx.strokeStyle = '#111111';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, Math.max(1, w - 1), Math.max(1, h - 1));
    }

    // Divider line under image zone
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, state.imgRect.y + state.imgRect.h + 0.5);
    ctx.lineTo(state.canvasW, state.imgRect.y + state.imgRect.h + 0.5);
    ctx.stroke();

    // Particles
    ctx.fillStyle = '#ffffff';
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.45);
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Power-up capsules
    for (const it of state.items) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(it.x - it.w / 2, it.y - it.h / 2, it.w, it.h);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(it.x - it.w / 2, it.y - it.h / 2, it.w, it.h);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(it.label, it.x, it.y + 0.5);
    }

    // Shield line
    if (state.hasShield) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, state.canvasH - 6, state.canvasW, 3);
    }

    // Paddle
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(state.paddle.x, state.paddle.y, state.paddle.w, state.paddle.h);
    if (state.paddle.wideTimer > 0) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(state.paddle.x + 4, state.paddle.y + 4, state.paddle.w - 8, 4);
    }

    // Balls (classic square pixels)
    for (const ball of state.balls) {
      const s = ball.r * 2;
      if (state.pierceTimer > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.strokeRect(ball.x - ball.r - 2, ball.y - ball.r - 2, s + 4, s + 4);
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ball.x - ball.r, ball.y - ball.r, s, s);
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.032, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    stepPhysics(dt);
    render();
    requestAnimationFrame(loop);
  }

  // --- Image Queue & Shared Pack ---
  function selectImage(index) {
    if (index < 0 || index >= state.images.length) return;
    state.currentImageIndex = index;
    startNewGame();
    rememberImageId(getCurrentImage()?.id);
  }

  function nextImage() {
    if (state.images.length <= 1) {
      startNewGame();
      return;
    }
    selectImage((state.currentImageIndex + 1) % state.images.length);
  }

  function selectImageById(id) {
    const idx = state.images.findIndex((item) => item.id === id);
    if (idx >= 0) selectImage(idx);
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
  function syncSpeedButtons(selectedSpeed) {
    document.querySelectorAll('.speed-btn').forEach((btn) => {
      const active = Number(btn.dataset.speed) === selectedSpeed;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function syncToughButtons(selectedTough) {
    document.querySelectorAll('.tough-btn').forEach((btn) => {
      const active = btn.dataset.tough === selectedTough;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  let pendingSpeed = state.speed;
  let pendingToughness = state.toughness;

  function openDrawer(panel) {
    closeDrawers();
    els.drawerBackdrop.hidden = false;
    panel.hidden = false;
    if (panel === els.settingsPanel) {
      els.inputCols.value = String(state.cols);
      els.inputRows.value = String(state.rows);
      pendingSpeed = state.speed;
      pendingToughness = state.toughness;
      syncSpeedButtons(pendingSpeed);
      syncToughButtons(pendingToughness);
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
  function movePaddleToClientX(clientX) {
    const rect = els.canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((clientX - rect.left) / rect.width) * state.canvasW;
    state.paddle.x = Math.max(0, Math.min(state.canvasW - state.paddle.w, x - state.paddle.w / 2));
  }

  els.canvas.addEventListener('pointermove', (e) => {
    if (state.status === 'ready' || state.status === 'playing') {
      movePaddleToClientX(e.clientX);
    }
  });

  els.canvas.addEventListener('pointerdown', (e) => {
    if (state.status === 'ready') {
      movePaddleToClientX(e.clientX);
      launchBalls();
    } else if (state.status === 'playing') {
      movePaddleToClientX(e.clientX);
    } else if (state.status === 'won' && state.cleanView && Date.now() >= state.justWonUntil) {
      state.cleanView = false;
      els.statusBar.hidden = false;
    }
  });

  els.pauseOverlay.addEventListener('click', togglePause);

  els.btnGallery.addEventListener('click', () => openDrawer(els.galleryPanel));
  els.btnPackEditor.addEventListener('click', openPackEditor);
  els.btnDrawerPackEditor.addEventListener('click', () => {
    closeDrawers();
    openPackEditor();
  });
  els.btnSettings.addEventListener('click', () => openDrawer(els.settingsPanel));
  els.boardOptionChip.addEventListener('click', () => openDrawer(els.settingsPanel));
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

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      els.inputCols.value = btn.dataset.cols;
      els.inputRows.value = btn.dataset.rows;
    });
  });

  document.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingSpeed = Number(btn.dataset.speed) || 1;
      syncSpeedButtons(pendingSpeed);
    });
  });

  document.querySelectorAll('.tough-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingToughness = btn.dataset.tough === 'single' ? 'single' : 'mixed';
      syncToughButtons(pendingToughness);
    });
  });

  els.btnApplySettings.addEventListener('click', () => {
    state.cols = clampInt(els.inputCols.value, 4, 20, 10);
    state.rows = clampInt(els.inputRows.value, 4, 20, 10);
    state.speed = pendingSpeed;
    state.toughness = pendingToughness;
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
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      state.keys.left = true;
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      state.keys.right = true;
    } else if (event.key === ' ' || event.key === 'Spacebar') {
      if (state.status === 'ready') {
        event.preventDefault();
        launchBalls();
      }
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
    if (event.key === 'ArrowLeft' || event.key === 'a' || event.key === 'A') {
      state.keys.left = false;
    } else if (event.key === 'ArrowRight' || event.key === 'd' || event.key === 'D') {
      state.keys.right = false;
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
