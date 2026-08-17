import { describe, it, expect } from 'vitest';
import { ImageBuffer } from './ImageBuffer';

describe('ImageBuffer', () => {
  it('should create a grayscale image', () => {
    const img = new ImageBuffer({
      width: 256,
      height: 256,
      channels: 1,
      dtype: 'uint8',
    });

    expect(img.width).toBe(256);
    expect(img.height).toBe(256);
    expect(img.channels).toBe(1);
    expect(img.data.length).toBe(256 * 256);
  });

  it('should create an RGB image', () => {
    const img = new ImageBuffer({
      width: 256,
      height: 256,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    expect(img.width).toBe(256);
    expect(img.height).toBe(256);
    expect(img.channels).toBe(3);
    expect(img.data.length).toBe(256 * 256 * 3);
  });

  it('should set and get pixel values', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
      dtype: 'uint8',
    });

    img.set(5, 5, 255);
    expect(img.at(5, 5)).toBe(255);

    img.set(5, 5, 0);
    expect(img.at(5, 5)).toBe(0);
  });

  it('should set and get multi-channel pixel values', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 3,
      dtype: 'uint8',
      layout: 'interleaved',
    });

    img.set(5, 5, [255, 128, 64]);
    const val = img.at(5, 5) as number[];
    expect(val[0]).toBe(255);
    expect(val[1]).toBe(128);
    expect(val[2]).toBe(64);
  });

  it('should clone image buffer', () => {
    const img1 = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
      dtype: 'uint8',
    });

    img1.set(5, 5, 255);
    const img2 = img1.clone();

    expect(img2.at(5, 5)).toBe(255);
    img2.set(5, 5, 0);
    expect(img1.at(5, 5)).toBe(255); // Original unchanged
  });

  it('should compute statistics', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
      dtype: 'uint8',
    });

    for (let i = 0; i < 10; i++) {
      for (let j = 0; j < 10; j++) {
        img.set(i, j, 128);
      }
    }

    const stats = img.stats();
    expect(stats.min).toBe(128);
    expect(stats.max).toBe(128);
    expect(stats.mean).toBe(128);
  });

  it('should crop image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 1,
      dtype: 'uint8',
    });

    img.set(50, 50, 255);

    const cropped = img.crop(40, 40, 20, 20);
    expect(cropped.width).toBe(20);
    expect(cropped.height).toBe(20);
    expect(cropped.at(10, 10)).toBe(255); // (50,50) is (10,10) in cropped
  });

  it('should throw on invalid dimensions', () => {
    expect(() => {
      new ImageBuffer({
        width: -1,
        height: 10,
        channels: 1,
      });
    }).toThrow();
  });

  it('should throw on out-of-bounds access', () => {
    const img = new ImageBuffer({
      width: 10,
      height: 10,
      channels: 1,
    });

    expect(() => img.at(10, 10)).toThrow();
    expect(() => img.set(10, 10, 0)).toThrow();
  });
});
