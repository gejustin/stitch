interface CompositionDef {
  structure: string;
  components: { uses: string[] };
  state?: Record<
    string,
    { type: string; initial?: unknown; description: string }
  >;
}

interface CompTreeProps {
  composition: CompositionDef;
}

export function CompTree({ composition }: CompTreeProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
      {/* Structure */}
      <div>
        <div style={labelStyle}>Structure</div>
        <pre
          style={{
            fontSize: "0.8125rem",
            lineHeight: 1.5,
            whiteSpace: "pre-wrap",
            margin: 0,
            color: "var(--pg-text)",
          }}
        >
          {composition.structure}
        </pre>
      </div>

      {/* Sub-components */}
      {composition.components.uses.length > 0 && (
        <div>
          <div style={labelStyle}>Sub-components</div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
            {composition.components.uses.map((name) => (
              <span
                key={name}
                style={{
                  padding: "2px 8px",
                  background: "rgba(77, 158, 255, 0.1)",
                  border: "1px solid rgba(77, 158, 255, 0.2)",
                  borderRadius: 4,
                  fontSize: "0.75rem",
                  fontFamily: "var(--pg-mono)",
                  color: "var(--pg-accent)",
                }}
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* State */}
      {composition.state && Object.keys(composition.state).length > 0 && (
        <div>
          <div style={labelStyle}>State</div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "0.375rem",
            }}
          >
            {Object.entries(composition.state).map(([key, def]) => (
              <div key={key} style={{ fontSize: "0.8125rem" }}>
                <span
                  style={{
                    fontFamily: "var(--pg-mono)",
                    fontWeight: 500,
                  }}
                >
                  {key}
                </span>
                <span
                  style={{
                    color: "var(--pg-accent)",
                    fontFamily: "var(--pg-mono)",
                    marginLeft: "0.5rem",
                  }}
                >
                  {def.type}
                </span>
                {def.initial !== undefined && (
                  <span
                    style={{
                      color: "var(--pg-text-muted)",
                      marginLeft: "0.5rem",
                      fontFamily: "var(--pg-mono)",
                    }}
                  >
                    = {JSON.stringify(def.initial)}
                  </span>
                )}
                <span
                  style={{
                    color: "var(--pg-text-muted)",
                    marginLeft: "0.75rem",
                  }}
                >
                  {def.description}
                </span>
              </div>
            ))}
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
  color: "var(--pg-text)",
  marginBottom: "0.375rem",
};
