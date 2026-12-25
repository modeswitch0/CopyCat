/* CopyCat — Background Service Worker (Manifest V3) */

const DEFAULT_SETTINGS = {
  language: 'eng',
  enhanceVideoText: true,
  showYouTubeButton: true,
};

const MAX_HISTORY = 20;
const OFFSCREEN_URL = 'offscreen/offscreen.html';

let creatingOffscreenPromise = null;

/* ---------- Helpers ---------- */

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRestrictedUrl(url) {
  if (!url) return true;
  return (
    url.startsWith('chrome://') ||
    url.startsWith('chrome-extension://') ||
    url.startsWith('edge://') ||
    url.startsWith('about:') ||
    url.startsWith('devtools://') ||
    url.startsWith('view-source:') ||
    url.startsWith('https://chromewebstore.google.com/') ||
    url.startsWith('https://chrome.google.com/webstore/')
  );
}

async function getSettings() {
  const stored = await chrome.storage.local.get('settings');
  return { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
}

async function saveToHistory(entry) {
  if (!entry.text || !entry.text.trim()) return;
  const stored = await chrome.storage.local.get('history');
  const history = Array.isArray(stored.history) ? stored.history : [];
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    text: entry.text,
    pageTitle: entry.pageTitle || 'Web Page',
    pageUrl: entry.pageUrl || '',
    language: entry.language || 'eng',
    timestamp: Date.now(),
  };
  // Deduplicate if identical to the latest entry
  const filtered = history.filter((h) => h.text !== item.text);
  const next = [item, ...filtered].slice(0, MAX_HISTORY);
  await chrome.storage.local.set({ history: next });
}

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_URL);
  if (chrome.runtime.getContexts) {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [offscreenUrl],
    });
    if (existing.length > 0) return;
  }

  if (creatingOffscreenPromise) {
    await creatingOffscreenPromise;
    return;
  }

  creatingOffscreenPromise = chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ['WORKERS', 'CLIPBOARD'],
    justification: 'Run local Tesseract.js WebAssembly OCR and copy recognized text to clipboard.',
  });

  try {
    await creatingOffscreenPromise;
  } catch (err) {
    // Ignore if already exists in older Chrome without getContexts
    if (!String(err?.message || '').includes('Only a single offscreen')) {
      throw err;
    }
  } finally {
    creatingOffscreenPromise = null;
  }
}

async function flashBadge(text, color, tabId) {
  try {
    await chrome.action.setBadgeBackgroundColor({ color, tabId });
    await chrome.action.setBadgeText({ text, tabId });
    setTimeout(() => {
      chrome.action.setBadgeText({ text: '', tabId }).catch(() => {});
    }, 2200);
  } catch {
    // Ignore if tab closed
  }
}

/* ---------- Capture Orchestration ---------- */

async function startCaptureOnTab(tab, options = {}) {
  if (!tab || !tab.id) {
    return { ok: false, error: 'NO_ACTIVE_TAB', message: 'No active tab found.' };
  }

  if (isRestrictedUrl(tab.url)) {
    await flashBadge('!', '#E05252', tab.id);
    return {
      ok: false,
      error: 'RESTRICTED_PAGE',
      message: 'Chrome blocks screen capture on internal pages (like chrome:// or the Chrome Web Store). Try CopyCat on any website or YouTube video!',
    };
  }

  if (options.delayMs) {
    await sleep(options.delayMs);
  }

  try {
    // 1. Capture crisp full-viewport PNG snapshot (works on YouTube videos, canvas, PDFs, images!)
    const screenshot = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'png',
    });

    // 2. Inject overlay script if not already injected on this tab
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content/overlay.js'],
    });

    // 3. Open the frozen snipping overlay with current settings
    const settings = await getSettings();
    await chrome.tabs.sendMessage(tab.id, {
      type: 'OPEN_OVERLAY',
      screenshot,
      settings,
      pageTitle: tab.title || '',
      pageUrl: tab.url || '',
    });

    return { ok: true };
  } catch (err) {
    console.error('[CopyCat] startCaptureOnTab failed:', err);
    await flashBadge('!', '#E05252', tab.id);
    return {
      ok: false,
      error: 'CAPTURE_FAILED',
      message: err?.message || 'Could not capture this page. Try reloading the tab and capturing again.',
    };
  }
}

/* ---------- Extension Lifecycle & Triggers ---------- */

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'copycat-capture',
      title: 'CopyCat: Copy text from screen',
      contexts: ['page', 'image', 'video', 'frame', 'selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'copycat-capture' && tab) {
    await startCaptureOnTab(tab);
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'capture-text') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      await startCaptureOnTab(tab);
    }
  }
});

/* ---------- Message Router ---------- */

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return false;

  // Ignore messages intended exclusively for the offscreen document
  if (message.target === 'offscreen') return false;

  if (message.type === 'START_CAPTURE_FROM_POPUP') {
    (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab) {
        sendResponse({ ok: false, error: 'NO_ACTIVE_TAB', message: 'No active tab found.' });
        return;
      }
      if (isRestrictedUrl(tab.url)) {
        sendResponse({
          ok: false,
          error: 'RESTRICTED_PAGE',
          message: 'Chrome blocks screen capture on chrome:// pages and the Web Store. Open any website or YouTube video to use CopyCat!',
        });
        return;
      }
      // Acknowledge popup so it can close immediately, then capture cleanly
      sendResponse({ ok: true });
      await startCaptureOnTab(tab, { delayMs: 160 });
    })();
    return true;
  }

  if (message.type === 'START_CAPTURE_FROM_YOUTUBE') {
    (async () => {
      const tab = sender.tab;
      const result = await startCaptureOnTab(tab, { delayMs: 60 });
      sendResponse(result);
    })();
    return true;
  }

  if (message.type === 'START_CAPTURE_AGAIN') {
    (async () => {
      const tab = sender.tab;
      const result = await startCaptureOnTab(tab, { delayMs: 90 });
      sendResponse(result);
    })();
    return true;
  }

  if (message.type === 'RUN_OCR') {
    (async () => {
      try {
        await ensureOffscreenDocument();
        const settings = await getSettings();
        const language = message.language || settings.language || 'eng';
        const tabId = sender.tab?.id ?? null;

        const ocrResult = await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'OCR_REQUEST',
          screenshot: message.screenshot,
          rect: message.rect,
          language,
          mode: message.mode || 'auto',
          enhanceVideoText: settings.enhanceVideoText,
          tabId,
        });

        if (ocrResult && ocrResult.ok && ocrResult.text) {
          await saveToHistory({
            text: ocrResult.text,
            pageTitle: message.pageTitle || sender.tab?.title || '',
            pageUrl: message.pageUrl || sender.tab?.url || '',
            language,
          });
          if (tabId) {
            await flashBadge('✓', '#2EA043', tabId);
          }
        }

        sendResponse(ocrResult || { ok: false, error: 'No response from OCR engine.' });
      } catch (err) {
        console.error('[CopyCat] RUN_OCR failed:', err);
        sendResponse({
          ok: false,
          error: err?.message || 'OCR failed unexpectedly.',
        });
      }
    })();
    return true;
  }

  if (message.type === 'OCR_PROGRESS') {
    if (message.tabId) {
      chrome.tabs
        .sendMessage(message.tabId, {
          type: 'OVERLAY_OCR_PROGRESS',
          status: message.status,
          progress: message.progress,
        })
        .catch(() => {});
    }
    return false;
  }

  if (message.type === 'COPY_TEXT_OFFSCREEN') {
    (async () => {
      try {
        await ensureOffscreenDocument();
        const res = await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'COPY_TO_CLIPBOARD',
          text: message.text || '',
        });
        sendResponse(res || { ok: false });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || 'Copy failed' });
      }
    })();
    return true;
  }

  return false;
});
