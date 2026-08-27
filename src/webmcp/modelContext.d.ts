/**
 * Minimal TypeScript declarations for the experimental WebMCP / model context API.
 * The application never assumes this exists at runtime.
 */

export interface ModelContextToolResult {
  content?: Array<{ type: string; text?: string; [key: string]: unknown }>;
  [key: string]: unknown;
}

export interface ModelContextToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (input: unknown) => Promise<ModelContextToolResult> | ModelContextToolResult;
}

export interface ModelContextRegisterOptions {
  signal?: AbortSignal;
}

export interface ModelContext {
  registerTool(
    tool: ModelContextToolDefinition,
    options?: ModelContextRegisterOptions,
  ): void | Promise<void> | { unregister?: () => void };
}

declare global {
  interface Document {
    modelContext?: ModelContext;
  }
}

export {};
