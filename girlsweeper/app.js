(function () {
  const SETTINGS_KEY = 'girlsweeper:settings';
  const GAME_KEY = 'girlsweeper';
  let savedLastImageId = null;

  function rememberImageId(id) {
    if (!window.CrowImagePack || state.usingSamples || !id || id === savedLastImageId) {
      return;
    }
    savedLastImageId = id;
    window.CrowImagePack.setLastImageId(GAME_KEY, id);
  }

  const els = {
    stage: document.getElementById('stage'),
    boardStage: document.getElementById('board-stage'),
    bgImage: document.getElementById('bg-image'),
    boardGrid: document.getElementById('board-grid'),
    imagePill: document.getElementById('image-pill'),
    queueBadge: document.getElementById('queue-badge'),
    mineCount: document.getElementById('mine-count'),
    boardOption: document.getElementById('board-option'),
    boardOptionChip: document.getElementById('board-option-chip'),
    progressPct: document.getElementById('progress-pct'),
    timer: document.getElementById('timer'),
    modeOpen: document.getElementById('mode-open'),
    modeFlag: document.getElementById('mode-flag'),
    btnRestart: document.getElementById('btn-restart'),
    btnQuickUpload: document.getElementById('btn-quick-upload'),
    btnGallery: document.getElementById('btn-gallery'),
    btnPackEditor: document.getElementById('btn-pack-editor'),
    btnDrawerPackEditor: document.getElementById('btn-drawer-pack-editor'),
    btnSettings: document.getElementById('btn-settings'),
    btnSound: document.getElementById('btn-sound'),
    statusBar: document.getElementById('status-bar'),
    statusTitle: document.getElementById('status-title'),
    statusSub: document.getElementById('status-sub'),
    btnNextImage: document.getElementById('btn-next-image'),
    btnCleanView: document.getElementById('btn-clean-view'),
    btnStatusRetry: document.getElementById('btn-status-retry'),
    fileInput: document.getElementById('file-input'),
    drawerBackdrop: document.getElementById('drawer-backdrop'),
    galleryPanel: document.getElementById('gallery-panel'),
    settingsPanel: document.getElementById('settings-panel'),
    uploadZone: document.getElementById('upload-zone'),
    imageList: document.getElementById('image-list'),
    inputCols: document.getElementById('input-cols'),
    inputRows: document.getElementById('input-rows'),
    inputMines: document.getElementById('input-mines'),
    ratioPreview: document.getElementById('ratio-preview'),
    btnApplySettings: document.getElementById('btn-apply-settings'),
    dropOverlay: document.getElementById('drop-overlay'),
  };

  function cloneSamples() {
    const list = Array.isArray(window.GIRLSWEEPER_SAMPLES)
      ? window.GIRLSWEEPER_SAMPLES
      : [];
    return list.map((item) => ({ ...item, cleared: false }));
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { cols: 10, rows: 10, mines: 15 };
      const parsed = JSON.parse(raw);
      const cols = clampInt(parsed.cols, 4, 30, 10);
      const rows = clampInt(parsed.rows, 4, 30, 10);
      const maxMines = Math.max(1, cols * rows - 1);
      const mines = clampInt(parsed.mines, 1, maxMines, 15);
      const densityNum = Number(parsed.density);
      const density = [0.12, 0.16, 0.2].includes(densityNum) ? densityNum : 0.16;
      return { cols, rows, mines, density };
    } catch {
      return { cols: 10, rows: 10, mines: 15, density: 0.16 };
    }
  }

  function saveSettings() {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          cols: state.cols,
          rows: state.rows,
          mines: state.mines,
          density: state.density,
        })
      );
    } catch {
      // Ignore storage failures in private browsing.
    }
  }

  function clampInt(val, min, max, fallback) {
    const n = Number.parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  const initial = loadSettings();
  const state = {
    images: cloneSamples(),
    usingSamples: true,
    clearedIds: new Set(),
    currentImageIndex: 0,
    cols: initial.cols,
    rows: initial.rows,
    mines: initial.mines,
    density: initial.density,
    board: [],
    status: 'idle', // 'idle' | 'playing' | 'won' | 'lost'
    flagMode: false,
    soundEnabled: true,
    cleanView: false,
    elapsed: 0,
    timerId: null,
    audioCtx: null,
    dragDepth: 0,
  };

  function getCurrentImage() {
    return state.images[state.currentImageIndex] || state.images[0];
  }

  function gcd(a, b) {
    let x = Math.round(Math.abs(a));
    let y = Math.round(Math.abs(b));
    while (y) {
      const t = y;
      y = x % y;
      x = t;
    }
    return x || 1;
  }

  function formatRatio(w, h) {
    if (!w || !h) return '1:1';
    const g = gcd(w, h);
    const rw = Math.round(w / g);
    const rh = Math.round(h / g);
    if (rw > 32 || rh > 32) {
      return (w / h).toFixed(2) + ':1';
    }
    return `${rw}:${rh}`;
  }

  function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function playTone(type) {
    if (!state.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!state.audioCtx) state.audioCtx = new AudioCtx();
      const ctx = state.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      if (type === 'open') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
        gain.gain.setValueAtTime(0.05, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.075);
      } else if (type === 'flag') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
      } else if (type === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const t = now + idx * 0.08;
          osc.frequency.setValueAtTime(freq, t);
          gain.gain.setValueAtTime(0.07, t);
          gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
          osc.connect(gain).connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 0.3);
        });
      } else if (type === 'lose') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(52, now + 0.28);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.32);
      }
    } catch {
      // Ignore audio errors.
    }
  }

  function stopTimer() {
    if (state.timerId !== null) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    state.timerId = setInterval(() => {
      state.elapsed += 1;
      els.timer.textContent = formatTime(state.elapsed);
    }, 1000);
  }

  function fitBoard() {
    const img = getCurrentImage();
    if (!img) return;

    const stageRect = els.stage.getBoundingClientRect();
    const pad = window.innerWidth <= 680 ? 20 : 32;
    const availW = Math.max(200, stageRect.width - pad);
    const availH = Math.max(220, stageRect.height - pad);
    const ratio = img.width / img.height || 1;

    let boardW = availW;
    let boardH = boardW / ratio;
    if (boardH > availH) {
      boardH = availH;
      boardW = boardH * ratio;
    }

    boardW = Math.max(120, Math.floor(boardW));
    boardH = Math.max(120, Math.floor(boardH));

    els.boardStage.style.width = `${boardW}px`;
    els.boardStage.style.height = `${boardH}px`;
    els.boardStage.style.setProperty('--cols', String(state.cols));
    els.boardStage.style.setProperty('--rows', String(state.rows));

    const tileW = boardW / state.cols;
    const tileH = boardH / state.rows;
    const fontPx = Math.max(10, Math.min(30, Math.min(tileW, tileH) * 0.54));
    els.boardStage.style.setProperty('--tile-font', `${fontPx.toFixed(1)}px`);
  }

  function createEmptyBoard() {
    const total = state.cols * state.rows;
    state.board = Array.from({ length: total }, () => ({
      mine: false,
      adjacent: 0,
      open: false,
      flag: false,
      exploded: false,
      wrongFlag: false,
    }));
  }

  function getNeighbors(index) {
    const c = index % state.cols;
    const r = Math.floor(index / state.cols);
    const result = [];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < state.rows && nc >= 0 && nc < state.cols) {
          result.push(nr * state.cols + nc);
        }
      }
    }
    return result;
  }

  function placeMines(firstIndex) {
    const total = state.cols * state.rows;
    const excluded = new Set([firstIndex]);
    if (total - state.mines >= 9) {
      for (const n of getNeighbors(firstIndex)) {
        excluded.add(n);
      }
    }

    const candidates = [];
    for (let i = 0; i < total; i += 1) {
      if (!excluded.has(i)) candidates.push(i);
    }

    for (let i = candidates.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    for (let i = 0; i < state.mines && i < candidates.length; i += 1) {
      state.board[candidates[i]].mine = true;
    }

    for (let i = 0; i < total; i += 1) {
      if (state.board[i].mine) continue;
      let count = 0;
      for (const n of getNeighbors(i)) {
        if (state.board[n].mine) count += 1;
      }
      state.board[i].adjacent = count;
    }
  }

  function openCell(startIndex) {
    if (state.status === 'won' || state.status === 'lost') return;
    const startCell = state.board[startIndex];
    if (!startCell || startCell.flag) return;

    if (state.status === 'idle') {
      placeMines(startIndex);
      state.status = 'playing';
      startTimer();
    }

    if (startCell.open) {
      chordOpen(startIndex);
      return;
    }

    if (startCell.mine) {
      startCell.exploded = true;
      loseGame();
      return;
    }

    const queue = [startIndex];
    let openedAny = false;
    while (queue.length > 0) {
      const idx = queue.shift();
      const cell = state.board[idx];
      if (!cell || cell.open || cell.flag || cell.mine) continue;
      cell.open = true;
      openedAny = true;
      if (cell.adjacent === 0) {
        for (const n of getNeighbors(idx)) {
          const neighbor = state.board[n];
          if (!neighbor.open && !neighbor.flag && !neighbor.mine) {
            queue.push(n);
          }
        }
      }
    }

    if (openedAny) {
      playTone('open');
      checkWin();
      renderBoard();
      updateHud();
    }
  }

  function chordOpen(index) {
    const cell = state.board[index];
    if (!cell || !cell.open || cell.adjacent === 0) return;

    const neighbors = getNeighbors(index);
    let flagCount = 0;
    for (const n of neighbors) {
      if (state.board[n].flag) flagCount += 1;
    }
    if (flagCount !== cell.adjacent) return;

    let hitMine = false;
    let openedAny = false;
    const queue = [];

    for (const n of neighbors) {
      const neighbor = state.board[n];
      if (neighbor.open || neighbor.flag) continue;
      if (neighbor.mine) {
        neighbor.exploded = true;
        hitMine = true;
      } else {
        queue.push(n);
      }
    }

    if (hitMine) {
      loseGame();
      return;
    }

    while (queue.length > 0) {
      const idx = queue.shift();
      const cur = state.board[idx];
      if (!cur || cur.open || cur.flag || cur.mine) continue;
      cur.open = true;
      openedAny = true;
      if (cur.adjacent === 0) {
        for (const nn of getNeighbors(idx)) {
          const next = state.board[nn];
          if (!next.open && !next.flag && !next.mine) {
            queue.push(nn);
          }
        }
      }
    }

    if (openedAny) {
      playTone('open');
      checkWin();
      renderBoard();
      updateHud();
    }
  }

  function toggleFlag(index) {
    if (state.status === 'won' || state.status === 'lost') return;
    const cell = state.board[index];
    if (!cell || cell.open) return;
    cell.flag = !cell.flag;
    playTone('flag');
    renderBoard();
    updateHud();
  }

  function checkWin() {
    const total = state.cols * state.rows;
    let openCount = 0;
    for (const cell of state.board) {
      if (cell.open) openCount += 1;
    }
    if (openCount === total - state.mines) {
      state.status = 'won';
      stopTimer();
      const img = getCurrentImage();
      if (img) {
        img.cleared = true;
        state.clearedIds.add(img.id);
        if (!state.usingSamples && state.images.length > 0 && window.CrowImagePack) {
          const nextImg = window.CrowImagePack.getNextImage(state.images, img.id);
          rememberImageId(nextImg?.id);
        }
      }
      state.cleanView = true;
      els.boardStage.classList.add('is-cleared');
      playTone('win');
      showStatusBar(true);
      renderImageList();
    }
  }

  function loseGame() {
    state.status = 'lost';
    stopTimer();
    for (const cell of state.board) {
      if (cell.mine && !cell.flag) cell.open = true;
      if (!cell.mine && cell.flag) cell.wrongFlag = true;
    }
    playTone('lose');
    renderBoard();
    updateHud();
    showStatusBar(false);
  }

  function showStatusBar(isWin) {
    els.statusBar.hidden = state.cleanView;
    if (isWin) {
      const img = getCurrentImage();
      els.statusTitle.textContent = '클리어!';
      els.statusSub.textContent = `${img ? img.name : ''} · ${formatTime(state.elapsed)}`;
      els.btnCleanView.hidden = false;
      els.btnStatusRetry.textContent = '다시 플레이';
    } else {
      els.statusTitle.textContent = '지뢰를 밟았습니다';
      els.statusSub.textContent = `경과 시간 ${formatTime(state.elapsed)}`;
      els.btnCleanView.hidden = true;
      els.btnStatusRetry.textContent = '다시 시도';
    }
    els.btnNextImage.hidden = state.images.length <= 1;
  }

  function buildGridDom() {
    els.boardGrid.innerHTML = '';
    const total = state.cols * state.rows;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < total; i += 1) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cell';
      btn.dataset.index = String(i);
      btn.setAttribute('role', 'gridcell');
      frag.appendChild(btn);
    }
    els.boardGrid.appendChild(frag);
  }

  function renderBoard() {
    const children = els.boardGrid.children;
    for (let i = 0; i < state.board.length; i += 1) {
      const cell = state.board[i];
      const el = children[i];
      if (!el) continue;

      let cls = 'cell';
      let text = '';

      if (cell.wrongFlag) {
        cls += ' is-wrong-flag';
        text = '✕';
      } else if (cell.exploded) {
        cls += ' is-open is-exploded';
        text = '💣';
      } else if (cell.open && cell.mine) {
        cls += ' is-open is-mine';
        text = '💣';
      } else if (cell.open) {
        cls += ' is-open';
        if (cell.adjacent > 0) {
          cls += ` is-num n-${cell.adjacent}`;
          text = String(cell.adjacent);
        } else {
          cls += ' is-zero';
        }
      } else if (cell.flag) {
        cls += ' is-flag';
        text = '🚩';
      }

      el.className = cls;
      el.textContent = text;
    }
  }

  function updateHud() {
    let flags = 0;
    let openCount = 0;
    for (const cell of state.board) {
      if (cell.flag) flags += 1;
      if (cell.open && !cell.mine) openCount += 1;
    }
    const safeTotal = Math.max(1, state.cols * state.rows - state.mines);
    const pct = Math.min(100, Math.round((openCount / safeTotal) * 100));

    els.mineCount.textContent = String(state.mines - flags);
    if (els.boardOption) {
      els.boardOption.textContent = `${state.cols}×${state.rows} · ${state.mines}지뢰`;
    }
    if (els.boardOptionChip) {
      const minePct = ((state.mines / Math.max(1, state.cols * state.rows)) * 100).toFixed(1);
      els.boardOptionChip.title = `보드 ${state.cols}×${state.rows} · 지뢰 ${state.mines}개 (${minePct}%) — 클릭하여 설정 변경`;
    }
    els.progressPct.textContent = `${pct}%`;
    els.timer.textContent = formatTime(state.elapsed);

    const img = getCurrentImage();
    if (img) {
      els.imagePill.textContent = `${state.currentImageIndex + 1} / ${state.images.length} · ${img.name}`;
    }
    els.queueBadge.textContent = String(state.images.length);
  }

  function startNewGame() {
    stopTimer();
    state.status = 'idle';
    state.elapsed = 0;
    state.cleanView = false;
    els.boardStage.classList.remove('is-cleared');
    els.statusBar.hidden = true;

    const img = getCurrentImage();
    if (img) {
      els.bgImage.src = img.url;
      els.bgImage.alt = img.name;
    }

    createEmptyBoard();
    buildGridDom();
    fitBoard();
    renderBoard();
    updateHud();
    renderImageList();
    updateRatioPreview();
  }

  function setFlagMode(flag) {
    state.flagMode = flag;
    els.modeOpen.classList.toggle('is-active', !flag);
    els.modeOpen.setAttribute('aria-pressed', String(!flag));
    els.modeFlag.classList.toggle('is-active', flag);
    els.modeFlag.setAttribute('aria-pressed', String(flag));
  }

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
      const ratioTag = document.createElement('span');
      ratioTag.textContent = formatRatio(img.width, img.height);
      tags.appendChild(ratioTag);

      if (img.cleared) {
        const clearedTag = document.createElement('span');
        clearedTag.className = 'tag-cleared';
        clearedTag.textContent = '클리어';
        tags.appendChild(clearedTag);
      }

      meta.appendChild(nameEl);
      meta.appendChild(tags);

      li.addEventListener('click', () => {
        selectImage(idx);
        closeDrawers();
      });

      li.appendChild(thumb);
      li.appendChild(meta);
      els.imageList.appendChild(li);
    });
  }

  function selectImageById(id) {
    const idx = state.images.findIndex((item) => item.id === id);
    if (idx >= 0) {
      selectImage(idx);
    }
  }

  function applySharedPack(packImages, preferredId = null) {
    const prevCurrent = getCurrentImage();
    const prevId = prevCurrent ? prevCurrent.id : null;
    const prevUrl = prevCurrent ? prevCurrent.url : null;

    if (!Array.isArray(packImages) || packImages.length === 0) {
      const wasUsingSamples = state.usingSamples;
      state.images = cloneSamples();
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

  function openPackEditor(startWithFiles = null) {
    if (!window.CrowImagePack) return;
    const current = getCurrentImage();
    window.CrowImagePack.openManager({
      selectedId: current && !current.isSample ? current.id : null,
      startWithFiles: startWithFiles ? Array.from(startWithFiles) : undefined,
      onSelect: (img) => {
        selectImageById(img.id);
        closeDrawers();
      },
    });
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter(
      (f) => f && f.type && f.type.startsWith('image/')
    );
    if (files.length === 0) return;
    openPackEditor(files);
  }

  function openDrawer(panel) {
    closeDrawers();
    els.drawerBackdrop.hidden = false;
    panel.hidden = false;
    if (panel === els.settingsPanel) {
      els.inputCols.value = String(state.cols);
      els.inputRows.value = String(state.rows);
      els.inputMines.value = String(state.mines);
      els.inputMines.max = String(Math.max(1, state.cols * state.rows - 1));
      syncDensityButtons();
      updateRatioPreview();
    }
  }

  function computeOptimalMines(cols, rows, density) {
    const total = cols * rows;
    const maxSafe = Math.max(1, total - 9);
    return clampInt(Math.round(total * density), 1, maxSafe, 1);
  }

  function syncDensityButtons() {
    document.querySelectorAll('.density-btn').forEach((btn) => {
      const active = Number(btn.dataset.density) === state.density;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  function syncMinesFromDimensions() {
    const cols = clampInt(els.inputCols.value, 4, 30, state.cols);
    const rows = clampInt(els.inputRows.value, 4, 30, state.rows);
    els.inputMines.max = String(Math.max(1, cols * rows - 1));
    els.inputMines.value = String(computeOptimalMines(cols, rows, state.density));
    updateRatioPreview();
  }

  function closeDrawers() {
    els.drawerBackdrop.hidden = true;
    els.galleryPanel.hidden = true;
    els.settingsPanel.hidden = true;
  }

  function updateRatioPreview() {
    const img = getCurrentImage();
    const cols = clampInt(els.inputCols.value, 4, 30, state.cols);
    const rows = clampInt(els.inputRows.value, 4, 30, state.rows);
    const total = cols * rows;
    const mines = clampInt(els.inputMines.value, 1, Math.max(1, total - 1), state.mines);
    const minePct = ((mines / total) * 100).toFixed(1);
    const imgW = img ? img.width : 1;
    const imgH = img ? img.height : 1;
    const imgRatioStr = formatRatio(imgW, imgH);
    const tileRatio = (imgW / cols) / (imgH / rows);
    const tileRatioStr =
      cols === rows ? imgRatioStr : `${tileRatio.toFixed(2)}:1`;

    els.ratioPreview.textContent =
      `이미지 비율 ${imgRatioStr} · ${cols}×${rows} → 타일 비율 ${tileRatioStr} (${tileRatio.toFixed(2)}:1) · 지뢰 ${mines}개 (${minePct}%)`;
  }

  function applySettings() {
    const cols = clampInt(els.inputCols.value, 4, 30, 10);
    const rows = clampInt(els.inputRows.value, 4, 30, 10);
    const maxMines = Math.max(1, cols * rows - 1);
    const mines = clampInt(els.inputMines.value, 1, maxMines, 15);

    state.cols = cols;
    state.rows = rows;
    state.mines = mines;
    saveSettings();
    closeDrawers();
    startNewGame();
  }

  // Board pointer interactions (click, right-click, press-and-hold flag)
  const LONG_PRESS_MS = 320;
  const LONG_PRESS_MOVE_TOLERANCE = 12;
  let longPressTimer = null;
  let longPressTriggered = false;
  let longPressSuppressUntil = 0;
  let pressOrigin = null;
  let holdingCellEl = null;

  function clearLongPress() {
    if (longPressTimer !== null) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    if (holdingCellEl) {
      holdingCellEl.classList.remove('is-holding');
      holdingCellEl = null;
    }
    pressOrigin = null;
  }

  els.boardGrid.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const cellEl = e.target.closest('.cell');
    if (!cellEl) return;

    const idx = Number(cellEl.dataset.index);
    const cell = state.board[idx];
    if (!cell || cell.open || state.status === 'won' || state.status === 'lost') {
      return;
    }

    clearLongPress();
    longPressTriggered = false;
    pressOrigin = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    holdingCellEl = cellEl;
    cellEl.classList.add('is-holding');

    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      longPressTriggered = true;
      longPressSuppressUntil = Date.now() + 600;
      if (holdingCellEl) {
        holdingCellEl.classList.remove('is-holding');
        holdingCellEl = null;
      }
      pressOrigin = null;
      toggleFlag(idx);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(18);
      }
    }, LONG_PRESS_MS);
  });

  els.boardGrid.addEventListener('pointermove', (e) => {
    if (!pressOrigin || e.pointerId !== pressOrigin.pointerId) return;
    if (Math.hypot(e.clientX - pressOrigin.x, e.clientY - pressOrigin.y) > LONG_PRESS_MOVE_TOLERANCE) {
      clearLongPress();
    }
  });

  els.boardGrid.addEventListener('pointerup', clearLongPress);
  els.boardGrid.addEventListener('pointercancel', clearLongPress);
  els.boardGrid.addEventListener('pointerleave', clearLongPress);

  els.boardGrid.addEventListener('click', (e) => {
    if (longPressTriggered || Date.now() < longPressSuppressUntil) {
      longPressTriggered = false;
      return;
    }
    const cellEl = e.target.closest('.cell');
    if (!cellEl) return;
    const idx = Number(cellEl.dataset.index);
    const cell = state.board[idx];
    if (state.flagMode && cell && !cell.open) {
      toggleFlag(idx);
    } else {
      const prevStatus = state.status;
      openCell(idx);
      if (prevStatus !== 'won' && state.status === 'won') {
        e.stopPropagation();
      }
    }
  });

  els.boardGrid.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (longPressTriggered || Date.now() < longPressSuppressUntil) {
      return;
    }
    const cellEl = e.target.closest('.cell');
    if (!cellEl) return;
    toggleFlag(Number(cellEl.dataset.index));
  });

  els.boardStage.addEventListener('click', () => {
    if (state.status === 'won' && state.cleanView) {
      state.cleanView = false;
      els.statusBar.hidden = false;
    }
  });

  // HUD & Drawer controls
  els.modeOpen.addEventListener('click', () => setFlagMode(false));
  els.modeFlag.addEventListener('click', () => setFlagMode(true));
  els.btnRestart.addEventListener('click', startNewGame);
  els.btnStatusRetry.addEventListener('click', startNewGame);
  els.btnNextImage.addEventListener('click', nextImage);
  els.btnCleanView.addEventListener('click', () => {
    state.cleanView = true;
    els.statusBar.hidden = true;
  });

  els.btnQuickUpload.addEventListener('click', () => els.fileInput.click());
  els.btnGallery.addEventListener('click', () => openDrawer(els.galleryPanel));
  if (els.btnPackEditor) {
    els.btnPackEditor.addEventListener('click', () => openPackEditor());
  }
  if (els.btnDrawerPackEditor) {
    els.btnDrawerPackEditor.addEventListener('click', () => {
      closeDrawers();
      openPackEditor();
    });
  }
  els.btnSettings.addEventListener('click', () => openDrawer(els.settingsPanel));
  if (els.boardOptionChip) {
    els.boardOptionChip.addEventListener('click', () => openDrawer(els.settingsPanel));
  }
  els.drawerBackdrop.addEventListener('click', closeDrawers);
  document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
    btn.addEventListener('click', closeDrawers);
  });

  els.btnSound.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    els.btnSound.setAttribute('aria-pressed', String(state.soundEnabled));
    els.btnSound.textContent = state.soundEnabled ? '사운드 켜짐' : '사운드 꺼짐';
  });

  els.uploadZone.addEventListener('click', () => els.fileInput.click());
  els.uploadZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      els.fileInput.click();
    }
  });

  els.fileInput.addEventListener('change', async (e) => {
    await handleFiles(e.target.files);
    e.target.value = '';
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      els.inputCols.value = btn.dataset.cols;
      els.inputRows.value = btn.dataset.rows;
      els.inputMines.value = btn.dataset.mines;
      updateRatioPreview();
    });
  });

  document.querySelectorAll('.density-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.density = Number(btn.dataset.density) || 0.16;
      syncDensityButtons();
      syncMinesFromDimensions();
    });
  });

  [els.inputCols, els.inputRows].forEach((input) => {
    input.addEventListener('input', syncMinesFromDimensions);
    input.addEventListener('change', syncMinesFromDimensions);
  });
  els.inputMines.addEventListener('input', updateRatioPreview);
  els.btnApplySettings.addEventListener('click', applySettings);

  // Global drag-and-drop image upload
  window.addEventListener('dragenter', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
      state.dragDepth += 1;
      els.dropOverlay.hidden = false;
    }
  });

  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes('Files')) {
      e.preventDefault();
    }
  });

  window.addEventListener('dragleave', () => {
    if (state.dragDepth > 0) state.dragDepth -= 1;
    if (state.dragDepth === 0) els.dropOverlay.hidden = true;
  });

  window.addEventListener('drop', async (e) => {
    e.preventDefault();
    state.dragDepth = 0;
    els.dropOverlay.hidden = true;
    if (e.dataTransfer && e.dataTransfer.files) {
      await handleFiles(e.dataTransfer.files);
    }
  });

  // Keyboard shortcuts (explicitly skip links/controls so Tab+Enter on Home link works)
  window.addEventListener('keydown', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest('a, input, button, textarea, select')
    ) {
      return;
    }
    if (event.key === 'Escape') {
      closeDrawers();
      if (state.cleanView) {
        state.cleanView = false;
        els.statusBar.hidden = false;
      }
    } else if (event.key === 'f' || event.key === 'F') {
      setFlagMode(!state.flagMode);
    } else if (event.key === 'r' || event.key === 'R') {
      startNewGame();
    }
  });

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => fitBoard());
    ro.observe(els.stage);
  }
  window.addEventListener('resize', fitBoard);

  startNewGame();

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
        // Keep built-in samples if server is unavailable.
      });
  }
})();
