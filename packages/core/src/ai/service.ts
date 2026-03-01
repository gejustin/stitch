/**
 * service.ts — AI generation service. Wraps Anthropic Messages API with streaming,
 * validation, retry loop, and concurrency control.
 */

import Anthropic from "@anthropic-ai/sdk";
import AnthropicVertex from "@anthropic-ai/vertex-sdk";
import { aiApiError, aiRetryExhausted, aiTimeout } from "../core/errors.js";
import type {
  GenerationRequest,
  GenerationResult,
  AIGenerationService as IAIGenerationService,
  ProgressReporter,
  TokenUsage,
} from "../types.js";
import { buildSystemBlocks, buildUserMessage } from "./prompts.js";
import {
  extractCode,
  extractStoryCode,
  normalizeImports,
  validateGeneratedCode,
} from "./validate.js";

// ─── Minimal client interface ───────────────────────────────────
// Both Anthropic and AnthropicVertex satisfy this structurally.
// Avoids coupling to MessageStream (differs between SDK versions).

interface StreamHandle {
  on(
    event: "text",
    handler: (textDelta: string, snapshot: string) => void,
  ): StreamHandle;
  on(event: string, handler: (...args: unknown[]) => void): StreamHandle;
  finalMessage(): Promise<{
    content: Array<{ type: string; text?: string }>;
    usage: {
      input_tokens: number;
      output_tokens: number;
      cache_creation_input_tokens: number | null;
      cache_read_input_tokens: number | null;
    };
  }>;
}

export interface AIClient {
  messages: {
    stream(
      body: Anthropic.MessageStreamParams,
      options?: { signal?: AbortSignal | null },
    ): StreamHandle;
  };
}

// ─── Config ────────────────────────────────────────────────────

export interface AIServiceConfig {
  apiKey: string;
  model: string;
  /** Max validation retries per component. Default 3. */
  maxRetries: number;
  /** Per-component timeout in ms. Default 180000. */
  timeout: number;
  /** Max parallel requests for batch. Default 8. */
  concurrency: number;
  /** Use Vertex AI instead of Anthropic API */
  vertex?: {
    projectId: string;
    region: string;
  };
}

// ─── ConcurrencyController ────────────────────────────────────

class ConcurrencyController {
  private active = 0;
  private queue: Array<() => void> = [];

  constructor(private maxConcurrent: number) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await fn();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      this.queue.push(() => {
        this.active++;
        resolve();
      });
    });
  }

  private release(): void {
    this.active--;
    const next = this.queue.shift();
    if (next) next();
  }
}

// ─── AIService ─────────────────────────────────────────────────

export class AIService implements IAIGenerationService {
  private readonly client: AIClient;
  private readonly config: AIServiceConfig;

  constructor(config: AIServiceConfig, injectedClient?: AIClient) {
    this.config = config;
    if (injectedClient) {
      this.client = injectedClient;
    } else if (config.vertex) {
      // Vertex AI: uses GCP credentials (gcloud auth)
      this.client = new AnthropicVertex({
        projectId: config.vertex.projectId,
        region: config.vertex.region,
      });
    } else {
      this.client = new Anthropic({ apiKey: config.apiKey });
    }
  }

  async generate(
    request: GenerationRequest,
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult> {
    // Check abort before starting
    if (signal.aborted) {
      return this.abortedResult(request.component.name);
    }

    const usage: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      cacheCreationTokens: 0,
      cacheReadTokens: 0,
    };

    const allErrors: string[] = [];
    let retries = 0;

    for (let attempt = 1; attempt <= this.config.maxRetries + 1; attempt++) {
      if (signal.aborted) {
        return this.abortedResult(request.component.name, usage, retries);
      }

      if (attempt > 1) {
        retries++;
        reporter.update(`Retrying (attempt ${attempt})...`);
      } else {
        reporter.update("Generating...");
      }

      // Build messages
      const systemBlocks = buildSystemBlocks(
        request.promptTemplate,
        request.resolvedTokens,
        request.themeBlock,
        request.targetConfig,
        request.designPrompt,
      );

      const retryContext =
        attempt > 1 ? { attempt, errors: [...allErrors] } : undefined;

      const userMessage = buildUserMessage(
        request.component,
        request.dependencies,
        retryContext,
      );

      // Call API
      let responseText: string;
      try {
        const result = await this.callApi(
          systemBlocks,
          userMessage,
          signal,
          reporter,
        );
        responseText = result.text;
        usage.inputTokens += result.usage.input_tokens;
        usage.outputTokens += result.usage.output_tokens;
        if (result.usage.cache_creation_input_tokens) {
          usage.cacheCreationTokens =
            (usage.cacheCreationTokens ?? 0) +
            result.usage.cache_creation_input_tokens;
        }
        if (result.usage.cache_read_input_tokens) {
          usage.cacheReadTokens =
            (usage.cacheReadTokens ?? 0) + result.usage.cache_read_input_tokens;
        }
      } catch (error) {
        if (signal.aborted) {
          return this.abortedResult(request.component.name, usage, retries);
        }
        const diag = aiApiError(
          error instanceof Error ? error.message : String(error),
        );
        return {
          component: request.component.name,
          status: "failed",
          error: {
            code: diag.code,
            severity: diag.severity,
            message: diag.message,
          },
          retries,
          usage,
        };
      }

      // Extract code + normalize import paths (PascalCase → kebab-case)
      const code = normalizeImports(extractCode(responseText));

      // Extract story code (if storybook enabled)
      const rawStory = request.targetConfig.options?.storybook
        ? extractStoryCode(responseText)
        : null;
      const storyCode = rawStory ? normalizeImports(rawStory) : null;

      // Validate
      reporter.update("Validating...");
      const validation = await validateGeneratedCode(code);

      if (validation.status === "pass") {
        // TODO: Biome format the code here (MVP: skip, validation gate sufficient)
        const result: GenerationResult = {
          component: request.component.name,
          status: "succeeded",
          code,
          retries: attempt - 1,
          usage,
        };
        if (storyCode) result.storyCode = storyCode;
        return result;
      }

      // Collect errors for retry context
      for (const err of validation.errors) {
        allErrors.push(err.message);
      }

      // Warn about validation failures
      for (const err of validation.errors) {
        reporter.warn(
          `Validation: ${err.message}${err.line ? ` (line ${err.line})` : ""}`,
        );
      }
    }

    // All retries exhausted
    const diag = aiRetryExhausted(
      request.component.name,
      this.config.maxRetries + 1,
    );
    return {
      component: request.component.name,
      status: "failed",
      error: {
        code: diag.code,
        severity: diag.severity,
        message: diag.message,
      },
      retries,
      usage,
    };
  }

  async generateBatch(
    requests: GenerationRequest[],
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult[]> {
    const controller = new ConcurrencyController(this.config.concurrency);

    const promises = requests.map((request) =>
      controller.run(() => this.generate(request, signal, reporter)),
    );

    return Promise.all(promises);
  }

  // ─── Private ───────────────────────────────────────────────

  private async callApi(
    systemBlocks: Array<{
      type: "text";
      text: string;
      cache_control?: { type: "ephemeral" };
    }>,
    userMessage: string,
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<{
    text: string;
    usage: {
      input_tokens: number;
      output_tokens: number;
      cache_creation_input_tokens: number | null;
      cache_read_input_tokens: number | null;
    };
  }> {
    const stream = this.client.messages.stream(
      {
        model: this.config.model,
        max_tokens: 16384,
        system: systemBlocks,
        messages: [{ role: "user", content: userMessage }],
      },
      { signal },
    );

    // Stream text deltas to reporter
    stream.on("text", (textDelta: string) => {
      reporter.streaming(textDelta);
    });

    const message = await stream.finalMessage();

    // Extract text from content blocks
    let text = "";
    for (const block of message.content) {
      if (block.type === "text") {
        text += block.text;
      }
    }

    return {
      text,
      usage: message.usage,
    };
  }

  private abortedResult(
    componentName: string,
    usage?: TokenUsage,
    retries?: number,
  ): GenerationResult {
    const diag = aiTimeout(componentName);
    return {
      component: componentName,
      status: "failed",
      error: {
        code: diag.code,
        severity: diag.severity,
        message: diag.message,
      },
      retries: retries ?? 0,
      usage: usage ?? { inputTokens: 0, outputTokens: 0 },
    };
  }
}
