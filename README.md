# Figma Annotator - AI Model Testing Framework

A testing framework that evaluates multiple AI models on their ability to understand requirements and generate accurate annotations for Figma design files.

## Features

- Test multiple AI models (OpenAI, Anthropic, Gemini) in parallel with fail-fast approach
- Generate annotations with coordinates, event names, and properties
- Output as interactive HTML documents or annotated images
- Validate annotation correctness (location, data structure, required fields)
- Comprehensive reporting with success/failure metrics

## Installation

```bash
npm install
```

## Configuration

Create a `.env` file or set environment variables:

```bash
OPENAI_API_KEY=your_openai_api_key
ANTHROPIC_API_KEY=your_anthropic_api_key
GOOGLE_AI_API_KEY=your_google_ai_api_key
FIGMA_TOKEN=your_figma_token  # Optional, for private files
```

## Usage

### Command Line

```bash
# Run with test case JSON
npm start -t '{"name":"Test","figmaFileUrl":"https://figma.com/file/abc","context":{"trackingData":["button_click"]}}'

# Run with test case file
npm start -f ./test-cases/example.json

# Run specific models
npm start -f ./test-cases/example.json -m "GPT-4 Vision,Claude 3 Opus"

# Generate both HTML and image outputs
npm start -f ./test-cases/example.json --output-format both

# Dry run (no output files)
npm start -f ./test-cases/example.json --dry-run
```

### Test Case Format

Create a JSON file with the following structure:

```json
{
  "name": "Example Test Case",
  "description": "Test annotations on a checkout page",
  "figmaFileUrl": "https://www.figma.com/file/YOUR_FILE_ID/Your-Design",
  "context": {
    "trackingData": ["button_click", "form_submit", "link_click"],
    "specialInstructions": "Focus on interactive elements in the header and footer"
  },
  "expected": {
    "minAnnotations": 3,
    "maxAnnotations": 10,
    "requiredEventNames": ["button_click"],
    "requiredProperties": ["button_label"]
  }
}
```

## Output

The framework generates:

1. **HTML Documents** (default): Interactive annotation viewer with:
   - Clickable overlays on the Figma image
   - Sidebar showing all annotations with event names and properties
   - Search and filter functionality
   - Comment-like interface showing annotation details

2. **Annotated Images**: PNG files with visual annotations overlaid

3. **JSON Report**: Comprehensive test results with:
   - Success/failure per model
   - Annotation counts
   - Validation errors
   - Timing metrics

## Architecture

- **Model Adapters**: Pluggable interfaces for different AI providers
- **Figma Export**: Service to export Figma designs as images
- **Annotation Generator**: Validates and processes AI-generated annotations
- **Output Generators**: Create HTML documents or annotated images
- **Test Runner**: Orchestrates testing with fail-fast behavior
- **Reporter**: Generates comprehensive test reports

## Fail-Fast Approach

When a model fails:
- The error is logged and captured in results
- Testing continues to the next model (no retries)
- All failures are reported in the final JSON report

This allows you to quickly evaluate which models work best for your use case.

## License

ISC

