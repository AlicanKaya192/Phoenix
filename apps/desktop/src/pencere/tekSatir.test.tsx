import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import oda from "../oda/oda.css?raw";
import sohbet from "../sohbet/sohbet.css?raw";
import { UstSerit } from "../sohbet/UstSerit";
import css from "./pencere.css?raw";
import { ORNEK_PENCERE, PencereBaglami } from "./usePencere";

const kural = (metin: string, secici: string): string => {
  const bas = metin.replaceAll("\r\n", "\n").indexOf(`${secici} {`);
  return bas < 0 ? "" : metin.replaceAll("\r\n", "\n").slice(bas).split("}", 1).join("");
};

const serit = (kendiCercevesi: boolean) => {
  const { container } = render(
    <PencereBaglami value={{ ...ORNEK_PENCERE, kendiCercevesi }}>
      <UstSerit baslik="Yeni oturum" dal={null} ajanlar={[]} />
    </PencereBaglami>,
  );
  return container.querySelector("header");
};

// The title bar lies over the screen's header: the window is moved by the header, and
// whatever stands at its right end must not come under the window's own buttons.
it("the header moves the window where Phoenix draws the frame", () => {
  expect(serit(true)?.getAttribute("data-tauri-drag-region")).toBe("deep");
  expect(serit(false)?.hasAttribute("data-tauri-drag-region")).toBe(false);
});

it("the bar and the header are one line, clear of the window's buttons", () => {
  expect(kural(css, "  > .pencere-serit")).toContain("position: absolute");
  expect(kural(css, "  &.dugmeli")).toContain("--serit-sag: 148px");
  for (const baslik of [kural(sohbet, ".top"), kural(oda, ".oda .rtop")]) {
    expect(baslik).toContain("height: var(--serit-yukseklik)");
    expect(baslik).toContain("padding: 0 var(--serit-sag) 0");
  }
});
