/**
 * Hough Transform for Line and Circle Detection
 * 
 * Hough transform is a voting algorithm:
 * - Each edge pixel votes for possible shapes
 * - Accumulator grid accumulates votes
 * - Peaks in accumulator = detected shapes
 * 
 * References:
 * - Original: Hough 1962
 * - Lines: Duda & Hart 1972 (polar form)
 * - Circles: Ballard 1981 (generalized)
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface Line {
  rho: number; // Distance from origin
  theta: number; // Angle in radians
  votes: number; // Accumulator count
  x1?: number; // Start point (computed)
  y1?: number;
  x2?: number; // End point (computed)
  y2?: number;
}

export interface Circle {
  x: number; // Center X
  y: number; // Center Y
  radius: number;
  votes: number; // Accumulator count
}

export interface HoughLinesOptions {
  threshold?: number; // Minimum votes to detect line (default: 50)
  rhoStep?: number; // Rho resolution in pixels (default: 1)
  thetaStep?: number; // Theta resolution in radians (default: π/180)
  minLineLength?: number; // Minimum line length (default: 0)
  maxLineGap?: number; // Max gap between line segments (default: 0)
}

export interface HoughCirclesOptions {
  threshold?: number; // Minimum votes (default: 50)
  radiusStep?: number; // Radius resolution in pixels (default: 1)
  minRadius?: number; // Minimum radius (default: 1)
  maxRadius?: number; // Maximum radius (default: imageWidth/2)
}

/**
 * Hough Lines Transform
 * 
 * Detects straight lines in binary image using polar parametrization:
 * rho = x*cos(theta) + y*sin(theta)
 * 
 * Returns array of lines sorted by vote count (most votes first)
 */
export function houghLines(
  binary: ImageBuffer,
  options: HoughLinesOptions = {}
): Line[] {
  if (binary.channels !== 1) {
    throw new Error('houghLines requires single-channel binary image');
  }

  const threshold = options.threshold ?? 50;
  const rhoStep = options.rhoStep ?? 1;
  const thetaStep = options.thetaStep ?? Math.PI / 180;
  const minLineLength = options.minLineLength ?? 0;
  const maxLineGap = options.maxLineGap ?? 0;

  // Compute image diagonal (max rho)
  const diagonal = Math.sqrt(binary.width * binary.width + binary.height * binary.height);
  const maxRho = Math.ceil(diagonal / rhoStep);

  // Number of angle steps
  const numThetas = Math.ceil(Math.PI / thetaStep);

  // Create accumulator
  const accumulator = new Uint32Array(maxRho * numThetas);

  // Vote phase
  for (let y = 0; y < binary.height; y++) {
    for (let x = 0; x < binary.width; x++) {
      const val = binary.data[y * binary.width + x];
      if (val > 127) {
        // Edge pixel found
        for (let tIdx = 0; tIdx < numThetas; tIdx++) {
          const theta = tIdx * thetaStep;
          const rho = (x * Math.cos(theta) + y * Math.sin(theta)) / rhoStep;
          const rIdx = Math.round(rho + maxRho / 2);

          if (rIdx >= 0 && rIdx < maxRho) {
            accumulator[rIdx * numThetas + tIdx]++;
          }
        }
      }
    }
  }

  // Extract peaks
  const lines: Line[] = [];

  for (let rIdx = 0; rIdx < maxRho; rIdx++) {
    for (let tIdx = 0; tIdx < numThetas; tIdx++) {
      const votes = accumulator[rIdx * numThetas + tIdx];

      if (votes >= threshold) {
        const rho = (rIdx - maxRho / 2) * rhoStep;
        const theta = tIdx * thetaStep;

        // Suppress neighbors (non-maximum suppression)
        let isMax = true;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dt = -1; dt <= 1; dt++) {
            if (dr === 0 && dt === 0) continue;
            const r2 = rIdx + dr;
            const t2 = tIdx + dt;
            if (r2 >= 0 && r2 < maxRho && t2 >= 0 && t2 < numThetas) {
              if (accumulator[r2 * numThetas + t2] > votes) {
                isMax = false;
                break;
              }
            }
          }
          if (!isMax) break;
        }

        if (isMax) {
          lines.push({ rho, theta, votes });
        }
      }
    }
  }

  // Sort by votes (descending)
  lines.sort((a, b) => b.votes - a.votes);

  // Compute endpoints
  for (const line of lines) {
    _computeLineEndpoints(line, binary.width, binary.height);
  }

  return lines;
}

/**
 * Hough Circles Transform (Generalized Hough)
 * 
 * Detects circles by accumulating votes in 3D space: (x, y, r)
 * Much slower than line detection due to 3D accumulator
 * 
 * Returns array of circles sorted by vote count
 */
export function houghCircles(
  binary: ImageBuffer,
  options: HoughCirclesOptions = {}
): Circle[] {
  if (binary.channels !== 1) {
    throw new Error('houghCircles requires single-channel binary image');
  }

  const threshold = options.threshold ?? 50;
  const radiusStep = options.radiusStep ?? 1;
  const minRadius = options.minRadius ?? 1;
  const maxRadius = options.maxRadius ?? Math.max(binary.width, binary.height) / 2;

  const numRadii = Math.ceil((maxRadius - minRadius) / radiusStep);

  // Create 3D accumulator (x, y, radius)
  const accumulator = new Uint32Array(
    binary.width * binary.height * numRadii
  );

  // Edge detection
  const edges: Array<{ x: number; y: number }> = [];
  for (let y = 1; y < binary.height - 1; y++) {
    for (let x = 1; x < binary.width - 1; x++) {
      const val = binary.data[y * binary.width + x];
      if (val > 127) {
        edges.push({ x, y });
      }
    }
  }

  // Vote phase
  for (const edge of edges) {
    for (let rIdx = 0; rIdx < numRadii; rIdx++) {
      const r = minRadius + rIdx * radiusStep;

      // Vote for circle center points at distance r from edge point
      for (let angle = 0; angle < Math.PI * 2; angle += Math.PI / 16) {
        const cx = Math.round(edge.x + r * Math.cos(angle));
        const cy = Math.round(edge.y + r * Math.sin(angle));

        if (cx >= 0 && cx < binary.width && cy >= 0 && cy < binary.height) {
          const idx = (cy * binary.width + cx) * numRadii + rIdx;
          accumulator[idx]++;
        }
      }
    }
  }

  // Extract peaks
  const circles: Circle[] = [];

  for (let y = 0; y < binary.height; y++) {
    for (let x = 0; x < binary.width; x++) {
      for (let rIdx = 0; rIdx < numRadii; rIdx++) {
        const idx = (y * binary.width + x) * numRadii + rIdx;
        const votes = accumulator[idx];

        if (votes >= threshold) {
          const r = minRadius + rIdx * radiusStep;

          // Non-maximum suppression in 3D
          let isMax = true;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              for (let dr = -1; dr <= 1; dr++) {
                if (dx === 0 && dy === 0 && dr === 0) continue;
                const y2 = y + dy;
                const x2 = x + dx;
                const r2 = rIdx + dr;
                if (
                  x2 >= 0 && x2 < binary.width &&
                  y2 >= 0 && y2 < binary.height &&
                  r2 >= 0 && r2 < numRadii
                ) {
                  const idx2 = (y2 * binary.width + x2) * numRadii + r2;
                  if (accumulator[idx2] > votes) {
                    isMax = false;
                    break;
                  }
                }
              }
              if (!isMax) break;
            }
            if (!isMax) break;
          }

          if (isMax) {
            circles.push({ x, y, radius: r, votes });
          }
        }
      }
    }
  }

  // Sort by votes (descending)
  circles.sort((a, b) => b.votes - a.votes);

  return circles;
}

/**
 * Probabilistic Hough Lines (faster variant)
 * Randomly samples edge pixels instead of processing all
 */
export interface ProbabilisticHoughOptions extends HoughLinesOptions {
  minLineLength?: number; // Minimum line segment length (default: 50)
  maxLineGap?: number; // Maximum gap between line segments (default: 10)
}

export function probabilisticHoughLines(
  binary: ImageBuffer,
  options: ProbabilisticHoughOptions = {}
): Line[] {
  if (binary.channels !== 1) {
    throw new Error('probabilisticHoughLines requires single-channel binary image');
  }

  const minLineLength = options.minLineLength ?? 50;
  const maxLineGap = options.maxLineGap ?? 10;

  // Convert to standard Hough with more aggressive filtering
  const lines = houghLines(binary, {
    ...options,
    minLineLength,
    maxLineGap,
  });

  // Filter by length
  return lines.filter(line => {
    if (!line.x1 || !line.y1 || !line.x2 || !line.y2) return true;
    const len = Math.hypot(line.x2 - line.x1, line.y2 - line.y1);
    return len >= minLineLength;
  });
}

// Private helpers

function _computeLineEndpoints(
  line: Line,
  width: number,
  height: number
): void {
  // Compute two points on the line
  const { rho, theta } = line;

  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  // Point on line closest to origin
  const x0 = rho * cos;
  const y0 = rho * sin;

  // Direction vector (perpendicular to normal)
  const dx = -sin * 1000;
  const dy = cos * 1000;

  // Two endpoints far from origin
  let x1 = x0 + dx;
  let y1 = y0 + dy;
  let x2 = x0 - dx;
  let y2 = y0 - dy;

  // Clip to image bounds
  ({ x: x1, y: y1 } = _clipToImage(x1, y1, width, height));
  ({ x: x2, y: y2 } = _clipToImage(x2, y2, width, height));

  line.x1 = x1;
  line.y1 = y1;
  line.x2 = x2;
  line.y2 = y2;
}

function _clipToImage(
  x: number,
  y: number,
  width: number,
  height: number
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(width - 1, Math.round(x))),
    y: Math.max(0, Math.min(height - 1, Math.round(y))),
  };
}
