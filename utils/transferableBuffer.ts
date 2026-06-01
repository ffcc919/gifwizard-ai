export function toTransferableArrayBuffer(view: Uint8ClampedArray): ArrayBuffer {
  if (view.byteOffset === 0 && view.byteLength === view.buffer.byteLength) {
    return view.buffer;
  }

  return view.slice().buffer;
}
