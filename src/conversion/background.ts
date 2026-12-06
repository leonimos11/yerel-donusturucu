import { env, InferenceSession, Tensor } from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url&no-inline';
import wasmModuleUrl from 'onnxruntime-web/ort-wasm-simd-threaded.mjs?url&no-inline';
import { encodeCanvas, withDecodedImage } from './canvas-image';
import { heic, withHeicBitmap } from './heic-image';
import { checkDimensions, png } from './image-formats';
import type { ConversionOptions, Dimensions, Format } from './types';

const MODEL_SIZE = 320;
const AREA = MODEL_SIZE * MODEL_SIZE;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];
let session: Promise<InferenceSession> | undefined;

function getSession(): Promise<InferenceSession> {
  if (!session) {
    env.wasm.numThreads = 1;
    env.wasm.proxy = false;
    env.wasm.wasmPaths = {
      wasm: new URL(wasmUrl, window.location.href).href,
      mjs: new URL(wasmModuleUrl, window.location.href).href,
    };
    const model = new URL(`${import.meta.env.BASE_URL}models/u2netp.onnx`, window.location.href);
    session = InferenceSession.create(model.href, { executionProviders: ['wasm'] }).catch(() => {
      session = undefined;
      throw new Error('Arka plan modeli yüklenemedi. Sayfayı yenileyip yeniden deneyin.');
    });
  }
  return session;
}

function getContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Arka plan kaldırma bu ortamda başlatılamadı.');
  return context;
}

function readImage(context: CanvasRenderingContext2D, image: CanvasImageSource): Float32Array {
  context.fillStyle = '#fff';
  context.fillRect(0, 0, MODEL_SIZE, MODEL_SIZE);
  context.drawImage(image, 0, 0, MODEL_SIZE, MODEL_SIZE);
  const { data } = context.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE);
  let brightest = 1;
  for (let index = 0; index < data.length; index += 4) {
    brightest = Math.max(brightest, data[index], data[index + 1], data[index + 2]);
  }
  const input = new Float32Array(AREA * 3);
  for (let channel = 0; channel < 3; channel++) {
    for (let pixel = 0; pixel < AREA; pixel++) {
      input[channel * AREA + pixel] = (data[pixel * 4 + channel] / brightest - MEAN[channel]) / STD[channel];
    }
  }
  return input;
}

function drawMask(context: CanvasRenderingContext2D, scores: Float32Array): void {
  let min = Infinity;
  let max = -Infinity;
  for (const score of scores) {
    min = Math.min(min, score);
    max = Math.max(max, score);
  }
  if (scores.length !== AREA || !Number.isFinite(max - min) || max - min < 0.01) {
    throw new Error('Görselde belirgin bir ön plan bulunamadı.');
  }
  const mask = context.createImageData(MODEL_SIZE, MODEL_SIZE);
  for (let pixel = 0; pixel < AREA; pixel++) {
    const opacity = ((scores[pixel] - min) / (max - min) - 0.05) / 0.9;
    mask.data[pixel * 4 + 3] = opacity * 255;
  }
  context.putImageData(mask, 0, 0);
}

async function makeMask(canvas: HTMLCanvasElement, image: CanvasImageSource): Promise<void> {
  canvas.width = canvas.height = MODEL_SIZE;
  const context = getContext(canvas);
  const runtime = await getSession();
  const input = new Tensor('float32', readImage(context, image), [1, 3, MODEL_SIZE, MODEL_SIZE]);
  const outputName = runtime.outputNames[0];
  try {
    const output = (await runtime.run({ [runtime.inputNames[0]]: input }, [outputName]))[outputName];
    try {
      if (!(output.data instanceof Float32Array)) throw new Error('Arka plan maskesi okunamadı.');
      drawMask(context, output.data);
    } finally {
      output.dispose();
    }
  } finally {
    input.dispose();
  }
}

async function cutOut(image: CanvasImageSource, dimensions: Dimensions, scale: number): Promise<Blob> {
  checkDimensions(dimensions);
  const mask = document.createElement('canvas');
  const canvas = document.createElement('canvas');
  try {
    await makeMask(mask, image);
    canvas.width = Math.max(1, Math.round(dimensions.width * scale / 100));
    canvas.height = Math.max(1, Math.round(dimensions.height * scale / 100));
    const context = getContext(canvas);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    context.globalCompositeOperation = 'destination-in';
    context.drawImage(mask, 0, 0, canvas.width, canvas.height);
    return await encodeCanvas(canvas, png.mime);
  } finally {
    mask.width = mask.height = canvas.width = canvas.height = 0;
  }
}

export function removeBackground(file: File, source: Format, options: ConversionOptions): Promise<Blob> {
  const render = (image: CanvasImageSource, dimensions: Dimensions) => cutOut(image, dimensions, options.scale);
  return source.id === heic.id ? withHeicBitmap(file, render) : withDecodedImage(file, source, render);
}
