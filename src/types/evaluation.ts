import { Annotation, Coordinates } from './test-case';

export type AnnotationRating = 'correct' | 'incorrect' | 'missing' | 'unnecessary';

export interface AnnotationCorrection {
  originalAnnotation: Annotation;
  correctedAnnotation?: Annotation;
  reason?: string;
}

export interface AnnotationFeedback {
  annotationId: string;
  rating: AnnotationRating;
  correction?: AnnotationCorrection;
  comment?: string;
  reviewedAt: number;
  reviewedBy?: string;
}

export interface MissingAnnotation {
  coordinates: Coordinates;
  eventName: string;
  properties: Record<string, string | number | boolean>;
  reason?: string;
  suggestedBy?: string;
  suggestedAt: number;
}

export interface ModelEvaluation {
  testCaseId: string;
  testCaseName: string;
  modelName: string;
  modelId: string;
  runId: string;
  runTimestamp: number;
  annotations: Annotation[];
  feedback: AnnotationFeedback[];
  missingAnnotations: MissingAnnotation[];
  overallRating?: number; // 1-5 scale
  overallComment?: string;
  evaluatedAt: number;
  evaluatedBy?: string;
  status: 'pending' | 'in-progress' | 'completed';
}

export interface EvaluationSummary {
  testCaseId: string;
  testCaseName: string;
  evaluations: ModelEvaluation[];
  aggregateMetrics: {
    totalAnnotations: number;
    correctAnnotations: number;
    incorrectAnnotations: number;
    missingAnnotations: number;
    unnecessaryAnnotations: number;
    averageRating: number;
  };
  generatedAt: number;
}

