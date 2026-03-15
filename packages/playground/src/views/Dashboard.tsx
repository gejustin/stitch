import { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";
import {
  CompileLog,
  eventToLogEntry,
  type LogEntry,
} from "../components/CompileLog";
import { Sidebar } from "../components/Sidebar";
import { SummaryPanel } from "../components/SummaryPanel";
import { useApi } from "../hooks/useApi";
import { useSSE } from "../hooks/useSSE";

interface DashboardProps {
  navigate: (path: string) => void;
}

export function Dashboard({ navigate }: DashboardProps) {
  const config = useApi(() => api.getConfig(), []);
  const components = useApi(() => api.getComponents(), []);
  const validation = useApi(() => api.getValidate(), []);
  const [compiling, setCompiling] = useState(false);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);

  useSSE(
    useCallback(
      (event) => {
        const entry = eventToLogEntry(event);
        if (entry) {
          setLogEntries((prev) => [...prev, entry]);
        }

        if (event.type === "build:start") {
          setCompiling(true);
          setLogEntries([]);
        }
        if (event.type === "status:changed" || event.type === "build:done") {
          components.refetch();
        }
        if (event.type === "build:done" || event.type === "compile:error") {
          setCompiling(false);
        }
      },
      [components.refetch],
    ),
  );

  // Refresh on tab focus
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === "visible") {
        components.refetch();
      }
    };
    document.addEventListener("visibilitychange", handler);
    return () => document.removeEventListener("visibilitychange", handler);
  }, [components.refetch]);

  const handleCompileAll = useCallback(async () => {
    setCompiling(true);
    try {
      await api.compile();
    } catch {
      setCompiling(false);
    }
  }, []);

  if (components.loading && !components.data) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          color: "var(--pg-text-muted)",
          fontSize: "0.875rem",
        }}
      >
        Loading...
      </div>
    );
  }

  if (components.error) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          color: "var(--pg-error)",
          fontSize: "0.875rem",
        }}
      >
        Error: {components.error}
      </div>
    );
  }

  const componentList = components.data?.components ?? [];

  return (
    <div style={{ display: "flex", height: "100vh" }}>
      <Sidebar
        components={componentList}
        onSelect={(name) => navigate(`/component/${name}`)}
      />
      <main
        style={{
          flex: 1,
          padding: "2rem 2.5rem",
          overflowY: "auto",
        }}
      >
        <SummaryPanel
          config={config.data}
          components={componentList}
          validation={validation.data}
          onCompileAll={handleCompileAll}
          compiling={compiling}
        />
        <div style={{ marginTop: "1.5rem" }}>
          <CompileLog entries={logEntries} compiling={compiling} />
        </div>
      </main>
    </div>
  );
}
