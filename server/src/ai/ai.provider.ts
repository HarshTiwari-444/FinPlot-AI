import { config } from "../config/env";

export interface ChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionOpts {
  temperature?: number;
  maxTokens?: number;
  json?: boolean;
}

/** Thrown for any provider/transport failure so callers can fall back gracefully. */
export class AIError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AIError";
  }
}

/**
 * Minimal OpenAI-compatible Chat Completions client.
 *
 * Works with any provider that speaks the OpenAI schema (OpenAI, Together,
 * Groq, OpenRouter, local Ollama/LM Studio, etc.) via AI_BASE_URL. The API key
 * lives only on the server (config), never in the frontend. Every call is time-
 * bounded with AbortController so a slow provider can't hang a request.
 */
export async function chatCompletion(messages: ChatTurn[], opts: CompletionOpts = {}): Promise<string> {
  if (!config.ai.enabled) {
    throw new AIError("AI provider is not configured (missing AI_API_KEY).");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.ai.timeoutMs);

  try {
    const res = await fetch(`${config.ai.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.ai.apiKey}`,
      },
      body: JSON.stringify({
        model: config.ai.model,
        messages,
        temperature: opts.temperature ?? 0.3,
        max_tokens: opts.maxTokens ?? 600,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new AIError(`AI provider returned ${res.status} ${res.statusText}: ${body.slice(0, 200)}`);
    }

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string" || content.trim().length === 0) {
      throw new AIError("AI provider returned an empty response.");
    }
    return content.trim();
  } catch (err) {
    if (err instanceof AIError) throw err;
    if ((err as { name?: string })?.name === "AbortError") {
      throw new AIError(`AI request timed out after ${config.ai.timeoutMs}ms.`);
    }
    throw new AIError((err as Error)?.message ?? "Unknown AI provider error.");
  } finally {
    clearTimeout(timer);
  }
}
