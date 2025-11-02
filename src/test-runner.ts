import { TestCase, Annotation } from './types';
import { ModelConfig } from './config/models';
import { createModelAdapter } from './adapters';
import { FigmaExportService } from './services/figma-export';
import { AnnotationGenerator } from './services/annotation-generator';
import { HTMLGenerator } from './output/html-generator';
import { EvaluationHTMLGenerator } from './output/evaluation-html-generator';
import { ImageOverlayGenerator } from './output/image-overlay-generator';
import { Reporter, TestResult } from './reporting/reporter';
import { EvaluationService } from './services/evaluation-service';
import { ImageSplitterService, ScreenRegion } from './services/image-splitter';
import path from 'path';
import fs from 'fs/promises';
import crypto from 'crypto';
import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenerativeAI } from '@google/generative-ai';

export interface TestRunnerOptions {
  models: ModelConfig[];
  outputDir?: string;
  outputFormat?: 'html' | 'image' | 'both';
  dryRun?: boolean;
  enableEvaluation?: boolean;
  evaluationsDir?: string;
}

export class TestRunner {
  private options: Required<Omit<TestRunnerOptions, 'enableEvaluation'>> & { enableEvaluation: boolean; evaluationsDir?: string };
  private evaluationService?: EvaluationService;

  constructor(options: TestRunnerOptions) {
    this.options = {
      outputDir: options.outputDir || './output',
      outputFormat: options.outputFormat || 'html',
      dryRun: options.dryRun || false,
      models: options.models,
      enableEvaluation: options.enableEvaluation || false,
      evaluationsDir: options.evaluationsDir || './evaluations',
    };
    
    if (this.options.enableEvaluation) {
      this.evaluationService = new EvaluationService({
        evaluationsDir: this.options.evaluationsDir,
      });
    }
  }

  async run(testCase: TestCase): Promise<TestResult[]> {
    const results: TestResult[] = [];

    console.log(`\nRunning test case: ${testCase.name}`);
    if (testCase.description) {
      console.log(`Description: ${testCase.description}`);
    }
    console.log(`Figma File: ${testCase.figmaFileUrl}`);
    console.log(`Models to test: ${this.options.models.map(m => m.name).join(', ')}\n`);

    // Export Figma image once for all models
    console.log('Exporting Figma design as image...');
    const figmaExport = new FigmaExportService();
    let imageBuffer: Buffer;
    
    try {
      imageBuffer = await figmaExport.exportAsImage(testCase.figmaFileUrl);
      console.log(`✓ Exported image (${imageBuffer.length} bytes)\n`);
    } catch (error) {
      console.error(`✗ Failed to export Figma image: ${error instanceof Error ? error.message : 'Unknown error'}`);
      
      // Create failure result for all models due to export failure
      for (const model of this.options.models) {
        results.push({
          modelName: model.name,
          modelId: model.modelId,
          success: false,
          startTime: Date.now(),
          endTime: Date.now(),
          duration: 0,
          errors: [`Figma export failed: ${error instanceof Error ? error.message : 'Unknown error'}`],
        });
      }
      return results;
    }

    // Save exported image for reference
    const exportedImagePath = path.join(this.options.outputDir, 'exported-image.png');
    await figmaExport.saveImage(imageBuffer, exportedImagePath);

    // Run tests for each model (fail-fast approach)
    for (const modelConfig of this.options.models) {
      console.log(`\n[${modelConfig.name}] Testing...`);
      const result = await this.runModelTest(modelConfig, testCase, imageBuffer);
      results.push(result);

      if (result.success) {
        console.log(`✓ ${modelConfig.name} completed successfully`);
        if (result.annotations !== undefined) {
          console.log(`  Generated ${result.annotations} annotations`);
        }
        if (result.outputPath) {
          console.log(`  Output: ${result.outputPath}`);
        }
      } else {
        console.log(`✗ ${modelConfig.name} failed`);
        if (result.errors) {
          result.errors.forEach(error => {
            console.log(`  Error: ${error}`);
          });
        }
        // Continue to next model (fail-fast: stop on error but continue to next model)
      }
    }

    return results;
  }

  private async runModelTest(
    modelConfig: ModelConfig,
    testCase: TestCase,
    imageBuffer: Buffer
  ): Promise<TestResult> {
    const startTime = Date.now();

    try {
      // Create model adapter
      const adapter = createModelAdapter(modelConfig);
      const imageSplitter = new ImageSplitterService();

      // Detect and split screens
      console.log(`\n[${modelConfig.name}] Detecting screens...`);
      const splitResult = await imageSplitter.analyzeAndSplitScreens(
        imageBuffer,
        (buffer) => this.detectScreensWithAI(buffer, modelConfig)
      );
      
      console.log(`  Found ${splitResult.regions.length} screen(s)`);

      // Generate annotations for each screen individually
      const screenAnnotations: Annotation[][] = [];
      for (let i = 0; i < splitResult.images.length; i++) {
        console.log(`  Processing screen ${i + 1}/${splitResult.images.length}...`);
        const screenBuffer = splitResult.images[i];
        const annotations = await adapter.generateAnnotations(screenBuffer, {
          trackingData: testCase.context.trackingData,
          specialInstructions: testCase.context.specialInstructions,
        });
        screenAnnotations.push(annotations);
      }

      // Aggregate annotations from all screens
      const annotations = imageSplitter.aggregateAnnotations(
        screenAnnotations,
        splitResult.regions
      );

      // Validate annotations
      const validator = new AnnotationGenerator();
      const validationResult = validator.validateAgainstTestCase(annotations, testCase);

      if (!validationResult.isValid) {
        return {
          modelName: modelConfig.name,
          modelId: modelConfig.modelId,
          success: false,
          startTime,
          endTime: Date.now(),
          duration: Date.now() - startTime,
          annotations: annotations.length,
          validationErrors: validationResult.errors,
        };
      }

      // Generate output
      let outputPath: string | undefined;
      if (!this.options.dryRun) {
        outputPath = await this.generateOutput(
          modelConfig.name,
          testCase.name,
          imageBuffer,
          annotations,
          testCase,
          modelConfig
        );
      }

      // Create evaluation record if enabled
      if (this.options.enableEvaluation && this.evaluationService) {
        const testCaseId = this.generateTestCaseId(testCase);
        const runId = `${Date.now()}_${modelConfig.modelId}`;
        
        try {
          await this.evaluationService.createEvaluation(
            testCaseId,
            testCase.name,
            modelConfig.name,
            modelConfig.modelId,
            runId,
            Date.now(),
            annotations
          );
        } catch (error) {
          console.warn(`Failed to create evaluation record: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }

      return {
        modelName: modelConfig.name,
        modelId: modelConfig.modelId,
        success: true,
        startTime,
        endTime: Date.now(),
        duration: Date.now() - startTime,
        annotations: annotations.length,
        outputPath,
      };
    } catch (error) {
      // Fail-fast: catch error and continue to next model
      return {
        modelName: modelConfig.name,
        modelId: modelConfig.modelId,
        success: false,
        startTime,
        endTime: Date.now(),
        duration: Date.now() - startTime,
        errors: [error instanceof Error ? error.message : 'Unknown error'],
      };
    }
  }

  private async generateOutput(
    modelName: string,
    testCaseName: string,
    imageBuffer: Buffer,
    annotations: Annotation[],
    testCase: TestCase,
    modelConfig: ModelConfig
  ): Promise<string> {
    const safeModelName = modelName.replace(/[^a-zA-Z0-9]/g, '_');
    const safeTestCaseName = testCaseName.replace(/[^a-zA-Z0-9]/g, '_');
    const timestamp = Date.now();

    if (this.options.outputFormat === 'html' || this.options.outputFormat === 'both') {
      const testCaseId = this.generateTestCaseId(testCase);
      const runId = `${timestamp}_${modelConfig.modelId}`;
      
      if (this.options.enableEvaluation) {
        // Use evaluation HTML generator
        const evalHtmlGenerator = new EvaluationHTMLGenerator();
        const htmlPath = path.join(
          this.options.outputDir,
          `${safeTestCaseName}_${safeModelName}_${timestamp}.html`
        );
        await evalHtmlGenerator.generate(htmlPath, {
          title: `${testCaseName} - ${modelName}`,
          imagePath: '',
          imageBuffer,
          annotations,
          evaluationMetadata: {
            testCaseId,
            testCaseName: testCase.name,
            modelName,
            modelId: modelConfig.modelId,
            runId,
            runTimestamp: timestamp,
          },
        });
        
        if (this.options.outputFormat === 'html') {
          return htmlPath;
        }
      } else {
        // Use regular HTML generator
        const htmlGenerator = new HTMLGenerator();
        const htmlPath = path.join(
          this.options.outputDir,
          `${safeTestCaseName}_${safeModelName}_${timestamp}.html`
        );
        await htmlGenerator.generate(htmlPath, {
          title: `${testCaseName} - ${modelName}`,
          imagePath: '',
          imageBuffer,
          annotations,
        });
        
        if (this.options.outputFormat === 'html') {
          return htmlPath;
        }
      }
    }

    if (this.options.outputFormat === 'image' || this.options.outputFormat === 'both') {
      const imageGenerator = new ImageOverlayGenerator();
      const imagePath = path.join(
        this.options.outputDir,
        `${safeTestCaseName}_${safeModelName}_${timestamp}.png`
      );
      await imageGenerator.generate(imageBuffer, imagePath, {
        annotations,
      });

      return this.options.outputFormat === 'image' ? imagePath : 
        path.join(this.options.outputDir, `${safeTestCaseName}_${safeModelName}_${timestamp}.html`);
    }

    return '';
  }

  /**
   * Use AI model to detect screen regions in the image
   */
  private async detectScreensWithAI(
    imageBuffer: Buffer,
    modelConfig: ModelConfig
  ): Promise<ScreenRegion[]> {
    const base64Image = imageBuffer.toString('base64');
    const mimeType = this.detectMimeType(imageBuffer);

    const prompt = `You are analyzing a Figma design export that may contain multiple mobile app screens arranged in a grid.

CRITICAL: Identify ALL distinct screens in this image. Look for visual boundaries, different layouts, or grid sections.

Return ONLY a JSON array with this exact structure:
{
  "screens": [
    { "x": number, "y": number, "width": number, "height": number, "index": 0 },
    { "x": number, "y": number, "width": number, "height": number, "index": 1 },
    ...
  ]
}

Coordinates are pixels from top-left. If only ONE screen, return that single screen.`;

    try {
      let responseContent: string;

      if (modelConfig.provider === 'openai') {
        const client = new OpenAI({ apiKey: modelConfig.apiKey });
        const isGPT5 = modelConfig.modelId.includes('gpt-5');
        const requestOptions: any = {
          model: modelConfig.modelId,
          messages: [
            {
              role: 'user',
              content: [
                { type: 'text', text: prompt },
                {
                  type: 'image_url',
                  image_url: { url: `data:${mimeType};base64,${base64Image}` },
                },
              ],
            },
          ],
          response_format: { type: 'json_object' },
        };

        if (isGPT5) {
          requestOptions.max_completion_tokens = 1000;
        } else {
          requestOptions.max_tokens = 1000;
        }

        const response = await client.chat.completions.create(requestOptions);
        responseContent = response.choices[0]?.message?.content || '';
      } else if (modelConfig.provider === 'anthropic') {
        const client = new Anthropic({ apiKey: modelConfig.apiKey });
        const response = await client.messages.create({
          model: modelConfig.modelId,
          max_tokens: 1000,
          system: 'You must respond with valid JSON only. Do not include any explanatory text.',
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'image',
                  source: {
                    type: 'base64',
                    media_type: mimeType as 'image/png' | 'image/jpeg',
                    data: base64Image,
                  },
                },
                { type: 'text', text: prompt },
              ],
            },
          ],
        });

        const content = response.content[0];
        responseContent = content.type === 'text' ? content.text : '';
      } else if (modelConfig.provider === 'gemini') {
        const client = new GoogleGenerativeAI(modelConfig.apiKey);
        const model = client.getGenerativeModel({
          model: modelConfig.modelId,
          generationConfig: { responseMimeType: 'application/json' },
        });

        const imagePart = {
          inlineData: { data: base64Image, mimeType: mimeType },
        };

        const result = await model.generateContent([prompt, imagePart]);
        responseContent = result.response.text();
      } else {
        throw new Error(`Unsupported provider for screen detection: ${modelConfig.provider}`);
      }

      if (!responseContent) {
        throw new Error('Empty response from AI model');
      }

      // Parse the response
      const parsed = JSON.parse(responseContent);
      if (parsed.screens && Array.isArray(parsed.screens)) {
        return parsed.screens;
      }

      throw new Error('Invalid response format: missing screens array');
    } catch (error) {
      throw new Error(
        `Screen detection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private detectMimeType(buffer: Buffer): string {
    if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'image/png';
    if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
    if (buffer.slice(0, 3).toString() === 'GIF') return 'image/gif';
    return 'image/png';
  }

  private generateTestCaseId(testCase: TestCase): string {
    // Generate a deterministic ID from test case
    const hash = crypto.createHash('sha256');
    hash.update(testCase.figmaFileUrl);
    hash.update(testCase.name);
    return hash.digest('hex').substring(0, 16);
  }
}

