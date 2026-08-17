/**
 * Corner Detection Algorithms
 * 
 * - Harris corner detection: Eigenvalue analysis of gradient covariance
 * - Shi-Tomasi: Variant that uses minimum eigenvalue
 * - FAST: Speed-optimized corner detector
 */

import { ImageBuffer } from '../image/ImageBuffer';
import { gaussianBlur } from '../filter/gaussian';

export interface Corner {
  x: number;
  y: number;
  response: number; // Harris response (higher = stronger corner)
  scale?: number; // For multi-scale detection (future)
}

export interface HarrisOptions {
  blockSize?: number; // Window size (default: 3)
  ksize?: number; // Sobel kernel size (default: 3)
  k?: number; // Harris parameter k (default: 0.04, range 0.04-0.06)
  threshold?: number; // Response threshold (default: 0.01)
  sigma?: number; // Gaussian blur sigma (default: 1.0)
}

/**
 * Harris corner detection
 * 
 * Algorithm:
 * 1. Compute image gradients (Ix, Iy)
 * 2. Compute products of gradients (Ix², Iy², Ix*Iy)
 * 3. Gaussian blur of gradient products
 * 4. Compute Harris response: det(M) - k*trace(M)²
 * 5. Non-maximum suppression
 * 6. Threshold and return corners
 */
export function harrisCorners(
  image: ImageBuffer,
  options: HarrisOptions = {}
): Corner[] {
  if (image.channels !== 1) {
    throw new Error('Harris requires grayscale image');
  }

  const blockSize = options.blockSize ?? 3;
  const ksize = options.ksize ?? 3;
  const k = options.k ?? 0.04;
  const threshold = options.threshold ?? 0.01;
  const sigma = options.sigma ?? 1.0;

  if (blockSize < 2 || blockSize % 2 === 0) {
    throw new Error('blockSize must be odd and >= 3');
  }

  // Step 1: Compute gradients
  const { ix, iy } = _computeGradients(image);

  // Step 2: Compute products
  const ix2 = new ImageBuffer({
    width: image.width,
    height: image.height,
    channels: 1,
    dtype: 'float32',
  });
  const iy2 = ix2.clone();
  const ixy = ix2.clone();

  for (let i = 0; i < image.data.length; i++) {
    const ixVal = ix.data[i];
    const iyVal = iy.data[i];
    ix2.data[i] = ixVal * ixVal;
    iy2.data[i] = iyVal * iyVal;
    ixy.data[i] = ixVal * iyVal;
  }

  // Step 3: Gaussian blur
  const sIx2 = gaussianBlur(ix2, { sigma });
  const sIy2 = gaussianBlur(iy2, { sigma });
  const sIxy = gaussianBlur(ixy, { sigma });

  // Step 4: Compute Harris response
  const response = new ImageBuffer({
    width: image.width,
    height: image.height,
    channels: 1,
    dtype: 'float32',
  });

  const radius = Math.floor(blockSize / 2);

  for (let y = radius; y < image.height - radius; y++) {
    for (let x = radius; x < image.width - radius; x++) {
      const ix2Val = (sIx2.at(x, y) as number) ?? 0;
      const iy2Val = (sIy2.at(x, y) as number) ?? 0;
      const ixyVal = (sIxy.at(x, y) as number) ?? 0;

      // Compute Harris response: det(M) - k*trace(M)²
      const det = ix2Val * iy2Val - ixyVal * ixyVal;
      const trace = ix2Val + iy2Val;
      const harrisResponse = det - k * trace * trace;

      response.set(x, y, harrisResponse);
    }
  }

  // Step 5: Non-maximum suppression
  const suppressed = _nonMaximumSuppressionCorners(response, radius);

  // Step 6: Threshold and return
  const corners: Corner[] = [];
  for (let y = radius; y < image.height - radius; y++) {
    for (let x = radius; x < image.width - radius; x++) {
      const resp = (suppressed.at(x, y) as number) ?? 0;
      if (resp > threshold) {
        corners.push({ x, y, response: resp });
      }
    }
  }

  // Sort by response (strongest first)
  corners.sort((a, b) => b.response - a.response);

  return corners;
}

/**
 * Shi-Tomasi corner detection (variant of Harris)
 * Uses minimum eigenvalue instead of Harris formula
 * Often gives better results than Harris
 */
export function shiTomasiCorners(
  image: ImageBuffer,
  options: HarrisOptions = {}
): Corner[] {
  if (image.channels !== 1) {
    throw new Error('Shi-Tomasi requires grayscale image');
  }

  const blockSize = options.blockSize ?? 3;
  const threshold = options.threshold ?? 0.01;
  const sigma = options.sigma ?? 1.0;

  if (blockSize < 2 || blockSize % 2 === 0) {
    throw new Error('blockSize must be odd and >= 3');
  }

  // Step 1: Compute gradients
  const { ix, iy } = _computeGradients(image);

  // Step 2: Compute products
  const ix2 = new ImageBuffer({
    width: image.width,
    height: image.height,
    channels: 1,
    dtype: 'float32',
  });
  const iy2 = ix2.clone();
  const ixy = ix2.clone();

  for (let i = 0; i < image.data.length; i++) {
    const ixVal = ix.data[i];
    const iyVal = iy.data[i];
    ix2.data[i] = ixVal * ixVal;
    iy2.data[i] = iyVal * iyVal;
    ixy.data[i] = ixVal * iyVal;
  }

  // Step 3: Gaussian blur
  const sIx2 = gaussianBlur(ix2, { sigma });
  const sIy2 = gaussianBlur(iy2, { sigma });
  const sIxy = gaussianBlur(ixy, { sigma });

  // Step 4: Compute minimum eigenvalue
  const response = new ImageBuffer({
    width: image.width,
    height: image.height,
    channels: 1,
    dtype: 'float32',
  });

  const radius = Math.floor(blockSize / 2);

  for (let y = radius; y < image.height - radius; y++) {
    for (let x = radius; x < image.width - radius; x++) {
      const ix2Val = (sIx2.at(x, y) as number) ?? 0;
      const iy2Val = (sIy2.at(x, y) as number) ?? 0;
      const ixyVal = (sIxy.at(x, y) as number) ?? 0;

      // Compute eigenvalues of structure tensor
      const trace = ix2Val + iy2Val;
      const det = ix2Val * iy2Val - ixyVal * ixyVal;

      // Minimum eigenvalue: (trace - sqrt(trace² - 4*det)) / 2
      const discriminant = trace * trace - 4 * det;
      const minEig = discriminant >= 0
        ? (trace - Math.sqrt(discriminant)) / 2
        : 0;

      response.set(x, y, minEig);
    }
  }

  // Step 5: Non-maximum suppression
  const suppressed = _nonMaximumSuppressionCorners(response, radius);

  // Step 6: Threshold and return
  const corners: Corner[] = [];
  for (let y = radius; y < image.height - radius; y++) {
    for (let x = radius; x < image.width - radius; x++) {
      const resp = (suppressed.at(x, y) as number) ?? 0;
      if (resp > threshold) {
        corners.push({ x, y, response: resp });
      }
    }
  }

  // Sort by response (strongest first)
  corners.sort((a, b) => b.response - a.response);

  return corners;
}

/**
 * FAST corner detector (Features from Accelerated Segment Test)
 * Much faster than Harris, good for real-time applications
 */
export interface FASTOptions {
  threshold?: number; // Brightness difference threshold (default: 50)
  nonmax?: boolean; // Apply non-maximum suppression (default: true)
}

export function fastCorners(
  image: ImageBuffer,
  options: FASTOptions = {}
): Corner[] {
  if (image.channels !== 1) {
    throw new Error('FAST requires grayscale image');
  }

  const threshold = options.threshold ?? 50;
  const nonmax = options.nonmax ?? true;

  // FAST corner detection: Check 16 pixels in a circle around candidate
  const corners: Corner[] = [];
  const radius = 3;

  // Circle offsets (Bresenham circle, radius 3)
  const circleOffsets = [
    [0, -3], [1, -3], [2, -2], [3, -1],
    [3, 0], [3, 1], [2, 2], [1, 3],
    [0, 3], [-1, 3], [-2, 2], [-3, 1],
    [-3, 0], [-3, -1], [-2, -2], [-1, -3],
  ];

  for (let y = radius + 1; y < image.height - radius - 1; y++) {
    for (let x = radius + 1; x < image.width - radius - 1; x++) {
      const center = (image.at(x, y) as number) ?? 0;

      // Count pixels significantly brighter/darker than center
      let brighter = 0;
      let darker = 0;

      for (const [dx, dy] of circleOffsets) {
        const px = (image.at(x + dx, y + dy) as number) ?? 0;
        if (px > center + threshold) brighter++;
        if (px < center - threshold) darker++;
      }

      // Corner if at least 9 consecutive pixels are brighter or darker
      if (brighter >= 9 || darker >= 9) {
        const response = Math.max(brighter, darker) / 16; // Normalized response
        corners.push({ x, y, response });
      }
    }
  }

  if (nonmax) {
    return _nonMaxSuppression(corners);
  }

  return corners.sort((a, b) => b.response - a.response);
}

/**
 * Get N strongest corners
 */
export function getTopCorners(corners: Corner[], n: number): Corner[] {
  return corners.slice(0, n);
}

/**
 * Filter corners by minimum distance
 */
export function filterCornersByDistance(
  corners: Corner[],
  minDistance: number
): Corner[] {
  const filtered: Corner[] = [];

  for (const corner of corners) {
    let tooClose = false;

    for (const existing of filtered) {
      const dist = Math.hypot(corner.x - existing.x, corner.y - existing.y);
      if (dist < minDistance) {
        tooClose = true;
        break;
      }
    }

    if (!tooClose) {
      filtered.push(corner);
    }
  }

  return filtered;
}

// Private helpers

function _computeGradients(
  image: ImageBuffer
): { ix: ImageBuffer; iy: ImageBuffer } {
  const ix = new ImageBuffer({
    width: image.width,
    height: image.height,
    channels: 1,
    dtype: 'float32',
  });

  const iy = ix.clone();

  // Sobel kernels
  const sobelX = [[-1, 0, 1], [-2, 0, 2], [-1, 0, 1]];
  const sobelY = [[-1, -2, -1], [0, 0, 0], [1, 2, 1]];

  for (let y = 1; y < image.height - 1; y++) {
    for (let x = 1; x < image.width - 1; x++) {
      let gx = 0,
        gy = 0;

      for (let ky = -1; ky <= 1; ky++) {
        for (let kx = -1; kx <= 1; kx++) {
          const val = (image.at(x + kx, y + ky) as number) ?? 0;
          gx += val * sobelX[ky + 1][kx + 1];
          gy += val * sobelY[ky + 1][kx + 1];
        }
      }

      ix.set(x, y, gx);
      iy.set(x, y, gy);
    }
  }

  return { ix, iy };
}

function _nonMaximumSuppressionCorners(
  response: ImageBuffer,
  radius: number
): ImageBuffer {
  const suppressed = response.clone();

  for (let y = radius; y < response.height - radius; y++) {
    for (let x = radius; x < response.width - radius; x++) {
      const val = (response.at(x, y) as number) ?? 0;
      let isMax = true;

      for (let dy = -radius; dy <= radius; dy++) {
        for (let dx = -radius; dx <= radius; dx++) {
          if (dx === 0 && dy === 0) continue;

          const neighbor = (response.at(x + dx, y + dy) as number) ?? 0;
          if (neighbor > val) {
            isMax = false;
            break;
          }
        }
        if (!isMax) break;
      }

      if (!isMax) {
        suppressed.set(x, y, 0);
      }
    }
  }

  return suppressed;
}

function _nonMaxSuppression(corners: Corner[]): Corner[] {
  if (corners.length === 0) return corners;

  const suppressed: Corner[] = [];

  for (const corner of corners) {
    let isMax = true;

    for (const other of suppressed) {
      const dist = Math.hypot(corner.x - other.x, corner.y - other.y);
      if (dist < 3 && other.response > corner.response) {
        isMax = false;
        break;
      }
    }

    if (isMax) {
      suppressed.push(corner);
    }
  }

  return suppressed;
}
