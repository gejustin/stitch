interface SlotDef {
  position?: string;
  required?: boolean;
  description: string;
}

interface SlotDiagramProps {
  slots: Record<string, SlotDef>;
}

const positionOrder = ["leading", "content", "trailing", "overlay"] as const;

function SlotBox({
  name,
  slot,
  area,
}: {
  name: string;
  slot: SlotDef;
  area: string;
}) {
  return (
    <div
      style={{
        gridArea: area,
        border: "1px dashed var(--pg-border)",
        borderRadius: 6,
        padding: "0.75rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.25rem",
        fontSize: "0.8125rem",
      }}
    >
      <div style={{ fontWeight: 600, fontSize: "0.75rem" }}>
        {name}
        {slot.required && (
          <span style={{ color: "var(--pg-error)", marginLeft: 4 }}>*</span>
        )}
      </div>
      <div style={{ color: "var(--pg-text-muted)", fontSize: "0.6875rem" }}>
        {slot.description}
      </div>
    </div>
  );
}

export function SlotDiagram({ slots }: SlotDiagramProps) {
  const entries = Object.entries(slots);
  if (entries.length === 0) return null;

  // Sort by position order
  const sorted = entries.sort(([, a], [, b]) => {
    const ai = positionOrder.indexOf(
      (a.position ?? "content") as (typeof positionOrder)[number],
    );
    const bi = positionOrder.indexOf(
      (b.position ?? "content") as (typeof positionOrder)[number],
    );
    return ai - bi;
  });

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 2fr 1fr",
        gridTemplateRows: "auto",
        gridTemplateAreas: `"leading content trailing"`,
        gap: "0.5rem",
        position: "relative",
      }}
    >
      {sorted.map(([name, slot]) => {
        const pos = slot.position ?? "content";
        const area =
          pos === "leading"
            ? "leading"
            : pos === "trailing"
              ? "trailing"
              : pos === "overlay"
                ? "content"
                : "content";
        return <SlotBox key={name} name={name} slot={slot} area={area} />;
      })}
    </div>
  );
}
