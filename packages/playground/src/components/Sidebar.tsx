import type { ComponentListItem } from "../api/client";
import { StatusBadge } from "./StatusBadge";

interface SidebarProps {
  components: ComponentListItem[];
  selected?: string;
  onSelect: (name: string) => void;
}

// Group by category (derived from component name patterns or first letter)
function groupByCategory(
  components: ComponentListItem[],
): Record<string, ComponentListItem[]> {
  const groups: Record<string, ComponentListItem[]> = {};
  for (const comp of components) {
    const key = "Components";
    if (!groups[key]) groups[key] = [];
    groups[key].push(comp);
  }
  return groups;
}

export function Sidebar({ components, selected, onSelect }: SidebarProps) {
  const grouped = groupByCategory(components);

  return (
    <nav
      style={{
        width: "var(--pg-sidebar-w)",
        height: "100vh",
        borderRight: "1px solid var(--pg-border)",
        background: "var(--pg-surface)",
        overflowY: "auto",
        flexShrink: 0,
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "1.25rem 1rem 1rem",
          borderBottom: "1px solid var(--pg-border)",
        }}
      >
        <div
          style={{
            fontSize: "0.875rem",
            fontWeight: 600,
            letterSpacing: "-0.01em",
          }}
        >
          Stitch
        </div>
        <div
          style={{
            fontSize: "0.6875rem",
            color: "var(--pg-text-muted)",
            marginTop: "2px",
          }}
        >
          {components.length} components
        </div>
      </div>

      {/* Component list */}
      <div style={{ padding: "0.5rem 0", flex: 1 }}>
        {Object.entries(grouped).map(([group, items]) => (
          <div key={group}>
            <div
              style={{
                fontSize: "0.625rem",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "var(--pg-text-muted)",
                padding: "0.75rem 1rem 0.375rem",
              }}
            >
              {group}
            </div>
            {items.map((comp) => (
              <button
                key={comp.name}
                onClick={() => onSelect(comp.name)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  width: "100%",
                  padding: "0.375rem 1rem",
                  background:
                    selected === comp.name
                      ? "var(--pg-surface-hover)"
                      : "transparent",
                  border: "none",
                  color: "var(--pg-text)",
                  cursor: "pointer",
                  fontSize: "0.8125rem",
                  fontFamily: "inherit",
                  textAlign: "left",
                  borderRadius: 0,
                }}
              >
                <span>{comp.name}</span>
                <StatusBadge status={comp.displayStatus} />
              </button>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}
