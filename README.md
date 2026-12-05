<div align="center">

<img src="build/icon.png" width="96" alt="PixPeel">

# PixPeel

**一键把截图 / 图片里的每个元素拆出来，存成透明底 PNG 贴纸。**

[English](README.en.md) · 简体中文 · [网页版](https://lertone.github.io/PixPeel/)

</div>

按快捷键 → 框选屏幕（或直接点屏幕上的元素）→ 自动拆元素 → 挑想要的 → 保存到素材库。
全程在本机完成，不上传图片，不需要账号。

## 网页版（免安装）

不想安装？直接在浏览器打开 **https://lertone.github.io/PixPeel/**：

- **拆元素**：导入 / 粘贴 / 内置示例，自动拆、点选、魔棒、可选 AI 点选（SlimSAM）。
- **元素库**：本机昵称登录后按账号暂存，支持多选、下载、删除。
- **画板**：图片、文字、基础形状，拖动 / 缩放 / 旋转，导出 PNG，自动存档。
- 三个区域都在顶部切换，手机可用；图片只在浏览器本地处理，数据存在 IndexedDB，不上传。
- 网页版支持**中文 / English**，右上角一键切换，语言选择会记住。
- 桌面版负责系统级框选、点选、批量拆分和高清修复；网页版负责随时打开、快速拆和拼。

## 功能

- **框选提取**：快捷键后屏幕变暗，拖出一块区域，自动拆开其中的元素，挑想要的存成透明底 PNG。
- **批量拆元素**：一次导入多张图，每张都自动拆开，元素汇总到一个列表；多张图会均分成网格铺在拼贴墙上，可以整体浏览再缩放细挑。
- **点选提取**：屏幕不变暗，鼠标移到哪个元素就高亮哪个，点一下直接存进素材库，可连续点。
- **导入图片**：按钮、拖入、`Ctrl+V` 粘贴都行。
- **精修工具**：点选 / 魔棒 / 套索 / **AI 抠主体**。默认使用 SlimSAM 量化 / 浮点模型（Apache-2.0，点哪抠哪，首次使用时下载并缓存）；Silueta（U²-Net 通用主体，44MB，Apache-2.0）作为可选模型，在 AI 面板里按需下载。可导出分层 SVG。
- **视频抠图（1.5.0，Beta）**：新导航「视频抠图」，导入人物视频后逐帧用 RVM（MobileNetV3 fp32，约 15MB，GPL-3.0，按需下载）抠出透明通道；带循环状态做时序稳定，全身 / 远景比 MODNet 完整。可选 1080 / 720 / 480 / 原始尺寸、12–30 fps、边缘羽化，9:16 竖屏会完整显示。导出 **PNG 序列 ZIP**、**透明 GIF** 或短片段 **APNG**，并显示文件大小。全程本机处理，不上传。
- **元素预览**：每个元素卡片右下角有放大按钮，点开是「左侧长条缩略图 + 右侧单个放大」的预览面板：滚轮以鼠标为中心缩放、中键拖动平移、双击复位；滚轮滑左侧或按 ↑ ↓ / PageUp / PageDown 翻页，空格勾选当前元素（和元素列表同一个勾选状态），Esc 关闭。顶部的橡皮按钮可以直接涂抹掉不要的部分，并调节橡皮大小；Ctrl+Z 或 ↶ 按钮撤回上一笔。
- **画板**：用素材库里的元素或导入的图片拼图，选画布大小、透明 / 纯色 / 背景图（背景图永远在最底层，可铺满或完整显示），背景颜色支持屏幕吸管。拖动元素靠近画布边缘、中线或其它元素的像素边缘时会自动吸附并显示虚线。可以加**文字**：内置 8 款免费开源字体，也能导入本机字体或在应用内下载更多；字号、行高、字距、角度、大小都有滑杆，鼠标停在滑杆或数值上滚轮就能微调，新文字会沿用上一次的字体和样式。选中单个元素时，选框右上角「↑」置顶、右下角「↓」置底。画板底部还有预览按钮，打开的画板元素预览和拆元素页一致，只是不带勾选框，图片元素同样可以用橡皮涂抹。左侧素材栏可以拖宽，素材卡片悬停可预览 / 删除，Ctrl+滚轮或标题栏 − / + 可以缩放素材卡片。导出 PNG / JPG 或存回素材库。**基础矢量形状**（矩形、圆角矩形、椭圆、线条、箭头、三角形、星形）可以拖四边中点单独调宽 / 高，选中后左侧浮层直接改宽高、填充色和描边色。
- **可调整的工作区**：拆元素页右侧元素区可以左右拖宽，一屏看到更多元素；素材库用 Ctrl+滚轮或右上角 − / + 缩放卡片；左侧导航栏可以收起成一条细条，主区域跟着变大。宽度和缩放都会记住。
- **撤回 / 缩放 / 快捷键**：拆元素页和画板都能 Ctrl+Z 撤回、Ctrl+Shift+Z 重做，滚轮缩放、空格拖动平移；设置里可查看全部快捷键。
- **高清修复**：素材库里标出低分辨率素材，一键放大并锐化，另存为 `-HD` 新图，原图保留。1.3.0 起手动「高清」使用内置的 Real-ESRGAN 通用 4x 小模型（约 4.8MB，随安装包提供，优先 WebGPU，完全离线），小元素上的文字和边缘更锐；保存时的自动高清仍走快速经典算法，可在设置里关掉模型。
- **边缘平滑**：导出时默认会自动补上边缘上的小缺口、填掉封闭的洞、把过渡带抹平，边缘不再断断续续、也不会有台阶锯齿。纯本机算法，可在设置里关掉；还能调「补缺口宽度」（默认补 4px 以内的缝），调得越大越容易把挨得很近的两个元素连成一个。
- **素材库**：点击复制到剪贴板、在文件夹中显示、删除（进回收站）；删除后有 3 秒的「撤回」提示，也能一键清空（同样可撤回）。新素材统一存进 `PixPeel/PNG`，SVG 存进 `PixPeel/SVG`，不再按批次生成时间文件夹；旧文件夹会在启动时自动整理。卡片右上角常显多选框，勾选后可批量删除。
- **SVG 库 / SVG 画布**：分层 SVG 单独收进 `PixPeel/SVG`；点开先在简洁小窗里内联播放，可暂停 / 继续，再点「编辑」进画布。画布里能逐层显示/隐藏、移动、缩放、旋转、改透明度，还能单独调每层的宽 / 高和整体着色，把某一层导成透明 PNG 存回素材库。支持**粘贴 SVG 代码**直接打开或直接存入 SVG 库，`<animate>` / `<style>` 动画会保留；画布有「重播动画」和暂停键，左侧还能把多个 SVG（含动画）加进同一画布。
- **和“小剪动画”联动**：保存的元素自动出现在小剪动画的贴图素材里。
- **拖图进来**：把图片从桌面拖到右侧工作区，或者直接拖到左侧导航按钮上——拖到「拆元素」就拆解，拖到「素材库」就存进去，拖到「画板」就当素材，拖到「SVG 库 / SVG 画布」就按 SVG 处理。素材库卡片和画板素材栏里的元素也能拖到「拆元素」，直接读回来再拆一次。
- **常驻托盘**、开机自启（可选）、保存后系统通知（点击即可打开素材库）。
- **自动更新**：Windows 和 Linux AppImage 版在设置里检查到新版本后能直接「下载并安装」，重启即生效，素材和设置都保留；macOS 与 deb / rpm 仍会带你去下载页。下载由你点击触发，不会在后台偷拉安装包。
- 简体中文 / English，浅色 / 深色 / 跟随系统。

## 介绍视频

- [YouTube：PixPeel 演示](https://youtu.be/6ow4Iso6wtw)
- [Bilibili：PixPeel — 我做的抠图神器](https://www.bilibili.com/video/BV1xpsv6rEKJ/)
- [X / Twitter：PixPeel 介绍](https://x.com/lertonezxy9/status/2122906141684609512)
- [抖音：PixPeel — 我做的抠图神器](https://v.douyin.com/FKHvotvc4-Q/)

## 下载安装

到 [Releases](https://github.com/lertone/PixPeel/releases) 下载对应你系统的文件：

| 系统 | 文件 | 说明 |
| --- | --- | --- |
| Windows 64 位（绝大多数电脑，选这个） | `PixPeel-Setup-x.y.z-win-x64.exe` | 安装向导：许可协议 → 选择路径 → 安装进度 → 可选创建桌面快捷方式 |
| Windows on ARM | `PixPeel-Setup-x.y.z-win-arm64.exe` | 原生 ARM 版；不确定就用上面的 x64，Windows 会自动模拟运行 |
| macOS Apple 芯片 (M1/M2/M3…) | `PixPeel-x.y.z-mac-arm64.dmg` | 同版本也有 `.zip` |
| macOS Intel | `PixPeel-x.y.z-mac-x64.dmg` | 同版本也有 `.zip` |
| Linux 64 位 | `PixPeel-x.y.z-linux-x86_64.AppImage` / `…-linux-amd64.deb` / `…-linux-x86_64.rpm` | 免安装用 AppImage，Debian / Ubuntu 用 deb，Fedora / openSUSE 用 rpm |
| Linux ARM64 | `PixPeel-x.y.z-linux-arm64.AppImage` / `…-linux-arm64.deb` / `…-linux-aarch64.rpm` | 树莓派等 |

每个版本附带 `SHA256SUMS.txt`，可用来校验下载是否完整。

另外还有配套的网页版动画编辑器「小剪动画」，单独下载即可，不用装 PixPeel 也能用：
[xiaoji-animation.html](https://github.com/lertone/PixPeel/releases/latest/download/xiaoji-animation.html)。

**升级**：Windows 和 Linux AppImage 版可以直接在 **设置 → 隐私与更新** 里点「检查更新 → 下载并安装」，重启后生效；其它安装方式直接运行新版安装包覆盖旧版。两种方式都会保留设置和素材。

### 首次运行的提示

安装包没有购买商业代码签名证书（那个要花钱），所以系统会显示“未知发布者”，这是正常现象，不是病毒。

- **Windows**：可能出现“Windows 已保护你的电脑”（SmartScreen）→ 点“更多信息” → “仍要运行”。
- **macOS**：打开 dmg 把 PixPeel 拖进“应用程序”。第一次若提示“已损坏 / 无法验证开发者”，在终端执行：
  `xattr -cr /Applications/PixPeel.app`，或右键 → 打开。然后在 **系统设置 → 隐私与安全性 → 屏幕录制** 勾选 PixPeel，重启软件。
- **Linux**：`chmod +x PixPeel-*.AppImage && ./PixPeel-*.AppImage`。Wayland 下框选截图和全局快捷键用不了，其余功能正常，见下方 [Linux 桌面环境支持情况](#linux-桌面环境支持情况)。

## 使用

| 操作 | 默认快捷键（Mac 上 Ctrl 换成 ⌘） |
| --- | --- |
| 框选提取 | `Ctrl + Shift + X` |
| 点选提取 | `Ctrl + Alt + X` |

两个快捷键都可以在 **设置** 里修改。框选后：点图上的元素选中 → `Enter` 保存 → 窗口自动收进托盘。点选提取时：滚轮调整范围，`Esc` 或右键结束。

素材默认保存在 `图片/PixPeel`，可在设置里改。

### 和“小剪动画”联动

“小剪动画”是另一个配套工具（一个跑在浏览器里的本地动画编辑器），和 PixPeel 是两个独立的软件。只有你想拿它做动画时才需要这一步；只是想把图片拆成透明贴纸的话，完全不用管它。

1. 下载 [xiaoji-animation.html](https://github.com/lertone/PixPeel/releases/latest/download/xiaoji-animation.html)（就是「小剪动画」，单文件网页版，双击就能用，不用装任何东西）。
2. 在 PixPeel 设置里确认“允许小剪动画读取素材库”已开启（默认 `127.0.0.1:17652`，只在本机可访问）。
3. 用浏览器打开**下载到本地的 xiaoji-animation.html**，进入左侧“贴纸”，点“连接 PixPeel 桌面版”。
4. 之后新保存的元素会自动出现在贴图里；也可以勾上“自动同步”，桌面版一存新元素就自动进贴图。

> 在线网页可能被浏览器拦截对本机地址的访问，请使用下载到本地的页面文件。

## 设置里有什么

语言、主题、保存位置、两个快捷键、开机自启、关闭窗口时的行为（托盘 / 退出）、系统通知、联动服务与端口、启动时检查更新 + 手动检查、更新日志、隐私政策、开源协议、项目主页、设置文件夹、恢复默认设置。

## 从源码运行 / 自己打包

需要 [Node.js](https://nodejs.org) 20+。

```bash
npm install
npm start            # 开发运行

npm run dist:win     # 仅 Windows 机器上：生成 x64 / arm64 两个安装包（只要 64 位用 npm run dist:win64）
npm run dist:mac     # 仅 macOS 机器上：生成 dmg + zip（x64 / arm64）
npm run dist:linux   # Linux 机器上：AppImage / deb / rpm（x64 / arm64）
```

产物在 `dist/`。macOS 包只能在 macOS 上打，所以跨平台发布建议用 GitHub Actions。

> rpm 包依赖构建机上 `rpmbuild` 的版本：新版 rpm（6.x）去掉了 `xzmt` 压缩，老的 electron-builder 打不出来。
> 只想稳妥拿到 AppImage 和 deb，用 `npm run dist:linux:core`；单独补 rpm 用 `npm run dist:linux:rpm`。

国内网络下载 Electron 慢时：

```bash
# Windows PowerShell
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"; $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"; npm install
```

发布新版本的完整步骤见 [docs/RELEASING.md](docs/RELEASING.md)。

### 目录

```
main.js  preload.js  lib.js  server.js  config.js   主进程与本地联动服务
overlay.html  live.html                              框选层 / 点选提取层
renderer/   界面、多语言（i18n.js）、拆元素引擎（engine.js）
build/      图标、托盘图标、安装向导脚本与许可协议
docs/       更新日志、隐私政策（软件内也会显示）、发布说明、联动协议
editor/     xiaoji-animation.html（配套的网页版动画编辑器「小剪动画」，单文件）
tools/      图标生成脚本
```

## 已知限制

- 元素放在复杂花哨的背景上时，自动判断可能取到整块背景，请用魔棒 / 套索 / AI 抠主体。
- Linux 的 Wayland 会话下，框选提取、点选提取和全局快捷键用不了（Wayland 协议不允许应用自己摆放全屏窗口、也不允许全局抢键盘）。导入图片、拆元素、画板、SVG、素材库全都正常，详见下方 [Linux 桌面环境支持情况](#linux-桌面环境支持情况)。
- 安装包未签名（见上）；自动更新在 Windows 和 Linux AppImage 上是「下载后重启安装」，macOS 与 deb / rpm 仍然是「检查到新版本后带你去下载页」。
- 卸载前先从托盘里退出 PixPeel，否则卸载程序会认为应用还在运行。

## Linux 桌面环境支持情况

PixPeel 在 Linux 上依赖桌面环境提供的能力。**X11 会话下功能完整**；Wayland 出于协议限制，有几个功能做不到——这不是 bug，是 Wayland 不允许应用自己定位窗口、也不允许应用全局抢键盘。

| 功能 | X11 | Wayland | 说明 |
| --- | --- | --- | --- |
| 导入图片（按钮 / 拖入 / `Ctrl+V`） | ✅ | ✅ | 不依赖桌面环境 |
| 拆元素、精修、画板、SVG、素材库、高清修复 | ✅ | ✅ | 纯应用内计算 |
| 框选提取（`Ctrl+Shift+X`） | ✅ | ❌ | 覆盖层要按屏幕坐标铺满整块屏，Wayland 不允许客户端自己定位窗口 |
| 点选提取（`Ctrl+Alt+X`） | ✅ | ❌ | 同上，而且还要鼠标穿透 |
| 全局快捷键 | ✅ | ❌ | Electron 的 `globalShortcut` 在 Wayland 下不可用 |
| 托盘图标 | ✅ | ⚠️ | GNOME 需要 AppIndicator 扩展；KDE 原生支持 |
| 系统通知 | ✅ | ⚠️ | 走 xdg-desktop-portal，一般可用；极简桌面要自己装通知服务 |
| 和「小剪动画」联动 | ✅ | ✅ | 只监听 `127.0.0.1` |

> Wayland 那几行的结论来自 Electron 45 的已知限制和本项目的实现方式（`overlay.html` / `live.html` 用 `BrowserWindow({x,y,width,height})` 绝对定位 + `alwaysOnTop`），**没有在真机 Wayland 上逐项验证过**。你在 Wayland 上试出来的结果和这里不一致，欢迎开 issue 纠正。

### Wayland 下怎么用

1. 截屏交给桌面环境：GNOME 的 `Print` 键、KDE 的 Spectacle，存成文件；
2. 在 PixPeel 里「导入图片」，或直接把文件拖进窗口——拆元素、精修、画板、SVG 全部可用；
3. 想要快捷键，在系统设置里加一条自定义快捷键指向启动命令（如 `pixpeel`），把「截图 → 导入」串成两步。

## 隐私

不收集任何数据，图片只在本机处理。详见 [docs/PRIVACY.zh-CN.md](docs/PRIVACY.zh-CN.md)。

## 支持 PixPeel

PixPeel 免费用于非商业用途。如果它帮你省下了时间，可以请我喝杯咖啡——完全自愿，不影响任何功能。

- 海外：[Ko-fi](https://ko-fi.com/lertone)（信用卡、PayPal、Apple Pay、Google Pay）
- 国内：[爱发电](https://ifdian.net/a/lt20061229)（微信支付、支付宝）

捐赠不等于商用授权：公司业务使用、打包进商业产品、或基于它提供收费服务，仍然需要事先取得书面授权（见下方「许可」）。

## 许可

[PolyForm Noncommercial License 1.0.0](LICENSE) —— **非商用免费**：个人学习、研究、爱好项目、教学、公益和宗教用途都可以免费使用，也可以阅读、修改源码。

**商业用途需要事先授权**：公司业务使用、打包进商业产品、或基于它提供收费服务，请先在 [Issues](https://github.com/lertone/PixPeel/issues) 里说明用途。

1.0.7 及更早的版本是按 MIT 协议发布的，仍然按 MIT 提供，不受这次变更影响。

**第三方组件**：SlimSAM / Silueta（Apache-2.0，按需下载）、RVM（GPL-3.0，按需下载，不随安装包分发）、Real-ESRGAN（BSD-3-Clause，内置）、ONNX Runtime 等开源库。完整清单和来源见 [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt)，应用内「设置 → 第三方组件与许可」也能直接查看。
