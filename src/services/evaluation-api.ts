import fs from 'fs/promises';
import path from 'path';
import { EvaluationService } from './evaluation-service';
import { AnnotationFeedback, MissingAnnotation } from '../types/evaluation';

/**
 * Simple API handler for saving evaluation data from HTML forms
 * This can be used with a local HTTP server or integrated into a web service
 */
export interface SaveEvaluationRequest {
  testCaseId: string;
  modelId: string;
  runId: string;
  feedback: AnnotationFeedback[];
  missingAnnotations: MissingAnnotation[];
  overallRating?: number;
  overallComment?: string;
}

export class EvaluationAPI {
  private evaluationService: EvaluationService;

  constructor(evaluationsDir?: string) {
    this.evaluationService = new EvaluationService({ evaluationsDir });
  }

  /**
   * Save evaluation data from HTML form submission
   */
  async saveEvaluation(data: SaveEvaluationRequest): Promise<{ success: boolean; message?: string }> {
    try {
      await this.evaluationService.updateEvaluation(
        data.testCaseId,
        data.modelId,
        data.runId,
        {
          feedback: data.feedback,
          missingAnnotations: data.missingAnnotations,
          overallRating: data.overallRating,
          overallComment: data.overallComment,
          status: 'completed',
        }
      );

      return { success: true, message: 'Evaluation saved successfully' };
    } catch (error) {
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Create a simple HTTP server endpoint handler (for Express/Next.js integration)
   */
  createEndpointHandler() {
    return async (req: any, res: any) => {
      if (req.method !== 'POST') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
      }

      try {
        const result = await this.saveEvaluation(req.body);
        if (result.success) {
          res.status(200).json(result);
        } else {
          res.status(400).json(result);
        }
      } catch (error) {
        res.status(500).json({
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    };
  }

  /**
   * Save evaluation data from a JSON file (for offline evaluation)
   */
  async saveEvaluationFromFile(filePath: string): Promise<void> {
    const content = await fs.readFile(filePath, 'utf-8');
    const data = JSON.parse(content) as SaveEvaluationRequest;
    await this.saveEvaluation(data);
  }
}

