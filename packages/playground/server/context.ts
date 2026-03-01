/**
 * ServerContext — shared state for API server.
 * Holds engine instance, state manager, cache, SSE clients.
 */

import type { StitchEngine } from "@gejustin/stitch/engine";
import type { StitchConfig } from "@gejustin/stitch";

export interface SSEClient {
  id: string;
  controller: ReadableStreamDefaultController;
}

export interface ServerContext {
  config: StitchConfig;
  engine: StitchEngine;
  sseClients: Set<SSEClient>;
  compiling: boolean;
  listenersRegistered: boolean;
}

export function createContext(
  config: StitchConfig,
  engine: StitchEngine,
): ServerContext {
  return {
    config,
    engine,
    sseClients: new Set(),
    compiling: false,
    listenersRegistered: false,
  };
}
