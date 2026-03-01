interface BehaviorListProps {
  behaviors: string[];
}

export function BehaviorList({ behaviors }: BehaviorListProps) {
  if (behaviors.length === 0) return null;

  return (
    <ol
      style={{
        margin: 0,
        paddingLeft: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.375rem",
      }}
    >
      {behaviors.map((b, i) => (
        <li
          key={i}
          style={{
            fontSize: "0.8125rem",
            lineHeight: 1.5,
            color: "var(--pg-text)",
          }}
        >
          {b}
        </li>
      ))}
    </ol>
  );
}
