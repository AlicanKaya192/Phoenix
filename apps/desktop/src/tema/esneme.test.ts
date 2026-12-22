import { expect, it } from "vitest";
import css from "./temel.css?raw";

// A touchpad pulled the whole page down inside the window, as a browser lets it.
it("the page stands still in its window, however it is scrolled", () => {
  const bas = css.indexOf("\nhtml,\nbody,\n#kok {");
  expect(bas).toBeGreaterThan(-1);
  const kural = css.slice(bas, css.indexOf("}", bas));
  expect(kural).toContain("overscroll-behavior: none");
  expect(kural).toContain("overflow: hidden");
});
