import { expect, it } from "vitest";
import tasima from "../tasima/tasima.css?raw";
import css from "./sohbet.css?raw";

const kural = (secici: string, dosya = css): string => {
  const bas = dosya.indexOf(`\n${secici} {`);
  return bas < 0 ? "" : dosya.slice(bas, dosya.indexOf("}", bas));
};

it("a chat that was moved here breaks its long lines, and its text scrolls only down", () => {
  expect(kural(".tas-mesaj span", tasima)).toContain("text-overflow: ellipsis");
  expect(kural(".tas-mesaj.tam span", tasima)).toContain("overflow-wrap: anywhere");
  expect(kural(".tas-metin", tasima)).toContain("overflow-wrap: anywhere");
  expect(kural(".tas-metin", tasima)).toContain("overflow: hidden auto");
});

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

it("a long title does not fill the header", () => {
  expect(kural(".ttl > span,\n.ttl-yazi > span")).toContain("max-width: 240px");
});
