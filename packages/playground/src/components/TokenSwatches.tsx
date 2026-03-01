interface TokenSwatchesProps {
  tokens: Record<string, string | number>;
}

function isColor(value: string | number): boolean {
  if (typeof value !== "string") return false;
  return (
    /^#[0-9a-f]{3,8}$/i.test(value) ||
    value.startsWith("rgb") ||
    value.startsWith("hsl")
  );
}

function isSpacing(key: string): boolean {
  return key.startsWith("spacing.");
}

function isShadow(key: string): boolean {
  return key.startsWith("shadows.");
}

function ColorSwatch({ name, value }: { name: string; value: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 6,
          background: value,
          border: "1px solid var(--pg-border)",
          flexShrink: 0,
        }}
      />
      <div>
        <div style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{name}</div>
        <div
          style={{
            fontSize: "0.6875rem",
            color: "var(--pg-text-muted)",
            fontFamily: "var(--pg-mono)",
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function SpacingSwatch({
  name,
  value,
}: {
  name: string;
  value: string | number;
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
      <div
        style={{
          width:
            typeof value === "number"
              ? value
              : parseInt(String(value), 10) || 8,
          height: 12,
          borderRadius: 2,
          background: "var(--pg-accent)",
          opacity: 0.6,
          minWidth: 4,
          maxWidth: 120,
          flexShrink: 0,
        }}
      />
      <div>
        <div style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{name}</div>
        <div
          style={{
            fontSize: "0.6875rem",
            color: "var(--pg-text-muted)",
            fontFamily: "var(--pg-mono)",
          }}
        >
          {String(value)}
        </div>
      </div>
    </div>
  );
}

function ShadowSwatch({ name, value }: { name: string; value: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 6,
          background: "var(--pg-surface)",
          boxShadow: value,
          border: "1px solid var(--pg-border)",
          flexShrink: 0,
        }}
      />
      <div>
        <div style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{name}</div>
        <div
          style={{
            fontSize: "0.6875rem",
            color: "var(--pg-text-muted)",
            fontFamily: "var(--pg-mono)",
            maxWidth: 300,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function GenericSwatch({
  name,
  value,
}: {
  name: string;
  value: string | number;
}) {
  return (
    <div>
      <div style={{ fontSize: "0.8125rem", fontWeight: 500 }}>{name}</div>
      <div
        style={{
          fontSize: "0.6875rem",
          color: "var(--pg-text-muted)",
          fontFamily: "var(--pg-mono)",
        }}
      >
        {String(value)}
      </div>
    </div>
  );
}

export function TokenSwatches({ tokens }: TokenSwatchesProps) {
  const entries = Object.entries(tokens);
  if (entries.length === 0) {
    return (
      <div style={{ color: "var(--pg-text-muted)", fontSize: "0.8125rem" }}>
        No tokens referenced
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
      {entries.map(([key, value]) => {
        const shortKey = key.split(".").slice(1).join(".");
        if (isColor(value)) {
          return (
            <ColorSwatch key={key} name={shortKey} value={String(value)} />
          );
        }
        if (isSpacing(key)) {
          return <SpacingSwatch key={key} name={shortKey} value={value} />;
        }
        if (isShadow(key) && typeof value === "string") {
          return <ShadowSwatch key={key} name={shortKey} value={value} />;
        }
        return <GenericSwatch key={key} name={shortKey} value={value} />;
      })}
    </div>
  );
}
