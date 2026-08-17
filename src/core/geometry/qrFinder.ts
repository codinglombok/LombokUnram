/**
 * QR Finder Pattern Detection
 * 
 * Detects the three distinctive finder patterns in QR codes.
 * Each finder pattern is a 7×7 grid with specific structure:
 * 
 * 1111111
 * 1000001
 * 1011101
 * 1011101
 * 1011101
 * 1000001
 * 1111111
 * 
 * Algorithm:
 * 1. Detect runs of black/white pixels
 * 2. Find patterns matching 1:1:3:1:1 ratio
 * 3. Validate square corners
 * 4. Match 3 finder patterns (L-shaped configuration)
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface FinderPattern {
  centerX: number;
  centerY: number;
  size: number; // Module size (7 modules standard)
  confidence: number; // 0-1, how sure we are
  corners: Array<{ x: number; y: number }>;
}

export interface QRPosition {
  topLeft: FinderPattern;
  topRight: FinderPattern;
  bottomLeft: FinderPattern;
  perspective: any; // Homography for correction
}

export interface FinderPatternOptions {
  minSize?: number; // Minimum module count (default: 5)
  maxSize?: number; // Maximum module count (default: 50)
  minConfidence?: number; // Minimum confidence 0-1 (default: 0.7)
}

/**
 * Detect QR finder patterns in binary image
 * Returns array of finder patterns (should be 3 for valid QR)
 */
export function detectFinderPatterns(
  binary: ImageBuffer,
  options: FinderPatternOptions = {}
): FinderPattern[] {
  if (binary.channels !== 1) {
    throw new Error('detectFinderPatterns requires single-channel binary image');
  }

  const minSize = options.minSize ?? 5;
  const maxSize = options.maxSize ?? 50;
  const minConfidence = options.minConfidence ?? 0.7;

  const patterns: FinderPattern[] = [];

  // Scan for potential finder patterns using run-length encoding
  for (let y = 0; y < binary.height - 6; y++) {
    for (let x = 0; x < binary.width - 6; x++) {
      // Check for 1:1:3:1:1 black-white pattern
      const runs = _getRuns(binary, x, y);

      if (runs.length >= 5) {
        const pattern = _validateFinderPattern(binary, x, y, runs);

        if (pattern && pattern.confidence >= minConfidence &&
            pattern.size >= minSize && pattern.size <= maxSize) {
          
          // Check if already detected (avoid duplicates)
          let isDuplicate = false;
          for (const existing of patterns) {
            const dist = Math.hypot(
              pattern.centerX - existing.centerX,
              pattern.centerY - existing.centerY
            );
            if (dist < pattern.size) {
              isDuplicate = true;
              break;
            }
          }

          if (!isDuplicate) {
            patterns.push(pattern);
          }
        }
      }
    }
  }

  // Sort by confidence
  patterns.sort((a, b) => b.confidence - a.confidence);

  return patterns;
}

/**
 * Find the 3 finder patterns that form a QR code
 * Returns position with perspective homography
 */
export function findQRPosition(
  patterns: FinderPattern[]
): QRPosition | null {
  if (patterns.length < 3) {
    return null;
  }

  // We need 3 patterns: top-left, top-right, bottom-left
  // They form an L-shape with specific distance ratios

  // Try all combinations of 3 patterns
  for (let i = 0; i < Math.min(patterns.length, 10); i++) {
    for (let j = i + 1; j < Math.min(patterns.length, 10); j++) {
      for (let k = j + 1; k < Math.min(patterns.length, 10); k++) {
        const pos = _validateQRPosition(patterns[i], patterns[j], patterns[k]);
        if (pos) {
          return pos;
        }
      }
    }
  }

  return null;
}

/**
 * Extract QR region with perspective correction
 */
export function extractQRRegion(
  image: ImageBuffer,
  position: QRPosition,
  modulesPerSide: number = 21 // Standard QR is 21+ modules
): ImageBuffer {
  // Compute module size from finder patterns
  const moduleSize = position.topLeft.size / 7;

  // Compute full QR size
  const qrSize = modulesPerSide * moduleSize;

  // Use warpPerspective to correct perspective
  // This would integrate with homography.ts
  // For now, return cropped region as placeholder

  const x = Math.max(0, position.topLeft.centerX - position.topLeft.size / 2);
  const y = Math.max(0, position.topLeft.centerY - position.topLeft.size / 2);

  return image.crop(
    Math.round(x),
    Math.round(y),
    Math.round(qrSize * 3),
    Math.round(qrSize * 3)
  );
}

/**
 * Get module at (row, col) from extracted QR region
 * Returns true if black, false if white
 */
export function getQRModule(
  qrImage: ImageBuffer,
  row: number,
  col: number,
  modulesPerSide: number = 21
): boolean {
  if (qrImage.channels !== 1) {
    throw new Error('QR image must be grayscale');
  }

  const moduleSize = qrImage.width / modulesPerSide;
  const x = Math.round(col * moduleSize + moduleSize / 2);
  const y = Math.round(row * moduleSize + moduleSize / 2);

  if (x < 0 || x >= qrImage.width || y < 0 || y >= qrImage.height) {
    return false;
  }

  const val = (qrImage.at(x, y) as number) ?? 0;
  return val < 128; // Black if < 128
}

// Private helpers

function _getRuns(
  binary: ImageBuffer,
  startX: number,
  startY: number
): number[] {
  const runs: number[] = [];
  let count = 0;
  let color = (binary.at(startX, startY) as number) ?? 0;

  // Scan horizontally from startX
  for (let x = startX; x < Math.min(startX + 20, binary.width); x++) {
    const val = (binary.at(x, startY) as number) ?? 0;

    if ((val > 127) !== (color > 127)) {
      runs.push(count);
      count = 1;
      color = val;
    } else {
      count++;
    }

    if (runs.length > 10) break; // Too many runs, not a pattern
  }

  runs.push(count);
  return runs;
}

function _validateFinderPattern(
  binary: ImageBuffer,
  x: number,
  y: number,
  runs: number[]
): FinderPattern | null {
  if (runs.length < 5) return null;

  // Look for 1:1:3:1:1 ratio (black-white-black-white-black)
  // The pattern starts with black, so runs[0] should be the first black bar

  // Get the runs that form 1:1:3:1:1
  let bestRatio = 0;
  let bestStart = 0;

  for (let i = 0; i <= runs.length - 5; i++) {
    const r = runs.slice(i, i + 5);
    const ratio = _checkRunRatio(r);

    if (ratio > bestRatio) {
      bestRatio = ratio;
      bestStart = i;
    }
  }

  if (bestRatio < 0.7) return null; // Not a good match

  // Calculate pattern center and size
  const r = runs.slice(bestStart, bestStart + 5);
  const totalSize = r.reduce((a, b) => a + b, 0);
  const unitSize = totalSize / 7;

  return {
    centerX: x + totalSize / 2,
    centerY: y + unitSize / 2, // Approximate center
    size: unitSize,
    confidence: bestRatio,
    corners: [
      { x: x, y: y },
      { x: x + totalSize, y: y },
      { x: x, y: y + totalSize },
      { x: x + totalSize, y: y + totalSize }
    ]
  };
}

function _checkRunRatio(runs: number[]): number {
  if (runs.length < 5) return 0;

  const r = runs.slice(0, 5);
  const total = r.reduce((a, b) => a + b, 0);
  const unit = total / 7;

  // Perfect ratio is 1:1:3:1:1
  // Calculate how close we are
  const target = [unit, unit, unit * 3, unit, unit];
  let error = 0;

  for (let i = 0; i < 5; i++) {
    error += Math.abs(r[i] - target[i]) / target[i];
  }

  // Confidence = 1 - normalized error
  return Math.max(0, 1 - error / 5);
}

function _validateQRPosition(
  p1: FinderPattern,
  p2: FinderPattern,
  p3: FinderPattern
): QRPosition | null {
  // Compute distances between centers
  const d12 = Math.hypot(p1.centerX - p2.centerX, p1.centerY - p2.centerY);
  const d13 = Math.hypot(p1.centerX - p3.centerX, p1.centerY - p3.centerY);
  const d23 = Math.hypot(p2.centerX - p3.centerX, p2.centerY - p3.centerY);

  // For QR code, patterns form an L-shape
  // Two patterns should be at similar distances (top row or left column)
  // The third should be perpendicular

  // Try to identify which is top-left, top-right, bottom-left
  let topLeft, topRight, bottomLeft;

  // Case 1: p1=top-left, p2=top-right, p3=bottom-left
  if (Math.abs(d12 - d13) < Math.max(d12, d13) * 0.3 &&
      d23 > Math.max(d12, d13) * 0.8) {
    topLeft = p1; topRight = p2; bottomLeft = p3;
  }
  // Case 2: p1=top-left, p2=bottom-left, p3=top-right
  else if (Math.abs(d12 - d13) < Math.max(d12, d13) * 0.3 &&
           d23 > Math.max(d12, d13) * 0.8) {
    topLeft = p1; topRight = p3; bottomLeft = p2;
  }
  // Case 3: Other combinations
  else if (Math.abs(d12 - d23) < Math.max(d12, d23) * 0.3 &&
           d13 > Math.max(d12, d23) * 0.8) {
    topLeft = p1; topRight = p3; bottomLeft = p2;
  }
  else {
    return null;
  }

  // Validate that we have valid patterns
  if (!topLeft || !topRight || !bottomLeft) {
    return null;
  }

  return {
    topLeft,
    topRight,
    bottomLeft,
    perspective: null // To be computed with homography
  };
}
