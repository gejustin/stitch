import { useState, useEffect } from "react";

interface SpecEditorProps {
  name: string;
  onSave: () => void;
}

export function SpecEditor({ name, onSave }: SpecEditorProps) {
  const [content, setContent] = useState("");
  const [original, setOriginal] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/components/${name}/spec`)
      .then((r) => r.json())
      .then((data: { content: string }) => {
        setContent(data.content);
        setOriginal(data.content);
      })
      .catch((err) => setStatus(`Load failed: ${err.message}`))
      .finally(() => setLoading(false));
  }, [name]);

  const handleSave = async () => {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/components/${name}/spec`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      setOriginal(content);
      setStatus("Saved");
      onSave();
      setTimeout(() => setStatus(null), 2000);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  const isDirty = content !== original;

  if (loading) {
    return (
      <div style={{ color: "var(--pg-text-muted)", fontSize: "0.8125rem" }}>
        Loading spec...
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        spellCheck={false}
        style={{
          width: "100%",
          minHeight: 400,
          padding: "0.75rem",
          background: "var(--pg-bg)",
          color: "var(--pg-text)",
          border: "1px solid var(--pg-border)",
          borderRadius: 6,
          fontFamily: "var(--pg-mono)",
          fontSize: "0.8125rem",
          lineHeight: 1.6,
          resize: "vertical",
          outline: "none",
          tabSize: 2,
        }}
      />
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
        <button
          onClick={handleSave}
          disabled={saving || !isDirty}
          style={{
            padding: "0.375rem 0.875rem",
            background: isDirty ? "var(--pg-accent)" : "var(--pg-surface)",
            color: isDirty ? "#fff" : "var(--pg-text-muted)",
            border: "1px solid var(--pg-border)",
            borderRadius: 6,
            fontSize: "0.8125rem",
            fontWeight: 500,
            fontFamily: "inherit",
            cursor: saving || !isDirty ? "not-allowed" : "pointer",
            opacity: saving || !isDirty ? 0.5 : 1,
          }}
        >
          {saving ? "Saving..." : "Save Spec"}
        </button>
        {status && (
          <span
            style={{
              fontSize: "0.75rem",
              color:
                status === "Saved" ? "var(--pg-success)" : "var(--pg-error)",
            }}
          >
            {status}
          </span>
        )}
        {isDirty && !status && (
          <span style={{ fontSize: "0.75rem", color: "var(--pg-warning)" }}>
            Unsaved changes
          </span>
        )}
      </div>
    </div>
  );
}
