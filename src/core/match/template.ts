/**
 * Template Matching - NCC (Normalized Cross Correlation)
 * Find template patterns at any scale/position
 */

import { ImageBuffer } from '../image/ImageBuffer';

export interface TemplateMatch {
  x: number;
  y: number;
  score: number; // 0-1 (higher = better match)
}

/**
 * Find template in image using NCC
 */
export function matchTemplate(
  image: ImageBuffer,
  template: ImageBuffer,
  threshold: number = 0.7
): TemplateMatch[] {
  if (image.channels !== template.channels) {
    throw new Error('Image and template must have same channels');
  }

  const matches: TemplateMatch[] = [];

  for (let y = 0; y <= image.height - template.height; y++) {
    for (let x = 0; x <= image.width - template.width; x++) {
      const score = _computeNCC(image, template, x, y);

      if (score >= threshold) {
        matches.push({ x, y, score });
      }
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return matches;
}

/**
 * Multi-scale template matching
 */
export function matchTemplateMultiScale(
  image: ImageBuffer,
  template: ImageBuffer,
  scales: number[] = [0.5, 0.75, 1.0, 1.5, 2.0],
  threshold: number = 0.7
): Array<TemplateMatch & { scale: number }> {
  const allMatches: Array<TemplateMatch & { scale: number }> = [];

  for (const scale of scales) {
    if (scale < 0.1 || scale > 4.0) continue;

    const scaledTemplate = _scaleImage(template, scale);
    const matches = matchTemplate(image, scaledTemplate, threshold);

    for (const match of matches) {
      allMatches.push({ ...match, scale });
    }
  }

  allMatches.sort((a, b) => b.score - a.score);
  return allMatches;
}

// Private helpers

function _computeNCC(
  image: ImageBuffer,
  template: ImageBuffer,
  startX: number,
  startY: number
): number {
  let imageMean = 0, templateMean = 0;
  let count = 0;

  // Compute means
  for (let y = 0; y < template.height; y++) {
    for (let x = 0; x < template.width; x++) {
      const ival = ((image.at(startX + x, startY + y) as number) ?? 0);
      const tval = ((template.at(x, y) as number) ?? 0);
      imageMean += ival;
      templateMean += tval;
      count++;
    }
  }

  imageMean /= count;
  templateMean /= count;

  // Compute correlation
  let correlation = 0;
  let imageStd = 0, templateStd = 0;

  for (let y = 0; y < template.height; y++) {
    for (let x = 0; x < template.width; x++) {
      const ival = ((image.at(startX + x, startY + y) as number) ?? 0) - imageMean;
      const tval = ((template.at(x, y) as number) ?? 0) - templateMean;

      correlation += ival * tval;
      imageStd += ival * ival;
      templateStd += tval * tval;
    }
  }

  const denom = Math.sqrt(imageStd * templateStd);
  if (denom < 1e-10) return 0;

  return correlation / denom;
}

function _scaleImage(image: ImageBuffer, scale: number): ImageBuffer {
  const newWidth = Math.round(image.width * scale);
  const newHeight = Math.round(image.height * scale);

  const scaled = new ImageBuffer({
    width: newWidth,
    height: newHeight,
    channels: image.channels,
    dtype: image.dtype
  });

  for (let y = 0; y < newHeight; y++) {
    for (let x = 0; x < newWidth; x++) {
      const srcX = (x / scale);
      const srcY = (y / scale);

      // Bilinear interpolation
      const x0 = Math.floor(srcX), y0 = Math.floor(srcY);
      const fx = srcX - x0, fy = srcY - y0;

      if (x0 >= 0 && x0 < image.width - 1 && y0 >= 0 && y0 < image.height - 1) {
        const v00 = ((image.at(x0, y0) as number) ?? 0);
        const v10 = ((image.at(x0 + 1, y0) as number) ?? 0);
        const v01 = ((image.at(x0, y0 + 1) as number) ?? 0);
        const v11 = ((image.at(x0 + 1, y0 + 1) as number) ?? 0);

        const value = (1 - fx) * (1 - fy) * v00 +
                      fx * (1 - fy) * v10 +
                      (1 - fx) * fy * v01 +
                      fx * fy * v11;

        scaled.set(x, y, Math.round(value));
      }
    }
  }

  return scaled;
}
