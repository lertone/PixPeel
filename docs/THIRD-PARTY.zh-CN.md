# 第三方组件与许可 / Third-party components & licenses

PixPeel 本体的许可见仓库根目录 `LICENSE`（PolyForm Noncommercial 1.0.0）。
下面列出会随安装包分发或由用户在应用内下载的第三方组件。

## 按需下载的模型（不随安装包分发）

### SlimSAM（AI 抠主体，默认）
- 权重：`Xenova/slimsam-77-uniform`（量化 q8 / 浮点 fp32 两档）
- 来源：https://huggingface.co/Xenova/slimsam-77-uniform
- 许可：Apache License 2.0
- 下载方式：第一次使用 AI 抠主体时，由 Transformers.js 从 Hugging Face（国内自动尝试 hf-mirror）下载，之后缓存到本机。

### Silueta（AI 抠主体，可选）
- 权重：`silueta.onnx`（U²-Net 系列通用主体）
- 来源：https://github.com/danielgatis/rembg （权重） / https://github.com/xuebinqin/U-2-Net
- 许可：Apache License 2.0
- 下载方式：在 AI 面板里手动下载，保存到用户数据目录的 `models/silueta.onnx`。

### RVM / Robust Video Matting（视频抠图，可选）
- 权重：`rvm_mobilenetv3_fp32.onnx`
- 来源：https://github.com/PeterL1n/RobustVideoMatting （v1.0.0 release）
- 许可：GNU General Public License v3.0
- 下载方式：在视频抠图页手动下载，保存到用户数据目录的 `models/rvm.onnx`。
- 说明：RVM 采用 GPL-3.0。为避免把 GPL 权重混进 PolyForm 许可的安装包，该模型不随安装包分发；用户从上游下载后，按 GPL-3.0 使用。RVM 的完整源码和许可见上面的上游链接。

## 随安装包分发的组件

- **Real-ESRGAN general x4v3**（AI 高清）：BSD-3-Clause，https://github.com/xinntao/Real-ESRGAN
- **ONNX Runtime Web**：MIT，https://github.com/microsoft/onnxruntime
- **gifenc**：MIT，https://github.com/mattdesl/gifenc
- **pako**：MIT，https://github.com/nodeca/pako
- **UPNG.js**：MIT，https://github.com/photopea/UPNG.js
- **fflate**：MIT，https://github.com/101arrowz/fflate
- **ImageTracer.js**：Unlicense（public domain），https://github.com/jankovicsandras/imagetracerjs
- **内置字体**：SIL Open Font License 1.1，具体见 `renderer/fonts` 下的 `OFL-*.txt`。

完整许可文本以上游项目链接为准。若你需要一个完全不含 GPL 组件的构建，不要下载 RVM 模型即可；应用本身不会在安装包里包含它。

---

# English

PixPeel itself is licensed under PolyForm Noncommercial 1.0.0 (see `LICENSE`).

## Downloaded on demand (not bundled)

- **SlimSAM** (`Xenova/slimsam-77-uniform`, q8 / fp32): Apache-2.0. Downloaded by Transformers.js from Hugging Face (hf-mirror fallback) on first AI use, then cached locally.
- **Silueta** (`silueta.onnx`, U²-Net family): Apache-2.0. Optional download from the AI panel, saved to `models/silueta.onnx` in the user data folder. Source: https://github.com/danielgatis/rembg
- **RVM / Robust Video Matting** (`rvm_mobilenetv3_fp32.onnx`): GPL-3.0. Optional download from the video page, saved to `models/rvm.onnx`. Source: https://github.com/PeterL1n/RobustVideoMatting
  - RVM is GPL-3.0. To avoid mixing GPL weights into the PolyForm-licensed installer, the model is not bundled; users download it from upstream and use it under GPL-3.0.

## Bundled

- **Real-ESRGAN general x4v3**: BSD-3-Clause
- **ONNX Runtime Web**: MIT
- **gifenc**: MIT
- **pako**: MIT
- **UPNG.js**: MIT
- **fflate**: MIT
- **ImageTracer.js**: Unlicense
- **Bundled fonts**: SIL Open Font License 1.1

Full license texts are available at the upstream project links above.
