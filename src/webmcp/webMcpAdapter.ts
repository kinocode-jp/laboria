import type {
  ModelContext,
  ModelContextRegisterOptions,
  ModelContextToolDefinition,
} from "./modelContext";

export function getModelContext(): ModelContext | null {
  if (typeof document === "undefined") return null;
  return document.modelContext ?? null;
}

export function isWebMcpAvailable(): boolean {
  return getModelContext() !== null;
}

export interface RegisteredToolHandle {
  name: string;
  abort: () => void;
}

export async function registerTool(
  tool: ModelContextToolDefinition,
  options?: ModelContextRegisterOptions,
): Promise<{ ok: true; handle: RegisteredToolHandle } | { ok: false; error: string }> {
  const ctx = getModelContext();
  if (!ctx) {
    return { ok: false, error: "document.modelContext is not available in this browser." };
  }

  const controller = new AbortController();
  if (options?.signal) {
    if (options.signal.aborted) {
      controller.abort();
    } else {
      options.signal.addEventListener("abort", () => controller.abort(), { once: true });
    }
  }

  try {
    const merged: ModelContextRegisterOptions = {
      ...options,
      signal: controller.signal,
    };
    await Promise.resolve(ctx.registerTool(tool, merged));
    return {
      ok: true,
      handle: {
        name: tool.name,
        abort: () => controller.abort(),
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { ok: false, error: message };
  }
}

export function toolTextResult(payload: unknown): {
  content: Array<{ type: "text"; text: string }>;
} {
  return {
    content: [
      {
        type: "text",
        text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
      },
    ],
  };
}
