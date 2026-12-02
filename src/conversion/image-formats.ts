import type { Dimensions, Format, SourceInfo } from './types';

export const MAX_INPUT_BYTES = 32 * 1024 * 1024;
export const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
export const MAX_QUEUE_BYTES = 256 * 1024 * 1024;
export const MAX_PIXELS = 24_000_000;
export const MAX_SIDE = 8192;

export const png = { id: 'png', category: 'Görseller', label: 'PNG', mime: 'image/png', extensions: ['png'] } as const satisfies Format;
export const jpeg = { id: 'jpeg', category: 'Görseller', label: 'JPEG', mime: 'image/jpeg', extensions: ['jpg', 'jpeg', 'jpe'] } as const satisfies Format;
export const webp = { id: 'webp', category: 'Görseller', label: 'WebP', mime: 'image/webp', extensions: ['webp'] } as const satisfies Format;

function invalid(): never {
  throw new Error('Görsel eksik veya bozuk. Dosyanın sağlam bir kopyasını seçin.');
}

function animated(): never {
  throw new Error('Hareketli görseller desteklenmiyor. Tek kareli bir görsel seçin.');
}

function tag(bytes: Uint8Array, offset: number): string {
  return String.fromCharCode(...bytes.subarray(offset, offset + 4));
}

function readPng(bytes: Uint8Array, view: DataView): Dimensions {
  if (bytes.length < 33 || tag(bytes, 12) !== 'IHDR' || view.getUint32(8) !== 13) invalid();
  const dimensions = { width: view.getUint32(16), height: view.getUint32(20) };
  for (let index = 8; index + 12 <= bytes.length;) {
    const length = view.getUint32(index);
    if (index + 12 + length > bytes.length) invalid();
    const type = tag(bytes, index + 4);
    if (type === 'acTL' || type === 'fcTL' || type === 'fdAT') animated();
    if (type === 'IEND' && length === 0) return dimensions;
    index += 12 + length;
  }
  return invalid();
}

const jpegFrameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);

function readJpeg(bytes: Uint8Array, view: DataView): Dimensions {
  let index = 2;
  while (index < bytes.length) {
    if (bytes[index++] !== 0xff) invalid();
    while (bytes[index] === 0xff) index++;
    const marker = bytes[index++];
    if (marker === 0xda || marker === 0xd9 || index + 2 > bytes.length) break;
    const length = view.getUint16(index);
    if (length < 2 || index + length > bytes.length) invalid();
    if (jpegFrameMarkers.has(marker) && length >= 8) {
      return { height: view.getUint16(index + 3), width: view.getUint16(index + 5) };
    }
    index += length;
  }
  return invalid();
}

function readUint24(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | bytes[offset + 1] << 8 | bytes[offset + 2] << 16;
}

function readWebp(bytes: Uint8Array, view: DataView): Dimensions {
  const end = view.getUint32(4, true) + 8;
  if (end !== bytes.length) invalid();
  let dimensions: Dimensions | undefined;
  for (let index = 12; index + 8 <= end;) {
    const type = tag(bytes, index);
    const length = view.getUint32(index + 4, true);
    const start = index + 8;
    index = start + length + (length % 2);
    if (index > end) invalid();
    if (type === 'ANIM' || type === 'ANMF') animated();
    if (type === 'VP8X' && length >= 10) {
      if (bytes[start] & 2) animated();
      dimensions = { width: readUint24(bytes, start + 4) + 1, height: readUint24(bytes, start + 7) + 1 };
    } else if (!dimensions && type === 'VP8L' && length >= 5 && bytes[start] === 0x2f) {
      const size = view.getUint32(start + 1, true);
      dimensions = { width: (size & 0x3fff) + 1, height: ((size >>> 14) & 0x3fff) + 1 };
    } else if (!dimensions && type === 'VP8 ' && length >= 10
      && bytes[start + 3] === 0x9d && bytes[start + 4] === 1 && bytes[start + 5] === 0x2a) {
      dimensions = { width: view.getUint16(start + 6, true) & 0x3fff, height: view.getUint16(start + 8, true) & 0x3fff };
    }
  }
  return dimensions ?? invalid();
}

export function checkDimensions({ width, height }: Dimensions): void {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1) invalid();
  if (width > MAX_SIDE || height > MAX_SIDE || width * height > MAX_PIXELS) {
    throw new Error('Görsel çok büyük. En fazla 24 megapiksel ve her kenarda 8.192 piksel desteklenir.');
  }
}

export function checkInputSize(file: File): void {
  if (!file.size) throw new Error('Dosya boş.');
  if (file.size > MAX_INPUT_BYTES) throw new Error('Dosya 32 MiB sınırını aşıyor.');
}

export async function inspectImage(file: File): Promise<SourceInfo> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let source: SourceInfo;
  if (bytes.length >= 8 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a) {
    source = { format: png, dimensions: readPng(bytes, view) };
  } else if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    source = { format: jpeg, dimensions: readJpeg(bytes, view) };
  } else if (bytes.length >= 12 && tag(bytes, 0) === 'RIFF' && tag(bytes, 8) === 'WEBP') {
    source = { format: webp, dimensions: readWebp(bytes, view) };
  } else {
    throw new Error('Dosya içeriği desteklenen bir PNG, JPEG, WebP veya HEIC görseli olarak tanınmadı.');
  }
  checkDimensions(source.dimensions);
  return source;
}
