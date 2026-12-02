import decoderUrl from 'libheif-js/libheif-wasm/libheif-bundle.mjs?url&no-inline';
import { checkDimensions } from './image-formats';
import type { HeicRequest, HeicResult } from './heic-protocol';

interface HeifImage {
  get_width(): number;
  get_height(): number;
  is_primary(): boolean;
  display(target: ImageData, callback: (pixels: ImageData | null) => void): void;
  free(): void;
}

interface HeifModule {
  HeifDecoder: new () => { decode(bytes: Uint8Array): HeifImage[] };
}

export class HeicUnavailableError extends Error {}

async function loadDecoder(): Promise<HeifModule> {
  try {
    const { default: initialize }: { default: () => Promise<HeifModule> } = await import(/* @vite-ignore */ decoderUrl);
    return await initialize();
  } catch {
    throw new HeicUnavailableError('HEIC dönüştürücüsü bu ortamda başlatılamadı.');
  }
}

export async function decodeHeic({ file, decodePixels }: HeicRequest): Promise<HeicResult> {
  const { HeifDecoder } = await loadDecoder();
  let images: HeifImage[];
  try {
    images = new HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()));
  } catch {
    throw new Error('HEIC dosyası açılamadı. Dosya bozuk olabilir veya kodlaması desteklenmiyor.');
  }
  try {
    const image = images.find((entry) => entry.is_primary());
    if (!image) throw new Error('HEIC dosyasında okunabilir bir ana görsel bulunamadı.');
    const dimensions = { width: image.get_width(), height: image.get_height() };
    checkDimensions(dimensions);
    if (!decodePixels) return { dimensions };
    const buffer = new ImageData(dimensions.width, dimensions.height);
    const display = await new Promise<ImageData>((resolve, reject) => {
      image.display(buffer, (result) => {
        if (result) resolve(result);
        else reject(new Error('HEIC görseli çözülemedi. Dosya bozuk olabilir veya kodlaması desteklenmiyor.'));
      });
    });
    return { dimensions, pixels: display.data };
  } finally {
    images.forEach((image) => image.free());
  }
}

export function prepareHeicError(error: unknown): string {
  if (error instanceof Error && /^(HEIC|Görsel)/.test(error.message)) return error.message;
  return 'HEIC görseli okunamadı. Dosya bozuk olabilir veya görsel belleğe sığmıyor olabilir.';
}
