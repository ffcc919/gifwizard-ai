<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# GifWizard AI

专业视频转 GIF 工具（React + Vite + 纯前端 GIF 编码器 + PyWebView 桌面壳）。

## 功能

### 核心功能
- 视频导入（浏览器/桌面）- 支持拖拽上传
- 实时滤镜：亮度/对比度/饱和度/色相/模糊/灰度/复古/反色/锐化/清晰度
- 裁剪区域与 GIF 时间范围选择
- 输出宽度、FPS、质量、播放速度控制（自动在帧数上限内保持速度准确）
- 本地生成 GIF，可下载或桌面保存
- Gemini AI 自动生成文件名（可选）

### 高级功能
- **循环模式**：正常/倒放/来回（Boomerang）
- **文字水印**：支持自定义文字、位置、字号、颜色、透明度
- **预设模板**：7种内置预设（社交媒体、高清画质、小文件、表情包等）+ 自定义预设保存
- **智能推荐**：根据视频时长/分辨率自动推荐最优设置
- **效果预览**：转换前预览5帧样本效果
- **历史记录**：自动保存最近10次转换，支持恢复
- **视频信息**：显示分辨率、时长、宽高比、文件名

### 快捷键
| 快捷键 | 功能 |
|--------|------|
| 空格 | 播放/暂停 |
| Ctrl+Enter | 开始转换 |
| Esc | 取消转换 |
| Ctrl+R | 重置设置 |
| Ctrl+O | 选择文件 |
| ? | 显示快捷键帮助 |

## 浏览器模式运行
1. `npm install`
2. 可选：在 `.env.local` 配置 `VITE_GEMINI_API_KEY=你的Key`
3. `npm run dev`

## PyWebView 桌面模式运行
1. 安装 Python 3.8+ 与 Node.js
2. 双击 `start.bat`，或手动执行：
   - `npm install`
   - `npm run build`
   - `pip install -r requirements.txt`
   - `python app.py`

## 技术栈
- React 18 + TypeScript
- Vite
- Tailwind CSS
- 自定义 GIF89a 编码器（LZW压缩）
- PyWebView（桌面版）
- Gemini AI API（可选）

## 更新日志

### v1.1.0 (2025-12)
- 新增拖拽上传支持
- 新增快捷键支持
- 新增智能推荐功能
- 新增历史记录功能
- 新增视频信息显示
- 新增循环模式（倒放/来回）
- 新增文字水印功能
- 新增预设模板（内置+自定义）
- 新增效果预览功能
- 优化大视频处理性能（内存优化）
- 修复多个bug
