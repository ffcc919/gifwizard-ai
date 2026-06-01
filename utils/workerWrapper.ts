/**
 * Worker 通信包装器 - Promise 化的 Worker 通信
 * 替代轮询方式，提高效率和响应性
 */

import type { GifEncodeStats } from './gifEncoder';
import type { WorkerInMessage, WorkerOutMessage } from './gifEncoder.worker';

export interface WorkerPromiseOptions {
  timeout?: number;
}

export interface WorkerStartOptions extends WorkerPromiseOptions {
  enableDither?: boolean;
  enhanceSharpness?: number;
  useLocalPalette?: boolean;
  totalFrames?: number;
  encodedFrameCount?: number;
}

export class GifEncoderWorkerWrapper {
  private worker: Worker;
  private pendingResolve: ((value: void) => void) | null = null;
  private pendingReject: ((error: Error) => void) | null = null;
  private finishResolve: ((value: { bytes: ArrayBuffer; stats: GifEncodeStats }) => void) | null = null;
  private finishReject: ((error: Error) => void) | null = null;
  private progressCallback: ((progress: number, status: string) => void) | null = null;
  private isTerminated = false;

  constructor(worker: Worker) {
    this.worker = worker;
    this.setupMessageHandler();
  }

  private setupMessageHandler(): void {
    this.worker.onmessage = (ev: MessageEvent<WorkerOutMessage>) => {
      const msg = ev.data;

      switch (msg.type) {
        case 'readyForFrame':
          if (this.pendingResolve) {
            this.pendingResolve();
            this.pendingResolve = null;
            this.pendingReject = null;
          }
          break;

        case 'progress':
          if (this.progressCallback && msg.payload) {
            this.progressCallback(msg.payload.progress, '');
          }
          break;

        case 'done':
          if (this.finishResolve && msg.payload) {
            this.finishResolve({
              bytes: msg.payload.bytes,
              stats: msg.payload.stats
            });
            this.finishResolve = null;
            this.finishReject = null;
          }
          break;

        case 'error':
          const error = new Error(msg.payload?.message || 'Worker error');
          if (this.pendingReject) {
            this.pendingReject(error);
            this.pendingResolve = null;
            this.pendingReject = null;
          }
          if (this.finishReject) {
            this.finishReject(error);
            this.finishResolve = null;
            this.finishReject = null;
          }
          break;
      }
    };

    this.worker.onerror = (ev) => {
      const error = new Error(ev.message || 'Worker error');
      if (this.pendingReject) {
        this.pendingReject(error);
        this.pendingResolve = null;
        this.pendingReject = null;
      }
      if (this.finishReject) {
        this.finishReject(error);
        this.finishResolve = null;
        this.finishReject = null;
      }
    };
  }

  async sampleFrame(
    rgba: ArrayBuffer,
    width: number,
    height: number,
    options?: WorkerPromiseOptions
  ): Promise<void> {
    if (this.isTerminated) {
      throw new Error('Worker has been terminated');
    }

    return new Promise((resolve, reject) => {
      const timeout = options?.timeout || 30000;
      const timer = setTimeout(() => {
        reject(new Error('Worker sampleFrame timeout'));
      }, timeout);

      this.pendingResolve = () => {
        clearTimeout(timer);
        resolve();
      };
      this.pendingReject = (err) => {
        clearTimeout(timer);
        reject(err);
      };

      this.worker.postMessage({
        type: 'sampleFrame',
        payload: { rgba, width, height }
      } satisfies WorkerInMessage, [rgba]);
    });
  }

  async finishSampling(options?: WorkerPromiseOptions): Promise<void> {
    if (this.isTerminated) {
      throw new Error('Worker has been terminated');
    }

    return new Promise((resolve, reject) => {
      const timeout = options?.timeout || 30000;
      const timer = setTimeout(() => {
        reject(new Error('Worker finishSampling timeout'));
      }, timeout);

      this.pendingResolve = () => {
        clearTimeout(timer);
        resolve();
      };
      this.pendingReject = (err) => {
        clearTimeout(timer);
        reject(err);
      };

      this.worker.postMessage({
        type: 'finishSampling'
      } satisfies WorkerInMessage);
    });
  }

  /**
   * 初始化编码器
   */
  async start(
    width: number,
    height: number,
    delayMs: number,
    quality: number,
    options?: WorkerStartOptions
  ): Promise<void> {
    if (this.isTerminated) {
      throw new Error('Worker has been terminated');
    }

    return new Promise((resolve, reject) => {
      const timeout = options?.timeout || 10000;
      const timer = setTimeout(() => {
        reject(new Error('Worker start timeout'));
      }, timeout);

      this.pendingResolve = () => {
        clearTimeout(timer);
        resolve();
      };
      this.pendingReject = (err) => {
        clearTimeout(timer);
        reject(err);
      };

      const payload = {
        width,
        height,
        delayMs,
        quality,
        enableDither: options?.enableDither,
        enhanceSharpness: options?.enhanceSharpness,
        useLocalPalette: options?.useLocalPalette,
        ...(options?.totalFrames === undefined ? {} : { totalFrames: options.totalFrames }),
        ...(options?.encodedFrameCount === undefined ? {} : { encodedFrameCount: options.encodedFrameCount })
      };

      this.worker.postMessage({
        type: 'start',
        payload
      } satisfies WorkerInMessage);
    });
  }

  /**
   * 添加一帧
   */
  async addFrame(
    rgba: ArrayBuffer,
    width: number,
    height: number,
    options?: WorkerPromiseOptions
  ): Promise<void> {
    if (this.isTerminated) {
      throw new Error('Worker has been terminated');
    }

    return new Promise((resolve, reject) => {
      const timeout = options?.timeout || 30000;
      const timer = setTimeout(() => {
        reject(new Error('Worker addFrame timeout'));
      }, timeout);

      this.pendingResolve = () => {
        clearTimeout(timer);
        resolve();
      };
      this.pendingReject = (err) => {
        clearTimeout(timer);
        reject(err);
      };

      // 使用 Transferable 传输
      this.worker.postMessage({
        type: 'addFrame',
        payload: { rgba, width, height }
      } satisfies WorkerInMessage, [rgba]);
    });
  }

  /**
   * 完成编码
   */
  async finish(options?: WorkerPromiseOptions): Promise<{
    bytes: ArrayBuffer;
    stats: GifEncodeStats;
  }> {
    if (this.isTerminated) {
      throw new Error('Worker has been terminated');
    }

    return new Promise((resolve, reject) => {
      const timeout = options?.timeout || 60000;
      const timer = setTimeout(() => {
        reject(new Error('Worker finish timeout'));
      }, timeout);

      this.finishResolve = (result) => {
        clearTimeout(timer);
        resolve(result);
      };
      this.finishReject = (err) => {
        clearTimeout(timer);
        reject(err);
      };

      this.worker.postMessage({
        type: 'finish'
      } satisfies WorkerInMessage);
    });
  }

  /**
   * 设置进度回调
   */
  onProgress(callback: (progress: number, status: string) => void): void {
    this.progressCallback = callback;
  }

  /**
   * 终止 Worker
   */
  terminate(): void {
    this.isTerminated = true;
    this.worker.terminate();

    // 清理所有 pending promises
    if (this.pendingReject) {
      this.pendingReject(new Error('Worker terminated'));
    }
    if (this.finishReject) {
      this.finishReject(new Error('Worker terminated'));
    }

    this.pendingResolve = null;
    this.pendingReject = null;
    this.finishResolve = null;
    this.finishReject = null;
    this.progressCallback = null;
  }

  /**
   * 检查是否已终止
   */
  get terminated(): boolean {
    return this.isTerminated;
  }
}
