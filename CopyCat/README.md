# CopyCat — Copy Text From Anywhere

**CopyCat** is a Manifest V3 Google Chrome extension with a sleek black cat icon that lets you select and copy text from anywhere on screen — including **inside YouTube videos**, images, PDFs, canvas elements, and non-selectable web pages.

## Features

- **Copy Text Inside YouTube Videos**: Includes a built-in black cat button right inside the YouTube video player bar. Clicking it automatically pauses the video, hides player controls for a clean snapshot, lets you drag a box around any text/code/subtitles, and copies it directly to your clipboard.
- **Works Everywhere**: Trigger via the black cat toolbar icon, keyboard shortcut (`Option+Shift+C` on Mac / `Alt+Shift+C` on Windows & Linux), or right-click menu (`CopyCat: Copy text from screen`).
- **Frozen Frame Selection**: Freezes the exact viewport frame the instant you trigger CopyCat so playing video text never disappears while you drag.
- **Smart Video & Dark-Mode Enhancement**: Automatically upscales small video text and inverts dark backgrounds (like YouTube coding tutorials, dark slides, and white subtitles) for sharp OCR accuracy, plus one-click **Retry (Raw / Inverted)** if you want to re-scan with different contrast.
- **Offline-First & Private**: English OCR runs 100% locally inside Chrome via bundled WebAssembly (`tesseract.js`) — your screenshots never leave your computer. Additional languages (Arabic, English + Arabic, Spanish, French, German, Japanese, Chinese, Korean, Russian, etc.) download once and cache locally.
- **Recent Copies History**: View and re-copy your last 20 captures straight from the popup.

## How to Install in Google Chrome

1. Open Chrome and navigate to `chrome://extensions/`.
2. Enable **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select this folder: `/Users/noufalasmari/Documents/CopyCat`.
5. Pin **CopyCat** (the black cat icon) to your Chrome toolbar from the puzzle-piece Extensions menu.

## How to Use

- **On YouTube**: Click the **black cat button** inside the video player controls (next to Subtitles / Settings), drag a box over any text in the video, and paste anywhere (`Cmd+V` / `Ctrl+V`).
- **On any webpage**: Click the black cat toolbar icon → **Capture Text from Screen**, press `Option+Shift+C` (`Alt+Shift+C`), or right-click → **CopyCat: Copy text from screen**.
- Press `Esc` at any time to cancel.
