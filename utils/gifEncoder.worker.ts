import { createGifStreamEncoder, type GifEncodeStats, type GifStreamEncoder } from './gifEncoder';

export type WorkerStartMessage = {
  type: 'start';
  payload: {
    width: number;
    height: number;
    delayMs: number;
    quality: number;
    enableDither?: boolean;
    enhanceSharpness?: number;
    useLocalPalette?: boolean;
    totalFrames?: number;
    encodedFrameCount?: number;
  };
};

export type WorkerFrameMessage = {
  type: 'sampleFrame' | 'addFrame';
  payload: {
    rgba: Uint8ClampedArray | ArrayBuffer;
    width: number;
    height: number;
  };
};

export type WorkerFinishSamplingMessage = {
  type: 'finishSampling';
};

export type WorkerFinishMessage = {
  type: 'finish';
};

export type WorkerAbortMessage = {
  type: 'abort';
};

export type WorkerInMessage =
  | WorkerStartMessage
  | WorkerFrameMessage
  | WorkerFinishSamplingMessage
  | WorkerFinishMessage
  | WorkerAbortMessage;

export type WorkerOutMessage =
  | { type: 'readyForFrame' }
  | { type: 'progress'; payload: { progress: number } }
  | { type: 'done'; payload: { bytes: ArrayBuffer; stats: GifEncodeStats } }
  | { type: 'error'; payload: { message: string } };

let encoder: GifStreamEncoder | null = null;
let started = false;
let samplingFinished = false;
let aborted = false;

function resetState() {
  encoder = null;
  started = false;
  samplingFinished = false;
  aborted = false;
}

function makeFrame(payload: WorkerFrameMessage['payload']) {
  const expectedLength = payload.width * payload.height * 4;
  const rgba = payload.rgba instanceof Uint8ClampedArray
    ? payload.rgba
    : new Uint8ClampedArray(payload.rgba);

  if (rgba.length !== expectedLength) {
    throw new Error(`Invalid RGBA length: got ${rgba.length}, expected ${expectedLength}`);
  }

  return {
    rgba,
    width: payload.width,
    height: payload.height
  };
}

self.onmessage = (ev: MessageEvent<WorkerInMessage>) => {
  try {
    const msg = ev.data;

    if (msg.type === 'abort') {
      aborted = true;
      resetState();
      return;
    }

    if (msg.type === 'start') {
      resetState();
      started = true;
      encoder = createGifStreamEncoder(
        msg.payload.width,
        msg.payload.height,
        msg.payload.delayMs,
        {
          quality: msg.payload.quality,
          enableDither: msg.payload.enableDither,
          enhanceSharpness: msg.payload.enhanceSharpness,
          useLocalPalette: msg.payload.useLocalPalette,
          totalFrames: msg.payload.totalFrames,
          encodedFrameCount: msg.payload.encodedFrameCount
        }
      );
      (self as any).postMessage({ type: 'readyForFrame' } satisfies WorkerOutMessage);
      return;
    }

    if (!started || !encoder) {
      throw new Error('Worker not started');
    }

    if (msg.type === 'sampleFrame') {
      if (aborted) throw new Error('Cancelled');
      if (samplingFinished) throw new Error('Sampling has already finished');
      encoder.sampleFrame(makeFrame(msg.payload));
      (self as any).postMessage({ type: 'readyForFrame' } satisfies WorkerOutMessage);
      return;
    }

    if (msg.type === 'finishSampling') {
      if (aborted) throw new Error('Cancelled');
      encoder.finishSampling();
      samplingFinished = true;
      (self as any).postMessage({ type: 'readyForFrame' } satisfies WorkerOutMessage);
      return;
    }

    if (msg.type === 'addFrame') {
      if (aborted) throw new Error('Cancelled');
      if (!samplingFinished) throw new Error('Sampling must finish before encoding');
      encoder.encodeFrame(makeFrame(msg.payload));
      (self as any).postMessage({
        type: 'progress',
        payload: { progress: encoder.getEncodedProgress() }
      } satisfies WorkerOutMessage);
      (self as any).postMessage({ type: 'readyForFrame' } satisfies WorkerOutMessage);
      return;
    }

    if (msg.type === 'finish') {
      if (aborted) throw new Error('Cancelled');
      if (!samplingFinished) {
        encoder.finishSampling();
        samplingFinished = true;
      }

      const result = encoder.finish();
      const buffer = result.bytes.buffer;
      (self as any).postMessage({
        type: 'done',
        payload: { bytes: buffer, stats: result.stats }
      } satisfies WorkerOutMessage, [buffer]);

      resetState();
    }
  } catch (e: any) {
    (self as any).postMessage({
      type: 'error',
      payload: { message: e?.message || String(e) }
    } satisfies WorkerOutMessage);
  }
};
