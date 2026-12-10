// Shared types for SparkMeme generator results and saved items.

export type GeneratorType =
  | 'dark-jokes'
  | 'roast-me'
  | 'twisted-advice'
  | 'anti-dad-jokes';

export type Intensity = 'dark' | 'darker' | 'pitch-black';

export interface SavedItem {
  id: string;
  type: GeneratorType;
  text: string;
  createdAt: number;
}
