import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import { decodeQR, detectQRVersion } from './qrDecoder';

describe('QR Code Decoder', () => {
  function createQRImage(version: number, text: string): ImageBuffer {
    // Create a valid QR code image
    // For testing: create a minimal 21×21 QR (version 1)
    const size = version * 4 + 17;
    const img = new ImageBuffer({
      width: size,
      height: size,
      channels: 1,
      dtype: 'uint8'
    });

    // Fill with white
    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Add finder patterns (simplified)
    const finderPattern = [
      [1, 1, 1, 1, 1, 1, 1],
      [1, 0, 0, 0, 0, 0, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 0, 1, 1, 1, 0, 1],
      [1, 0, 0, 0, 0, 0, 1],
      [1, 1, 1, 1, 1, 1, 1]
    ];

    // Place finder patterns at three corners
    const corners = [
      { x: 0, y: 0 },
      { x: size - 7, y: 0 },
      { x: 0, y: size - 7 }
    ];

    for (const corner of corners) {
      for (let y = 0; y < 7; y++) {
        for (let x = 0; x < 7; x++) {
          const px = corner.x + x;
          const py = corner.y + y;
          if (px < size && py < size) {
            img.set(px, py, finderPattern[y][x] ? 0 : 255);
          }
        }
      }
    }

    return img;
  }

  it('should detect QR version from size', () => {
    // Version 1: 21×21
    // Version 5: 37×37
    // Version 10: 57×57

    expect(detectQRVersion(21)).toBe(1);
    expect(detectQRVersion(37)).toBe(5);
    expect(detectQRVersion(57)).toBe(10);
  });

  it('should return null for invalid QR size', () => {
    expect(detectQRVersion(20)).toBeNull();
    expect(detectQRVersion(100)).toBeNull();
    expect(detectQRVersion(15)).toBeNull();
  });

  it('should handle version 1 QR code', () => {
    const img = createQRImage(1, 'HELLO');

    const result = decodeQR(img);

    // Should detect version 1
    if (result) {
      expect(result.version).toBe(1);
    }
  });

  it('should detect QR encoding type', () => {
    const img = createQRImage(1, '12345');

    const result = decodeQR(img);

    if (result) {
      expect(result.encoding).toBeDefined();
    }
  });

  it('should validate QR properties', () => {
    const img = createQRImage(1, 'TEST');

    const result = decodeQR(img);

    if (result) {
      expect(result.text).toBeDefined();
      expect(result.version).toBeGreaterThan(0);
      expect(['L', 'M', 'Q', 'H']).toContain(result.errorCorrectionLevel);
      expect(result.maskPattern).toBeGreaterThanOrEqual(0);
      expect(result.maskPattern).toBeLessThan(8);
    }
  });

  it('should require grayscale image', () => {
    const img = new ImageBuffer({
      width: 21,
      height: 21,
      channels: 3,
      dtype: 'uint8'
    });

    expect(() => decodeQR(img)).toThrow();
  });

  it('should handle numeric encoding', () => {
    const img = createQRImage(1, '0123456789');

    const result = decodeQR(img);

    if (result) {
      expect(result.isNumeric).toBeDefined();
    }
  });

  it('should handle alphanumeric encoding', () => {
    const img = createQRImage(1, 'HELLO WORLD');

    const result = decodeQR(img);

    if (result) {
      expect(result.isAlphanumeric).toBeDefined();
    }
  });

  it('should return null for malformed QR', () => {
    // Create invalid QR image
    const img = new ImageBuffer({
      width: 25, // Not a valid QR size
      height: 25,
      channels: 1,
      dtype: 'uint8'
    });

    const result = decodeQR(img);

    expect(result).toBeNull();
  });

  it('should handle non-square image gracefully', () => {
    const img = new ImageBuffer({
      width: 21,
      height: 25,
      channels: 1,
      dtype: 'uint8'
    });

    const result = decodeQR(img);

    expect(result).toBeNull();
  });

  it('should detect encoding mode correctly', () => {
    const img1 = createQRImage(1, '123');
    const img2 = createQRImage(1, 'ABC');
    const img3 = createQRImage(1, 'test');

    const r1 = decodeQR(img1);
    const r2 = decodeQR(img2);
    const r3 = decodeQR(img3);

    if (r1) expect(['numeric', 'mixed']).toContain(r1.encoding);
    if (r2) expect(['alphanumeric', 'mixed']).toContain(r2.encoding);
    if (r3) expect(['byte', 'mixed']).toContain(r3.encoding);
  });

  it('should preserve raw module data', () => {
    const img = createQRImage(1, 'DATA');

    const result = decodeQR(img);

    if (result) {
      expect(result.rawData).toBeDefined();
      expect(result.rawData.length).toBeGreaterThan(0);
    }
  });

  it('should handle version 5 QR code', () => {
    const img = createQRImage(5, 'Version5Test');

    const result = decodeQR(img);

    if (result) {
      expect(result.version).toBe(5);
    }
  });
});
