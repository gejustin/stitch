interface PropDef {
  type: string;
  required?: boolean;
  default?: string;
  description: string;
}

interface PropTableProps {
  props: Record<string, PropDef>;
}

export function PropTable({ props }: PropTableProps) {
  const entries = Object.entries(props);
  if (entries.length === 0) return null;

  return (
    <div style={{ overflowX: "auto" }}>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "0.8125rem",
        }}
      >
        <thead>
          <tr
            style={{
              borderBottom: "1px solid var(--pg-border)",
              textAlign: "left",
            }}
          >
            {["Prop", "Type", "Default", "Required", "Description"].map((h) => (
              <th
                key={h}
                style={{
                  padding: "0.5rem 0.75rem",
                  fontWeight: 600,
                  fontSize: "0.6875rem",
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  color: "var(--pg-text-muted)",
                }}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {entries.map(([name, prop]) => (
            <tr
              key={name}
              style={{ borderBottom: "1px solid var(--pg-border)" }}
            >
              <td
                style={{
                  padding: "0.5rem 0.75rem",
                  fontFamily: "var(--pg-mono)",
                  fontWeight: 500,
                }}
              >
                {name}
              </td>
              <td
                style={{
                  padding: "0.5rem 0.75rem",
                  fontFamily: "var(--pg-mono)",
                  color: "var(--pg-accent)",
                }}
              >
                {prop.type}
              </td>
              <td
                style={{
                  padding: "0.5rem 0.75rem",
                  fontFamily: "var(--pg-mono)",
                  color: "var(--pg-text-muted)",
                }}
              >
                {prop.default ?? "—"}
              </td>
              <td style={{ padding: "0.5rem 0.75rem" }}>
                {prop.required ? (
                  <span style={{ color: "var(--pg-error)" }}>yes</span>
                ) : (
                  <span style={{ color: "var(--pg-text-muted)" }}>no</span>
                )}
              </td>
              <td
                style={{
                  padding: "0.5rem 0.75rem",
                  color: "var(--pg-text-muted)",
                }}
              >
                {prop.description}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
