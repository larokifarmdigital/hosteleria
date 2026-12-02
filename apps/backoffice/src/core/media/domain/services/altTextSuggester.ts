export interface AltTextImage {
  bytes: Uint8Array;
  mimeType: string;
}

export interface AltTextSuggester {
  suggest(image: AltTextImage, locales: string[]): Promise<Record<string, string>>;
}
