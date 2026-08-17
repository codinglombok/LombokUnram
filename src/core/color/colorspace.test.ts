import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../image/ImageBuffer';
import {
  rgbToGray,
  rgbToHsv,
  hsvToRgb,
  equalizeHistogram,
} from './colorspace';

describe('Color Space Conversions', () => {
  it('should convert pure red to grayscale', () => {
    const img = new ImageBuffer({
      width: 1,
      height: 1,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    img.set(0, 0, [255, 0, 0]); // Red
    const gray = rgbToGray(img);

    const val = gray.at(0, 0) as number;
    expect(val).toBe(Math.round(0.299 * 255)); // Red component only
  });

  it('should convert pure green to grayscale', () => {
    const img = new ImageBuffer({
      width: 1,
      height: 1,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    img.set(0, 0, [0, 255, 0]); // Green
    const gray = rgbToGray(img);

    const val = gray.at(0, 0) as number;
    expect(val).toBe(Math.round(0.587 * 255)); // Green component weight
  });

  it('should convert white to grayscale', () => {
    const img = new ImageBuffer({
      width: 1,
      height: 1,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    img.set(0, 0, [255, 255, 255]); // White
    const gray = rgbToGray(img);

    expect(gray.at(0, 0)).toBe(255);
  });

  it('should convert black to grayscale', () => {
    const img = new ImageBuffer({
      width: 1,
      height: 1,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    img.set(0, 0, [0, 0, 0]); // Black
    const gray = rgbToGray(img);

    expect(gray.at(0, 0)).toBe(0);
  });

  it('should convert RGB to HSV and back', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    // Fill with test colors
    const colors = [
      [255, 0, 0],     // Red
      [0, 255, 0],     // Green
      [0, 0, 255],     // Blue
      [255, 255, 0],   // Yellow
      [255, 0, 255],   // Magenta
    ];

    let idx = 0;
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        img.set(x, y, colors[idx % colors.length]);
        idx++;
      }
    }

    // Convert to HSV and back
    const hsv = rgbToHsv(img);
    const rgbBack = hsvToRgb(hsv);

    // Check if colors are reasonably preserved
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const original = img.at(x, y) as number[];
        const restored = rgbBack.at(x, y) as number[];

        // Allow some tolerance due to rounding
        for (let c = 0; c < 3; c++) {
          expect(Math.abs(original[c] - restored[c])).toBeLessThan(5);
        }
      }
    }
  });

  it('should equalize histogram', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
      dtype: 'uint8',
    });

    // Create image with low contrast (values 100-150)
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) {
        const val = 100 + (x % 50);
        img.set(x, y, val);
      }
    }

    const stats1 = img.stats();
    const equalized = equalizeHistogram(img);
    const stats2 = equalized.stats();

    // Equalized image should have better contrast
    expect(stats2.max - stats2.min).toBeGreaterThan(stats1.max - stats1.min);
  });

  it('should throw on invalid channel count', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1, // Wrong: expected 3
      dtype: 'uint8',
    });

    expect(() => rgbToGray(img)).toThrow();
  });
});
