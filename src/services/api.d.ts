// Type declarations for the JavaScript API service.

import type { GeneratorType, Intensity } from '../types';

export class AuthError extends Error {}

export class GenerationError extends Error {
  debug?: string;
}

export interface GenerateContentResult {
  text: string;
}

export function generateContent(
  type: GeneratorType,
  intensity: Intensity,
  prompt?: string | null
): Promise<GenerateContentResult>;
