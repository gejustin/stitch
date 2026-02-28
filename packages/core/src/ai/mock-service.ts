/**
 * mock-service.ts — Deterministic mock AI service for E2E testing.
 *
 * Activated via STITCH_TEST_AI=1 env var. Returns valid React component
 * code without making any API calls. Enables CLI E2E tests to exercise
 * the full compile pipeline without an Anthropic key.
 */

import type {
  AIGenerationService,
  GenerationRequest,
  GenerationResult,
  ProgressReporter,
} from "../types.js";

/**
 * Generates a minimal but valid React component for any spec.
 * Output passes TypeScript validation and follows CVA+Tailwind conventions.
 */
function generateMockCode(componentName: string): string {
  return `import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../../lib/utils";

const ${componentName.charAt(0).toLowerCase() + componentName.slice(1)}Variants = cva("inline-flex items-center justify-center", {
  variants: {
    variant: {
      primary: "bg-primary text-white",
      secondary: "border border-primary/20 text-primary",
    },
    size: {
      sm: "h-8 px-3 text-sm",
      md: "h-10 px-4 text-sm",
      lg: "h-12 px-6 text-base",
    },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

type ${componentName}Props = React.ComponentProps<"div"> &
  VariantProps<typeof ${componentName.charAt(0).toLowerCase() + componentName.slice(1)}Variants>;

function ${componentName}({ className, variant, size, children, ...props }: ${componentName}Props) {
  return (
    <div
      className={cn(${componentName.charAt(0).toLowerCase() + componentName.slice(1)}Variants({ variant, size }), className)}
      {...props}
    >
      {children}
    </div>
  );
}

export { ${componentName}, ${componentName.charAt(0).toLowerCase() + componentName.slice(1)}Variants };
export type { ${componentName}Props };
`;
}

export class MockAIService implements AIGenerationService {
  async generate(
    request: GenerationRequest,
    _signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult> {
    reporter.update(`[mock] Generating ${request.component.name}...`);
    const code = generateMockCode(request.component.name);
    return {
      component: request.component.name,
      status: "succeeded",
      code,
      retries: 0,
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }

  async generateBatch(
    requests: GenerationRequest[],
    signal: AbortSignal,
    reporter: ProgressReporter,
  ): Promise<GenerationResult[]> {
    return Promise.all(requests.map((r) => this.generate(r, signal, reporter)));
  }
}

/** Check if test mock AI is requested via env var */
export function isTestAIMock(): boolean {
  return process.env["STITCH_TEST_AI"] === "1";
}

/** Create mock AI service if STITCH_TEST_AI=1, otherwise return undefined */
export function createTestAIService(): AIGenerationService | undefined {
  if (isTestAIMock()) {
    return new MockAIService();
  }
  return undefined;
}
