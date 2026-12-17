"use client";

import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export const DIRECTIONS = [
  { id: "turbo", name: "A · Laranja Turbo", swatch: "#ff5a1f", note: "Energia, velocidade, chamada para ação" },
  { id: "neon", name: "B · Lima Neon", swatch: "#c6f432", note: "Ousado, digital, alto impacto" },
  { id: "ultra", name: "C · Violeta Ultra", swatch: "#6d3bff", note: "Premium, tecnologia, IA" },
] as const;

export function ThemeSwitcher({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<(typeof DIRECTIONS)[number]["id"]>("turbo");
  return (
    <div data-theme={theme} className="min-h-screen bg-background">
      <div className="sticky top-0 z-20 border-b border-border bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-6 py-3">
          <span className="text-[13px] font-semibold text-muted">Direção visual:</span>
          <div role="radiogroup" aria-label="Direção visual" className="flex flex-wrap gap-2">
            {DIRECTIONS.map((d) => (
              <button
                key={d.id}
                role="radio"
                aria-checked={theme === d.id}
                onClick={() => setTheme(d.id)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
                  theme === d.id
                    ? "border-foreground bg-foreground text-white"
                    : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
                )}
              >
                <span className="size-3 rounded-full ring-1 ring-black/10" style={{ background: d.swatch }} />
                {d.name}
              </button>
            ))}
          </div>
          <span className="ml-auto hidden text-xs text-muted md:block">
            {DIRECTIONS.find((d) => d.id === theme)?.note}
          </span>
        </div>
      </div>
      {children}
    </div>
  );
}
