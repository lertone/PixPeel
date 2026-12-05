# Third-party components & licenses / 第三方组件与许可

PixPeel itself is licensed under PolyForm Noncommercial 1.0.0 (see `LICENSE`).
This page lists third-party components that are bundled or downloaded from inside the app.

## Downloaded on demand (not bundled)

- **SlimSAM** (`Xenova/slimsam-77-uniform`, q8 / fp32): Apache-2.0.
  Source: https://huggingface.co/Xenova/slimsam-77-uniform
  Downloaded by Transformers.js from Hugging Face (hf-mirror fallback) on first AI use, then cached locally.
- **Silueta** (`silueta.onnx`, U²-Net family): Apache-2.0.
  Source: https://github.com/danielgatis/rembg / https://github.com/xuebinqin/U-2-Net
  Optional download from the AI panel, saved to `models/silueta.onnx` in the user data folder.
- **RVM / Robust Video Matting** (`rvm_mobilenetv3_fp32.onnx`): GPL-3.0.
  Source: https://github.com/PeterL1n/RobustVideoMatting
  Optional download from the video page, saved to `models/rvm.onnx`.
  RVM is GPL-3.0. To avoid mixing GPL weights into the PolyForm-licensed installer, the model is not bundled; users download it from upstream and use it under GPL-3.0.

## Bundled

- **Real-ESRGAN general x4v3**: BSD-3-Clause — https://github.com/xinntao/Real-ESRGAN
- **ONNX Runtime Web**: MIT — https://github.com/microsoft/onnxruntime
- **gifenc**: MIT — https://github.com/mattdesl/gifenc
- **pako**: MIT — https://github.com/nodeca/pako
- **UPNG.js**: MIT — https://github.com/photopea/UPNG.js
- **fflate**: MIT — https://github.com/101arrowz/fflate
- **ImageTracer.js**: Unlicense — https://github.com/jankovicsandras/imagetracerjs
- **Bundled fonts**: SIL Open Font License 1.1 (see `OFL-*.txt` in `renderer/fonts`)

Full license texts are available at the upstream project links above.

---

# 中文

PixPeel 本体使用 PolyForm Noncommercial 1.0.0（见 `LICENSE`）。

## 按需下载（不随安装包分发）

- **SlimSAM**（`Xenova/slimsam-77-uniform`，q8 / fp32）：Apache-2.0。第一次用 AI 时由 Transformers.js 从 Hugging Face 下载（国内自动尝试 hf-mirror），之后本机缓存。
- **Silueta**（`silueta.onnx`，U²-Net 系列）：Apache-2.0。在 AI 面板手动下载，保存到用户数据目录的 `models/silueta.onnx`。
- **RVM / Robust Video Matting**（`rvm_mobilenetv3_fp32.onnx`）：GPL-3.0。在视频抠图页手动下载，保存到 `models/rvm.onnx`。为避免把 GPL 权重混进 PolyForm 许可的安装包，模型不随包分发；用户从上游下载后按 GPL-3.0 使用。

## 随安装包分发

- **Real-ESRGAN general x4v3**：BSD-3-Clause
- **ONNX Runtime Web**：MIT
- **gifenc**：MIT
- **pako**：MIT
- **UPNG.js**：MIT
- **fflate**：MIT
- **ImageTracer.js**：Unlicense
- **内置字体**：SIL Open Font License 1.1

完整许可文本以上游项目链接为准。
