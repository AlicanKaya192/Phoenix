import { describe, expect, it } from "vitest";
import oda from "../oda.css?raw";
import pano from "./pano.css?raw";

/** The body of a rule; `icinde` is the media query it stands in. */
function kural(css: string, secici: string, icinde = ""): string {
  const govde = icinde === "" ? css : css.slice(css.indexOf(`@media (${icinde}) {`));
  const bas = govde.search(
    new RegExp(`^ *${secici.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`, "m"),
  );
  return bas < 0 ? "" : govde.slice(bas, govde.indexOf("}", bas));
}

// The test page draws nothing, so the rules are read; the sizes were measured in a browser.
describe("the board stays inside the window", () => {
  it("shares the width between the lanes, however long a word on a card is", () => {
    expect(kural(pano, ".pan-seritler")).toContain("repeat(4, minmax(0, 1fr))");
    expect(kural(pano, ".pan-ac")).toContain("overflow-wrap: anywhere");
    expect(kural(pano, ".pan-orta")).toContain("minmax(0, 1fr)");
  });

  it("scrolls the cards inside their lane, and the panel's text between its title and buttons", () => {
    for (const kap of [".pan-izgara", ".pan-orta", ".pan-seritler", ".pan-serit", ".pan-govde"]) {
      expect(kural(pano, kap), kap).toContain("min-height: 0");
    }
    expect(kural(pano, ".pan-serit ul")).toContain("overflow: hidden auto");
    expect(kural(pano, ".pan-govde")).toContain("overflow: hidden auto");
  });

  it("leaves room to write the branch beside a long name it starts from", () => {
    expect(kural(pano, ".pan-yersatir > .pan-kesik")).toContain("max-width: 45%");
  });
});

// The sixth tab pushed the last button under the window's own ones: at 960 pixels in six
// languages, at 1240 in three.
describe("the control room's header with the board's tab", () => {
  it("gives way step by step: the count, the air in the tabs, the words on the buttons", () => {
    expect(kural(oda, ".oda .rtop :is(.now, .live)", "max-width: 1300px")).toContain(
      "display: none",
    );
    expect(kural(oda, ".oda .tabs button", "max-width: 1010px")).toContain("padding: 0 6px");
    expect(kural(oda, ".oda .rtop > .btn2", "max-width: 955px")).toContain("font-size: 0");
  });
});
