/* CopyCat — Extension Popup Logic */

const DEFAULT_SETTINGS = {
  language: 'eng',
  enhanceVideoText: true,
  showYouTubeButton: true,
};

const btnCapture = document.getElementById('btn-capture');
const shortcutKbd = document.getElementById('shortcut-kbd');
const errorBanner = document.getElementById('error-banner');
const selectLang = document.getElementById('select-lang');
const toggleEnhance = document.getElementById('toggle-enhance');
const toggleYt = document.getElementById('toggle-yt');
const historyList = document.getElementById('history-list');
const btnClearHistory = document.getElementById('btn-clear-history');

function formatRelativeTime(ts) {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function showError(msg) {
  errorBanner.textContent = msg;
  errorBanner.hidden = false;
}

function hideError() {
  errorBanner.hidden = true;
}

async function saveSettingsPatch(patch) {
  const stored = await chrome.storage.local.get('settings');
  const next = { ...DEFAULT_SETTINGS, ...(stored.settings || {}), ...patch };
  await chrome.storage.local.set({ settings: next });
}

function renderHistory(items) {
  historyList.innerHTML = '';

  if (!items || items.length === 0) {
    btnClearHistory.hidden = true;
    const empty = document.createElement('div');
    empty.className = 'history-empty';
    empty.textContent =
      'No captures yet. Click "Capture Text from Screen" above, press the shortcut, or click the black cat icon inside any YouTube video.';
    historyList.appendChild(empty);
    return;
  }

  btnClearHistory.hidden = false;

  for (const item of items) {
    const el = document.createElement('div');
    el.className = 'history-item';

    const textEl = document.createElement('div');
    textEl.className = 'history-text';
    textEl.dir = 'auto';
    textEl.textContent = item.text;

    const footer = document.createElement('div');
    footer.className = 'history-footer';

    const meta = document.createElement('span');
    meta.className = 'history-meta';
    meta.title = item.pageTitle || '';
    meta.textContent = `${item.pageTitle || 'Web Page'} · ${formatRelativeTime(item.timestamp)}`;

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'history-copy-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(item.text);
      } catch {
        await chrome.runtime.sendMessage({ type: 'COPY_TEXT_OFFSCREEN', text: item.text });
      }
      copyBtn.textContent = 'Copied ✓';
      copyBtn.classList.add('copied');
      setTimeout(() => {
        copyBtn.textContent = 'Copy';
        copyBtn.classList.remove('copied');
      }, 1400);
    });

    footer.appendChild(meta);
    footer.appendChild(copyBtn);
    el.appendChild(textEl);
    el.appendChild(footer);
    historyList.appendChild(el);
  }
}

async function init() {
  // Display platform-native shortcut hint
  const isMac = navigator.platform.toUpperCase().includes('MAC');
  shortcutKbd.textContent = isMac ? '⌥⇧C' : 'Alt+Shift+C';

  // Load settings & history
  const stored = await chrome.storage.local.get(['settings', 'history']);
  const settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };

  selectLang.value = settings.language;
  toggleEnhance.checked = Boolean(settings.enhanceVideoText);
  toggleYt.checked = Boolean(settings.showYouTubeButton);

  renderHistory(Array.isArray(stored.history) ? stored.history : []);
}

btnCapture.addEventListener('click', async () => {
  hideError();
  btnCapture.disabled = true;
  try {
    const res = await chrome.runtime.sendMessage({ type: 'START_CAPTURE_FROM_POPUP' });
    if (res && res.ok) {
      window.close();
    } else {
      showError(res?.message || 'Unable to capture this tab.');
      btnCapture.disabled = false;
    }
  } catch (err) {
    showError(err?.message || 'Unable to start capture.');
    btnCapture.disabled = false;
  }
});

selectLang.addEventListener('change', () => {
  saveSettingsPatch({ language: selectLang.value });
});

toggleEnhance.addEventListener('change', () => {
  saveSettingsPatch({ enhanceVideoText: toggleEnhance.checked });
});

toggleYt.addEventListener('change', () => {
  saveSettingsPatch({ showYouTubeButton: toggleYt.checked });
});

btnClearHistory.addEventListener('click', async () => {
  await chrome.storage.local.set({ history: [] });
  renderHistory([]);
});

init();
