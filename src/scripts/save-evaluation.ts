#!/usr/bin/env node

/**
 * Script to save evaluation data from exported JSON files
 * Usage: ts-node src/scripts/save-evaluation.ts <evaluation-json-file>
 */

import 'dotenv/config';
import { EvaluationAPI } from '../services/evaluation-api';
import path from 'path';
import fs from 'fs/promises';

async function main() {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.error('Usage: ts-node src/scripts/save-evaluation.ts <evaluation-json-file>');
    process.exit(1);
  }

  const filePath = path.resolve(args[0]);

  try {
    // Check if file exists
    await fs.access(filePath);

    const api = new EvaluationAPI();
    await api.saveEvaluationFromFile(filePath);

    console.log(`✓ Evaluation saved successfully from ${filePath}`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      console.error(`Error: File not found: ${filePath}`);
    } else {
      console.error(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}

