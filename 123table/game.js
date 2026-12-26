(() => {
  'use strict';

  const GEM_PALETTE = ['ruby', 'sapphire', 'emerald', 'amethyst', 'amber', 'cyan', 'rose'];

  const MODE_LABELS = {
    classic: '오름차순',
    reverse: '내림차순',
    alternating: '컬러 교차',
    shuffle: '셔플',
  };

  const state = {
    size: 5,
    mode: 'classic',
    hideTrace: false,
    soundEnabled: true,
    status: 'ready', // 'ready' | 'playing' | 'finished'
    tiles: [],
    sequence: [],
    stepIndex: 0,
    mistakes: 0,
    startTime: 0,
    elapsedMs: 0,
    rafId: null,
  };

  // DOM References
  const boardEl = document.getElementById('board');
  const modeGroupEl = document.getElementById('mode-group');
  const sizeGroupEl = document.getElementById('size-group');
  const tileCountBadgeEl = document.getElementById('tile-count-badge');
  const soundToggleEl = document.getElementById('sound-toggle');
  const traceToggleEl = document.getElementById('trace-toggle');
  const resetBtnEl = document.getElementById('reset-btn');

  const targetGemEl = document.getElementById('target-gem');
  const targetColorLabelEl = document.getElementById('target-color-label');
  const timerValueEl = document.getElementById('timer-value');
  const progressValueEl = document.getElementById('progress-value');
  const mistakesValueEl = document.getElementById('mistakes-value');
  const bestValueEl = document.getElementById('best-value');

  const resultOverlayEl = document.getElementById('result-overlay');
  const resultRecordBadgeEl = document.getElementById('result-record-badge');
  const resultSummaryEl = document.getElementById('result-summary');
  const resultTimeEl = document.getElementById('result-time');
  const resultMistakesEl = document.getElementById('result-mistakes');
  const resultAccuracyEl = document.getElementById('result-accuracy');
  const resultAvgEl = document.getElementById('result-avg');
  const playAgainBtnEl = document.getElementById('play-again-btn');
  const nextSizeBtnEl = document.getElementById('next-size-btn');
  const closeResultBtnEl = document.getElementById('close-result-btn');

  // Web Audio API Synthesizer
  let audioCtx = null;

  function ensureAudioContext() {
    if (!state.soundEnabled) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playHitSound(progressRatio) {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const baseFreq = 440 + progressRatio * 340;
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.32, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.12);
  }

  function playWrongSound() {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.13);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playVictorySound() {
    const ctx = ensureAudioContext();
    if (!ctx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(start);
      osc.stop(start + 0.34);
    });
  }

  // Utilities
  function shuffleArray(arr) {
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function formatTime(ms) {
    const seconds = ms / 1000;
    return `${seconds.toFixed(2).padStart(5, '0')}s`;
  }

  function getBestRecordKey() {
    const traceSuffix = state.hideTrace ? 'hc' : 'std';
    return `123table_best_${state.mode}_${state.size}_${traceSuffix}`;
  }

  function loadBestRecord() {
    try {
      const raw = localStorage.getItem(getBestRecordKey());
      if (!raw) return null;
      const parsed = Number(raw);
      return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
    } catch {
      return null;
    }
  }

  function saveBestRecord(ms) {
    try {
      localStorage.setItem(getBestRecordKey(), String(Math.round(ms)));
    } catch {
      // Ignore storage quota or private mode errors
    }
  }

  // Puzzle Generation
  function buildPuzzle() {
    const total = state.size * state.size;
    const tiles = [];
    const sequence = [];

    if (state.mode === 'alternating') {
      const redCount = Math.ceil(total / 2);
      const blueCount = Math.floor(total / 2);

      for (let v = 1; v <= redCount; v += 1) {
        tiles.push({
          id: `r-${v}`,
          value: v,
          color: 'red',
          gem: 'ruby',
          cleared: false,
        });
      }
      for (let v = 1; v <= blueCount; v += 1) {
        tiles.push({
          id: `b-${v}`,
          value: v,
          color: 'blue',
          gem: 'sapphire',
          cleared: false,
        });
      }

      for (let v = 1; v <= redCount; v += 1) {
        sequence.push({ value: v, color: 'red', gem: 'ruby' });
        if (v <= blueCount) {
          sequence.push({ value: v, color: 'blue', gem: 'sapphire' });
        }
      }
    } else {
      for (let v = 1; v <= total; v += 1) {
        const gem = GEM_PALETTE[(v - 1) % GEM_PALETTE.length];
        tiles.push({
          id: `n-${v}`,
          value: v,
          color: 'neutral',
          gem,
          cleared: false,
        });
      }

      if (state.mode === 'reverse') {
        for (let v = total; v >= 1; v -= 1) {
          const gem = GEM_PALETTE[(v - 1) % GEM_PALETTE.length];
          sequence.push({ value: v, color: 'neutral', gem });
        }
      } else {
        for (let v = 1; v <= total; v += 1) {
          const gem = GEM_PALETTE[(v - 1) % GEM_PALETTE.length];
          sequence.push({ value: v, color: 'neutral', gem });
        }
      }
    }

    shuffleArray(tiles);
    state.tiles = tiles;
    state.sequence = sequence;
  }

  // Timer Loop
  function stopTimer() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function tickTimer() {
    if (state.status !== 'playing') return;
    state.elapsedMs = performance.now() - state.startTime;
    timerValueEl.textContent = formatTime(state.elapsedMs);
    state.rafId = requestAnimationFrame(tickTimer);
  }

  // Rendering
  function renderBoard(animateShuffle = false) {
    boardEl.dataset.size = String(state.size);
    const fragment = document.createDocumentFragment();

    state.tiles.forEach((tile, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gem-tile';
      if (tile.cleared && !state.hideTrace) {
        btn.classList.add('is-cleared');
      }
      if (animateShuffle && (!tile.cleared || state.hideTrace)) {
        btn.classList.add('is-shuffled');
      }
      btn.dataset.index = String(index);
      btn.dataset.gem = tile.gem;
      btn.setAttribute('role', 'gridcell');

      const colorPrefix =
        tile.color === 'red' ? '빨강 ' : tile.color === 'blue' ? '파랑 ' : '';
      btn.setAttribute('aria-label', `${colorPrefix}${tile.value}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'gem-tile-num';
      numSpan.textContent = String(tile.value);
      btn.appendChild(numSpan);

      fragment.appendChild(btn);
    });

    boardEl.replaceChildren(fragment);
  }

  function updateHud() {
    const total = state.sequence.length;
    progressValueEl.textContent = `${state.stepIndex} / ${total}`;
    mistakesValueEl.textContent = String(state.mistakes);
    tileCountBadgeEl.textContent = `${total}조각`;

    const bestMs = loadBestRecord();
    bestValueEl.textContent = bestMs !== null ? formatTime(bestMs) : '--.--s';

    if (state.stepIndex >= total) {
      targetGemEl.textContent = '완료';
      targetGemEl.dataset.gem = 'emerald';
      targetColorLabelEl.hidden = true;
      return;
    }

    const nextTarget = state.sequence[state.stepIndex];
    targetGemEl.textContent = String(nextTarget.value);
    targetGemEl.dataset.gem = nextTarget.gem;

    if (state.mode === 'alternating') {
      targetColorLabelEl.hidden = false;
      targetColorLabelEl.textContent = nextTarget.color === 'red' ? '빨강' : '파랑';
    } else {
      targetColorLabelEl.hidden = true;
    }
  }

  function startNewGame() {
    stopTimer();
    resultOverlayEl.hidden = true;
    state.status = 'ready';
    state.stepIndex = 0;
    state.mistakes = 0;
    state.startTime = 0;
    state.elapsedMs = 0;
    timerValueEl.textContent = '00.00s';

    buildPuzzle();
    renderBoard(false);
    updateHud();
  }

  function finishGame() {
    stopTimer();
    state.status = 'finished';
    state.elapsedMs = performance.now() - state.startTime;
    timerValueEl.textContent = formatTime(state.elapsedMs);

    const total = state.sequence.length;
    const prevBest = loadBestRecord();
    const isNewRecord = prevBest === null || state.elapsedMs < prevBest;
    if (isNewRecord) {
      saveBestRecord(state.elapsedMs);
    }

    playVictorySound();
    updateHud();

    const totalClicks = total + state.mistakes;
    const accuracy = totalClicks > 0 ? Math.round((total / totalClicks) * 100) : 100;
    const avgSec = state.elapsedMs / 1000 / total;

    resultRecordBadgeEl.hidden = !isNewRecord;
    const traceTag = state.hideTrace ? ' · 흔적 숨김' : '';
    resultSummaryEl.textContent = `${MODE_LABELS[state.mode]} · ${state.size}×${state.size} (${total}조각)${traceTag}`;
    resultTimeEl.textContent = formatTime(state.elapsedMs);
    resultMistakesEl.textContent = `${state.mistakes}회`;
    resultAccuracyEl.textContent = `${accuracy}%`;
    resultAvgEl.textContent = `${avgSec.toFixed(2)}s`;

    nextSizeBtnEl.hidden = state.size >= 10;
    resultOverlayEl.hidden = false;
  }

  function reshuffleRemainingTiles() {
    if (state.hideTrace) {
      shuffleArray(state.tiles);
    } else {
      const remaining = state.tiles.filter((t) => !t.cleared);
      shuffleArray(remaining);
      let rIdx = 0;
      for (let i = 0; i < state.tiles.length; i += 1) {
        if (!state.tiles[i].cleared) {
          state.tiles[i] = remaining[rIdx];
          rIdx += 1;
        }
      }
    }
    renderBoard(true);
  }

  function triggerTileFeedback(tileEl, className, durationMs) {
    tileEl.classList.remove(className);
    // Force reflow so rapid repeated clicks retrigger animation
    void tileEl.offsetWidth;
    tileEl.classList.add(className);
    window.setTimeout(() => {
      tileEl.classList.remove(className);
    }, durationMs);
  }

  // Tile Interaction
  function handleBoardClick(event) {
    const tileEl = event.target instanceof Element ? event.target.closest('.gem-tile') : null;
    if (!tileEl) return;
    if (state.status === 'finished') return;

    const index = Number(tileEl.dataset.index);
    const tile = state.tiles[index];
    if (!tile) return;
    if (!state.hideTrace && tile.cleared) return;

    const target = state.sequence[state.stepIndex];
    if (!target) return;

    const isMatch = tile.value === target.value && tile.color === target.color;

    if (isMatch) {
      if (state.status === 'ready') {
        state.status = 'playing';
        state.startTime = performance.now();
        state.rafId = requestAnimationFrame(tickTimer);
      }

      tile.cleared = true;
      state.stepIndex += 1;

      const total = state.sequence.length;
      playHitSound(state.stepIndex / total);

      if (state.hideTrace) {
        triggerTileFeedback(tileEl, 'is-flash-hit', 190);
      } else {
        tileEl.classList.add('is-cleared');
      }

      if (state.stepIndex >= total) {
        finishGame();
        return;
      }

      if (state.mode === 'shuffle') {
        reshuffleRemainingTiles();
      }

      updateHud();
    } else {
      if (state.status === 'playing') {
        state.mistakes += 1;
        mistakesValueEl.textContent = String(state.mistakes);
      }
      playWrongSound();
      triggerTileFeedback(tileEl, 'is-wrong', 260);
    }
  }

  // Controls Wiring
  function setMode(newMode) {
    if (!MODE_LABELS[newMode] || state.mode === newMode) return;
    state.mode = newMode;
    modeGroupEl.querySelectorAll('.seg-btn').forEach((btn) => {
      const active = btn.dataset.mode === newMode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    startNewGame();
  }

  function setSize(newSize) {
    const sizeNum = Number(newSize);
    if (!Number.isInteger(sizeNum) || sizeNum < 3 || sizeNum > 10 || state.size === sizeNum) {
      return;
    }
    state.size = sizeNum;
    sizeGroupEl.querySelectorAll('.size-btn').forEach((btn) => {
      const active = Number(btn.dataset.size) === sizeNum;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    startNewGame();
  }

  boardEl.addEventListener('click', handleBoardClick);

  modeGroupEl.addEventListener('click', (event) => {
    const btn = event.target instanceof Element ? event.target.closest('.seg-btn') : null;
    if (btn && btn.dataset.mode) {
      setMode(btn.dataset.mode);
    }
  });

  sizeGroupEl.addEventListener('click', (event) => {
    const btn = event.target instanceof Element ? event.target.closest('.size-btn') : null;
    if (btn && btn.dataset.size) {
      setSize(btn.dataset.size);
    }
  });

  soundToggleEl.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    soundToggleEl.classList.toggle('is-active', state.soundEnabled);
    soundToggleEl.setAttribute('aria-pressed', String(state.soundEnabled));
    soundToggleEl.textContent = state.soundEnabled ? '효과음 ON' : '효과음 OFF';
    if (state.soundEnabled) {
      playHitSound(0.5);
    }
  });

  traceToggleEl.addEventListener('click', () => {
    state.hideTrace = !state.hideTrace;
    traceToggleEl.classList.toggle('is-active', state.hideTrace);
    traceToggleEl.setAttribute('aria-pressed', String(state.hideTrace));
    startNewGame();
  });

  resetBtnEl.addEventListener('click', startNewGame);
  playAgainBtnEl.addEventListener('click', startNewGame);

  nextSizeBtnEl.addEventListener('click', () => {
    if (state.size < 10) {
      setSize(state.size + 1);
    }
  });

  closeResultBtnEl.addEventListener('click', () => {
    resultOverlayEl.hidden = true;
  });

  // Global Keyboard Shortcut (respecting links and form controls)
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('a, input, textarea, select')) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      startNewGame();
    } else if (event.key === 'Escape' && !resultOverlayEl.hidden) {
      resultOverlayEl.hidden = true;
    }
  });

  // Initial Start
  startNewGame();
})();
