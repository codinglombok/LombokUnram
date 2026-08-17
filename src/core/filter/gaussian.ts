/**
 * Gaussian Blur Filter
 * 
 * Implements Gaussian blur via separable convolution:
 * - Separate into horizontal and vertical passes (faster)
 * - Automatic kernel size based on sigma
 * - Border handling options
 * 
 * Gaussian kernel: G(x,y) = 1/(2π*σ²) * exp(-(x²+y²)/(2σ²))
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface GaussianBlurOptions {
  sigma?: number; // Default: 1.0
  ksize?: number; // Kernel size (must be odd). If not set, computed from sigma
  borderType?: 'replicate' | 'reflect' | 'wrap' | 'constant';
  borderValue?: number; // For constant border
}

/**
 * Apply Gaussian blur to image
 * Optimized using separable convolution
 */
export function gaussianBlur(
  src: ImageBuffer,
  options: GaussianBlurOptions = {}
): ImageBuffer {
  const sigma = options.sigma ?? 1.0;
  let ksize = options.ksize;

  // Auto-compute kernel size from sigma if not provided
  if (!ksize) {
    ksize = Math.ceil(sigma * 3 * 2 + 1);
    if (ksize % 2 === 0) ksize++;
  }

  if (ksize < 1 || ksize % 2 === 0) {
    throw new Error('Kernel size must be positive odd number');
  }

  // Generate 1D Gaussian kernel
  const kernel = _gaussianKernel(ksize, sigma);

  // Apply separable convolution: horizontal then vertical
  const borderType = options.borderType ?? 'replicate';
  const borderValue = options.borderValue ?? 0;

  // Horizontal pass
  const horizontal = _convolveHorizontal(src, kernel, borderType, borderValue);

  // Vertical pass
  const result = _convolveVertical(horizontal, kernel, borderType, borderValue);

  return result;
}

/**
 * Apply Sobel filter for gradient computation
 * Used for edge detection
 */
export function sobel(
  src: ImageBuffer,
  direction: 'x' | 'y' | 'both' = 'both'
): ImageBuffer {
  if (src.channels !== 1) {
    throw new Error('Sobel filter requires single-channel image');
  }

  // Sobel kernels
  const sobelX = [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1],
  ];

  const sobelY = [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1],
  ];

  const gx = direction === 'y' ? null : _convolve2D(src, sobelX, 'replicate');
  const gy = direction === 'x' ? null : _convolve2D(src, sobelY, 'replicate');

  if (direction === 'x' && gx) return gx;
  if (direction === 'y' && gy) return gy;

  // Compute magnitude: sqrt(gx² + gy²)
  const magnitude = new ImageBuffer({
    width: src.width,
    height: src.height,
    channels: 1,
    dtype: 'uint8',
  });

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      const gxVal = (gx?.at(x, y) as number) ?? 0;
      const gyVal = (gy?.at(x, y) as number) ?? 0;
      const mag = Math.sqrt(gxVal * gxVal + gyVal * gyVal);
      magnitude.set(x, y, Math.min(255, Math.round(mag)));
    }
  }

  return magnitude;
}

/**
 * Canny edge detection
 * 
 * Algorithm:
 * 1. Gaussian blur to reduce noise
 * 2. Compute gradients (Sobel)
 * 3. Non-maximum suppression
 * 4. Double thresholding
 * 5. Edge tracking by hysteresis
 */
export interface CannyOptions {
  lowThreshold?: number; // Default: 50
  highThreshold?: number; // Default: 150
  sigma?: number; // Gaussian blur sigma, default: 1.0
  ksize?: number; // Kernel size, default: auto
}

export function canny(src: ImageBuffer, options: CannyOptions = {}): ImageBuffer {
  if (src.channels !== 1) {
    throw new Error('Canny edge detection requires single-channel image');
  }

  const lowThresh = options.lowThreshold ?? 50;
  const highThresh = options.highThreshold ?? 150;

  // Step 1: Gaussian blur
  const blurred = gaussianBlur(src, { sigma: options.sigma ?? 1.0, ksize: options.ksize });

  // Step 2: Compute gradients with Sobel
  const sobelX = _convolve2D(blurred, [
    [-1, 0, 1],
    [-2, 0, 2],
    [-1, 0, 1],
  ]);
  const sobelY = _convolve2D(blurred, [
    [-1, -2, -1],
    [0, 0, 0],
    [1, 2, 1],
  ]);

  // Compute magnitude and direction
  const { magnitude, direction } = _computeGradients(sobelX, sobelY);

  // Step 3: Non-maximum suppression
  const suppressed = _nonMaximumSuppression(magnitude, direction);

  // Step 4 & 5: Double thresholding and hysteresis
  const edges = _hysteresis(suppressed, lowThresh, highThresh);

  return edges;
}

// Private helper functions

function _gaussianKernel(ksize: number, sigma: number): Float32Array {
  const kernel = new Float32Array(ksize);
  const radius = Math.floor(ksize / 2);
  let sum = 0;

  for (let i = 0; i < ksize; i++) {
    const x = i - radius;
    const val = Math.exp(-(x * x) / (2 * sigma * sigma));
    kernel[i] = val;
    sum += val;
  }

  // Normalize
  for (let i = 0; i < ksize; i++) {
    kernel[i] /= sum;
  }

  return kernel;
}

function _convolveHorizontal(
  src: ImageBuffer,
  kernel: Float32Array,
  borderType: string,
  borderValue: number
): ImageBuffer {
  const radius = Math.floor(kernel.length / 2);
  const result = new ImageBuffer({
    width: src.width,
    height: src.height,
    channels: src.channels,
    dtype: 'float32',
  });

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      let sum = 0;

      for (let k = 0; k < kernel.length; k++) {
        const xx = x + k - radius;
        const val = _getBorderPixel(src, xx, y, borderType, borderValue);
        sum += val * kernel[k];
      }

      result.set(x, y, sum);
    }
  }

  return result;
}

function _convolveVertical(
  src: ImageBuffer,
  kernel: Float32Array,
  borderType: string,
  borderValue: number
): ImageBuffer {
  const radius = Math.floor(kernel.length / 2);
  const result = new ImageBuffer({
    width: src.width,
    height: src.height,
    channels: src.channels,
    dtype: 'uint8',
  });

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      let sum = 0;

      for (let k = 0; k < kernel.length; k++) {
        const yy = y + k - radius;
        const val = _getBorderPixel(src, x, yy, borderType, borderValue);
        sum += val * kernel[k];
      }

      // Clamp to 0-255 for uint8
      const clamped = Math.max(0, Math.min(255, Math.round(sum)));
      result.set(x, y, clamped);
    }
  }

  return result;
}

function _convolve2D(src: ImageBuffer, kernel: number[][], borderType = 'replicate'): ImageBuffer {
  const ksize = kernel.length;
  const radius = Math.floor(ksize / 2);
  const result = new ImageBuffer({
    width: src.width,
    height: src.height,
    channels: 1,
    dtype: 'float32',
  });

  for (let y = 0; y < src.height; y++) {
    for (let x = 0; x < src.width; x++) {
      let sum = 0;

      for (let ky = 0; ky < ksize; ky++) {
        for (let kx = 0; kx < ksize; kx++) {
          const yy = y + ky - radius;
          const xx = x + kx - radius;
          const val = _getBorderPixel(src, xx, yy, borderType, 0);
          sum += val * kernel[ky][kx];
        }
      }

      result.set(x, y, sum);
    }
  }

  return result;
}

function _getBorderPixel(
  src: ImageBuffer,
  x: number,
  y: number,
  borderType: string,
  borderValue: number
): number {
  if (x >= 0 && x < src.width && y >= 0 && y < src.height) {
    return (src.at(x, y) as number) ?? 0;
  }

  switch (borderType) {
    case 'replicate':
      const xx = Math.max(0, Math.min(src.width - 1, x));
      const yy = Math.max(0, Math.min(src.height - 1, y));
      return (src.at(xx, yy) as number) ?? 0;

    case 'reflect':
      const xr = _reflect(x, src.width);
      const yr = _reflect(y, src.height);
      return (src.at(xr, yr) as number) ?? 0;

    case 'wrap':
      const xw = ((x % src.width) + src.width) % src.width;
      const yw = ((y % src.height) + src.height) % src.height;
      return (src.at(xw, yw) as number) ?? 0;

    case 'constant':
    default:
      return borderValue;
  }
}

function _reflect(idx: number, size: number): number {
  if (idx < 0) return -idx;
  if (idx >= size) return 2 * (size - 1) - idx;
  return idx;
}

function _computeGradients(
  gx: ImageBuffer,
  gy: ImageBuffer
): { magnitude: ImageBuffer; direction: ImageBuffer } {
  const magnitude = new ImageBuffer({
    width: gx.width,
    height: gx.height,
    channels: 1,
    dtype: 'float32',
  });

  const direction = new ImageBuffer({
    width: gx.width,
    height: gx.height,
    channels: 1,
    dtype: 'float32',
  });

  for (let y = 0; y < gx.height; y++) {
    for (let x = 0; x < gx.width; x++) {
      const gxVal = (gx.at(x, y) as number) ?? 0;
      const gyVal = (gy.at(x, y) as number) ?? 0;

      const mag = Math.sqrt(gxVal * gxVal + gyVal * gyVal);
      const angle = Math.atan2(gyVal, gxVal);

      magnitude.set(x, y, mag);
      direction.set(x, y, angle);
    }
  }

  return { magnitude, direction };
}

function _nonMaximumSuppression(
  magnitude: ImageBuffer,
  direction: ImageBuffer
): ImageBuffer {
  const suppressed = magnitude.clone();

  for (let y = 1; y < magnitude.height - 1; y++) {
    for (let x = 1; x < magnitude.width - 1; x++) {
      const angle = ((direction.at(x, y) as number) * 180) / Math.PI;
      const normalizedAngle = ((angle % 180) + 180) % 180;

      const mag = (magnitude.at(x, y) as number) ?? 0;
      let q = 0,
        r = 0;

      if (normalizedAngle < 22.5 || normalizedAngle >= 157.5) {
        q = (magnitude.at(x + 1, y) as number) ?? 0;
        r = (magnitude.at(x - 1, y) as number) ?? 0;
      } else if (normalizedAngle < 67.5) {
        q = (magnitude.at(x + 1, y + 1) as number) ?? 0;
        r = (magnitude.at(x - 1, y - 1) as number) ?? 0;
      } else if (normalizedAngle < 112.5) {
        q = (magnitude.at(x, y + 1) as number) ?? 0;
        r = (magnitude.at(x, y - 1) as number) ?? 0;
      } else {
        q = (magnitude.at(x - 1, y + 1) as number) ?? 0;
        r = (magnitude.at(x + 1, y - 1) as number) ?? 0;
      }

      if (mag < q || mag < r) {
        suppressed.set(x, y, 0);
      }
    }
  }

  return suppressed;
}

function _hysteresis(
  suppressed: ImageBuffer,
  lowThresh: number,
  highThresh: number
): ImageBuffer {
  const edges = new ImageBuffer({
    width: suppressed.width,
    height: suppressed.height,
    channels: 1,
    dtype: 'uint8',
  });

  // Initialize with thresholded values
  for (let i = 0; i < suppressed.data.length; i++) {
    const val = suppressed.data[i];
    if (val >= highThresh) {
      edges.data[i] = 255;
    } else if (val >= lowThresh) {
      edges.data[i] = 127; // Tentative edge
    } else {
      edges.data[i] = 0;
    }
  }

  // Edge tracking by hysteresis
  for (let y = 1; y < edges.height - 1; y++) {
    for (let x = 1; x < edges.width - 1; x++) {
      if (edges.at(x, y) === 127) {
        let hasStrongEdge = false;

        // Check 8-neighborhood for strong edges
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (edges.at(x + dx, y + dy) === 255) {
              hasStrongEdge = true;
              break;
            }
          }
          if (hasStrongEdge) break;
        }

        edges.set(x, y, hasStrongEdge ? 255 : 0);
      }
    }
  }

  return edges;
}
