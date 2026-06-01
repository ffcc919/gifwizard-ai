// 构建后处理：把 Vite 产出的单个 JS 与 CSS 内联进 dist/index.html，
// 得到一个完全自包含的 HTML 文件。
//
// 目的：PyWebView 桌面版用 webview.create_window(html=<内容>) 加载该文件，
// 不再启动内置 HTTP 服务，因此不占用任何端口、双击直接打开。
//
// 依赖：仅 Node 内置模块。运行于 `npm run build` 的 `vite build` 之后。
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url)) + '/..';
const dist = join(root, 'dist');
const htmlPath = join(dist, 'index.html');

if (!existsSync(htmlPath)) {
  console.error(`[inline] 找不到 ${htmlPath}，请先运行 vite build`);
  process.exit(1);
}

let html = readFileSync(htmlPath, 'utf8');

const resolveAsset = (url) => join(dist, url.replace(/^\.?\//, ''));
const escapeForScript = (code) => code.replace(/<\/script/gi, '<\\/script');

// 1) 删除 modulepreload 预载链接（单文件下没有独立 chunk，留着会 404）
html = html.replace(/<link\b[^>]*\brel="modulepreload"[^>]*>\s*/gi, '');

// 2) 内联入口模块脚本 <script type="module" ... src="...">
let inlinedJs = 0;
html = html.replace(/<script\b([^>]*?)\bsrc="([^"]+)"([^>]*)><\/script>/gi, (m, pre, src, post) => {
  const file = resolveAsset(src);
  if (!existsSync(file)) return m;
  const isModule = /type=("|')module\1/.test(pre + post);
  const code = escapeForScript(readFileSync(file, 'utf8'));
  inlinedJs++;
  return `<script${isModule ? ' type="module"' : ''}>${code}</script>`;
});

// 3) 内联样式表 <link rel="stylesheet" ... href="...">
let inlinedCss = 0;
html = html.replace(/<link\b[^>]*\bhref="([^"]+)"[^>]*>/gi, (m, href) => {
  if (!/stylesheet/i.test(m)) return m; // 跳过 favicon 等其它 link
  const file = resolveAsset(href);
  if (!existsSync(file)) return m;
  const css = readFileSync(file, 'utf8');
  inlinedCss++;
  return `<style>${css}</style>`;
});

writeFileSync(htmlPath, html, 'utf8');

// 4) 内联完成后删除 assets 目录（已不再被引用）
const assetsDir = join(dist, 'assets');
if (existsSync(assetsDir)) rmSync(assetsDir, { recursive: true, force: true });

const kb = (html.length / 1024).toFixed(1);
console.log(`[inline] 已内联 ${inlinedJs} 个脚本、${inlinedCss} 个样式 -> dist/index.html (${kb} KB，自包含)`);

// 5) 校验：不应再有指向 ./assets 的外部引用
if (/(?:src|href)="\.?\/?assets\//.test(html)) {
  console.error('[inline] 警告：index.html 仍存在对 assets/ 的外部引用，单文件可能不完整');
  process.exit(1);
}
