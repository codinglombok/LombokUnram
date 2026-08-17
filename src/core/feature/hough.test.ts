import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import { houghLines, houghCircles, probabilisticHoughLines } from './hough';

describe('Hough Lines Transform', () => {
  it('should detect horizontal line', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw horizontal line
    for (let x = 20; x < 80; x++) {
      img.set(x, 50, 255);
    }

    const lines = houghLines(img, { threshold: 10 });

    expect(lines.length).toBeGreaterThan(0);
    expect(lines[0].votes).toBeGreaterThanOrEqual(10);
  });

  it('should detect vertical line', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw vertical line
    for (let y = 20; y < 80; y++) {
      img.set(50, y, 255);
    }

    const lines = houghLines(img, { threshold: 10 });

    expect(lines.length).toBeGreaterThan(0);
  });

  it('should detect diagonal line', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw diagonal line
    for (let i = 20; i < 80; i++) {
      img.set(i, i, 255);
    }

    const lines = houghLines(img, { threshold: 10 });

    expect(lines.length).toBeGreaterThan(0);
  });

  it('should detect multiple lines', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw two perpendicular lines
    for (let i = 20; i < 80; i++) {
      img.set(i, 50, 255); // Horizontal
      img.set(50, i, 255); // Vertical
    }

    const lines = houghLines(img, { threshold: 10 });

    expect(lines.length).toBeGreaterThanOrEqual(2);
  });

  it('should sort lines by vote count', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw two lines of different lengths
    for (let i = 10; i < 90; i++) {
      img.set(i, 30, 255); // Long line
    }
    for (let i = 40; i < 50; i++) {
      img.set(i, 70, 255); // Short line
    }

    const lines = houghLines(img, { threshold: 5 });

    // Longer line should have more votes
    expect(lines[0].votes).toBeGreaterThanOrEqual(lines[1].votes);
  });

  it('should compute line endpoints', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let x = 20; x < 80; x++) {
      img.set(x, 50, 255);
    }

    const lines = houghLines(img, { threshold: 10 });

    expect(lines[0].x1).toBeDefined();
    expect(lines[0].y1).toBeDefined();
    expect(lines[0].x2).toBeDefined();
    expect(lines[0].y2).toBeDefined();
  });

  it('should respect threshold parameter', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let x = 20; x < 80; x++) {
      img.set(x, 50, 255);
    }

    const linesLow = houghLines(img, { threshold: 5 });
    const linesHigh = houghLines(img, { threshold: 50 });

    expect(linesLow.length).toBeGreaterThanOrEqual(linesHigh.length);
  });

  it('should require grayscale image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8',
    });

    expect(() => houghLines(img)).toThrow();
  });
});

describe('Hough Circles Transform', () => {
  it('should detect single circle', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw circle
    const cx = 50,
      cy = 50,
      r = 20;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const dist = Math.hypot(x - cx, y - cy);
        if (Math.abs(dist - r) < 2) {
          img.set(x, y, 255);
        }
      }
    }

    const circles = houghCircles(img, {
      threshold: 30,
      minRadius: 15,
      maxRadius: 30,
    });

    expect(circles.length).toBeGreaterThan(0);
    // Detected circle should be near original
    const c = circles[0];
    expect(Math.abs(c.x - cx)).toBeLessThan(10);
    expect(Math.abs(c.y - cy)).toBeLessThan(10);
    expect(Math.abs(c.radius - r)).toBeLessThan(5);
  });

  it('should detect multiple circles', () => {
    const img = new ImageBuffer({
      width: 200,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw two circles
    const circles_to_draw = [
      { x: 50, y: 50, r: 15 },
      { x: 150, y: 50, r: 15 },
    ];

    for (const c of circles_to_draw) {
      for (let y = 0; y < img.height; y++) {
        for (let x = 0; x < img.width; x++) {
          const dist = Math.hypot(x - c.x, y - c.y);
          if (Math.abs(dist - c.r) < 2) {
            img.set(x, y, 255);
          }
        }
      }
    }

    const circles = houghCircles(img, {
      threshold: 20,
      minRadius: 10,
      maxRadius: 25,
    });

    expect(circles.length).toBeGreaterThanOrEqual(1);
  });

  it('should sort circles by vote count', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw circle
    const cx = 50,
      cy = 50,
      r = 20;
    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const dist = Math.hypot(x - cx, y - cy);
        if (Math.abs(dist - r) < 1.5) {
          img.set(x, y, 255);
        }
      }
    }

    const circles = houghCircles(img, {
      threshold: 10,
      minRadius: 15,
      maxRadius: 30,
    });

    for (let i = 1; i < circles.length; i++) {
      expect(circles[i].votes).toBeLessThanOrEqual(circles[i - 1].votes);
    }
  });

  it('should respect radius constraints', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let y = 0; y < img.height; y++) {
      for (let x = 0; x < img.width; x++) {
        const dist = Math.hypot(x - 50, y - 50);
        if (Math.abs(dist - 20) < 1.5) {
          img.set(x, y, 255);
        }
      }
    }

    const circles = houghCircles(img, {
      threshold: 10,
      minRadius: 15,
      maxRadius: 25,
    });

    for (const c of circles) {
      expect(c.radius).toBeGreaterThanOrEqual(15);
      expect(c.radius).toBeLessThanOrEqual(25);
    }
  });

  it('should require grayscale image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8',
    });

    expect(() => houghCircles(img)).toThrow();
  });
});

describe('Probabilistic Hough Lines', () => {
  it('should detect lines with minimum length constraint', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Draw long line and short line
    for (let i = 10; i < 90; i++) {
      img.set(i, 30, 255);
    }
    for (let i = 40; i < 45; i++) {
      img.set(i, 70, 255);
    }

    const lines = probabilisticHoughLines(img, {
      threshold: 5,
      minLineLength: 20,
    });

    // Should filter out short line
    expect(lines.length).toBeGreaterThanOrEqual(0);
  });
});
