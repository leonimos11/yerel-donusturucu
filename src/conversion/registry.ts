import { canEncode, convertImage } from './canvas-image';
import { convertHeic, heic, inspectHeic, isHeic } from './heic-image';
import { checkInputSize, inspectImage, jpeg, png, webp } from './image-formats';
import type { Conversion, Format, SourceInfo } from './types';

function imageConversion(source: Format, target: Format): Conversion {
  return {
    source,
    target,
    settings: { quality: target.id !== 'png', scales: [100, 75, 50, 25] },
    note: target.id === 'jpeg' ? 'Saydam alanlar beyaz olur.' : '',
    available: () => canEncode(target.mime),
    run: source.id === heic.id
      ? (file, _dimensions, options) => convertHeic(file, target, options)
      : (file, dimensions, options) => convertImage(file, source, target, dimensions, options),
  };
}

export const formatGroups = [{ label: 'Görseller', formats: [jpeg, png, webp, heic] }] as const;

const conversions = [
  imageConversion(png, jpeg), imageConversion(png, webp),
  imageConversion(jpeg, png), imageConversion(jpeg, webp),
  imageConversion(webp, png), imageConversion(webp, jpeg),
  imageConversion(heic, jpeg), imageConversion(heic, png), imageConversion(heic, webp),
];

export async function analyzeFile(file: File): Promise<SourceInfo> {
  checkInputSize(file);
  const header = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  return isHeic(header) ? inspectHeic(file) : inspectImage(file);
}

export async function getTargets(source: Format): Promise<Conversion[]> {
  const candidates = conversions.filter((conversion) => conversion.source.id === source.id);
  const available = await Promise.all(candidates.map((candidate) => candidate.available()));
  return candidates.filter((_, index) => available[index]);
}

export function outputName(original: string, target: Format, withoutBackground = false): string {
  const dot = original.lastIndexOf('.');
  const stem = (dot > 0 ? original.slice(0, dot) : original)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '').trim();
  const safeStem = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(stem) ? `_${stem}` : stem;
  const suffix = withoutBackground ? 'arka-plansiz' : 'donusturuldu';
  return `${Array.from(safeStem || 'gorsel').slice(0, 80).join('')}-${suffix}.${target.extensions[0]}`;
}
