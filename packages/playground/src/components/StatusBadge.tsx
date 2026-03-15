import type { DisplayStatus } from "../api/client";

const statusColors: Record<DisplayStatus, { bg: string; text: string }> = {
  locked: { bg: "rgba(99, 102, 241, 0.15)", text: "#818cf8" },
  fresh: { bg: "rgba(52, 211, 153, 0.15)", text: "#34d399" },
  stale: { bg: "rgba(251, 191, 36, 0.15)", text: "#fbbf24" },
  new: { bg: "rgba(161, 161, 170, 0.15)", text: "#a1a1aa" },
};

const statusLabels: Record<DisplayStatus, string> = {
  locked: "Locked",
  fresh: "Fresh",
  stale: "Stale",
  new: "New",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  const colors = statusColors[status];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: "0.6875rem",
        fontWeight: 500,
        padding: "2px 8px",
        borderRadius: "9999px",
        background: colors.bg,
        color: colors.text,
        lineHeight: 1.4,
        letterSpacing: "0.01em",
      }}
    >
      {statusLabels[status]}
    </span>
  );
}
