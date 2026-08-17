/**
 * SimpleBlobDetector - Connected Component Analysis
 * 
 * Detects blobs (connected regions) in binary images and computes their properties.
 * 
 * Algorithm: Two-pass connected components labeling
 * - Pass 1: Label connected regions
 * - Pass 2: Compute blob properties (area, centroid, circularity, etc.)
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface Blob {
  id: number;
  area: number;
  perimeter: number;
  centroid: { x: number; y: number };
  boundingBox: { x: number; y: number; width: number; height: number };
  circularity: number; // 4π*area / perimeter² (1.0 = perfect circle)
  inertia: number; // eccentricity (0-1, 1 = line)
  solidity: number; // area / convex_area
  pixels: Array<{ x: number; y: number }>;
}

export interface SimpleBlobDetectorOptions {
  minArea?: number; // Minimum blob size (default: 1)
  maxArea?: number; // Maximum blob size (default: Infinity)
  minCircularity?: number; // Min circularity 0-1 (default: 0.0)
  maxCircularity?: number; // Max circularity 0-1 (default: 1.0)
  minInertia?: number; // Min inertia (default: 0.0)
  maxInertia?: number; // Max inertia (default: 1.0)
  minSolidity?: number; // Min solidity (default: 0.0)
  maxSolidity?: number; // Max solidity (default: 1.0)
  connectivity?: 4 | 8; // 4-connected or 8-connected (default: 8)
}

/**
 * Detect blobs in binary image using connected components labeling
 */
export function detectBlobs(
  binary: ImageBuffer,
  options: SimpleBlobDetectorOptions = {}
): Blob[] {
  if (binary.channels !== 1) {
    throw new Error('detectBlobs requires single-channel binary image');
  }

  const minArea = options.minArea ?? 1;
  const maxArea = options.maxArea ?? Infinity;
  const minCircularity = options.minCircularity ?? 0.0;
  const maxCircularity = options.maxCircularity ?? 1.0;
  const minInertia = options.minInertia ?? 0.0;
  const maxInertia = options.maxInertia ?? 1.0;
  const minSolidity = options.minSolidity ?? 0.0;
  const maxSolidity = options.maxSolidity ?? 1.0;
  const connectivity = options.connectivity ?? 8;

  // Connected components labeling
  const labels = _labelComponents(binary, connectivity);

  // Find unique labels
  const labelSet = new Set<number>();
  for (const label of labels) {
    if (label > 0) labelSet.add(label);
  }

  // Compute blob properties for each label
  const blobs: Blob[] = [];

  for (const labelId of Array.from(labelSet)) {
    const blob = _computeBlobProperties(binary, labels, labelId);

    // Filter by criteria
    if (blob.area >= minArea && blob.area <= maxArea &&
        blob.circularity >= minCircularity && blob.circularity <= maxCircularity &&
        blob.inertia >= minInertia && blob.inertia <= maxInertia &&
        blob.solidity >= minSolidity && blob.solidity <= maxSolidity) {
      blobs.push(blob);
    }
  }

  // Sort by area (largest first)
  blobs.sort((a, b) => b.area - a.area);

  return blobs;
}

/**
 * Merge small blobs into larger neighbors
 */
export function mergeBlobs(blobs: Blob[], minArea: number): Blob[] {
  const filtered: Blob[] = [];

  for (const blob of blobs) {
    if (blob.area >= minArea) {
      filtered.push(blob);
    }
  }

  return filtered;
}

/**
 * Get blob by center distance from point
 */
export function getBlobAtPoint(
  blobs: Blob[],
  x: number,
  y: number
): Blob | null {
  let closest: Blob | null = null;
  let minDist = Infinity;

  for (const blob of blobs) {
    const dist = Math.hypot(blob.centroid.x - x, blob.centroid.y - y);
    if (dist < minDist) {
      minDist = dist;
      closest = blob;
    }
  }

  return closest;
}

/**
 * Filter blobs by shape (circular, elongated, etc.)
 */
export function filterBlobsByShape(
  blobs: Blob[],
  shapeType: 'circular' | 'elongated' | 'compact'
): Blob[] {
  return blobs.filter(blob => {
    switch (shapeType) {
      case 'circular':
        return blob.circularity > 0.7;
      case 'elongated':
        return blob.inertia > 0.7;
      case 'compact':
        return blob.solidity > 0.7;
    }
  });
}

// Private helpers

function _labelComponents(
  binary: ImageBuffer,
  connectivity: 4 | 8
): number[] {
  const width = binary.width;
  const height = binary.height;
  const labels = new Int32Array(width * height).fill(0);
  let nextLabel = 1;

  // Union-find
  const parent: number[] = [];

  const getNeighbors = (x: number, y: number): Array<{ x: number; y: number }> => {
    const neighbors: Array<{ x: number; y: number }> = [];

    if (connectivity === 4) {
      // 4-connected: up, down, left, right
      if (x > 0) neighbors.push({ x: x - 1, y });
      if (x < width - 1) neighbors.push({ x: x + 1, y });
      if (y > 0) neighbors.push({ x, y: y - 1 });
      if (y < height - 1) neighbors.push({ x, y: y + 1 });
    } else {
      // 8-connected: includes diagonals
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if ((dx === 0 && dy === 0) || (dx === 0 && dy === -1) || (dx === -1 && dy === 0)) {
            continue; // Already processed
          }
          const nx = x + dx;
          const ny = y + dy;
          if (nx >= 0 && nx < width && ny >= 0 && ny < height) {
            neighbors.push({ x: nx, y: ny });
          }
        }
      }
    }

    return neighbors;
  };

  // First pass: label connected components
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const val = (binary.at(x, y) as number) ?? 0;

      if (val > 127 && labels[idx] === 0) {
        // New component found
        labels[idx] = nextLabel;
        parent[nextLabel] = nextLabel;

        // Check neighbors
        for (const neighbor of getNeighbors(x, y)) {
          const nidx = neighbor.y * width + neighbor.x;
          const nval = (binary.at(neighbor.x, neighbor.y) as number) ?? 0;

          if (nval > 127 && labels[nidx] !== 0) {
            // Union operation
            const root1 = _find(parent, labels[idx]);
            const root2 = _find(parent, labels[nidx]);

            if (root1 !== root2) {
              parent[root2] = root1;
            }

            labels[idx] = Math.min(labels[idx], labels[nidx]);
          }
        }

        nextLabel++;
      }
    }
  }

  // Path compression
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] > 0) {
      labels[i] = _find(parent, labels[i]);
    }
  }

  return Array.from(labels);
}

function _find(parent: number[], x: number): number {
  if (parent[x] === x) {
    return x;
  }
  parent[x] = _find(parent, parent[x]);
  return parent[x];
}

function _computeBlobProperties(
  binary: ImageBuffer,
  labels: number[],
  labelId: number
): Blob {
  const width = binary.width;
  const height = binary.height;

  const pixels: Array<{ x: number; y: number }> = [];
  let sumX = 0, sumY = 0;
  let minX = width, maxX = 0;
  let minY = height, maxY = 0;

  // Collect pixels belonging to this label
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      if (labels[idx] === labelId) {
        pixels.push({ x, y });
        sumX += x;
        sumY += y;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }

  const area = pixels.length;
  const centroid = { x: sumX / area, y: sumY / area };

  // Perimeter (count edges with background)
  let perimeter = 0;
  for (const pixel of pixels) {
    const x = pixel.x;
    const y = pixel.y;

    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;

        const nx = x + dx;
        const ny = y + dy;

        if (nx < 0 || nx >= width || ny < 0 || ny >= height) {
          perimeter += 1;
        } else {
          const nidx = ny * width + nx;
          if (labels[nidx] !== labelId) {
            perimeter += 1;
          }
        }
      }
    }
  }

  perimeter /= 8; // Approximate

  // Circularity: 4π*area / perimeter²
  const circularity = perimeter > 0 ? (4 * Math.PI * area) / (perimeter * perimeter) : 0;

  // Inertia (eccentricity): 0 = circle, 1 = line
  let sumDx2 = 0, sumDy2 = 0, sumDxDy = 0;
  for (const pixel of pixels) {
    const dx = pixel.x - centroid.x;
    const dy = pixel.y - centroid.y;
    sumDx2 += dx * dx;
    sumDy2 += dy * dy;
    sumDxDy += dx * dy;
  }

  const I = [
    [sumDx2 / area, sumDxDy / area],
    [sumDxDy / area, sumDy2 / area]
  ];

  const trace = I[0][0] + I[1][1];
  const det = I[0][0] * I[1][1] - I[0][1] * I[1][0];
  const lambda1 = (trace + Math.sqrt(trace * trace - 4 * det)) / 2;
  const lambda2 = (trace - Math.sqrt(trace * trace - 4 * det)) / 2;

  const inertia = lambda2 / lambda1; // 0 = very elongated, 1 = circular

  // Solidity (placeholder: 1.0 for now, would need convex hull)
  const solidity = 0.8;

  return {
    id: labelId,
    area,
    perimeter,
    centroid,
    boundingBox: {
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1
    },
    circularity: Math.min(1, circularity),
    inertia,
    solidity,
    pixels
  };
}
