import { describe, expect, test } from "bun:test";
import {
  type AIClient,
  AIService,
  type AIServiceConfig,
} from "../../src/ai/service";
import type {
  GenerationRequest,
  ParsedComponent,
  ProgressReporter,
  PromptTemplate,
  ResolvedTokens,
  TargetConfig,
} from "../../src/types";

// ─── Fixtures ──────────────────────────────────────────────────

const VALID_TSX = `import { cva, type VariantProps } from "class-variance-authority";

const buttonVariants = cva("base", {
  variants: { variant: { primary: "bg-primary" } },
  defaultVariants: { variant: "primary" },
});

type ButtonProps = React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

function Button({ className, variant, ...props }: ButtonProps) {
  return <button className={buttonVariants({ variant })} {...props} />;
}

export { Button, buttonVariants };
export type { ButtonProps };`;

const VALID_TSX_RESPONSE = `Here is the component:\n\n\`\`\`tsx\n${VALID_TSX}\n\`\`\``;

const INVALID_TSX = `function Button() {
  const x: string = 123;
  return <button>{x}</button>;
}
export { Button };`;

const INVALID_TSX_RESPONSE = `\`\`\`tsx\n${INVALID_TSX}\n\`\`\``;

const stubComponent: ParsedComponent = {
  name: "Button",
  description: "primary action trigger",
  tokens: { uses: ["colors.primary"] },
  variants: { primary: "Bold fill" },
  sizes: { sm: "Small", md: "Medium" },
  specHash: "abc123",
  sourcePath: "/specs/components/button.yaml",
};

const stubTokens: ResolvedTokens = {
  flat: { "colors.primary": "#3b82f6" },
  references: { "colors.primary": "colors.blue.500" },
  hash: "tokens-hash-123",
};

const stubTemplate: PromptTemplate = {
  version: "1.0",
  target: "react",
  model: "claude-sonnet-4-20250514",
  content: "Generate a React component...",
  contentHash: "template-hash-456",
};

const stubTargetConfig: TargetConfig = {
  output: "src/components",
  options: { styling: "cva+tailwind", typescript: "strict" },
};

function makeRequest(
  overrides?: Partial<GenerationRequest>,
): GenerationRequest {
  return {
    component: stubComponent,
    resolvedTokens: stubTokens,
    themeBlock: "@theme { --color-primary: #3b82f6; }",
    promptTemplate: stubTemplate,
    targetConfig: stubTargetConfig,
    dependencies: [],
    cacheKey: "cache-key-789",
    ...overrides,
  };
}

function makeReporter(): ProgressReporter & {
  updates: string[];
  chunks: string[];
  warnings: string[];
} {
  const updates: string[] = [];
  const chunks: string[] = [];
  const warnings: string[] = [];
  return {
    updates,
    chunks,
    warnings,
    update: (msg: string) => updates.push(msg),
    streaming: (chunk: string) => chunks.push(chunk),
    warn: (msg: string) => warnings.push(msg),
  };
}

const defaultConfig: AIServiceConfig = {
  apiKey: "test-key",
  model: "claude-sonnet-4-20250514",
  maxRetries: 3,
  timeout: 180_000,
  concurrency: 8,
};

// ─── Mock Client ───────────────────────────────────────────────

/**
 * Creates a mock Anthropic client. Each call to messages.stream() consumes
 * the next response from the array. Supports `on("text", handler)` for
 * streaming deltas and `finalMessage()` for the completed message.
 */
function createMockClient(
  responses: string[],
  usage: { input_tokens: number; output_tokens: number } = {
    input_tokens: 100,
    output_tokens: 500,
  },
): {
  client: AIClient;
  getCalls: () => Array<{ system: unknown; messages: unknown; model: string }>;
} {
  let callIndex = 0;
  const calls: Array<{ system: unknown; messages: unknown; model: string }> =
    [];

  const client = {
    messages: {
      stream: (params: {
        system: unknown;
        messages: unknown;
        model: string;
      }) => {
        calls.push(params);
        const response = responses[callIndex++] ?? "";
        const stream = createMockStream(response, usage);
        return stream;
      },
    },
  } as unknown as AIClient;

  return { client, getCalls: () => calls };
}

function createMockStream(
  responseText: string,
  usage: { input_tokens: number; output_tokens: number },
) {
  const listeners: Record<string, Array<(...args: unknown[]) => void>> = {};

  const stream = {
    on(event: string, handler: (...args: unknown[]) => void) {
      if (!listeners[event]) listeners[event] = [];
      listeners[event].push(handler);
      return stream;
    },
    async finalMessage() {
      // Fire text event with full response
      if (listeners["text"]) {
        for (const h of listeners["text"]) {
          h(responseText, responseText);
        }
      }
      // Fire end
      if (listeners["end"]) {
        for (const h of listeners["end"]) {
          h();
        }
      }
      return {
        content: [{ type: "text" as const, text: responseText }],
        usage: {
          input_tokens: usage.input_tokens,
          output_tokens: usage.output_tokens,
          cache_creation_input_tokens: null,
          cache_read_input_tokens: null,
        },
      };
    },
  };

  return stream;
}

/**
 * Mock client that throws on the Nth call. Used for abort/error tests.
 */
function createErrorClient(error: Error): AIClient {
  return {
    messages: {
      stream: () => {
        const stream = {
          on() {
            return stream;
          },
          async finalMessage(): Promise<never> {
            throw error;
          },
        };
        return stream;
      },
    },
  } as unknown as AIClient;
}

// ─── generate() ────────────────────────────────────────────────

describe("AIService.generate", () => {
  test("successful generation returns status succeeded", async () => {
    const { client } = createMockClient([VALID_TSX_RESPONSE]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const result = await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(result.status).toBe("succeeded");
    expect(result.component).toBe("Button");
    expect(result.code).toBeTruthy();
    expect(result.code).toContain("Button");
    expect(result.retries).toBe(0);
    expect(result.error).toBeUndefined();
  });

  test("validation failure triggers retry, second attempt succeeds", async () => {
    const { client } = createMockClient([
      INVALID_TSX_RESPONSE,
      VALID_TSX_RESPONSE,
    ]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const result = await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(result.status).toBe("succeeded");
    expect(result.retries).toBe(1);
    expect(result.code).toContain("Button");
  });

  test("all retries exhausted returns status failed", async () => {
    const { client } = createMockClient([
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
    ]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const result = await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(result.status).toBe("failed");
    expect(result.retries).toBe(3);
    expect(result.error).toBeTruthy();
    expect(result.error?.code).toBe("A003");
    expect(result.code).toBeUndefined();
  });

  test("token usage aggregated across attempts", async () => {
    const { client } = createMockClient(
      [INVALID_TSX_RESPONSE, VALID_TSX_RESPONSE],
      {
        input_tokens: 200,
        output_tokens: 300,
      },
    );
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const result = await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    // 2 attempts: 200*2=400 input, 300*2=600 output
    expect(result.usage.inputTokens).toBe(400);
    expect(result.usage.outputTokens).toBe(600);
  });

  test("reporter callbacks called at each stage", async () => {
    const { client } = createMockClient([VALID_TSX_RESPONSE]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(reporter.updates.length).toBeGreaterThan(0);
    expect(reporter.updates.some((u) => u.includes("Generating"))).toBe(true);
    expect(reporter.updates.some((u) => u.includes("Validating"))).toBe(true);
    expect(reporter.chunks.length).toBeGreaterThan(0);
  });

  test("AbortSignal cancellation returns appropriate error", async () => {
    const controller = new AbortController();
    // Abort immediately
    controller.abort();

    const { client } = createMockClient([VALID_TSX_RESPONSE]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const result = await service.generate(
      makeRequest(),
      controller.signal,
      reporter,
    );

    expect(result.status).toBe("failed");
    expect(result.error).toBeTruthy();
    expect(result.error?.code).toBe("A001");
  });

  test("retry context includes ALL previous errors", async () => {
    const { client, getCalls } = createMockClient([
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
      VALID_TSX_RESPONSE,
    ]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    // Third call should have retry context with errors from first AND second
    const calls = getCalls();
    expect(calls.length).toBe(3);
    // The user message on the 3rd call should contain "Previous Errors"
    const lastCallMessages = calls[2]!.messages as Array<{
      role: string;
      content: string;
    }>;
    const userMsg = lastCallMessages.find((m) => m.role === "user");
    expect(userMsg?.content).toContain("Previous Errors");
    expect(userMsg?.content).toContain("attempt 3");
  });

  test("API error returns failed result with A002 code", async () => {
    const client = createErrorClient(new Error("rate limit exceeded"));
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const result = await service.generate(
      makeRequest(),
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(result.status).toBe("failed");
    expect(result.error).toBeTruthy();
    expect(result.error?.code).toBe("A002");
    expect(result.error?.message).toContain("rate limit exceeded");
  });
});

// ─── generateBatch() ──────────────────────────────────────────

describe("AIService.generateBatch", () => {
  test("multiple components all succeed", async () => {
    const { client } = createMockClient([
      VALID_TSX_RESPONSE,
      VALID_TSX_RESPONSE,
    ]);
    const service = new AIService(defaultConfig, client);
    const reporter = makeReporter();

    const requests = [
      makeRequest(),
      makeRequest({
        component: { ...stubComponent, name: "Card" },
        cacheKey: "cache-key-card",
      }),
    ];

    const results = await service.generateBatch(
      requests,
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(results).toHaveLength(2);
    expect(results[0]!.status).toBe("succeeded");
    expect(results[1]!.status).toBe("succeeded");
    expect(results[0]!.component).toBe("Button");
    expect(results[1]!.component).toBe("Card");
  });

  test("one failure does not abort others", async () => {
    // First request gets invalid code (all retries), second gets valid code
    const responses = [
      // Button: 4 invalid (1 initial + 3 retries)
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
      INVALID_TSX_RESPONSE,
      // Card: valid
      VALID_TSX_RESPONSE,
    ];
    const { client } = createMockClient(responses);
    // Use concurrency 1 so responses are consumed deterministically
    const service = new AIService({ ...defaultConfig, concurrency: 1 }, client);
    const reporter = makeReporter();

    const requests = [
      makeRequest(),
      makeRequest({
        component: { ...stubComponent, name: "Card" },
        cacheKey: "cache-key-card",
      }),
    ];

    const results = await service.generateBatch(
      requests,
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(results).toHaveLength(2);
    // Button failed (4 invalid), Card succeeded (1 valid)
    expect(results[0]!.status).toBe("failed");
    expect(results[0]!.component).toBe("Button");
    expect(results[1]!.status).toBe("succeeded");
    expect(results[1]!.component).toBe("Card");
  });

  test("concurrency is respected — all complete", async () => {
    const count = 5;
    const responses = Array.from({ length: count }, () => VALID_TSX_RESPONSE);
    const { client } = createMockClient(responses);
    const service = new AIService({ ...defaultConfig, concurrency: 2 }, client);
    const reporter = makeReporter();

    const requests = Array.from({ length: count }, (_, i) =>
      makeRequest({
        component: { ...stubComponent, name: `Component${i}` },
        cacheKey: `cache-key-${i}`,
      }),
    );

    const results = await service.generateBatch(
      requests,
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(results).toHaveLength(count);
    for (const r of results) {
      expect(r.status).toBe("succeeded");
    }
  });
});

// ─── ConcurrencyController ────────────────────────────────────

// Import separately so we can test the internal class
// We'll test via AIService.generateBatch behavior since ConcurrencyController
// is internal, but also add a direct test via a module-level export for testing

describe("ConcurrencyController", () => {
  // We test concurrency behavior through generateBatch, but also add
  // a direct behavioral test here.

  test("respects max concurrent limit", async () => {
    let activeTasks = 0;
    let maxObserved = 0;
    const maxConcurrent = 2;
    const totalTasks = 6;

    // Use batch to test — each mock call tracks concurrency
    const responses = Array.from(
      { length: totalTasks },
      () => VALID_TSX_RESPONSE,
    );
    let callIndex = 0;

    const mockClient = {
      messages: {
        stream: () => {
          activeTasks++;
          maxObserved = Math.max(maxObserved, activeTasks);
          const response = responses[callIndex++] ?? "";
          const stream = {
            on(_event: string, _handler: (...args: unknown[]) => void) {
              return stream;
            },
            async finalMessage() {
              // Simulate async work
              await new Promise((r) => setTimeout(r, 10));
              activeTasks--;
              return {
                content: [{ type: "text" as const, text: response }],
                usage: {
                  input_tokens: 100,
                  output_tokens: 500,
                  cache_creation_input_tokens: null,
                  cache_read_input_tokens: null,
                },
              };
            },
          };
          return stream;
        },
      },
    };

    const service = new AIService(
      { ...defaultConfig, concurrency: maxConcurrent },
      mockClient as unknown as AIClient,
    );
    const reporter = makeReporter();

    const requests = Array.from({ length: totalTasks }, (_, i) =>
      makeRequest({
        component: { ...stubComponent, name: `C${i}` },
        cacheKey: `k-${i}`,
      }),
    );

    const results = await service.generateBatch(
      requests,
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(results).toHaveLength(totalTasks);
    expect(maxObserved).toBeLessThanOrEqual(maxConcurrent);
  });

  test("queued tasks execute after active ones complete", async () => {
    const executionOrder: number[] = [];
    const totalTasks = 4;
    const maxConcurrent = 1; // serial execution

    let callIndex = 0;
    const mockClient = {
      messages: {
        stream: () => {
          const idx = callIndex++;
          const stream = {
            on() {
              return stream;
            },
            async finalMessage() {
              await new Promise((r) => setTimeout(r, 5));
              executionOrder.push(idx);
              return {
                content: [{ type: "text" as const, text: VALID_TSX_RESPONSE }],
                usage: {
                  input_tokens: 100,
                  output_tokens: 500,
                  cache_creation_input_tokens: null,
                  cache_read_input_tokens: null,
                },
              };
            },
          };
          return stream;
        },
      },
    };

    const service = new AIService(
      { ...defaultConfig, concurrency: maxConcurrent },
      mockClient as unknown as AIClient,
    );
    const reporter = makeReporter();

    const requests = Array.from({ length: totalTasks }, (_, i) =>
      makeRequest({
        component: { ...stubComponent, name: `C${i}` },
        cacheKey: `k-${i}`,
      }),
    );

    const results = await service.generateBatch(
      requests,
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(results).toHaveLength(totalTasks);
    // With concurrency 1, tasks should complete in order
    expect(executionOrder).toEqual([0, 1, 2, 3]);
  });

  test("all tasks eventually complete even with limited concurrency", async () => {
    const taskCount = 10;
    const responses = Array.from(
      { length: taskCount },
      () => VALID_TSX_RESPONSE,
    );
    const { client } = createMockClient(responses);
    const service = new AIService({ ...defaultConfig, concurrency: 3 }, client);
    const reporter = makeReporter();

    const requests = Array.from({ length: taskCount }, (_, i) =>
      makeRequest({
        component: { ...stubComponent, name: `C${i}` },
        cacheKey: `k-${i}`,
      }),
    );

    const results = await service.generateBatch(
      requests,
      AbortSignal.timeout(30_000),
      reporter,
    );

    expect(results).toHaveLength(taskCount);
    for (const r of results) {
      expect(r.status).toBe("succeeded");
    }
  });
});
