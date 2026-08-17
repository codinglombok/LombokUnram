/**
 * ORB Feature Descriptor - Efficient alternative to SIFT/SURF
 * - Oriented FAST corners + rotated BRIEF descriptor
 * - Free (no patent), fast, rotation-invariant
 */

import { ImageBuffer } from '../image/ImageBuffer';
import { fastCorners } from '../feature/corners';

export interface ORBFeature {
  x: number;
  y: number;
  angle: number; // Rotation angle in radians
  descriptor: Uint8Array; // 32 bytes = 256 bits
  response: number; // FAST response strength
}

export interface ORBMatch {
  feature1: ORBFeature;
  feature2: ORBFeature;
  distance: number; // Hamming distance
  confidence: number; // 0-1
}

export interface ORBOptions {
  nFeatures?: number; // Max features (default: 500)
  scaleFactor?: number; // Pyramid scale (default: 1.2)
  nLevels?: number; // Pyramid levels (default: 8)
  edgeThreshold?: number; // Edge exclusion (default: 31)
  patchSize?: number; // Descriptor patch size (default: 31)
}

/**
 * Detect and compute ORB features
 */
export function detectORB(
  image: ImageBuffer,
  options: ORBOptions = {}
): ORBFeature[] {
  if (image.channels !== 1) {
    throw new Error('ORB requires grayscale image');
  }

  const nFeatures = options.nFeatures ?? 500;
  const patchSize = options.patchSize ?? 31;

  // Step 1: Detect FAST corners
  const corners = fastCorners(image, { threshold: 50, nonmax: true });

  // Step 2: Select top N by response
  const topCorners = corners.slice(0, nFeatures);

  // Step 3: Compute orientation and BRIEF descriptor
  const features: ORBFeature[] = [];

  for (const corner of topCorners) {
    // Compute orientation (IC angle - intensity centroid)
    const angle = _computeOrientation(image, Math.round(corner.x), Math.round(corner.y), patchSize);

    // Compute rotated BRIEF descriptor
    const descriptor = _computeBRIEF(image, Math.round(corner.x), Math.round(corner.y), angle);

    features.push({
      x: corner.x,
      y: corner.y,
      angle,
      descriptor,
      response: corner.response
    });
  }

  return features;
}

/**
 * Match ORB features between two images using Hamming distance
 */
export function matchORB(
  features1: ORBFeature[],
  features2: ORBFeature[],
  maxDistance: number = 50
): ORBMatch[] {
  const matches: ORBMatch[] = [];

  for (const f1 of features1) {
    let bestMatch: ORBFeature | null = null;
    let bestDistance = Infinity;
    let secondBestDistance = Infinity;

    for (const f2 of features2) {
      const dist = _hammingDistance(f1.descriptor, f2.descriptor);

      if (dist < bestDistance) {
        secondBestDistance = bestDistance;
        bestDistance = dist;
        bestMatch = f2;
      } else if (dist < secondBestDistance) {
        secondBestDistance = dist;
      }
    }

    // Lowe's ratio test: best/second_best < threshold
    if (bestMatch && bestDistance < maxDistance && bestDistance < secondBestDistance * 0.7) {
      matches.push({
        feature1: f1,
        feature2: bestMatch,
        distance: bestDistance,
        confidence: 1 - (bestDistance / 256)
      });
    }
  }

  // Sort by confidence
  matches.sort((a, b) => b.confidence - a.confidence);

  return matches;
}

// Private helpers

function _computeOrientation(
  image: ImageBuffer,
  x: number,
  y: number,
  patchSize: number
): number {
  const radius = Math.floor(patchSize / 2);
  let sumX = 0, sumY = 0;

  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const px = x + dx;
      const py = y + dy;

      if (px >= 0 && px < image.width && py >= 0 && py < image.height) {
        const val = ((image.at(px, py) as number) ?? 0);
        sumX += val * dx;
        sumY += val * dy;
      }
    }
  }

  return Math.atan2(sumY, sumX);
}

function _computeBRIEF(
  image: ImageBuffer,
  x: number,
  y: number,
  angle: number
): Uint8Array {
  const descriptor = new Uint8Array(32); // 256 bits = 32 bytes
  const patchSize = 31;
  const radius = Math.floor(patchSize / 2);

  // BRIEF bit-pattern test (simplified: use random pairs)
  for (let byte = 0; byte < 32; byte++) {
    let bits = 0;

    for (let bit = 0; bit < 8; bit++) {
      // Random pair test
      const idx = byte * 8 + bit;
      const p1x = Math.round(Math.cos(angle) * (idx % 16) - Math.sin(angle) * (Math.floor(idx / 16)));
      const p1y = Math.round(Math.sin(angle) * (idx % 16) + Math.cos(angle) * (Math.floor(idx / 16)));

      const p2x = Math.round(Math.cos(angle) * ((idx + 1) % 16) - Math.sin(angle) * (Math.floor((idx + 1) / 16)));
      const p2y = Math.round(Math.sin(angle) * ((idx + 1) % 16) + Math.cos(angle) * (Math.floor((idx + 1) / 16)));

      const x1 = x + p1x, y1 = y + p1y;
      const x2 = x + p2x, y2 = y + p2y;

      if (x1 >= 0 && x1 < image.width && y1 >= 0 && y1 < image.height &&
          x2 >= 0 && x2 < image.width && y2 >= 0 && y2 < image.height) {
        const v1 = ((image.at(Math.round(x1), Math.round(y1)) as number) ?? 0);
        const v2 = ((image.at(Math.round(x2), Math.round(y2)) as number) ?? 0);

        if (v1 > v2) {
          bits |= (1 << bit);
        }
      }
    }

    descriptor[byte] = bits;
  }

  return descriptor;
}

function _hammingDistance(a: Uint8Array, b: Uint8Array): number {
  let dist = 0;

  for (let i = 0; i < a.length; i++) {
    const xor = a[i] ^ b[i];
    // Count set bits
    for (let bit = 0; bit < 8; bit++) {
      if ((xor >> bit) & 1) dist++;
    }
  }

  return dist;
}
