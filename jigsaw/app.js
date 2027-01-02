(() => {
  'use strict';

  // DOM Elements
  const canvas = document.getElementById('puzzleCanvas');
  const ctx = canvas.getContext('2d');
  const hitCanvas = document.createElement('canvas');
  const hitCtx = hitCanvas.getContext('2d');

  const progressText = document.getElementById('progressText');
  const timerText = document.getElementById('timerText');
  const boardOptionBtn = document.getElementById('boardOptionBtn');
  const boardOptionText = document.getElementById('boardOptionText');
  const openSetupBtn = document.getElementById('openSetupBtn');
  const openPackBtn = document.getElementById('openPackBtn');
  const previewToggleBtn = document.getElementById('previewToggleBtn');
  const scatterBtn = document.getElementById('scatterBtn');
  const resetViewBtn = document.getElementById('resetViewBtn');
  const soundBtn = document.getElementById('soundBtn');

  const refPreviewCard = document.getElementById('refPreviewCard');
  const refPreviewImg = document.getElementById('refPreviewImg');
  const closeRefBtn = document.getElementById('closeRefBtn');

  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomLabel = document.getElementById('zoomLabel');

  const setupModal = document.getElementById('setupModal');
  const cancelSetupBtn = document.getElementById('cancelSetupBtn');
  const packCountBadge = document.getElementById('packCountBadge');
  const setupEditPackBtn = document.getElementById('setupEditPackBtn');
  const packStrip = document.getElementById('packStrip');
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const dropzoneEmpty = document.getElementById('dropzoneEmpty');
  const previewWrap = document.getElementById('previewWrap');
  const setupPreviewImg = document.getElementById('setupPreviewImg');
  const cropOverlayCanvas = document.getElementById('cropOverlayCanvas');
  const cropRatioBtns = Array.from(document.querySelectorAll('.crop-ratio-btn'));
  const resetCropBtn = document.getElementById('resetCropBtn');
  const imageInfoText = document.getElementById('imageInfoText');
  const cropInfoText = document.getElementById('cropInfoText');
  const changeImageBtn = document.getElementById('changeImageBtn');

  const presetBtns = Array.from(document.querySelectorAll('.preset-btn'));
  const colsInput = document.getElementById('colsInput');
  const rowsInput = document.getElementById('rowsInput');
  const totalPiecesBadge = document.getElementById('totalPiecesBadge');
  const startBtn = document.getElementById('startBtn');

  const winModal = document.getElementById('winModal');
  const winThumbImg = document.getElementById('winThumbImg');
  const winPiecesText = document.getElementById('winPiecesText');
  const winTimeText = document.getElementById('winTimeText');
  const winNextBtn = document.getElementById('winNextBtn');
  const replaySameBtn = document.getElementById('replaySameBtn');
  const winNewBtn = document.getElementById('winNewBtn');
  const dismissWinBtn = document.getElementById('dismissWinBtn');

  // State
  let rawCanvas = null;
  let sourceCanvas = null;
  let sourceImageUrl = null;
  let currentFileName = '';
  let activePreset = 24;
  let packImages = [];
  let selectedPackId = null;
  let activePackId = null;
  const GAME_KEY = 'jigsaw';
  let savedLastImageId = null;

  function rememberImageId(id) {
    if (!window.CrowImagePack || !id || id === savedLastImageId) return;
    savedLastImageId = id;
    window.CrowImagePack.setLastImageId(GAME_KEY, id);
  }

  // Crop state (normalized [0..1] in rawCanvas)
  let cropRect = { x: 0, y: 0, w: 1, h: 1 };
  let cropAspectRatio = null; // null = free, or numeric w/h
  let cropDrag = null; // { mode, startX, startY, startRect }

  let puzzle = null; // { cols, rows, boardW, boardH, pieceW, pieceH, pad, pieces, groups, groupOrder, nextGroupId, solved, startTime, elapsedMs }
  let timerInterval = null;
  let soundEnabled = true;
  let audioCtx = null;

  // Camera state (world -> screen: screenX = worldX * zoom + camX)
  let camX = 0;
  let camY = 0;
  let zoom = 1;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Pointer interaction state
  const activePointers = new Map();
  let dragState = null; // { type: 'group', groupId, lastWorldX, lastWorldY } | { type: 'pan', lastX, lastY }
  let pinchState = null; // { dist, midX, midY }

  // Visual effects
  const snapFlashes = []; // { x, y, w, h, start }
  const confetti = [];
  let animFrameId = null;

  // --- Audio ---
  function ensureAudio() {
    if (!audioCtx) {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (AudioContextCtor) {
        audioCtx = new AudioContextCtor();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playSnapSound() {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.055);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  function playWinSound() {
    if (!soundEnabled) return;
    ensureAudio();
    if (!audioCtx) return;

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    const now = audioCtx.currentTime;
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.09;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  // --- Image Loading & Grid Preview ---
  function computePresetGrid(targetCount, aspect) {
    let bestC = 4;
    let bestR = 3;
    let bestErr = Infinity;
    for (let c = 2; c <= targetCount; c += 1) {
      if (targetCount % c !== 0) continue;
      const r = targetCount / c;
      if (r < 2 || c > 20 || r > 20) continue;
      const err = Math.abs(Math.log(c / r / aspect));
      if (err < bestErr) {
        bestErr = err;
        bestC = c;
        bestR = r;
      }
    }
    return { cols: bestC, rows: bestR };
  }

  function getClampedGrid() {
    const cols = Math.max(2, Math.min(20, parseInt(colsInput.value, 10) || 2));
    const rows = Math.max(2, Math.min(20, parseInt(rowsInput.value, 10) || 2));
    colsInput.value = String(cols);
    rowsInput.value = String(rows);
    return { cols, rows };
  }

  function getCroppedPixelRect() {
    if (!rawCanvas) return { sx: 0, sy: 0, sw: 0, sh: 0 };
    const rw = rawCanvas.width;
    const rh = rawCanvas.height;
    const sx = Math.max(0, Math.min(rw - 32, Math.round(cropRect.x * rw)));
    const sy = Math.max(0, Math.min(rh - 32, Math.round(cropRect.y * rh)));
    const sw = Math.max(32, Math.min(rw - sx, Math.round(cropRect.w * rw)));
    const sh = Math.max(32, Math.min(rh - sy, Math.round(cropRect.h * rh)));
    return { sx, sy, sw, sh };
  }

  function getCroppedAspect() {
    const { sw, sh } = getCroppedPixelRect();
    return sw > 0 && sh > 0 ? sw / sh : 4 / 3;
  }

  function updateCropInfoText() {
    if (!rawCanvas) return;
    const { sw, sh } = getCroppedPixelRect();
    cropInfoText.textContent = `자르기 영역: ${sw}×${sh}`;
  }

  function syncPresetForCrop() {
    if (!rawCanvas || !activePreset) return;
    const { cols, rows } = computePresetGrid(activePreset, getCroppedAspect());
    colsInput.value = String(cols);
    rowsInput.value = String(rows);
  }

  function applyAspectToCrop(ratio) {
    if (!rawCanvas || !ratio) return;
    const imgAspect = rawCanvas.width / rawCanvas.height;
    const normRatio = ratio / imgAspect; // w_norm / h_norm

    const cx = cropRect.x + cropRect.w / 2;
    const cy = cropRect.y + cropRect.h / 2;

    let nw = cropRect.w;
    let nh = nw / normRatio;
    if (nh > 1) {
      nh = 1;
      nw = nh * normRatio;
    }
    if (nw > 1) {
      nw = 1;
      nh = nw / normRatio;
    }

    const minNormW = Math.min(0.9, 32 / rawCanvas.width);
    const minNormH = Math.min(0.9, 32 / rawCanvas.height);
    if (nw < minNormW) {
      nw = minNormW;
      nh = nw / normRatio;
    }
    if (nh < minNormH) {
      nh = minNormH;
      nw = nh * normRatio;
    }

    const nx = Math.max(0, Math.min(1 - nw, cx - nw / 2));
    const ny = Math.max(0, Math.min(1 - nh, cy - nh / 2));
    cropRect = { x: nx, y: ny, w: nw, h: nh };
  }

  function buildCroppedSourceCanvas() {
    if (!rawCanvas) return;
    const { sx, sy, sw, sh } = getCroppedPixelRect();
    const off = document.createElement('canvas');
    off.width = sw;
    off.height = sh;
    const octx = off.getContext('2d');
    octx.drawImage(rawCanvas, sx, sy, sw, sh, 0, 0, sw, sh);
    sourceCanvas = off;

    const previewDataUrl = off.toDataURL('image/jpeg', 0.9);
    refPreviewImg.src = previewDataUrl;
    winThumbImg.src = previewDataUrl;
  }

  function updateGridTotalAndPreview() {
    const { cols, rows } = getClampedGrid();
    const total = cols * rows;
    totalPiecesBadge.textContent = `총 ${total}조각`;
    if (!puzzle && boardOptionText) {
      boardOptionText.textContent = `${cols}×${rows} · ${total}조각`;
    }

    presetBtns.forEach((btn) => {
      const val = Number(btn.dataset.preset);
      btn.classList.toggle('active', activePreset === val && total === val);
    });

    updateCropInfoText();
    drawSetupGridPreview(cols, rows);
  }

  function drawSetupGridPreview(cols, rows) {
    if (!rawCanvas || previewWrap.hidden) return;
    const rect = setupPreviewImg.getBoundingClientRect();
    const w = Math.max(1, Math.round(setupPreviewImg.clientWidth || rect.width));
    const h = Math.max(1, Math.round(setupPreviewImg.clientHeight || rect.height));
    if (w <= 1 || h <= 1) return;

    const overlayDpr = Math.min(window.devicePixelRatio || 1, 2);
    cropOverlayCanvas.width = Math.round(w * overlayDpr);
    cropOverlayCanvas.height = Math.round(h * overlayDpr);

    const gctx = cropOverlayCanvas.getContext('2d');
    gctx.save();
    gctx.setTransform(overlayDpr, 0, 0, overlayDpr, 0, 0);
    gctx.clearRect(0, 0, w, h);

    const cx = cropRect.x * w;
    const cy = cropRect.y * h;
    const cw = cropRect.w * w;
    const ch = cropRect.h * h;

    // Dimmed area outside crop box
    gctx.fillStyle = 'rgba(5, 9, 18, 0.62)';
    gctx.beginPath();
    gctx.rect(0, 0, w, h);
    gctx.rect(cx, cy, cw, ch);
    gctx.fill('evenodd');

    // Puzzle grid lines inside crop box
    gctx.save();
    gctx.beginPath();
    gctx.rect(cx, cy, cw, ch);
    gctx.clip();

    gctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
    gctx.lineWidth = 1;
    gctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    gctx.shadowBlur = 2;

    gctx.beginPath();
    for (let c = 1; c < cols; c += 1) {
      const x = Math.round(cx + (cw * c) / cols) + 0.5;
      gctx.moveTo(x, cy);
      gctx.lineTo(x, cy + ch);
    }
    for (let r = 1; r < rows; r += 1) {
      const y = Math.round(cy + (ch * r) / rows) + 0.5;
      gctx.moveTo(cx, y);
      gctx.lineTo(cx + cw, y);
    }
    gctx.stroke();
    gctx.restore();

    // Crop border
    gctx.strokeStyle = '#38bdf8';
    gctx.lineWidth = 2;
    gctx.strokeRect(cx + 1, cy + 1, Math.max(0, cw - 2), Math.max(0, ch - 2));

    // 8 resize handles
    const handles = [
      [cx, cy],
      [cx + cw / 2, cy],
      [cx + cw, cy],
      [cx + cw, cy + ch / 2],
      [cx + cw, cy + ch],
      [cx + cw / 2, cy + ch],
      [cx, cy + ch],
      [cx, cy + ch / 2],
    ];
    gctx.fillStyle = '#ffffff';
    gctx.strokeStyle = '#0284c7';
    gctx.lineWidth = 1.5;
    for (const [hx, hy] of handles) {
      const clampedX = Math.max(4, Math.min(w - 4, hx));
      const clampedY = Math.max(4, Math.min(h - 4, hy));
      gctx.fillRect(clampedX - 4, clampedY - 4, 8, 8);
      gctx.strokeRect(clampedX - 4, clampedY - 4, 8, 8);
    }

    gctx.restore();
  }

  function applyLoadedImage(img, displayName, srcUrl, packId = null) {
    currentFileName = displayName || '업로드 이미지';
    selectedPackId = packId;

    const maxDim = 2048;
    let w = img.naturalWidth;
    let h = img.naturalHeight;
    if (Math.max(w, h) > maxDim) {
      const scale = maxDim / Math.max(w, h);
      w = Math.round(w * scale);
      h = Math.round(h * scale);
    }

    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const octx = off.getContext('2d');
    octx.drawImage(img, 0, 0, w, h);
    rawCanvas = off;
    sourceCanvas = off;

    cropRect = { x: 0, y: 0, w: 1, h: 1 };
    cropAspectRatio = null;
    cropRatioBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ratio === 'free');
    });

    if (sourceImageUrl && sourceImageUrl.startsWith('blob:')) {
      URL.revokeObjectURL(sourceImageUrl);
    }
    sourceImageUrl = srcUrl;

    setupPreviewImg.onload = () => {
      updateGridTotalAndPreview();
    };
    setupPreviewImg.src = srcUrl;
    refPreviewImg.src = srcUrl;
    winThumbImg.src = srcUrl;

    dropzoneEmpty.hidden = true;
    previewWrap.hidden = false;
    dropzone.classList.add('has-image');
    imageInfoText.textContent = `${currentFileName} (${img.naturalWidth}×${img.naturalHeight})`;
    startBtn.disabled = false;

    if (activePreset) {
      const { cols, rows } = computePresetGrid(activePreset, w / h);
      colsInput.value = String(cols);
      rowsInput.value = String(rows);
    }

    renderPackStrip();
    requestAnimationFrame(() => updateGridTotalAndPreview());
  }

  function loadImageFromUrl(url, name, packId = null) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        applyLoadedImage(img, name, url, packId);
        resolve();
      };
      img.onerror = () => {
        reject(new Error('이미지를 불러올 수 없습니다.'));
      };
      img.src = url;
    });
  }

  function renderPackStrip() {
    if (!packStrip || !packCountBadge) return;
    packCountBadge.textContent = `${packImages.length}장`;
    packStrip.innerHTML = '';

    if (packImages.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'pack-empty';
      empty.textContent = '공용 이미지 묶음이 비어 있습니다. "묶음 편집"으로 이미지를 추가해 보세요.';
      packStrip.appendChild(empty);
      return;
    }

    packImages.forEach((img, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pack-thumb-btn' + (img.id === selectedPackId ? ' is-active' : '');
      btn.title = `${img.name} (${img.width}×${img.height})`;

      const thumb = document.createElement('img');
      thumb.src = img.url;
      thumb.alt = img.name;

      const idxBadge = document.createElement('span');
      idxBadge.className = 'pack-thumb-idx';
      idxBadge.textContent = `#${idx + 1}`;

      btn.append(thumb, idxBadge);
      btn.addEventListener('click', () => {
        rememberImageId(img.id);
        loadImageFromUrl(img.url, img.name, img.id).catch((err) => {
          alert(err.message);
        });
      });
      packStrip.appendChild(btn);
    });
  }

  function updateWinNextButton() {
    if (!winNextBtn) return;
    const hasNext =
      packImages.length > 1 &&
      Boolean(activePackId) &&
      packImages.some((item) => item.id === activePackId);
    winNextBtn.hidden = !hasNext;
  }

  function openPackEditor() {
    if (!window.CrowImagePack) return;
    window.CrowImagePack.openManager({
      selectedId: selectedPackId || activePackId,
      onSelect: (img) => {
        winModal.hidden = true;
        setupModal.hidden = false;
        rememberImageId(img.id);
        loadImageFromUrl(img.url, img.name, img.id).catch((err) => {
          alert(err.message);
        });
      },
    });
  }

  function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      applyLoadedImage(img, file.name || '업로드 이미지', objectUrl, null);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      alert('이미지를 불러올 수 없습니다. 다른 그림 파일을 선택해 주세요.');
    };
    img.src = objectUrl;
  }

  // --- Classic Jigsaw Edge Geometry ---
  // Symmetric 6-segment cubic Bezier tab along (x1,y1)->(x2,y2).
  // Reversing endpoints and negating edge.dir produces the exact inverse curve.
  function traceJigsawEdge(path, x1, y1, x2, y2, edge) {
    if (!edge) {
      path.lineTo(x2, y2);
      return;
    }

    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;
    const s = edge.dir * len;

    const p = (u, v) => [x1 + tx * (u * len) + nx * (v * s), y1 + ty * (u * len) + ny * (v * s)];

    const neck = edge.neck;   // ~0.12
    const head = edge.head;   // ~0.20
    const depth = edge.depth; // ~0.22
    const shoulder = 0.36;

    const pts = [
      p(0.18, 0.0),
      p(shoulder, 0.0),
      p(0.5 - neck, -0.02),
      p(0.5 - neck, 0.05),

      p(0.5 - neck, 0.09),
      p(0.5 - head, depth * 0.55),
      p(0.5 - head, depth * 0.78),

      p(0.5 - head, depth * 1.06),
      p(0.5 - head * 0.45, depth * 1.12),
      p(0.5, depth * 1.12),

      p(0.5 + head * 0.45, depth * 1.12),
      p(0.5 + head, depth * 1.06),
      p(0.5 + head, depth * 0.78),

      p(0.5 + head, depth * 0.55),
      p(0.5 + neck, 0.09),
      p(0.5 + neck, 0.05),

      p(0.5 + neck, -0.02),
      p(1 - shoulder, 0.0),
      p(0.82, 0.0),
    ];

    path.lineTo(pts[0][0], pts[0][1]);
    path.bezierCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1]);
    path.bezierCurveTo(pts[4][0], pts[4][1], pts[5][0], pts[5][1], pts[6][0], pts[6][1]);
    path.bezierCurveTo(pts[7][0], pts[7][1], pts[8][0], pts[8][1], pts[9][0], pts[9][1]);
    path.bezierCurveTo(pts[10][0], pts[10][1], pts[11][0], pts[11][1], pts[12][0], pts[12][1]);
    path.bezierCurveTo(pts[13][0], pts[13][1], pts[14][0], pts[14][1], pts[15][0], pts[15][1]);
    path.bezierCurveTo(pts[16][0], pts[16][1], pts[17][0], pts[17][1], pts[18][0], pts[18][1]);
    path.lineTo(x2, y2);
  }

  function randomEdgeSpec() {
    return {
      dir: Math.random() < 0.5 ? 1 : -1,
      neck: 0.105 + Math.random() * 0.025,
      head: 0.185 + Math.random() * 0.03,
      depth: 0.195 + Math.random() * 0.035,
    };
  }

  function flipEdge(edge) {
    return edge ? { ...edge, dir: -edge.dir } : null;
  }

  // --- Puzzle Creation ---
  function startNewPuzzle() {
    if (!rawCanvas) return;
    activePackId = selectedPackId;
    if (activePackId) {
      rememberImageId(activePackId);
    }
    updateWinNextButton();
    buildCroppedSourceCanvas();
    if (!sourceCanvas) return;
    const { cols, rows } = getClampedGrid();
    if (boardOptionText) {
      boardOptionText.textContent = `${cols}×${rows} · ${cols * rows}조각`;
    }

    const maxBoardW = 760;
    const maxBoardH = 540;
    const imgAspect = sourceCanvas.width / sourceCanvas.height;
    let boardW = maxBoardW;
    let boardH = boardW / imgAspect;
    if (boardH > maxBoardH) {
      boardH = maxBoardH;
      boardW = boardH * imgAspect;
    }

    const pieceW = boardW / cols;
    const pieceH = boardH / rows;
    const pad = Math.ceil(Math.max(pieceW, pieceH) * 0.36);

    // Shared internal edges
    const hEdges = Array.from({ length: rows + 1 }, (_, r) =>
      Array.from({ length: cols }, () => (r === 0 || r === rows ? null : randomEdgeSpec()))
    );
    const vEdges = Array.from({ length: rows }, () =>
      Array.from({ length: cols + 1 }, (_, c) => (c === 0 || c === cols ? null : randomEdgeSpec()))
    );

    const total = cols * rows;
    const renderScale = total > 150 ? 1.5 : 2;
    const spriteW = Math.ceil((pieceW + pad * 2) * renderScale);
    const spriteH = Math.ceil((pieceH + pad * 2) * renderScale);

    const pieces = [];
    const groups = new Map();
    const groupOrder = [];
    let nextGroupId = 1;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const path = new Path2D();
        path.moveTo(pad, pad);
        traceJigsawEdge(path, pad, pad, pad + pieceW, pad, flipEdge(hEdges[r][c]));
        traceJigsawEdge(path, pad + pieceW, pad, pad + pieceW, pad + pieceH, vEdges[r][c + 1]);
        traceJigsawEdge(path, pad + pieceW, pad + pieceH, pad, pad + pieceH, hEdges[r + 1][c]);
        traceJigsawEdge(path, pad, pad + pieceH, pad, pad, flipEdge(vEdges[r][c]));
        path.closePath();

        // Pre-render piece sprite
        const sprite = document.createElement('canvas');
        sprite.width = spriteW;
        sprite.height = spriteH;
        const sctx = sprite.getContext('2d');
        sctx.scale(renderScale, renderScale);

        sctx.save();
        sctx.clip(path);
        sctx.drawImage(
          sourceCanvas,
          pad - c * pieceW,
          pad - r * pieceH,
          boardW,
          boardH
        );

        // Subtle inner bevel highlight + crisp outline
        sctx.lineWidth = 1.6;
        sctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
        sctx.stroke(path);
        sctx.restore();

        sctx.lineWidth = 1.1;
        sctx.strokeStyle = 'rgba(10, 15, 26, 0.72)';
        sctx.stroke(path);

        const gid = nextGroupId++;
        const piece = {
          id: r * cols + c,
          row: r,
          col: c,
          x: c * pieceW,
          y: r * pieceH,
          groupId: gid,
          path,
          sprite,
        };
        pieces.push(piece);
        groups.set(gid, new Set([piece]));
        groupOrder.push(gid);
      }
    }

    puzzle = {
      cols,
      rows,
      boardW,
      boardH,
      pieceW,
      pieceH,
      pad,
      pieces,
      groups,
      groupOrder,
      nextGroupId,
      solved: false,
      solvedAt: 0,
      startTime: Date.now(),
      elapsedMs: 0,
    };

    scatterLoosePieces(true);
    fitCameraToWorkspace();

    cancelSetupBtn.hidden = false;
    setupModal.hidden = true;
    winModal.hidden = true;

    startTimer();
    updateProgressUI();
    requestRender();
  }

  function scatterLoosePieces(allPieces = false) {
    if (!puzzle || puzzle.solved) return;
    const { boardW, boardH, pieceW, pieceH, groups } = puzzle;

    // Collect single-piece groups (or all groups if initial)
    const looseGroups = [];
    for (const [gid, set] of groups.entries()) {
      if (allPieces || set.size === 1) {
        looseGroups.push(set);
      }
    }
    if (looseGroups.length === 0) return;

    // Shuffle loose groups
    for (let i = looseGroups.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [looseGroups[i], looseGroups[j]] = [looseGroups[j], looseGroups[i]];
    }

    // Build ring slots outside the board rectangle
    const gapX = pieceW * 1.28;
    const gapY = pieceH * 1.28;
    const margin = Math.max(pieceW, pieceH) * 0.65;

    const slots = [];
    const ringCols = Math.max(2, Math.ceil(Math.sqrt(looseGroups.length * 1.4)));
    const ringRows = Math.max(2, Math.ceil(looseGroups.length / 2));

    // Left & right columns around the board
    const sideRows = Math.max(3, Math.ceil(boardH / gapY) + 2);
    const sideCols = Math.max(2, Math.ceil(looseGroups.length / (sideRows * 2)) + 1);

    for (let sc = 0; sc < sideCols; sc += 1) {
      for (let sr = 0; sr < sideRows; sr += 1) {
        const y = -gapY * 0.5 + sr * gapY;
        slots.push({ x: -margin - pieceW - sc * gapX, y });
        slots.push({ x: boardW + margin + sc * gapX, y });
      }
    }

    // Top & bottom extra slots if needed
    for (let tc = 0; tc < ringCols && slots.length < looseGroups.length + 8; tc += 1) {
      const x = -gapX + tc * gapX;
      slots.push({ x, y: -margin - pieceH });
      slots.push({ x, y: boardH + margin });
    }

    looseGroups.forEach((set, idx) => {
      const slot = slots[idx % slots.length];
      const jitterX = (Math.random() - 0.5) * pieceW * 0.14;
      const jitterY = (Math.random() - 0.5) * pieceH * 0.14;
      const anchor = set.values().next().value;
      const dx = slot.x + jitterX - anchor.x;
      const dy = slot.y + jitterY - anchor.y;
      for (const p of set) {
        p.x += dx;
        p.y += dy;
      }
    });

    // Ensure unused ringRows var isn't needed; clean
    void ringRows;
    requestRender();
  }

  // --- Camera & Coordinate Helpers ---
  function screenToWorld(sx, sy) {
    return {
      x: (sx - camX) / zoom,
      y: (sy - camY) / zoom,
    };
  }

  function fitCameraToWorkspace() {
    if (!puzzle) return;
    const rect = canvas.getBoundingClientRect();
    const viewW = rect.width || window.innerWidth;
    const viewH = rect.height || window.innerHeight;

    let minX = 0;
    let minY = 0;
    let maxX = puzzle.boardW;
    let maxY = puzzle.boardH;

    if (!puzzle.solved) {
      for (const p of puzzle.pieces) {
        minX = Math.min(minX, p.x - puzzle.pad * 0.5);
        minY = Math.min(minY, p.y - puzzle.pad * 0.5);
        maxX = Math.max(maxX, p.x + puzzle.pieceW + puzzle.pad * 0.5);
        maxY = Math.max(maxY, p.y + puzzle.pieceH + puzzle.pad * 0.5);
      }
    }

    const contentW = Math.max(100, maxX - minX);
    const contentH = Math.max(100, maxY - minY);
    const padPx = 28;
    const nextZoom = Math.min(
      1.35,
      Math.max(0.22, Math.min((viewW - padPx * 2) / contentW, (viewH - padPx * 2) / contentH))
    );

    zoom = nextZoom;
    camX = viewW / 2 - ((minX + maxX) / 2) * zoom;
    camY = viewH / 2 - ((minY + maxY) / 2) * zoom;
    updateZoomLabel();
    requestRender();
  }

  function setZoomAroundPoint(nextZoom, sx, sy) {
    const clamped = Math.max(0.22, Math.min(3.0, nextZoom));
    const worldBefore = screenToWorld(sx, sy);
    zoom = clamped;
    camX = sx - worldBefore.x * zoom;
    camY = sy - worldBefore.y * zoom;
    updateZoomLabel();
    requestRender();
  }

  function updateZoomLabel() {
    zoomLabel.textContent = `${Math.round(zoom * 100)}%`;
  }

  // --- Hit Testing & Snapping ---
  function findHitPiece(wx, wy) {
    if (!puzzle) return null;
    const { pieceW, pieceH, pad, groups, groupOrder } = puzzle;

    for (let i = groupOrder.length - 1; i >= 0; i -= 1) {
      const gid = groupOrder[i];
      const set = groups.get(gid);
      if (!set) continue;
      for (const p of set) {
        const lx = wx - p.x + pad;
        const ly = wy - p.y + pad;
        if (lx < 0 || ly < 0 || lx > pieceW + pad * 2 || ly > pieceH + pad * 2) {
          continue;
        }
        if (hitCtx.isPointInPath(p.path, lx, ly)) {
          return p;
        }
      }
    }
    return null;
  }

  function bringGroupToFront(gid) {
    if (!puzzle) return;
    const idx = puzzle.groupOrder.indexOf(gid);
    if (idx !== -1 && idx !== puzzle.groupOrder.length - 1) {
      puzzle.groupOrder.splice(idx, 1);
      puzzle.groupOrder.push(gid);
    }
  }

  function trySnapGroup(gid) {
    if (!puzzle) return;
    const { cols, rows, pieceW, pieceH, pieces, groups, groupOrder } = puzzle;
    const snapDist = Math.max(15, Math.min(pieceW, pieceH) * 0.28);

    let currentGid = gid;
    let mergedAny = false;
    let keepChecking = true;

    while (keepChecking) {
      keepChecking = false;
      const activeSet = groups.get(currentGid);
      if (!activeSet) break;

      const dirs = [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ];

      outer: for (const p of activeSet) {
        for (const [dr, dc] of dirs) {
          const nr = p.row + dr;
          const nc = p.col + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

          const neighbor = pieces[nr * cols + nc];
          if (neighbor.groupId === currentGid) continue;

          const targetX = neighbor.x + (p.col - neighbor.col) * pieceW;
          const targetY = neighbor.y + (p.row - neighbor.row) * pieceH;
          const dx = targetX - p.x;
          const dy = targetY - p.y;

          if (Math.hypot(dx, dy) <= snapDist) {
            const neighborGid = neighbor.groupId;
            const neighborSet = groups.get(neighborGid);

            if (activeSet.size <= neighborSet.size) {
              for (const ap of activeSet) {
                ap.x += dx;
                ap.y += dy;
                ap.groupId = neighborGid;
                neighborSet.add(ap);
              }
              groups.delete(currentGid);
              const oldIdx = groupOrder.indexOf(currentGid);
              if (oldIdx !== -1) groupOrder.splice(oldIdx, 1);
              currentGid = neighborGid;
            } else {
              for (const np of neighborSet) {
                np.x -= dx;
                np.y -= dy;
                np.groupId = currentGid;
                activeSet.add(np);
              }
              groups.delete(neighborGid);
              const oldIdx = groupOrder.indexOf(neighborGid);
              if (oldIdx !== -1) groupOrder.splice(oldIdx, 1);
            }

            snapFlashes.push({
              x: neighbor.x,
              y: neighbor.y,
              w: pieceW,
              h: pieceH,
              start: performance.now(),
            });

            mergedAny = true;
            keepChecking = true;
            break outer;
          }
        }
      }
    }

    // Also snap group to board guide if close to true board position
    const finalSet = groups.get(currentGid);
    if (finalSet) {
      const sample = finalSet.values().next().value;
      const bdx = sample.col * pieceW - sample.x;
      const bdy = sample.row * pieceH - sample.y;
      if (Math.hypot(bdx, bdy) <= snapDist * 0.85) {
        for (const p of finalSet) {
          p.x += bdx;
          p.y += bdy;
        }
      }
    }

    if (mergedAny) {
      playSnapSound();
      updateProgressUI();
      checkWin();
    }
  }

  function updateProgressUI() {
    if (!puzzle) {
      progressText.textContent = '0 / 0';
      return;
    }
    const total = puzzle.pieces.length;
    const connected = total - puzzle.groups.size + 1;
    progressText.textContent = `${connected} / ${total}`;
  }

  function checkWin() {
    if (!puzzle || puzzle.solved) return;
    if (puzzle.groups.size !== 1) return;

    puzzle.solved = true;
    puzzle.solvedAt = performance.now();
    puzzle.elapsedMs = Date.now() - puzzle.startTime;
    stopTimer();

    // Snap whole puzzle cleanly onto board origin
    for (const p of puzzle.pieces) {
      p.x = p.col * puzzle.pieceW;
      p.y = p.row * puzzle.pieceH;
    }

    playWinSound();
    spawnConfetti();
    fitCameraToWorkspace();
    requestRender();

    winPiecesText.textContent = `${puzzle.pieces.length}조각 (${puzzle.cols}×${puzzle.rows})`;
    winTimeText.textContent = formatDuration(puzzle.elapsedMs);
    updateWinNextButton();
    if (activePackId && packImages.length > 0 && window.CrowImagePack) {
      const nextImg = window.CrowImagePack.getNextImage(packImages, activePackId);
      rememberImageId(nextImg?.id);
    }
  }

  function spawnConfetti() {
    confetti.length = 0;
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth;
    const colors = ['#38bdf8', '#f59e0b', '#34d399', '#f472b6', '#a78bfa'];
    for (let i = 0; i < 90; i += 1) {
      confetti.push({
        x: Math.random() * w,
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 3.2,
        vy: 2.2 + Math.random() * 3.6,
        size: 5 + Math.random() * 6,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.16,
        color: colors[i % colors.length],
        life: 1,
      });
    }
    requestRender();
  }

  // --- Timer ---
  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function startTimer() {
    stopTimer();
    timerText.textContent = '00:00';
    timerInterval = setInterval(() => {
      if (!puzzle || puzzle.solved) return;
      timerText.textContent = formatDuration(Date.now() - puzzle.startTime);
    }, 500);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  // --- Rendering ---
  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    requestRender();
  }

  function requestRender() {
    if (animFrameId !== null) return;
    animFrameId = requestAnimationFrame(renderFrame);
  }

  function renderFrame(now) {
    animFrameId = null;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    let needsMoreFrames = false;

    if (puzzle) {
      ctx.save();
      ctx.translate(camX, camY);
      ctx.scale(zoom, zoom);

      const solvedReveal =
        puzzle.solved && sourceCanvas
          ? Math.min(1, Math.max(0, (now - puzzle.solvedAt) / 500))
          : 0;

      if (solvedReveal < 1) {
        // Tabletop board mat
        ctx.fillStyle = 'rgba(20, 28, 44, 0.85)';
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 2 / zoom;
        ctx.fillRect(0, 0, puzzle.boardW, puzzle.boardH);
        ctx.strokeRect(0, 0, puzzle.boardW, puzzle.boardH);

        // Subtle grid guide on board mat
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
        ctx.lineWidth = 1 / zoom;
        ctx.beginPath();
        for (let c = 1; c < puzzle.cols; c += 1) {
          const x = c * puzzle.pieceW;
          ctx.moveTo(x, 0);
          ctx.lineTo(x, puzzle.boardH);
        }
        for (let r = 1; r < puzzle.rows; r += 1) {
          const y = r * puzzle.pieceH;
          ctx.moveTo(0, y);
          ctx.lineTo(puzzle.boardW, y);
        }
        ctx.stroke();

        // Pieces ordered bottom-to-top by group
        const drawW = puzzle.pieceW + puzzle.pad * 2;
        const drawH = puzzle.pieceH + puzzle.pad * 2;
        const activeDragGid = dragState && dragState.type === 'group' ? dragState.groupId : null;

        for (const gid of puzzle.groupOrder) {
          const set = puzzle.groups.get(gid);
          if (!set) continue;
          const isDragging = gid === activeDragGid;

          if (isDragging) {
            ctx.save();
            ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
            ctx.shadowBlur = 16;
            ctx.shadowOffsetY = 6;
          }

          for (const p of set) {
            ctx.drawImage(p.sprite, p.x - puzzle.pad, p.y - puzzle.pad, drawW, drawH);
          }

          if (isDragging) {
            ctx.restore();
          }
        }
      }

      if (puzzle.solved && sourceCanvas) {
        ctx.save();
        if (solvedReveal >= 1) {
          ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
          ctx.shadowBlur = 24;
          ctx.shadowOffsetY = 8;
        } else {
          ctx.globalAlpha = solvedReveal;
          needsMoreFrames = true;
        }
        ctx.drawImage(sourceCanvas, 0, 0, puzzle.boardW, puzzle.boardH);
        ctx.restore();
      }

      // Snap glow flashes
      for (let i = snapFlashes.length - 1; i >= 0; i -= 1) {
        const f = snapFlashes[i];
        const age = (now - f.start) / 320;
        if (age >= 1) {
          snapFlashes.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - age) * 0.85})`;
        ctx.lineWidth = 4 / zoom;
        ctx.strokeRect(f.x - 2, f.y - 2, f.w + 4, f.h + 4);
        ctx.restore();
      }

      ctx.restore();
    }

    // Screen-space confetti
    if (confetti.length > 0) {
      for (let i = confetti.length - 1; i >= 0; i -= 1) {
        const c = confetti[i];
        c.x += c.vx;
        c.y += c.vy;
        c.vy += 0.06;
        c.rot += c.vrot;
        if (c.y > height + 30) {
          confetti.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = c.color;
        ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
        ctx.restore();
      }
    }

    ctx.restore();

    if (needsMoreFrames || snapFlashes.length > 0 || confetti.length > 0) {
      requestRender();
    }
  }

  // --- Pointer Events (Mouse & Touch + Pinch Zoom) ---
  function getCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (!puzzle) return;
    canvas.setPointerCapture(e.pointerId);
    const pt = getCanvasCoords(e.clientX, e.clientY);
    activePointers.set(e.pointerId, pt);

    if (activePointers.size === 2) {
      // Switch to pinch-zoom
      dragState = null;
      const pts = Array.from(activePointers.values());
      pinchState = {
        dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
      };
      return;
    }

    if (activePointers.size === 1) {
      const world = screenToWorld(pt.x, pt.y);
      const hit = !puzzle.solved ? findHitPiece(world.x, world.y) : null;
      if (hit) {
        bringGroupToFront(hit.groupId);
        dragState = {
          type: 'group',
          groupId: hit.groupId,
          lastWorldX: world.x,
          lastWorldY: world.y,
        };
        canvas.classList.add('dragging');
        requestRender();
      } else {
        dragState = {
          type: 'pan',
          startX: pt.x,
          startY: pt.y,
          lastX: pt.x,
          lastY: pt.y,
          moved: false,
        };
        canvas.classList.add('dragging');
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!puzzle || !activePointers.has(e.pointerId)) return;
    const pt = getCanvasCoords(e.clientX, e.clientY);
    activePointers.set(e.pointerId, pt);

    if (activePointers.size === 2 && pinchState) {
      const pts = Array.from(activePointers.values());
      const newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const newMidX = (pts[0].x + pts[1].x) / 2;
      const newMidY = (pts[0].y + pts[1].y) / 2;

      camX += newMidX - pinchState.midX;
      camY += newMidY - pinchState.midY;

      if (pinchState.dist > 5) {
        const factor = newDist / pinchState.dist;
        setZoomAroundPoint(zoom * factor, newMidX, newMidY);
      }
      pinchState = { dist: newDist, midX: newMidX, midY: newMidY };
      requestRender();
      return;
    }

    if (!dragState) return;
    if (dragState.type === 'group') {
      const world = screenToWorld(pt.x, pt.y);
      const dx = world.x - dragState.lastWorldX;
      const dy = world.y - dragState.lastWorldY;
      const set = puzzle.groups.get(dragState.groupId);
      if (set) {
        for (const p of set) {
          p.x += dx;
          p.y += dy;
        }
      }
      dragState.lastWorldX = world.x;
      dragState.lastWorldY = world.y;
      requestRender();
    } else if (dragState.type === 'pan') {
      if (!dragState.moved && Math.hypot(pt.x - dragState.startX, pt.y - dragState.startY) > 10) {
        dragState.moved = true;
      }
      camX += pt.x - dragState.lastX;
      camY += pt.y - dragState.lastY;
      dragState.lastX = pt.x;
      dragState.lastY = pt.y;
      requestRender();
    }
  });

  function endPointer(e) {
    if (activePointers.has(e.pointerId)) {
      activePointers.delete(e.pointerId);
    }
    if (activePointers.size < 2) {
      pinchState = null;
    }
    if (activePointers.size === 0 && dragState) {
      if (dragState.type === 'group') {
        trySnapGroup(dragState.groupId);
      } else if (
        dragState.type === 'pan' &&
        !dragState.moved &&
        puzzle &&
        puzzle.solved &&
        winModal.hidden &&
        setupModal.hidden
      ) {
        const world = screenToWorld(dragState.startX, dragState.startY);
        if (
          world.x >= 0 &&
          world.x <= puzzle.boardW &&
          world.y >= 0 &&
          world.y <= puzzle.boardH
        ) {
          winModal.hidden = false;
        }
      }
      dragState = null;
      canvas.classList.remove('dragging');
      requestRender();
    }
  }

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!puzzle) return;
      e.preventDefault();
      const pt = getCanvasCoords(e.clientX, e.clientY);
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      setZoomAroundPoint(zoom * factor, pt.x, pt.y);
    },
    { passive: false }
  );

  // --- UI Event Wiring ---
  openSetupBtn.addEventListener('click', () => {
    setupModal.hidden = false;
    requestAnimationFrame(() => updateGridTotalAndPreview());
  });

  if (boardOptionBtn) {
    boardOptionBtn.addEventListener('click', () => {
      setupModal.hidden = false;
      requestAnimationFrame(() => updateGridTotalAndPreview());
    });
  }

  if (openPackBtn) {
    openPackBtn.addEventListener('click', openPackEditor);
  }
  if (setupEditPackBtn) {
    setupEditPackBtn.addEventListener('click', openPackEditor);
  }

  cancelSetupBtn.addEventListener('click', () => {
    setupModal.hidden = true;
  });

  setupModal.addEventListener('click', (e) => {
    if (e.target === setupModal) {
      setupModal.hidden = true;
    }
  });

  previewToggleBtn.addEventListener('click', () => {
    const next = refPreviewCard.hidden;
    refPreviewCard.hidden = !next;
    previewToggleBtn.setAttribute('aria-pressed', String(next));
  });

  closeRefBtn.addEventListener('click', () => {
    refPreviewCard.hidden = true;
    previewToggleBtn.setAttribute('aria-pressed', 'false');
  });

  scatterBtn.addEventListener('click', () => {
    scatterLoosePieces(false);
    fitCameraToWorkspace();
  });

  resetViewBtn.addEventListener('click', () => {
    fitCameraToWorkspace();
  });

  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    soundBtn.textContent = soundEnabled ? '소리 켜짐' : '소리 꺼짐';
  });

  zoomInBtn.addEventListener('click', () => {
    const rect = canvas.getBoundingClientRect();
    setZoomAroundPoint(zoom * 1.2, rect.width / 2, rect.height / 2);
  });

  zoomOutBtn.addEventListener('click', () => {
    const rect = canvas.getBoundingClientRect();
    setZoomAroundPoint(zoom / 1.2, rect.width / 2, rect.height / 2);
  });

  // Dropzone & File input
  dropzone.addEventListener('click', (e) => {
    if (!previewWrap.hidden) return;
    if (e.target === changeImageBtn) return;
    fileInput.click();
  });

  changeImageBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    fileInput.click();
  });

  dropzone.addEventListener('keydown', (e) => {
    if (!previewWrap.hidden) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  // --- Crop Overlay Interaction ---
  function getCropCanvasPoint(e) {
    const rect = cropOverlayCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
      w: rect.width,
      h: rect.height,
    };
  }

  function hitTestCropHandle(px, py, w, h) {
    const cx = cropRect.x * w;
    const cy = cropRect.y * h;
    const cw = cropRect.w * w;
    const ch = cropRect.h * h;
    const tol = 14;

    const nearLeft = Math.abs(px - cx) <= tol;
    const nearRight = Math.abs(px - (cx + cw)) <= tol;
    const nearTop = Math.abs(py - cy) <= tol;
    const nearBottom = Math.abs(py - (cy + ch)) <= tol;
    const inX = px >= cx - tol && px <= cx + cw + tol;
    const inY = py >= cy - tol && py <= cy + ch + tol;

    if (nearTop && nearLeft) return 'nw';
    if (nearTop && nearRight) return 'ne';
    if (nearBottom && nearLeft) return 'sw';
    if (nearBottom && nearRight) return 'se';
    if (nearTop && inX) return 'n';
    if (nearBottom && inX) return 's';
    if (nearLeft && inY) return 'w';
    if (nearRight && inY) return 'e';
    if (px >= cx && px <= cx + cw && py >= cy && py <= cy + ch) return 'move';
    return 'new';
  }

  function cursorForCropMode(mode) {
    switch (mode) {
      case 'nw':
      case 'se':
        return 'nwse-resize';
      case 'ne':
      case 'sw':
        return 'nesw-resize';
      case 'n':
      case 's':
        return 'ns-resize';
      case 'e':
      case 'w':
        return 'ew-resize';
      case 'move':
        return 'move';
      default:
        return 'crosshair';
    }
  }

  cropOverlayCanvas.addEventListener('pointerdown', (e) => {
    if (!rawCanvas || previewWrap.hidden) return;
    e.stopPropagation();
    cropOverlayCanvas.setPointerCapture(e.pointerId);
    const pt = getCropCanvasPoint(e);
    const mode = hitTestCropHandle(pt.x, pt.y, pt.w, pt.h);
    cropDrag = {
      mode,
      startNormX: pt.x / pt.w,
      startNormY: pt.y / pt.h,
      startRect: { ...cropRect },
    };
  });

  cropOverlayCanvas.addEventListener('pointermove', (e) => {
    if (!rawCanvas || previewWrap.hidden) return;
    const pt = getCropCanvasPoint(e);

    if (!cropDrag) {
      const hoverMode = hitTestCropHandle(pt.x, pt.y, pt.w, pt.h);
      cropOverlayCanvas.style.cursor = cursorForCropMode(hoverMode);
      return;
    }

    const curX = pt.x / pt.w;
    const curY = pt.y / pt.h;
    const minW = Math.min(0.5, 40 / rawCanvas.width);
    const minH = Math.min(0.5, 40 / rawCanvas.height);
    const sr = cropDrag.startRect;
    const mode = cropDrag.mode;

    if (mode === 'move') {
      const dx = curX - cropDrag.startNormX;
      const dy = curY - cropDrag.startNormY;
      cropRect = {
        x: Math.max(0, Math.min(1 - sr.w, sr.x + dx)),
        y: Math.max(0, Math.min(1 - sr.h, sr.y + dy)),
        w: sr.w,
        h: sr.h,
      };
    } else if (mode === 'new') {
      let x1 = Math.min(cropDrag.startNormX, curX);
      let y1 = Math.min(cropDrag.startNormY, curY);
      let w = Math.max(minW, Math.abs(curX - cropDrag.startNormX));
      let h = Math.max(minH, Math.abs(curY - cropDrag.startNormY));
      if (cropAspectRatio) {
        const normRatio = cropAspectRatio / (rawCanvas.width / rawCanvas.height);
        h = w / normRatio;
        if (y1 + h > 1) {
          h = 1 - y1;
          w = h * normRatio;
        }
      }
      x1 = Math.max(0, Math.min(1 - w, x1));
      y1 = Math.max(0, Math.min(1 - h, y1));
      cropRect = { x: x1, y: y1, w: Math.min(1 - x1, w), h: Math.min(1 - y1, h) };
    } else {
      let left = sr.x;
      let top = sr.y;
      let right = sr.x + sr.w;
      let bottom = sr.y + sr.h;

      if (mode.includes('w')) left = Math.min(right - minW, Math.max(0, curX));
      if (mode.includes('e')) right = Math.max(left + minW, Math.min(1, curX));
      if (mode.includes('n')) top = Math.min(bottom - minH, Math.max(0, curY));
      if (mode.includes('s')) bottom = Math.max(top + minH, Math.min(1, curY));

      let w = right - left;
      let h = bottom - top;

      if (cropAspectRatio) {
        const normRatio = cropAspectRatio / (rawCanvas.width / rawCanvas.height);
        if (mode === 'n' || mode === 's') {
          w = h * normRatio;
          const cx = (left + right) / 2;
          left = Math.max(0, Math.min(1 - w, cx - w / 2));
          if (w > 1) {
            w = 1;
            h = w / normRatio;
            left = 0;
          }
          right = left + w;
        } else {
          h = w / normRatio;
          if (mode.includes('n')) {
            top = bottom - h;
            if (top < 0) {
              top = 0;
              h = bottom;
              w = h * normRatio;
              if (mode.includes('w')) left = right - w;
              else right = left + w;
            }
          } else {
            if (top + h > 1) {
              h = 1 - top;
              w = h * normRatio;
              if (mode.includes('w')) left = right - w;
              else right = left + w;
            }
            bottom = top + h;
          }
        }
      }

      cropRect = {
        x: Math.max(0, left),
        y: Math.max(0, top),
        w: Math.max(minW, Math.min(1 - Math.max(0, left), right - left)),
        h: Math.max(minH, Math.min(1 - Math.max(0, top), bottom - top)),
      };
    }

    syncPresetForCrop();
    updateGridTotalAndPreview();
  });

  function endCropDrag(e) {
    if (cropDrag) {
      cropDrag = null;
      if (cropOverlayCanvas.hasPointerCapture(e.pointerId)) {
        cropOverlayCanvas.releasePointerCapture(e.pointerId);
      }
    }
  }

  cropOverlayCanvas.addEventListener('pointerup', endCropDrag);
  cropOverlayCanvas.addEventListener('pointercancel', endCropDrag);

  cropRatioBtns.forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const val = btn.dataset.ratio;
      cropAspectRatio = val === 'free' ? null : Number(val);
      cropRatioBtns.forEach((b) => b.classList.toggle('active', b === btn));
      if (cropAspectRatio) {
        applyAspectToCrop(cropAspectRatio);
      }
      syncPresetForCrop();
      updateGridTotalAndPreview();
    });
  });

  resetCropBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    cropRect = { x: 0, y: 0, w: 1, h: 1 };
    cropAspectRatio = null;
    cropRatioBtns.forEach((b) => b.classList.toggle('active', b.dataset.ratio === 'free'));
    syncPresetForCrop();
    updateGridTotalAndPreview();
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files[0]) {
      loadImageFile(fileInput.files[0]);
      fileInput.value = '';
    }
  });

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('drag-over');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('drag-over');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('drag-over');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadImageFile(file);
  });

  window.addEventListener('paste', (e) => {
    if (setupModal.hidden) return;
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          loadImageFile(file);
          break;
        }
      }
    }
  });

  // Piece presets & custom grid
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = Number(btn.dataset.preset);
      activePreset = target;
      const aspect = rawCanvas ? getCroppedAspect() : 4 / 3;
      const { cols, rows } = computePresetGrid(target, aspect);
      colsInput.value = String(cols);
      rowsInput.value = String(rows);
      updateGridTotalAndPreview();
    });
  });

  colsInput.addEventListener('input', () => {
    activePreset = null;
    updateGridTotalAndPreview();
  });

  rowsInput.addEventListener('input', () => {
    activePreset = null;
    updateGridTotalAndPreview();
  });

  startBtn.addEventListener('click', () => {
    startNewPuzzle();
  });

  // Win modal buttons
  if (winNextBtn) {
    winNextBtn.addEventListener('click', async () => {
      if (packImages.length === 0) return;
      const curIdx = packImages.findIndex((item) => item.id === activePackId);
      const nextIdx = curIdx >= 0 ? (curIdx + 1) % packImages.length : 0;
      const nextImg = packImages[nextIdx];
      try {
        await loadImageFromUrl(nextImg.url, nextImg.name, nextImg.id);
        startNewPuzzle();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  replaySameBtn.addEventListener('click', () => {
    startNewPuzzle();
  });

  winNewBtn.addEventListener('click', () => {
    winModal.hidden = true;
    setupModal.hidden = false;
    requestAnimationFrame(() => updateGridTotalAndPreview());
  });

  dismissWinBtn.addEventListener('click', () => {
    winModal.hidden = true;
  });

  // Global keyboard shortcuts with CrowGames link/input guard
  window.addEventListener('keydown', (event) => {
    if (
      event.target instanceof Element &&
      event.target.closest('a, input, button, textarea, select')
    ) {
      return;
    }
    if (event.key === 'Escape' && !setupModal.hidden) {
      setupModal.hidden = true;
    } else if (event.key === 'r' || event.key === 'R') {
      fitCameraToWorkspace();
    }
  });

  window.addEventListener('resize', () => {
    resizeCanvas();
    if (!setupModal.hidden) {
      drawSetupGridPreview(
        parseInt(colsInput.value, 10) || 6,
        parseInt(rowsInput.value, 10) || 4
      );
    }
  });

  // Initial setup
  resizeCanvas();
  updateGridTotalAndPreview();
  renderPackStrip();

  if (window.CrowImagePack) {
    window.CrowImagePack.subscribe((images) => {
      const prevUrl =
        selectedPackId && packImages.find((i) => i.id === selectedPackId)?.url;
      packImages = Array.isArray(images) ? images : [];
      renderPackStrip();
      updateWinNextButton();

      if (selectedPackId) {
        const updated = packImages.find((i) => i.id === selectedPackId);
        if (updated && updated.url !== prevUrl && setupModal && !setupModal.hidden) {
          loadImageFromUrl(updated.url, updated.name, updated.id).catch(() => {});
        }
      }
    });

    Promise.all([
      window.CrowImagePack.list(),
      window.CrowImagePack.getLastImageId(GAME_KEY),
    ])
      .then(([images, lastImageId]) => {
        packImages = Array.isArray(images) ? images : [];
        savedLastImageId = lastImageId || null;
        renderPackStrip();
        if (!rawCanvas && packImages.length > 0) {
          const target =
            (lastImageId && packImages.find((item) => item.id === lastImageId)) ||
            packImages[0];
          loadImageFromUrl(target.url, target.name, target.id).catch(() => {});
        }
      })
      .catch(() => {
        // Ignore server unavailability; local upload still works.
      });
  }
})();
