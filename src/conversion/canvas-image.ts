import { checkDimensions, MAX_OUTPUT_BYTES } from './image-formats';
import type { ConversionOptions, Dimensions, Format } from './types';

function encode(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob?.type === mime && blob.size > 0) resolve(blob);
      else reject(new Error('Bu ortam seçilen çıktı biçimini üretemedi.'));
    }, mime, quality);
  });
}

const encoderSupport = new Map<string, Promise<boolean>>();

export function canEncode(mime: string): Promise<boolean> {
  const cached = encoderSupport.get(mime);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1;
  const result = encode(canvas, mime).then(() => true, () => false);
  encoderSupport.set(mime, result);
  return result;
}

function decode(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Görsel açılamadı. Dosya bozuk olabilir veya bu ortam dosyanın kodlamasını desteklemiyor.'));
    image.src = url;
  });
}

export async function convertImage(
  file: File,
  source: Format,
  target: Format,
  dimensions: Dimensions,
  options: ConversionOptions,
): Promise<Blob> {
  checkDimensions(dimensions);
  return withDecodedImage(file, source, (image, original) => encodeImage(image, original, target, options));
}

export async function withDecodedImage(
  file: File,
  source: Format,
  run: (image: HTMLImageElement, dimensions: Dimensions) => Promise<Blob>,
): Promise<Blob> {
  const url = URL.createObjectURL(file.slice(0, file.size, source.mime));
  try {
    const image = await decode(url);
    return await run(image, { width: image.naturalWidth, height: image.naturalHeight });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function encodeCanvas(canvas: HTMLCanvasElement, mime: string, quality?: number): Promise<Blob> {
  const output = await encode(canvas, mime, quality);
  if (output.size > MAX_OUTPUT_BYTES) throw new Error('Çıktı 64 MiB sınırını aşıyor. Daha küçük bir boyut seçin.');
  return output;
}

export async function encodeImage(
  image: CanvasImageSource,
  dimensions: Dimensions,
  target: Format,
  options: ConversionOptions,
): Promise<Blob> {
  checkDimensions(dimensions);
  const canvas = document.createElement('canvas');
  try {
    canvas.width = Math.max(1, Math.round(dimensions.width * options.scale / 100));
    canvas.height = Math.max(1, Math.round(dimensions.height * options.scale / 100));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Bu ortam görsel dönüştürmeyi başlatamadı.');
    if (target.id === 'jpeg') {
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await encodeCanvas(canvas, target.mime, target.id === 'png' ? undefined : options.quality / 100);
  } finally {
    canvas.width = canvas.height = 0;
  }
}
