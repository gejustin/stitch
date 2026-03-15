/**
 * Typed API client for playground server.
 */

const BASE = "/api";

async function fetchJSON<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

// ─── Types ──────────────────────────────────────────────────

export type DisplayStatus = "locked" | "stale" | "fresh" | "new";

export interface ConfigResponse {
  name: string;
  version: string;
  description?: string;
  targets: string[];
  hasAIKey: boolean;
  hasStorybook: boolean;
}

export interface ComponentListItem {
  name: string;
  displayStatus: DisplayStatus;
  targets: Array<{
    target: string;
    artifacts: Record<string, { locked: boolean }>;
    cached: boolean;
    compiledAt?: string;
    specChanged: boolean;
  }>;
}

export interface ComponentsResponse {
  components: ComponentListItem[];
}

export interface ComponentDetailResponse {
  spec: {
    name: string;
    description: string;
    category?: string;
    tokens: { uses: string[] };
    variants?: Record<string, string>;
    sizes?: Record<string, string>;
    behavior?: string[];
    slots?: Record<
      string,
      { position?: string; required?: boolean; description: string }
    >;
    composition?: {
      structure: string;
      components: { uses: string[] };
      state?: Record<
        string,
        { type: string; initial?: unknown; description: string }
      >;
    };
    accessibility?: {
      "touch-target"?: string;
      contrast?: string;
      keyboard?: Record<string, string>;
      pattern?: string;
    };
    defaults?: { variant?: string; size?: string };
    props?: Record<
      string,
      {
        type: string;
        required?: boolean;
        default?: string;
        description: string;
      }
    >;
  };
  tokens: Record<string, string | number>;
  status: {
    displayStatus: DisplayStatus;
    targets: Array<{
      target: string;
      compiledAt?: string;
      specChanged: boolean;
    }>;
  } | null;
}

export interface TokensResponse {
  grouped: Record<string, Record<string, string | number>>;
  flat: Record<string, string | number>;
  hash: string;
}

export interface ValidationResponse {
  valid: boolean;
  errors: Array<{ code: string; message: string; sourcePath?: string }>;
  warnings: Array<{ code: string; message: string; sourcePath?: string }>;
  specs: { tokens: number; components: number };
}

// ─── API Functions ──────────────────────────────────────────

export const api = {
  getConfig: () => fetchJSON<ConfigResponse>("/config"),
  getComponents: () => fetchJSON<ComponentsResponse>("/components"),
  getComponent: (name: string) =>
    fetchJSON<ComponentDetailResponse>(`/components/${name}`),
  getTokens: () => fetchJSON<TokensResponse>("/tokens"),
  getStatus: () => fetchJSON<unknown>("/status"),
  getValidate: () => fetchJSON<ValidationResponse>("/validate"),

  compile: (component?: string) =>
    fetchJSON<{ status: string }>(
      component ? `/compile/${component}` : "/compile",
      { method: "POST" },
    ),
  lock: (name: string) =>
    fetchJSON<{ ok: boolean }>(`/lock/${name}`, { method: "POST" }),
  unlock: (name: string) =>
    fetchJSON<{ ok: boolean }>(`/unlock/${name}`, { method: "POST" }),
  rollback: (name: string) =>
    fetchJSON<{ ok: boolean }>(`/rollback/${name}`, { method: "POST" }),

  getComponentSpec: (name: string) =>
    fetchJSON<{ sourcePath: string; content: string }>(
      `/components/${name}/spec`,
    ),
  saveComponentSpec: (name: string, content: string) =>
    fetchJSON<{ ok: boolean }>(`/components/${name}/spec`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    }),
  getComponentPreview: (name: string) =>
    fetchJSON<{ compiled: boolean }>(`/components/${name}/preview`),
};
