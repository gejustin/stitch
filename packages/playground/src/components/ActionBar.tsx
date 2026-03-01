import { useState } from "react";
import type { DisplayStatus } from "../api/client";
import { api } from "../api/client";
import { HButton } from "../hydrogen";

interface ActionBarProps {
  name: string;
  displayStatus: DisplayStatus;
  hasAIKey: boolean;
  onRefresh: () => void;
}

function ActionButton({
  label,
  onClick,
  disabled,
  variant = "secondary",
  title,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  title?: string;
}) {
  if (HButton) {
    return (
      <HButton
        variant={variant}
        size="sm"
        onClick={onClick}
        disabled={disabled}
      >
        {label}
      </HButton>
    );
  }

  const bg =
    variant === "primary"
      ? "var(--pg-accent)"
      : variant === "danger"
        ? "rgba(248, 113, 113, 0.15)"
        : "var(--pg-surface)";
  const color =
    variant === "primary"
      ? "#fff"
      : variant === "danger"
        ? "var(--pg-error)"
        : "var(--pg-text)";

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        padding: "0.375rem 0.875rem",
        background: bg,
        color,
        border: "1px solid var(--pg-border)",
        borderRadius: 6,
        fontSize: "0.8125rem",
        fontWeight: 500,
        fontFamily: "inherit",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
      }}
    >
      {label}
    </button>
  );
}

export function ActionBar({
  name,
  displayStatus,
  hasAIKey,
  onRefresh,
}: ActionBarProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const doAction = async (action: string, fn: () => Promise<unknown>) => {
    setBusy(action);
    setError(null);
    try {
      await fn();
      onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  const isLocked = displayStatus === "locked";

  return (
    <>
      <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
        <ActionButton
          label={busy === "compile" ? "Compiling..." : "Compile"}
          onClick={() => doAction("compile", () => api.compile(name))}
          disabled={busy !== null || !hasAIKey}
          variant="primary"
          title={!hasAIKey ? "No AI key configured" : undefined}
        />
        {isLocked ? (
          <ActionButton
            label={busy === "unlock" ? "Unlocking..." : "Unlock"}
            onClick={() => doAction("unlock", () => api.unlock(name))}
            disabled={busy !== null}
          />
        ) : (
          <ActionButton
            label={busy === "lock" ? "Locking..." : "Lock"}
            onClick={() => doAction("lock", () => api.lock(name))}
            disabled={busy !== null}
          />
        )}
        <ActionButton
          label={busy === "rollback" ? "Rolling back..." : "Rollback"}
          onClick={() => doAction("rollback", () => api.rollback(name))}
          disabled={busy !== null || displayStatus === "new"}
          variant="danger"
        />
      </div>
      {error && (
        <div
          style={{
            marginTop: "0.5rem",
            padding: "0.5rem 0.75rem",
            background: "rgba(248, 113, 113, 0.1)",
            border: "1px solid rgba(248, 113, 113, 0.2)",
            borderRadius: 6,
            fontSize: "0.8125rem",
            color: "var(--pg-error)",
          }}
        >
          {error}
        </div>
      )}
    </>
  );
}
