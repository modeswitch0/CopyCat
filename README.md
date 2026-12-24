<div align="center">
  <img src="https://raw.githubusercontent.com/modeswitch0/CopyCat/main/assets/copycat-logo.png" alt="CopyCat cat logo" width="120" height="120">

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
  <img src="./assets/copycat-showcase.jpg" alt="CopyCat features and installation overview" width="100%">
</p>

> **Compatibility:** CopyCat is a Chrome desktop extension. The operating-system badges indicate that it can be installed in desktop Chrome on Windows, macOS, and Linux. It is not a separate native application for each operating system.

## Features

- **Screen text capture** — select an area of the visible webpage and extract its text.
- **YouTube integration** — use the CopyCat button in the YouTube player to capture text displayed in a video.
- **OCR with Tesseract.js** — recognize text in images and other non-selectable content.
- **Text enhancement** — retry recognition with image processing options for small, dark, or low-contrast text.
- **Recent copies** — access and copy recent OCR results from the extension popup.
- **Local OCR processing** — OCR runs in the browser using the extension's bundled engine and language data. Additional language data may be downloaded when selected.
- **Quick launch options** — use the toolbar popup, keyboard shortcut, or context menu.

## Installation

CopyCat is currently distributed as an unpacked Chrome extension. No build step is required.

1. On this repository page, click **Code → Download ZIP**.
2. Extract the downloaded ZIP file.
3. Open Google Chrome and go to `chrome://extensions/`.
4. Enable **Developer mode**.
5. Click **Load unpacked**.
6. Select the extracted **CopyCat** folder — the folder containing `manifest.json`.
7. Pin CopyCat from Chrome's Extensions menu for convenient access.

### Supported desktop operating systems

The installation steps are the same on:

- **Windows** — use the folder where you extracted the ZIP, for example `Downloads\CopyCat`.
- **macOS** — for example `~/Downloads/CopyCat`.
- **Linux** — for example `~/Downloads/CopyCat`.

Select the project root containing `manifest.json`, not a subfolder such as `assets`, `icons`, or `popup`.

## How to use

### Capture text from a webpage

1. Open the webpage containing the text you want to copy.
2. Click the CopyCat toolbar icon and choose **Capture Text from Screen**, or use the keyboard shortcut.
3. Drag to select the area containing the text.
4. CopyCat processes the selected area with OCR and copies the recognized text to the clipboard.

### Capture text from YouTube

1. Open a YouTube video.
2. Click the CopyCat button in the video player controls.
3. Select the area containing subtitles, code, or other visible text.
4. Paste the recognized text wherever you need it.

Press `Esc` to cancel an active selection.

## Keyboard shortcut

| Operating system | Shortcut |
|---|---|
| Windows / Linux | `Alt + Shift + C` |
| macOS | `Option + Shift + C` |

You can view or change the shortcut at `chrome://extensions/shortcuts`.

## How it works

1. **Capture:** CopyCat requests a screenshot of the currently visible tab through Chrome's extension APIs.
2. **Select:** A selection overlay lets you drag around the part of the screen containing the text.
3. **Prepare:** The selected image is passed to the extension's local OCR page for processing and enhancement.
4. **Recognize:** Tesseract.js analyzes the image and returns the recognized text.
5. **Copy and save:** CopyCat copies the result to the clipboard and saves recent captures in Chrome extension storage so they can be accessed from the popup.

## Privacy

OCR processing is performed locally in Chrome using the extension's OCR engine and bundled English language data. Captured screen content is processed on your device rather than sent to a CopyCat server. If you select another OCR language, the corresponding language data may need to be downloaded and cached locally.

## Project structure

```text
CopyCat/
├── assets/
│   ├── copycat-logo.png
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

After editing the extension's source files, open `chrome://extensions/` and click the reload icon on the CopyCat extension card to load your changes.

## License

No license has been added to this repository. Unless a license is added, standard copyright applies; others do not automatically receive permission to reuse, modify, or redistribute the code.
