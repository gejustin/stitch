import type {
  ComponentListItem,
  ConfigResponse,
  ValidationResponse,
} from "../api/client";
import { HButton } from "../hydrogen";

interface SummaryPanelProps {
  config: ConfigResponse | null;
  components: ComponentListItem[];
  validation: ValidationResponse | null;
  onCompileAll: () => void;
  compiling: boolean;
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div
      style={{
        background: "var(--pg-surface)",
        border: "1px solid var(--pg-border)",
        borderRadius: "8px",
        padding: "1rem 1.25rem",
        minWidth: "140px",
      }}
    >
      <div
        style={{
          fontSize: "1.5rem",
          fontWeight: 600,
          color: color ?? "var(--pg-text)",
          lineHeight: 1.2,
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontSize: "0.75rem",
          color: "var(--pg-text-muted)",
          marginTop: "4px",
        }}
      >
        {label}
      </div>
    </div>
  );
}

export function SummaryPanel({
  config,
  components,
  validation,
  onCompileAll,
  compiling,
}: SummaryPanelProps) {
  const counts = {
    total: components.length,
    locked: components.filter((c) => c.displayStatus === "locked").length,
    fresh: components.filter((c) => c.displayStatus === "fresh").length,
    stale: components.filter((c) => c.displayStatus === "stale").length,
    new: components.filter((c) => c.displayStatus === "new").length,
  };

  return (
    <div>
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          marginBottom: "1.5rem",
        }}
      >
        <div>
          <h1
            style={{
              fontSize: "1.375rem",
              fontWeight: 600,
              letterSpacing: "-0.02em",
              margin: 0,
            }}
          >
            {config?.name ?? "Stitch"}{" "}
            <span style={{ color: "var(--pg-text-muted)", fontWeight: 400 }}>
              {config?.version}
            </span>
          </h1>
          {config?.description && (
            <p
              style={{
                color: "var(--pg-text-muted)",
                fontSize: "0.8125rem",
                marginTop: "4px",
                maxWidth: "600px",
                lineHeight: 1.5,
              }}
            >
              {config.description}
            </p>
          )}
        </div>
        {HButton ? (
          <HButton
            variant="primary"
            onClick={onCompileAll}
            disabled={compiling || !config?.hasAIKey}
          >
            {compiling ? "Compiling..." : "Compile All"}
          </HButton>
        ) : (
          <button
            onClick={onCompileAll}
            disabled={compiling || !config?.hasAIKey}
            title={!config?.hasAIKey ? "No AI key configured" : undefined}
            style={{
              padding: "0.5rem 1rem",
              background: compiling ? "var(--pg-surface)" : "var(--pg-accent)",
              color: compiling ? "var(--pg-text-muted)" : "#fff",
              border: "1px solid var(--pg-border)",
              borderRadius: "6px",
              fontSize: "0.8125rem",
              fontWeight: 500,
              cursor:
                compiling || !config?.hasAIKey ? "not-allowed" : "pointer",
              fontFamily: "inherit",
              opacity: !config?.hasAIKey ? 0.5 : 1,
            }}
          >
            {compiling ? "Compiling..." : "Compile All"}
          </button>
        )}
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
        <StatCard label="Total" value={counts.total} />
        <StatCard label="Locked" value={counts.locked} color="#818cf8" />
        <StatCard
          label="Fresh"
          value={counts.fresh}
          color="var(--pg-success)"
        />
        <StatCard
          label="Stale"
          value={counts.stale}
          color="var(--pg-warning)"
        />
        <StatCard label="New" value={counts.new} color="var(--pg-text-muted)" />
      </div>

      {/* Validation */}
      {validation && !validation.valid && (
        <div
          style={{
            marginTop: "1rem",
            padding: "0.75rem 1rem",
            background: "rgba(248, 113, 113, 0.1)",
            border: "1px solid rgba(248, 113, 113, 0.2)",
            borderRadius: "6px",
            fontSize: "0.8125rem",
            color: "var(--pg-error)",
          }}
        >
          {validation.errors.length} validation error
          {validation.errors.length !== 1 ? "s" : ""}
          {validation.errors.slice(0, 3).map((e, i) => (
            <div
              key={i}
              style={{ marginTop: "4px", color: "var(--pg-text-muted)" }}
            >
              {e.code}: {e.message}
            </div>
          ))}
        </div>
      )}

      {/* No AI key warning */}
      {config && !config.hasAIKey && (
        <div
          style={{
            marginTop: "1rem",
            padding: "0.75rem 1rem",
            background: "rgba(251, 191, 36, 0.1)",
            border: "1px solid rgba(251, 191, 36, 0.2)",
            borderRadius: "6px",
            fontSize: "0.8125rem",
            color: "var(--pg-warning)",
          }}
        >
          No AI key configured. Set ANTHROPIC_API_KEY or configure vertex in
          stitch.config.yaml to enable compilation.
        </div>
      )}
    </div>
  );
}
