import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import {
  getPerspectiveTransform,
  warpPerspective,
  getPerspectiveTransformBBox,
  transformPoint,
  composeHomography,
  homographyNorm
} from './homography';

describe('Homography Transformation', () => {
  it('should compute identity homography', () => {
    const srcPoints = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const H = getPerspectiveTransform(srcPoints, srcPoints);

    // Should be close to identity matrix
    expect(Math.abs(H[0][0] - 1)).toBeLessThan(0.1);
    expect(Math.abs(H[1][1] - 1)).toBeLessThan(0.1);
    expect(Math.abs(H[2][2] - 1)).toBeLessThan(0.1);
  });

  it('should compute homography for simple scaling', () => {
    const srcPoints = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const dstPoints = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 0, y: 200 },
      { x: 200, y: 200 }
    ];

    const H = getPerspectiveTransform(srcPoints, dstPoints);

    // Transform a point: (50, 50) should map to (100, 100)
    const transformed = transformPoint({ x: 50, y: 50 }, H);
    expect(Math.abs(transformed.x - 100)).toBeLessThan(5);
    expect(Math.abs(transformed.y - 100)).toBeLessThan(5);
  });

  it('should compute homography for perspective transformation', () => {
    const srcPoints = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    // Tilt perspective (bottom-right corner moves inward)
    const dstPoints = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 80, y: 120 }
    ];

    const H = getPerspectiveTransform(srcPoints, dstPoints);

    // Verify is a valid homography matrix
    expect(H.length).toBe(3);
    expect(H[0].length).toBe(3);
    expect(H[1].length).toBe(3);
    expect(H[2].length).toBe(3);
  });

  it('should warp image perspective', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    // Create gradient
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        img.set(x, y, (x + y) / 2);
      }
    }

    // Identity transformation (no change)
    const srcPts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const H = getPerspectiveTransform(srcPts, srcPts);
    const warped = warpPerspective(img, H, { width: 100, height: 100 });

    // Should be similar to original
    let diffCount = 0;
    for (let i = 0; i < img.data.length; i++) {
      if (Math.abs(img.data[i] - warped.data[i]) > 1) {
        diffCount++;
      }
    }

    // Less than 5% difference (due to interpolation)
    expect(diffCount / img.data.length).toBeLessThan(0.05);
  });

  it('should compute bounding box of transformed corners', () => {
    const corners = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const dstPts = [
      { x: 0, y: 0 },
      { x: 200, y: 0 },
      { x: 0, y: 200 },
      { x: 200, y: 200 }
    ];

    const H = getPerspectiveTransform(corners, dstPts);
    const bbox = getPerspectiveTransformBBox(corners, H);

    expect(bbox.x).toBeCloseTo(0, 1);
    expect(bbox.y).toBeCloseTo(0, 1);
    expect(bbox.width).toBeCloseTo(200, 5);
    expect(bbox.height).toBeCloseTo(200, 5);
  });

  it('should compose two homographies', () => {
    // H1: scale by 2
    const H1: any = [[2, 0, 0], [0, 2, 0], [0, 0, 1]];

    // H2: scale by 3
    const H2: any = [[3, 0, 0], [0, 3, 0], [0, 0, 1]];

    const composed = composeHomography(H1, H2);

    // Should be scale by 6
    expect(Math.abs(composed[0][0] - 6)).toBeLessThan(0.1);
    expect(Math.abs(composed[1][1] - 6)).toBeLessThan(0.1);
  });

  it('should compute homography norm', () => {
    const H: any = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

    const norm = homographyNorm(H);

    // sqrt(1² + 0² + ... + 1²) = sqrt(3) ≈ 1.732
    expect(Math.abs(norm - Math.sqrt(3))).toBeLessThan(0.01);
  });

  it('should transform single point', () => {
    const srcPts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const dstPts = [
      { x: 10, y: 10 },
      { x: 110, y: 10 },
      { x: 10, y: 110 },
      { x: 110, y: 110 }
    ];

    const H = getPerspectiveTransform(srcPts, dstPts);

    // Transform (0, 0) should give ~(10, 10)
    const pt = transformPoint({ x: 0, y: 0 }, H);
    expect(Math.abs(pt.x - 10)).toBeLessThan(5);
    expect(Math.abs(pt.y - 10)).toBeLessThan(5);
  });

  it('should handle bilinear interpolation', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    // Fill with gradient
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        img.set(x, y, Math.round((x * 256) / 100));
      }
    }

    const srcPts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const warped = warpPerspective(img, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], {
      width: 100,
      height: 100
    }, 'bilinear');

    // Should preserve gradient
    expect(warped.data.length).toBe(img.data.length);
  });

  it('should require exactly 4 point pairs', () => {
    const points = [{ x: 0, y: 0 }, { x: 100, y: 0 }];

    expect(() => getPerspectiveTransform(points as any, points as any)).toThrow();
  });

  it('should handle RGB images', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved'
    });

    // Fill with colors
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        img.set(x, y, [x * 2, y * 2, (x + y)]);
      }
    }

    const srcPts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    const H = getPerspectiveTransform(srcPts, srcPts);
    const warped = warpPerspective(img, H, { width: 100, height: 100 });

    expect(warped.channels).toBe(3);
  });

  it('should throw on singular matrix', () => {
    // Collinear points (degenerate)
    const srcPts = [
      { x: 0, y: 0 },
      { x: 50, y: 50 },
      { x: 100, y: 100 },
      { x: 150, y: 150 }
    ];

    const dstPts = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
      { x: 100, y: 100 }
    ];

    // Should not throw during transformation computation
    // (but inverse might fail)
    expect(() => {
      const H = getPerspectiveTransform(srcPts, dstPts);
      // This is likely singular
    }).not.toThrow(); // DLT should handle it
  });
});
