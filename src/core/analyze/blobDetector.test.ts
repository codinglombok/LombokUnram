import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import { detectBlobs, mergeBlobs, getBlobAtPoint, filterBlobsByShape } from './blobDetector';

describe('SimpleBlobDetector', () => {
  it('should detect single circular blob', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    // Fill white
    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Draw circle at (50, 50) with radius 20
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        const dist = Math.hypot(x - 50, y - 50);
        if (dist > 20) {
          img.set(x, y, 0);
        }
      }
    }

    const blobs = detectBlobs(img);

    expect(blobs.length).toBeGreaterThan(0);
    expect(blobs[0].area).toBeGreaterThan(100);
    expect(blobs[0].circularity).toBeGreaterThan(0.5);
  });

  it('should detect multiple blobs', () => {
    const img = new ImageBuffer({
      width: 200,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    // Fill white
    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Draw two circles
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 200; x++) {
        const dist1 = Math.hypot(x - 40, y - 50);
        const dist2 = Math.hypot(x - 160, y - 50);

        if (dist1 > 20 && dist2 > 20) {
          img.set(x, y, 0);
        }
      }
    }

    const blobs = detectBlobs(img);

    expect(blobs.length).toBeGreaterThanOrEqual(2);
  });

  it('should filter by area', () => {
    const img = new ImageBuffer({
      width: 200,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Large circle and small circle
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 200; x++) {
        const dist1 = Math.hypot(x - 50, y - 50);
        const dist2 = Math.hypot(x - 150, y - 50);

        if (dist1 > 30 && dist2 > 5) {
          img.set(x, y, 0);
        }
      }
    }

    const allBlobs = detectBlobs(img);
    const largeBlobs = detectBlobs(img, { minArea: 2000 });

    expect(allBlobs.length).toBeGreaterThanOrEqual(largeBlobs.length);
  });

  it('should compute blob centroid', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Circle at (50, 50)
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        const dist = Math.hypot(x - 50, y - 50);
        if (dist > 15) {
          img.set(x, y, 0);
        }
      }
    }

    const blobs = detectBlobs(img);

    expect(Math.abs(blobs[0].centroid.x - 50)).toBeLessThan(5);
    expect(Math.abs(blobs[0].centroid.y - 50)).toBeLessThan(5);
  });

  it('should compute bounding box', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Rectangle from (20, 30) to (80, 70)
    for (let y = 30; y < 70; y++) {
      for (let x = 20; x < 80; x++) {
        img.set(x, y, 0);
      }
    }

    const blobs = detectBlobs(img);

    expect(Math.abs(blobs[0].boundingBox.x - 20)).toBeLessThan(2);
    expect(Math.abs(blobs[0].boundingBox.y - 30)).toBeLessThan(2);
  });

  it('should filter by circularity', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Circle
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        const dist = Math.hypot(x - 50, y - 50);
        if (dist > 20) {
          img.set(x, y, 0);
        }
      }
    }

    const circularBlobs = detectBlobs(img, { minCircularity: 0.7 });

    expect(circularBlobs.length).toBeGreaterThan(0);
  });

  it('should get blob at point', () => {
    const blobs = [
      {
        id: 1,
        area: 100,
        perimeter: 40,
        centroid: { x: 50, y: 50 },
        boundingBox: { x: 40, y: 40, width: 20, height: 20 },
        circularity: 0.8,
        inertia: 0.5,
        solidity: 0.9,
        pixels: []
      },
      {
        id: 2,
        area: 100,
        perimeter: 40,
        centroid: { x: 150, y: 150 },
        boundingBox: { x: 140, y: 140, width: 20, height: 20 },
        circularity: 0.8,
        inertia: 0.5,
        solidity: 0.9,
        pixels: []
      }
    ];

    const blob = getBlobAtPoint(blobs, 50, 50);

    expect(blob).toBeDefined();
    expect(blob?.id).toBe(1);
  });

  it('should merge small blobs', () => {
    const blobs = [
      {
        id: 1,
        area: 500,
        perimeter: 80,
        centroid: { x: 50, y: 50 },
        boundingBox: { x: 40, y: 40, width: 20, height: 20 },
        circularity: 0.7,
        inertia: 0.5,
        solidity: 0.9,
        pixels: []
      },
      {
        id: 2,
        area: 10,
        perimeter: 12,
        centroid: { x: 70, y: 70 },
        boundingBox: { x: 68, y: 68, width: 4, height: 4 },
        circularity: 0.8,
        inertia: 0.5,
        solidity: 0.9,
        pixels: []
      }
    ];

    const merged = mergeBlobs(blobs, 50);

    expect(merged.length).toBeLessThan(blobs.length);
  });

  it('should filter by shape', () => {
    const blobs = [
      {
        id: 1,
        area: 100,
        perimeter: 40,
        centroid: { x: 50, y: 50 },
        boundingBox: { x: 40, y: 40, width: 20, height: 20 },
        circularity: 0.9,
        inertia: 0.2,
        solidity: 0.95,
        pixels: []
      }
    ];

    const circular = filterBlobsByShape(blobs, 'circular');
    const elongated = filterBlobsByShape(blobs, 'elongated');
    const compact = filterBlobsByShape(blobs, 'compact');

    expect(circular.length).toBeGreaterThan(0);
    expect(elongated.length).toBe(0);
    expect(compact.length).toBeGreaterThan(0);
  });

  it('should require single channel', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8'
    });

    expect(() => detectBlobs(img)).toThrow();
  });

  it('should handle 4-connected vs 8-connected', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Create diagonal line (should be one blob with 8-connected, might be separate with 4-connected)
    img.set(3, 3, 0);
    img.set(4, 4, 0);
    img.set(5, 5, 0);

    const blobs8 = detectBlobs(img, { connectivity: 8 });
    const blobs4 = detectBlobs(img, { connectivity: 4 });

    expect(blobs8.length).toBeGreaterThan(0);
    expect(blobs4.length).toBeGreaterThan(0);
  });
});
