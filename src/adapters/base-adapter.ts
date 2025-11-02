import { Annotation } from '../types';

export interface ModelAdapter {
  /**
   * Generate annotations from image and context
   */
  generateAnnotations(
    imageBuffer: Buffer,
    context: {
      trackingData: string[];
      specialInstructions?: string;
    }
  ): Promise<Annotation[]>;
}

export interface ModelResponse {
  annotations: Annotation[];
}

