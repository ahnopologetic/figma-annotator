import sharp from 'sharp';
import { Annotation } from '../types';

export interface ScreenRegion {
  x: number;
  y: number;
  width: number;
  height: number;
  index: number;
}

export interface SplitScreenResult {
  regions: ScreenRegion[];
  images: Buffer[];
}

/**
 * Service for splitting multi-screen Figma export images into individual screens
 */
export class ImageSplitterService {
  /**
   * Analyze image and split into individual screen regions using AI-based detection
   * Falls back to heuristic detection if AI fails
   */
  async analyzeAndSplitScreens(
    imageBuffer: Buffer,
    detectScreens: (buffer: Buffer) => Promise<ScreenRegion[]>
  ): Promise<SplitScreenResult> {
    // Try AI-based detection first
    let regions: ScreenRegion[];
    try {
      regions = await detectScreens(imageBuffer);
      console.log(`AI detected ${regions.length} screen(s)`);
    } catch (error) {
      console.warn('AI detection failed, falling back to heuristics:', error);
      regions = await this.heuristicScreenDetection(imageBuffer);
      console.log(`Heuristics detected ${regions.length} screen(s)`);
    }
    
    if (regions.length === 0) {
      // If no screens detected, assume entire image is one screen
      return {
        regions: [{ x: 0, y: 0, width: 0, height: 0, index: 0 }],
        images: [imageBuffer],
      };
    }

    // Get image dimensions
    const metadata = await sharp(imageBuffer).metadata();
    const fullWidth = metadata.width || 0;
    const fullHeight = metadata.height || 0;

    // Extract individual screens
    const screenImages: Buffer[] = [];
    for (const region of regions) {
      // If region dimensions are 0, treat as full image
      if (region.width === 0 && region.height === 0) {
        screenImages.push(imageBuffer);
        continue;
      }
      
      try {
        const screenImage = await sharp(imageBuffer)
          .extract({
            left: region.x,
            top: region.y,
            width: region.width,
            height: region.height,
          })
          .png()
          .toBuffer();
        
        screenImages.push(screenImage);
      } catch (error) {
        console.warn(`Failed to extract screen ${region.index}:`, error);
        // Fallback: include full image for this region
        screenImages.push(imageBuffer);
      }
    }

    return {
      regions,
      images: screenImages,
    };
  }

  /**
   * Heuristic-based screen detection
   * Looks for common grid layouts based on image dimensions
   */
  private async heuristicScreenDetection(imageBuffer: Buffer): Promise<ScreenRegion[]> {
    const metadata = await sharp(imageBuffer).metadata();
    const width = metadata.width || 0;
    const height = metadata.height || 0;

    // Check image dimensions to guess layout
    const aspectRatio = width / height;
    
    // Very wide images: likely horizontal grid of mobile screens (3-5 screens)
    if (aspectRatio > 2.5 && width > 1200) {
      const numScreens = Math.min(Math.max(3, Math.floor(width / 400)), 5);
      const screenWidth = Math.floor(width / numScreens);
      
      return Array.from({ length: numScreens }, (_, i) => ({
        x: i * screenWidth,
        y: 0,
        width: screenWidth,
        height: height,
        index: i,
      }));
    }
    
    // Very tall images: likely vertical stack (less common for mobile designs)
    if (aspectRatio < 0.5 && height > 2000) {
      const numScreens = Math.min(Math.max(2, Math.floor(height / 600)), 4);
      const screenHeight = Math.floor(height / numScreens);
      
      return Array.from({ length: numScreens }, (_, i) => ({
        x: 0,
        y: i * screenHeight,
        width: width,
        height: screenHeight,
        index: i,
      }));
    }
    
    // Grid layout detection (common for Figma wireframe sheets)
    // Try 3x3, 3x4, or 4x3 layouts
    if (width > 1200 && height > 1500) {
      // Try 3 columns first (most common for mobile wireframes)
      const cols = 3;
      const screenWidth = Math.floor(width / cols);
      
      // Calculate rows based on height
      const rows = Math.min(Math.max(3, Math.floor(height / 600)), 5);
      const screenHeight = Math.floor(height / rows);
      
      const regions: ScreenRegion[] = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          regions.push({
            x: col * screenWidth,
            y: row * screenHeight,
            width: screenWidth,
            height: screenHeight,
            index: regions.length,
          });
        }
      }
      
      return regions;
    }
    
    // 2x2 grid for smaller multi-screen layouts
    if (width > 800 && height > 1000) {
      const screenWidth = Math.floor(width / 2);
      const screenHeight = Math.floor(height / 2);
      
      return [
        { x: 0, y: 0, width: screenWidth, height: screenHeight, index: 0 },
        { x: screenWidth, y: 0, width: screenWidth, height: screenHeight, index: 1 },
        { x: 0, y: screenHeight, width: screenWidth, height: screenHeight, index: 2 },
        { x: screenWidth, y: screenHeight, width: screenWidth, height: screenHeight, index: 3 },
      ];
    }
    
    // Default: treat as single screen
    return [{ x: 0, y: 0, width: 0, height: 0, index: 0 }];
  }

  /**
   * Aggregate annotations from multiple screens, adjusting coordinates to absolute positions
   */
  aggregateAnnotations(
    screenAnnotations: Annotation[][],
    regions: ScreenRegion[]
  ): Annotation[] {
    const aggregated: Annotation[] = [];

    screenAnnotations.forEach((annotations, screenIndex) => {
      const region = regions[screenIndex];
      
      // Adjust coordinates to account for screen offset in the original image
      annotations.forEach(annotation => {
        aggregated.push({
          ...annotation,
          coordinates: {
            x: annotation.coordinates.x + region.x,
            y: annotation.coordinates.y + region.y,
            width: annotation.coordinates.width,
            height: annotation.coordinates.height,
          },
        });
      });
    });

    return aggregated;
  }
}

