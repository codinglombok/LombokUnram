import { describe, it, expect } from 'vitest';
import { ImageBuffer } from '../../image/ImageBuffer';
import {
  detectFinderPatterns,
  findQRPosition,
  extractQRRegion,
  getQRModule
} from './qrFinder';

describe('QR Finder Pattern Detection', () => {
  function createFinderPattern(img: ImageBuffer, cx: number, cy: number, size: number) {
    // Draw 7×7 finder pattern centered at (cx, cy)
    const radius = (size * 7) / 2;

    for (let y = Math.max(0, cy - radius); y < Math.min(img.height, cy + radius); y++) {
      for (let x = Math.max(0, cx - radius); x < Math.min(img.width, cx + radius); x++) {
        const dy = Math.abs(y - cy);
        const dx = Math.abs(x - cx);

        // Concentric squares pattern
        const layer = Math.max(dx, dy);
        const val = layer % 2 === 0 ? 255 : 0;
        img.set(x, y, val);
      }
    }
  }

  it('should detect single finder pattern', () => {
    const img = new ImageBuffer({
      width: 200,
      height: 200,
      channels: 1,
      dtype: 'uint8'
    });

    // Fill white background
    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    createFinderPattern(img, 100, 100, 20);

    const patterns = detectFinderPatterns(img);

    expect(patterns.length).toBeGreaterThan(0);
    expect(patterns[0].confidence).toBeGreaterThan(0);
  });

  it('should detect multiple finder patterns', () => {
    const img = new ImageBuffer({
      width: 300,
      height: 300,
      channels: 1,
      dtype: 'uint8'
    });

    // Fill white background
    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Draw 3 patterns (top-left, top-right, bottom-left)
    createFinderPattern(img, 50, 50, 15);
    createFinderPattern(img, 250, 50, 15);
    createFinderPattern(img, 50, 250, 15);

    const patterns = detectFinderPatterns(img);

    expect(patterns.length).toBeGreaterThanOrEqual(2);
  });

  it('should sort patterns by confidence', () => {
    const img = new ImageBuffer({
      width: 300,
      height: 300,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    // Draw patterns
    createFinderPattern(img, 100, 100, 20); // Good
    createFinderPattern(img, 200, 100, 10); // Smaller

    const patterns = detectFinderPatterns(img);

    if (patterns.length > 1) {
      expect(patterns[0].confidence).toBeGreaterThanOrEqual(patterns[1].confidence);
    }
  });

  it('should respect size constraints', () => {
    const img = new ImageBuffer({
      width: 300,
      height: 300,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    createFinderPattern(img, 150, 150, 20);

    const patterns = detectFinderPatterns(img, {
      minSize: 10,
      maxSize: 15 // This pattern should be filtered out
    });

    // Pattern is too large, should be filtered
    expect(patterns.length).toBeLessThanOrEqual(0);
  });

  it('should find QR position from 3 patterns', () => {
    const patterns = [
      {
        centerX: 50,
        centerY: 50,
        size: 20,
        confidence: 0.9,
        corners: []
      },
      {
        centerX: 250,
        centerY: 50,
        size: 20,
        confidence: 0.9,
        corners: []
      },
      {
        centerX: 50,
        centerY: 250,
        size: 20,
        confidence: 0.9,
        corners: []
      }
    ];

    const position = findQRPosition(patterns);

    expect(position).toBeDefined();
    if (position) {
      expect(position.topLeft).toBeDefined();
      expect(position.topRight).toBeDefined();
      expect(position.bottomLeft).toBeDefined();
    }
  });

  it('should return null for too few patterns', () => {
    const patterns = [
      {
        centerX: 100,
        centerY: 100,
        size: 20,
        confidence: 0.9,
        corners: []
      },
      {
        centerX: 200,
        centerY: 100,
        size: 20,
        confidence: 0.9,
        corners: []
      }
    ];

    const position = findQRPosition(patterns);

    expect(position).toBeNull();
  });

  it('should extract QR region', () => {
    const img = new ImageBuffer({
      width: 300,
      height: 300,
      channels: 1,
      dtype: 'uint8'
    });

    for (let i = 0; i < img.data.length; i++) {
      img.data[i] = 255;
    }

    const position = {
      topLeft: {
        centerX: 50,
        centerY: 50,
        size: 20,
        confidence: 0.9,
        corners: []
      },
      topRight: {
        centerX: 250,
        centerY: 50,
        size: 20,
        confidence: 0.9,
        corners: []
      },
      bottomLeft: {
        centerX: 50,
        centerY: 250,
        size: 20,
        confidence: 0.9,
        corners: []
      },
      perspective: null
    };

    const qrRegion = extractQRRegion(img, position);

    expect(qrRegion.width).toBeGreaterThan(0);
    expect(qrRegion.height).toBeGreaterThan(0);
  });

  it('should get QR module values', () => {
    const img = new ImageBuffer({
      width: 210,
      height: 210,
      channels: 1,
      dtype: 'uint8'
    });

    // Create 21×21 grid (standard QR)
    for (let y = 0; y < 210; y++) {
      for (let x = 0; x < 210; x++) {
        // Alternating pattern for testing
        const gridX = Math.floor(x / 10);
        const gridY = Math.floor(y / 10);
        const val = (gridX + gridY) % 2 === 0 ? 0 : 255;
        img.set(x, y, val);
      }
    }

    const module0 = getQRModule(img, 0, 0, 21);
    const module1 = getQRModule(img, 0, 1, 21);

    // Should have different values due to alternating pattern
    expect(module0).toBeDefined();
    expect(module1).toBeDefined();
  });

  it('should require single channel image', () => {
    const img = new ImageBuffer({
      width: 100,
      height: 100,
      channels: 3,
      dtype: 'uint8'
    });

    expect(() => detectFinderPatterns(img)).toThrow();
  });

  it('should require grayscale QR image for module extraction', () => {
    const img = new ImageBuffer({
      width: 210,
      height: 210,
      channels: 3,
      dtype: 'uint8'
    });

    expect(() => getQRModule(img, 0, 0, 21)).toThrow();
  });
});
