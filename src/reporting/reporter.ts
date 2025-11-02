import fs from 'fs/promises';
import path from 'path';
import { TestCase } from '../types';

export interface TestResult {
  modelName: string;
  modelId: string;
  success: boolean;
  startTime: number;
  endTime: number;
  duration: number;
  annotations?: number;
  errors?: string[];
  outputPath?: string;
  validationErrors?: string[];
}

export interface TestReport {
  testCase: {
    name: string;
    description?: string;
    figmaFileUrl: string;
  };
  results: TestResult[];
  summary: {
    totalModels: number;
    successful: number;
    failed: number;
    totalDuration: number;
  };
  generatedAt: string;
}

export class Reporter {
  async generateReport(
    testCase: TestCase,
    results: TestResult[],
    outputPath: string
  ): Promise<string> {
    const summary = {
      totalModels: results.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      totalDuration: results.reduce((sum, r) => sum + r.duration, 0),
    };

    const report: TestReport = {
      testCase: {
        name: testCase.name,
        description: testCase.description,
        figmaFileUrl: testCase.figmaFileUrl,
      },
      results,
      summary,
      generatedAt: new Date().toISOString(),
    };

    const json = JSON.stringify(report, null, 2);

    // Ensure output directory exists
    const dir = path.dirname(outputPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(outputPath, json, 'utf-8');

    return outputPath;
  }

  printSummary(report: TestReport): void {
    console.log('\n' + '='.repeat(60));
    console.log(`Test Case: ${report.testCase.name}`);
    if (report.testCase.description) {
      console.log(`Description: ${report.testCase.description}`);
    }
    console.log(`Figma File: ${report.testCase.figmaFileUrl}`);
    console.log('='.repeat(60));

    console.log(`\nSummary:`);
    console.log(`  Total Models: ${report.summary.totalModels}`);
    console.log(`  Successful: ${report.summary.successful}`);
    console.log(`  Failed: ${report.summary.failed}`);
    console.log(`  Total Duration: ${report.summary.totalDuration.toFixed(2)}ms`);

    console.log(`\nResults:`);
    report.results.forEach(result => {
      const status = result.success ? '✓' : '✗';
      const duration = `${result.duration.toFixed(2)}ms`;
      const annotations = result.annotations !== undefined ? ` (${result.annotations} annotations)` : '';
      console.log(`  ${status} ${result.modelName} - ${duration}${annotations}`);
      
      if (!result.success && result.errors && result.errors.length > 0) {
        result.errors.forEach(error => {
          console.log(`    Error: ${error}`);
        });
      }
      
      if (result.validationErrors && result.validationErrors.length > 0) {
        result.validationErrors.forEach(error => {
          console.log(`    Validation: ${error}`);
        });
      }

      if (result.outputPath) {
        console.log(`    Output: ${result.outputPath}`);
      }
    });

    console.log('\n' + '='.repeat(60));
  }
}

