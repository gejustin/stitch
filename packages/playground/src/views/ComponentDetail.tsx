import { useState, useCallback } from "react";
import { api } from "../api/client";
import { A11yPanel } from "../components/A11yPanel";
import { ActionBar } from "../components/ActionBar";
import { BehaviorList } from "../components/BehaviorList";
import { CompTree } from "../components/CompTree";
import {
  CompileLog,
  eventToLogEntry,
  type LogEntry,
} from "../components/CompileLog";
import { StoryPreview } from "../components/StoryPreview";
import { PropTable } from "../components/PropTable";
import { SlotDiagram } from "../components/SlotDiagram";
import { SpecEditor } from "../components/SpecEditor";
import { StatusBadge } from "../components/StatusBadge";
import { TokenSwatches } from "../components/TokenSwatches";
import { useApi } from "../hooks/useApi";
import { useSSE } from "../hooks/useSSE";

interface ComponentDetailProps {
  name: string;
  navigate: (path: string) => void;
}

function Section({
  title,
  children,
  defaultOpen = true,
}: {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div
      style={{
        border: "1px solid var(--pg-border)",
        borderRadius: 8,
        overflow: "hidden",
      }}
    >
      <button
        onClick={() => setOpen(!open)}
        style={{
          width: "100%",
          padding: "0.75rem 1rem",
          background: "var(--pg-surface)",
          border: "none",
          borderBottom: open ? "1px solid var(--pg-border)" : "none",
          color: "var(--pg-text)",
          cursor: "pointer",
          fontSize: "0.75rem",
          fontWeight: 600,
          fontFamily: "inherit",
          textAlign: "left",
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
        }}
      >
        <span
          style={{
            transform: open ? "rotate(90deg)" : "rotate(0)",
            transition: "transform 0.15s",
            display: "inline-block",
          }}
        >
          ▸
        </span>
        {title}
      </button>
      {open && <div style={{ padding: "1rem" }}>{children}</div>}
    </div>
  );
}

function VariantSelector({
  label,
  items,
}: {
  label: string;
  items: Record<string, string>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const entries = Object.entries(items);
  if (entries.length === 0) return null;

  return (
    <div>
      <div
        style={{
          fontSize: "0.625rem",
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: "0.05em",
          color: "var(--pg-text-muted)",
          marginBottom: "0.5rem",
        }}
      >
        {label}
      </div>
      <div style={{ display: "flex", gap: "0.375rem", flexWrap: "wrap" }}>
        {entries.map(([name]) => (
          <button
            key={name}
            onClick={() => setSelected(selected === name ? null : name)}
            style={{
              padding: "4px 10px",
              background:
                selected === name
                  ? "rgba(77, 158, 255, 0.15)"
                  : "var(--pg-surface)",
              border: `1px solid ${selected === name ? "var(--pg-accent)" : "var(--pg-border)"}`,
              borderRadius: 4,
              color: selected === name ? "var(--pg-accent)" : "var(--pg-text)",
              cursor: "pointer",
              fontSize: "0.75rem",
              fontFamily: "inherit",
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {selected && items[selected] && (
        <div
          style={{
            marginTop: "0.5rem",
            padding: "0.5rem 0.75rem",
            background: "var(--pg-surface)",
            borderRadius: 6,
            fontSize: "0.8125rem",
            color: "var(--pg-text-muted)",
            lineHeight: 1.5,
          }}
        >
          {items[selected]}
        </div>
      )}
    </div>
  );
}

export function ComponentDetail({ name, navigate }: ComponentDetailProps) {
  const config = useApi(() => api.getConfig(), []);
  const detail = useApi(() => api.getComponent(name), [name]);
  const [logEntries, setLogEntries] = useState<LogEntry[]>([]);
  const [compiling, setCompiling] = useState(false);

  const refetch = useCallback(() => {
    detail.refetch();
  }, [detail.refetch]);

  useSSE(
    useCallback(
      (event) => {
        // Append to compile log
        const entry = eventToLogEntry(event);
        if (entry) {
          setLogEntries((prev) => [...prev, entry]);
        }

        if (event.type === "build:start") {
          setCompiling(true);
          setLogEntries([]);
        }
        if (
          event.type === "status:changed" ||
          event.type === "build:done" ||
          event.type === "component:done"
        ) {
          detail.refetch();
        }
        if (event.type === "build:done" || event.type === "compile:error") {
          setCompiling(false);
        }
      },
      [detail.refetch],
    ),
  );

  if (detail.loading && !detail.data) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "100vh",
          color: "var(--pg-text-muted)",
        }}
      >
        Loading {name}...
      </div>
    );
  }

  if (detail.error) {
    return (
      <div style={{ padding: "2rem" }}>
        <BackButton navigate={navigate} />
        <div style={{ color: "var(--pg-error)", marginTop: "1rem" }}>
          Error: {detail.error}
        </div>
      </div>
    );
  }

  const { spec, tokens, status } = detail.data!;

  return (
    <div
      style={{
        padding: "2rem 2.5rem",
        maxWidth: 960,
        overflowY: "auto",
        height: "100vh",
      }}
    >
      <BackButton navigate={navigate} />

      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          marginBottom: "0.5rem",
          marginTop: "0.75rem",
        }}
      >
        <h1
          style={{
            fontSize: "1.5rem",
            fontWeight: 600,
            letterSpacing: "-0.02em",
            margin: 0,
          }}
        >
          {spec.name}
        </h1>
        {status && <StatusBadge status={status.displayStatus} />}
      </div>
      <p
        style={{
          color: "var(--pg-text-muted)",
          fontSize: "0.875rem",
          lineHeight: 1.5,
          marginBottom: "1.5rem",
        }}
      >
        {spec.description}
      </p>

      {/* Actions */}
      <div
        style={{
          marginBottom: "1.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.75rem",
        }}
      >
        <ActionBar
          name={name}
          displayStatus={status?.displayStatus ?? "new"}
          hasAIKey={config.data?.hasAIKey ?? false}
          onRefresh={refetch}
        />
        <CompileLog entries={logEntries} compiling={compiling} />
      </div>

      {/* Preview — Storybook iframe when available */}
      <Section title="Preview">
        <StoryPreview
          name={name}
          storybookEnabled={config.data?.hasStorybook ?? false}
        />
      </Section>

      {/* Content sections */}
      <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
        {/* Props */}
        {spec.props && Object.keys(spec.props).length > 0 && (
          <Section title="Props">
            <PropTable props={spec.props} />
          </Section>
        )}

        {/* Variants & Sizes */}
        {(spec.variants || spec.sizes) && (
          <Section title="Variants & Sizes">
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "1rem",
              }}
            >
              {spec.variants && Object.keys(spec.variants).length > 0 && (
                <VariantSelector label="Variants" items={spec.variants} />
              )}
              {spec.sizes && Object.keys(spec.sizes).length > 0 && (
                <VariantSelector label="Sizes" items={spec.sizes} />
              )}
            </div>
          </Section>
        )}

        {/* Tokens */}
        <Section title="Tokens">
          <TokenSwatches tokens={tokens} />
        </Section>

        {/* Slots */}
        {spec.slots && Object.keys(spec.slots).length > 0 && (
          <Section title="Slots">
            <SlotDiagram slots={spec.slots} />
          </Section>
        )}

        {/* Behavior */}
        {spec.behavior && spec.behavior.length > 0 && (
          <Section title="Behavior">
            <BehaviorList behaviors={spec.behavior} />
          </Section>
        )}

        {/* Accessibility */}
        {spec.accessibility && (
          <Section title="Accessibility">
            <A11yPanel accessibility={spec.accessibility} />
          </Section>
        )}

        {/* Composition */}
        {spec.composition && (
          <Section title="Composition">
            <CompTree composition={spec.composition} />
          </Section>
        )}

        {/* Defaults */}
        {spec.defaults && (
          <Section title="Defaults" defaultOpen={false}>
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.375rem",
                fontSize: "0.8125rem",
              }}
            >
              {spec.defaults.variant && (
                <div>
                  <span style={{ color: "var(--pg-text-muted)" }}>
                    Variant:{" "}
                  </span>
                  <span style={{ fontFamily: "var(--pg-mono)" }}>
                    {spec.defaults.variant}
                  </span>
                </div>
              )}
              {spec.defaults.size && (
                <div>
                  <span style={{ color: "var(--pg-text-muted)" }}>Size: </span>
                  <span style={{ fontFamily: "var(--pg-mono)" }}>
                    {spec.defaults.size}
                  </span>
                </div>
              )}
            </div>
          </Section>
        )}

        {/* Spec Source */}
        <Section title="Spec Source">
          <SpecEditor name={name} onSave={refetch} />
        </Section>
      </div>
    </div>
  );
}

function BackButton({ navigate }: { navigate: (path: string) => void }) {
  return (
    <button
      onClick={() => navigate("/")}
      style={{
        background: "none",
        border: "none",
        color: "var(--pg-accent)",
        cursor: "pointer",
        padding: 0,
        fontSize: "0.8125rem",
        fontFamily: "inherit",
      }}
    >
      &larr; Dashboard
    </button>
  );
}
