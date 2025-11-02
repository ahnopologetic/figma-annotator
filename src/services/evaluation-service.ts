import fs from 'fs/promises';
import path from 'path';
import { ModelEvaluation, EvaluationSummary, AnnotationFeedback, MissingAnnotation } from '../types/evaluation';
import { TestResult } from '../reporting/reporter';
import { Annotation } from '../types';

export interface EvaluationServiceOptions {
  evaluationsDir?: string;
}

export class EvaluationService {
  private evaluationsDir: string;

  constructor(options: EvaluationServiceOptions = {}) {
    this.evaluationsDir = options.evaluationsDir || path.join(process.cwd(), 'evaluations');
  }

  /**
   * Initialize evaluation directory structure
   */
  async initialize(): Promise<void> {
    await fs.mkdir(this.evaluationsDir, { recursive: true });
    await fs.mkdir(path.join(this.evaluationsDir, 'raw'), { recursive: true });
    await fs.mkdir(path.join(this.evaluationsDir, 'summaries'), { recursive: true });
  }

  /**
   * Create a new evaluation record from test results
   */
  async createEvaluation(
    testCaseId: string,
    testCaseName: string,
    modelName: string,
    modelId: string,
    runId: string,
    runTimestamp: number,
    annotations: Annotation[]
  ): Promise<ModelEvaluation> {
    const evaluation: ModelEvaluation = {
      testCaseId,
      testCaseName,
      modelName,
      modelId,
      runId,
      runTimestamp,
      annotations,
      feedback: [],
      missingAnnotations: [],
      evaluatedAt: Date.now(),
      status: 'pending',
    };

    await this.saveEvaluation(evaluation);
    return evaluation;
  }

  /**
   * Save evaluation to disk
   */
  async saveEvaluation(evaluation: ModelEvaluation): Promise<string> {
    await this.initialize();
    
    const filename = `${evaluation.testCaseId}_${evaluation.modelId}_${evaluation.runId}.json`;
    const filepath = path.join(this.evaluationsDir, 'raw', filename);
    
    await fs.writeFile(filepath, JSON.stringify(evaluation, null, 2), 'utf-8');
    return filepath;
  }

  /**
   * Load evaluation by ID
   */
  async loadEvaluation(
    testCaseId: string,
    modelId: string,
    runId: string
  ): Promise<ModelEvaluation | null> {
    const filename = `${testCaseId}_${modelId}_${runId}.json`;
    const filepath = path.join(this.evaluationsDir, 'raw', filename);

    try {
      const content = await fs.readFile(filepath, 'utf-8');
      return JSON.parse(content) as ModelEvaluation;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return null;
      }
      throw error;
    }
  }

  /**
   * Update evaluation with feedback
   */
  async updateEvaluation(
    testCaseId: string,
    modelId: string,
    runId: string,
    updates: {
      feedback?: AnnotationFeedback[];
      missingAnnotations?: MissingAnnotation[];
      overallRating?: number;
      overallComment?: string;
      status?: ModelEvaluation['status'];
      evaluatedBy?: string;
    }
  ): Promise<ModelEvaluation> {
    const evaluation = await this.loadEvaluation(testCaseId, modelId, runId);
    if (!evaluation) {
      throw new Error(`Evaluation not found: ${testCaseId}_${modelId}_${runId}`);
    }

    if (updates.feedback !== undefined) {
      evaluation.feedback = updates.feedback;
    }
    if (updates.missingAnnotations !== undefined) {
      evaluation.missingAnnotations = updates.missingAnnotations;
    }
    if (updates.overallRating !== undefined) {
      evaluation.overallRating = updates.overallRating;
    }
    if (updates.overallComment !== undefined) {
      evaluation.overallComment = updates.overallComment;
    }
    if (updates.status !== undefined) {
      evaluation.status = updates.status;
    }
    if (updates.evaluatedBy !== undefined) {
      evaluation.evaluatedBy = updates.evaluatedBy;
    }

    evaluation.evaluatedAt = Date.now();
    await this.saveEvaluation(evaluation);
    return evaluation;
  }

  /**
   * Save feedback from HTML form submission
   */
  async saveFeedback(
    testCaseId: string,
    modelId: string,
    runId: string,
    feedback: AnnotationFeedback[]
  ): Promise<void> {
    await this.updateEvaluation(testCaseId, modelId, runId, { feedback });
  }

  /**
   * Generate evaluation summary for a test case
   */
  async generateSummary(testCaseId: string): Promise<EvaluationSummary | null> {
    await this.initialize();
    
    const evaluations = await this.listEvaluationsForTestCase(testCaseId);
    if (evaluations.length === 0) {
      return null;
    }

    const testCaseName = evaluations[0].testCaseName;
    let totalAnnotations = 0;
    let correctAnnotations = 0;
    let incorrectAnnotations = 0;
    let missingAnnotations = 0;
    let unnecessaryAnnotations = 0;
    let totalRating = 0;
    let ratedCount = 0;

    for (const eval_ of evaluations) {
      totalAnnotations += eval_.annotations.length;
      missingAnnotations += eval_.missingAnnotations.length;

      for (const fb of eval_.feedback) {
        switch (fb.rating) {
          case 'correct':
            correctAnnotations++;
            break;
          case 'incorrect':
            incorrectAnnotations++;
            break;
          case 'unnecessary':
            unnecessaryAnnotations++;
            break;
        }
      }

      if (eval_.overallRating) {
        totalRating += eval_.overallRating;
        ratedCount++;
      }
    }

    const summary: EvaluationSummary = {
      testCaseId,
      testCaseName,
      evaluations,
      aggregateMetrics: {
        totalAnnotations,
        correctAnnotations,
        incorrectAnnotations,
        missingAnnotations,
        unnecessaryAnnotations,
        averageRating: ratedCount > 0 ? totalRating / ratedCount : 0,
      },
      generatedAt: Date.now(),
    };

    // Save summary
    const summaryPath = path.join(
      this.evaluationsDir,
      'summaries',
      `${testCaseId}_summary.json`
    );
    await fs.writeFile(summaryPath, JSON.stringify(summary, null, 2), 'utf-8');

    return summary;
  }

  /**
   * List all evaluations for a test case
   */
  async listEvaluationsForTestCase(testCaseId: string): Promise<ModelEvaluation[]> {
    await this.initialize();
    
    const dir = path.join(this.evaluationsDir, 'raw');
    const files = await fs.readdir(dir);
    
    const evaluations: ModelEvaluation[] = [];
    for (const file of files) {
      if (file.startsWith(testCaseId + '_') && file.endsWith('.json')) {
        try {
          const content = await fs.readFile(path.join(dir, file), 'utf-8');
          const evaluation = JSON.parse(content) as ModelEvaluation;
          evaluations.push(evaluation);
        } catch (error) {
          console.warn(`Failed to load evaluation file ${file}:`, error);
        }
      }
    }

    return evaluations.sort((a, b) => b.runTimestamp - a.runTimestamp);
  }

  /**
   * Get all evaluations across all test cases
   */
  async getAllEvaluations(): Promise<ModelEvaluation[]> {
    await this.initialize();
    
    const dir = path.join(this.evaluationsDir, 'raw');
    const files = await fs.readdir(dir);
    
    const evaluations: ModelEvaluation[] = [];
    for (const file of files) {
      if (file.endsWith('.json')) {
        try {
          const content = await fs.readFile(path.join(dir, file), 'utf-8');
          const evaluation = JSON.parse(content) as ModelEvaluation;
          evaluations.push(evaluation);
        } catch (error) {
          console.warn(`Failed to load evaluation file ${file}:`, error);
        }
      }
    }

    return evaluations;
  }
}

