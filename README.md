# LombokUnram

**The TypeScript-native computer vision library.** Zero bloat. Pure speed.

![Version](https://img.shields.io/badge/version-0.3.0-blue)
![License](https://img.shields.io/badge/license-Apache%202.0-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue)

## What is LombokUnram?

LombokUnram is a modern, **pure TypeScript** computer vision library built from scratch. It's designed to fill the gap left by OpenCV.js (bloated at 8MB) and unmaintained JavaScript libraries (like JSFeat, last updated 2016).

### Why LombokUnram?

| Feature | OpenCV.js | JSFeat | **LombokUnram** |
|---------|-----------|--------|-----------------|
| TypeScript native | ❌ | ❌ | ✅ |
| Zero dependencies | ❌ (WASM) | ✅ | ✅ |
| Tree-shakeable | ❌ | ❌ | ✅ |
| Bundle size | ~8 MB | ~200 KB | **<50 KB core** |
| Browser + Node | ✅ |  only | ✅ |
| **Actively maintained** | ✅ | ❌ (8y old) | ✅ |

## Quick Start

### Installation

```bash
npm install lombokunram
```

### Basic Usage

```typescript
import { ImageBuffer, rgbToGray, gaussianBlur, canny } from 'lombokunram';

// Create a grayscale image
const gray = new ImageBuffer({
  width: 640,
  height: 480,
  channels: 1,
  dtype: 'uint8'
});

// Blur to reduce noise
const blurred = gaussianBlur(gray, { sigma: 1.5 });

// Detect edges
const edges = canny(blurred, { 
  lowThreshold: 50, 
  highThreshold: 150 
});
```

## Features (v0.3.0)

### Core Image Data Structure
- **ImageBuffer** — typed array wrapper with width/height/channels
- Supports uint8, uint16, uint32, float32, float64
- Planar and interleaved layouts

### Color Space Conversions
- RGB → Grayscale (ITU-R BT.601 luminance formula)
- RGB ↔ HSV, RGB → LAB (perceptually uniform)
- Histogram equalization

### Image Filtering
- **Gaussian blur**, **Sobel**, **Canny edge detection** (multi-stage: smoothing, gradient, non-max suppression, hysteresis)

### Feature Detection
- Harris / Shi-Tomasi / FAST corner detection
- Hough lines & circles (incl. probabilistic variant)
- `findContours`, `approxPolyDP`, `convexHull`
- Blob detection (`SimpleBlobDetector`-style)

### Geometry & Decoding
- Homography transformation & perspective correction
- QR finder-pattern detection + pure-JS QR/barcode decoding
- Template matching, optical flow / motion detection

### API & Ecosystem
- Composable pipeline API (`pipe(...)`)
- CLI tools
- React / Vue / vanilla JS integration examples

## Roadmap

### v0.4.0 — Next
- [ ] PNG I/O with full deflate support
- [ ] Advanced morphological ops (erode/dilate/open/close)
- [ ] Bilateral & median filters, CLAHE

### v0.5.0+
- [ ] Optional WebGL/WASM acceleration
- [ ] TensorFlow.js integration bridge

## Architecture

```
src/
  core/
    image/         — ImageBuffer data structure
    color/         — RGB, HSV, LAB conversions
    io/            — PNG read/write (experimental)
    filter/        — Gaussian, Sobel, Canny
  index.ts         — Public API
```

## Testing

```bash
npm run test          # Run all tests
npm run test:ui       # Interactive test UI
npm run bench         # Run benchmarks
```

## Performance

All operations optimized for:
- **Memory efficiency** — in-place operations where possible
- **Speed** — vectorized loops, minimal allocations
- **Browser compatibility** — no Node-specific APIs in core

Example: Gaussian blur on 1280×720 image:
- Single 5×5 kernel: ~15ms (separable convolution)
- Canvas rendering: ~5ms

## Building

```bash
npm run build    # TypeScript → ESM + CJS + .d.ts
npm run dev      # Watch mode
```

Outputs:
- `dist/index.js` (ESM)
- `dist/index.cjs` (CommonJS)
- `dist/index.d.ts` (Type definitions)

## License

Apache License 2.0 — See [LICENSE](./LICENSE) file

## Contributing

Contributions welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure `npm run lint` passes
5. Submit a pull request

## Related Projects

- **[LombokQRCode](https://github.com/codinglombok/LombokQRCode)** — Pure-JS QR/barcode encoder & decoder
- **[CodingLombok](https://github.com/codinglombok)** — Organization behind these projects

---

**Author: CodingLombok @ 2026**

*For computer vision, simplicity is speed.*
