import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../image/ImageBuffer';
import { gaussianBlur, sobel, canny } from './gaussian';

describe('Gaussian Blur', () => {
  it('should blur image', () => {
    const img = new ImageBuffer({
      width: 50,
      height: 50,
      channels: 1,
      dtype: 'uint8',
    });

    // Create high-contrast spot
    for (let y = 0; y < 50; y++) {
      for (let x = 0; x < 50; x++) {
        if (x >= 20 && x < 30 && y >= 20 && y < 30) {
          img.set(x, y, 255);
        } else {
          img.set(x, y, 0);
        }
      }
    }

    const blurred = gaussianBlur(img, { sigma: 2.0, ksize: 5 });

    // Center pixel should remain bright
    expect((blurred.at(25, 25) as number) > 200).toBeTruthy();

    // Border pixel should be dimmed
    expect((blurred.at(19, 25) as number) > 0).toBeTruthy();
    expect((blurred.at(19, 25) as number) < 255).toBeTruthy();
  });

  it('should respect kernel size', () => {
    const img = new ImageBuffer({
      width: 50,
      height: 50,
      channels: 1,
      dtype: 'uint8',
    });

    for (let y = 0; y < 50; y++) {
      for (let x = 0; x < 50; x++) {
        img.set(x, y, Math.random() * 255);
      }
    }

    const blurred1 = gaussianBlur(img, { ksize: 3 });
    const blurred2 = gaussianBlur(img, { ksize: 7 });

    // Larger kernel should blur more
    const stats1 = blurred1.stats();
    const stats2 = blurred2.stats();

    expect(stats2.max - stats2.min).toBeLessThanOrEqual(stats1.max - stats1.min);
  });

  it('should throw on invalid kernel size', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
      dtype: 'uint8',
    });

    expect(() => gaussianBlur(img, { ksize: 2 })).toThrow(); // Even number
    expect(() => gaussianBlur(img, { ksize: -1 })).toThrow(); // Negative
  });
});

describe('Sobel Edge Detection', () => {
  it('should detect edges', () => {
    const img = new ImageBuffer({
      width: 50,
      height: 50,
      channels: 1,
      dtype: 'uint8',
    });

    // Create vertical line
    for (let y = 0; y < 50; y++) {
      for (let x = 0; x < 50; x++) {
        img.set(x, y, x < 25 ? 0 : 255);
      }
    }

    const edges = sobel(img, 'x');

    // Edges should be highest near the transition
    const edgeVal = (edges.at(25, 25) as number) ?? 0;
    const noEdgeVal = (edges.at(10, 25) as number) ?? 0;

    expect(edgeVal).toBeGreaterThan(noEdgeVal);
  });

  it('should compute x and y gradients', () => {
    const img = new ImageBuffer({
      width: 50,
      height: 50,
      channels: 1,
      dtype: 'uint8',
    });

    for (let y = 0; y < 50; y++) {
      for (let x = 0; x < 50; x++) {
        img.set(x, y, x);
      }
    }

    const sobelX = sobel(img, 'x');
    const sobelY = sobel(img, 'y');

    // X gradient should detect vertical edges
    expect((sobelX.at(25, 25) as number) > 0).toBeTruthy();

    // Y gradient should be minimal
    expect((sobelY.at(25, 25) as number) === 0).toBeTruthy();
  });
});

describe('Canny Edge Detection', () => {
  it('should detect edges with Canny algorithm', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    // Create square
    for (let y = 0; y < 100; y++) {
      for (let x = 0; x < 100; x++) {
        if (x >= 30 && x < 70 && y >= 30 && y < 70) {
          img.set(x, y, 255);
        } else {
          img.set(x, y, 0);
        }
      }
    }

    const edges = canny(img, { lowThreshold: 50, highThreshold: 150 });

    // Check that edges have been detected
    let edgeCount = 0;
    for (let i = 0; i < edges.data.length; i++) {
      if (edges.data[i] > 128) edgeCount++;
    }

    expect(edgeCount).toBeGreaterThan(0);
  });

  it('should respect threshold values', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    for (let i = 0; i < 100; i++) {
      for (let j = 0; j < 100; j++) {
        img.set(i, j, Math.random() * 255);
      }
    }

    const edges1 = canny(img, { lowThreshold: 50, highThreshold: 150 });
    const edges2 = canny(img, { lowThreshold: 100, highThreshold: 200 });

    let count1 = 0,
      count2 = 0;
    for (let i = 0; i < edges1.data.length; i++) {
      if (edges1.data[i] > 128) count1++;
      if (edges2.data[i] > 128) count2++;
    }

    // Higher thresholds should give fewer edges
    expect(count2).toBeLessThanOrEqual(count1);
  });
});
