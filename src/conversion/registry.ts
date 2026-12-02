import { canEncode, convertImage } from './canvas-image';
import { inspectImage, jpeg, png, webp } from './image-formats';
import type { Conversion, Format, SourceInfo } from './types';

function imageConversion(source: Format, target: Format): Conversion {
  return {
    source,
    target,
    settings: { quality: target.id !== 'png', scales: [100, 75, 50, 25] },
    note: target.id === 'jpeg' ? 'Saydam alanlar beyaz olur.' : '',
    available: () => canEncode(target.mime),
    run: (file, dimensions, options) => convertImage(file, source, target, dimensions, options),
  };
}

export const formatGroups = [{ label: 'Görseller', formats: [jpeg, png, webp] }] as const;
const sourceInspectors = [inspectImage] satisfies Array<(file: File) => Promise<SourceInfo>>;

const conversions = [
  imageConversion(png, jpeg), imageConversion(png, webp),
  imageConversion(jpeg, png), imageConversion(jpeg, webp),
  imageConversion(webp, png), imageConversion(webp, jpeg),
];

export async function analyzeFile(file: File): Promise<SourceInfo> {
  // The initial registry handles raster images. Dispatch by signature when adding another engine.
  return sourceInspectors[0](file);
}

export async function getTargets(source: Format): Promise<Conversion[]> {
  const candidates = conversions.filter((conversion) => conversion.source.id === source.id);
  const available = await Promise.all(candidates.map((candidate) => candidate.available()));
  return candidates.filter((_, index) => available[index]);
}

export function outputName(original: string, target: Format): string {
  const dot = original.lastIndexOf('.');
  const stem = (dot > 0 ? original.slice(0, dot) : original)
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/g, '').trim();
  const safeStem = /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(stem) ? `_${stem}` : stem;
  return `${Array.from(safeStem || 'gorsel').slice(0, 80).join('')}-donusturuldu.${target.extensions[0]}`;
}
