export interface Format {
  id: string;
  category: string;
  label: string;
  mime: string;
  extensions: readonly [string, ...string[]];
}

export interface Dimensions {
  width: number;
  height: number;
}

export interface ConversionOptions {
  scale: number;
  quality: number;
}

export interface Conversion {
  source: Format;
  target: Format;
  settings: { quality: boolean; scales: readonly number[] };
  note: string;
  available: () => Promise<boolean>;
  run: (file: File, dimensions: Dimensions, options: ConversionOptions) => Promise<Blob>;
}

export interface SourceInfo {
  format: Format;
  dimensions: Dimensions;
}
