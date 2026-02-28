import { useState } from "react";
import { Button } from "./components/button/button";

function App() {
  const [loading, setLoading] = useState(false);

  function simulateLoading() {
    setLoading(true);
    setTimeout(() => setLoading(false), 2000);
  }

  return (
    <div className="min-h-screen p-12">
      <div className="max-w-2xl mx-auto space-y-12">
        <header>
          <h1
            className="text-4xl font-normal tracking-tight mb-2"
            style={{
              fontFamily: "var(--typography-display-family)",
              color: "var(--color-heading)",
            }}
          >
            <em>Hydrogen</em>
          </h1>
          <p style={{ color: "var(--color-secondary-foreground)" }}>
            Light. Fast. Clear.
          </p>
        </header>

        {/* Variants */}
        <section className="space-y-4">
          <h2
            className="text-lg font-normal"
            style={{
              fontFamily: "var(--typography-heading-family)",
              color: "var(--color-heading)",
            }}
          >
            Variants
          </h2>
          <div className="flex flex-wrap gap-3 items-center">
            <Button variant="primary">Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Danger</Button>
          </div>
        </section>

        {/* Sizes */}
        <section className="space-y-4">
          <h2
            className="text-lg font-normal"
            style={{
              fontFamily: "var(--typography-heading-family)",
              color: "var(--color-heading)",
            }}
          >
            Sizes
          </h2>
          <div className="flex flex-wrap gap-3 items-center">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
          </div>
        </section>

        {/* States */}
        <section className="space-y-4">
          <h2
            className="text-lg font-normal"
            style={{
              fontFamily: "var(--typography-heading-family)",
              color: "var(--color-heading)",
            }}
          >
            States
          </h2>
          <div className="flex flex-wrap gap-3 items-center">
            <Button disabled>Disabled</Button>
            <Button loading={loading} onClick={simulateLoading}>
              {loading ? "Saving..." : "Click to load"}
            </Button>
          </div>
        </section>

        {/* Matrix */}
        <section className="space-y-4">
          <h2
            className="text-lg font-normal"
            style={{
              fontFamily: "var(--typography-heading-family)",
              color: "var(--color-heading)",
            }}
          >
            Matrix
          </h2>
          <div className="grid grid-cols-4 gap-3">
            {(["primary", "secondary", "ghost", "danger"] as const).map(
              (variant) =>
                (["sm", "md", "lg"] as const).map((size) => (
                  <Button
                    key={`${variant}-${size}`}
                    variant={variant}
                    size={size}
                  >
                    {variant} {size}
                  </Button>
                )),
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

export default App;
