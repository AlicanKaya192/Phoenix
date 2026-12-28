import { useId } from "react";
import type { AjanTuru } from "./ajanlar";
import { CLAUDE_YOLU, GEMINI_YOLU, OPENAI_YOLU } from "./logoYollari";
import { Simge } from "./Simge";

interface Isaret {
  cizim: string;
  viewBox: string;
  /** One colour, or the stops of a gradient that runs from bottom left to top right. */
  renkler: readonly string[];
  /** The share of the disc's width; a dense shape gets less than a thin one to look as large. */
  oran: number;
}

/** The share of the disc's width the computer gets. */
const BILGISAYAR_ORANI = 0.62;

const ISARETLER: Record<Exclude<AjanTuru, "local" | "plugin">, Isaret> = {
  claude: {
    cizim: CLAUDE_YOLU,
    viewBox: "0 0 1200 1200",
    renkler: ["var(--claude-isareti)"],
    oran: 0.64,
  },
  codex: {
    cizim: OPENAI_YOLU,
    viewBox: "0 0 158.7128 157.296",
    renkler: ["currentColor"],
    oran: 0.64,
  },
  gemini: {
    cizim: GEMINI_YOLU,
    viewBox: "0 0 24 24",
    renkler: ["var(--gemini-isareti-1)", "var(--gemini-isareti-2)", "var(--gemini-isareti-3)"],
    oran: 0.74,
  },
};

interface AjanLogosuProps {
  tur: AjanTuru;
  /** The disc's width and height in pixels. */
  boyut: number;
  /** The ring that separates the disc from what it lies on; the colour behind it. */
  halka: string;
  /** The agent is not connected: the mark without its colours. */
  bagsiz?: boolean;
}

/**
 * The mark of the agent's company on a disc; a computer for the models on this one, a piece for
 * the agent of a plugin.
 * Decorative, because the agent's name is always next to it.
 */
export function AjanLogosu({ tur, boyut, halka, bagsiz = false }: AjanLogosuProps) {
  return (
    <span
      className={bagsiz ? "av av-logo av-bagsiz" : "av av-logo"}
      data-ajan={tur}
      aria-hidden="true"
      style={{ width: boyut, height: boyut, boxShadow: `0 0 0 2px ${halka}` }}
    >
      {tur === "local" ? (
        <Simge ad="monitor" boyut={boyut * BILGISAYAR_ORANI} renk="var(--local)" />
      ) : tur === "plugin" ? (
        <Simge ad="parca" boyut={boyut * BILGISAYAR_ORANI} renk="var(--accent)" />
      ) : (
        <Cizim isaret={ISARETLER[tur]} boyut={boyut} />
      )}
    </span>
  );
}

function Cizim({ isaret, boyut }: { isaret: Isaret; boyut: number }) {
  const gecisKimligi = useId();
  const { cizim, viewBox, renkler, oran } = isaret;
  const gecisli = renkler.length > 1;
  const kenar = boyut * oran;
  return (
    <svg width={kenar} height={kenar} viewBox={viewBox} aria-hidden="true">
      {gecisli && (
        <linearGradient id={gecisKimligi} x1="0" y1="1" x2="1" y2="0">
          {renkler.map((renk, sira) => (
            <stop key={renk} offset={sira / (renkler.length - 1)} stopColor={renk} />
          ))}
        </linearGradient>
      )}
      <path d={cizim} fill={gecisli ? `url(#${gecisKimligi})` : renkler[0]} />
    </svg>
  );
}
