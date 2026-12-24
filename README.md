<div align="center">
  <img src="icons/icon128.png" alt="CopyCat logo" width="112" height="112">
  <h1>CopyCat</h1>
  <p><strong>Capture anything. Copy everything.</strong></p>
  <p>A Chrome extension that extracts text from videos, images, PDFs, and other on-screen content using OCR.</p>
  <p>
    <img alt="Chrome Extension" src="https://img.shields.io/badge/Platform-Chrome%20Extension-yellow?logo=googlechrome&logoColor=white">
    <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-blue">
    <img alt="OCR" src="https://img.shields.io/badge/OCR-Tesseract.js-orange">
  </p>
  <p>
    <img alt="Windows" src="https://img.shields.io/badge/Windows-supported-0078D4?logo=windows&logoColor=white">
    <img alt="macOS" src="https://img.shields.io/badge/macOS-supported-000000?logo=apple&logoColor=white">
    <img alt="Linux" src="https://img.shields.io/badge/Linux-supported-FCC624?logo=linux&logoColor=black">
  </p>
</div>

<p align="center">
  <img src="assets/copycat-showcase.jpg" alt="CopyCat feature and installation overview" width="100%">
</p>

> **Compatibility note:** CopyCat is a Google Chrome desktop extension. The operating-system badges refer to desktop systems that can run Google Chrome; CopyCat is not a separate Windows, macOS, or Linux application. Other Chromium-based browsers may work, but are not officially verified here.

## Features

- **Capture text from your screen** — select an area of the current page and extract its text.
- **YouTube player integration** — use the CopyCat cat button in the YouTube player to capture text shown in a video.
- **OCR powered by Tesseract.js** — recognize text in images and non-selectable page areas.
- **Video and dark-background enhancement** — improve recognition on small or low-contrast text, with raw and inverted retry options.
- **Recent copies** — keep and recopy up to 20 recent captures from the extension popup.
- **Offline-first English OCR** — English OCR uses bundled files and runs locally in Chrome. Additional language data can be downloaded and cached locally when selected.
- **Multiple ways to launch** — toolbar popup, keyboard shortcut, and right-click context menu.

## Installation

CopyCat is currently installed manually through Chrome Developer Mode. You do not need to build or compile the extension.

1. Download this repository using **Code → Download ZIP**.
2. Extract the downloaded ZIP file.
3. Open Google Chrome and visit `chrome://extensions/`.
4. Turn on **Developer mode**.
5. Click **Load unpacked**.
6. Select the extracted **CopyCat** project folder — the folder that contains `manifest.json`.
7. Pin CopyCat from Chrome's Extensions menu for quick access.

### Where to find the folder

The steps are the same on Windows, macOS, and Linux. When Chrome's folder picker opens, navigate to wherever you extracted the repository:

| Operating system | Example location |
|---|---|
| Windows | `Downloads\\CopyCat` |
| macOS | `~/Downloads/CopyCat` |
| Linux | `~/Downloads/CopyCat` |

Choose the folder containing `manifest.json`, not the `icons` or `popup` subfolder.

## How to use

### Capture text from a webpage

1. Open the webpage containing the text you want to copy.
2. Click the CopyCat toolbar icon and choose **Capture Text from Screen**, or use the keyboard shortcut.
3. Drag to select the area containing the text.
4. CopyCat runs OCR and copies the recognized text to your clipboard.

### Capture text from YouTube

1. Open a YouTube video.
2. Click the CopyCat cat button in the video player controls.
3. Select the area containing subtitles, code, or other visible text.
4. Paste the recognized text wherever you need it.

Press `Esc` to cancel an active selection.

## Keyboard shortcuts

| Operating system | Shortcut |
|---|---|
| Windows / Linux | `Alt + Shift + C` |
| macOS | `Option + Shift + C` |

You can view or change the shortcut at `chrome://extensions/shortcuts`.

## How it works

1. **Capture:** When you start a capture, CopyCat asks Chrome for a snapshot of the visible tab.
2. **Select:** A selection overlay lets you drag around the text you want to extract.
3. **Process:** The selected image is sent to the extension's local OCR processing page. CopyCat can upscale small text and try contrast enhancement for dark backgrounds.
4. **Recognize:** Tesseract.js reads the selected image and returns the recognized text.
5. **Copy and save:** CopyCat copies the result to your clipboard and stores recent captures in Chrome's local extension storage, where the popup can show them again.

## Privacy

English OCR uses the OCR engine and language data bundled with the extension and runs locally in Chrome. Captured screenshots are processed on your device rather than uploaded to a CopyCat server. If you choose an additional OCR language, its language data may be downloaded once and cached locally.

## Project structure

```text
CopyCat/
├── assets/
│   └── copycat-showcase.jpg
├── background/
│   └── service-worker.js
├── content/
│   ├── overlay.js
│   └── youtube.js
├── icons/
│   ├── icon.svg
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   └── icon128.png
├── offscreen/
│   ├── offscreen.html
│   └── offscreen.js
├── popup/
│   ├── popup.css
│   ├── popup.html
│   └── popup.js
├── vendor/
│   └── tesseract/
└── manifest.json
```

## Built with

- JavaScript, HTML, and CSS
- Chrome Extensions Manifest V3
- Tesseract.js and WebAssembly

## Development

This repository contains the unpacked extension source. After changing the code, open `chrome://extensions/` and click the reload icon on the CopyCat card to load the updated files.

## License

No license has been added yet. Unless a license is included, standard copyright applies and reuse or redistribution is not automatically permitted.
