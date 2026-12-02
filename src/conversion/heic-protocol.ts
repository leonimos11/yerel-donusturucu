import type { Dimensions } from './types';

export interface HeicRequest {
  file: File;
  decodePixels: boolean;
}

export interface HeicResult {
  dimensions: Dimensions;
  pixels?: Uint8ClampedArray<ArrayBuffer>;
}

export type HeicResponse = HeicResult | { error: string; unavailable: boolean };
