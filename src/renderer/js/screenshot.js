/* ============================================================
   JOVQO Screenshot Studio — Visible / Full-Page / Region Crop
   + Full Canvas Annotation Editor (Pen, Rect, Arrow, Mosaic, Text, Undo)
   Fully bilingual (zh-CN / en)
   ============================================================ */

window.JovqoScreenshot = (function () {
  const t = (k, v) => window.JovqoI18n.t(k, v);
  let studioEl = null;
  let canvas = null;
  let ctx = null;
  let baseImg = null;
  let historyStack = [];
  let tool = 'pen';
  let color = '#d4af37';
  let lineWidth = 4;
  let isDrawing = false;
  let startX = 0;
  let startY = 0;
  let snapshotBeforeStroke = null;
  let onCloseCb = null;

  function open(captureResult, { startTool = 'pen', onClose } = {}) {
    studioEl = document.getElementById('shot-studio');
    if (!studioEl || !captureResult?.dataUrl) return;
    onCloseCb = onClose;
    tool = startTool;
    historyStack = [];

    window.jovqoAPI.setOverlayActive(true);
    studioEl.classList.remove('hidden');
    studioEl.innerHTML = `
      <div class="shot-toolbar">
        <div style="display:flex;align-items:center;gap:10px;">
          <strong style="color:var(--accent-bright);font-size:14px;">${t('shotStudioTitle')}</strong>
          <span style="font-size:12px;color:var(--text-muted);" id="shot-dim">${captureResult.width} × ${captureResult.height}</span>
        </div>
        <div class="shot-tools" id="shot-tools">
          <button class="btn-glass ${tool === 'crop' ? 'active' : ''}" data-tool="crop">${t('shotCrop')}</button>
          <button class="btn-glass ${tool === 'pen' ? 'active' : ''}" data-tool="pen">${t('shotPen')}</button>
          <button class="btn-glass ${tool === 'rect' ? 'active' : ''}" data-tool="rect">${t('shotRect')}</button>
          <button class="btn-glass ${tool === 'arrow' ? 'active' : ''}" data-tool="arrow">${t('shotArrow')}</button>
          <button class="btn-glass ${tool === 'mosaic' ? 'active' : ''}" data-tool="mosaic">${t('shotMosaic')}</button>
          <button class="btn-glass ${tool === 'text' ? 'active' : ''}" data-tool="text">${t('shotText')}</button>
          <input type="color" id="shot-color" value="${color}" style="width:30px;height:30px;border:none;background:none;cursor:pointer;" />
          <button class="btn-glass" id="shot-undo">${t('shotUndo')}</button>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <button class="btn-glass" id="shot-copy">${t('shotCopy')}</button>
          <button class="btn-gold" id="shot-save">${t('shotSave')}</button>
          <button class="btn-danger" id="shot-close">${t('shotClose')}</button>
        </div>
      </div>
      <div class="shot-stage">
        <div class="shot-canvas-wrap">
          <canvas id="shot-canvas"></canvas>
        </div>
      </div>
    `;

    canvas = document.getElementById('shot-canvas');
    ctx = canvas.getContext('2d', { willReadFrequently: true });

    baseImg = new Image();
    baseImg.onload = () => {
      canvas.width = baseImg.naturalWidth;
      canvas.height = baseImg.naturalHeight;
      ctx.drawImage(baseImg, 0, 0);
      pushHistory();
      document.getElementById('shot-dim').textContent = `${canvas.width} × ${canvas.height}`;
    };
    baseImg.src = captureResult.dataUrl;

    studioEl.querySelectorAll('[data-tool]').forEach(btn => {
      btn.onclick = () => {
        tool = btn.dataset.tool;
        studioEl.querySelectorAll('[data-tool]').forEach(b => {
          b.style.borderColor = b.dataset.tool === tool ? 'var(--accent-bright)' : '';
          b.style.color = b.dataset.tool === tool ? 'var(--accent-bright)' : '';
        });
      };
    });
    const activeBtn = studioEl.querySelector(`[data-tool="${tool}"]`);
    if (activeBtn) {
      activeBtn.style.borderColor = 'var(--accent-bright)';
      activeBtn.style.color = 'var(--accent-bright)';
    }

    document.getElementById('shot-color').oninput = (e) => { color = e.target.value; };
    document.getElementById('shot-undo').onclick = undo;
    document.getElementById('shot-copy').onclick = async () => {
      await window.jovqoAPI.copyImageToClipboard(canvas.toDataURL('image/png'));
      window.JovqoApp?.toast(t('shotCopiedToast'));
    };
    document.getElementById('shot-save').onclick = async () => {
      await window.jovqoAPI.saveScreenshot(canvas.toDataURL('image/png'), `jovqo-screenshot-${Date.now()}.png`);
    };
    document.getElementById('shot-close').onclick = close;

    canvas.onmousedown = onDown;
    canvas.onmousemove = onMove;
    canvas.onmouseup = onUp;
  }

  function close() {
    if (studioEl) {
      studioEl.classList.add('hidden');
      studioEl.innerHTML = '';
    }
    window.jovqoAPI.setOverlayActive(false);
    if (onCloseCb) onCloseCb();
  }

  function pushHistory() {
    historyStack.push(canvas.toDataURL('image/png'));
    if (historyStack.length > 25) historyStack.shift();
  }

  function undo() {
    if (historyStack.length <= 1) return;
    historyStack.pop();
    const prev = historyStack[historyStack.length - 1];
    const img = new Image();
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      const dim = document.getElementById('shot-dim');
      if (dim) dim.textContent = `${canvas.width} × ${canvas.height}`;
    };
    img.src = prev;
  }

  function getCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (canvas.width / rect.width),
      y: (e.clientY - rect.top) * (canvas.height / rect.height)
    };
  }

  function applyMosaic(cx, cy, radius = 16, block = 10) {
    const sx = Math.max(0, Math.floor(cx - radius));
    const sy = Math.max(0, Math.floor(cy - radius));
    const ex = Math.min(canvas.width, Math.ceil(cx + radius));
    const ey = Math.min(canvas.height, Math.ceil(cy + radius));
    for (let y = sy; y < ey; y += block) {
      for (let x = sx; x < ex; x += block) {
        const bw = Math.min(block, canvas.width - x);
        const bh = Math.min(block, canvas.height - y);
        const d = ctx.getImageData(x, y, bw, bh).data;
        let r = 0, g = 0, b = 0, cnt = d.length / 4;
        for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
        ctx.fillStyle = `rgb(${Math.round(r / cnt)},${Math.round(g / cnt)},${Math.round(b / cnt)})`;
        ctx.fillRect(x, y, bw, bh);
      }
    }
  }

  function drawArrow(x1, y1, x2, y2) {
    const headLen = 18;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - headLen * Math.cos(angle - Math.PI / 6), y2 - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - headLen * Math.cos(angle + Math.PI / 6), y2 - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
  }

  function onDown(e) {
    const { x, y } = getCoords(e);
    if (tool === 'text') {
      const txt = window.prompt(t('shotTextPrompt'));
      if (txt) {
        ctx.font = 'bold 26px "PingFang SC", "Microsoft YaHei", sans-serif';
        ctx.fillStyle = color;
        ctx.shadowColor = 'rgba(0,0,0,0.65)';
        ctx.shadowBlur = 4;
        ctx.fillText(txt, x, y);
        ctx.shadowBlur = 0;
        pushHistory();
      }
      return;
    }
    isDrawing = true;
    startX = x;
    startY = y;
    snapshotBeforeStroke = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (tool === 'pen') {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    } else if (tool === 'mosaic') {
      applyMosaic(x, y);
    }
  }

  function onMove(e) {
    if (!isDrawing) return;
    const { x, y } = getCoords(e);
    if (tool === 'pen') {
      ctx.lineTo(x, y);
      ctx.stroke();
    } else if (tool === 'mosaic') {
      applyMosaic(x, y);
    } else if (tool === 'rect' || tool === 'arrow' || tool === 'crop') {
      ctx.putImageData(snapshotBeforeStroke, 0, 0);
      if (tool === 'rect') {
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.strokeRect(startX, startY, x - startX, y - startY);
      } else if (tool === 'arrow') {
        drawArrow(startX, startY, x, y);
      } else if (tool === 'crop') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const rx = Math.min(startX, x), ry = Math.min(startY, y);
        const rw = Math.abs(x - startX), rh = Math.abs(y - startY);
        ctx.putImageData(snapshotBeforeStroke, 0, 0, rx, ry, rw, rh);
        ctx.strokeStyle = '#f3d37a';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(rx, ry, rw, rh);
        ctx.setLineDash([]);
      }
    }
  }

  function onUp(e) {
    if (!isDrawing) return;
    isDrawing = false;
    const { x, y } = getCoords(e);
    if (tool === 'crop') {
      const rx = Math.round(Math.min(startX, x));
      const ry = Math.round(Math.min(startY, y));
      const rw = Math.round(Math.abs(x - startX));
      const rh = Math.round(Math.abs(y - startY));
      ctx.putImageData(snapshotBeforeStroke, 0, 0);
      if (rw > 16 && rh > 16) {
        const cropped = ctx.getImageData(rx, ry, rw, rh);
        canvas.width = rw;
        canvas.height = rh;
        ctx.putImageData(cropped, 0, 0);
        document.getElementById('shot-dim').textContent = `${rw} × ${rh}`;
        pushHistory();
      }
      return;
    }
    pushHistory();
  }

  return { open, close };
})();
