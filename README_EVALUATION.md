# Figma Annotator - Evaluation System

This document describes the interactive evaluation system for testing AI models' annotation capabilities.

## Overview

The evaluation system allows you to:
- Manually evaluate AI model annotations through an interactive HTML interface
- Provide feedback on annotations (correct, incorrect, unnecessary, missing)
- Add corrections and comments
- Track missing annotations
- Save evaluation data for later analysis and fine-tuning

## Features

### 1. Interactive Evaluation UI

When evaluation mode is enabled, the generated HTML includes:
- **Annotations Tab**: View and search all annotations
- **Evaluation Tab**: Rate individual annotations and provide overall feedback
- **Missing Tab**: Add missing annotations that the model should have found

### 2. Annotation Rating

For each annotation, you can:
- Mark as **Correct**: Annotation is accurate and appropriate
- Mark as **Incorrect**: Annotation has errors (position, event name, or properties)
- Mark as **Unnecessary**: Annotation should not exist
- Add **Comments**: Provide detailed feedback

### 3. Missing Annotations

You can add annotations that the model missed:
- Specify event name
- Set coordinates (x, y, width, height)
- Add properties (JSON format)
- Provide reason for why it should have been annotated

### 4. Data Persistence

All evaluation data is saved:
- Individual evaluation records in `evaluations/raw/`
- Summary reports in `evaluations/summaries/`
- Exportable JSON format for offline review

## Usage

### Enable Evaluation Mode

Run tests with the `--enable-evaluation` flag:

```bash
npm start -f ./test-cases/example.json --enable-evaluation
```

### Review Annotations

1. Open the generated HTML file in your browser
2. Click on annotations to select them
3. Rate each annotation using the evaluation panel
4. Add comments and corrections as needed
5. Add missing annotations in the "Missing" tab

### Save Evaluation

**Option 1: Export to JSON (Recommended for now)**
- Click "Export Evaluation" button in the HTML
- This downloads a JSON file with all evaluation data
- Use the save script to import it:

```bash
ts-node src/scripts/save-evaluation.ts <exported-evaluation.json>
```

**Option 2: Direct Save (if API server is running)**
- Click "Save Evaluation" button
- Data is saved directly to the evaluations directory

### Configuration

Update your test case JSON to enable evaluation:

```json
{
  "name": "Example Test Case",
  "figmaFileUrl": "...",
  "context": { ... },
  "evaluation": {
    "enabled": true,
    "requireRating": false,
    "allowCorrections": true,
    "allowMissingAnnotations": true,
    "saveAutomatically": false
  }
}
```

## Evaluation Data Structure

### Individual Evaluation Record

```json
{
  "testCaseId": "abc123",
  "testCaseName": "Example Test Case",
  "modelName": "GPT-4o",
  "modelId": "gpt-4o",
  "runId": "1234567890_gpt-4o",
  "runTimestamp": 1234567890,
  "annotations": [...],
  "feedback": [
    {
      "annotationId": "ann_0",
      "rating": "correct",
      "comment": "Good annotation",
      "reviewedAt": 1234567890
    }
  ],
  "missingAnnotations": [...],
  "overallRating": 4,
  "overallComment": "Overall good performance",
  "evaluatedAt": 1234567890,
  "status": "completed"
}
```

### Evaluation Summary

Summaries aggregate all evaluations for a test case:

```json
{
  "testCaseId": "abc123",
  "testCaseName": "Example Test Case",
  "evaluations": [...],
  "aggregateMetrics": {
    "totalAnnotations": 100,
    "correctAnnotations": 75,
    "incorrectAnnotations": 20,
    "missingAnnotations": 5,
    "unnecessaryAnnotations": 5,
    "averageRating": 4.2
  },
  "generatedAt": 1234567890
}
```

## Directory Structure

```
project-root/
├── evaluations/
│   ├── raw/
│   │   ├── <testCaseId>_<modelId>_<runId>.json
│   │   └── ...
│   └── summaries/
│       ├── <testCaseId>_summary.json
│       └── ...
├── output/
│   └── <testCase>_<model>_<timestamp>.html
└── test-cases/
    └── example.json
```

## Workflow

1. **Run Tests**: Execute annotation tests with evaluation enabled
2. **Review**: Open HTML files and evaluate annotations
3. **Export/Save**: Export or save evaluation data
4. **Analyze**: Review summaries to understand model performance
5. **Iterate**: Use evaluation data to improve prompts and fine-tune models

## API Integration (Future)

For full web service integration, use the `EvaluationAPI` class:

```typescript
import { EvaluationAPI } from './services/evaluation-api';

const api = new EvaluationAPI();

// Save evaluation
await api.saveEvaluation({
  testCaseId: '...',
  modelId: '...',
  runId: '...',
  feedback: [...],
  missingAnnotations: [...],
  overallRating: 4,
  overallComment: '...'
});
```

## Next Steps

- Integrate evaluation API with a web server
- Create dashboard for viewing evaluation summaries
- Generate training datasets from evaluation data
- Implement model fine-tuning pipeline using evaluation feedback

