/**
 * Hydrogen component loader — dogfood compiled components in the playground.
 *
 * Uses import.meta.glob (eager) to discover compiled components at startup.
 * Each export is the real Hydrogen component or null if not compiled yet.
 * Playground components check for null and fall back to native elements.
 */

import type { ComponentType } from "react";

const modules = import.meta.glob<Record<string, unknown>>(
  "../../../dist/react/components/**/*.tsx",
  { eager: true },
);

function find<P = Record<string, unknown>>(
  name: string,
  kebab: string,
): ComponentType<P> | null {
  for (const [path, mod] of Object.entries(modules)) {
    if (
      path.endsWith(`/${kebab}/${kebab}.tsx`) &&
      !path.includes(".stories.")
    ) {
      return (mod[name] ?? mod.default ?? null) as ComponentType<P> | null;
    }
  }
  return null;
}

// ─── Exported Hydrogen components (null if not compiled) ────

export const HButton = find<{
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  disabled?: boolean;
  onClick?: () => void;
  children?: React.ReactNode;
  className?: string;
}>("Button", "button");

export const HKbd = find<{
  children: string;
  className?: string;
}>("Kbd", "kbd");

export const HDivider = find<{
  orientation?: "horizontal" | "vertical";
  className?: string;
}>("Divider", "divider");

// Future: add as more components are compiled
// export const HBadge = find("Badge", "badge");
// export const HCard = find("Card", "card");
// export const HInput = find("Input", "input");
