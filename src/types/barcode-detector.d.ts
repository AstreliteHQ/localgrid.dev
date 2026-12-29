export {}

// Shape Detection API's BarcodeDetector, not in TS's DOM lib yet.
// https://developer.mozilla.org/en-US/docs/Web/API/BarcodeDetector
declare global {
  interface DetectedBarcode {
    rawValue: string
    format: string
    boundingBox: DOMRectReadOnly
    cornerPoints: { x: number; y: number }[]
  }

  interface BarcodeDetector {
    detect(source: ImageBitmapSource): Promise<DetectedBarcode[]>
  }

  interface BarcodeDetectorConstructor {
    new (options?: { formats?: string[] }): BarcodeDetector
    getSupportedFormats(): Promise<string[]>
  }

  interface Window {
    BarcodeDetector?: BarcodeDetectorConstructor
  }
}
