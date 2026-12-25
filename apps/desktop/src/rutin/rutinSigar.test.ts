import { describe, expect, it } from "vitest";
import css from "./rutin.css?raw";

/** The body of a rule; `bas` is where the block it stands in begins. */
function kural(secici: string, bas = ""): string {
  const govde = css.slice(css.indexOf(bas));
  const yer = govde.search(
    new RegExp(`^ *${secici.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`, "m"),
  );
  return yer < 0 ? "" : govde.slice(yer, govde.indexOf("}", yer));
}

const DAR = "@container (max-width: 860px)";

// The test page draws nothing, so the rules are read; the sizes were measured in a browser.
describe("the lists of the scheduled tasks stay inside a narrow window", () => {
  // They scrolled sideways at 960 pixels, and the switch of a task was out of sight.
  it("never scroll sideways, which would also cut off the menu of the last row", () => {
    expect(kural(".rtn-kaydir")).toContain("container-type: inline-size");
    expect(css).not.toContain("overflow-x: auto");
    expect(kural(".rtn-tablo")).not.toContain("min-width");
  });

  it("put the next time and the details on lines of their own", () => {
    expect(kural(".rtn-rutin > :nth-child(3)", DAR)).toContain("grid-area: 2 / 2");
    expect(kural(".rtn-calistirma > :nth-child(4)", DAR)).toContain("grid-area: 2 / 2");
    expect(kural(".rtn-calistirma > :nth-child(6)", DAR)).toContain("grid-area: 3 / 2");
  });
});
