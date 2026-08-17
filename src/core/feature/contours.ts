/**
 * Contour Detection and Analysis
 * 
 * Algorithms:
 * - Moore-neighbor tracing: Find contour boundaries
 * - Douglas-Peucker: Polygon approximation
 * - Convex hull: Graham scan
 * - Contour properties: Area, perimeter, moments
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface Point {
  x: number;
  y: number;
}

export interface Contour {
  points: Point[];
  area: number;
  perimeter: number;
  boundingBox: { x: number; y: number; width: number; height: number };
  moments: { m00: number; m01: number; m10: number; m11: number };
  centroid: Point;
  isConvex: boolean;
}

export interface FindContoursOptions {
  mode?: 'external' | 'tree'; // default: 'external'
  method?: 'chain' | 'approx'; // default: 'chain'
  minArea?: number; // Minimum contour area (default: 0)
}

/**
 * Find contours in a binary image using Moore-neighbor tracing
 * 
 * Returns array of contours sorted by area (largest first)
 */
export function findContours(
  binary: ImageBuffer,
  options: FindContoursOptions = {}
): Contour[] {
  if (binary.channels !== 1) {
    throw new Error('findContours requires single-channel binary image');
  }

  const mode = options.mode ?? 'external';
  const method = options.method ?? 'chain';
  const minArea = options.minArea ?? 0;

  // Mark visited pixels
  const visited = new Uint8Array(binary.width * binary.height);
  const contours: Contour[] = [];

  // Scan image for contour start points
  for (let y = 0; y < binary.height; y++) {
    for (let x = 0; x < binary.width; x++) {
      const idx = y * binary.width + x;
      const val = binary.data[idx];

      // Look for white pixels (255) that haven't been traced
      if (val > 127 && !visited[idx]) {
        const points = _mooreTrace(binary, visited, x, y);

        if (points.length > 3) {
          // Need at least 3 points to form a polygon
          const contour = _analyzeContour(points);

          if (contour.area >= minArea) {
            contours.push(contour);
          }
        }
      }
    }
  }

  // Sort by area (largest first)
  contours.sort((a, b) => b.area - a.area);

  return contours;
}

/**
 * Approximate polygon from contour points (Douglas-Peucker)
 * 
 * Simplifies contour by removing points that are close to line segments
 */
export function approxPolyDP(
  contour: Contour,
  epsilon: number,
  closed: boolean = true
): Point[] {
  if (contour.points.length < 3) return contour.points;

  return _douglasPeucker(contour.points, epsilon, closed);
}

/**
 * Compute convex hull of contour (Graham scan)
 */
export function convexHull(contour: Contour): Point[] {
  if (contour.points.length < 3) return contour.points;

  const points = [...contour.points];

  // Find bottom-most point (or left-most if tied)
  let minIdx = 0;
  for (let i = 1; i < points.length; i++) {
    if (
      points[i].y > points[minIdx].y ||
      (points[i].y === points[minIdx].y && points[i].x < points[minIdx].x)
    ) {
      minIdx = i;
    }
  }

  const start = points[minIdx];
  const sorted = points.filter((_, i) => i !== minIdx);

  // Sort by polar angle
  sorted.sort((a, b) => {
    const angleA = Math.atan2(a.y - start.y, a.x - start.x);
    const angleB = Math.atan2(b.y - start.y, b.x - start.x);
    return angleA - angleB;
  });

  // Graham scan
  const hull: Point[] = [start];

  for (const pt of sorted) {
    // Remove points that make clockwise turn
    while (hull.length >= 2) {
      const last = hull[hull.length - 1];
      const prev = hull[hull.length - 2];

      const cross =
        (last.x - prev.x) * (pt.y - prev.y) - (last.y - prev.y) * (pt.x - prev.x);

      if (cross <= 0) {
        hull.pop();
      } else {
        break;
      }
    }

    hull.push(pt);
  }

  return hull;
}

/**
 * Check if contour is convex
 */
export function isConvex(contour: Contour): boolean {
  if (contour.points.length < 4) return true;

  const points = contour.points;
  let sign = 0;

  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    const p3 = points[(i + 2) % points.length];

    const cross = (p2.x - p1.x) * (p3.y - p2.y) - (p2.y - p1.y) * (p3.x - p2.x);

    if (cross !== 0) {
      if (sign === 0) {
        sign = cross > 0 ? 1 : -1;
      } else if ((cross > 0 ? 1 : -1) !== sign) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Get bounding box of contour
 */
export function boundingBox(contour: Contour): { x: number; y: number; width: number; height: number } {
  return contour.boundingBox;
}

/**
 * Get minimum area enclosing circle
 */
export function minEnclosingCircle(
  contour: Contour
): { center: Point; radius: number } {
  const points = contour.points;

  // Start with bounding circle from diameter
  let center = { x: contour.centroid.x, y: contour.centroid.y };
  let maxDist = 0;

  for (const pt of points) {
    const dist = Math.hypot(pt.x - center.x, pt.y - center.y);
    maxDist = Math.max(maxDist, dist);
  }

  // Welzl's algorithm (simplified: use centroid as approx)
  // For exact solution, would need more complex iterative approach
  return { center, radius: maxDist };
}

// Private helpers

function _mooreTrace(
  binary: ImageBuffer,
  visited: Uint8Array,
  startX: number,
  startY: number
): Point[] {
  const points: Point[] = [];
  const width = binary.width;
  const height = binary.height;

  let x = startX;
  let y = startY;
  let backtrackX = x;
  let backtrackY = y - 1; // Start direction: upward

  // Moore-neighbor directions (8-connected)
  const dx = [0, 1, 1, 1, 0, -1, -1, -1];
  const dy = [-1, -1, 0, 1, 1, 1, 0, -1];

  do {
    points.push({ x, y });
    const idx = y * width + x;
    visited[idx] = 1;

    // Find next point
    let found = false;
    let startDir = 0;

    // Determine starting direction based on last movement
    for (let i = 0; i < 8; i++) {
      if (dx[i] === x - backtrackX && dy[i] === y - backtrackY) {
        startDir = (i + 2) % 8; // Start opposite from where we came
        break;
      }
    }

    for (let dir = 0; dir < 8; dir++) {
      const checkDir = (startDir + dir) % 8;
      const nx = x + dx[checkDir];
      const ny = y + dy[checkDir];

      if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
        const nidx = ny * width + nx;
        const val = binary.data[nidx];

        if (val > 127) {
          backtrackX = x;
          backtrackY = y;
          x = nx;
          y = ny;
          found = true;
          break;
        }
      }
    }

    if (!found) break;
  } while (x !== startX || y !== startY);

  return points;
}

function _analyzeContour(points: Point[]): Contour {
  // Calculate area using Shoelace formula
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    area += p1.x * p2.y - p2.x * p1.y;
  }
  area = Math.abs(area) / 2;

  // Calculate perimeter
  let perimeter = 0;
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i];
    const p2 = points[(i + 1) % points.length];
    perimeter += Math.hypot(p2.x - p1.x, p2.y - p1.y);
  }

  // Calculate moments
  let m00 = 0,
    m01 = 0,
    m10 = 0,
    m11 = 0;
  for (const p of points) {
    m00 += 1;
    m01 += p.y;
    m10 += p.x;
    m11 += p.x * p.y;
  }

  const centroid = {
    x: m10 / m00,
    y: m01 / m00,
  };

  // Bounding box
  let minX = points[0].x,
    maxX = points[0].x;
  let minY = points[0].y,
    maxY = points[0].y;

  for (const p of points) {
    minX = Math.min(minX, p.x);
    maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y);
    maxY = Math.max(maxY, p.y);
  }

  const contour: Contour = {
    points,
    area,
    perimeter,
    boundingBox: {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    },
    moments: { m00, m01, m10, m11 },
    centroid,
    isConvex: false, // Will be computed on demand
  };

  contour.isConvex = isConvex(contour);

  return contour;
}

function _douglasPeucker(points: Point[], epsilon: number, closed: boolean): Point[] {
  if (points.length <= 2) return points;

  let maxDist = 0;
  let maxIdx = 0;

  // Find point with max distance to line
  const first = points[0];
  const last = points[points.length - 1];

  for (let i = 1; i < points.length - 1; i++) {
    const dist = _pointLineDistance(points[i], first, last);
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = _douglasPeucker(points.slice(0, maxIdx + 1), epsilon, false);
    const right = _douglasPeucker(points.slice(maxIdx), epsilon, false);

    return [...left.slice(0, -1), ...right];
  } else {
    return [first, last];
  }
}

function _pointLineDistance(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.abs(dy * p.x - dx * p.y + b.x * a.y - b.y * a.x) /
    Math.hypot(dx, dy);
  return dist;
}
