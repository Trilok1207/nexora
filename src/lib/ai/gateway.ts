/**
 * Provider-independent model gateway.
 *
 * Any OpenAI-compatible endpoint works as the primary provider, with an
 * optional secondary provider used when the primary errors or times out.
 * Requests are bounded, tokens are reported back to the caller for cost
 * accounting, and no prompt or completion content is persisted.
 */

export type ChatRole = "system" | "user" | "assistant";
export type ChatMessage = { role: ChatRole; content: string };

export type CompletionUsage = {
  promptTokens: number;
  completionTokens: number;
};

export type CompletionResult = {
  text: string;
  model: string;
  provider: string;
  usage: CompletionUsage;
  latencyMs: number;
};

export type ProviderConfig = {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
};

export class GatewayError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "GatewayError";
    this.status = status;
  }
}

function readProvider(): ProviderConfig | null {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  const baseUrl = (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
    /\/+$/,
    "",
  );
  if (!apiKey) return null;
  return {
    name: "primary",
    apiKey,
    baseUrl,
    model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
  };
}

function readFallback(): ProviderConfig | null {
  const apiKey = process.env.FALLBACK_API_KEY?.trim();
  if (!apiKey) return null;
  return {
    name: "fallback",
    apiKey,
    baseUrl: (process.env.FALLBACK_BASE_URL?.trim() || "https://api.openai.com/v1").replace(
      /\/+$/,
      "",
    ),
    model: process.env.FALLBACK_MODEL?.trim() || "gpt-4o-mini",
  };
}

export function gatewayStatus(): {
  configured: boolean;
  primaryModel: string | null;
  fallbackEnabled: boolean;
} {
  const primary = readProvider();
  return {
    configured: Boolean(primary),
    primaryModel: primary?.model ?? null,
    fallbackEnabled: Boolean(readFallback()),
  };
}

function costMicros(model: string, usage: CompletionUsage): number {
  // Indicative USD pricing per 1M tokens, expressed in micro-dollars.
  const table: Array<{ match: RegExp; input: number; output: number }> = [
    { match: /gpt-4o-mini/i, input: 150_000, output: 600_000 },
    { match: /gpt-4o/i, input: 2_500_000, output: 10_000_000 },
    { match: /gpt-5/i, input: 1_250_000, output: 10_000_000 },
  ];
  const pricing = table.find((entry) => entry.match.test(model)) ?? table[0]!;
  return Math.round(
    (usage.promptTokens / 1_000_000) * pricing.input +
      (usage.completionTokens / 1_000_000) * pricing.output,
  );
}

async function callProvider(
  provider: ProviderConfig,
  messages: ChatMessage[],
  temperature: number,
  maxTokens: number,
): Promise<CompletionResult> {
  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45_000);
  try {
    const response = await fetch(`${provider.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        model: provider.model,
        messages,
        temperature,
        max_tokens: maxTokens,
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new GatewayError(
        `Upstream model provider returned ${response.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`,
        response.status === 429 ? 429 : 502,
      );
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      model?: string;
    };
    const text = payload.choices?.[0]?.message?.content?.trim();
    if (!text) throw new GatewayError("The model returned an empty response.");

    return {
      text,
      model: payload.model || provider.model,
      provider: provider.name,
      usage: {
        promptTokens: payload.usage?.prompt_tokens ?? 0,
        completionTokens: payload.usage?.completion_tokens ?? 0,
      },
      latencyMs: Date.now() - started,
    };
  } catch (error) {
    if (error instanceof GatewayError) throw error;
    if ((error as Error).name === "AbortError") {
      throw new GatewayError("The model provider timed out after 45 seconds.", 504);
    }
    throw new GatewayError(`Model gateway unreachable: ${(error as Error).message}`, 502);
  } finally {
    clearTimeout(timeout);
  }
}

export async function complete(input: {
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
}): Promise<CompletionResult & { costMicros: number }> {
  const primary = readProvider();
  if (!primary) {
    throw new GatewayError(
      "AI is not configured. Set OPENAI_API_KEY (or another OpenAI-compatible provider) to enable agents.",
      503,
    );
  }
  const attempts = [primary, readFallback()].filter(Boolean) as ProviderConfig[];
  let lastError: unknown = null;
  for (const provider of attempts) {
    try {
      const result = await callProvider(
        provider,
        input.messages,
        input.temperature ?? 0.4,
        Math.min(input.maxTokens ?? 900, 2000),
      );
      return { ...result, costMicros: costMicros(result.model, result.usage) };
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError instanceof GatewayError
    ? lastError
    : new GatewayError("All model providers failed.", 502);
}
