import Anthropic from '@anthropic-ai/sdk';
import { ModelAdapter } from './base-adapter';
import { Annotation } from '../types';
import { ModelConfig } from '../config/models';

export class AnthropicAdapter implements ModelAdapter {
  private client: Anthropic;
  private modelId: string;

  constructor(config: ModelConfig) {
    if (!config.apiKey) {
      throw new Error('Anthropic API key is required');
    }
    this.client = new Anthropic({ apiKey: config.apiKey });
    this.modelId = config.modelId;
  }

  async generateAnnotations(
    imageBuffer: Buffer,
    context: {
      trackingData: string[];
      specialInstructions?: string;
    }
  ): Promise<Annotation[]> {
    const base64Image = imageBuffer.toString('base64');
    const mimeType = this.detectMimeType(imageBuffer) as 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp';

    const prompt = this.buildPrompt(context);

    try {
      const response = await this.client.messages.create({
        model: this.modelId,
        max_tokens: 4000,
        system: 'You must respond with valid JSON only. Do not include any explanatory text before or after the JSON.',
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: mimeType,
                  data: base64Image,
                },
              },
              {
                type: 'text',
                text: prompt,
              },
            ],
          },
        ],
      });

      const content = response.content[0];
      if (content.type !== 'text') {
        throw new Error('Unexpected response type from Anthropic');
      }

      const text = content.text;
      return this.parseResponse(text);
    } catch (error) {
      throw new Error(`Anthropic API error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private buildPrompt(context: {
    trackingData: string[];
    specialInstructions?: string;
  }): string {
    let prompt = `You are analyzing a Figma design file that may contain multiple screens/pages arranged in a grid or layout. Your task is to thoroughly identify ALL interactive elements across ALL screens that should be tracked with analytics events.

IMPORTANT: This image may contain multiple distinct screens, pages, or views. You must:
1. First, identify all distinct screens/pages in the image (look for visual boundaries, different layouts, or grid sections)
2. Process each screen/page systematically and thoroughly
3. Ensure you annotate interactive elements from ALL screens, not just one or a few

For each screen/page you identify, look for ALL interactive elements:
- All buttons (primary, secondary, icon buttons, menu buttons)
- All links and navigation items
- All form inputs and submit buttons
- All interactive UI elements (tabs, dropdowns, toggles, checkboxes, radio buttons)
- All clickable cards, images, or areas
- All navigation elements (menu items, breadcrumbs, pagination)

For each interactive element you find, create an annotation with:
1. **Coordinates**: The exact position (x, y) and dimensions (width, height) of the element relative to the entire image (use pixel coordinates from top-left corner)
2. **Event Name**: A descriptive event name (e.g., "button_click", "form_submit", "link_click", "tab_click", "dropdown_select")
3. **Properties**: Key-value pairs for tracking data. IMPORTANT: For "button_click" events, you MUST include a "button_label" property with the visible button text. For other events, include relevant properties (e.g., {"button_label": "Submit", "page": "checkout", "element_type": "primary_button"}).

Be very thorough and systematic. Make sure you process every distinct screen/page and don't miss any interactive elements.

Tracking data to consider: ${context.trackingData.join(', ')}

${context.specialInstructions ? `Special instructions: ${context.specialInstructions}` : ''}

Return a JSON object with this exact structure:
{
  "annotations": [
    {
      "coordinates": { "x": number, "y": number, "width": number, "height": number },
      "eventName": "string",
      "properties": { "key": "value" },
      "elementId": "optional string"
    }
  ]
}`;

    return prompt;
  }

  private parseResponse(content: string): Annotation[] {
    try {
      // Try to extract JSON from markdown code blocks first
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      const jsonText = jsonMatch ? jsonMatch[1] : content;

      const parsed = JSON.parse(jsonText);
      if (!parsed.annotations || !Array.isArray(parsed.annotations)) {
        throw new Error('Invalid response format: missing annotations array');
      }
      return parsed.annotations;
    } catch (error) {
      throw new Error(`Failed to parse AI response: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private detectMimeType(buffer: Buffer): string {
    // Simple detection based on magic bytes
    // Anthropic only supports: image/png, image/jpeg, image/gif, image/webp
    if (buffer[0] === 0x89 && buffer[1] === 0x50) return 'image/png';
    if (buffer[0] === 0xff && buffer[1] === 0xd8) return 'image/jpeg';
    if (buffer.slice(0, 3).toString() === 'GIF') return 'image/gif';
    // Default to PNG for unsupported formats (SVG, etc.)
    return 'image/png';
  }
}

