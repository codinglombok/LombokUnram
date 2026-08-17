import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import {
  harrisCorners,
  shiTomasiCorners,
  fastCorners,
  getTopCorners,
  filterCornersByDistance,
} from './corners';

describe('Harris Corner Detection', () => {
  it('should detect corners in synthetic image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw cross pattern (4 corners)
    for (let i = 30; i < 70; i++) {
      // Horizontal bar
      img.set(i, 50, 255);
      // Vertical bar
      img.set(50, i, 255);
    }

    const corners = harrisCorners(img, { threshold: 0.001 });

    // Should detect corners near (30,50), (70,50), (50,30), (50,70)
    expect(corners.length).toBeGreaterThan(0);
    expect(corners[0].response).toBeGreaterThan(0);
  });

  it('should detect corners at right angle junctions', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw L-shape
    for (let i = 20; i < 80; i++) {
      img.set(50, i, 255);
      img.set(i, 80, 255);
    }

    const corners = harrisCorners(img, { threshold: 0.001 });

    expect(corners.length).toBeGreaterThan(0);
  });

  it('should order corners by response strength', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw cross
    for (let i = 30; i < 70; i++) {
      img.set(i, 50, 255);
      img.set(50, i, 255);
    }

    const corners = harrisCorners(img, { threshold: 0.001 });

    // Corners should be sorted by response (descending)
    for (let i = 1; i < corners.length; i++) {
      expect(corners[i].response).toBeLessThanOrEqual(corners[i - 1].response);
    }
  });

  it('should respect threshold parameter', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw cross
    for (let i = 30; i < 70; i++) {
      img.set(i, 50, 255);
      img.set(50, i, 255);
    }

    const cornersLow = harrisCorners(img, { threshold: 0.001 });
    const cornersHigh = harrisCorners(img, { threshold: 0.1 });

    expect(cornersLow.length).toBeGreaterThanOrEqual(cornersHigh.length);
  });

  it('should throw on invalid blockSize', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    expect(() => harrisCorners(img, { blockSize: 2 })).toThrow();
    expect(() => harrisCorners(img, { blockSize: 4 })).toThrow();
  });

  it('should require grayscale image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8',
    });

    expect(() => harrisCorners(img)).toThrow();
  });
});

describe('Shi-Tomasi Corner Detection', () => {
  it('should detect corners using minimum eigenvalue', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw cross
    for (let i = 30; i < 70; i++) {
      img.set(i, 50, 255);
      img.set(50, i, 255);
    }

    const corners = shiTomasiCorners(img, { threshold: 0.001 });

    expect(corners.length).toBeGreaterThan(0);
    expect(corners[0].response).toBeGreaterThan(0);
  });

  it('should order by response strength', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let i = 30; i < 70; i++) {
      img.set(i, 50, 255);
      img.set(50, i, 255);
    }

    const corners = shiTomasiCorners(img, { threshold: 0.001 });

    for (let i = 1; i < corners.length; i++) {
      expect(corners[i].response).toBeLessThanOrEqual(corners[i - 1].response);
    }
  });
});

describe('FAST Corner Detection', () => {
  it('should detect FAST corners', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Create bright square (corners will be detected at edges)
    for (let y = 30; y < 70; y++) {
      for (let x = 30; x < 70; x++) {
        img.set(x, y, 255);
      }
    }

    const corners = fastCorners(img);

    expect(corners.length).toBeGreaterThan(0);
  });

  it('should respect threshold parameter', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let y = 30; y < 70; y++) {
      for (let x = 30; x < 70; x++) {
        img.set(x, y, 200);
      }
    }

    const cornersLow = fastCorners(img, { threshold: 10 });
    const cornersHigh = fastCorners(img, { threshold: 100 });

    expect(cornersLow.length).toBeGreaterThanOrEqual(cornersHigh.length);
  });

  it('should apply non-maximum suppression when enabled', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let y = 30; y < 70; y++) {
      for (let x = 30; x < 70; x++) {
        img.set(x, y, 255);
      }
    }

    const cornersWithNMS = fastCorners(img, { nonmax: true });
    const cornersNoNMS = fastCorners(img, { nonmax: false });

    expect(cornersWithNMS.length).toBeLessThanOrEqual(cornersNoNMS.length);
  });

  it('should require grayscale image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8',
    });

    expect(() => fastCorners(img)).toThrow();
  });
});

describe('Corner Filtering', () => {
  it('should get top N corners', () => {
    const corners = [
      { x: 10, y: 10, response: 100 },
      { x: 20, y: 20, response: 80 },
      { x: 30, y: 30, response: 60 },
      { x: 40, y: 40, response: 40 },
    ];

    const top2 = getTopCorners(corners, 2);

    expect(top2.length).toBe(2);
    expect(top2[0].response).toBe(100);
    expect(top2[1].response).toBe(80);
  });

  it('should filter corners by minimum distance', () => {
    const corners = [
      { x: 10, y: 10, response: 100 },
      { x: 12, y: 10, response: 90 }, // Too close
      { x: 50, y: 50, response: 80 },
      { x: 52, y: 52, response: 70 }, // Too close
    ];

    const filtered = filterCornersByDistance(corners, 5);

    expect(filtered.length).toBe(2);
    expect(filtered[0].response).toBe(100);
    expect(filtered[1].response).toBe(80);
  });

  it('should handle empty corner list', () => {
    expect(getTopCorners([], 5).length).toBe(0);
    expect(filterCornersByDistance([], 5).length).toBe(0);
  });
});
