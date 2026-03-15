import { HKbd } from "../hydrogen";

interface A11yDef {
  "touch-target"?: string;
  contrast?: string;
  keyboard?: Record<string, string>;
  pattern?: string;
}

interface A11yPanelProps {
  accessibility: A11yDef;
}

export function A11yPanel({ accessibility }: A11yPanelProps) {
  const kbd = accessibility.keyboard;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {accessibility.pattern && (
        <div>
          <div style={labelStyle}>ARIA Pattern</div>
          <div style={{ fontSize: "0.8125rem" }}>{accessibility.pattern}</div>
        </div>
      )}

      {kbd && Object.keys(kbd).length > 0 && (
        <div>
          <div style={labelStyle}>Keyboard</div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.375rem",
            }}
          >
            {Object.entries(kbd).map(([key, action]) => (
              <div
                key={key}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.75rem",
                  fontSize: "0.8125rem",
                }}
              >
                {HKbd ? (
                  <HKbd>{key}</HKbd>
                ) : (
                  <kbd
                    style={{
                      padding: "2px 6px",
                      background: "var(--pg-surface)",
                      border: "1px solid var(--pg-border)",
                      borderRadius: 4,
                      fontFamily: "var(--pg-mono)",
                      fontSize: "0.75rem",
                      minWidth: 40,
                      textAlign: "center",
                    }}
                  >
                    {key}
                  </kbd>
                )}
                <span style={{ color: "var(--pg-text-muted)" }}>{action}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {accessibility.contrast && (
        <div>
          <div style={labelStyle}>Contrast</div>
          <div style={{ fontSize: "0.8125rem" }}>{accessibility.contrast}</div>
        </div>
      )}

      {accessibility["touch-target"] && (
        <div>
          <div style={labelStyle}>Touch Target</div>
          <div style={{ fontSize: "0.8125rem" }}>
            {accessibility["touch-target"]}
          </div>
        </div>
      )}
    </div>
  );
}

const labelStyle = {
  fontSize: "0.625rem" as const,
  fontWeight: 600 as const,
  textTransform: "uppercase" as const,
  letterSpacing: "0.05em",
  color: "var(--pg-text-muted)",
  marginBottom: "0.375rem",
};
