/**
 * ImageBuffer — Core data structure for image processing
 * Represents a single-channel or multi-channel image in memory
 * 
 * Design:
 * - Uint8Array for 8-bit images (0-255)
 * - Float32Array for floating-point images (algorithms)
 * - Layout: row-major (planar for multi-channel is optional, interleaved also supported)
 * - Default: 8-bit unsigned (matches typical image formats: PNG, JPEG)
 */

export type ImageDataType = 'uint8' | 'uint16' | 'uint32' | 'float32' | 'float64';

export interface ImageBufferConfig {
  width: number;
  height: number;
  channels?: number; // default 1 (grayscale)
  dtype?: ImageDataType; // default 'uint8'
  layout?: 'planar' | 'interleaved'; // default 'planar'
}

export class ImageBuffer {
  readonly width: number;
  readonly height: number;
  readonly channels: number;
  readonly dtype: ImageDataType;
  readonly layout: 'planar' | 'interleaved';
  readonly data: Uint8Array | Uint16Array | Uint32Array | Float32Array | Float64Array;
  readonly stride: number; // bytes per row (usually width * channels for interleaved, width for planar)

  /**
   * Create a new ImageBuffer
   */
  constructor(config: ImageBufferConfig, data?: ArrayBuffer | ArrayBufferLike) {
    this.width = config.width;
    this.height = config.height;
    this.channels = config.channels ?? 1;
    this.dtype = config.dtype ?? 'uint8';
    this.layout = config.layout ?? 'planar';

    if (this.width <= 0 || this.height <= 0 || this.channels <= 0) {
      throw new Error(`Invalid image dimensions: ${this.width}x${this.height}x${this.channels}`);
    }

    const totalPixels =
      this.layout === 'planar'
        ? this.width * this.height * this.channels
        : this.width * this.height * this.channels;

    // Determine data type and create typed array
    if (data) {
      this.data = this._createTypedArray(data);
      if (this.data.length !== totalPixels) {
        throw new Error(
          `Data size mismatch: expected ${totalPixels} elements, got ${this.data.length}`
        );
      }
    } else {
      this.data = this._allocate(totalPixels);
    }

    // Calculate stride
    if (this.layout === 'planar') {
      this.stride = this.width * this._bytesPerElement();
    } else {
      this.stride = this.width * this.channels * this._bytesPerElement();
    }
  }

  /**
   * Get pixel value at (x, y)
   * For multi-channel: returns array of values, one per channel
   */
  at(x: number, y: number): number | number[] {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
      throw new Error(`Pixel out of bounds: (${x}, ${y}) for ${this.width}x${this.height}`);
    }

    if (this.channels === 1) {
      return this.data[y * this.width + x];
    }

    // Multi-channel
    const values: number[] = [];
    if (this.layout === 'planar') {
      const planeSize = this.width * this.height;
      const idx = y * this.width + x;
      for (let c = 0; c < this.channels; c++) {
        values.push(this.data[c * planeSize + idx]);
      }
    } else {
      // interleaved
      const idx = (y * this.width + x) * this.channels;
      for (let c = 0; c < this.channels; c++) {
        values.push(this.data[idx + c]);
      }
    }
    return values;
  }

  /**
   * Set pixel value at (x, y)
   */
  set(x: number, y: number, value: number | number[]): void {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) {
      throw new Error(`Pixel out of bounds: (${x}, ${y}) for ${this.width}x${this.height}`);
    }

    const values = Array.isArray(value) ? value : [value];
    if (values.length !== this.channels) {
      throw new Error(
        `Value mismatch: expected ${this.channels} channels, got ${values.length}`
      );
    }

    if (this.layout === 'planar') {
      const planeSize = this.width * this.height;
      const idx = y * this.width + x;
      for (let c = 0; c < this.channels; c++) {
        this.data[c * planeSize + idx] = values[c];
      }
    } else {
      // interleaved
      const idx = (y * this.width + x) * this.channels;
      for (let c = 0; c < this.channels; c++) {
        this.data[idx + c] = values[c];
      }
    }
  }

  /**
   * Get raw data pointer for a specific row
   * Useful for fast iteration
   */
  getRowPtr(y: number): number {
    if (y < 0 || y >= this.height) {
      throw new Error(`Row out of bounds: ${y} for height ${this.height}`);
    }
    return y * this.stride;
  }

  /**
   * Get a sub-image (crop)
   */
  crop(x: number, y: number, width: number, height: number): ImageBuffer {
    if (x < 0 || y < 0 || x + width > this.width || y + height > this.height) {
      throw new Error(`Crop region out of bounds`);
    }

    const cropped = new ImageBuffer({
      width,
      height,
      channels: this.channels,
      dtype: this.dtype,
      layout: this.layout,
    });

    // Copy data
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const srcVal = this.at(x + col, y + row);
        cropped.set(col, row, srcVal);
      }
    }

    return cropped;
  }

  /**
   * Create a copy of this buffer
   */
  clone(): ImageBuffer {
    const cloned = new ImageBuffer(
      {
        width: this.width,
        height: this.height,
        channels: this.channels,
        dtype: this.dtype,
        layout: this.layout,
      },
      this.data.buffer.slice(0)
    );
    return cloned;
  }

  /**
   * Get image statistics (min, max, mean)
   */
  stats(): { min: number; max: number; mean: number } {
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;

    for (let i = 0; i < this.data.length; i++) {
      const val = this.data[i];
      min = Math.min(min, val);
      max = Math.max(max, val);
      sum += val;
    }

    return {
      min,
      max,
      mean: sum / this.data.length,
    };
  }

  // Private helpers

  private _bytesPerElement(): number {
    switch (this.dtype) {
      case 'uint8':
        return 1;
      case 'uint16':
        return 2;
      case 'uint32':
        return 4;
      case 'float32':
        return 4;
      case 'float64':
        return 8;
    }
  }

  private _allocate(size: number): Uint8Array | Uint16Array | Uint32Array | Float32Array | Float64Array {
    switch (this.dtype) {
      case 'uint8':
        return new Uint8Array(size);
      case 'uint16':
        return new Uint16Array(size);
      case 'uint32':
        return new Uint32Array(size);
      case 'float32':
        return new Float32Array(size);
      case 'float64':
        return new Float64Array(size);
    }
  }

  private _createTypedArray(
    buffer: ArrayBuffer | ArrayBufferLike
  ): Uint8Array | Uint16Array | Uint32Array | Float32Array | Float64Array {
    switch (this.dtype) {
      case 'uint8':
        return new Uint8Array(buffer);
      case 'uint16':
        return new Uint16Array(buffer);
      case 'uint32':
        return new Uint32Array(buffer);
      case 'float32':
        return new Float32Array(buffer);
      case 'float64':
        return new Float64Array(buffer);
    }
  }
}
