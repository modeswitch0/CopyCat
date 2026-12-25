/* CopyCat — Full-Screen Frozen Snipping Overlay & Result Card (Shadow DOM isolated) */

(() => {
  if (window.__COPYCAT_OVERLAY_LOADED__) return;
  window.__COPYCAT_OVERLAY_LOADED__ = true;

  const HOST_ID = 'copycat-extension-host';
  const ICON_URL = chrome.runtime.getURL('icons/icon32.png');

  let hostEl = null;
  let shadowRoot = null;
  let currentSession = null; // { screenshot, settings, pageTitle, pageUrl, lastRect, lastMode, aborted }

  /* ---------- Styles (scoped strictly inside Shadow DOM) ---------- */

  const OVERLAY_STYLES = `
    :host {
      all: initial;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    .cc-root {
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      user-select: none;
      -webkit-user-select: none;
      overflow: hidden;
      cursor: crosshair;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    }

    .cc-bg-img {
      position: fixed;
      inset: 0;
      width: 100vw;
      height: 100vh;
      object-fit: fill;
      pointer-events: none;
      display: block;
    }

    .cc-dim-idle {
      position: fixed;
      inset: 0;
      background: rgba(10, 12, 18, 0.44);
      pointer-events: none;
      transition: opacity 0.12s ease;
    }

    .cc-selection {
      position: fixed;
      display: none;
      border: 2px solid #FFB703;
      border-radius: 4px;
      box-shadow: 0 0 0 99999px rgba(10, 12, 18, 0.56), 0 0 18px rgba(255, 183, 3, 0.35);
      pointer-events: none;
    }

    .cc-selection.active {
      display: block;
    }

    /* Corner accents */
    .cc-selection::before,
    .cc-selection::after {
      content: "";
      position: absolute;
      width: 10px;
      height: 10px;
      border: 2.5px solid #FFE17D;
      pointer-events: none;
    }
    .cc-selection::before {
      top: -3px;
      left: -3px;
      border-right: none;
      border-bottom: none;
      border-radius: 3px 0 0 0;
    }
    .cc-selection::after {
      bottom: -3px;
      right: -3px;
      border-left: none;
      border-top: none;
      border-radius: 0 0 3px 0;
    }

    .cc-dims {
      position: absolute;
      bottom: -26px;
      right: 0;
      background: rgba(16, 18, 26, 0.92);
      color: #FDE68A;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.02em;
      padding: 2px 7px;
      border-radius: 5px;
      border: 1px solid rgba(255, 183, 3, 0.35);
      white-space: nowrap;
      font-variant-numeric: tabular-nums;
    }

    /* Animated scan beam during OCR */
    .cc-scan-beam {
      display: none;
      position: absolute;
      left: 0;
      right: 0;
      height: 3px;
      background: linear-gradient(90deg, transparent, #FFB703, #FFF3B0, #FFB703, transparent);
      box-shadow: 0 0 14px 3px rgba(255, 183, 3, 0.7);
      animation: cc-scan 1.35s ease-in-out infinite;
    }
    .cc-selection.scanning .cc-scan-beam {
      display: block;
    }
    .cc-selection.scanning {
      background: rgba(255, 183, 3, 0.06);
    }

    @keyframes cc-scan {
      0% { top: 0%; opacity: 0.4; }
      15% { opacity: 1; }
      50% { top: calc(100% - 3px); opacity: 1; }
      85% { opacity: 1; }
      100% { top: 0%; opacity: 0.4; }
    }

    /* Top floating pill toolbar */
    .cc-toolbar {
      position: fixed;
      top: 18px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 10;
      display: flex;
      align-items: center;
      gap: 10px;
      background: rgba(15, 17, 24, 0.94);
      color: #F8FAFC;
      padding: 8px 14px;
      border-radius: 999px;
      border: 1px solid rgba(255, 183, 3, 0.35);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.45);
      backdrop-filter: blur(10px);
      cursor: default;
      font-size: 13px;
      line-height: 1;
    }

    .cc-toolbar img {
      width: 22px;
      height: 22px;
      border-radius: 5px;
      display: block;
    }

    .cc-toolbar-title {
      font-weight: 600;
      color: #FFFFFF;
    }

    .cc-toolbar-sub {
      color: #CBD5E1;
      font-size: 12.5px;
    }

    .cc-lang-badge {
      background: rgba(255, 183, 3, 0.16);
      color: #FFD166;
      border: 1px solid rgba(255, 183, 3, 0.35);
      border-radius: 999px;
      padding: 3px 8px;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .cc-cancel-btn {
      background: rgba(255, 255, 255, 0.09);
      color: #E2E8F0;
      border: 1px solid rgba(255, 255, 255, 0.15);
      border-radius: 999px;
      padding: 5px 10px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease;
    }
    .cc-cancel-btn:hover {
      background: rgba(239, 68, 68, 0.25);
      border-color: rgba(239, 68, 68, 0.5);
      color: #FFFFFF;
    }

    /* Scanning progress pill */
    .cc-progress-wrap {
      display: none;
      align-items: center;
      gap: 10px;
    }
    .cc-progress-wrap.visible {
      display: flex;
    }
    .cc-progress-bar-bg {
      width: 96px;
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      overflow: hidden;
    }
    .cc-progress-bar-fill {
      height: 100%;
      width: 12%;
      border-radius: 999px;
      background: linear-gradient(90deg, #FFB703, #FFE17D);
      transition: width 0.18s ease;
    }

    /* ---------- Non-blocking Result Card ---------- */

    .cc-card {
      position: fixed;
      right: 22px;
      bottom: 22px;
      width: 380px;
      max-width: calc(100vw - 32px);
      z-index: 2147483647;
      background: #12141C;
      color: #F1F5F9;
      border: 1px solid rgba(255, 183, 3, 0.34);
      border-radius: 14px;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.52), 0 0 0 1px rgba(255, 255, 255, 0.04) inset;
      overflow: hidden;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      animation: cc-card-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }

    @keyframes cc-card-in {
      from { opacity: 0; transform: translateY(14px) scale(0.97); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }

    .cc-card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 11px 14px;
      background: rgba(255, 255, 255, 0.03);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    }

    .cc-card-brand {
      display: flex;
      align-items: center;
      gap: 9px;
    }

    .cc-card-brand img {
      width: 24px;
      height: 24px;
      border-radius: 6px;
    }

    .cc-status-text {
      font-size: 13px;
      font-weight: 700;
      color: #FFFFFF;
    }

    .cc-status-text.ok {
      color: #4ADE80;
    }

    .cc-status-text.warn {
      color: #FBBF24;
    }

    .cc-status-text.err {
      color: #F87171;
    }

    .cc-close-x {
      background: transparent;
      border: none;
      color: #94A3B8;
      font-size: 19px;
      line-height: 1;
      width: 26px;
      height: 26px;
      border-radius: 6px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .cc-close-x:hover {
      background: rgba(255, 255, 255, 0.1);
      color: #FFFFFF;
    }

    .cc-card-body {
      padding: 12px 14px;
    }

    .cc-textarea {
      width: 100%;
      min-height: 92px;
      max-height: 230px;
      resize: vertical;
      background: #0B0D13;
      color: #F8FAFC;
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 9px;
      padding: 10px 11px;
      font-size: 13px;
      line-height: 1.5;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Segoe UI", sans-serif;
      outline: none;
      user-select: text;
      -webkit-user-select: text;
    }
    .cc-textarea:focus {
      border-color: #FFB703;
      box-shadow: 0 0 0 2px rgba(255, 183, 3, 0.2);
    }

    .cc-card-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 0 14px 12px;
      flex-wrap: wrap;
    }

    .cc-btn-group {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .cc-btn {
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.06);
      color: #E2E8F0;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 11px;
      border-radius: 8px;
      cursor: pointer;
      transition: all 0.14s ease;
    }
    .cc-btn:hover {
      background: rgba(255, 255, 255, 0.13);
      color: #FFFFFF;
    }
    .cc-btn:disabled {
      opacity: 0.5;
      cursor: wait;
    }

    .cc-btn-primary {
      background: linear-gradient(135deg, #FFB703, #F59E0B);
      border-color: transparent;
      color: #111318;
      font-weight: 700;
    }
    .cc-btn-primary:hover {
      background: linear-gradient(135deg, #FFC933, #FFB703);
      color: #090A0D;
    }

    .cc-meta {
      font-size: 11px;
      color: #94A3B8;
      margin-top: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
  `;

  /* ---------- Utilities ---------- */

  function removeExistingHost() {
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();
    hostEl = null;
    shadowRoot = null;
  }

  function createHost() {
    removeExistingHost();
    hostEl = document.createElement('div');
    hostEl.id = HOST_ID;
    hostEl.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    shadowRoot = hostEl.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = OVERLAY_STYLES;
    shadowRoot.appendChild(style);
    document.documentElement.appendChild(hostEl);
    return shadowRoot;
  }

  async function copyToClipboard(text) {
    if (!text) return false;
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback to offscreen document with clipboardWrite permission
      try {
        const res = await chrome.runtime.sendMessage({
          type: 'COPY_TEXT_OFFSCREEN',
          text,
        });
        return Boolean(res?.ok);
      } catch {
        return false;
      }
    }
  }

  function formatStatusLabel(status) {
    if (!status) return 'Reading text…';
    if (status.includes('loading tesseract')) return 'Starting OCR engine…';
    if (status.includes('loading language')) return 'Loading language model…';
    if (status.includes('initializing')) return 'Preparing OCR…';
    if (status.includes('recognizing')) return 'Reading text…';
    return 'Processing…';
  }

  /* ---------- Snipping Overlay ---------- */

  function openSnippingOverlay({ screenshot, settings, pageTitle, pageUrl }) {
    currentSession = {
      screenshot,
      settings: settings || { language: 'eng', enhanceVideoText: true },
      pageTitle: pageTitle || document.title,
      pageUrl: pageUrl || location.href,
      lastRect: null,
      lastMode: 'auto',
      aborted: false,
      scanning: false,
    };

    const rootShadow = createHost();
    hostEl.style.pointerEvents = 'auto';

    const root = document.createElement('div');
    root.className = 'cc-root';

    const bgImg = document.createElement('img');
    bgImg.className = 'cc-bg-img';
    bgImg.src = screenshot;
    bgImg.draggable = false;

    const dimIdle = document.createElement('div');
    dimIdle.className = 'cc-dim-idle';

    const selection = document.createElement('div');
    selection.className = 'cc-selection';
    const scanBeam = document.createElement('div');
    scanBeam.className = 'cc-scan-beam';
    const dimsBadge = document.createElement('div');
    dimsBadge.className = 'cc-dims';
    selection.appendChild(scanBeam);
    selection.appendChild(dimsBadge);

    const toolbar = document.createElement('div');
    toolbar.className = 'cc-toolbar';
    toolbar.innerHTML = `
      <img src="${ICON_URL}" alt="CopyCat" />
      <span class="cc-toolbar-title">CopyCat</span>
      <span class="cc-toolbar-sub" id="cc-hint">Drag over any text to copy</span>
      <div class="cc-progress-wrap" id="cc-progress-wrap">
        <span class="cc-toolbar-sub" id="cc-progress-label">Reading text…</span>
        <div class="cc-progress-bar-bg">
          <div class="cc-progress-bar-fill" id="cc-progress-fill"></div>
        </div>
      </div>
      <span class="cc-lang-badge">${escapeHtml((currentSession.settings.language || 'eng').toUpperCase())}</span>
      <button type="button" class="cc-cancel-btn" id="cc-cancel">Esc</button>
    `;

    root.appendChild(bgImg);
    root.appendChild(dimIdle);
    root.appendChild(selection);
    root.appendChild(toolbar);
    rootShadow.appendChild(root);

    const hintEl = toolbar.querySelector('#cc-hint');
    const progressWrap = toolbar.querySelector('#cc-progress-wrap');
    const progressLabel = toolbar.querySelector('#cc-progress-label');
    const progressFill = toolbar.querySelector('#cc-progress-fill');
    const cancelBtn = toolbar.querySelector('#cc-cancel');

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let curRect = { left: 0, top: 0, width: 0, height: 0 };

    function cleanup() {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('mousemove', onMouseMove, true);
      window.removeEventListener('mouseup', onMouseUp, true);
    }

    function cancelOverlay() {
      if (currentSession) currentSession.aborted = true;
      cleanup();
      removeExistingHost();
    }

    function onKeyDown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        cancelOverlay();
      }
    }

    cancelBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      cancelOverlay();
    });

    toolbar.addEventListener('mousedown', (e) => {
      e.stopPropagation();
    });

    root.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || currentSession.scanning) return;
      e.preventDefault();
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      curRect = { left: startX, top: startY, width: 0, height: 0 };
      dimIdle.style.opacity = '0';
      selection.classList.add('active');
      updateSelectionBox();
    });

    function updateSelectionBox() {
      selection.style.left = `${curRect.left}px`;
      selection.style.top = `${curRect.top}px`;
      selection.style.width = `${curRect.width}px`;
      selection.style.height = `${curRect.height}px`;
      dimsBadge.textContent = `${Math.round(curRect.width)} × ${Math.round(curRect.height)}`;
    }

    function onMouseMove(e) {
      if (!dragging) return;
      const x1 = Math.min(startX, e.clientX);
      const y1 = Math.min(startY, e.clientY);
      const x2 = Math.max(startX, e.clientX);
      const y2 = Math.max(startY, e.clientY);
      curRect = {
        left: x1,
        top: y1,
        width: x2 - x1,
        height: y2 - y1,
      };
      updateSelectionBox();
    }

    async function onMouseUp(e) {
      if (!dragging) return;
      dragging = false;

      if (curRect.width < 10 || curRect.height < 10) {
        // Accidental click — stay open so user can drag cleanly
        selection.classList.remove('active');
        dimIdle.style.opacity = '1';
        hintEl.textContent = 'Click and drag a box around the text';
        return;
      }

      const vw = window.innerWidth || document.documentElement.clientWidth || 1;
      const vh = window.innerHeight || document.documentElement.clientHeight || 1;

      const normRect = {
        nx: Math.max(0, Math.min(1, curRect.left / vw)),
        ny: Math.max(0, Math.min(1, curRect.top / vh)),
        nw: Math.max(0.001, Math.min(1, curRect.width / vw)),
        nh: Math.max(0.001, Math.min(1, curRect.height / vh)),
      };

      currentSession.lastRect = normRect;
      currentSession.scanning = true;
      root.style.cursor = 'wait';
      selection.classList.add('scanning');
      hintEl.style.display = 'none';
      progressWrap.classList.add('visible');
      progressLabel.textContent = 'Reading text…';
      progressFill.style.width = '18%';

      currentSession.onProgress = (status, progress) => {
        if (!progressLabel || !progressFill) return;
        progressLabel.textContent = formatStatusLabel(status);
        const pct = Math.max(12, Math.min(98, Math.round((progress || 0) * 100)));
        progressFill.style.width = `${pct}%`;
      };

      const res = await runOcrRequest(currentSession, 'auto');
      if (currentSession.aborted) return;

      cleanup();
      showResultCard(currentSession, res);
    }

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('mousemove', onMouseMove, true);
    window.addEventListener('mouseup', onMouseUp, true);
  }

  async function runOcrRequest(session, mode) {
    session.lastMode = mode;
    try {
      const res = await chrome.runtime.sendMessage({
        type: 'RUN_OCR',
        screenshot: session.screenshot,
        rect: session.lastRect,
        language: session.settings.language || 'eng',
        mode,
        pageTitle: session.pageTitle,
        pageUrl: session.pageUrl,
      });

      if (res && res.ok && res.text) {
        await copyToClipboard(res.text);
      }
      return res || { ok: false, error: 'No response from CopyCat OCR engine.' };
    } catch (err) {
      return { ok: false, error: err?.message || 'OCR request failed.' };
    }
  }

  /* ---------- Non-blocking Floating Result Card ---------- */

  function showResultCard(session, res) {
    const rootShadow = createHost();
    // Host doesn't block page clicks; only the card itself accepts pointer events
    hostEl.style.pointerEvents = 'none';

    const card = document.createElement('div');
    card.className = 'cc-card';
    card.style.pointerEvents = 'auto';

    const hasText = Boolean(res?.ok && res.text);
    const isErr = !res?.ok;

    const statusClass = isErr ? 'err' : hasText ? 'ok' : 'warn';
    const statusText = isErr
      ? 'Capture failed'
      : hasText
      ? 'Copied to clipboard!'
      : 'No text detected';

    const retryNextMode = res?.inverted ? 'raw' : 'invert';
    const retryLabel = res?.inverted ? 'Retry (Raw)' : 'Retry (Inverted)';

    card.innerHTML = `
      <div class="cc-card-header">
        <div class="cc-card-brand">
          <img src="${ICON_URL}" alt="CopyCat" />
          <span class="cc-status-text ${statusClass}" id="cc-card-status">${escapeHtml(statusText)}</span>
        </div>
        <button type="button" class="cc-close-x" id="cc-card-close" title="Close (Esc)">×</button>
      </div>
      <div class="cc-card-body">
        <textarea class="cc-textarea" id="cc-card-text" dir="auto" placeholder="${
          isErr
            ? escapeHtml(res.error || 'Something went wrong.')
            : 'No readable text found in that area. Try clicking Retry or selecting a tighter box around the text.'
        }">${escapeHtml(res?.text || '')}</textarea>
        <div class="cc-meta">
          <span id="cc-meta-left">${
            hasText
              ? `${res.text.length} chars · ${(session.settings.language || 'eng').toUpperCase()}`
              : isErr
              ? escapeHtml(res.error || '')
              : 'Tip: Select tightly around the text'
          }</span>
          <span>${hasText && res.confidence ? `${res.confidence}% confidence` : ''}</span>
        </div>
      </div>
      <div class="cc-card-actions">
        <div class="cc-btn-group">
          <button type="button" class="cc-btn cc-btn-primary" id="cc-btn-copy">${hasText ? 'Copy Again' : 'Copy'}</button>
          <button type="button" class="cc-btn" id="cc-btn-snip">Snip Again</button>
        </div>
        <button type="button" class="cc-btn" id="cc-btn-retry" title="Re-run OCR on the same box with different contrast">${retryLabel}</button>
      </div>
    `;

    rootShadow.appendChild(card);

    const textarea = card.querySelector('#cc-card-text');
    const statusEl = card.querySelector('#cc-card-status');
    const copyBtn = card.querySelector('#cc-btn-copy');
    const snipBtn = card.querySelector('#cc-btn-snip');
    const retryBtn = card.querySelector('#cc-btn-retry');
    const closeBtn = card.querySelector('#cc-card-close');

    function closeCard() {
      window.removeEventListener('keydown', onCardEsc, true);
      removeExistingHost();
    }

    function onCardEsc(e) {
      if (e.key === 'Escape') {
        closeCard();
      }
    }

    window.addEventListener('keydown', onCardEsc, true);
    closeBtn.addEventListener('click', closeCard);

    copyBtn.addEventListener('click', async () => {
      const value = textarea.value;
      if (!value) return;
      const ok = await copyToClipboard(value);
      copyBtn.textContent = ok ? 'Copied ✓' : 'Copy Failed';
      if (ok) {
        statusEl.textContent = 'Copied to clipboard!';
        statusEl.className = 'cc-status-text ok';
      }
      setTimeout(() => {
        copyBtn.textContent = 'Copy Again';
      }, 1500);
    });

    snipBtn.addEventListener('click', () => {
      closeCard();
      chrome.runtime.sendMessage({ type: 'START_CAPTURE_AGAIN' }).catch(() => {});
    });

    retryBtn.addEventListener('click', async () => {
      retryBtn.disabled = true;
      retryBtn.textContent = 'Reading…';
      statusEl.textContent = 'Re-scanning selection…';
      statusEl.className = 'cc-status-text warn';
      const nextRes = await runOcrRequest(session, retryNextMode);
      showResultCard(session, nextRes);
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- Runtime Listener ---------- */

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || !message.type) return false;

    if (message.type === 'OPEN_OVERLAY') {
      openSnippingOverlay(message);
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'OVERLAY_OCR_PROGRESS') {
      if (currentSession && typeof currentSession.onProgress === 'function') {
        currentSession.onProgress(message.status, message.progress);
      }
      return false;
    }

    return false;
  });
})();
