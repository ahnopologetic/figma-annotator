import { Annotation, ValidationResult, TestCase } from '../types';

export class AnnotationGenerator {
  /**
   * Validate annotation format
   */
  validateAnnotation(annotation: Annotation): ValidationResult {
    const errors: string[] = [];

    // Check required fields
    if (!annotation.coordinates) {
      errors.push('Missing coordinates');
    } else {
      const { x, y, width, height } = annotation.coordinates;
      if (typeof x !== 'number' || typeof y !== 'number' || typeof width !== 'number' || typeof height !== 'number') {
        errors.push('Coordinates must contain numeric x, y, width, height');
      }
      if (width <= 0 || height <= 0) {
        errors.push('Width and height must be positive numbers');
      }
    }

    if (!annotation.eventName || typeof annotation.eventName !== 'string') {
      errors.push('Missing or invalid eventName');
    }

    if (!annotation.properties || typeof annotation.properties !== 'object' || Array.isArray(annotation.properties)) {
      errors.push('Missing or invalid properties object');
    } else {
      // Validate properties values
      for (const [key, value] of Object.entries(annotation.properties)) {
        const validTypes = ['string', 'number', 'boolean'];
        if (!validTypes.includes(typeof value)) {
          errors.push(`Property "${key}" has invalid type. Must be string, number, or boolean`);
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate all annotations against test case requirements
   */
  validateAgainstTestCase(annotations: Annotation[], testCase: TestCase): ValidationResult {
    const errors: string[] = [];

    // Validate each annotation individually
    for (let i = 0; i < annotations.length; i++) {
      const validation = this.validateAnnotation(annotations[i]);
      if (!validation.isValid) {
        errors.push(`Annotation ${i + 1}: ${validation.errors.join(', ')}`);
      }
    }

    // Check test case expectations
    if (testCase.expected) {
      const { minAnnotations, maxAnnotations, requiredEventNames, requiredProperties } = testCase.expected;

      if (minAnnotations !== undefined && annotations.length < minAnnotations) {
        errors.push(`Expected at least ${minAnnotations} annotations, got ${annotations.length}`);
      }

      if (maxAnnotations !== undefined && annotations.length > maxAnnotations) {
        errors.push(`Expected at most ${maxAnnotations} annotations, got ${annotations.length}`);
      }

      if (requiredEventNames && requiredEventNames.length > 0) {
        const eventNames = new Set(annotations.map(a => a.eventName));
        const missing = requiredEventNames.filter(name => !eventNames.has(name));
        if (missing.length > 0) {
          errors.push(`Missing required event names: ${missing.join(', ')}`);
        }
      }

      if (requiredProperties && requiredProperties.length > 0) {
        // Only check required properties for annotations that match required event names
        // If requiredEventNames is specified, only validate those; otherwise validate all
        const annotationsToCheck = requiredEventNames && requiredEventNames.length > 0
          ? annotations.filter(a => requiredEventNames.includes(a.eventName))
          : annotations;

        for (const annotation of annotationsToCheck) {
          const missing = requiredProperties.filter(prop => !(prop in annotation.properties));
          if (missing.length > 0) {
            errors.push(`Annotation "${annotation.eventName}" missing required properties: ${missing.join(', ')}`);
          }
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

