/* CopyCat — Native Black Cat Button inside YouTube Video Player */

(() => {
  const BTN_ID = 'copycat-yt-player-btn';
  const STYLE_ID = 'copycat-yt-helper-style';

  let showButtonSetting = true;
  let observer = null;

  function ensureHelperStyle() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${BTN_ID} {
        display: inline-flex !important;
        align-items: center;
        justify-content: center;
        vertical-align: top;
        position: relative;
        width: 48px;
        height: 100%;
        padding: 0;
        opacity: 0.92;
        transition: opacity 0.15s ease, transform 0.15s ease;
      }
      #${BTN_ID}:hover {
        opacity: 1;
      }
      #${BTN_ID}:hover .cc-yt-eye {
        fill: #FFB703;
      }
      #${BTN_ID} svg {
        width: 24px;
        height: 24px;
        display: block;
      }
      /* Temporarily hides YouTube hover UI for 1 frame so the video text snapshot is spotless */
      .copycat-clean-frame .ytp-chrome-top,
      .copycat-clean-frame .ytp-chrome-bottom,
      .copycat-clean-frame .ytp-gradient-top,
      .copycat-clean-frame .ytp-gradient-bottom,
      .copycat-clean-frame .ytp-tooltip,
      .copycat-clean-frame .ytp-bezel-text-wrapper,
      .copycat-clean-frame .ytp-bezel {
        opacity: 0 !important;
        visibility: hidden !important;
        transition: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  function createCatButton() {
    const btn = document.createElement('button');
    btn.id = BTN_ID;
    btn.type = 'button';
    btn.className = 'ytp-button';
    btn.title = 'CopyCat: Copy text from video (Alt+Shift+C)';
    btn.setAttribute('aria-label', 'CopyCat: Copy text from video');
    btn.innerHTML = `
      <svg viewBox="0 0 36 36" width="24" height="24" aria-hidden="true">
        <!-- Sleek cat silhouette matching YouTube white player icons -->
        <path fill="#FFFFFF" d="
          M 9.2 15.8
          C 8.2 12.2, 8.0 8.2, 9.4 5.9
          C 10.0 5.0, 11.2 5.0, 12.2 5.8
          C 14.0 7.1, 15.6 9.1, 16.6 10.6
          C 17.3 10.4, 18.7 10.4, 19.4 10.6
          C 20.4 9.1, 22.0 7.1, 23.8 5.8
          C 24.8 5.0, 26.0 5.0, 26.6 5.9
          C 28.0 8.2, 27.8 12.2, 26.8 15.8
          C 28.2 17.7, 28.6 20.1, 27.8 22.7
          C 26.6 26.3, 22.8 29.0, 18.0 29.0
          C 13.2 29.0, 9.4 26.3, 8.2 22.7
          C 7.4 20.1, 7.8 17.7, 9.2 15.8 Z
        "/>
        <!-- Expressive eyes (turn golden-amber on hover) -->
        <ellipse class="cc-yt-eye" cx="13.8" cy="18.6" rx="2.3" ry="1.8" fill="#181818"/>
        <ellipse class="cc-yt-eye" cx="22.2" cy="18.6" rx="2.3" ry="1.8" fill="#181818"/>
        <!-- Tiny nose -->
        <polygon points="16.8,21.8 19.2,21.8 18.0,23.2" fill="#181818"/>
      </svg>
    `;

    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const player = btn.closest('.html5-video-player') || document.querySelector('.html5-video-player');
      const video = player?.querySelector('video') || document.querySelector('video');

      // Pause video so text stays perfectly still while user copies
      if (video && !video.paused) {
        try {
          video.pause();
        } catch {
          // Ignore
        }
      }

      // Hide YouTube controls cleanly for the snapshot frame
      if (player) {
        player.classList.add('copycat-clean-frame');
      }

      // Wait two animation frames so the DOM repaints without controls
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

      try {
        await chrome.runtime.sendMessage({ type: 'START_CAPTURE_FROM_YOUTUBE' });
      } catch {
        // Ignore if extension reloaded
      } finally {
        // Restore YouTube controls immediately after snapshot
        setTimeout(() => {
          if (player) player.classList.remove('copycat-clean-frame');
        }, 120);
      }
    });

    return btn;
  }

  function injectOrRemoveButton() {
    const existing = document.getElementById(BTN_ID);
    if (!showButtonSetting) {
      if (existing) existing.remove();
      return;
    }

    ensureHelperStyle();
    const rightControls = document.querySelector('.ytp-right-controls');
    if (!rightControls) return;
    if (existing && rightControls.contains(existing)) return;
    if (existing) existing.remove();

    const btn = createCatButton();
    rightControls.insertBefore(btn, rightControls.firstChild);
  }

  async function init() {
    try {
      const stored = await chrome.storage.local.get('settings');
      if (stored.settings && typeof stored.settings.showYouTubeButton === 'boolean') {
        showButtonSetting = stored.settings.showYouTubeButton;
      }
    } catch {
      // Default true
    }

    injectOrRemoveButton();

    window.addEventListener('yt-navigate-finish', () => {
      setTimeout(injectOrRemoveButton, 250);
    });

    observer = new MutationObserver(() => {
      if (showButtonSetting && !document.getElementById(BTN_ID)) {
        injectOrRemoveButton();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.settings?.newValue) {
        const nextVal = changes.settings.newValue.showYouTubeButton;
        if (typeof nextVal === 'boolean') {
          showButtonSetting = nextVal;
          injectOrRemoveButton();
        }
      }
    });
  }

  init();
})();
