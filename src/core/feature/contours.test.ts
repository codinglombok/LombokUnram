import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import { findContours, approxPolyDP, convexHull, isConvex, minEnclosingCircle } from './contours';

describe('Contour Detection', () => {
  it('should detect single contour (rectangle)', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw white rectangle
    for (let y = 20; y < 80; y++) {
      for (let x = 20; x < 80; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);

    expect(contours.length).toBeGreaterThan(0);
    expect(contours[0].area).toBeGreaterThan(0);
    expect(contours[0].perimeter).toBeGreaterThan(0);
  });

  it('should detect multiple contours', () => {
    const img = new ImageBuffer({
      width: 200,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw two rectangles
    for (let y = 20; y < 80; y++) {
      for (let x = 20; x < 60; x++) {
        img.set(x, y, 255);
      }
      for (let x = 120; x < 160; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);

    expect(contours.length).toBeGreaterThanOrEqual(2);
    // Contours sorted by area, both should have similar area
    expect(Math.abs(contours[0].area - contours[1].area)).toBeLessThan(100);
  });

  it('should calculate area correctly', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw 30×30 square
    for (let y = 20; y < 50; y++) {
      for (let x = 20; x < 50; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);
    const area = contours[0].area;

    // Area should be close to 900 (30×30)
    expect(Math.abs(area - 900)).toBeLessThan(50);
  });

  it('should calculate perimeter correctly', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw 40×40 square
    for (let y = 20; y < 60; y++) {
      for (let x = 20; x < 60; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);
    const perimeter = contours[0].perimeter;

    // Perimeter should be close to 160 (4×40)
    expect(Math.abs(perimeter - 160)).toBeLessThan(20);
  });

  it('should compute centroid', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw square centered at (50, 50)
    for (let y = 40; y < 60; y++) {
      for (let x = 40; x < 60; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);
    const centroid = contours[0].centroid;

    // Centroid should be at (50, 50)
    expect(Math.abs(centroid.x - 50)).toBeLessThan(5);
    expect(Math.abs(centroid.y - 50)).toBeLessThan(5);
  });

  it('should compute bounding box', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw rectangle from (20, 30) to (80, 70)
    for (let y = 30; y < 70; y++) {
      for (let x = 20; x < 80; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);
    const bbox = contours[0].boundingBox;

    expect(bbox.x).toBeCloseTo(20, 1);
    expect(bbox.y).toBeCloseTo(30, 1);
    expect(bbox.width).toBeCloseTo(60, 1);
    expect(bbox.height).toBeCloseTo(40, 1);
  });

  it('should approximate polygon', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw square
    for (let y = 20; y < 80; y++) {
      for (let x = 20; x < 80; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);
    const approximated = approxPolyDP(contours[0], 5.0);

    // Square should approximate to roughly 4 vertices
    expect(approximated.length).toBeLessThanOrEqual(6);
  });

  it('should detect convexity', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw convex rectangle
    for (let y = 20; y < 80; y++) {
      for (let x = 20; x < 80; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);

    expect(isConvex(contours[0])).toBeTruthy();
  });

  it('should compute convex hull', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw diamond/rotated square
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        const dist = Math.abs(x - 50) + Math.abs(y - 50);
        if (dist <= 30) {
          img.set(x, y, 255);
        }
      }
    }

    const contours = findContours(img);
    const hull = convexHull(contours[0]);

    // Convex hull should have fewer points than original contour
    expect(hull.length).toBeLessThan(contours[0].points.length);
  });

  it('should compute minimum enclosing circle', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw square centered at (50, 50)
    for (let y = 40; y < 60; y++) {
      for (let x = 40; x < 60; x++) {
        img.set(x, y, 255);
      }
    }

    const contours = findContours(img);
    const circle = minEnclosingCircle(contours[0]);

    expect(circle.center.x).toBeCloseTo(50, 1);
    expect(circle.center.y).toBeCloseTo(50, 1);
    expect(circle.radius).toBeGreaterThan(0);
  });

  it('should filter by minimum area', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw one large and one small rectangle
    for (let y = 10; y < 90; y++) {
      for (let x = 10; x < 90; x++) {
        img.set(x, y, 255);
      }
    }
    for (let y = 5; y < 15; y++) {
      for (let x = 5; x < 15; x++) {
        img.set(x, y, 255);
      }
    }

    const allContours = findContours(img);
    const largeContours = findContours(img, { minArea: 1000 });

    expect(allContours.length).toBeGreaterThan(largeContours.length);
  });

  it('should handle single-channel requirement', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8',
    });

    expect(() => findContours(img)).toThrow();
  });
});
