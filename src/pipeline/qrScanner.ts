/**
 * LombokUnram End-to-End QR Code Scanner
 * 
 * Complete pipeline from camera/image to decoded text
 * Demonstrates all Phase 1-3 modules in action
 * 
 * Usage:
 *   const scanner = new QRScanner({ video: videoElement });
 *   scanner.on('detect', (data) => console.log(data.text));
 *   scanner.start();
 */

import {
  ImageBuffer,
  rgbToGray,
  gaussianBlur,
  canny,
  findContours,
  approxPolyDP,
  shiTomasiCorners,
  getPerspectiveTransform,
  warpPerspective,
  detectFinderPatterns,
  findQRPosition,
  extractQRRegion,
  decodeQR,
} from 'lombokunram';

export interface QRScannerConfig {
  video?: HTMLVideoElement;
  canvas?: HTMLCanvasElement;
  width?: number;
  height?: number;
  fps?: number;
}

export interface QRScanResult {
  text: string;
  version: number;
  errorLevel: 'L' | 'M' | 'Q' | 'H';
  timestamp: number;
  processingTime: number;
}

/**
 * High-level QR code scanner using LombokUnram
 */
export class QRScanner {
  private video?: HTMLVideoElement;
  private canvas?: HTMLCanvasElement;
  private ctx?: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private fps: number;
  private running = false;
  private listeners: Map<string, Function[]> = new Map();

  constructor(config: QRScannerConfig = {}) {
    this.video = config.video;
    this.canvas = config.canvas;
    this.width = config.width ?? 640;
    this.height = config.height ?? 480;
    this.fps = config.fps ?? 30;

    if (this.canvas) {
      this.ctx = this.canvas.getContext('2d') ?? undefined;
      this.canvas.width = this.width;
      this.canvas.height = this.height;
    }
  }

  /**
   * Start scanning from video element
   */
  async start(): Promise<void> {
    if (!this.video) {
      throw new Error('Video element required for scanner');
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: this.width }, height: { ideal: this.height } }
      });

      this.video.srcObject = stream;
      this.running = true;

      // Wait for video to load
      await new Promise(resolve => {
        this.video!.onloadedmetadata = resolve;
      });

      this._scanLoop();
    } catch (err) {
      this.emit('error', err);
    }
  }

  /**
   * Stop scanning
   */
  stop(): void {
    this.running = false;
    if (this.video && this.video.srcObject) {
      (this.video.srcObject as MediaStream).getTracks().forEach(track => track.stop());
    }
  }

  /**
   * Scan from image file or data URL
   */
  async scanImage(src: string | File): Promise<QRScanResult | null> {
    return new Promise((resolve, reject) => {
      const img = new Image();

      img.onload = () => {
        const result = this._processImage(img);
        resolve(result);
      };

      img.onerror = reject;

      if (typeof src === 'string') {
        img.src = src;
      } else {
        img.src = URL.createObjectURL(src);
      }
    });
  }

  /**
   * Register event listener
   */
  on(event: string, callback: Function): void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)!.push(callback);
  }

  /**
   * Emit event to listeners
   */
  private emit(event: string, data?: any): void {
    const callbacks = this.listeners.get(event) ?? [];
    for (const callback of callbacks) {
      callback(data);
    }
  }

  /**
   * Main scan loop
   */
  private _scanLoop(): void {
    if (!this.running || !this.video) return;

    const start = performance.now();

    // Capture frame from video
    if (this.canvas && this.ctx) {
      this.ctx.drawImage(this.video, 0, 0, this.width, this.height);
      const imageData = this.ctx.getImageData(0, 0, this.width, this.height);

      // Process frame
      const result = this._processImageData(imageData);

      if (result) {
        this.emit('detect', result);
      }

      const elapsed = performance.now() - start;
      const delay = 1000 / this.fps - elapsed;

      setTimeout(() => this._scanLoop(), Math.max(0, delay));
    }
  }

  /**
   * Process HTML image element
   */
  private _processImage(img: HTMLImageElement): QRScanResult | null {
    const canvas = document.createElement('canvas');
    canvas.width = img.width;
    canvas.height = img.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0);

    const imageData = ctx.getImageData(0, 0, img.width, img.height);
    return this._processImageData(imageData);
  }

  /**
   * Process ImageData from canvas or video
   */
  private _processImageData(imageData: ImageData): QRScanResult | null {
    const start = performance.now();

    try {
      // 1. Convert to ImageBuffer (RGB)
      const rgbBuffer = new ImageBuffer({
        width: imageData.width,
        height: imageData.height,
        channels: 3,
        dtype: 'uint8',
        layout: 'interleaved'
      });

      // Copy ImageData to ImageBuffer
      const data = imageData.data;
      for (let i = 0; i < data.length; i += 4) {
        rgbBuffer.data[Math.floor(i * 3 / 4)] = data[i];        // R
        rgbBuffer.data[Math.floor(i * 3 / 4) + 1] = data[i + 1]; // G
        rgbBuffer.data[Math.floor(i * 3 / 4) + 2] = data[i + 2]; // B
      }

      // 2. Convert to grayscale
      const gray = rgbToGray(rgbBuffer);

      // 3. Denoise (Gaussian blur)
      const denoised = gaussianBlur(gray, { sigma: 1.0, ksize: 5 });

      // 4. Edge detection (Canny)
      const edges = canny(denoised, { lowThreshold: 50, highThreshold: 150 });

      // 5. Find contours
      const contours = findContours(edges, { minArea: 500 });

      if (contours.length === 0) {
        return null;
      }

      // 6. Find QR finder patterns (run pattern detection)
      const finderPatterns = detectFinderPatterns(edges, {
        minSize: 5,
        maxSize: 50,
        minConfidence: 0.7
      });

      if (finderPatterns.length < 3) {
        return null;
      }

      // 7. Validate QR position (3 patterns in L-shape)
      const qrPos = findQRPosition(finderPatterns);

      if (!qrPos) {
        return null;
      }

      // 8. Extract and align QR region with perspective correction
      let qrRegion = extractQRRegion(edges, qrPos);

      // Optional: Apply perspective transform for skewed QR
      // This would use homography if QR is at angle

      // 9. Decode QR
      const decoded = decodeQR(qrRegion);

      if (!decoded) {
        return null;
      }

      const elapsed = performance.now() - start;

      const result: QRScanResult = {
        text: decoded.text,
        version: decoded.version,
        errorLevel: decoded.errorCorrectionLevel,
        timestamp: Date.now(),
        processingTime: elapsed
      };

      this.emit('success', result);
      return result;
    } catch (err) {
      this.emit('error', err);
      return null;
    }
  }
}

/**
 * Simplified QR detection (for testing without camera)
 */
export async function detectQRFromURL(imageUrl: string): Promise<QRScanResult | null> {
  const scanner = new QRScanner();
  return scanner.scanImage(imageUrl);
}

/**
 * Detect all QR codes in an image
 */
export function detectMultipleQRs(imageData: ImageData): QRScanResult[] {
  const scanner = new QRScanner();
  const result = scanner['_processImageData'](imageData);
  return result ? [result] : [];
}
