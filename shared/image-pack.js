(() => {
  'use strict';

  const MAX_DIM = 2048;
  const MIN_CROP_PX = 32;

  let cachedImages = [];
  let loadedOnce = false;
  let fetchPromise = null;
  const subscribers = new Set();

  let ui = null;
  let managerOptions = {};
  let busy = false;
  let dragSourceId = null;

  // Crop state
  let cropState = null;

  function notifySubscribers() {
    const snapshot = cachedImages.map((item) => ({ ...item }));
    for (const fn of subscribers) {
      try {
        fn(snapshot);
      } catch {
        // Ignore subscriber errors.
      }
    }
    if (typeof managerOptions.onChange === 'function') {
      try {
        managerOptions.onChange(snapshot);
      } catch {
        // Ignore callback errors.
      }
    }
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
      return `${(w / h).toFixed(2)}:1`;
    }
    return `${rw}:${rh}`;
  }

  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  }

  async function parseApiJson(res) {
    let data = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    if (!res.ok || !data?.ok) {
      throw new Error(data?.error || `HTTP ${res.status}`);
    }
    return data;
  }

  async function list(forceRefresh = false) {
    if (loadedOnce && !forceRefresh) {
      return cachedImages.map((item) => ({ ...item }));
    }
    if (fetchPromise && !forceRefresh) {
      return fetchPromise;
    }

    fetchPromise = (async () => {
      try {
        const res = await fetch('/api/images', { cache: 'no-store' });
        const data = await parseApiJson(res);
        cachedImages = Array.isArray(data.images) ? data.images : [];
        loadedOnce = true;
        notifySubscribers();
        return cachedImages.map((item) => ({ ...item }));
      } finally {
        fetchPromise = null;
      }
    })();

    return fetchPromise;
  }

  function getCached() {
    return cachedImages.map((item) => ({ ...item }));
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    subscribers.add(fn);
    return () => subscribers.delete(fn);
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('이미지를 불러올 수 없습니다.'));
      img.src = src;
    });
  }

  function drawToRawCanvas(img) {
    let w = img.naturalWidth || img.width || 1;
    let h = img.naturalHeight || img.height || 1;
    if (Math.max(w, h) > MAX_DIM) {
      const scale = MAX_DIM / Math.max(w, h);
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      const tryFormat = (mime, quality, allowFallback) => {
        canvas.toBlob(
          (blob) => {
            if (blob && blob.size > 0) {
              resolve({ blob, contentType: blob.type || mime });
            } else if (allowFallback) {
              tryFormat('image/jpeg', 0.9, false);
            } else {
              reject(new Error('이미지 인코딩에 실패했습니다.'));
            }
          },
          mime,
          quality
        );
      };
      tryFormat('image/webp', 0.9, true);
    });
  }

  async function encodeCanvasRegion(rawCanvas, rect) {
    const rw = rawCanvas.width;
    const rh = rawCanvas.height;
    const sx = Math.max(0, Math.min(rw - 1, Math.round(rect.x * rw)));
    const sy = Math.max(0, Math.min(rh - 1, Math.round(rect.y * rh)));
    const sw = Math.max(1, Math.min(rw - sx, Math.round(rect.w * rw)));
    const sh = Math.max(1, Math.min(rh - sy, Math.round(rect.h * rh)));

    const out = document.createElement('canvas');
    out.width = sw;
    out.height = sh;
    out.getContext('2d').drawImage(rawCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const { blob, contentType } = await canvasToBlob(out);
    return { blob, width: sw, height: sh, contentType };
  }

  async function uploadNewFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(url);
      const rawCanvas = drawToRawCanvas(img);
      const { blob, width, height, contentType } = await encodeCanvasRegion(rawCanvas, {
        x: 0,
        y: 0,
        w: 1,
        h: 1,
      });

      const ext = contentType === 'image/jpeg' ? 'jpg' : 'webp';
      const baseName = (file.name || '이미지').replace(/\.[^.]+$/, '') || '이미지';
      const form = new FormData();
      form.append('file', new File([blob], `${baseName}.${ext}`, { type: contentType }));
      form.append('name', baseName);
      form.append('width', String(width));
      form.append('height', String(height));

      const res = await fetch('/api/images', { method: 'POST', body: form });
      const data = await parseApiJson(res);
      return data.image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  function setStatus(message, isError = false) {
    if (!ui) return;
    if (!message) {
      ui.status.hidden = true;
      ui.status.textContent = '';
      ui.status.classList.remove('is-error');
      return;
    }
    ui.status.hidden = false;
    ui.status.textContent = message;
    ui.status.classList.toggle('is-error', isError);
  }

  function setBusy(nextBusy) {
    busy = nextBusy;
    if (!ui) return;
    ui.cropSaveBtn.disabled = nextBusy;
    renderList();
  }

  function renderList() {
    if (!ui) return;
    ui.count.textContent = String(cachedImages.length);
    ui.list.innerHTML = '';

    if (cachedImages.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'cip-empty';
      empty.textContent = '아직 공용 이미지 묶음이 비어 있습니다. 위 영역에서 이미지를 추가해 주세요.';
      ui.list.appendChild(empty);
      return;
    }

    cachedImages.forEach((img, idx) => {
      const li = document.createElement('li');
      li.className = 'cip-item' + (img.id === managerOptions.selectedId ? ' is-selected' : '');
      li.dataset.id = img.id;
      li.draggable = !busy;

      li.addEventListener('dragstart', (e) => {
        if (busy) {
          e.preventDefault();
          return;
        }
        dragSourceId = img.id;
        li.classList.add('is-dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', img.id);
        }
      });

      li.addEventListener('dragend', () => {
        dragSourceId = null;
        li.classList.remove('is-dragging');
        ui.list.querySelectorAll('.cip-item').forEach((el) => el.classList.remove('is-drag-target'));
      });

      li.addEventListener('dragover', (e) => {
        if (!dragSourceId || dragSourceId === img.id) return;
        e.preventDefault();
        li.classList.add('is-drag-target');
      });

      li.addEventListener('dragleave', () => {
        li.classList.remove('is-drag-target');
      });

      li.addEventListener('drop', async (e) => {
        e.preventDefault();
        li.classList.remove('is-drag-target');
        const fromId = dragSourceId;
        dragSourceId = null;
        if (!fromId || fromId === img.id || busy) return;
        await moveImageById(fromId, img.id);
      });

      const handle = document.createElement('span');
      handle.className = 'cip-drag-handle';
      handle.title = '드래그하여 순서 변경';
      handle.textContent = '⋮⋮';

      const thumbWrap = document.createElement('div');
      thumbWrap.className = 'cip-thumb-wrap';
      const thumb = document.createElement('img');
      thumb.className = 'cip-thumb';
      thumb.src = img.url;
      thumb.alt = img.name;
      const badge = document.createElement('span');
      badge.className = 'cip-order-badge';
      badge.textContent = `#${idx + 1}`;
      thumbWrap.append(thumb, badge);

      const meta = document.createElement('div');
      meta.className = 'cip-meta';
      const nameEl = document.createElement('div');
      nameEl.className = 'cip-name';
      nameEl.textContent = img.name;
      const dimsEl = document.createElement('div');
      dimsEl.className = 'cip-dims';
      const sizeText = formatBytes(img.sizeBytes);
      dimsEl.textContent = `${img.width}×${img.height} (${formatRatio(img.width, img.height)})${sizeText ? ` · ${sizeText}` : ''}`;
      meta.append(nameEl, dimsEl);

      const actions = document.createElement('div');
      actions.className = 'cip-actions';

      if (typeof managerOptions.onSelect === 'function') {
        const selectBtn = document.createElement('button');
        selectBtn.type = 'button';
        selectBtn.className = 'cip-btn cip-btn-primary';
        selectBtn.textContent = '플레이';
        selectBtn.disabled = busy;
        selectBtn.addEventListener('click', () => {
          const picked = { ...img };
          const cb = managerOptions.onSelect;
          closeManager();
          cb(picked);
        });
        actions.appendChild(selectBtn);
      }

      const cropBtn = document.createElement('button');
      cropBtn.type = 'button';
      cropBtn.className = 'cip-btn';
      cropBtn.textContent = '자르기';
      cropBtn.disabled = busy;
      cropBtn.addEventListener('click', () => openCropForExisting(img));

      const upBtn = document.createElement('button');
      upBtn.type = 'button';
      upBtn.className = 'cip-btn cip-btn-icon';
      upBtn.textContent = '▲';
      upBtn.title = '위로 이동';
      upBtn.disabled = busy || idx === 0;
      upBtn.addEventListener('click', () => moveImageByOffset(idx, -1));

      const downBtn = document.createElement('button');
      downBtn.type = 'button';
      downBtn.className = 'cip-btn cip-btn-icon';
      downBtn.textContent = '▼';
      downBtn.title = '아래로 이동';
      downBtn.disabled = busy || idx === cachedImages.length - 1;
      downBtn.addEventListener('click', () => moveImageByOffset(idx, 1));

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'cip-btn cip-btn-danger';
      delBtn.textContent = '삭제';
      delBtn.disabled = busy;
      delBtn.addEventListener('click', () => deleteImage(img));

      actions.append(cropBtn, upBtn, downBtn, delBtn);
      li.append(handle, thumbWrap, meta, actions);
      ui.list.appendChild(li);
    });
  }

  async function commitReorder(nextOrder) {
    const prevOrder = cachedImages;
    cachedImages = nextOrder;
    renderList();
    notifySubscribers();

    try {
      const res = await fetch('/api/images/reorder', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: nextOrder.map((i) => i.id) }),
      });
      const data = await parseApiJson(res);
      cachedImages = data.images;
      renderList();
      notifySubscribers();
      setStatus('');
    } catch (err) {
      cachedImages = prevOrder;
      renderList();
      notifySubscribers();
      setStatus(`순서 변경 실패: ${err.message}`, true);
    }
  }

  async function moveImageByOffset(index, offset) {
    const target = index + offset;
    if (target < 0 || target >= cachedImages.length) return;
    const next = cachedImages.slice();
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await commitReorder(next);
  }

  async function moveImageById(fromId, toId) {
    const fromIdx = cachedImages.findIndex((i) => i.id === fromId);
    const toIdx = cachedImages.findIndex((i) => i.id === toId);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const next = cachedImages.slice();
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    await commitReorder(next);
  }

  async function deleteImage(img) {
    if (!window.confirm(`"${img.name}" 이미지를 공용 묶음에서 삭제할까요?`)) {
      return;
    }
    setBusy(true);
    setStatus('이미지를 삭제하는 중...');
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(img.id)}`, {
        method: 'DELETE',
      });
      await parseApiJson(res);
      cachedImages = cachedImages.filter((item) => item.id !== img.id);
      setStatus('');
      notifySubscribers();
    } catch (err) {
      setStatus(`삭제 실패: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  // --- Crop View ---
  function getCropPixelRect() {
    if (!cropState) return { sx: 0, sy: 0, sw: 0, sh: 0 };
    const { rawCanvas, rect } = cropState;
    const rw = rawCanvas.width;
    const rh = rawCanvas.height;
    const sx = Math.max(0, Math.min(rw - 1, Math.round(rect.x * rw)));
    const sy = Math.max(0, Math.min(rh - 1, Math.round(rect.y * rh)));
    const sw = Math.max(1, Math.min(rw - sx, Math.round(rect.w * rw)));
    const sh = Math.max(1, Math.min(rh - sy, Math.round(rect.h * rh)));
    return { sx, sy, sw, sh };
  }

  function applyAspectToCrop(ratio) {
    if (!cropState || !ratio) return;
    const { rawCanvas, rect } = cropState;
    const imgAspect = rawCanvas.width / rawCanvas.height;
    const normRatio = ratio / imgAspect;
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;

    let nw = rect.w;
    let nh = nw / normRatio;
    if (nh > 1) {
      nh = 1;
      nw = nh * normRatio;
    }
    if (nw > 1) {
      nw = 1;
      nh = nw / normRatio;
    }

    const minW = Math.min(0.9, MIN_CROP_PX / rawCanvas.width);
    const minH = Math.min(0.9, MIN_CROP_PX / rawCanvas.height);
    if (nw < minW) {
      nw = minW;
      nh = nw / normRatio;
    }
    if (nh < minH) {
      nh = minH;
      nw = nh * normRatio;
    }

    const nx = Math.max(0, Math.min(1 - nw, cx - nw / 2));
    const ny = Math.max(0, Math.min(1 - nh, cy - nh / 2));
    cropState.rect = { x: nx, y: ny, w: nw, h: nh };
  }

  function drawCropOverlay() {
    if (!ui || !cropState || ui.cropView.hidden) return;
    const imgEl = ui.cropImg;
    const canvas = ui.cropCanvas;
    const w = Math.max(1, Math.round(imgEl.clientWidth));
    const h = Math.max(1, Math.round(imgEl.clientHeight));
    if (w <= 1 || h <= 1) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const { rect } = cropState;
    const cx = rect.x * w;
    const cy = rect.y * h;
    const cw = rect.w * w;
    const ch = rect.h * h;

    ctx.fillStyle = 'rgba(5, 9, 18, 0.65)';
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(cx, cy, cw, ch);
    ctx.fill('evenodd');

    // Rule-of-thirds guides
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 2; i += 1) {
      const gx = Math.round(cx + (cw * i) / 3) + 0.5;
      const gy = Math.round(cy + (ch * i) / 3) + 0.5;
      ctx.moveTo(gx, cy);
      ctx.lineTo(gx, cy + ch);
      ctx.moveTo(cx, gy);
      ctx.lineTo(cx + cw, gy);
    }
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx + 1, cy + 1, Math.max(0, cw - 2), Math.max(0, ch - 2));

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
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.5;
    for (const [hx, hy] of handles) {
      const px = Math.max(4, Math.min(w - 4, hx));
      const py = Math.max(4, Math.min(h - 4, hy));
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.strokeRect(px - 4, py - 4, 8, 8);
    }

    ctx.restore();

    const { sw, sh } = getCropPixelRect();
    ui.cropDims.textContent = `${sw}×${sh} (${formatRatio(sw, sh)})`;
  }

  function fitCropStage() {
    if (!ui || !cropState || ui.cropView.hidden) return;
    const wrap = ui.cropStageWrap;
    const availW = Math.max(120, wrap.clientWidth - 20);
    const availH = Math.max(120, wrap.clientHeight - 20);
    const imgW = cropState.rawCanvas.width || 1;
    const imgH = cropState.rawCanvas.height || 1;
    const aspect = imgW / imgH;

    let fitW = availW;
    let fitH = fitW / aspect;
    if (fitH > availH) {
      fitH = availH;
      fitW = fitH * aspect;
    }

    ui.cropStage.style.width = `${Math.max(1, Math.floor(fitW))}px`;
    ui.cropStage.style.height = `${Math.max(1, Math.floor(fitH))}px`;
    drawCropOverlay();
  }

  function closeCropView() {
    if (cropState?.objectUrl) {
      URL.revokeObjectURL(cropState.objectUrl);
    }
    cropState = null;
    if (ui) {
      ui.modal.classList.remove('is-cropping');
      ui.cropStage.style.width = '';
      ui.cropStage.style.height = '';
      ui.cropView.hidden = true;
      ui.cropImg.removeAttribute('src');
    }
  }

  function openCropModal({ mode, id, name, rawCanvas, previewUrl, objectUrl }) {
    cropState = {
      mode,
      id: id || null,
      rawCanvas,
      objectUrl: objectUrl || null,
      rect: { x: 0, y: 0, w: 1, h: 1 },
      aspectRatio: null,
      drag: null,
    };

    ui.cropTitle.textContent = mode === 'create' ? '이미지 자르기 및 추가' : '이미지 자르기 편집';
    ui.cropNameInput.value = name || '이미지';
    ui.cropRatioBtns.forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.ratio === 'free');
    });

    ui.modal.classList.add('is-cropping');
    ui.cropView.hidden = false;
    ui.cropImg.onload = () => fitCropStage();
    ui.cropImg.src = previewUrl;
    requestAnimationFrame(() => fitCropStage());
  }

  async function openCropForFile(file) {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      const rawCanvas = drawToRawCanvas(img);
      const baseName = (file.name || '이미지').replace(/\.[^.]+$/, '') || '이미지';
      openCropModal({
        mode: 'create',
        name: baseName,
        rawCanvas,
        previewUrl: objectUrl,
        objectUrl,
      });
    } catch (err) {
      URL.revokeObjectURL(objectUrl);
      setStatus(err.message || '이미지를 불러올 수 없습니다.', true);
    }
  }

  async function openCropForExisting(image) {
    setBusy(true);
    setStatus('편집할 이미지를 불러오는 중...');
    try {
      const img = await loadImageElement(image.url);
      const rawCanvas = drawToRawCanvas(img);
      setStatus('');
      openCropModal({
        mode: 'edit',
        id: image.id,
        name: image.name,
        rawCanvas,
        previewUrl: image.url,
      });
    } catch (err) {
      setStatus(err.message || '이미지를 불러올 수 없습니다.', true);
    } finally {
      setBusy(false);
    }
  }

  async function saveCrop() {
    if (!cropState || busy) return;
    setBusy(true);
    setStatus('이미지를 저장하는 중...');

    try {
      const { blob, width, height, contentType } = await encodeCanvasRegion(
        cropState.rawCanvas,
        cropState.rect
      );
      const ext = contentType === 'image/jpeg' ? 'jpg' : 'webp';
      const name = ui.cropNameInput.value.trim() || '이미지';
      const form = new FormData();
      form.append('file', new File([blob], `${name}.${ext}`, { type: contentType }));
      form.append('name', name);
      form.append('width', String(width));
      form.append('height', String(height));

      if (cropState.mode === 'create') {
        const res = await fetch('/api/images', { method: 'POST', body: form });
        const data = await parseApiJson(res);
        cachedImages = [...cachedImages, data.image];
      } else {
        const res = await fetch(`/api/images/${encodeURIComponent(cropState.id)}`, {
          method: 'PUT',
          body: form,
        });
        const data = await parseApiJson(res);
        cachedImages = cachedImages.map((item) =>
          item.id === cropState.id ? data.image : item
        );
      }

      closeCropView();
      setStatus('');
      notifySubscribers();
    } catch (err) {
      setStatus(`저장 실패: ${err.message}`, true);
    } finally {
      setBusy(false);
    }
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []).filter(
      (f) => f && f.type && f.type.startsWith('image/')
    );
    if (files.length === 0) return;

    if (files.length === 1) {
      await openCropForFile(files[0]);
      return;
    }

    setBusy(true);
    let uploaded = 0;
    try {
      for (let i = 0; i < files.length; i += 1) {
        setStatus(`이미지 업로드 중 (${i + 1} / ${files.length})...`);
        const image = await uploadNewFile(files[i]);
        cachedImages = [...cachedImages, image];
        uploaded += 1;
        renderList();
      }
      setStatus(`${uploaded}장의 이미지를 묶음에 추가했습니다.`);
      notifySubscribers();
    } catch (err) {
      setStatus(`일괄 업로드 중 오류 (${uploaded}/${files.length} 완료): ${err.message}`, true);
      if (uploaded > 0) notifySubscribers();
    } finally {
      setBusy(false);
    }
  }

  function getCanvasPoint(e) {
    const rect = ui.cropCanvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
      w: Math.max(1, rect.width),
      h: Math.max(1, rect.height),
    };
  }

  function hitTestCropHandle(px, py, w, h) {
    const r = cropState.rect;
    const cx = r.x * w;
    const cy = r.y * h;
    const cw = r.w * w;
    const ch = r.h * h;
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

  function cursorForMode(mode) {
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

  function ensureUI() {
    if (ui) return ui;

    const backdrop = document.createElement('div');
    backdrop.className = 'cip-backdrop';
    backdrop.hidden = true;
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', '공용 이미지 묶음 편집');

    backdrop.innerHTML = `
      <div class="cip-modal">
        <div class="cip-header">
          <div class="cip-title-group">
            <div class="cip-title-row">
              <h2 class="cip-title">공용 이미지 묶음 편집</h2>
              <span class="cip-count">0</span>
            </div>
            <p class="cip-sub">여기에 저장한 이미지는 모든 게임에서 함께 사용할 수 있습니다.</p>
          </div>
          <button type="button" class="cip-close" aria-label="닫기">✕</button>
        </div>

        <div class="cip-body">
          <input type="file" class="cip-file-input" accept="image/*" multiple hidden />
          <div class="cip-dropzone" tabindex="0" role="button">
            <strong>클릭, 드래그 또는 붙여넣기(Ctrl+V)로 이미지 추가</strong>
            <span>1장 업로드 시 바로 자르기 화면이 열리며, 여러 장은 순서대로 추가 후 개별 자르기가 가능합니다.</span>
          </div>
          <div class="cip-status" hidden></div>
          <ul class="cip-list"></ul>
        </div>

        <div class="cip-footer">
          <span class="cip-footer-hint">드래그 또는 ▲/▼ 버튼으로 순서를 바꿀 수 있습니다.</span>
          <button type="button" class="cip-btn cip-done-btn">닫기</button>
        </div>

        <div class="cip-crop-view" hidden>
          <div class="cip-header">
            <div class="cip-title-group">
              <h2 class="cip-title cip-crop-title">이미지 자르기</h2>
              <p class="cip-sub">모서리나 영역을 드래그해 원하는 부분만 잘라 저장하세요.</p>
            </div>
            <button type="button" class="cip-close cip-crop-close" aria-label="자르기 닫기">✕</button>
          </div>
          <div class="cip-crop-body">
            <div class="cip-crop-stage-wrap">
              <div class="cip-crop-stage">
                <img class="cip-crop-img" alt="자르기 미리보기" />
                <canvas class="cip-crop-canvas"></canvas>
              </div>
            </div>
            <div class="cip-crop-toolbar">
              <div class="cip-ratio-group">
                <button type="button" class="cip-ratio-btn is-active" data-ratio="free">자유</button>
                <button type="button" class="cip-ratio-btn" data-ratio="1">1:1</button>
                <button type="button" class="cip-ratio-btn" data-ratio="1.3333">4:3</button>
                <button type="button" class="cip-ratio-btn" data-ratio="0.75">3:4</button>
                <button type="button" class="cip-ratio-btn" data-ratio="1.7778">16:9</button>
                <button type="button" class="cip-ratio-btn" data-ratio="0.5625">9:16</button>
              </div>
              <button type="button" class="cip-btn cip-crop-reset">전체 복원</button>
            </div>
            <div class="cip-crop-fields">
              <div class="cip-name-field">
                <label for="cip-name-input">이름</label>
                <input id="cip-name-input" type="text" class="cip-name-input" maxlength="80" />
              </div>
              <span class="cip-crop-dims"></span>
            </div>
          </div>
          <div class="cip-footer">
            <button type="button" class="cip-btn cip-crop-cancel">취소</button>
            <button type="button" class="cip-btn cip-btn-primary cip-crop-save">자르고 저장</button>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    ui = {
      backdrop,
      modal: backdrop.querySelector('.cip-modal'),
      count: backdrop.querySelector('.cip-count'),
      closeBtn: backdrop.querySelector('.cip-close'),
      doneBtn: backdrop.querySelector('.cip-done-btn'),
      fileInput: backdrop.querySelector('.cip-file-input'),
      dropzone: backdrop.querySelector('.cip-dropzone'),
      status: backdrop.querySelector('.cip-status'),
      list: backdrop.querySelector('.cip-list'),
      cropView: backdrop.querySelector('.cip-crop-view'),
      cropTitle: backdrop.querySelector('.cip-crop-title'),
      cropCloseBtn: backdrop.querySelector('.cip-crop-close'),
      cropStageWrap: backdrop.querySelector('.cip-crop-stage-wrap'),
      cropStage: backdrop.querySelector('.cip-crop-stage'),
      cropImg: backdrop.querySelector('.cip-crop-img'),
      cropCanvas: backdrop.querySelector('.cip-crop-canvas'),
      cropRatioBtns: Array.from(backdrop.querySelectorAll('.cip-ratio-btn')),
      cropResetBtn: backdrop.querySelector('.cip-crop-reset'),
      cropNameInput: backdrop.querySelector('.cip-name-input'),
      cropDims: backdrop.querySelector('.cip-crop-dims'),
      cropCancelBtn: backdrop.querySelector('.cip-crop-cancel'),
      cropSaveBtn: backdrop.querySelector('.cip-crop-save'),
    };

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop && !busy) {
        closeManager();
      }
    });

    ui.closeBtn.addEventListener('click', () => {
      if (!busy) closeManager();
    });
    ui.doneBtn.addEventListener('click', () => {
      if (!busy) closeManager();
    });

    ui.dropzone.addEventListener('click', () => {
      if (!busy) ui.fileInput.click();
    });
    ui.dropzone.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !busy) {
        e.preventDefault();
        ui.fileInput.click();
      }
    });
    ui.dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      ui.dropzone.classList.add('is-dragover');
    });
    ui.dropzone.addEventListener('dragleave', () => {
      ui.dropzone.classList.remove('is-dragover');
    });
    ui.dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      ui.dropzone.classList.remove('is-dragover');
      if (!busy && e.dataTransfer?.files) {
        await handleFiles(e.dataTransfer.files);
      }
    });

    ui.fileInput.addEventListener('change', async () => {
      if (ui.fileInput.files && ui.fileInput.files.length > 0) {
        const files = Array.from(ui.fileInput.files);
        ui.fileInput.value = '';
        await handleFiles(files);
      }
    });

    ui.cropCloseBtn.addEventListener('click', () => {
      if (!busy) closeCropView();
    });
    ui.cropCancelBtn.addEventListener('click', () => {
      if (!busy) closeCropView();
    });
    ui.cropSaveBtn.addEventListener('click', saveCrop);

    ui.cropResetBtn.addEventListener('click', () => {
      if (!cropState) return;
      cropState.rect = { x: 0, y: 0, w: 1, h: 1 };
      cropState.aspectRatio = null;
      ui.cropRatioBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.ratio === 'free'));
      drawCropOverlay();
    });

    ui.cropRatioBtns.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!cropState) return;
        const val = btn.dataset.ratio;
        cropState.aspectRatio = val === 'free' ? null : Number(val);
        ui.cropRatioBtns.forEach((b) => b.classList.toggle('is-active', b === btn));
        if (cropState.aspectRatio) {
          applyAspectToCrop(cropState.aspectRatio);
        }
        drawCropOverlay();
      });
    });

    ui.cropCanvas.addEventListener('pointerdown', (e) => {
      if (!cropState || ui.cropView.hidden) return;
      e.stopPropagation();
      ui.cropCanvas.setPointerCapture(e.pointerId);
      const pt = getCanvasPoint(e);
      const mode = hitTestCropHandle(pt.x, pt.y, pt.w, pt.h);
      cropState.drag = {
        mode,
        startNormX: pt.x / pt.w,
        startNormY: pt.y / pt.h,
        startRect: { ...cropState.rect },
      };
    });

    ui.cropCanvas.addEventListener('pointermove', (e) => {
      if (!cropState || ui.cropView.hidden) return;
      const pt = getCanvasPoint(e);
      if (!cropState.drag) {
        const hoverMode = hitTestCropHandle(pt.x, pt.y, pt.w, pt.h);
        ui.cropCanvas.style.cursor = cursorForMode(hoverMode);
        return;
      }

      const curX = pt.x / pt.w;
      const curY = pt.y / pt.h;
      const minW = Math.min(0.5, MIN_CROP_PX / cropState.rawCanvas.width);
      const minH = Math.min(0.5, MIN_CROP_PX / cropState.rawCanvas.height);
      const sr = cropState.drag.startRect;
      const mode = cropState.drag.mode;

      if (mode === 'move') {
        const dx = curX - cropState.drag.startNormX;
        const dy = curY - cropState.drag.startNormY;
        cropState.rect = {
          x: Math.max(0, Math.min(1 - sr.w, sr.x + dx)),
          y: Math.max(0, Math.min(1 - sr.h, sr.y + dy)),
          w: sr.w,
          h: sr.h,
        };
      } else if (mode === 'new') {
        let x1 = Math.min(cropState.drag.startNormX, curX);
        let y1 = Math.min(cropState.drag.startNormY, curY);
        let w = Math.max(minW, Math.abs(curX - cropState.drag.startNormX));
        let h = Math.max(minH, Math.abs(curY - cropState.drag.startNormY));
        if (cropState.aspectRatio) {
          const normRatio =
            cropState.aspectRatio / (cropState.rawCanvas.width / cropState.rawCanvas.height);
          h = w / normRatio;
          if (y1 + h > 1) {
            h = 1 - y1;
            w = h * normRatio;
          }
        }
        x1 = Math.max(0, Math.min(1 - w, x1));
        y1 = Math.max(0, Math.min(1 - h, y1));
        cropState.rect = {
          x: x1,
          y: y1,
          w: Math.min(1 - x1, w),
          h: Math.min(1 - y1, h),
        };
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

        if (cropState.aspectRatio) {
          const normRatio =
            cropState.aspectRatio / (cropState.rawCanvas.width / cropState.rawCanvas.height);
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

        cropState.rect = {
          x: Math.max(0, left),
          y: Math.max(0, top),
          w: Math.max(minW, Math.min(1 - Math.max(0, left), right - left)),
          h: Math.max(minH, Math.min(1 - Math.max(0, top), bottom - top)),
        };
      }

      drawCropOverlay();
    });

    function endCropDrag(e) {
      if (cropState?.drag) {
        cropState.drag = null;
        if (ui.cropCanvas.hasPointerCapture(e.pointerId)) {
          ui.cropCanvas.releasePointerCapture(e.pointerId);
        }
      }
    }
    ui.cropCanvas.addEventListener('pointerup', endCropDrag);
    ui.cropCanvas.addEventListener('pointercancel', endCropDrag);

    window.addEventListener(
      'keydown',
      (e) => {
        if (!ui || ui.backdrop.hidden) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          if (busy) return;
          if (!ui.cropView.hidden) {
            closeCropView();
          } else {
            closeManager();
          }
        }
      },
      true
    );

    window.addEventListener('paste', async (e) => {
      if (!ui || ui.backdrop.hidden || !ui.cropView.hidden || busy) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      const files = [];
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) files.push(f);
        }
      }
      if (files.length > 0) {
        e.preventDefault();
        await handleFiles(files);
      }
    });

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => {
        if (ui && !ui.backdrop.hidden && !ui.cropView.hidden) {
          fitCropStage();
        }
      });
      ro.observe(ui.cropStageWrap);
    }

    window.addEventListener('resize', () => {
      if (ui && !ui.backdrop.hidden && !ui.cropView.hidden) {
        fitCropStage();
      }
    });

    return ui;
  }

  async function openManager(options = {}) {
    managerOptions = options || {};
    ensureUI();
    closeCropView();
    setStatus('');
    ui.backdrop.hidden = false;
    renderList();

    try {
      await list(true);
      renderList();
    } catch (err) {
      setStatus(`목록 불러오기 실패: ${err.message}`, true);
    }

    if (options.startWithFiles && options.startWithFiles.length > 0) {
      await handleFiles(options.startWithFiles);
    }
  }

  function closeManager() {
    closeCropView();
    if (ui) {
      ui.backdrop.hidden = true;
    }
  }

  function readLocalLastImage(gameKey) {
    try {
      return localStorage.getItem(`crowgames:lastImage:${gameKey}`) || null;
    } catch {
      return null;
    }
  }

  function writeLocalLastImage(gameKey, imageId) {
    try {
      const key = `crowgames:lastImage:${gameKey}`;
      if (imageId) {
        localStorage.setItem(key, imageId);
      } else {
        localStorage.removeItem(key);
      }
    } catch {
      // Ignore storage failures.
    }
  }

  async function getLastImageId(gameKey) {
    if (!gameKey) return null;
    try {
      const res = await fetch(`/api/images/state?game=${encodeURIComponent(gameKey)}`, {
        cache: 'no-store',
      });
      const data = await parseApiJson(res);
      const id = data.lastImageId || null;
      writeLocalLastImage(gameKey, id);
      return id;
    } catch {
      return readLocalLastImage(gameKey);
    }
  }

  async function setLastImageId(gameKey, imageId) {
    if (!gameKey) return;
    const normalized = imageId || null;
    writeLocalLastImage(gameKey, normalized);
    try {
      await fetch('/api/images/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gameKey, imageId: normalized }),
        keepalive: true,
      });
    } catch {
      // Ignore network failures; localStorage still has the latest value.
    }
  }

  function getNextImage(images, currentId) {
    if (!Array.isArray(images) || images.length === 0) return null;
    const idx = currentId ? images.findIndex((item) => item.id === currentId) : -1;
    return images[idx >= 0 ? (idx + 1) % images.length : 0];
  }

  window.CrowImagePack = {
    list,
    getCached,
    subscribe,
    openManager,
    closeManager,
    getLastImageId,
    setLastImageId,
    getNextImage,
  };
})();
