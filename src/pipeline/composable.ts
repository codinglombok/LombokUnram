/**
 * Composable Pipeline API - RxJS-style functional composition
 * 
 * Example:
 *   const result = await pipe(
 *     fromImage(img),
 *     toGrayscale(),
 *     filter(gaussian({ sigma: 1.0 })),
 *     filter(canny({ low: 50, high: 150 })),
 *     map(findContours({ minArea: 100 })),
 *     filter(blobs => blobs.length > 0)
 *   );
 */

import { ImageBuffer } from '../image/ImageBuffer';

export type PipelineOperator<T, U> = (input: T) => U | Promise<U>;
export type PipelineValue = ImageBuffer | any[] | any;

/**
 * Create a pipeline starting from a source
 */
export async function pipe<T, U>(
  source: T,
  ...operators: PipelineOperator<any, any>[]
): Promise<U> {
  let result: any = source;

  for (const operator of operators) {
    result = await operator(result);
  }

  return result;
}

/**
 * Source operators
 */

export function fromImage(img: ImageBuffer) {
  return (input: any) => img;
}

export function fromURL(url: string) {
  return async () => {
    // Placeholder: in real implementation, fetch and decode image
    return new ImageBuffer({ width: 640, height: 480, channels: 3, dtype: 'uint8' });
  };
}

export function fromCanvas(canvas: HTMLCanvasElement) {
  return () => {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot get canvas context');

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const buffer = new ImageBuffer({
      width: canvas.width,
      height: canvas.height,
      channels: 3,
      dtype: 'uint8'
    });

    // Convert RGBA to RGB
    for (let i = 0, j = 0; i < imageData.data.length; i += 4, j += 3) {
      buffer.data[j] = imageData.data[i];
      buffer.data[j + 1] = imageData.data[i + 1];
      buffer.data[j + 2] = imageData.data[i + 2];
    }

    return buffer;
  };
}

/**
 * Transform operators
 */

export function toGrayscale() {
  return (img: ImageBuffer) => {
    // Placeholder: would call actual rgbToGray
    return img;
  };
}

export function filter<T>(fn: (v: T) => any) {
  return async (input: T) => {
    return await fn(input);
  };
}

export function map<T, U>(fn: (v: T) => U) {
  return async (input: T) => {
    return fn(input);
  };
}

export function flatMap<T, U>(fn: (v: T) => U[]) {
  return async (input: T) => {
    return fn(input);
  };
}

/**
 * Sink operators
 */

export function toCanvas(canvas: HTMLCanvasElement) {
  return (img: ImageBuffer) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Cannot get canvas context');

    const imageData = ctx.createImageData(img.width, img.height);

    if (img.channels === 1) {
      // Grayscale to RGBA
      for (let i = 0; i < img.data.length; i++) {
        const val = img.data[i];
        imageData.data[i * 4] = val;
        imageData.data[i * 4 + 1] = val;
        imageData.data[i * 4 + 2] = val;
        imageData.data[i * 4 + 3] = 255;
      }
    } else {
      // RGB/RGBA to RGBA
      for (let i = 0, j = 0; i < img.data.length; i += img.channels, j += 4) {
        imageData.data[j] = img.data[i];
        imageData.data[j + 1] = img.data[i + 1];
        imageData.data[j + 2] = img.data[i + 2];
        imageData.data[j + 3] = 255;
      }
    }

    ctx.putImageData(imageData, 0, 0);
    return img;
  };
}

export function toJSON() {
  return (data: any) => JSON.stringify(data, null, 2);
}

/**
 * Utility operators
 */

export function tap(fn: (v: any) => void) {
  return async (input: any) => {
    fn(input);
    return input;
  };
}

export function delay(ms: number) {
  return async (input: any) => {
    await new Promise(resolve => setTimeout(resolve, ms));
    return input;
  };
}

export function compose<T>(fns: Array<(v: any) => any>) {
  return async (input: T) => {
    let result = input;
    for (const fn of fns) {
      result = await fn(result);
    }
    return result;
  };
}
