import { expect, it } from "vitest";
import css from "./iceAktarma.css?raw";

const kural = (secici: string): string => {
  const bas = css.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
};

// With hundreds of sessions the dialog grew past the screen, and its buttons
// could not be reached. The test page draws nothing, so the rules are read.
it("the import dialog stays inside the window and only its list scrolls", () => {
  expect(kural(".x4a-modal")).toContain("max-height: calc(100vh");
  expect(kural(".x4a-list")).toContain("min-height: 0");
  expect(kural(".x4a-list")).toContain("overflow: hidden auto");
});
