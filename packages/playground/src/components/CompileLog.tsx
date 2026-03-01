import { useEffect, useRef } from "react";

export interface LogEntry {
  ts: number;
  type: string;
  message: string;
  status?: "info" | "success" | "error" | "progress";
}

interface CompileLogProps {
  entries: LogEntry[];
  compiling: boolean;
}

function formatEvent(event: Record<string, unknown>): LogEntry | null {
  const ts = Date.now();

  switch (event.type) {
    case "build:start":
      return {
        ts,
        type: "build:start",
        message: `Compiling ${event.components ?? "?"} component${(event.components as number) === 1 ? "" : "s"}...`,
        status: "info",
      };
    case "component:start":
      return {
        ts,
        type: "component:start",
        message: `Generating ${event.component}...`,
        status: "progress",
      };
    case "component:done": {
      const result = event.result as Record<string, unknown> | undefined;
      if (!result) return null;
      const name = result.component as string;
      const s = result.status as string;
      const dur = result.duration as number | undefined;
      const durStr = dur != null ? ` (${(dur / 1000).toFixed(1)}s)` : "";
      if (s === "succeeded" || s === "cached" || s === "locked") {
        return {
          ts,
          type: "component:done",
          message: `${name}: ${s}${durStr}`,
          status: "success",
        };
      }
      const err = result.error as Record<string, unknown> | undefined;
      return {
        ts,
        type: "component:done",
        message: `${name}: ${s}${err ? ` — ${err.message}` : ""}`,
        status: "error",
      };
    }
    case "build:done":
      return {
        ts,
        type: "build:done",
        message: "Build complete",
        status: "info",
      };
    case "compile:error":
      return {
        ts,
        type: "compile:error",
        message: `Error: ${event.error ?? "unknown"}`,
        status: "error",
      };
    case "status:changed":
      return null;
    default:
      return null;
  }
}

export function eventToLogEntry(
  event: Record<string, unknown>,
): LogEntry | null {
  return formatEvent(event);
}

const statusColors: Record<string, string> = {
  info: "var(--pg-accent)",
  success: "var(--pg-success)",
  error: "var(--pg-error)",
  progress: "var(--pg-text-muted)",
};

const statusIcons: Record<string, string> = {
  info: "●",
  success: "✓",
  error: "✕",
  progress: "◌",
};

export function CompileLog({ entries, compiling }: CompileLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [entries.length]);

  if (entries.length === 0 && !compiling) return null;

  return (
    <div
      style={{
        background: "var(--pg-bg)",
        border: "1px solid var(--pg-border)",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          padding: "0.5rem 0.75rem",
          background: "var(--pg-surface)",
          borderBottom: "1px solid var(--pg-border)",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          fontSize: "0.6875rem",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: "var(--pg-text-muted)",
        }}
      >
        {compiling && (
          <span
            style={{
              display: "inline-block",
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "var(--pg-accent)",
              animation: "pulse 1.5s ease-in-out infinite",
            }}
          />
        )}
        Compile Log
      </div>
      <div
        ref={scrollRef}
        style={{
          maxHeight: 200,
          overflowY: "auto",
          padding: "0.5rem 0",
          fontFamily: "var(--pg-mono)",
          fontSize: "0.75rem",
          lineHeight: 1.6,
        }}
      >
        {entries.map((entry, i) => {
          const color = statusColors[entry.status ?? "info"];
          const icon = statusIcons[entry.status ?? "info"];
          return (
            <div
              key={i}
              style={{
                padding: "1px 0.75rem",
                display: "flex",
                gap: "0.5rem",
                alignItems: "baseline",
              }}
            >
              <span style={{ color, flexShrink: 0 }}>{icon}</span>
              <span style={{ color: "var(--pg-text)" }}>{entry.message}</span>
            </div>
          );
        })}
        {compiling && entries.length === 0 && (
          <div
            style={{
              padding: "0.25rem 0.75rem",
              color: "var(--pg-text-muted)",
            }}
          >
            Waiting for build events...
          </div>
        )}
      </div>
      <style>{`@keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }`}</style>
    </div>
  );
}
