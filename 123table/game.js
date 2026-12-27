(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PENALTY_PER_MISTAKE_MS = 1000;
  const GEM_PALETTE = ['ruby', 'sapphire', 'emerald', 'amethyst', 'amber', 'cyan', 'rose'];

  const GEM_DEFS = {
    ruby: { top: '#ff8fa3', mid: '#e11d48', bot: '#881337', edge: '#4c0519' },
    sapphire: { top: '#7dd3fc', mid: '#2563eb', bot: '#1e3a8a', edge: '#172554' },
    emerald: { top: '#6ee7b7', mid: '#059669', bot: '#064e3b', edge: '#022c22' },
    amethyst: { top: '#e879f9', mid: '#9333ea', bot: '#4c1d95', edge: '#2e1065' },
    amber: { top: '#fde047', mid: '#d97706', bot: '#78350f', edge: '#451a03' },
    cyan: { top: '#67e8f9', mid: '#0891b2', bot: '#164e63', edge: '#083344' },
    rose: { top: '#f9a8d4', mid: '#db2777', bot: '#831843', edge: '#500724' },
    'mono-light': { top: '#ffffff', mid: '#f1f5f9', bot: '#cbd5e1', edge: '#64748b' },
    'mono-dark': { top: '#333b4f', mid: '#1e2433', bot: '#0f131d', edge: '#020617' },
  };

  const MODE_LABELS = {
    classic: '오름차순',
    reverse: '내림차순',
    alternating: '컬러 교차',
    shuffle: '셔플',
  };

  const OUTLINE_LABELS = {
    square: '정사각',
    circle: '원형',
  };

  const STYLE_LABELS = {
    'gem-grid': '클래식 젬',
    crystal: '컷 크리스탈',
    pebble: '조약돌 젤리',
    orbs: '유리 구슬',
    mono: '흑백 클래식',
    'glass-shard': '유리 조각',
    'glass-orb': '투명 구슬',
  };

  const state = {
    size: 5,
    mode: 'classic',
    outline: 'square', // 'square' | 'circle'
    style: 'gem-grid', // 'gem-grid' | 'crystal' | 'pebble' | 'orbs' | 'mono' | 'glass-shard' | 'glass-orb'
    hideTrace: false,
    soundEnabled: true,
    status: 'ready', // 'ready' | 'playing' | 'finished'
    tiles: [],
    shapes: [], // cached geometry per puzzle so shuffle keeps layout stable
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
  const outlineGroupEl = document.getElementById('outline-group');
  const styleGroupEl = document.getElementById('style-group');
  const sizeGroupEl = document.getElementById('size-group');
  const tileCountBadgeEl = document.getElementById('tile-count-badge');
  const soundToggleEl = document.getElementById('sound-toggle');
  const traceToggleEl = document.getElementById('trace-toggle');
  const resetBtnEl = document.getElementById('reset-btn');

  const controlsPanelEl = document.getElementById('controls-panel');
  const settingsBackdropEl = document.getElementById('settings-backdrop');
  const mobileSettingsBtnEl = document.getElementById('mobile-settings-btn');
  const mobileSummaryBarEl = document.getElementById('mobile-summary-bar');
  const mobileSummaryTextEl = document.getElementById('mobile-summary-text');
  const closeSettingsBtnEl = document.getElementById('close-settings-btn');
  const mobileSoundToggleEl = document.getElementById('mobile-sound-toggle');
  const mobileTraceToggleEl = document.getElementById('mobile-trace-toggle');

  const targetGemEl = document.getElementById('target-gem');
  const targetColorLabelEl = document.getElementById('target-color-label');
  const timerValueEl = document.getElementById('timer-value');
  const progressValueEl = document.getElementById('progress-value');
  const mistakesValueEl = document.getElementById('mistakes-value');
  const penaltyPopEl = document.getElementById('penalty-pop');
  const bestValueEl = document.getElementById('best-value');

  const resultOverlayEl = document.getElementById('result-overlay');
  const resultRecordBadgeEl = document.getElementById('result-record-badge');
  const resultSummaryEl = document.getElementById('result-summary');
  const resultTimeEl = document.getElementById('result-time');
  const resultRawTimeEl = document.getElementById('result-raw-time');
  const resultMistakesEl = document.getElementById('result-mistakes');
  const resultAccuracyEl = document.getElementById('result-accuracy');
  const resultAvgEl = document.getElementById('result-avg');
  const playAgainBtnEl = document.getElementById('play-again-btn');
  const nextSizeBtnEl = document.getElementById('next-size-btn');
  const openRankingFromResultBtnEl = document.getElementById('open-ranking-from-result-btn');
  const closeResultBtnEl = document.getElementById('close-result-btn');

  const rankingBtnEl = document.getElementById('ranking-btn');
  const rankSubmitFormEl = document.getElementById('rank-submit-form');
  const rankNicknameInputEl = document.getElementById('rank-nickname');
  const rankSubmitBtnEl = document.getElementById('rank-submit-btn');
  const rankSubmitStatusEl = document.getElementById('rank-submit-status');

  const rankingOverlayEl = document.getElementById('ranking-overlay');
  const rankingCategoryLabelEl = document.getElementById('ranking-category-label');
  const rankFilterModeEl = document.getElementById('rank-filter-mode');
  const rankFilterOutlineEl = document.getElementById('rank-filter-outline');
  const rankFilterSizeEl = document.getElementById('rank-filter-size');
  const rankFilterTraceEl = document.getElementById('rank-filter-trace');
  const rankingStyleFilterEl = document.getElementById('ranking-style-filter');
  const refreshRankingBtnEl = document.getElementById('refresh-ranking-btn');
  const closeRankingBtnEl = document.getElementById('close-ranking-btn');
  const rankingTbodyEl = document.getElementById('ranking-tbody');
  const rankingStatusEl = document.getElementById('ranking-status');

  let lastRun = null;
  let lastSubmittedId = null;
  const rankingFilter = {
    mode: 'classic',
    outline: 'square',
    size: 5,
    hideTrace: 0,
    style: 'all',
  };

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
    return `123table_best_${state.mode}_${state.outline}_${state.style}_${state.size}_${traceSuffix}`;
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

  // =========================================================================
  // Geometry Generators (Random Non-Concentric Voronoi & Circle Packing)
  // =========================================================================
  function randomPointInOutline(outline, margin) {
    if (outline === 'square') {
      const span = 400 - margin * 2;
      return {
        x: margin + Math.random() * span,
        y: margin + Math.random() * span,
      };
    }
    const maxR = 200 - margin;
    const r = maxR * Math.sqrt(Math.random());
    const theta = Math.random() * Math.PI * 2;
    return {
      x: 200 + r * Math.cos(theta),
      y: 200 + r * Math.sin(theta),
    };
  }

  function sampleBestCandidates(count, outline, margin, candidatesPerPoint = 14) {
    const pts = [];
    for (let i = 0; i < count; i += 1) {
      if (pts.length === 0) {
        pts.push(randomPointInOutline(outline, margin));
        continue;
      }
      let bestPt = null;
      let bestDistSq = -1;
      for (let c = 0; c < candidatesPerPoint; c += 1) {
        const cand = randomPointInOutline(outline, margin);
        let minDistSq = Infinity;
        for (let j = 0; j < pts.length; j += 1) {
          const dx = cand.x - pts[j].x;
          const dy = cand.y - pts[j].y;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDistSq) minDistSq = d2;
        }
        if (minDistSq > bestDistSq) {
          bestDistSq = minDistSq;
          bestPt = cand;
        }
      }
      pts.push(bestPt);
    }
    return pts;
  }

  function getBoundsPolygon(outline) {
    if (outline === 'square') {
      return [
        { x: 18, y: 18 },
        { x: 382, y: 18 },
        { x: 382, y: 382 },
        { x: 18, y: 382 },
      ];
    }
    const pts = [];
    const sides = 64;
    const r = 182;
    for (let i = 0; i < sides; i += 1) {
      const ang = (i / sides) * Math.PI * 2;
      pts.push({ x: 200 + r * Math.cos(ang), y: 200 + r * Math.sin(ang) });
    }
    return pts;
  }

  function polygonCentroid(poly) {
    if (!poly || poly.length === 0) return { x: 200, y: 200 };
    let area = 0;
    let cx = 0;
    let cy = 0;
    for (let i = 0; i < poly.length; i += 1) {
      const p0 = poly[i];
      const p1 = poly[(i + 1) % poly.length];
      const cross = p0.x * p1.y - p1.x * p0.y;
      area += cross;
      cx += (p0.x + p1.x) * cross;
      cy += (p0.y + p1.y) * cross;
    }
    area *= 0.5;
    if (Math.abs(area) < 1e-4) {
      const sx = poly.reduce((acc, p) => acc + p.x, 0) / poly.length;
      const sy = poly.reduce((acc, p) => acc + p.y, 0) / poly.length;
      return { x: sx, y: sy };
    }
    return { x: cx / (6 * area), y: cy / (6 * area) };
  }

  function clipPolygonHalfPlane(poly, mx, my, nx, ny) {
    if (poly.length === 0) return [];
    const out = [];
    for (let i = 0; i < poly.length; i += 1) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      const da = (a.x - mx) * nx + (a.y - my) * ny;
      const db = (b.x - mx) * nx + (b.y - my) * ny;
      const inA = da <= 0;
      const inB = db <= 0;
      if (inA && inB) {
        out.push(b);
      } else if (inA && !inB) {
        const t = da / (da - db);
        out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
      } else if (!inA && inB) {
        const t = da / (da - db);
        out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y) });
        out.push(b);
      }
    }
    return out;
  }

  function computeVoronoiCells(seeds, boundsPoly) {
    return seeds.map((site, idx) => {
      let cell = boundsPoly.slice();
      for (let j = 0; j < seeds.length; j += 1) {
        if (idx === j) continue;
        const other = seeds[j];
        const mx = (site.x + other.x) * 0.5;
        const my = (site.y + other.y) * 0.5;
        const nx = other.x - site.x;
        const ny = other.y - site.y;
        cell = clipPolygonHalfPlane(cell, mx, my, nx, ny);
        if (cell.length < 3) break;
      }
      return cell;
    });
  }

  function generateRandomVoronoi(count, outline) {
    const bounds = getBoundsPolygon(outline);
    const margin = outline === 'square' ? 28 : 26;
    let seeds = sampleBestCandidates(count, outline, margin, 14);
    let cells = computeVoronoiCells(seeds, bounds);

    // 1 damped Lloyd pass (65%) keeps shapes irregular & non-concentric while guaranteeing readable area
    seeds = cells.map((cell, i) => {
      if (cell.length < 3) return seeds[i];
      const c = polygonCentroid(cell);
      return {
        x: seeds[i].x + (c.x - seeds[i].x) * 0.65,
        y: seeds[i].y + (c.y - seeds[i].y) * 0.65,
      };
    });
    cells = computeVoronoiCells(seeds, bounds);

    return cells.map((cell, i) => {
      const poly = cell.length >= 3 ? cell : [
        { x: seeds[i].x - 10, y: seeds[i].y - 10 },
        { x: seeds[i].x + 10, y: seeds[i].y - 10 },
        { x: seeds[i].x + 10, y: seeds[i].y + 10 },
        { x: seeds[i].x - 10, y: seeds[i].y + 10 },
      ];
      return { kind: 'poly', poly };
    });
  }

  function generateRandomOrbs(count, outline) {
    const containerRadius = 176;
    const squareMin = 22;
    const squareMax = 378;
    const area =
      outline === 'circle'
        ? Math.PI * containerRadius * containerRadius
        : (squareMax - squareMin) * (squareMax - squareMin);

    const rBase = Math.sqrt((0.70 * area) / (Math.PI * count));
    const seeds = sampleBestCandidates(count, outline, 22 + rBase, 14);
    const orbs = seeds.map((pt) => ({
      x: pt.x,
      y: pt.y,
      r: rBase * (0.89 + Math.random() * 0.22),
    }));

    const pad = count >= 64 ? 1.8 : 2.8;
    const iterations = 110;

    for (let iter = 0; iter < iterations; iter += 1) {
      // Pairwise repulsion
      for (let i = 0; i < orbs.length; i += 1) {
        for (let j = i + 1; j < orbs.length; j += 1) {
          const a = orbs[i];
          const b = orbs[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r + pad;

          if (dist < 0.001) {
            dx = (Math.random() - 0.5) * 0.2;
            dy = (Math.random() - 0.5) * 0.2;
            dist = Math.hypot(dx, dy) || 0.1;
          }

          if (dist < minDist) {
            const overlap = (minDist - dist) * 0.5;
            const nx = dx / dist;
            const ny = dy / dist;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
          }
        }
      }

      // Clamp inside boundary
      for (let i = 0; i < orbs.length; i += 1) {
        const o = orbs[i];
        if (outline === 'circle') {
          const dx = o.x - 200;
          const dy = o.y - 200;
          const dist = Math.hypot(dx, dy);
          const maxDist = containerRadius - o.r;
          if (dist > maxDist && dist > 0) {
            o.x = 200 + (dx / dist) * maxDist;
            o.y = 200 + (dy / dist) * maxDist;
          }
        } else {
          o.x = Math.max(squareMin + o.r, Math.min(squareMax - o.r, o.x));
          o.y = Math.max(squareMin + o.r, Math.min(squareMax - o.r, o.y));
        }
      }
    }

    // Final safety shrink pass if any pair still touches tightly
    for (let i = 0; i < orbs.length; i += 1) {
      for (let j = i + 1; j < orbs.length; j += 1) {
        const a = orbs[i];
        const b = orbs[j];
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        const minDist = a.r + b.r + 1.5;
        if (dist < minDist) {
          const scale = Math.max(0.78, (dist - 1.5) / (a.r + b.r));
          a.r *= scale;
          b.r *= scale;
        }
      }
    }

    return orbs.map((o) => ({ kind: 'orb', x: o.x, y: o.y, r: o.r }));
  }

  function insetPolygon(poly, px) {
    const c = polygonCentroid(poly);
    return poly.map((p) => {
      const dx = p.x - c.x;
      const dy = p.y - c.y;
      const dist = Math.hypot(dx, dy) || 1;
      const scale = Math.max(0.2, (dist - px) / dist);
      return { x: c.x + dx * scale, y: c.y + dy * scale };
    });
  }

  function scalePolygon(poly, factor) {
    const c = polygonCentroid(poly);
    return poly.map((p) => ({
      x: c.x + (p.x - c.x) * factor,
      y: c.y + (p.y - c.y) * factor,
    }));
  }

  function polyToPointsAttr(poly) {
    return poly.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  }

  function polyToRoundedPath(poly, roundness = 0.36) {
    if (poly.length < 3) return '';
    const n = poly.length;
    const parts = [];
    for (let i = 0; i < n; i += 1) {
      const prev = poly[(i - 1 + n) % n];
      const curr = poly[i];
      const next = poly[(i + 1) % n];
      const startX = curr.x + (prev.x - curr.x) * roundness;
      const startY = curr.y + (prev.y - curr.y) * roundness;
      const endX = curr.x + (next.x - curr.x) * roundness;
      const endY = curr.y + (next.y - curr.y) * roundness;
      if (i === 0) {
        parts.push(`M ${startX.toFixed(1)} ${startY.toFixed(1)}`);
      } else {
        parts.push(`L ${startX.toFixed(1)} ${startY.toFixed(1)}`);
      }
      parts.push(`Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`);
    }
    parts.push('Z');
    return parts.join(' ');
  }

  // =========================================================================
  // Puzzle Generation
  // =========================================================================
  function isSvgBoardMode() {
    if (state.outline === 'circle') return true;
    return (
      state.style === 'crystal' ||
      state.style === 'pebble' ||
      state.style === 'orbs' ||
      state.style === 'glass-shard' ||
      state.style === 'glass-orb'
    );
  }

  function buildPuzzle() {
    const total = state.size * state.size;
    const tiles = [];
    const sequence = [];
    const isMono = state.style === 'mono';

    if (state.mode === 'alternating') {
      const redCount = Math.ceil(total / 2);
      const blueCount = Math.floor(total / 2);
      const gemA = isMono ? 'mono-dark' : 'ruby';
      const gemB = isMono ? 'mono-light' : 'sapphire';

      for (let v = 1; v <= redCount; v += 1) {
        tiles.push({
          id: `a-${v}`,
          value: v,
          color: 'red',
          gem: gemA,
          cleared: false,
        });
      }
      for (let v = 1; v <= blueCount; v += 1) {
        tiles.push({
          id: `b-${v}`,
          value: v,
          color: 'blue',
          gem: gemB,
          cleared: false,
        });
      }

      for (let v = 1; v <= redCount; v += 1) {
        sequence.push({ value: v, color: 'red', gem: gemA });
        if (v <= blueCount) {
          sequence.push({ value: v, color: 'blue', gem: gemB });
        }
      }
    } else {
      for (let v = 1; v <= total; v += 1) {
        const gem = isMono ? 'mono-light' : GEM_PALETTE[(v - 1) % GEM_PALETTE.length];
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
          const gem = isMono ? 'mono-light' : GEM_PALETTE[(v - 1) % GEM_PALETTE.length];
          sequence.push({ value: v, color: 'neutral', gem });
        }
      } else {
        for (let v = 1; v <= total; v += 1) {
          const gem = isMono ? 'mono-light' : GEM_PALETTE[(v - 1) % GEM_PALETTE.length];
          sequence.push({ value: v, color: 'neutral', gem });
        }
      }
    }

    shuffleArray(tiles);
    state.tiles = tiles;
    state.sequence = sequence;

    if (isSvgBoardMode()) {
      const rawShapes =
        state.style === 'orbs' || state.style === 'glass-orb'
          ? generateRandomOrbs(total, state.outline)
          : generateRandomVoronoi(total, state.outline);
      state.shapes = rawShapes.map((shape) => {
        if (shape.kind === 'orb') {
          return { ...shape, cx: shape.x, cy: shape.y };
        }
        const c = polygonCentroid(shape.poly);
        return { ...shape, cx: c.x, cy: c.y };
      });
    } else {
      state.shapes = [];
    }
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

  // =========================================================================
  // Rendering (HTML Grid vs SVG)
  // =========================================================================
  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function buildSvgDefs(svg) {
    const defs = createSvgEl('defs');

    // Optical blur filters for soft cast shadows and glowing caustic spots
    const shadowBlur = createSvgEl('filter', {
      id: 'glass-shadow-blur',
      x: '-30%',
      y: '-30%',
      width: '160%',
      height: '160%',
    });
    shadowBlur.appendChild(createSvgEl('feGaussianBlur', { stdDeviation: '1.2' }));
    defs.appendChild(shadowBlur);

    const causticBlur = createSvgEl('filter', {
      id: 'glass-caustic-blur',
      x: '-40%',
      y: '-40%',
      width: '180%',
      height: '180%',
    });
    causticBlur.appendChild(createSvgEl('feGaussianBlur', { stdDeviation: '1.6' }));
    defs.appendChild(causticBlur);

    // Directional rim stroke so top-left blends with sky and bottom-right shows dark refraction
    const rimStroke = createSvgEl('linearGradient', {
      id: 'glass-rim-stroke',
      x1: '15%',
      y1: '10%',
      x2: '85%',
      y2: '90%',
    });
    rimStroke.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.86' }));
    rimStroke.appendChild(createSvgEl('stop', { offset: '45%', 'stop-color': '#6495cd', 'stop-opacity': '0.42' }));
    rimStroke.appendChild(createSvgEl('stop', { offset: '85%', 'stop-color': '#0f294e', 'stop-opacity': '0.80' }));
    rimStroke.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#7dc3fc', 'stop-opacity': '0.65' }));
    defs.appendChild(rimStroke);

    // Sunlit sky-blue to porcelain-white backdrop for realistic optical glass
    const glassTray = createSvgEl('linearGradient', {
      id: 'glass-tray-bg',
      x1: '15%',
      y1: '0%',
      x2: '85%',
      y2: '100%',
    });
    glassTray.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#9ad0ff' }));
    glassTray.appendChild(createSvgEl('stop', { offset: '48%', 'stop-color': '#d9efff' }));
    glassTray.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#f4faff' }));
    defs.appendChild(glassTray);

    // High-contrast optical cast shadow under glass spheres
    const castShadow = createSvgEl('radialGradient', {
      id: 'glass-cast-shadow',
      cx: '48%',
      cy: '48%',
      r: '52%',
    });
    castShadow.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#0b2244', 'stop-opacity': '0.78' }));
    castShadow.appendChild(createSvgEl('stop', { offset: '68%', 'stop-color': '#133666', 'stop-opacity': '0.60' }));
    castShadow.appendChild(createSvgEl('stop', { offset: '92%', 'stop-color': '#1e4b85', 'stop-opacity': '0.18' }));
    castShadow.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#1e4b85', 'stop-opacity': '0' }));
    defs.appendChild(castShadow);

    // Focused white caustic hotspot inside the shadow
    const causticSpot = createSvgEl('radialGradient', {
      id: 'glass-caustic-spot',
      cx: '50%',
      cy: '50%',
      r: '50%',
    });
    causticSpot.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.98' }));
    causticSpot.appendChild(createSvgEl('stop', { offset: '40%', 'stop-color': '#e0f2fe', 'stop-opacity': '0.68' }));
    causticSpot.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0' }));
    defs.appendChild(causticSpot);

    // Clear optical glass sphere body with ultra-clear center & crisp Fresnel ring
    const clearBody = createSvgEl('radialGradient', {
      id: 'glass-clear-body',
      cx: '34%',
      cy: '28%',
      r: '70%',
    });
    clearBody.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.82' }));
    clearBody.appendChild(createSvgEl('stop', { offset: '38%', 'stop-color': '#e8f6ff', 'stop-opacity': '0.22' }));
    clearBody.appendChild(createSvgEl('stop', { offset: '72%', 'stop-color': '#93c5fd', 'stop-opacity': '0.30' }));
    clearBody.appendChild(createSvgEl('stop', { offset: '90%', 'stop-color': '#14386c', 'stop-opacity': '0.44' }));
    clearBody.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.78' }));
    defs.appendChild(clearBody);

    // High-contrast lower internal total-internal-reflection crescent
    const innerDark = createSvgEl('linearGradient', {
      id: 'glass-inner-dark',
      x1: '0%',
      y1: '0%',
      x2: '0%',
      y2: '100%',
    });
    innerDark.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#0a1e3e', 'stop-opacity': '0.78' }));
    innerDark.appendChild(createSvgEl('stop', { offset: '55%', 'stop-color': '#0e2a54', 'stop-opacity': '0.32' }));
    innerDark.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.90' }));
    defs.appendChild(innerDark);

    // Red/Blue clear tinted glass for alternating mode
    const tintRed = createSvgEl('radialGradient', {
      id: 'glass-tint-red',
      cx: '38%',
      cy: '32%',
      r: '66%',
    });
    tintRed.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#fff1f2', 'stop-opacity': '0.74' }));
    tintRed.appendChild(createSvgEl('stop', { offset: '55%', 'stop-color': '#fb7185', 'stop-opacity': '0.28' }));
    tintRed.appendChild(createSvgEl('stop', { offset: '94%', 'stop-color': '#be123c', 'stop-opacity': '0.44' }));
    tintRed.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.62' }));
    defs.appendChild(tintRed);

    const tintBlue = createSvgEl('radialGradient', {
      id: 'glass-tint-blue',
      cx: '38%',
      cy: '32%',
      r: '66%',
    });
    tintBlue.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#f0f9ff', 'stop-opacity': '0.74' }));
    tintBlue.appendChild(createSvgEl('stop', { offset: '55%', 'stop-color': '#38bdf8', 'stop-opacity': '0.28' }));
    tintBlue.appendChild(createSvgEl('stop', { offset: '94%', 'stop-color': '#1d4ed8', 'stop-opacity': '0.44' }));
    tintBlue.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.62' }));
    defs.appendChild(tintBlue);

    // Lower internal refractive horizon crescent
    const refractedArc = createSvgEl('linearGradient', {
      id: 'glass-refracted-arc',
      x1: '0%',
      y1: '0%',
      x2: '0%',
      y2: '100%',
    });
    refractedArc.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#0f264c', 'stop-opacity': '0.60' }));
    refractedArc.appendChild(createSvgEl('stop', { offset: '50%', 'stop-color': '#93c5fd', 'stop-opacity': '0.25' }));
    refractedArc.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.85' }));
    defs.appendChild(refractedArc);

    // Clear bevelled glass shard
    const shardClear = createSvgEl('linearGradient', {
      id: 'glass-shard-clear',
      x1: '10%',
      y1: '5%',
      x2: '90%',
      y2: '95%',
    });
    shardClear.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.70' }));
    shardClear.appendChild(createSvgEl('stop', { offset: '50%', 'stop-color': '#c4e5ff', 'stop-opacity': '0.24' }));
    shardClear.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#7dc3fc', 'stop-opacity': '0.44' }));
    defs.appendChild(shardClear);

    Object.entries(GEM_DEFS).forEach(([id, g]) => {
      const lin = createSvgEl('linearGradient', {
        id: `grad-${id}`,
        x1: '15%',
        y1: '5%',
        x2: '85%',
        y2: '95%',
      });
      lin.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': g.top }));
      lin.appendChild(createSvgEl('stop', { offset: '55%', 'stop-color': g.mid }));
      lin.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': g.bot }));
      defs.appendChild(lin);

      const rad = createSvgEl('radialGradient', {
        id: `orb-${id}`,
        cx: '34%',
        cy: '30%',
        r: '68%',
      });
      rad.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.9' }));
      rad.appendChild(createSvgEl('stop', { offset: '22%', 'stop-color': g.top }));
      rad.appendChild(createSvgEl('stop', { offset: '68%', 'stop-color': g.mid }));
      rad.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': g.bot }));
      defs.appendChild(rad);

      // Transparent Glass Shard gradient (clear see-through center, tinted prism edges)
      const gShard = createSvgEl('linearGradient', {
        id: `glass-shard-${id}`,
        x1: '10%',
        y1: '5%',
        x2: '90%',
        y2: '95%',
      });
      gShard.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': g.top, 'stop-opacity': '0.32' }));
      gShard.appendChild(createSvgEl('stop', { offset: '50%', 'stop-color': g.mid, 'stop-opacity': '0.10' }));
      gShard.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': g.top, 'stop-opacity': '0.26' }));
      defs.appendChild(gShard);

      // Transparent Fresnel Glass Orb gradient (clear center, luminous rim)
      const gOrb = createSvgEl('radialGradient', {
        id: `glass-orb-${id}`,
        cx: '50%',
        cy: '50%',
        r: '50%',
      });
      gOrb.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.04' }));
      gOrb.appendChild(createSvgEl('stop', { offset: '56%', 'stop-color': g.mid, 'stop-opacity': '0.08' }));
      gOrb.appendChild(createSvgEl('stop', { offset: '86%', 'stop-color': g.top, 'stop-opacity': '0.42' }));
      gOrb.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0.72' }));
      defs.appendChild(gOrb);

      // Refracted internal caustic glow
      const gCaustic = createSvgEl('radialGradient', {
        id: `glass-caustic-${id}`,
        cx: '50%',
        cy: '50%',
        r: '50%',
      });
      gCaustic.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': g.top, 'stop-opacity': '0.52' }));
      gCaustic.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': g.top, 'stop-opacity': '0' }));
      defs.appendChild(gCaustic);
    });

    const gloss = createSvgEl('linearGradient', {
      id: 'svg-gloss',
      x1: '0%',
      y1: '0%',
      x2: '0%',
      y2: '100%',
    });
    gloss.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.46' }));
    gloss.appendChild(createSvgEl('stop', { offset: '65%', 'stop-color': '#ffffff', 'stop-opacity': '0.06' }));
    gloss.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0' }));
    defs.appendChild(gloss);

    const glassSheen = createSvgEl('linearGradient', {
      id: 'glass-sheen',
      x1: '0%',
      y1: '0%',
      x2: '100%',
      y2: '100%',
    });
    glassSheen.appendChild(createSvgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.48' }));
    glassSheen.appendChild(createSvgEl('stop', { offset: '55%', 'stop-color': '#ffffff', 'stop-opacity': '0.06' }));
    glassSheen.appendChild(createSvgEl('stop', { offset: '100%', 'stop-color': '#ffffff', 'stop-opacity': '0' }));
    defs.appendChild(glassSheen);

    svg.appendChild(defs);
  }

  function renderHtmlGridBoard(animateShuffle) {
    boardEl.classList.remove('is-svg-mode');
    boardEl.dataset.size = String(state.size);
    boardEl.dataset.style = state.style;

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
      btn.dataset.tileId = tile.id;
      btn.dataset.gem = tile.gem;
      btn.setAttribute('role', 'gridcell');

      const colorPrefix = getAriaColorPrefix(tile.color);
      btn.setAttribute('aria-label', `${colorPrefix}${tile.value}`);

      const numSpan = document.createElement('span');
      numSpan.className = 'gem-tile-num';
      numSpan.textContent = String(tile.value);
      btn.appendChild(numSpan);

      fragment.appendChild(btn);
    });

    boardEl.replaceChildren(fragment);
  }

  function getSvgFontSize() {
    if (state.size <= 3) return 28;
    if (state.size === 4) return 23;
    if (state.size === 5) return 19;
    if (state.size === 6) return 16;
    if (state.size === 7) return 14;
    if (state.size === 8) return 12.5;
    if (state.size === 9) return 11.2;
    return 10.2;
  }

  function buildSvgPieceContent(g, tile, shape, baseFont) {
    const gemDef = GEM_DEFS[tile.gem] || GEM_DEFS.ruby;
    let cx = shape.cx;
    let cy = shape.cy;
    let fontSize = baseFont;
    const nodes = [];

    if (shape.kind === 'orb') {
      cx = shape.x;
      cy = shape.y;
      fontSize = Math.max(9.5, Math.min(baseFont * 1.05, shape.r * 0.92));

      if (state.style === 'glass-orb') {
        const r = shape.r;
        const bodyFill =
          state.mode === 'alternating'
            ? tile.color === 'red'
              ? 'url(#glass-tint-red)'
              : 'url(#glass-tint-blue)'
            : 'url(#glass-clear-body)';

        // 1. Bold angled cast shadow with soft blur
        nodes.push(
          createSvgEl('ellipse', {
            cx: (cx + r * 0.36).toFixed(1),
            cy: (cy + r * 0.42).toFixed(1),
            rx: (r * 0.88).toFixed(1),
            ry: (r * 0.54).toFixed(1),
            fill: 'url(#glass-cast-shadow)',
            filter: 'url(#glass-shadow-blur)',
            'pointer-events': 'none',
          }),
        );
        // 2. Blazing white caustic focal spot inside the shadow
        nodes.push(
          createSvgEl('ellipse', {
            cx: (cx + r * 0.30).toFixed(1),
            cy: (cy + r * 0.52).toFixed(1),
            rx: (r * 0.36).toFixed(1),
            ry: (r * 0.19).toFixed(1),
            fill: 'url(#glass-caustic-spot)',
            filter: 'url(#glass-caustic-blur)',
            'pointer-events': 'none',
          }),
        );
        nodes.push(
          createSvgEl('ellipse', {
            cx: (cx + r * 0.30).toFixed(1),
            cy: (cy + r * 0.52).toFixed(1),
            rx: (r * 0.16).toFixed(1),
            ry: (r * 0.09).toFixed(1),
            fill: '#ffffff',
            opacity: '0.95',
            'pointer-events': 'none',
          }),
        );
        // 3. Main clear glass sphere with directional rim stroke
        nodes.push(
          createSvgEl('circle', {
            cx: cx.toFixed(1),
            cy: cy.toFixed(1),
            r: r.toFixed(1),
            fill: bodyFill,
            stroke: 'url(#glass-rim-stroke)',
            'stroke-width': 1.25,
          }),
        );
        // 4. Crisp lower internal refraction crescent + luminous sky-bounce arc
        const x1 = (cx - r * 0.80).toFixed(1);
        const y1 = (cy + r * 0.32).toFixed(1);
        const x2 = (cx + r * 0.80).toFixed(1);
        const y2 = (cy + r * 0.32).toFixed(1);
        nodes.push(
          createSvgEl('path', {
            d: `M ${x1} ${y1} Q ${cx.toFixed(1)} ${(cy + r * 0.68).toFixed(1)} ${x2} ${y2} A ${(r * 0.88).toFixed(1)} ${(r * 0.88).toFixed(1)} 0 0 1 ${x1} ${y1} Z`,
            fill: 'url(#glass-inner-dark)',
            opacity: '0.88',
            'pointer-events': 'none',
          }),
        );
        nodes.push(
          createSvgEl('path', {
            d: `M ${(cx - r * 0.55).toFixed(1)} ${(cy + r * 0.68).toFixed(1)} A ${(r * 0.88).toFixed(1)} ${(r * 0.88).toFixed(1)} 0 0 0 ${(cx + r * 0.55).toFixed(1)} ${(cy + r * 0.68).toFixed(1)}`,
            fill: 'none',
            stroke: 'rgba(255, 255, 255, 0.88)',
            'stroke-width': Math.max(0.9, r * 0.05).toFixed(1),
            'stroke-linecap': 'round',
            'pointer-events': 'none',
          }),
        );
        // 5. Studio softbox specular glint + tiny secondary dot
        const specX = (cx - r * 0.32).toFixed(1);
        const specY = (cy - r * 0.34).toFixed(1);
        nodes.push(
          createSvgEl('ellipse', {
            cx: specX,
            cy: specY,
            rx: Math.max(2.2, r * 0.20).toFixed(1),
            ry: Math.max(1.2, r * 0.11).toFixed(1),
            transform: `rotate(-35 ${specX} ${specY})`,
            fill: '#ffffff',
            opacity: '0.94',
            'pointer-events': 'none',
          }),
        );
        nodes.push(
          createSvgEl('circle', {
            cx: (cx - r * 0.14).toFixed(1),
            cy: (cy - r * 0.48).toFixed(1),
            r: Math.max(1.1, r * 0.065).toFixed(1),
            fill: '#ffffff',
            opacity: '0.85',
            'pointer-events': 'none',
          }),
        );
      } else {
        nodes.push(
          createSvgEl('circle', {
            cx: cx.toFixed(1),
            cy: (cy + 2.5).toFixed(1),
            r: shape.r.toFixed(1),
            fill: gemDef.edge,
          }),
        );
        nodes.push(
          createSvgEl('circle', {
            cx: cx.toFixed(1),
            cy: cy.toFixed(1),
            r: shape.r.toFixed(1),
            fill: `url(#orb-${tile.gem})`,
            stroke: 'rgba(255, 255, 255, 0.45)',
            'stroke-width': 1.2,
          }),
        );
        nodes.push(
          createSvgEl('ellipse', {
            cx: (cx - shape.r * 0.22).toFixed(1),
            cy: (cy - shape.r * 0.34).toFixed(1),
            rx: (shape.r * 0.42).toFixed(1),
            ry: (shape.r * 0.22).toFixed(1),
            fill: 'rgba(255, 255, 255, 0.46)',
            'pointer-events': 'none',
          }),
        );
      }
    } else {
      const poly = shape.poly;
      const insetPx = state.size >= 8 ? 1.4 : 2.1;

      if (state.style === 'glass-shard') {
        const inset = insetPolygon(poly, insetPx);
        const shadow = inset.map((p) => ({ x: p.x + 3, y: p.y + 4 }));
        const innerRim = scalePolygon(inset, 0.88);
        const c = polygonCentroid(inset);
        cx = c.x;
        cy = c.y;

        const shardFill =
          state.mode === 'alternating'
            ? tile.color === 'red'
              ? 'url(#glass-tint-red)'
              : 'url(#glass-tint-blue)'
            : 'url(#glass-shard-clear)';

        nodes.push(
          createSvgEl('polygon', {
            points: polyToPointsAttr(shadow),
            fill: 'rgba(11, 34, 68, 0.36)',
            filter: 'url(#glass-shadow-blur)',
            'pointer-events': 'none',
          }),
        );
        nodes.push(
          createSvgEl('polygon', {
            points: polyToPointsAttr(inset),
            fill: shardFill,
            stroke: 'url(#glass-rim-stroke)',
            'stroke-width': state.size >= 8 ? 1 : 1.35,
            'stroke-linejoin': 'round',
          }),
        );
        if (inset.length >= 3) {
          const facet = [inset[0], inset[1], inset[Math.floor(inset.length / 2)]];
          nodes.push(
            createSvgEl('polygon', {
              points: polyToPointsAttr(facet),
              fill: 'url(#glass-sheen)',
              'pointer-events': 'none',
            }),
          );
        }
        nodes.push(
          createSvgEl('polygon', {
            points: polyToPointsAttr(innerRim),
            fill: 'none',
            stroke: 'rgba(255, 255, 255, 0.88)',
            'stroke-width': 1,
            'pointer-events': 'none',
          }),
        );
      } else if (state.style === 'pebble') {
        const pebble = scalePolygon(poly, state.size >= 8 ? 0.91 : 0.88);
        const shadow = pebble.map((p) => ({ x: p.x, y: p.y + 3 }));
        const shine = scalePolygon(pebble, 0.72).map((p) => ({ x: p.x, y: p.y - 2 }));
        const c = polygonCentroid(pebble);
        cx = c.x;
        cy = c.y;

        nodes.push(
          createSvgEl('path', {
            d: polyToRoundedPath(shadow, 0.36),
            fill: gemDef.edge,
            'pointer-events': 'none',
          }),
        );
        nodes.push(
          createSvgEl('path', {
            d: polyToRoundedPath(pebble, 0.36),
            fill: `url(#grad-${tile.gem})`,
            stroke: 'rgba(255, 255, 255, 0.45)',
            'stroke-width': 1.2,
          }),
        );
        nodes.push(
          createSvgEl('path', {
            d: polyToRoundedPath(shine, 0.36),
            fill: 'url(#svg-gloss)',
            'pointer-events': 'none',
          }),
        );
      } else {
        const inset = insetPolygon(poly, insetPx);
        const c = polygonCentroid(inset);
        cx = c.x;
        cy = c.y;

        nodes.push(
          createSvgEl('polygon', {
            points: polyToPointsAttr(inset),
            fill: `url(#grad-${tile.gem})`,
            stroke:
              tile.gem === 'mono-light'
                ? '#94a3b8'
                : 'rgba(255, 255, 255, 0.5)',
            'stroke-width': state.size >= 8 ? 1 : 1.35,
            'stroke-linejoin': state.style === 'crystal' ? 'miter' : 'round',
          }),
        );

        if (state.style === 'crystal' && inset.length >= 3) {
          const facet = [inset[0], inset[1], inset[Math.floor(inset.length / 2)]];
          nodes.push(
            createSvgEl('polygon', {
              points: polyToPointsAttr(facet),
              fill: 'rgba(255, 255, 255, 0.22)',
              'pointer-events': 'none',
            }),
          );
        } else if (state.style !== 'mono') {
          const innerShine = scalePolygon(inset, 0.8);
          nodes.push(
            createSvgEl('polygon', {
              points: polyToPointsAttr(innerShine),
              fill: 'url(#svg-gloss)',
              'pointer-events': 'none',
            }),
          );
        }
      }
    }

    const isGlassStyle = state.style === 'glass-shard' || state.style === 'glass-orb';
    const labelClass = isGlassStyle
      ? state.mode === 'alternating'
        ? tile.color === 'red'
          ? 'svg-piece-label is-glass-red'
          : 'svg-piece-label is-glass-blue'
        : 'svg-piece-label is-glass-ink'
      : tile.gem === 'mono-light'
        ? 'svg-piece-label is-mono-light'
        : tile.gem === 'mono-dark'
          ? 'svg-piece-label is-mono-dark'
          : 'svg-piece-label';

    const textEl = createSvgEl('text', {
      x: cx.toFixed(1),
      y: cy.toFixed(1),
      class: labelClass,
      'font-size': fontSize.toFixed(1),
    });
    textEl.textContent = String(tile.value);
    nodes.push(textEl);

    g.replaceChildren(...nodes);
  }

  function renderSvgBoard(animateShuffle) {
    boardEl.classList.add('is-svg-mode');
    boardEl.dataset.size = String(state.size);
    boardEl.dataset.style = state.style;

    const svg = createSvgEl('svg', {
      class: 'svg-board',
      viewBox: '0 0 400 400',
      role: 'grid',
      'aria-label': '슐테 테이블 보드',
    });

    buildSvgDefs(svg);

    const isGlassStyle = state.style === 'glass-shard' || state.style === 'glass-orb';
    const frameFill = isGlassStyle ? 'url(#glass-tray-bg)' : '#080c19';
    const frameStroke =
      state.style === 'mono'
        ? 'rgba(203, 213, 225, 0.4)'
        : isGlassStyle
          ? 'rgba(59, 130, 246, 0.42)'
          : 'rgba(234, 179, 8, 0.5)';

    if (state.outline === 'square') {
      svg.appendChild(
        createSvgEl('rect', {
          x: 10,
          y: 10,
          width: 380,
          height: 380,
          rx: 20,
          fill: frameFill,
          stroke: frameStroke,
          'stroke-width': 3,
        }),
      );
    } else {
      svg.appendChild(
        createSvgEl('circle', {
          cx: 200,
          cy: 200,
          r: 190,
          fill: frameFill,
          stroke: frameStroke,
          'stroke-width': 3,
        }),
      );
    }

    const baseFont = getSvgFontSize();

    state.tiles.forEach((tile, index) => {
      const shape = state.shapes[index];
      if (!shape) return;

      const g = createSvgEl('g', {
        class: 'svg-piece',
        tabindex: '0',
        role: 'gridcell',
        'data-index': index,
        'data-tile-id': tile.id,
        'aria-label': `${getAriaColorPrefix(tile.color)}${tile.value}`,
      });

      if (tile.cleared && !state.hideTrace) {
        g.classList.add('is-cleared');
      }
      if (animateShuffle && (!tile.cleared || state.hideTrace)) {
        g.classList.add('is-shuffled');
      }

      buildSvgPieceContent(g, tile, shape, baseFont);
      svg.appendChild(g);
    });

    boardEl.replaceChildren(svg);
  }

  function renderBoard(animateShuffle = false) {
    if (isSvgBoardMode()) {
      renderSvgBoard(animateShuffle);
    } else {
      renderHtmlGridBoard(animateShuffle);
    }
  }

  function getAriaColorPrefix(color) {
    if (color === 'red') {
      return state.style === 'mono' ? '검정 ' : '빨강 ';
    }
    if (color === 'blue') {
      return state.style === 'mono' ? '흰색 ' : '파랑 ';
    }
    return '';
  }

  function updateMistakesDisplay() {
    mistakesValueEl.textContent =
      state.mistakes > 0 ? `${state.mistakes} (+${state.mistakes}s)` : '0';
  }

  function updateHud() {
    const total = state.sequence.length;
    progressValueEl.textContent = `${state.stepIndex} / ${total}`;
    updateMistakesDisplay();
    tileCountBadgeEl.textContent = `${total}조각`;

    const bestMs = loadBestRecord();
    bestValueEl.textContent = bestMs !== null ? formatTime(bestMs) : '--.--s';

    if (state.stepIndex >= total) {
      targetGemEl.textContent = '완료';
      targetGemEl.dataset.gem = state.style === 'mono' ? 'mono-dark' : 'emerald';
      targetColorLabelEl.hidden = true;
      return;
    }

    const nextTarget = state.sequence[state.stepIndex];
    targetGemEl.textContent = String(nextTarget.value);
    targetGemEl.dataset.gem = nextTarget.gem;

    if (state.mode === 'alternating') {
      targetColorLabelEl.hidden = false;
      if (state.style === 'mono') {
        targetColorLabelEl.textContent = nextTarget.color === 'red' ? '검정' : '흰색';
      } else {
        targetColorLabelEl.textContent = nextTarget.color === 'red' ? '빨강' : '파랑';
      }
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
    const penaltyMs = state.mistakes * PENALTY_PER_MISTAKE_MS;
    const finalScoreMs = state.elapsedMs + penaltyMs;
    const prevBest = loadBestRecord();
    const isNewRecord = prevBest === null || finalScoreMs < prevBest;
    if (isNewRecord) {
      saveBestRecord(finalScoreMs);
    }

    playVictorySound();
    updateHud();

    const totalClicks = total + state.mistakes;
    const accuracy = totalClicks > 0 ? Math.round((total / totalClicks) * 100) : 100;
    const avgSec = state.elapsedMs / 1000 / total;

    resultRecordBadgeEl.hidden = !isNewRecord;
    const traceTag = state.hideTrace ? ' · 흔적 숨김' : '';
    resultSummaryEl.textContent = `${MODE_LABELS[state.mode]} · ${OUTLINE_LABELS[state.outline]} · ${STYLE_LABELS[state.style]} · ${state.size}×${state.size}${traceTag}`;
    resultTimeEl.textContent = formatTime(finalScoreMs);
    resultRawTimeEl.textContent = formatTime(state.elapsedMs);
    resultMistakesEl.textContent =
      state.mistakes > 0 ? `${state.mistakes}회 (+${state.mistakes}.00s)` : '0회 (무실수!)';
    resultAccuracyEl.textContent = `${accuracy}%`;
    resultAvgEl.textContent = `${avgSec.toFixed(2)}s`;

    nextSizeBtnEl.hidden = state.size >= 10;

    lastRun = {
      rawMs: Math.round(state.elapsedMs),
      finalMs: Math.round(finalScoreMs),
      mistakes: state.mistakes,
      mode: state.mode,
      outline: state.outline,
      style: state.style,
      size: state.size,
      hideTrace: state.hideTrace ? 1 : 0,
      submitted: false,
    };
    lastSubmittedId = null;
    if (rankSubmitBtnEl) {
      rankSubmitBtnEl.disabled = false;
      rankSubmitBtnEl.textContent = '랭킹 등록';
    }
    if (rankSubmitStatusEl) {
      rankSubmitStatusEl.textContent = '';
      rankSubmitStatusEl.className = 'rank-submit-status';
    }
    try {
      const savedNick = localStorage.getItem('123table_nickname');
      if (savedNick && rankNicknameInputEl && !rankNicknameInputEl.value) {
        rankNicknameInputEl.value = savedNick;
      }
    } catch {
      // Ignore storage errors
    }

    resultOverlayEl.hidden = false;
  }

  function shuffleTilesOrder() {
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
  }

  function reshuffleRemainingTiles() {
    if (!isSvgBoardMode()) {
      // HTML Grid: Smooth FLIP sliding on existing DOM nodes (zero flicker)
      const firstRects = new Map();
      const nodeByTileId = new Map();
      boardEl.querySelectorAll('.gem-tile').forEach((btn) => {
        const id = btn.dataset.tileId;
        if (id) {
          firstRects.set(id, btn.getBoundingClientRect());
          nodeByTileId.set(id, btn);
        }
      });

      shuffleTilesOrder();

      state.tiles.forEach((tile, index) => {
        const btn = nodeByTileId.get(tile.id);
        if (!btn) return;
        btn.dataset.index = String(index);
        btn.classList.toggle('is-cleared', tile.cleared && !state.hideTrace);
        boardEl.appendChild(btn);
      });

      state.tiles.forEach((tile) => {
        const btn = nodeByTileId.get(tile.id);
        const first = firstRects.get(tile.id);
        if (!btn || !first) return;
        const last = btn.getBoundingClientRect();
        const dx = first.left - last.left;
        const dy = first.top - last.top;
        if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
          btn.animate(
            [
              { transform: `translate(${dx}px, ${dy}px)` },
              { transform: 'translate(0px, 0px)' },
            ],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
      });
      return;
    }

    // SVG Mode: Update existing <g> slots in place (zero outer SVG flicker)
    const oldCenterByTileId = new Map();
    state.tiles.forEach((tile, index) => {
      const shape = state.shapes[index];
      if (shape) {
        oldCenterByTileId.set(tile.id, { x: shape.cx, y: shape.cy });
      }
    });

    shuffleTilesOrder();

    const pieces = boardEl.querySelectorAll('.svg-piece');
    if (pieces.length !== state.tiles.length) {
      renderSvgBoard(true);
      return;
    }

    const baseFont = getSvgFontSize();
    const isOrbs = state.style === 'orbs' || state.style === 'glass-orb';

    state.tiles.forEach((tile, index) => {
      const g = pieces[index];
      const shape = state.shapes[index];
      if (!g || !shape) return;

      g.setAttribute('data-index', String(index));
      g.setAttribute('data-tile-id', tile.id);
      g.setAttribute('aria-label', `${getAriaColorPrefix(tile.color)}${tile.value}`);
      g.classList.toggle('is-cleared', tile.cleared && !state.hideTrace);

      buildSvgPieceContent(g, tile, shape, baseFont);

      const prev = oldCenterByTileId.get(tile.id);
      if (!prev) return;
      const dx = prev.x - shape.cx;
      const dy = prev.y - shape.cy;
      if (Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5) return;

      if (isOrbs) {
        g.animate(
          [
            { transform: `translate(${dx}px, ${dy}px)` },
            { transform: 'translate(0px, 0px)' },
          ],
          { duration: 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
        );
      } else {
        // Method A for irregular polygons: animate the number flying to its new cell
        const label = g.querySelector('.svg-piece-label');
        if (label) {
          label.animate(
            [
              { transform: `translate(${dx}px, ${dy}px) scale(1.18)`, opacity: 0.85 },
              { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
            ],
            { duration: 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
          );
        }
      }
    });
  }

  function triggerTileFeedback(el, className, durationMs) {
    el.classList.remove(className);
    void el.getBoundingClientRect();
    el.classList.add(className);
    window.setTimeout(() => {
      el.classList.remove(className);
    }, durationMs);
  }

  // Tile / SVG Piece Interaction
  function activatePiece(pieceEl) {
    if (state.status === 'finished') return;

    const index = Number(pieceEl.dataset.index);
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
        triggerTileFeedback(pieceEl, 'is-flash-hit', 190);
      } else {
        pieceEl.classList.add('is-cleared');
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
        updateMistakesDisplay();
        if (penaltyPopEl) {
          triggerTileFeedback(penaltyPopEl, 'is-popping', 650);
        }
      }
      playWrongSound();
      triggerTileFeedback(pieceEl, 'is-wrong', 260);
    }
  }

  function handleBoardClick(event) {
    const pieceEl =
      event.target instanceof Element
        ? event.target.closest('.gem-tile, .svg-piece')
        : null;
    if (pieceEl) {
      activatePiece(pieceEl);
    }
  }

  function handleBoardKeyDown(event) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const svgPiece =
      event.target instanceof Element ? event.target.closest('.svg-piece') : null;
    if (svgPiece) {
      event.preventDefault();
      activatePiece(svgPiece);
    }
  }

  // Settings Persistence
  const PREFS_KEY = '123table_prefs';

  function savePreferences() {
    try {
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          mode: state.mode,
          outline: state.outline,
          style: state.style,
          size: state.size,
          hideTrace: state.hideTrace,
          soundEnabled: state.soundEnabled,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (MODE_LABELS[p.mode]) state.mode = p.mode;
        if (OUTLINE_LABELS[p.outline]) state.outline = p.outline;
        if (STYLE_LABELS[p.style]) state.style = p.style;
        const sizeNum = Number(p.size);
        if (Number.isInteger(sizeNum) && sizeNum >= 3 && sizeNum <= 10) {
          state.size = sizeNum;
        }
        if (typeof p.hideTrace === 'boolean') state.hideTrace = p.hideTrace;
        if (typeof p.soundEnabled === 'boolean') state.soundEnabled = p.soundEnabled;
      }
    } catch {
      // Ignore storage errors
    }
  }

  function syncControlButtons() {
    modeGroupEl.querySelectorAll('.seg-btn').forEach((btn) => {
      const active = btn.dataset.mode === state.mode;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    outlineGroupEl.querySelectorAll('.seg-btn').forEach((btn) => {
      const active = btn.dataset.outline === state.outline;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    styleGroupEl.querySelectorAll('.style-btn').forEach((btn) => {
      const active = btn.dataset.style === state.style;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    sizeGroupEl.querySelectorAll('.size-btn').forEach((btn) => {
      const active = Number(btn.dataset.size) === state.size;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    traceToggleEl.classList.toggle('is-active', state.hideTrace);
    traceToggleEl.setAttribute('aria-pressed', String(state.hideTrace));
    soundToggleEl.classList.toggle('is-active', state.soundEnabled);
    soundToggleEl.setAttribute('aria-pressed', String(state.soundEnabled));
    soundToggleEl.textContent = state.soundEnabled ? '효과음 ON' : '효과음 OFF';

    if (mobileTraceToggleEl) {
      mobileTraceToggleEl.classList.toggle('is-active', state.hideTrace);
      mobileTraceToggleEl.setAttribute('aria-pressed', String(state.hideTrace));
    }
    if (mobileSoundToggleEl) {
      mobileSoundToggleEl.classList.toggle('is-active', state.soundEnabled);
      mobileSoundToggleEl.setAttribute('aria-pressed', String(state.soundEnabled));
      mobileSoundToggleEl.textContent = state.soundEnabled ? '효과음 ON' : '효과음 OFF';
    }
    updateMobileSummary();
  }

  function updateMobileSummary() {
    if (!mobileSummaryTextEl) return;
    const traceTag = state.hideTrace ? ' · 흔적숨김' : '';
    mobileSummaryTextEl.textContent = `${MODE_LABELS[state.mode]} · ${OUTLINE_LABELS[state.outline]} · ${state.size}×${state.size} · ${STYLE_LABELS[state.style]}${traceTag}`;
  }

  function openSettingsSheet() {
    if (!controlsPanelEl) return;
    controlsPanelEl.classList.add('is-sheet-open');
    if (settingsBackdropEl) settingsBackdropEl.hidden = false;
    mobileSettingsBtnEl?.setAttribute('aria-expanded', 'true');
    mobileSummaryBarEl?.setAttribute('aria-expanded', 'true');
  }

  function closeSettingsSheet() {
    if (!controlsPanelEl) return;
    controlsPanelEl.classList.remove('is-sheet-open');
    if (settingsBackdropEl) settingsBackdropEl.hidden = true;
    mobileSettingsBtnEl?.setAttribute('aria-expanded', 'false');
    mobileSummaryBarEl?.setAttribute('aria-expanded', 'false');
  }

  // Controls Wiring
  function setMode(newMode) {
    if (!MODE_LABELS[newMode] || state.mode === newMode) return;
    state.mode = newMode;
    syncControlButtons();
    savePreferences();
    startNewGame();
  }

  function setOutline(newOutline) {
    if (!OUTLINE_LABELS[newOutline] || state.outline === newOutline) return;
    state.outline = newOutline;
    syncControlButtons();
    savePreferences();
    startNewGame();
  }

  function setStyle(newStyle) {
    if (!STYLE_LABELS[newStyle] || state.style === newStyle) return;
    state.style = newStyle;
    syncControlButtons();
    savePreferences();
    startNewGame();
  }

  function setSize(newSize) {
    const sizeNum = Number(newSize);
    if (!Number.isInteger(sizeNum) || sizeNum < 3 || sizeNum > 10 || state.size === sizeNum) {
      return;
    }
    state.size = sizeNum;
    syncControlButtons();
    savePreferences();
    startNewGame();
  }

  boardEl.addEventListener('click', handleBoardClick);
  boardEl.addEventListener('keydown', handleBoardKeyDown);

  modeGroupEl.addEventListener('click', (event) => {
    const btn = event.target instanceof Element ? event.target.closest('.seg-btn') : null;
    if (btn && btn.dataset.mode) setMode(btn.dataset.mode);
  });

  outlineGroupEl.addEventListener('click', (event) => {
    const btn = event.target instanceof Element ? event.target.closest('.seg-btn') : null;
    if (btn && btn.dataset.outline) setOutline(btn.dataset.outline);
  });

  styleGroupEl.addEventListener('click', (event) => {
    const btn = event.target instanceof Element ? event.target.closest('.style-btn') : null;
    if (btn && btn.dataset.style) setStyle(btn.dataset.style);
  });

  sizeGroupEl.addEventListener('click', (event) => {
    const btn = event.target instanceof Element ? event.target.closest('.size-btn') : null;
    if (btn && btn.dataset.size) setSize(btn.dataset.size);
  });

  function toggleSound() {
    state.soundEnabled = !state.soundEnabled;
    syncControlButtons();
    savePreferences();
    if (state.soundEnabled) {
      playHitSound(0.5);
    }
  }

  function toggleHideTrace() {
    state.hideTrace = !state.hideTrace;
    syncControlButtons();
    savePreferences();
    startNewGame();
  }

  soundToggleEl.addEventListener('click', toggleSound);
  traceToggleEl.addEventListener('click', toggleHideTrace);
  mobileSoundToggleEl?.addEventListener('click', toggleSound);
  mobileTraceToggleEl?.addEventListener('click', toggleHideTrace);

  mobileSettingsBtnEl?.addEventListener('click', openSettingsSheet);
  mobileSummaryBarEl?.addEventListener('click', openSettingsSheet);
  closeSettingsBtnEl?.addEventListener('click', closeSettingsSheet);
  settingsBackdropEl?.addEventListener('click', closeSettingsSheet);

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

  // =========================================================================
  // Online Ranking (Cloudflare Pages Functions + D1)
  // =========================================================================
  function formatRankDate(isoStr) {
    if (!isoStr) return '-';
    const normalized = isoStr.includes('T') ? isoStr : `${isoStr.replace(' ', 'T')}Z`;
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return isoStr.slice(0, 10);
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${mm}.${dd}`;
  }

  function updateRankingCategoryLabel() {
    if (!rankingCategoryLabelEl) return;
    const traceTag = rankingFilter.hideTrace ? ' · 흔적 숨김' : '';
    rankingCategoryLabelEl.textContent = `${MODE_LABELS[rankingFilter.mode]} · ${OUTLINE_LABELS[rankingFilter.outline]} · ${rankingFilter.size}×${rankingFilter.size}${traceTag}`;
  }

  function syncRankingFilterControls() {
    if (rankFilterModeEl) rankFilterModeEl.value = rankingFilter.mode;
    if (rankFilterOutlineEl) rankFilterOutlineEl.value = rankingFilter.outline;
    if (rankFilterSizeEl) rankFilterSizeEl.value = String(rankingFilter.size);
    if (rankFilterTraceEl) rankFilterTraceEl.value = String(rankingFilter.hideTrace);
    rankingStyleFilterEl?.querySelectorAll('.filter-chip').forEach((btn) => {
      const active = btn.dataset.style === rankingFilter.style;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });
  }

  async function fetchRankings() {
    if (!rankingTbodyEl || !rankingStatusEl) return;
    updateRankingCategoryLabel();
    rankingTbodyEl.replaceChildren();
    rankingStatusEl.textContent = '랭킹을 불러오는 중...';
    rankingStatusEl.hidden = false;

    const params = new URLSearchParams({
      mode: rankingFilter.mode,
      outline: rankingFilter.outline,
      size: String(rankingFilter.size),
      hideTrace: String(rankingFilter.hideTrace),
      style: rankingFilter.style,
      limit: '50',
    });

    try {
      const res = await fetch(`/api/123table/rankings?${params.toString()}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || '랭킹을 불러오지 못했습니다.');
      }

      const entries = Array.isArray(data.entries) ? data.entries : [];
      if (entries.length === 0) {
        rankingStatusEl.textContent = '아직 등록된 기록이 없습니다. 첫 번째 기록의 주인공이 되어보세요!';
        rankingStatusEl.hidden = false;
        return;
      }

      rankingStatusEl.hidden = true;
      const fragment = document.createDocumentFragment();

      entries.forEach((entry, idx) => {
        const rankNum = idx + 1;
        const tr = document.createElement('tr');
        if (lastSubmittedId && Number(entry.id) === Number(lastSubmittedId)) {
          tr.classList.add('is-mine');
        }

        // Rank cell
        const tdRank = document.createElement('td');
        tdRank.className = 'col-rank';
        const badge = document.createElement('span');
        badge.className = rankNum <= 3 ? `rank-pos rank-${rankNum}` : 'rank-pos';
        badge.textContent = String(rankNum);
        tdRank.appendChild(badge);
        tr.appendChild(tdRank);

        // Nickname cell (safe textContent)
        const tdNick = document.createElement('td');
        tdNick.className = 'col-nick';
        tdNick.textContent = entry.nickname || '익명';
        if (Number(entry.mistakes) === 0) {
          const perf = document.createElement('span');
          perf.className = 'rank-perfect';
          perf.textContent = 'PERFECT';
          tdNick.appendChild(perf);
        }
        tr.appendChild(tdNick);

        // Final score cell
        const tdFinal = document.createElement('td');
        tdFinal.className = 'col-final tabular';
        tdFinal.style.fontWeight = '800';
        tdFinal.textContent = formatTime(Number(entry.final_ms));
        tr.appendChild(tdFinal);

        // Raw time / mistakes cell
        const tdDetail = document.createElement('td');
        tdDetail.className = 'col-detail tabular';
        tdDetail.textContent = `${formatTime(Number(entry.raw_ms))} / ${Number(entry.mistakes)}실수`;
        tr.appendChild(tdDetail);

        // Style cell
        const tdStyle = document.createElement('td');
        tdStyle.className = 'col-style';
        const stylePill = document.createElement('span');
        stylePill.className = 'rank-style-pill';
        stylePill.textContent = STYLE_LABELS[entry.style] || entry.style;
        tdStyle.appendChild(stylePill);
        tr.appendChild(tdStyle);

        // Date cell
        const tdDate = document.createElement('td');
        tdDate.className = 'col-date tabular';
        tdDate.textContent = formatRankDate(entry.created_at);
        tr.appendChild(tdDate);

        fragment.appendChild(tr);
      });

      rankingTbodyEl.replaceChildren(fragment);
    } catch (err) {
      rankingStatusEl.textContent = err instanceof Error ? err.message : '랭킹 조회 중 오류가 발생했습니다.';
      rankingStatusEl.hidden = false;
    }
  }

  function openRankingModal() {
    if (!rankingOverlayEl) return;
    rankingFilter.mode = state.mode;
    rankingFilter.outline = state.outline;
    rankingFilter.size = state.size;
    rankingFilter.hideTrace = state.hideTrace ? 1 : 0;
    syncRankingFilterControls();
    rankingOverlayEl.hidden = false;
    fetchRankings();
  }

  if (rankSubmitFormEl) {
    rankSubmitFormEl.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!lastRun || lastRun.submitted) return;

      const nickname = (rankNicknameInputEl?.value || '').trim();
      if (!nickname) {
        if (rankSubmitStatusEl) {
          rankSubmitStatusEl.textContent = '닉네임을 입력해 주세요.';
          rankSubmitStatusEl.className = 'rank-submit-status is-error';
        }
        rankNicknameInputEl?.focus();
        return;
      }

      try {
        localStorage.setItem('123table_nickname', nickname);
      } catch {
        // Ignore storage errors
      }

      rankNicknameInputEl?.blur();
      rankSubmitBtnEl.disabled = true;
      rankSubmitBtnEl.textContent = '등록 중...';
      if (rankSubmitStatusEl) {
        rankSubmitStatusEl.textContent = '';
        rankSubmitStatusEl.className = 'rank-submit-status';
      }

      try {
        const res = await fetch('/api/123table/rankings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            nickname,
            mode: lastRun.mode,
            outline: lastRun.outline,
            size: lastRun.size,
            hideTrace: lastRun.hideTrace,
            style: lastRun.style,
            rawMs: lastRun.rawMs,
            mistakes: lastRun.mistakes,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || '랭킹 등록에 실패했습니다.');
        }

        lastRun.submitted = true;
        lastSubmittedId = data.id;
        rankSubmitBtnEl.textContent = '등록 완료';
        if (rankSubmitStatusEl) {
          rankSubmitStatusEl.textContent = `전체 ${data.rank}위로 등록되었습니다!`;
          rankSubmitStatusEl.className = 'rank-submit-status is-success';
        }
      } catch (err) {
        rankSubmitBtnEl.disabled = false;
        rankSubmitBtnEl.textContent = '랭킹 등록';
        if (rankSubmitStatusEl) {
          rankSubmitStatusEl.textContent =
            err instanceof Error ? err.message : '랭킹 등록 중 오류가 발생했습니다.';
          rankSubmitStatusEl.className = 'rank-submit-status is-error';
        }
      }
    });
  }

  rankingBtnEl?.addEventListener('click', openRankingModal);
  openRankingFromResultBtnEl?.addEventListener('click', () => {
    resultOverlayEl.hidden = true;
    openRankingModal();
  });
  closeRankingBtnEl?.addEventListener('click', () => {
    rankingOverlayEl.hidden = true;
  });
  resultOverlayEl?.addEventListener('click', (event) => {
    if (event.target === resultOverlayEl) {
      resultOverlayEl.hidden = true;
    }
  });
  rankingOverlayEl?.addEventListener('click', (event) => {
    if (event.target === rankingOverlayEl) {
      rankingOverlayEl.hidden = true;
    }
  });
  refreshRankingBtnEl?.addEventListener('click', fetchRankings);

  rankingStyleFilterEl?.addEventListener('click', (event) => {
    const chip = event.target instanceof Element ? event.target.closest('.filter-chip') : null;
    if (!chip || !chip.dataset.style) return;
    rankingFilter.style = chip.dataset.style;
    syncRankingFilterControls();
    fetchRankings();
  });

  rankFilterModeEl?.addEventListener('change', () => {
    rankingFilter.mode = rankFilterModeEl.value;
    fetchRankings();
  });
  rankFilterOutlineEl?.addEventListener('change', () => {
    rankingFilter.outline = rankFilterOutlineEl.value;
    fetchRankings();
  });
  rankFilterSizeEl?.addEventListener('change', () => {
    rankingFilter.size = Number(rankFilterSizeEl.value) || 5;
    fetchRankings();
  });
  rankFilterTraceEl?.addEventListener('change', () => {
    rankingFilter.hideTrace = rankFilterTraceEl.value === '1' ? 1 : 0;
    fetchRankings();
  });

  // Global Keyboard Shortcut (respecting links and form controls)
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof Element && event.target.closest('a, input, textarea, select')) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      event.preventDefault();
      startNewGame();
    } else if (event.key === 'Escape') {
      if (controlsPanelEl?.classList.contains('is-sheet-open')) {
        closeSettingsSheet();
      } else if (rankingOverlayEl && !rankingOverlayEl.hidden) {
        rankingOverlayEl.hidden = true;
      } else if (!resultOverlayEl.hidden) {
        resultOverlayEl.hidden = true;
      }
    }
  });

  // Initial Start
  loadPreferences();
  syncControlButtons();
  startNewGame();
})();
