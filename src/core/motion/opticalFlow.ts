/**
 * Optical Flow - Dense motion estimation
 * Lucas-Kanade sparse method + simplified dense variant
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface OpticalFlowPoint {
  x: number;
  y: number;
  vx: number; // Velocity X
  vy: number; // Velocity Y
  confidence: number;
}

export interface OpticalFlowOptions {
  windowSize?: number; // LK window (default: 15)
  maxIterations?: number; // Iteration limit (default: 10)
}

/**
 * Compute optical flow using Lucas-Kanade method
 * Sparse version: compute at corner points only
 */
export function computeOpticalFlowLK(
  prevFrame: ImageBuffer,
  nextFrame: ImageBuffer,
  corners: Array<{ x: number; y: number }>,
  options: OpticalFlowOptions = {}
): OpticalFlowPoint[] {
  if (prevFrame.channels !== 1 || nextFrame.channels !== 1) {
    throw new Error('Optical flow requires grayscale images');
  }

  const windowSize = options.windowSize ?? 15;
  const maxIter = options.maxIterations ?? 10;
  const flows: OpticalFlowPoint[] = [];

  const radius = Math.floor(windowSize / 2);

  for (const corner of corners) {
    const x = Math.round(corner.x);
    const y = Math.round(corner.y);

    // Compute spatial gradients (Ix, Iy) using Sobel
    let Ix = 0, Iy = 0, It = 0;
    let count = 0;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = x + dx, py = y + dy;

        if (px >= 0 && px < prevFrame.width && py >= 0 && py < prevFrame.height &&
            px + 1 < prevFrame.width && py + 1 < prevFrame.height) {

          const prev = ((prevFrame.at(px, py) as number) ?? 0);
          const next = ((nextFrame.at(px, py) as number) ?? 0);

          // Sobel gradients
          const p00 = ((prevFrame.at(px, py) as number) ?? 0);
          const p10 = ((prevFrame.at(px + 1, py) as number) ?? 0);
          const p01 = ((prevFrame.at(px, py + 1) as number) ?? 0);
          const p11 = ((prevFrame.at(px + 1, py + 1) as number) ?? 0);

          const gx = (p10 - p00) + (p11 - p01);
          const gy = (p01 - p00) + (p11 - p10);
          const gt = next - prev;

          Ix += gx;
          Iy += gy;
          It += gt;
          count++;
        }
      }
    }

    if (count === 0) continue;

    Ix /= count;
    Iy /= count;
    It /= count;

    // Solve for (vx, vy) using least squares
    let Axx = 0, Axy = 0, Ayx = 0, Ayy = 0;
    let Bx = 0, By = 0;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const px = x + dx, py = y + dy;

        if (px >= 0 && px < prevFrame.width && py >= 0 && py < prevFrame.height) {
          Axx += Ix * Ix;
          Axy += Ix * Iy;
          Ayy += Iy * Iy;
          Bx += -It * Ix;
          By += -It * Iy;
        }
      }
    }

    // Solve Av = B (2x2 system)
    const det = Axx * Ayy - Axy * Axy;

    if (Math.abs(det) < 1e-6) {
      flows.push({ x, y, vx: 0, vy: 0, confidence: 0 });
      continue;
    }

    const vx = (Ayy * Bx - Axy * By) / det;
    const vy = (-Axy * Bx + Axx * By) / det;

    const confidence = Math.min(1, Math.sqrt(vx * vx + vy * vy) / 10);

    flows.push({ x, y, vx, vy, confidence });
  }

  return flows;
}

/**
 * Track points forward in time using optical flow
 */
export function trackPoints(
  points: Array<{ x: number; y: number }>,
  flows: OpticalFlowPoint[]
): Array<{ x: number; y: number }> {
  const tracked: Array<{ x: number; y: number }> = [];

  for (const point of points) {
    let closestFlow: OpticalFlowPoint | null = null;
    let minDist = Infinity;

    for (const flow of flows) {
      const dist = Math.hypot(flow.x - point.x, flow.y - point.y);
      if (dist < minDist) {
        minDist = dist;
        closestFlow = flow;
      }
    }

    if (closestFlow) {
      tracked.push({
        x: point.x + closestFlow.vx,
        y: point.y + closestFlow.vy
      });
    } else {
      tracked.push(point);
    }
  }

  return tracked;
}

/**
 * Visualize optical flow as arrows
 */
export function visualizeOpticalFlow(
  flows: OpticalFlowPoint[],
  scale: number = 1.0
): Array<{ x1: number; y1: number; x2: number; y2: number; confidence: number }> {
  return flows.map(flow => ({
    x1: flow.x,
    y1: flow.y,
    x2: flow.x + flow.vx * scale,
    y2: flow.y + flow.vy * scale,
    confidence: flow.confidence
  }));
}
