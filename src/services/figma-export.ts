import axios from 'axios';
import fs from 'fs/promises';
import path from 'path';

export interface FigmaExportOptions {
  format?: 'png' | 'svg' | 'jpg';
  scale?: number;
  token?: string;
}

/**
 * Export Figma design as an image
 * Supports Figma file URLs or file IDs
 */
export class FigmaExportService {
  private token?: string;

  constructor(token?: string) {
    this.token = token || process.env.FIGMA_TOKEN;
  }

  /**
   * Extract file ID and node ID from Figma URL
   */
  private parseFigmaUrl(urlOrId: string): { fileId: string; nodeId?: string } {
    // If it's already a file ID (no URL pattern), return as is
    if (!urlOrId.includes('/')) {
      return { fileId: urlOrId };
    }

    // Parse Figma URL: supports both /file/ and /design/ URLs
    // Examples:
    //   https://www.figma.com/file/{fileId}/{name}?node-id={nodeId}
    //   https://www.figma.com/design/{fileId}/{name}?node-id={nodeId}
    const urlMatch = urlOrId.match(/figma\.com\/(?:file|design)\/([^\/]+)/);
    if (!urlMatch) {
      throw new Error(`Invalid Figma URL format: ${urlOrId}`);
    }

    const fileId = urlMatch[1];
    const nodeIdMatch = urlOrId.match(/node-id=([^&]+)/);
    const nodeId = nodeIdMatch ? decodeURIComponent(nodeIdMatch[1].replace(/-/g, ':')) : undefined;

    return { fileId, nodeId };
  }

  /**
   * Export Figma file as image
   */
  async exportAsImage(
    figmaFileUrl: string,
    options: FigmaExportOptions = {}
  ): Promise<Buffer> {
    const { fileId, nodeId } = this.parseFigmaUrl(figmaFileUrl);
    const format = options.format || 'png';
    const scale = options.scale || 1;

    const headers: Record<string, string> = {};
    if (this.token || options.token) {
      headers['X-Figma-Token'] = this.token || options.token || '';
    }

    try {
      // Use Figma API to get image export URL
      const exportUrl = nodeId
        ? `https://api.figma.com/v1/images/${fileId}?ids=${nodeId}&format=${format}&scale=${scale}`
        : `https://api.figma.com/v1/images/${fileId}?format=${format}&scale=${scale}`;

      const response = await axios.get(exportUrl, { headers });

      if (response.data.error) {
        throw new Error(`Figma API error: ${response.data.error}`);
      }

      // If using API, get the actual image URL
      const imageUrl = nodeId
        ? response.data.images?.[nodeId]
        : response.data.images?.[fileId];

      if (!imageUrl) {
        // Fallback: try to export directly from public URL
        return await this.exportFromPublicUrl(figmaFileUrl, format);
      }

      // Download the image
      const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
      return Buffer.from(imageResponse.data);
    } catch (error) {
      // Fallback to public export if API fails
      if (axios.isAxiosError(error)) {
        console.warn('Figma API failed, trying public export:', error.message);
        return await this.exportFromPublicUrl(figmaFileUrl, format);
      }
      throw error;
    }
  }

  /**
   * Export from public Figma URL (no auth required)
   */
  private async exportFromPublicUrl(urlOrId: string, format: string = 'png'): Promise<Buffer> {
    // Try to use Figma's embed/export URL
    const { fileId, nodeId } = this.parseFigmaUrl(urlOrId);
    
    // Figma community plugin export URL pattern
    // This is a fallback method - may not always work
    const exportUrl = `https://www.figma.com/file/${fileId}/export/${format}`;
    
    try {
      const response = await axios.get(exportUrl, {
        responseType: 'arraybuffer',
        maxRedirects: 5,
      });
      return Buffer.from(response.data);
    } catch (error) {
      throw new Error(
        `Failed to export Figma file. Please ensure the file is publicly accessible or provide a FIGMA_TOKEN. Error: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Save exported image to file
   */
  async saveImage(buffer: Buffer, outputPath: string): Promise<void> {
    const dir = path.dirname(outputPath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(outputPath, buffer);
  }
}

