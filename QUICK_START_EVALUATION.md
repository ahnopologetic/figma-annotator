# Quick Start Guide - Interactive Evaluation System

## Overview

The Figma Annotator now includes an interactive evaluation system that allows you to:
1. Review AI model annotations through an HTML interface
2. Rate annotations (correct/incorrect/unnecessary)
3. Add corrections and comments
4. Track missing annotations
5. Save all evaluation data for future analysis and fine-tuning

## Quick Start

### 1. Enable Evaluation Mode

Run your test case with evaluation enabled:

```bash
npm start -f ./test-cases/example.json --enable-evaluation
```

This generates an interactive HTML file with evaluation features.

### 2. Open and Review

1. Open the generated HTML file in your browser (e.g., `output/Example_Test_Case_GPT_4o_1234567890.html`)
2. Click on annotations to select them
3. Use the tabs at the top:
   - **Annotations**: View all annotations
   - **Evaluation**: Rate annotations and provide overall feedback
   - **Missing**: Add annotations that were missed

### 3. Rate Annotations

For each annotation:
- Click to select it
- Click rating buttons: **Correct**, **Incorrect**, or **Unnecessary**
- Add comments in the text area
- Ratings are color-coded on the image overlay

### 4. Add Missing Annotations

In the "Missing" tab:
- Fill in event name
- Enter coordinates (x, y, width, height)
- Add properties (JSON format)
- Add reason why it should be annotated
- Click "Add Missing Annotation"

### 5. Save Evaluation

**Option A: Export JSON (Current)**
1. Click "Export Evaluation" button
2. A JSON file downloads with all evaluation data
3. Save it for later analysis

**Option B: Direct Save (Future)**
1. Click "Save Evaluation" button
2. Data is saved to `evaluations/` directory

### 6. Import Saved Evaluation (If exported JSON)

```bash
npm run save-evaluation <path-to-exported-evaluation.json>
```

Or manually:
```bash
ts-node src/scripts/save-evaluation.ts <path-to-exported-evaluation.json>
```

## Configuration

Update your test case JSON to configure evaluation:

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

## Directory Structure

After running evaluations, you'll have:

```
evaluations/
├── raw/
│   └── <testCaseId>_<modelId>_<runId>.json  # Individual evaluations
└── summaries/
    └── <testCaseId>_summary.json            # Aggregated summaries

output/
└── <testCase>_<model>_<timestamp>.html      # Interactive review HTML
```

## Key Features

### Visual Feedback
- Annotations are color-coded based on ratings:
  - **Green**: Correct
  - **Red**: Incorrect
  - **Orange**: Unnecessary
  - **Red (default)**: Not yet rated

### Search & Filter
- Search annotations by event name or properties
- Click annotations to highlight on image
- Scroll through annotation list

### Overall Evaluation
- Rate overall performance (1-5 scale)
- Add overall comment about model performance

### Missing Annotations
- Add annotations the model missed
- Specify coordinates manually
- Include reasoning for each missing annotation

## Workflow

1. **Run Tests**: `npm start -f ./test-cases/example.json --enable-evaluation`
2. **Review**: Open HTML file, evaluate annotations
3. **Export**: Click "Export Evaluation" to save JSON
4. **Import**: Run `npm run save-evaluation <file>` to store in evaluations directory
5. **Analyze**: Review summaries in `evaluations/summaries/`

## Data Format

Evaluations are saved with:
- Original annotations from the model
- Human feedback (ratings, comments)
- Corrections (if any)
- Missing annotations
- Overall rating and comment
- Timestamps and metadata

This data can be used for:
- Model performance analysis
- Fine-tuning datasets
- Comparative analysis across models
- Improving prompts and instructions

## Next Steps

- Use evaluation data to improve model prompts
- Compare performance across different models
- Generate training datasets from corrections
- Build dashboards from evaluation summaries
- Integrate with fine-tuning pipelines

