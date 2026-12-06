import { encodeImage } from './canvas-image';
import type { HeicRequest, HeicResponse, HeicResult } from './heic-protocol';
import type { ConversionOptions, Dimensions, Format, SourceInfo } from './types';

export const heic = { id: 'heic', category: 'Görseller', label: 'HEIC', mime: 'image/heic', extensions: ['heic', 'heif'] } as const satisfies Format;

const stillBrands = new Set(['heic', 'heix', 'heim', 'heis']);
const sequenceBrands = new Set(['hevc', 'hevx', 'hevm', 'hevs']);

export function isHeic(header: Uint8Array): boolean {
  if (header.byteLength < 16 || String.fromCharCode(...header.subarray(4, 8)) !== 'ftyp') return false;
  const view = new DataView(header.buffer, header.byteOffset, header.byteLength);
  const end = Math.min(view.getUint32(0), header.byteLength);
  let matches = false;
  let isSequence = false;
  for (let offset = 8; offset + 4 <= end; offset += 4) {
    if (offset === 12) continue;
    const brand = String.fromCharCode(...header.subarray(offset, offset + 4));
    matches ||= stillBrands.has(brand);
    isSequence ||= sequenceBrands.has(brand);
  }
  if (isSequence) {
    throw new Error('HEIC görsel dizileri desteklenmiyor. Tek fotoğraf içeren bir HEIC dosyası seçin.');
  }
  return matches;
}

class HeicWorkerError extends Error {}

function requestWorker(request: HeicRequest): Promise<HeicResult> {
  let worker: Worker;
  try {
    worker = new Worker(new URL('./heic-worker.ts', import.meta.url), { type: 'module' });
  } catch {
    return Promise.reject(new HeicWorkerError('HEIC dönüştürücüsü bu ortamda başlatılamadı.'));
  }
  let timer: number | undefined;
  return new Promise<HeicResult>((resolve, reject) => {
    timer = window.setTimeout(() => reject(new Error('HEIC işlemi zaman aşımına uğradı.')), 60_000);
    worker.onmessage = (event: MessageEvent<HeicResponse>) => {
      const result = event.data;
      if ('error' in result) reject(result.unavailable ? new HeicWorkerError(result.error) : new Error(result.error));
      else resolve(result);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      reject(new HeicWorkerError('HEIC dönüştürücüsü bu ortamda başlatılamadı.'));
    };
    worker.onmessageerror = () => reject(new Error('HEIC görseli okunamadı.'));
    worker.postMessage(request);
  }).finally(() => {
    window.clearTimeout(timer);
    worker.terminate();
  });
}

async function requestHeic(request: HeicRequest): Promise<HeicResult> {
  try {
    return await requestWorker(request);
  } catch (error) {
    if (!(error instanceof HeicWorkerError)) throw error;
    // Some WebViews block workers on their local app protocol.
    const { decodeHeic, prepareHeicError } = await import('./heic-decoder');
    try {
      return await decodeHeic(request);
    } catch (decodeError) {
      throw new Error(prepareHeicError(decodeError));
    }
  }
}

export async function inspectHeic(file: File): Promise<SourceInfo> {
  const { dimensions } = await requestHeic({ file, decodePixels: false });
  return { format: heic, dimensions };
}

export async function convertHeic(file: File, target: Format, options: ConversionOptions): Promise<Blob> {
  return withHeicBitmap(file, (bitmap, dimensions) => encodeImage(bitmap, dimensions, target, options));
}

export async function withHeicBitmap(
  file: File,
  run: (bitmap: ImageBitmap, dimensions: Dimensions) => Promise<Blob>,
): Promise<Blob> {
  const { dimensions: { width, height }, pixels } = await requestHeic({ file, decodePixels: true });
  if (!pixels) throw new Error('HEIC görseli okunamadı.');
  const bitmap = await createImageBitmap(new ImageData(pixels, width, height));
  try {
    return await run(bitmap, { width, height });
  } finally {
    bitmap.close();
  }
}
