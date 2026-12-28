import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AjanLogosu } from "./AjanLogosu";
import type { AjanTuru } from "./ajanlar";

// Where each company's own drawing starts, so a mark swapped for another one shows.
const CIZIM_BASI = {
  claude: "M 233.959793 800.214905",
  codex: "M60.8734,57.2556",
  gemini: "M11.04 19.32Q12 21.51 12 24",
} as const;

const ciz = (tur: AjanTuru) =>
  render(<AjanLogosu tur={tur} boyut={18} halka="var(--side)" />).container.firstElementChild;

describe("AjanLogosu", () => {
  it.each(["claude", "codex", "gemini"] as const)("draws the own mark of %s", (tur) => {
    const rozet = ciz(tur);

    expect(rozet?.querySelector("path")?.getAttribute("d")?.startsWith(CIZIM_BASI[tur])).toBe(true);
    expect(rozet?.textContent).toBe("");
  });

  it("is hidden from a screen reader, as the name stands next to it", () => {
    expect(ciz("claude")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("loses its colours while the agent is not connected", () => {
    const rozet = render(<AjanLogosu tur="claude" boyut={34} halka="var(--surface)" bagsiz />);

    expect(rozet.container.querySelector(".av-bagsiz path")).not.toBeNull();
    expect(ciz("claude")?.classList.contains("av-bagsiz")).toBe(false);
  });

  it("draws a computer for the models on this one", () => {
    const rozet = ciz("local");

    expect(rozet?.textContent).toBe("");
    expect(rozet?.querySelector("svg rect")).not.toBeNull();
  });

  it("colours Claude by its brand and leaves Codex to the colour of the text", () => {
    expect(ciz("claude")?.querySelector("path")?.getAttribute("fill")).toBe(
      "var(--claude-isareti)",
    );
    expect(ciz("codex")?.querySelector("path")?.getAttribute("fill")).toBe("currentColor");
  });

  it("gives each Gemini mark on a page its own gradient", () => {
    const { container } = render(
      <>
        <AjanLogosu tur="gemini" boyut={18} halka="var(--side)" />
        <AjanLogosu tur="gemini" boyut={28} halka="var(--surface)" />
      </>,
    );

    const isaretler = [...container.querySelectorAll("svg")];
    const kimlikler = isaretler.map((svg) => svg.querySelector("linearGradient")?.id);
    expect(new Set(kimlikler).size).toBe(2);
    expect(isaretler.map((svg) => svg.querySelector("path")?.getAttribute("fill"))).toEqual(
      kimlikler.map((kimlik) => `url(#${kimlik})`),
    );
  });
});
