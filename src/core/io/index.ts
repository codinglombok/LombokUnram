// Re-export ImageBuffer from image module for convenience
export { ImageBuffer } from '../image/ImageBuffer';
export type { ImageBufferConfig, ImageDataType } from '../image/ImageBuffer';

// PNG utilities (Note: PNGReader is experimental, deflate not yet implemented)
export { PNGReader } from './pngReader';
