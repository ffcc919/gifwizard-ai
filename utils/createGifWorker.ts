// 单独的 Worker 构造模块。
//
// 这里使用 Vite 的 `?worker&inline`，让编码 Worker 及其依赖被内联为 Blob，
// 从而在打包成单文件后（PyWebView 以 html= 字符串加载，base 为 about:blank）
// 仍能创建 Worker —— 无需任何本地 HTTP 服务 / 不占用端口。
//
// 注意：该 import 含 Vite 专用查询后缀，node 测试运行器无法解析，
// 因此刻意与被测试导入的 workerWrapper.ts 分离，避免污染测试模块图。
import GifEncoderWorker from './gifEncoder.worker.ts?worker&inline';
import { GifEncoderWorkerWrapper } from './workerWrapper';

/**
 * 创建 GIF 编码 Worker 包装器（Worker 已内联，单文件可用）。
 */
export function createGifEncoderWorker(): GifEncoderWorkerWrapper {
  return new GifEncoderWorkerWrapper(new GifEncoderWorker());
}
