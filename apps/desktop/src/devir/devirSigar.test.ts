import { expect, it } from "vitest";
import css from "./devir.css?raw";

const kural = (secici: string): string => {
  const bas = css.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
};

// With many sessions the note went below the dialog's edge. The test page draws
// nothing, so the rules are read.
it("the dialog holds the note in sight; only a long list of sessions scrolls", () => {
  expect(kural(".dev-govde")).not.toContain("overflow");
  expect(kural(".dev-govde")).toContain("grid-template-rows: minmax(0, 1fr)");
  for (const kap of [".dev-sol", ".dev-kime", ".dev-alicilar", ".dev-onizleme", ".dev-parcalar"]) {
    expect(kural(kap)).toContain("min-height: 0");
  }
  expect(kural(".dev-oturumlar")).toContain("overflow-y: auto");
  expect(kural(".dev-not")).toContain("flex: none");
});
