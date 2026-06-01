import test from 'node:test';
import assert from 'node:assert/strict';

import { GifEncoderWorkerWrapper } from '../../utils/workerWrapper.ts';

type PostedMessage = {
  message: unknown;
  transfer: Transferable[];
};

class FakeWorker {
  public onmessage: ((event: MessageEvent<any>) => void) | null = null;
  public onerror: ((event: ErrorEvent) => void) | null = null;
  public postedMessages: PostedMessage[] = [];
  public terminated = false;

  postMessage(message: unknown, transfer: Transferable[] = []): void {
    this.postedMessages.push({ message, transfer });
  }

  terminate(): void {
    this.terminated = true;
  }

  emitMessage(message: unknown): void {
    this.onmessage?.({ data: message } as MessageEvent<any>);
  }

  emitError(message: string): void {
    this.onerror?.({ message } as ErrorEvent);
  }
}

test('start forwards advanced encoder options before resolving', async () => {
  const worker = new FakeWorker();
  const wrapper = new GifEncoderWorkerWrapper(worker as unknown as Worker);

  const startPromise = wrapper.start(320, 240, 100, 8, {
    timeout: 1000,
    enableDither: true,
    enhanceSharpness: 0.8,
    useLocalPalette: true,
    totalFrames: 12,
    encodedFrameCount: 6
  });

  assert.deepEqual(worker.postedMessages[0], {
    message: {
      type: 'start',
      payload: {
        width: 320,
        height: 240,
        delayMs: 100,
        quality: 8,
        enableDither: true,
        enhanceSharpness: 0.8,
        useLocalPalette: true,
        totalFrames: 12,
        encodedFrameCount: 6
      }
    },
    transfer: []
  });

  worker.emitMessage({ type: 'readyForFrame' });
  await startPromise;
});

test('start preserves clarity-first defaults for high quality jobs', async () => {
  const worker = new FakeWorker();
  const wrapper = new GifEncoderWorkerWrapper(worker as unknown as Worker);

  const startPromise = wrapper.start(640, 360, 83, 9, {
    timeout: 1000,
    enableDither: true,
    enhanceSharpness: 0.7,
    useLocalPalette: true,
    totalFrames: 9,
    encodedFrameCount: 9
  });

  assert.deepEqual(worker.postedMessages[0], {
    message: {
      type: 'start',
      payload: {
        width: 640,
        height: 360,
        delayMs: 83,
        quality: 9,
        enableDither: true,
        enhanceSharpness: 0.7,
        useLocalPalette: true,
        totalFrames: 9,
        encodedFrameCount: 9
      }
    },
    transfer: []
  });

  worker.emitMessage({ type: 'readyForFrame' });
  await startPromise;
});

test('addFrame transfers the provided RGBA buffer without copying', async () => {
  const worker = new FakeWorker();
  const wrapper = new GifEncoderWorkerWrapper(worker as unknown as Worker);
  const rgba = new Uint8ClampedArray([1, 2, 3, 4]).buffer;

  const addFramePromise = wrapper.addFrame(rgba, 1, 1, { timeout: 1000 });

  assert.equal(worker.postedMessages[0]?.message && (worker.postedMessages[0].message as any).type, 'addFrame');
  assert.equal((worker.postedMessages[0].message as any).payload.rgba, rgba);
  assert.deepEqual(worker.postedMessages[0].transfer, [rgba]);

  worker.emitMessage({ type: 'readyForFrame' });
  await addFramePromise;
});

test('sampleFrame transfers RGBA data through the sampling channel', async () => {
  const worker = new FakeWorker();
  const wrapper = new GifEncoderWorkerWrapper(worker as unknown as Worker);
  const rgba = new Uint8ClampedArray([1, 2, 3, 4]).buffer;

  const samplePromise = wrapper.sampleFrame(rgba, 1, 1, { timeout: 1000 });

  assert.equal(worker.postedMessages[0]?.message && (worker.postedMessages[0].message as any).type, 'sampleFrame');
  assert.equal((worker.postedMessages[0].message as any).payload.rgba, rgba);
  assert.deepEqual(worker.postedMessages[0].transfer, [rgba]);

  worker.emitMessage({ type: 'readyForFrame' });
  await samplePromise;
});

test('finishSampling sends the palette-finalization message', async () => {
  const worker = new FakeWorker();
  const wrapper = new GifEncoderWorkerWrapper(worker as unknown as Worker);

  const finishSamplingPromise = wrapper.finishSampling({ timeout: 1000 });

  assert.deepEqual(worker.postedMessages[0], {
    message: { type: 'finishSampling' },
    transfer: []
  });

  worker.emitMessage({ type: 'readyForFrame' });
  await finishSamplingPromise;
});

test('finish resolves worker bytes and streams progress updates', async () => {
  const worker = new FakeWorker();
  const wrapper = new GifEncoderWorkerWrapper(worker as unknown as Worker);
  const progressEvents: Array<{ progress: number; status: string }> = [];

  wrapper.onProgress((progress, status) => {
    progressEvents.push({ progress, status });
  });

  const finishPromise = wrapper.finish({ timeout: 1000 });

  assert.equal((worker.postedMessages[0].message as any).type, 'finish');

  worker.emitMessage({ type: 'progress', payload: { progress: 37 } });
  worker.emitMessage({
    type: 'done',
    payload: {
      bytes: new Uint8Array([7, 8, 9]).buffer,
      stats: { encodedFrames: 1 }
    }
  });

  const result = await finishPromise;

  assert.deepEqual(progressEvents, [{ progress: 37, status: '' }]);
  assert.deepEqual(Array.from(new Uint8Array(result.bytes)), [7, 8, 9]);
  assert.deepEqual(result.stats, { encodedFrames: 1 });
});
