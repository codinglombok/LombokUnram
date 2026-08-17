/**
 * LombokUnram v0.3.0
 * TypeScript Computer Vision Library
 * 
 * Pure JavaScript, zero dependencies, production-ready
 * Licensed: Apache 2.0
 */

// Core: Image
export {
  ImageBuffer,
} from './core/image/ImageBuffer';

// Core: Color
export {
  rgbToGray,
  rgbToHsv,
  hsvToRgb,
  rgbToLab,
  labToRgb,
  equalizeHistogram,
} from './core/color/colorspace';

// Core: Filter
export {
  gaussianBlur,
  sobel,
  canny,
} from './core/filter/gaussian';

// Core: Feature
export {
  findContours,
  approxPolyDP,
  convexHull,
  contourArea,
  contourPerimeter,
} from './core/feature/contours';

export {
  harrisCorners,
  shiTomasiCorners,
  fastCorners,
  getTopCorners,
  filterCornersByDistance,
} from './core/feature/corners';

export {
  houghLines,
  houghCircles,
  probabilisticHoughLines,
} from './core/feature/hough';

// Core: Analyze
export {
  detectBlobs,
  mergeBlobs,
  getBlobAtPoint,
  filterBlobsByShape,
} from './core/analyze/blobDetector';

// Core: Geometry
export {
  getPerspectiveTransform,
  warpPerspective,
  transformPoint,
  getPerspectiveTransformBBox,
  composeHomography,
  homographyNorm,
} from './core/geometry/homography';

export {
  detectFinderPatterns,
  findQRPosition,
  extractQRRegion,
  getQRModule,
} from './core/geometry/qrFinder';

// Core: Decode
export {
  decodeQR,
  detectQRVersion,
  validateQRChecksum,
} from './core/decode/qrDecoder';

// Core: Match
export {
  detectORB,
  matchORB,
  matchTemplate,
  matchTemplateMultiScale,
} from './core/match/index';

// Core: Motion
export {
  computeOpticalFlowLK,
  trackPoints,
  visualizeOpticalFlow,
} from './core/motion/opticalFlow';

// Pipeline
export {
  QRScanner,
  detectQRFromURL,
  detectMultipleQRs,
} from './pipeline/qrScanner';

export {
  pipe,
  fromImage,
  fromURL,
  fromCanvas,
  toGrayscale,
  filter,
  map,
  flatMap,
  toCanvas,
  toJSON,
  tap,
  delay,
  compose,
} from './pipeline/composable';

// Types
export type { ImageBufferOptions, ImageBufferDtype, ImageBufferLayout } from './core/image/ImageBuffer';
export type { Contour, ContourProperties } from './core/feature/contours';
export type { Corner, CornerOptions } from './core/feature/corners';
export type { HoughLine, HoughCircle } from './core/feature/hough';
export type { Blob, SimpleBlobDetectorOptions } from './core/analyze/blobDetector';
export type { ORBFeature, ORBMatch, ORBOptions } from './core/match/index';
export type { TemplateMatch } from './core/match/index';
export type { OpticalFlowPoint, OpticalFlowOptions } from './core/motion/opticalFlow';
export type { QRScanResult } from './pipeline/qrScanner';

// Version
export const VERSION = '0.3.0';
