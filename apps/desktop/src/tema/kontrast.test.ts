import { describe, expect, it } from "vitest";
import css from "./tokens.css?raw";

/** WCAG AA for text below 18.66 px bold or 24 px. */
const EN_AZ = 4.5;

function belirtecler(secici: string): Record<string, string> {
  const bas = css.indexOf(`${secici} {`);
  const blok = css.slice(bas, css.indexOf("\n}", bas));
  return Object.fromEntries(
    [...blok.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/g)].map((e) => [e[1], e[2]]),
  );
}

function parlaklik(renk: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((yer) => {
    const v = Number.parseInt(renk.slice(yer, yer + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function kontrast(a: string, b: string): number {
  const [koyu = 0, acik = 0] = [parlaklik(a), parlaklik(b)].sort((x, y) => x - y);
  return (acik + 0.05) / (koyu + 0.05);
}

describe.each(["phoenix", "koyu", "acik"])("the %s theme", (tema) => {
  const t = belirtecler(`[data-tema="${tema}"]`);

  it.each(["muted", "faint"])("keeps %s text readable on every background", (yazi) => {
    for (const zemin of ["bg", "side", "surface", "raised"]) {
      expect(kontrast(t[yazi] ?? "", t[zemin] ?? ""), `${yazi} / ${zemin}`).toBeGreaterThanOrEqual(
        EN_AZ,
      );
    }
  });

  // WCAG 2.2, 1.4.11: a graphic needs 3:1 against what it is drawn on.
  it.each(["claude-isareti", "gemini-isareti-1", "gemini-isareti-2", "gemini-isareti-3"])(
    "keeps the %s colour visible on the disc",
    (isaret) => {
      const renk = belirtecler(":root")[isaret] ?? "";
      expect(kontrast(renk, t.surface ?? "")).toBeGreaterThanOrEqual(3);
    },
  );

  it.each(["claude", "codex", "gemini", "local"])(
    "keeps the letter on the %s avatar readable",
    (ajan) => {
      expect(kontrast(t["avatar-fg"] ?? "", t[ajan] ?? "")).toBeGreaterThanOrEqual(EN_AZ);
    },
  );
});
