<div align="center">

<img src="build/icon.png" width="96" alt="PixPeel">

# PixPeel

**Split every element out of a screenshot or image and save it as a transparent PNG sticker.**

English · [简体中文](README.md) · [Web version](https://lertone.github.io/PixPeel/)

</div>

Press a hotkey → drag a region (or just click an element on screen) → elements are split automatically → pick the ones you want → saved to your library.
Everything runs locally. No uploads, no account.

## Web version (no install)

Open **https://lertone.github.io/PixPeel/** in a browser:

- **Extract**: import / paste / built-in sample, auto split, pick, wand, optional AI pick (SlimSAM).
- **Library**: sign in with a local nickname to keep elements per account; multi-select, download, delete.
- **Board**: images, text and basic shapes, move / scale / rotate, export PNG, auto-save.
- Three areas in the top bar, works on phones; images stay in the browser and data lives in IndexedDB, never uploaded.
- The web app is available in **Chinese and English**; use the language button in the top bar. Your choice is remembered.
- The desktop app handles system-wide capture, click-pick, batch splitting and HD repair; the web version is for opening anywhere and quickly splitting or composing.

## Features

- **Capture mode**: the screen dims, drag a region, elements are split automatically, pick and save as transparent PNGs.
- **Batch splitting**: import several images at once — each is split automatically and every element lands in one list; the images are tiled on a contact sheet so you can scan the whole batch and zoom in on the details.
- **Click-to-extract mode**: the screen stays as it is; hover highlights an element, click saves it straight to the library. Click as many as you like.
- **Import images**: button, drag & drop, or `Ctrl+V`.
- **Refine tools**: Pick / Wand / Lasso / **AI subject**. The default is SlimSAM quantized / full precision (Apache-2.0, click-to-cut, downloaded and cached on first use). Silueta (U²-Net general subject, 44 MB, Apache-2.0) is an optional model downloaded from the AI panel. Export layered SVG.
- **Video matting (1.5.0, Beta)**: the “Video matte” page imports a video and runs RVM (MobileNetV3 fp32, about 15 MB, GPL-3.0, downloaded on demand) frame by frame. Recurrent states keep it temporally stable, and full-body / distant shots work better than MODNet. Choose 1080 / 720 / 480 / original, 12–30 fps and edge feathering; 9:16 videos are fully fitted. Export a **PNG sequence ZIP**, a **transparent GIF**, or a short **APNG**, with file sizes shown. Everything stays local.
- **Element preview**: every element card has a zoom button in its bottom-right corner. It opens a panel with a vertical strip of thumbnails on the left and one enlarged element on the right — scroll to zoom around the pointer, middle-drag to pan, double-click to reset; scroll the strip or step with ↑ ↓ / PageUp / PageDown, toggle the current element with Space (the same state as the element list), and close with Esc. The eraser button lets you paint away unwanted parts with an adjustable brush, and Ctrl+Z (or the ↶ button) undoes the last stroke.
- **Board**: compose pictures from library elements or imported images; pick canvas size and a transparent / solid / image background (the image always sits at the very bottom, cover or contain) with a screen eyedropper for colours. Dragging an element near a canvas edge, a centre line or another element's real pixel edge snaps it into place with dashed guides. Add **text** with eight bundled open-source fonts, import your own local fonts or download more in-app; size, line height, letter spacing, angle and scale all have sliders, and scrolling over a slider or number field adjusts it. New text inherits the last font and style. With a single element selected, the small “↑” at the top-right brings it to the front and the “↓” at the bottom-right sends it to the back. A preview button opens a board-element preview just like the Extract page preview — no checkboxes, and image elements can be erased too. The left material panel can be dragged wider; material tiles gain preview / delete buttons on hover and can be resized with Ctrl+wheel or the − / + buttons in the header. Export PNG / JPG or save back to the library. **Basic vector shapes** (rect, rounded rect, ellipse, line, arrow, triangle, star) can be resized independently by dragging the edge midpoints; the floating panel shows width / height, fill and stroke colour.
- **Adjustable workspace**: drag the divider between the Extract stage and the element panel to fit more columns; resize the Library cards with Ctrl+wheel or the − / + buttons; collapse the left navigation rail into a slim strip and the main area grows to fill the space. All widths and zoom levels are remembered.
- **Undo / zoom / shortcuts**: Ctrl+Z / Ctrl+Shift+Z on both the Extract page and the Board, wheel zoom, Space-drag pan; every shortcut is listed in Settings.
- **Enhance**: the library flags low-res items and upscales + sharpens them locally, saving a new `-HD` file and keeping the original. Since 1.3.0 the manual “HD” button uses a bundled Real-ESRGAN general 4x model (about 4.8 MB, shipped with the installer, WebGPU first, fully offline), so text and edges on small elements stay much sharper; automatic HD on save keeps the fast classical path, and the model can be switched off in Settings.
- **Edge smoothing**: on export, small gaps along the edge are filled, enclosed holes are closed and the alpha transition is smoothed — no more broken outlines or stair-stepped jaggies. Pure local math; can be switched off in Settings. The “Gap repair width” setting controls how wide a break may be (4 px by default); the wider, the more likely two very close elements get merged.
- **Library**: click to copy, reveal in folder, delete to the recycle bin (with a 3-second undo), or clear all. New PNGs go to `PixPeel/PNG` and SVGs to `PixPeel/SVG` — no more timestamp folders; old folders are migrated on startup. Checkboxes are always visible for batch selection and deletion.
- **SVG library / canvas**: layered SVGs live in `PixPeel/SVG`. Clicking one opens a clean inline preview window with pause/resume; use “Edit” to open the canvas. The canvas can show/hide, move, scale, rotate, tint and resize each layer, then export a layer as a transparent PNG. Paste SVG code to open it or save it straight to the library; `<animate>` / `<style>` animations are preserved, with replay and pause buttons, and multiple SVGs (including animations) can be mixed on one canvas from the left asset rail.
- **Drag images in**: drop an image from the desktop onto the working area, or straight onto a rail button — “Extract” splits it, “Library” stores it, “Board” takes it as a material, “SVG Library / SVG Canvas” treat it as SVG. Library cards and board material tiles can also be dropped on “Extract” to be read back in and split again.
- **Link with the Xiaoji Animation editor**: saved elements show up in its sticker library.
- Lives in the tray, optional launch at login, notification after saving (click it to open the library).
- **Auto-update**: on Windows and Linux AppImage, Settings can download and install a new version for you — restart and it is done, with your library and settings kept. macOS and deb / rpm still open the download page. Downloads only start when you click; the app never pulls installers in the background.
- 简体中文 / English, light / dark / system theme.

## Demo videos

- [YouTube: PixPeel demo](https://youtu.be/6ow4Iso6wtw)
- [Bilibili: PixPeel — the cutout tool I made](https://www.bilibili.com/video/BV1xpsv6rEKJ/)
- [X / Twitter: PixPeel introduction](https://x.com/lertonezxy9/status/2122906141684609512)
- [Douyin: PixPeel — the cutout tool I made](https://v.douyin.com/FKHvotvc4-Q/)

## Download

Get the file for your system from [Releases](https://github.com/lertone/PixPeel/releases):

| System | File | Notes |
| --- | --- | --- |
| Windows 64-bit (most PCs — take this) | `PixPeel-Setup-x.y.z-win-x64.exe` | Wizard: license → install path → progress → optional desktop shortcut |
| Windows on ARM | `PixPeel-Setup-x.y.z-win-arm64.exe` | Native ARM build; if unsure use the x64 one, Windows emulates it fine |
| macOS Apple Silicon | `PixPeel-x.y.z-mac-arm64.dmg` | a `.zip` of the same build is there too |
| macOS Intel | `PixPeel-x.y.z-mac-x64.dmg` | a `.zip` of the same build is there too |
| Linux 64-bit | `PixPeel-x.y.z-linux-x86_64.AppImage` / `…-linux-amd64.deb` / `…-linux-x86_64.rpm` | AppImage needs no install, deb for Debian / Ubuntu, rpm for Fedora / openSUSE |
| Linux ARM64 | `PixPeel-x.y.z-linux-arm64.AppImage` / `…-linux-arm64.deb` / `…-linux-aarch64.rpm` | Raspberry Pi and friends |

Each release includes `SHA256SUMS.txt` to verify downloads.

There is also a companion web animation editor, “小剪动画” — download it on its own, it works without installing PixPeel:
[xiaoji-animation.html](https://github.com/lertone/PixPeel/releases/latest/download/xiaoji-animation.html).

**Upgrading**: on Windows and Linux AppImage, use **Settings → Privacy & updates → Check for updates → Download & install** and restart. For other install types, run the new installer over the old one. Either way your settings and library are kept.

### First-run notes

The builds are not signed with a commercial code-signing certificate (those cost money), so the system shows “unknown publisher”. That is normal and does not mean the app is unsafe.

- **Windows**: SmartScreen may warn → “More info” → “Run anyway”.
- **macOS**: drag PixPeel to Applications. If it says the app is damaged / from an unverified developer, run `xattr -cr /Applications/PixPeel.app` or right-click → Open. Then enable **System Settings → Privacy & Security → Screen Recording** for PixPeel and restart it.
- **Linux**: `chmod +x PixPeel-*.AppImage && ./PixPeel-*.AppImage`. On Wayland, box-select capture and global hotkeys are unavailable while everything else works — see [Linux desktop support](#linux-desktop-support).

## Usage

| Action | Default hotkey (⌘ instead of Ctrl on Mac) |
| --- | --- |
| Capture mode | `Ctrl + Shift + X` |
| Click-to-extract | `Ctrl + Alt + X` |

Both can be changed in **Settings**. In capture mode: click elements to select → `Enter` to save → the window tucks into the tray. In click-to-extract: scroll to adjust the range, `Esc` or right-click to finish.

Elements are saved to `Pictures/PixPeel` by default (changeable).

### Link with “小剪动画”

“小剪动画” is a separate companion tool (a local animation editor that runs in the browser) — it is a different program from PixPeel. You only need this step if you want to make animations with it; if all you want is splitting images into transparent stickers, ignore it entirely.

1. Download [xiaoji-animation.html](https://github.com/lertone/PixPeel/releases/latest/download/xiaoji-animation.html) — that is “小剪动画”, a single self-contained web page; double-click to open, nothing to install.
2. In PixPeel settings make sure “Let the editor read the library” is on (`127.0.0.1:17652`, this computer only).
3. Open the **locally downloaded xiaoji-animation.html**, go to “贴纸” on the left and click “Connect PixPeel desktop”.
4. Newly saved elements then appear automatically. You can also tick “自动同步” so anything you save in the desktop app lands in the sticker list right away.

> The online page may be blocked by the browser from reaching local addresses; use the downloaded file.

## Settings

Language, theme, save folder, both hotkeys, launch at login, close behavior (tray / quit), notifications, link service & port, update check on launch + manual check, changelog, privacy policy, license, project page, settings folder, reset to defaults.

## Run from source / build

Requires [Node.js](https://nodejs.org) 20+.

```bash
npm install
npm start            # run in development

npm run dist:win     # on Windows: x64 / arm64 installers
npm run dist:mac     # on macOS: dmg + zip (x64 / arm64)
npm run dist:linux   # on Linux: AppImage / deb / rpm (x64 / arm64)
```

Output goes to `dist/`. macOS packages can only be built on macOS, so use GitHub Actions for cross-platform releases.

> The rpm package depends on the `rpmbuild` version of the build machine: newer rpm (6.x) dropped `xzmt` compression and the bundled electron-builder cannot produce it.
> For a reliable AppImage + deb, use `npm run dist:linux:core`; to build only the rpm, use `npm run dist:linux:rpm`.

The full release procedure lives in [docs/RELEASING.md](docs/RELEASING.md).

### Layout

```
main.js  preload.js  lib.js  server.js  config.js   main process & local link server
overlay.html  live.html                              capture / click-to-extract overlays
renderer/   UI, i18n (i18n.js), splitting engine (engine.js)
build/      icons, tray icons, installer script & license
docs/       changelog, privacy policy (also shown in-app), release notes, link protocol
editor/     xiaoji-animation.html — the companion web animation editor “小剪动画” (single file)
tools/      icon generator
```

## Known limitations

- On busy / photographic backgrounds the automatic detection may pick the whole background block; use Wand / Lasso / AI subject.
- On Linux **Wayland** sessions, box-select capture, point-and-pick capture and global hotkeys do not work: Wayland does not let an app position its own full-screen window or grab the keyboard globally. Importing images, splitting, board, SVG and the library all work. See [Linux desktop support](#linux-desktop-support) below.
- Builds are unsigned (see above). Auto-update downloads and restarts for Windows and Linux AppImage; macOS, deb and rpm still open the download page instead.
- Quit PixPeel from the tray before uninstalling, otherwise the uninstaller thinks the app is still running.

## Linux desktop support

PixPeel relies on what the desktop session allows. **Everything works on X11.** On Wayland a few features are impossible by protocol — not bugs.

| Feature | X11 | Wayland | Notes |
| --- | --- | --- | --- |
| Import images (button / drag / `Ctrl+V`) | ✅ | ✅ | No desktop dependency |
| Split, retouch, board, SVG, library, HD upscale | ✅ | ✅ | Pure in-app work |
| Box-select capture (`Ctrl+Shift+X`) | ✅ | ❌ | The overlay must cover the screen at absolute coordinates; Wayland forbids client-side window positioning |
| Point-and-pick capture (`Ctrl+Alt+X`) | ✅ | ❌ | Same, plus it needs click-through |
| Global hotkeys | ✅ | ❌ | Electron `globalShortcut` is unavailable on Wayland |
| Tray icon | ✅ | ⚠️ | Needs the AppIndicator extension on GNOME; native on KDE |
| Notifications | ✅ | ⚠️ | Goes through xdg-desktop-portal; minimal desktops need a notification daemon |
| “小剪动画” linking | ✅ | ✅ | Listens on `127.0.0.1` only |

> The Wayland rows come from Electron 45’s documented limitations plus how this app is built (`overlay.html` / `live.html` use `BrowserWindow({x,y,width,height})` with `alwaysOnTop`), **not from item-by-item testing on a real Wayland machine**. If your results differ, please open an issue.

### Working on Wayland

1. Let the desktop take the screenshot: `Print` on GNOME, Spectacle on KDE, save it to a file;
2. Use “Import image” in PixPeel, or just drag the file into the window — splitting, retouching, board and SVG all work;
3. For a shortcut, bind a custom key in your desktop settings to the launch command (e.g. `pixpeel`) and make “screenshot → import” a two-step flow.

## Privacy

No data is collected; images are processed locally. See [docs/PRIVACY.md](docs/PRIVACY.md).

## Support PixPeel

PixPeel is free for noncommercial use. If it saves you time, you can buy me a coffee — entirely optional, and no feature is locked behind it.

- International: [Ko-fi](https://ko-fi.com/lertone) (credit card, PayPal, Apple Pay, Google Pay)
- Mainland China: [Afdian](https://ifdian.net/a/lt20061229) (WeChat Pay, Alipay)

A donation is not a commercial license: using PixPeel for your company's business, shipping it inside a commercial product, or offering a paid service based on it still needs written permission (see “License” below).

## License

[PolyForm Noncommercial License 1.0.0](LICENSE) — **free for noncommercial use**: personal study, research, hobby projects, teaching, charity and religious use, including reading and modifying the source.

**Commercial use needs a license first**: using it for your company's business, shipping it inside a commercial product, or offering a paid service based on it — open an issue on [Issues](https://github.com/lertone/PixPeel/issues) and say what you have in mind.

Releases up to and including v1.0.7 were published under the MIT License and remain available under those terms.

**Third-party components**: SlimSAM / Silueta (Apache-2.0, downloaded on demand), RVM (GPL-3.0, downloaded on demand and not bundled), Real-ESRGAN (BSD-3-Clause, bundled), ONNX Runtime and other open-source libraries. See [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt) for the full list and sources; the same page is available in the app under Settings → Third-party components & licenses.
