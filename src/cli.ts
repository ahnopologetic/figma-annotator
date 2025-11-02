#!/usr/bin/env node

import 'dotenv/config';
import { TestRunner, TestRunnerOptions } from './test-runner';
import { TestCase } from './types';
import { ModelConfig, DEFAULT_MODELS } from './config/models';
import { Reporter } from './reporting/reporter';
import fs from 'fs/promises';
import path from 'path';

interface CLIOptions {
  testCase?: string;
  testCaseFile?: string;
  models?: string;
  outputDir?: string;
  outputFormat?: 'html' | 'image' | 'both';
  dryRun?: boolean;
  enableEvaluation?: boolean;
  evaluationsDir?: string;
}

async function parseArgs(): Promise<CLIOptions> {
  const args = process.argv.slice(2);
  const options: CLIOptions = {};

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const nextArg = args[i + 1];

    switch (arg) {
      case '--test-case':
      case '-t':
        if (nextArg) {
          options.testCase = nextArg;
          i++;
        }
        break;
      case '--test-case-file':
      case '-f':
        if (nextArg) {
          options.testCaseFile = nextArg;
          i++;
        }
        break;
      case '--models':
      case '-m':
        if (nextArg) {
          options.models = nextArg;
          i++;
        }
        break;
      case '--output-dir':
      case '-o':
        if (nextArg) {
          options.outputDir = nextArg;
          i++;
        }
        break;
      case '--output-format':
        if (nextArg && ['html', 'image', 'both'].includes(nextArg)) {
          options.outputFormat = nextArg as 'html' | 'image' | 'both';
          i++;
        }
        break;
      case '--dry-run':
        options.dryRun = true;
        break;
      case '--enable-evaluation':
      case '-e':
        options.enableEvaluation = true;
        break;
      case '--evaluations-dir':
        if (nextArg) {
          options.evaluationsDir = nextArg;
          i++;
        }
        break;
      case '--help':
      case '-h':
        printHelp();
        process.exit(0);
        break;
    }
  }

  return options;
}

function printHelp(): void {
  console.log(`
Figma Annotator Test Runner

Usage:
  npm start [options]
  ts-node src/cli.ts [options]

Options:
  -t, --test-case <json>      Test case as JSON string
  -f, --test-case-file <path> Path to test case JSON file
  -m, --models <names>        Comma-separated model names to test (default: all)
  -o, --output-dir <path>     Output directory (default: ./output)
  --output-format <format>    Output format: html, image, or both (default: html)
  --dry-run                   Run without generating output files
  -h, --help                  Show this help message

Examples:
  # Run with test case JSON
  npm start -t '{"name":"Test","figmaFileUrl":"https://figma.com/file/abc","context":{"trackingData":["button_click"]}}'

  # Run with test case file
  npm start -f ./test-cases/example.json

  # Run specific models
  npm start -f ./test-cases/example.json -m "GPT-4 Vision,Claude 3 Opus"

  # Generate both HTML and image outputs
  npm start -f ./test-cases/example.json --output-format both

  # Enable evaluation mode with interactive HTML
  npm start -f ./test-cases/example.json --enable-evaluation

  # Enable evaluation with custom evaluations directory
  npm start -f ./test-cases/example.json --enable-evaluation --evaluations-dir ./evaluations

Environment Variables:
  OPENAI_API_KEY              OpenAI API key
  ANTHROPIC_API_KEY           Anthropic API key
  FIGMA_TOKEN                 Figma API token (optional)
`);
}

async function loadTestCase(options: CLIOptions): Promise<TestCase> {
  if (options.testCase) {
    try {
      return JSON.parse(options.testCase) as TestCase;
    } catch (error) {
      throw new Error(`Invalid test case JSON: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  if (options.testCaseFile) {
    try {
      const filePath = path.resolve(options.testCaseFile);
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content) as TestCase;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new Error(`Test case file not found: ${options.testCaseFile}`);
      }
      throw new Error(`Failed to load test case file: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  // Default test case for demo
  console.warn('No test case provided. Using default test case.');
  return {
    name: 'Default Test Case',
    description: 'Default test case - please provide a test case using -t or -f',
    figmaFileUrl: 'https://figma.com/file/example',
    context: {
      trackingData: ['button_click', 'form_submit'],
    },
  };
}

function selectModels(options: CLIOptions): ModelConfig[] {
  if (!options.models) {
    // Return all models that have API keys
    return DEFAULT_MODELS.filter(model => {
      if (model.provider === 'openai' && !process.env.OPENAI_API_KEY) {
        console.warn(`Skipping ${model.name}: OPENAI_API_KEY not set`);
        return false;
      }
      if (model.provider === 'anthropic' && !process.env.ANTHROPIC_API_KEY) {
        console.warn(`Skipping ${model.name}: ANTHROPIC_API_KEY not set`);
        return false;
      }
      return true;
    });
  }

  const requestedNames = options.models.split(',').map(name => name.trim());
  const selected = DEFAULT_MODELS.filter(model => requestedNames.includes(model.name));

  if (selected.length === 0) {
    throw new Error(`No models found matching: ${options.models}`);
  }

  // Check API keys
  const available = selected.filter(model => {
    if (model.provider === 'openai' && !process.env.OPENAI_API_KEY) {
      console.warn(`Skipping ${model.name}: OPENAI_API_KEY not set`);
      return false;
    }
    if (model.provider === 'anthropic' && !process.env.ANTHROPIC_API_KEY) {
      console.warn(`Skipping ${model.name}: ANTHROPIC_API_KEY not set`);
      return false;
    }
    return true;
  });

  if (available.length === 0) {
    throw new Error('No models available with valid API keys');
  }

  return available;
}

async function main(): Promise<void> {
  try {
    const options = await parseArgs();

    // Load test case
    const testCase = await loadTestCase(options);

    // Select models
    const models = selectModels(options);

    if (models.length === 0) {
      console.error('No models available to test. Please set API keys.');
      process.exit(1);
    }

    // Create test runner
    const runnerOptions: TestRunnerOptions = {
      models,
      outputDir: options.outputDir,
      outputFormat: options.outputFormat,
      dryRun: options.dryRun,
      enableEvaluation: options.enableEvaluation,
      evaluationsDir: options.evaluationsDir,
    };

    const runner = new TestRunner(runnerOptions);

    // Run tests
    const results = await runner.run(testCase);

    // Generate report
    const reporter = new Reporter();
    const outputDir = options.outputDir || './output';
    const reportPath = path.join(outputDir, `report_${Date.now()}.json`);
    await reporter.generateReport(testCase, results, reportPath);

    // Print summary
    const report = await fs.readFile(reportPath, 'utf-8').then(JSON.parse);
    reporter.printSummary(report);

    console.log(`\nReport saved to: ${reportPath}`);
    process.exit(0);
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : 'Unknown error');
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Run if executed directly
if (require.main === module) {
  main();
}

