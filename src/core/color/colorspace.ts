/**
 * Color Space Conversions
 * 
 * Implements standard color space transformations:
 * - RGB ↔ Grayscale
 * - RGB ↔ HSV
 * - RGB ↔ LAB
 * 
 * References:
 * - CIE standards for Lab and XYZ
 * - OpenCV color conversion code
 */

import { ImageBuffer } from '../image/ImageBuffer';

/**
 * Convert RGB image to grayscale using standard luminance formula
 * Y = 0.299*R + 0.587*G + 0.114*B (ITU-R BT.601)
 */
export function rgbToGray(rgb: ImageBuffer): ImageBuffer {
  if (rgb.channels !== 3) {
    throw new Error(`Expected RGB image (3 channels), got ${rgb.channels}`);
  }

  const gray = new ImageBuffer({
    width: rgb.width,
    height: rgb.height,
    channels: 1,
    dtype: 'uint8',
  });

  for (let y = 0; y < rgb.height; y++) {
    for (let x = 0; x < rgb.width; x++) {
      const [r, g, b] = rgb.at(x, y) as number[];
      const luminance = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      gray.set(x, y, luminance);
    }
  }

  return gray;
}

/**
 * Convert RGB image to HSV (Hue, Saturation, Value)
 * 
 * Output ranges:
 * - H (Hue): 0-180 (OpenCV convention, 0-360 in standard HSV)
 * - S (Saturation): 0-255
 * - V (Value): 0-255
 */
export function rgbToHsv(rgb: ImageBuffer): ImageBuffer {
  if (rgb.channels !== 3) {
    throw new Error(`Expected RGB image (3 channels), got ${rgb.channels}`);
  }

  const hsv = new ImageBuffer({
    width: rgb.width,
    height: rgb.height,
    channels: 3,
    dtype: 'uint8',
    layout: 'interleaved',
  });

  for (let y = 0; y < rgb.height; y++) {
    for (let x = 0; x < rgb.width; x++) {
      const [r, g, b] = rgb.at(x, y) as number[];
      const [h, s, v] = rgbToHsvPixel(r, g, b);
      hsv.set(x, y, [h, s, v]);
    }
  }

  return hsv;
}

/**
 * Convert HSV image to RGB
 * 
 * Input ranges (matching rgbToHsv output):
 * - H (Hue): 0-180
 * - S (Saturation): 0-255
 * - V (Value): 0-255
 */
export function hsvToRgb(hsv: ImageBuffer): ImageBuffer {
  if (hsv.channels !== 3) {
    throw new Error(`Expected HSV image (3 channels), got ${hsv.channels}`);
  }

  const rgb = new ImageBuffer({
    width: hsv.width,
    height: hsv.height,
    channels: 3,
    dtype: 'uint8',
    layout: 'interleaved',
  });

  for (let y = 0; y < hsv.height; y++) {
    for (let x = 0; x < hsv.width; x++) {
      const [h, s, v] = hsv.at(x, y) as number[];
      const [r, g, b] = hsvToRgbPixel(h, s, v);
      rgb.set(x, y, [r, g, b]);
    }
  }

  return rgb;
}

/**
 * Convert RGB to LAB color space
 * LAB is perceptually uniform, good for image comparison
 * 
 * Output:
 * - L: Lightness (0-255, representing 0-100)
 * - A: Green-Magenta (0-255, center=127)
 * - B: Blue-Yellow (0-255, center=127)
 */
export function rgbToLab(rgb: ImageBuffer): ImageBuffer {
  if (rgb.channels !== 3) {
    throw new Error(`Expected RGB image (3 channels), got ${rgb.channels}`);
  }

  const lab = new ImageBuffer({
    width: rgb.width,
    height: rgb.height,
    channels: 3,
    dtype: 'float32',
    layout: 'interleaved',
  });

  for (let y = 0; y < rgb.height; y++) {
    for (let x = 0; x < rgb.width; x++) {
      const [r, g, b] = rgb.at(x, y) as number[];
      const [l, a, labB] = rgbToLabPixel(r, g, b);
      lab.set(x, y, [l, a, labB]);
    }
  }

  return lab;
}

// Pixel-level conversion functions

function rgbToHsvPixel(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  // Value
  const v = Math.round(max * 255);

  // Saturation
  const s = max === 0 ? 0 : Math.round((delta / max) * 255);

  // Hue
  let h = 0;
  if (delta !== 0) {
    if (max === rn) {
      h = ((gn - bn) / delta) % 6;
    } else if (max === gn) {
      h = (bn - rn) / delta + 2;
    } else {
      h = (rn - gn) / delta + 4;
    }
    h = Math.round((h * 60) / 2); // Scale to 0-180 (OpenCV convention)
    if (h < 0) h += 180;
  }

  return [h, s, v];
}

function hsvToRgbPixel(h: number, s: number, v: number): [number, number, number] {
  const hn = (h * 2) / 60; // Convert from 0-180 to 0-360
  const sn = s / 255;
  const vn = v / 255;

  const c = vn * sn;
  const hh = (hn % 6) * 1;
  const x = c * (1 - Math.abs((hh % 2) - 1));

  let rn = 0,
    gn = 0,
    bn = 0;

  if (hh < 1) {
    rn = c;
    gn = x;
    bn = 0;
  } else if (hh < 2) {
    rn = x;
    gn = c;
    bn = 0;
  } else if (hh < 3) {
    rn = 0;
    gn = c;
    bn = x;
  } else if (hh < 4) {
    rn = 0;
    gn = x;
    bn = c;
  } else if (hh < 5) {
    rn = x;
    gn = 0;
    bn = c;
  } else {
    rn = c;
    gn = 0;
    bn = x;
  }

  const m = vn - c;
  return [
    Math.round((rn + m) * 255),
    Math.round((gn + m) * 255),
    Math.round((bn + m) * 255),
  ];
}

function rgbToLabPixel(r: number, g: number, b: number): [number, number, number] {
  // RGB → XYZ (sRGB with D65 illuminant)
  let rn = r / 255;
  let gn = g / 255;
  let bn = b / 255;

  // Apply gamma correction
  rn = rn > 0.04045 ? Math.pow((rn + 0.055) / 1.055, 2.4) : rn / 12.92;
  gn = gn > 0.04045 ? Math.pow((gn + 0.055) / 1.055, 2.4) : gn / 12.92;
  bn = bn > 0.04045 ? Math.pow((bn + 0.055) / 1.055, 2.4) : bn / 12.92;

  // RGB → XYZ transformation matrix
  let x = rn * 0.4124 + gn * 0.3576 + bn * 0.1805;
  let y = rn * 0.2126 + gn * 0.7152 + bn * 0.0722;
  let z = rn * 0.0193 + gn * 0.1192 + bn * 0.9505;

  // Normalize to D65
  x /= 0.95047;
  y /= 1.0;
  z /= 1.08883;

  // XYZ → LAB
  const delta = 6 / 29;
  const deltaSquared = delta * delta;
  const deltaCubed = delta * deltaSquared;

  const fx = x > deltaSquared ? Math.pow(x, 1 / 3) : x / (3 * deltaSquared) + 4 / 29;
  const fy = y > deltaSquared ? Math.pow(y, 1 / 3) : y / (3 * deltaSquared) + 4 / 29;
  const fz = z > deltaSquared ? Math.pow(z, 1 / 3) : z / (3 * deltaSquared) + 4 / 29;

  const l = 116 * fy - 16;
  const a = 500 * (fx - fy);
  const labB = 200 * (fy - fz);

  return [l, a, labB];
}

/**
 * Equalize histogram for better contrast
 * Classic histogram equalization
 */
export function equalizeHistogram(gray: ImageBuffer): ImageBuffer {
  if (gray.channels !== 1) {
    throw new Error(`Expected grayscale image, got ${gray.channels} channels`);
  }

  // Compute histogram
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.data.length; i++) {
    hist[gray.data[i]]++;
  }

  // Compute CDF (cumulative distribution function)
  const cdf = new Uint32Array(256);
  cdf[0] = hist[0];
  for (let i = 1; i < 256; i++) {
    cdf[i] = cdf[i - 1] + hist[i];
  }

  // Normalize CDF
  const totalPixels = gray.width * gray.height;
  const cdfMin = cdf[0];
  const lut = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const normalized = ((cdf[i] - cdfMin) * 255) / (totalPixels - cdfMin);
    lut[i] = Math.round(normalized);
  }

  // Apply LUT
  const equalized = gray.clone();
  for (let i = 0; i < equalized.data.length; i++) {
    equalized.data[i] = lut[gray.data[i]];
  }

  return equalized;
}
