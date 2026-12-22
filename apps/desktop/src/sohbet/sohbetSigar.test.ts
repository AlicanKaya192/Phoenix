import { expect, it } from "vitest";
import css from "./sohbet.css?raw";

const kural = (secici: string): string => {
  const bas = css.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : css.slice(bas, css.indexOf("}", bas));
};

// Long paths pushed the chat aside and a sideways scrollbar came under it. The
// test page draws nothing, so the rules are read.
it("the chat never moves sideways", () => {
  expect(kural(".scroll")).toContain("overflow-x: hidden");
  expect(kural(".col")).toContain("overflow-wrap: anywhere");
  expect(kural(".amsg pre")).toContain("white-space: pre-wrap");
  expect(kural(".tools-satirlar")).toContain("max-content repeat(2, minmax(0, 1fr))");
  expect(kural(".tools-hedef")).toContain("text-overflow: ellipsis");
  expect(kural(".thead")).toContain("white-space: nowrap");
});
