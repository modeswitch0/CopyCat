/* CopyCat — Offscreen OCR & Image Preprocessing Engine */

let cachedWorker = null;
let cachedLang = null;
let workerInitPromise = null;
let activeTabId = null;

function sendProgress(status, progress) {
  chrome.runtime
    .sendMessage({
      type: 'OCR_PROGRESS',
      tabId: activeTabId,
      status,
      progress,
    })
    .catch(() => {});
}

function copyTextInOffscreen(text) {
  const ta = document.getElementById('clipboard-buffer');
  if (!ta) return false;
  ta.value = text;
  ta.focus();
  ta.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  }
}

function loadImage(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode captured screenshot.'));
    img.src = dataUrl;
  });
}

/**
 * Crops the selected region and applies smart preprocessing tailored for
 * screen & YouTube video text (upscaling, dark-background auto-inversion,
 * contrast stretching, and clean margin padding).
 */
function preprocessCrop(img, rect, mode = 'auto', enhanceVideoText = true) {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;

  const sx = Math.max(0, Math.floor(rect.nx * natW));
  const sy = Math.max(0, Math.floor(rect.ny * natH));
  const sw = Math.max(2, Math.min(natW - sx, Math.ceil(rect.nw * natW)));
  const sh = Math.max(2, Math.min(natH - sy, Math.ceil(rect.nh * natH)));

  // Upscale small video/UI selections so Tesseract LSTM sees crisp glyphs
  let scale = 1;
  if (sh < 55 || sw < 180) {
    scale = 3.2;
  } else if (sh < 130 || sw < 480) {
    scale = 2.5;
  } else if (sh < 280) {
    scale = 2.0;
  } else {
    scale = 1.5;
  }

  const maxTargetDim = 2400;
  const maxScaled = Math.max(sw * scale, sh * scale);
  if (maxScaled > maxTargetDim) {
    scale = maxTargetDim / Math.max(sw, sh);
  }
  scale = Math.max(1, scale);

  const dw = Math.max(2, Math.round(sw * scale));
  const dh = Math.max(2, Math.round(sh * scale));
  const pad = 28;

  // Draw raw scaled crop onto a working canvas first to inspect pixel stats
  const cropCanvas = document.createElement('canvas');
  cropCanvas.width = dw;
  cropCanvas.height = dh;
  const cropCtx = cropCanvas.getContext('2d', { willReadFrequently: true });
  cropCtx.imageSmoothingEnabled = true;
  cropCtx.imageSmoothingQuality = 'high';
  cropCtx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);

  const imgData = cropCtx.getImageData(0, 0, dw, dh);
  const data = imgData.data;
  const totalPixels = dw * dh;

  // Compute grayscale luminance, histogram, and border brightness
  const lum = new Uint8Array(totalPixels);
  const hist = new Uint32Array(256);
  let sumLum = 0;
  let borderSum = 0;
  let borderCount = 0;

  for (let y = 0; y < dh; y++) {
    const isBorderRow = y < 3 || y >= dh - 3;
    for (let x = 0; x < dw; x++) {
      const idx = y * dw + x;
      const p = idx * 4;
      const v = Math.round(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
      lum[idx] = v;
      hist[v]++;
      sumLum += v;
      if (isBorderRow || x < 3 || x >= dw - 3) {
        borderSum += v;
        borderCount++;
      }
    }
  }

  const meanLum = sumLum / totalPixels;
  const borderMean = borderCount > 0 ? borderSum / borderCount : meanLum;

  // Decide whether to invert (white/light text on dark YouTube video or dark-mode code editor)
  let shouldInvert = false;
  if (mode === 'invert') {
    shouldInvert = true;
  } else if (mode === 'raw') {
    shouldInvert = false;
  } else if (enhanceVideoText) {
    shouldInvert = borderMean < 126 || meanLum < 116;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = dw + pad * 2;
  outCanvas.height = dh + pad * 2;
  const outCtx = outCanvas.getContext('2d');

  if (mode === 'raw' || !enhanceVideoText) {
    // Minimal clean padding matching average border tone
    const bg = Math.round(borderMean);
    outCtx.fillStyle = `rgb(${bg}, ${bg}, ${bg})`;
    outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);

    if (shouldInvert) {
      for (let i = 0; i < data.length; i += 4) {
        data[i] = 255 - data[i];
        data[i + 1] = 255 - data[i + 1];
        data[i + 2] = 255 - data[i + 2];
      }
      cropCtx.putImageData(imgData, 0, 0);
      outCtx.fillStyle = `rgb(${255 - bg}, ${255 - bg}, ${255 - bg})`;
      outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
    }

    outCtx.drawImage(cropCanvas, pad, pad);
    return {
      dataUrl: outCanvas.toDataURL('image/png'),
      inverted: shouldInvert,
    };
  }

  // Enhanced grayscale + percentile contrast stretching for sharp OCR on compressed video
  let lo = 0;
  let hi = 255;
  const lowTarget = totalPixels * 0.02;
  const highTarget = totalPixels * 0.98;
  let acc = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowTarget) {
      lo = i;
      break;
    }
  }
  acc = 0;
  for (let i = 255; i >= 0; i--) {
    acc += hist[i];
    if (acc >= totalPixels - highTarget) {
      hi = i;
      break;
    }
  }
  const span = Math.max(24, hi - lo);

  for (let i = 0; i < totalPixels; i++) {
    let v = ((lum[i] - lo) * 255) / span;
    if (v < 0) v = 0;
    if (v > 255) v = 255;
    if (shouldInvert) {
      v = 255 - v;
    }
    // Gentle S-curve contrast boost without destroying anti-aliased glyph edges
    const n = v / 255;
    const boosted = Math.round((n < 0.5 ? 2 * n * n : 1 - 2 * (1 - n) * (1 - n)) * 255 * 0.45 + v * 0.55);
    const p = i * 4;
    data[p] = boosted;
    data[p + 1] = boosted;
    data[p + 2] = boosted;
    data[p + 3] = 255;
  }

  cropCtx.putImageData(imgData, 0, 0);

  // Clean bright white margin around enhanced dark-on-light text
  outCtx.fillStyle = '#FFFFFF';
  outCtx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  outCtx.drawImage(cropCanvas, pad, pad);

  return {
    dataUrl: outCanvas.toDataURL('image/png'),
    inverted: shouldInvert,
  };
}

function cleanRecognizedText(raw) {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/^\n+|\n+$/g, '');
}

async function getOrCreateWorker(lang) {
  if (cachedWorker && cachedLang === lang) {
    return cachedWorker;
  }

  // Wait if another init is currently running
  if (workerInitPromise) {
    try {
      await workerInitPromise;
    } catch {
      // Ignore prior error
    }
    if (cachedWorker && cachedLang === lang) {
      return cachedWorker;
    }
  }

  workerInitPromise = (async () => {
    if (cachedWorker) {
      try {
        await cachedWorker.terminate();
      } catch {
        // Ignore termination error
      }
      cachedWorker = null;
      cachedLang = null;
    }

    const options = {
      workerPath: chrome.runtime.getURL('vendor/tesseract/worker.min.js'),
      corePath: chrome.runtime.getURL('vendor/tesseract/core'),
      workerBlobURL: false,
      logger: (m) => {
        if (!m || !m.status) return;
        sendProgress(m.status, typeof m.progress === 'number' ? m.progress : 0);
      },
    };

    // English is bundled 100% locally for instant offline OCR.
    // Other languages download once from jsDelivr & cache in IndexedDB automatically.
    if (lang === 'eng') {
      options.langPath = chrome.runtime.getURL('vendor/tesseract/lang-data');
      options.cacheMethod = 'none';
    }

    sendProgress('initializing ocr engine', 0.1);

    // OEM 1 = LSTM_ONLY (matches our bundled *-lstm.wasm.js cores)
    const worker = await Tesseract.createWorker(lang, 1, options);
    cachedWorker = worker;
    cachedLang = lang;
    return worker;
  })();

  try {
    return await workerInitPromise;
  } finally {
    workerInitPromise = null;
  }
}

async function handleOcrRequest(message) {
  activeTabId = message.tabId ?? null;
  const language = message.language || 'eng';
  const mode = message.mode || 'auto';
  const enhanceVideoText = message.enhanceVideoText !== false;

  sendProgress('preparing image', 0.05);
  const img = await loadImage(message.screenshot);
  const processed = preprocessCrop(img, message.rect, mode, enhanceVideoText);

  const worker = await getOrCreateWorker(language);
  sendProgress('recognizing text', 0.2);

  const result = await worker.recognize(processed.dataUrl);
  const text = cleanRecognizedText(result?.data?.text || '');
  const confidence = Math.round(result?.data?.confidence || 0);

  let copied = false;
  if (text) {
    copied = copyTextInOffscreen(text);
  }

  return {
    ok: true,
    text,
    confidence,
    inverted: processed.inverted,
    mode,
    copied,
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.target !== 'offscreen') return false;

  if (message.type === 'OCR_REQUEST') {
    handleOcrRequest(message)
      .then((res) => sendResponse(res))
      .catch((err) => {
        console.error('[CopyCat Offscreen] OCR error:', err);
        sendResponse({
          ok: false,
          error: err?.message || 'OCR recognition failed. If using a non-English language for the first time, check your internet connection.',
        });
      });
    return true;
  }

  if (message.type === 'COPY_TO_CLIPBOARD') {
    const ok = copyTextInOffscreen(message.text || '');
    sendResponse({ ok });
    return false;
  }

  return false;
});
