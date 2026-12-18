import { createContext } from "react";
import type {
  CodeBlockLabels,
  HighlightedCode,
  SupportedLanguage,
} from "./types";

/**
 * Internal engine interface wrapped by CodeProvider so `@pierre/highlights`
 * types never leak into Kumo's public surface.
 */
export interface InternalCodeEngine {
  tokenize: (code: string, lang: string) => HighlightedCode;
  highlightHtml: (code: string, lang: string) => string;
  supportsLanguage: (lang: string) => boolean;
}

export interface CodeContextValue {
  /** Internal highlighter adapter, null while loading or on error */
  engine: InternalCodeEngine | null;

  /** True while the highlighter is loading */
  isLoading: boolean;

  /** Error if initialization failed */
  error: Error | null;

  /** Configured languages (canonical names or `"all"`) */
  languages: SupportedLanguage[] | "all";

  /** Localized labels for UI elements */
  labels: CodeBlockLabels;
}

export const CodeContext = createContext<CodeContextValue | null>(null);
