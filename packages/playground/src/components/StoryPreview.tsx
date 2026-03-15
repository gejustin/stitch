import { useState, useEffect } from "react";

interface StoryPreviewProps {
  name: string;
  storybookEnabled: boolean;
}

function toKebab(name: string): string {
  return name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
}

export function StoryPreview({ name, storybookEnabled }: StoryPreviewProps) {
  const [sbRunning, setSbRunning] = useState<boolean | null>(null);
  const sbPort = 6006;
  const sbBase = `http://localhost:${sbPort}`;

  useEffect(() => {
    if (!storybookEnabled) return;
    // Probe Storybook
    fetch(`${sbBase}/iframe.html`, { mode: "no-cors" })
      .then(() => setSbRunning(true))
      .catch(() => setSbRunning(false));
  }, [storybookEnabled, sbBase]);

  if (!storybookEnabled) {
    return (
      <div style={infoStyle}>
        Storybook not enabled for this target. Add{" "}
        <code style={codeStyle}>storybook: true</code> to your target config.
      </div>
    );
  }

  if (sbRunning === null) {
    return <div style={infoStyle}>Checking for Storybook...</div>;
  }

  if (!sbRunning) {
    return (
      <div style={infoStyle}>
        <div style={{ marginBottom: "0.75rem" }}>
          Storybook is not running. Start it to see component previews:
        </div>
        <pre
          style={{
            padding: "0.75rem 1rem",
            background: "var(--pg-bg)",
            border: "1px solid var(--pg-border)",
            borderRadius: 6,
            fontFamily: "var(--pg-mono)",
            fontSize: "0.8125rem",
            color: "var(--pg-accent)",
            margin: 0,
            userSelect: "all",
          }}
        >
          cd dist && bun install && bun storybook
        </pre>
        <button
          onClick={() => {
            fetch(`${sbBase}/iframe.html`, { mode: "no-cors" })
              .then(() => setSbRunning(true))
              .catch(() => setSbRunning(false));
          }}
          style={{
            marginTop: "0.75rem",
            padding: "0.375rem 0.75rem",
            background: "var(--pg-surface)",
            border: "1px solid var(--pg-border)",
            borderRadius: 6,
            color: "var(--pg-text)",
            fontSize: "0.8125rem",
            fontFamily: "inherit",
            cursor: "pointer",
          }}
        >
          Check again
        </button>
      </div>
    );
  }

  // Storybook is running — embed story iframe
  const kebab = toKebab(name);
  const storyId = `components-${kebab}--default`;
  const iframeSrc = `${sbBase}/iframe.html?id=${storyId}&viewMode=story`;

  return (
    <div>
      <iframe
        src={iframeSrc}
        title={`${name} story preview`}
        style={{
          width: "100%",
          height: 300,
          border: "1px solid var(--pg-border)",
          borderRadius: 8,
          background: "#fff",
        }}
      />
      <div
        style={{
          marginTop: "0.5rem",
          display: "flex",
          gap: "0.75rem",
          alignItems: "center",
        }}
      >
        <a
          href={`${sbBase}/?path=/story/${storyId}`}
          target="_blank"
          rel="noopener noreferrer"
          style={{
            fontSize: "0.75rem",
            color: "var(--pg-accent)",
            textDecoration: "none",
          }}
        >
          Open in Storybook
        </a>
        <span style={{ fontSize: "0.6875rem", color: "var(--pg-text-muted)" }}>
          localhost:{sbPort}
        </span>
      </div>
    </div>
  );
}

const infoStyle: React.CSSProperties = {
  padding: "1.5rem",
  color: "var(--pg-text-muted)",
  fontSize: "0.8125rem",
  border: "1px dashed var(--pg-border)",
  borderRadius: 8,
  background: "var(--pg-surface)",
};

const codeStyle: React.CSSProperties = {
  fontFamily: "var(--pg-mono)",
  padding: "1px 4px",
  background: "var(--pg-bg)",
  borderRadius: 3,
};
