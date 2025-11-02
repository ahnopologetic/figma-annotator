export interface Coordinates {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Annotation {
  coordinates: Coordinates;
  eventName: string;
  properties: Record<string, string | number | boolean>;
  elementId?: string;
}

export interface TestContext {
  trackingData: string[]; // Data names we want to track (e.g., ["button_click", "form_submit"])
  specialInstructions?: string; // Additional context or requirements
}

export interface EvaluationConfig {
  enabled?: boolean;
  requireRating?: boolean;
  allowCorrections?: boolean;
  allowMissingAnnotations?: boolean;
  saveAutomatically?: boolean;
}

export interface TestCase {
  name: string;
  description?: string;
  figmaFileUrl: string; // Figma file URL or file ID
  context: TestContext;
  expected?: {
    minAnnotations?: number;
    maxAnnotations?: number;
    requiredEventNames?: string[];
    requiredProperties?: string[];
  };
  evaluation?: EvaluationConfig;
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

